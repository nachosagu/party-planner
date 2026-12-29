-- Compares names ignoring accents, capitals and extra spaces. Naming the dictionary makes it safe to call immutable.
create function public.plain_name(p_name text)
returns text
language sql immutable strict set search_path = ''
as $$
  select lower(extensions.unaccent('extensions.unaccent'::regdictionary, btrim(regexp_replace(p_name, '\s+', ' ', 'g'))));
$$;

-- People who review what the community proposes. Rows are only added directly in the database.
create table public.moderators (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

-- Approved types, always in both languages.
create table public.vendor_types (
  id uuid primary key default gen_random_uuid(),
  name_es text not null check (char_length(btrim(name_es)) between 1 and 40),
  name_en text not null check (char_length(btrim(name_en)) between 1 and 40),
  plain_es text generated always as (public.plain_name(name_es)) stored unique,
  plain_en text generated always as (public.plain_name(name_en)) stored unique,
  -- Offered for things the party owner brings, without a vendor.
  is_basic boolean not null default false,
  created_at timestamptz not null default now()
);

create type public.proposal_status as enum ('pending', 'approved', 'rejected');

-- One row per name, however many people propose it.
create table public.vendor_type_proposals (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 40),
  plain_name text generated always as (public.plain_name(name)) stored unique,
  status public.proposal_status not null default 'pending',
  -- What it became, once approved or merged.
  type_id uuid references public.vendor_types (id) on delete set null,
  created_at timestamptz not null default now()
);
create index vendor_type_proposals_type_id_idx on public.vendor_type_proposals (type_id);

insert into public.vendor_types (name_es, name_en, is_basic, created_at) values
  ('Comida', 'Food', true, now()),
  ('Aperitivos', 'Snacks', true, now() + interval '1 millisecond'),
  ('Entretenimiento', 'Entertainment', true, now() + interval '2 milliseconds');

-- The fixed list becomes the first approved types.
alter table public.vendor_offers
  add column type_id uuid references public.vendor_types (id) on delete set null,
  add column proposal_id uuid references public.vendor_type_proposals (id) on delete set null;
alter table public.event_items
  add column type_id uuid references public.vendor_types (id) on delete set null;

update public.vendor_offers o set type_id = t.id
from public.vendor_types t
where t.name_en = case o.category when 'food' then 'Food' when 'snack' then 'Snacks' else 'Entertainment' end;
update public.event_items i set type_id = t.id
from public.vendor_types t
where t.name_en = case i.category when 'food' then 'Food' when 'snack' then 'Snacks' else 'Entertainment' end;

drop function public.create_vendor(
  public.vendor_source, text, text, text, text, public.item_category, text, numeric);
drop function public.search_vendor_offers(text, public.item_category);
-- Dropping a column also drops the unique constraints that used it.
alter table public.vendor_offers drop column category, add unique (vendor_id, name);
alter table public.event_items drop column category, add unique nulls not distinct (event_id, type_id, name, vendor_id);
drop type public.item_category;

create index vendor_offers_type_id_idx on public.vendor_offers (type_id);
create index vendor_offers_proposal_id_idx on public.vendor_offers (proposal_id);
create index event_items_type_id_idx on public.event_items (type_id);

alter table public.moderators enable row level security;
alter table public.vendor_types enable row level security;
alter table public.vendor_type_proposals enable row level security;
revoke all on public.moderators, public.vendor_types, public.vendor_type_proposals from anon, authenticated;
grant select (id, name_es, name_en, is_basic, created_at) on public.vendor_types to authenticated;
grant all on public.moderators, public.vendor_types, public.vendor_type_proposals to service_role;
create policy "Everyone signed in sees types" on public.vendor_types
  for select to authenticated using (true);

-- By column, because which proposal an offer waits for is private.
revoke all on public.vendor_offers from authenticated;
grant select (id, vendor_id, type_id, name, price_from, created_at) on public.vendor_offers to authenticated;
grant insert (vendor_id, type_id, name, price_from) on public.vendor_offers to authenticated;

create function public.is_moderator()
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.moderators where user_id = (select auth.uid()));
$$;

create function public.require_moderator()
returns void
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not public.is_moderator() then
    raise exception 'Only for moderators' using errcode = 'insufficient_privilege';
  end if;
end;
$$;

-- Turns a proposed name into an existing type if there is one, and otherwise into a proposal.
create function public.resolve_type(p_name text, out type_id uuid, out proposal_id uuid)
language plpgsql volatile security definer set search_path = ''
as $$
begin
  select t.id into type_id from public.vendor_types t
  where public.plain_name(p_name) in (t.plain_es, t.plain_en) limit 1;
  if found then
    return;
  end if;
  insert into public.vendor_type_proposals (name) values (btrim(regexp_replace(p_name, '\s+', ' ', 'g')))
  on conflict (plain_name) do nothing;
  -- Waits for a moderator deciding on it right now, so the offer can't miss the decision.
  select p.id, p.type_id into proposal_id, type_id from public.vendor_type_proposals p
  where p.plain_name = public.plain_name(p_name) for share;
end;
$$;

