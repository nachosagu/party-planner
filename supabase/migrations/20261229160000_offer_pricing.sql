-- New parties and vendors start in Mexican pesos. Existing ones keep their currency.
alter table public.events alter column currency set default 'MXN';
alter table public.vendors alter column currency set default 'MXN';

create function public.valid_price(p_price jsonb)
returns boolean
language sql immutable set search_path = ''
as $$
  select case when jsonb_typeof(p_price) = 'number'
    then p_price::numeric between 0 and 9999999999 and p_price::numeric = round(p_price::numeric, 2)
    else false end;
$$;

-- One of these:
--   {"kind": "item", "price": 30}     each one
--   {"kind": "person", "price": 12}   each person at the party
--   {"kind": "range", "ranges": [{"from": 25, "to": 50, "price": 400}]}
--     in total for a group of that size, both ends included, smallest first and without overlaps
-- A missing price is fine, so nothing is checked for null.
create function public.valid_pricing(p_pricing jsonb)
returns boolean
language plpgsql immutable strict set search_path = ''
as $$
declare
  v_range jsonb;
  v_from numeric;
  v_to numeric;
  v_last numeric := 0;
begin
  if jsonb_typeof(p_pricing) <> 'object' then
    return false;
  end if;
  if p_pricing ->> 'kind' in ('item', 'person') then
    return public.valid_price(p_pricing -> 'price') and p_pricing - array['kind', 'price'] = '{}'::jsonb;
  end if;
  if p_pricing ->> 'kind' is distinct from 'range'
    or jsonb_typeof(p_pricing -> 'ranges') is distinct from 'array'
    or p_pricing - array['kind', 'ranges'] <> '{}'::jsonb then
    return false;
  end if;
  if jsonb_array_length(p_pricing -> 'ranges') not between 1 and 20 then
    return false;
  end if;
  for v_range in select value from jsonb_array_elements(p_pricing -> 'ranges') loop
    if jsonb_typeof(v_range) <> 'object' then
      return false;
    end if;
    if jsonb_typeof(v_range -> 'from') is distinct from 'number'
      or jsonb_typeof(v_range -> 'to') is distinct from 'number'
      or not public.valid_price(v_range -> 'price')
      or v_range - array['from', 'to', 'price'] <> '{}'::jsonb then
      return false;
    end if;
    v_from := (v_range -> 'from')::numeric;
    v_to := (v_range -> 'to')::numeric;
    if v_from <= v_last or v_to < v_from or v_to > 100000 or v_from <> trunc(v_from) or v_to <> trunc(v_to) then
      return false;
    end if;
    v_last := v_to;
  end loop;
  return true;
end;
$$;

-- price_from stays for offers from before, until someone sets their exact price.
alter table public.vendor_offers add column pricing jsonb check (public.valid_pricing(pricing));
grant select (pricing), insert (pricing) on public.vendor_offers to authenticated;

alter table public.events add column expected_guests integer check (expected_guests between 1 and 100000);
grant insert (expected_guests), update (expected_guests) on public.events to authenticated;

-- Copied from the offer when it is added, so a vendor changing its price doesn't move anyone's budget.
-- event_items.price is what the planners typed, and wins over it.
alter table public.event_items
  add column quantity integer not null default 1 check (quantity between 1 and 9999),
  add column pricing jsonb check (public.valid_pricing(pricing)),
  add column pricing_currency text check (pricing_currency ~ '^[A-Z]{3}$'),
  add check ((pricing is null) = (pricing_currency is null));

drop function public.create_vendor(
  public.vendor_source, text, text, text, text, text, text, numeric, uuid, text);
drop function public.add_vendor_offer(uuid, text, numeric, uuid, text);
drop function public.insert_offer(uuid, text, numeric, uuid, text);
drop function public.search_vendor_offers(text, uuid);

-- As before, with the new kinds of price.
create function public.insert_offer(
  p_vendor_id uuid, p_offer text, p_pricing jsonb, p_type_id uuid, p_proposed_type text
)
returns uuid
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_id uuid;
  v_type_id uuid := p_type_id;
  v_proposal_id uuid;
begin
  if v_type_id is null then
    if btrim(coalesce(p_proposed_type, '')) = '' then
      raise exception 'Choose or propose a type' using errcode = 'check_violation';
    end if;
    select r.type_id, r.proposal_id into v_type_id, v_proposal_id from public.resolve_type(p_proposed_type) r;
  end if;
  insert into public.vendor_offers (vendor_id, type_id, proposal_id, name, pricing, added_by)
  values (p_vendor_id, v_type_id, v_proposal_id, btrim(p_offer), p_pricing, auth.uid())
  returning id into v_id;
  return v_id;
end;
$$;

