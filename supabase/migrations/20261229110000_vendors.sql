create extension if not exists unaccent with schema extensions;

create type public.vendor_source as enum ('store', 'community');

-- Real vendors, added by the business itself or by anyone who knows it.
create table public.vendors (
  id uuid primary key default gen_random_uuid(),
  created_by uuid default auth.uid() references auth.users (id) on delete set null,
  source public.vendor_source not null default 'community',
  name text not null check (char_length(btrim(name)) between 1 and 100),
  city text not null check (char_length(btrim(city)) between 1 and 100),
  contact text not null default '' check (char_length(contact) <= 200),
  currency text not null default 'EUR' check (currency ~ '^[A-Z]{3}$'),
  -- How many different pairs of people it was recommended between. Only open_recommendation changes it.
  recommendations integer not null default 0 check (recommendations >= 0),
  -- Paid vendors are shown first until this date.
  promoted_until timestamptz,
  hidden boolean not null default false,
  created_at timestamptz not null default now()
);
create index vendors_created_by_idx on public.vendors (created_by);

create table public.vendor_offers (
  id uuid primary key default gen_random_uuid(),
  vendor_id uuid not null references public.vendors (id) on delete cascade,
  category public.item_category not null,
  name text not null check (char_length(btrim(name)) between 1 and 100),
  price_from numeric(12, 2) check (price_from >= 0),
  created_at timestamptz not null default now(),
  unique (vendor_id, category, name)
);

-- One link per person and vendor, which can be sent to many friends.
create table public.recommendation_links (
  token uuid primary key default gen_random_uuid(),
  vendor_id uuid not null references public.vendors (id) on delete cascade,
  from_user uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (vendor_id, from_user)
);
create index recommendation_links_from_user_idx on public.recommendation_links (from_user);

create table public.vendor_recommendations (
  vendor_id uuid not null references public.vendors (id) on delete cascade,
  from_user uuid not null references auth.users (id) on delete cascade,
  to_user uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (vendor_id, from_user, to_user)
);
create index vendor_recommendations_from_user_idx on public.vendor_recommendations (from_user);
create index vendor_recommendations_to_user_idx on public.vendor_recommendations (to_user);

alter table public.vendors enable row level security;
alter table public.vendor_offers enable row level security;
alter table public.recommendation_links enable row level security;
alter table public.vendor_recommendations enable row level security;

revoke all on public.vendors, public.vendor_offers, public.recommendation_links, public.vendor_recommendations
  from anon, authenticated;
-- By column, so nobody can promote a vendor, change its count, or see who created it. Who recommended what
-- to whom is private, so those two tables are only reachable through the functions below.
grant select (id, source, name, city, contact, currency, recommendations, promoted_until, hidden, created_at)
  on public.vendors to authenticated;
grant insert (source, name, city, contact, currency) on public.vendors to authenticated;
grant select on public.vendor_offers to authenticated;
grant insert (vendor_id, category, name, price_from) on public.vendor_offers to authenticated;
grant all on public.vendors, public.vendor_offers, public.recommendation_links, public.vendor_recommendations
  to service_role;

create function public.is_my_vendor(p_vendor_id uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.vendors where id = p_vendor_id and created_by = (select auth.uid()));
$$;

create policy "Everyone signed in sees vendors" on public.vendors
  for select to authenticated using (not hidden);
create policy "Everyone signed in adds vendors" on public.vendors
  for insert to authenticated with check (true);
create policy "Offers are seen with their vendor" on public.vendor_offers
  for select to authenticated using (vendor_id in (select id from public.vendors));
create policy "Creators add offers" on public.vendor_offers
  for insert to authenticated with check (public.is_my_vendor(vendor_id));

-- Adds a vendor and what it offers in a single step.
create function public.create_vendor(
  p_source public.vendor_source, p_name text, p_city text, p_contact text, p_currency text,
  p_category public.item_category, p_offer text, p_price_from numeric
)
returns uuid
language plpgsql volatile security invoker set search_path = ''
as $$
declare
  v_id uuid;
begin
  insert into public.vendors (source, name, city, contact, currency)
  values (p_source, btrim(p_name), btrim(p_city), btrim(p_contact), p_currency)
  returning id into v_id;
  insert into public.vendor_offers (vendor_id, category, name, price_from)
  values (v_id, p_category, btrim(p_offer), p_price_from);
  return v_id;
end;
$$;

