-- A venue from Google Maps is a vendor like any other, and one of the party's ideas. So what it charges, its booking
-- and its payments work the same way.
alter table public.vendor_types add column is_place boolean not null default false;
create unique index vendor_types_is_place_idx on public.vendor_types (is_place) where is_place;
grant select (is_place) on public.vendor_types to authenticated;
insert into public.vendor_types (name_es, name_en, is_place) values ('Lugar', 'Place', true);

-- Tells apart venues with the same name. Only set_event_place changes it.
alter table public.vendors
  add column google_place_id text unique check (char_length(google_place_id) between 1 and 1000);

-- The idea for the party's place, at most one. Only the functions below change it.
alter table public.event_items add column is_place boolean not null default false;
create unique index event_items_is_place_idx on public.event_items (event_id) where is_place;

-- Venues chosen before this become ideas and keep their rent. Their name wasn't saved apart from the address, so they
-- get their vendor when someone chooses them again.
insert into public.event_items (event_id, type_id, name, price, is_place)
select e.id, t.id, left(coalesce(nullif(btrim(split_part(e.location, ',', 1)), ''), btrim(e.location)), 100), e.place_price, true
from public.events e
cross join public.vendor_types t
where t.is_place and e.location_is_venue and btrim(e.location) <> '';
-- No longer used. It stays, empty, until no published version of the app reads it.
update public.events set place_price = null where place_price is not null;

-- As before, also telling which type is for places.
drop function public.vendor_types_by_use();
create function public.vendor_types_by_use()
returns table (id uuid, name_es text, name_en text, is_basic boolean, is_place boolean, vendors bigint)
language sql stable security invoker set search_path = ''
as $$
  select t.id, t.name_es, t.name_en, t.is_basic, t.is_place, count(distinct v.id) as vendors
  from public.vendor_types t
  left join public.vendor_offers o on o.type_id = t.id
  left join public.vendors v on v.id = o.vendor_id and not v.hidden
  group by t.id, t.name_es, t.name_en, t.is_basic, t.is_place, t.created_at
  order by vendors desc, t.is_basic desc, t.created_at;
$$;

-- The vendor of a Google place: the one already linked to it, or one with the same name and city, or a new one.
create function public.find_or_create_venue(
  p_place_id text, p_name text, p_address text, p_city text, p_currency text, p_type_id uuid
)
returns uuid
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_id uuid;
begin
  select id into v_id from public.vendors where google_place_id = p_place_id;
  if v_id is null then
    update public.vendors set google_place_id = p_place_id
    where google_place_id is null and id = (
      select v.id from public.vendors v
      where v.google_place_id is null and not v.hidden
        and public.plain_name(v.name) = public.plain_name(p_name)
        and public.plain_name(v.city) = public.plain_name(p_city)
      order by v.recommendations desc, v.created_at
      limit 1
      for update
    )
    returning id into v_id;
  end if;
  if v_id is null then
    insert into public.vendors (created_by, source, name, city, address, currency, google_place_id)
    values (auth.uid(), 'community', p_name, p_city, p_address, p_currency, p_place_id)
    on conflict (google_place_id) do nothing
    returning id into v_id;
  end if;
  if v_id is null then
    -- Someone else added it at the same moment.
    select id into v_id from public.vendors where google_place_id = p_place_id;
  end if;
  -- Vendors are found by what they offer.
  if not exists (select 1 from public.vendor_offers where vendor_id = v_id and type_id = p_type_id) then
    insert into public.vendor_offers (vendor_id, type_id, name, added_by) values (v_id, p_type_id, p_name, auth.uid())
    on conflict (vendor_id, name) do nothing;
  end if;
  return v_id;
end;
$$;

-- Takes the place's idea out of the party. With payments it can't be deleted, so it stays as cancelled.
create function public.drop_place_idea(p_event_id uuid)
returns void
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_id uuid;
begin
  update public.event_items set is_place = false where event_id = p_event_id and is_place returning id into v_id;
  if exists (select 1 from public.payments where event_id = p_event_id and item_id = v_id) then
    perform public.cancel_item(v_id);
  else
    delete from public.event_items where id = v_id;
  end if;