-- Adds a vendor and what it offers in a single step, with an approved type or a proposed one.
create function public.create_vendor(
  p_source public.vendor_source, p_name text, p_city text, p_contact text, p_currency text,
  p_offer text, p_price_from numeric, p_type_id uuid, p_proposed_type text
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
  insert into public.vendors (created_by, source, name, city, contact, currency)
  values (auth.uid(), p_source, btrim(p_name), btrim(p_city), btrim(p_contact), p_currency)
  returning id into v_id;
  insert into public.vendor_offers (vendor_id, type_id, proposal_id, name, price_from)
  values (v_id, v_type_id, v_proposal_id, btrim(p_offer), p_price_from);
  return v_id;
end;
$$;

-- As before, but by approved type, whose names can also be searched for.
create function public.search_vendor_offers(p_query text, p_type_id uuid default null)
returns table (
  offer_id uuid, vendor_id uuid, vendor_name text, type_id uuid, name text, city text,
  currency text, price_from numeric, source public.vendor_source, promoted_until timestamptz, recommendations integer
)
language sql stable security invoker set search_path = ''
as $$
  with found as (
    select o.id as offer_id, v.id as vendor_id, v.name as vendor_name, o.type_id, o.name, v.city, v.currency,
      o.price_from, v.source, v.promoted_until, v.recommendations,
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
  select offer_id, vendor_id, vendor_name, type_id, name, city, currency, price_from, source, promoted_until,
    recommendations
  from found
  where place <= case when promoted then 10 else 40 end
  order by place, offer_id;
$$;

-- Approved types with how many vendors use each one, the most used first.
create function public.vendor_types_by_use()
returns table (id uuid, name_es text, name_en text, is_basic boolean, vendors bigint)
language sql stable security invoker set search_path = ''
as $$
  select t.id, t.name_es, t.name_en, t.is_basic, count(distinct v.id) as vendors
  from public.vendor_types t
  left join public.vendor_offers o on o.type_id = t.id
  left join public.vendors v on v.id = o.vendor_id and not v.hidden
  group by t.id, t.name_es, t.name_en, t.is_basic, t.created_at
  order by vendors desc, t.is_basic desc, t.created_at;
$$;

-- What the vendor's creator proposed and still waits for a moderator.
create function public.my_type_proposals(p_vendor_id uuid)
returns table (offer_id uuid, name text)
language sql stable security definer set search_path = ''
as $$
  select o.id, p.name
  from public.vendor_offers o
  join public.vendor_type_proposals p on p.id = o.proposal_id and p.status = 'pending'
  where o.vendor_id = p_vendor_id and public.is_my_vendor(p_vendor_id);
$$;

-- What most people propose goes first. One person adding many vendors counts once.
create function public.list_type_proposals()
returns table (id uuid, name text, status public.proposal_status, people bigint, vendors bigint)
language plpgsql stable security definer set search_path = ''
as $$
#variable_conflict use_column
begin
  perform public.require_moderator();
  return query
    select p.id, p.name, p.status, count(distinct v.created_by), count(distinct v.id)
    from public.vendor_type_proposals p
    left join public.vendor_offers o on o.proposal_id = p.id
    left join public.vendors v on v.id = o.vendor_id
    group by p.id
    order by count(distinct v.created_by) desc, count(distinct v.id) desc, p.created_at;
end;
$$;

-- Merges a proposal into a type: every vendor that proposed it gets the type, and so do the party items from them.
create function public.merge_type_proposal(p_proposal_id uuid, p_type_id uuid)
returns void
language plpgsql volatile security definer set search_path = ''
as $$
begin
  perform public.require_moderator();
  update public.vendor_type_proposals set status = 'approved', type_id = p_type_id
  where id = p_proposal_id and status <> 'approved';
  if not found then
    raise exception 'This proposal was already decided';
  end if;
  update public.vendor_offers set type_id = p_type_id where proposal_id = p_proposal_id;
  update public.event_items i set type_id = p_type_id
  from public.vendor_offers o
  where o.proposal_id = p_proposal_id and i.vendor_id = o.vendor_id and i.name = o.name;
end;
$$;

create function public.approve_type_proposal(p_proposal_id uuid, p_name_es text, p_name_en text)
returns uuid
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_type_id uuid;
begin
  perform public.require_moderator();
  insert into public.vendor_types (name_es, name_en) values (btrim(p_name_es), btrim(p_name_en))
  returning id into v_type_id;
  perform public.merge_type_proposal(p_proposal_id, v_type_id);
  return v_type_id;
end;
$$;

create function public.reject_type_proposal(p_proposal_id uuid)
returns void
language plpgsql volatile security definer set search_path = ''
as $$
begin
  perform public.require_moderator();
  update public.vendor_type_proposals set status = 'rejected' where id = p_proposal_id and status = 'pending';
end;
$$;

revoke all on function public.require_moderator() from public, anon, authenticated;
revoke all on function public.resolve_type(text) from public, anon, authenticated;
revoke all on function public.plain_name(text) from public, anon;
revoke all on function public.is_moderator() from public, anon;
revoke all on function public.create_vendor(
  public.vendor_source, text, text, text, text, text, numeric, uuid, text) from public, anon;
revoke all on function public.search_vendor_offers(text, uuid) from public, anon;
revoke all on function public.vendor_types_by_use() from public, anon;
revoke all on function public.my_type_proposals(uuid) from public, anon;
revoke all on function public.list_type_proposals() from public, anon;
revoke all on function public.merge_type_proposal(uuid, uuid) from public, anon;
revoke all on function public.approve_type_proposal(uuid, text, text) from public, anon;
revoke all on function public.reject_type_proposal(uuid) from public, anon;
grant execute on function public.plain_name(text) to authenticated, service_role;
grant execute on function public.is_moderator() to authenticated;
grant execute on function public.create_vendor(
  public.vendor_source, text, text, text, text, text, numeric, uuid, text) to authenticated;
grant execute on function public.search_vendor_offers(text, uuid) to authenticated;
grant execute on function public.vendor_types_by_use() to authenticated;
grant execute on function public.my_type_proposals(uuid) to authenticated;
grant execute on function public.list_type_proposals() to authenticated;
grant execute on function public.merge_type_proposal(uuid, uuid) to authenticated;
grant execute on function public.approve_type_proposal(uuid, text, text) to authenticated;
grant execute on function public.reject_type_proposal(uuid) to authenticated;