-- Offers where every word appears in the offer, vendor or city, ignoring case and accents. The most
-- recommended go first. Paid vendors have their own limit, so they are found however few recommendations they have.
create function public.search_vendor_offers(p_query text, p_category public.item_category default null)
returns table (
  offer_id uuid, vendor_id uuid, vendor_name text, category public.item_category, name text, city text,
  currency text, price_from numeric, source public.vendor_source, promoted_until timestamptz, recommendations integer
)
language sql stable security invoker set search_path = ''
as $$
  with found as (
    select o.id as offer_id, v.id as vendor_id, v.name as vendor_name, o.category, o.name, v.city, v.currency,
      o.price_from, v.source, v.promoted_until, v.recommendations,
      row_number() over (
        partition by coalesce(v.promoted_until > now(), false)
        order by v.recommendations desc, o.created_at desc, o.id
      ) as place,
      coalesce(v.promoted_until > now(), false) as promoted
    from public.vendor_offers o
    join public.vendors v on v.id = o.vendor_id
    where not v.hidden
      and (p_category is null or o.category = p_category)
      and not exists (
        select 1 from regexp_split_to_table(btrim(p_query), '\s+') as word
        where position(
          extensions.unaccent(lower(word))
          in extensions.unaccent(lower(concat_ws(' ', o.name, v.name, v.city)))
        ) = 0
      )
  )
  select offer_id, vendor_id, vendor_name, category, name, city, currency, price_from, source, promoted_until,
    recommendations
  from found
  where place <= case when promoted then 10 else 40 end
  order by place, offer_id;
$$;

-- Returns the signed-in user's link for a vendor. Their own store can't be recommended, because it wouldn't count.
create function public.recommend_vendor(p_vendor_id uuid)
returns uuid
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_token uuid;
begin
  if not exists (
    select 1 from public.vendors
    where id = p_vendor_id and not hidden
      and not (source = 'store' and created_by is not distinct from auth.uid())
  ) then
    raise exception 'This vendor can’t be recommended';
  end if;
  insert into public.recommendation_links (vendor_id, from_user)
  values (p_vendor_id, auth.uid())
  on conflict (vendor_id, from_user) do update set vendor_id = excluded.vendor_id
  returning token into v_token;
  return v_token;
end;
$$;

-- What a visitor sees before signing in.
create function public.get_recommendation(p_token uuid)
returns jsonb
language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object('name', v.name, 'city', v.city)
  from public.recommendation_links l
  join public.vendors v on v.id = l.vendor_id and not v.hidden
  where l.token = p_token;
$$;

-- Counts the recommendation once per pair of people, and returns the vendor. Opening your own link,
-- or one for your own store, doesn't count.
create function public.open_recommendation(p_token uuid)
returns uuid
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_vendor_id uuid;
begin
  select v.id into v_vendor_id
  from public.recommendation_links l
  join public.vendors v on v.id = l.vendor_id and not v.hidden
  where l.token = p_token;
  if not found then
    return null;
  end if;

  insert into public.vendor_recommendations (vendor_id, from_user, to_user)
  select l.vendor_id, l.from_user, auth.uid()
  from public.recommendation_links l
  join public.vendors v on v.id = l.vendor_id
  where l.token = p_token and l.from_user <> auth.uid()
    and not (v.source = 'store' and v.created_by is not distinct from auth.uid())
  on conflict do nothing;
  if found then
    update public.vendors set recommendations = recommendations + 1 where id = v_vendor_id;
  end if;
  return v_vendor_id;
end;
$$;

revoke all on function public.is_my_vendor(uuid) from public, anon;
revoke all on function public.create_vendor(
  public.vendor_source, text, text, text, text, public.item_category, text, numeric) from public, anon;
revoke all on function public.search_vendor_offers(text, public.item_category) from public, anon;
revoke all on function public.recommend_vendor(uuid) from public, anon;
revoke all on function public.open_recommendation(uuid) from public, anon;
revoke all on function public.get_recommendation(uuid) from public;
grant execute on function public.is_my_vendor(uuid) to authenticated;
grant execute on function public.create_vendor(
  public.vendor_source, text, text, text, text, public.item_category, text, numeric) to authenticated;
grant execute on function public.search_vendor_offers(text, public.item_category) to authenticated;
grant execute on function public.recommend_vendor(uuid) to authenticated;
grant execute on function public.open_recommendation(uuid) to authenticated;
grant execute on function public.get_recommendation(uuid) to anon, authenticated;

-- Where an item came from. Without a vendor, it is something the owner typed.
alter table public.event_items
  add column vendor_id uuid references public.vendors (id) on delete set null,
  drop constraint event_items_event_id_category_name_key,
  add unique nulls not distinct (event_id, category, name, vendor_id);
create index event_items_vendor_id_idx on public.event_items (vendor_id);