end;
$$;

create function public.require_planner(p_event_id uuid)
returns void
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not exists (select 1 from public.my_event_ids() as id where id = p_event_id) then
    raise exception 'Only for people planning this party' using errcode = 'insufficient_privilege';
  end if;
end;
$$;

-- Changes where the party is. The name is only given for a venue just chosen from Google, which also becomes a vendor
-- and an idea. Saving the same place again without it changes nothing.
create function public.set_event_place(
  p_event_id uuid, p_location text, p_place_id text, p_name text, p_address text, p_city text
)
returns void
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_name text := btrim(left(btrim(p_name), 100));
  v_is_venue boolean := v_name <> '' and p_place_id <> '';
  v_event public.events;
  v_type_id uuid;
  v_vendor_id uuid;
  v_contact text;
  v_old_id uuid;
  v_idea_id uuid;
begin
  perform public.require_planner(p_event_id);
  -- The lock keeps two planners from choosing at once.
  select * into v_event from public.events where id = p_event_id for update;
  if not v_is_venue and v_event.location = p_location and v_event.location_place_id = p_place_id then
    return;
  end if;

  select id into v_old_id from public.event_items where event_id = p_event_id and is_place;
  if v_is_venue then
    select id into v_type_id from public.vendor_types where is_place;
    v_vendor_id := public.find_or_create_venue(
      p_place_id, v_name, btrim(left(btrim(p_address), 300)),
      -- Every vendor has a city, and Google doesn't always give one.
      coalesce(nullif(btrim(left(btrim(p_city), 100)), ''), v_name),
      v_event.currency, v_type_id
    );
    select coalesce(nullif(phone, ''), email) into v_contact from public.vendors where id = v_vendor_id;
    select id into v_idea_id from public.event_items
    where event_id = p_event_id and vendor_id = v_vendor_id and type_id = v_type_id
    order by is_place desc, kept desc, created_at
    limit 1;
    -- A venue from before venues had vendors.
    if v_idea_id is null and v_event.location_place_id = p_place_id then
      v_idea_id := v_old_id;
    end if;
  end if;

  if v_old_id is distinct from v_idea_id then
    perform public.drop_place_idea(p_event_id);
  end if;
  if v_is_venue and v_idea_id is null then
    insert into public.event_items (event_id, type_id, name, vendor_id, vendor_name, vendor_contact, is_place)
    values (p_event_id, v_type_id, v_name, v_vendor_id, v_name, v_contact, true);
  elsif v_old_id is distinct from v_idea_id then
    update public.event_items set is_place = true, kept = true where id = v_idea_id;
  else
    update public.event_items
    set name = v_name, vendor_id = v_vendor_id, vendor_name = v_name, vendor_contact = v_contact
    where id = v_idea_id and vendor_id is null;
  end if;

  update public.events
  set location = p_location, location_place_id = p_place_id, location_is_venue = v_is_venue
  where id = p_event_id;
end;
$$;

create function public.remove_event_place(p_event_id uuid)
returns void
language sql volatile security definer set search_path = ''
as $$
  select public.set_event_place(p_event_id, '', '', '', '', '');
$$;

revoke all on function public.vendor_types_by_use() from public, anon;
revoke all on function public.find_or_create_venue(text, text, text, text, text, uuid) from public, anon, authenticated;
revoke all on function public.drop_place_idea(uuid) from public, anon, authenticated;
revoke all on function public.require_planner(uuid) from public, anon, authenticated;
revoke all on function public.set_event_place(uuid, text, text, text, text, text) from public, anon;
revoke all on function public.remove_event_place(uuid) from public, anon;
grant execute on function public.vendor_types_by_use() to authenticated;
grant execute on function public.set_event_place(uuid, text, text, text, text, text) to authenticated;
grant execute on function public.remove_event_place(uuid) to authenticated;