create function public.add_vendor_offer(
  p_vendor_id uuid, p_offer text, p_pricing jsonb, p_type_id uuid, p_proposed_type text
)
returns uuid
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_id uuid;
begin
  if not exists (select 1 from public.vendors where id = p_vendor_id and not hidden) then
    raise exception 'Vendor not found';
  end if;
  v_id := public.insert_offer(p_vendor_id, p_offer, p_pricing, p_type_id, p_proposed_type);
  insert into public.vendor_changes (vendor_id, user_id, field, offer_id, new_value, status)
  values (p_vendor_id, auth.uid(), 'offer', v_id, btrim(p_offer), 'applied');
  return v_id;
end;
$$;

create function public.create_vendor(
  p_source public.vendor_source, p_name text, p_city text, p_phone text, p_email text, p_currency text,
  p_offer text, p_pricing jsonb, p_type_id uuid, p_proposed_type text
)
returns uuid
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_id uuid;
begin
  insert into public.vendors (created_by, source, name, city, phone, email, currency)
  values (auth.uid(), p_source, btrim(p_name), btrim(p_city), btrim(p_phone), btrim(p_email), p_currency)
  returning id into v_id;
  perform public.insert_offer(v_id, p_offer, p_pricing, p_type_id, p_proposed_type);
  return v_id;
end;
$$;

-- As before, also returning the pricing.
create function public.search_vendor_offers(p_query text, p_type_id uuid default null)
returns table (
  offer_id uuid, vendor_id uuid, vendor_name text, type_id uuid, name text, city text, currency text,
  price_from numeric, pricing jsonb, source public.vendor_source, promoted_until timestamptz, recommendations integer
)
language sql stable security invoker set search_path = ''
as $$
  with found as (
    select o.id as offer_id, v.id as vendor_id, v.name as vendor_name, o.type_id, o.name, v.city, v.currency,
      o.price_from, o.pricing, v.source, v.promoted_until, v.recommendations,
      row_number() over (
        partition by coalesce(v.promoted_until > now(), false)
        order by v.recommendations desc, o.created_at desc, o.id
      ) as place,
      coalesce(v.promoted_until > now(), false) as promoted
    from public.vendor_offers o
    join public.vendors v on v.id = o.vendor_id
    left join public.vendor_types t on t.id = o.type_id
    where not v.hidden
      and (p_type_id is null or o.type_id = p_type_id)
      and not exists (
        select 1 from regexp_split_to_table(public.plain_name(p_query), ' ') as word
        where position(
          word in public.plain_name(concat_ws(' ', o.name, v.name, v.city, t.name_es, t.name_en))
        ) = 0
      )
  )
  select offer_id, vendor_id, vendor_name, type_id, name, city, currency, price_from, pricing, source, promoted_until,
    recommendations
  from found
  where place <= case when promoted then 10 else 40 end
  order by place, offer_id;
$$;

-- The offers whose price the user can change: all of them for the vendor's creator, and otherwise the ones they added.
create function public.editable_offers(p_vendor_id uuid)
returns setof uuid
language sql stable security definer set search_path = ''
as $$
  select o.id
  from public.vendor_offers o
  join public.vendors v on v.id = o.vendor_id
  where v.id = p_vendor_id and not v.hidden and (select auth.uid()) in (o.added_by, v.created_by);
$$;

create function public.set_offer_pricing(p_offer_id uuid, p_pricing jsonb)
returns void
language plpgsql volatile security definer set search_path = ''
as $$
begin
  update public.vendor_offers o set pricing = p_pricing, price_from = null
  where o.id = p_offer_id and o.id in (select public.editable_offers(o.vendor_id));
  if not found then
    raise exception 'Only whoever added this can change its price' using errcode = 'insufficient_privilege';
  end if;
end;
$$;

revoke all on function public.valid_price(jsonb) from public, anon;
revoke all on function public.valid_pricing(jsonb) from public, anon;
revoke all on function public.insert_offer(uuid, text, jsonb, uuid, text) from public, anon, authenticated;
revoke all on function public.add_vendor_offer(uuid, text, jsonb, uuid, text) from public, anon;
revoke all on function public.create_vendor(
  public.vendor_source, text, text, text, text, text, text, jsonb, uuid, text) from public, anon;
revoke all on function public.search_vendor_offers(text, uuid) from public, anon;
revoke all on function public.editable_offers(uuid) from public, anon;
revoke all on function public.set_offer_pricing(uuid, jsonb) from public, anon;
-- Whoever writes a row runs its checks.
grant execute on function public.valid_price(jsonb) to authenticated, service_role;
grant execute on function public.valid_pricing(jsonb) to authenticated, service_role;
grant execute on function public.add_vendor_offer(uuid, text, jsonb, uuid, text) to authenticated;
grant execute on function public.create_vendor(
  public.vendor_source, text, text, text, text, text, text, jsonb, uuid, text) to authenticated;
grant execute on function public.search_vendor_offers(text, uuid) to authenticated;
grant execute on function public.editable_offers(uuid) to authenticated;
grant execute on function public.set_offer_pricing(uuid, jsonb) to authenticated;
