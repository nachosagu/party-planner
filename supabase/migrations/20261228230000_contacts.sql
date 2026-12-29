create type public.contact_kind as enum ('adult', 'child');

-- People the owner may invite. Some come from Google, others exist only here, such as kids without a phone.
create table public.contacts (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 100),
  phone text not null default '' check (char_length(phone) <= 50),
  email text not null default '' check (char_length(email) <= 320),
  kind public.contact_kind not null default 'adult',
  -- Google's resource name, so importing again updates the same row. Null for contacts added by hand.
  google_id text check (char_length(google_id) <= 200),
  created_at timestamptz not null default now(),
  unique (owner_id, google_id),
  unique (id, owner_id)
);
create index contacts_owner_id_idx on public.contacts (owner_id, name, id);

create table public.contact_groups (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 100),
  created_at timestamptz not null default now(),
  unique (id, owner_id)
);
create index contact_groups_owner_id_idx on public.contact_groups (owner_id, name);

-- The composite keys make sure a group only holds contacts of the same owner.
create table public.contact_group_members (
  group_id uuid not null,
  contact_id uuid not null,
  owner_id uuid not null default auth.uid(),
  primary key (group_id, contact_id),
  foreign key (group_id, owner_id) references public.contact_groups (id, owner_id) on delete cascade,
  foreign key (contact_id, owner_id) references public.contacts (id, owner_id) on delete cascade
);
create index contact_group_members_contact_id_idx on public.contact_group_members (contact_id);
create index contact_group_members_owner_id_idx on public.contact_group_members (owner_id);

alter table public.contacts enable row level security;
alter table public.contact_groups enable row level security;
alter table public.contact_group_members enable row level security;

revoke all on public.contacts, public.contact_groups, public.contact_group_members from anon, authenticated;
grant select, insert, update, delete on public.contacts, public.contact_groups, public.contact_group_members to authenticated;

create policy "Owners manage their contacts" on public.contacts
  for all to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));

create policy "Owners manage their groups" on public.contact_groups
  for all to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));

create policy "Owners manage their group members" on public.contact_group_members
  for all to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));

-- Where a guest came from. The guest stays on the list if the contact or group is deleted.
alter table public.guests
  add column contact_id uuid references public.contacts (id) on delete set null,
  add column group_id uuid references public.contact_groups (id) on delete set null,
  add unique (event_id, contact_id),
  add unique (event_id, group_id);
create index guests_contact_id_idx on public.guests (contact_id);
create index guests_group_id_idx on public.guests (group_id);

-- The subqueries run under row-level security, so they only find the owner's own rows.
alter policy "Owners manage guests" on public.guests
  with check (
    event_id in (select id from public.events where owner_id = (select auth.uid()))
    and (contact_id is null or contact_id in (select id from public.contacts))
    and (group_id is null or group_id in (select id from public.contact_groups))
  );

-- Creates a group, or replaces the name and members of an existing one, in a single step.
-- New members are saved as contacts that exist only here.
create function public.save_contact_group(
  p_id uuid, p_name text, p_contact_ids uuid[], p_new_members jsonb
)
returns uuid
language plpgsql volatile security invoker set search_path = ''
as $$
declare
  v_group_id uuid;
  v_contact_ids uuid[];
begin
  if p_id is null then
    insert into public.contact_groups (name) values (btrim(p_name)) returning id into v_group_id;
  else
    update public.contact_groups set name = btrim(p_name) where id = p_id returning id into v_group_id;
    if not found then
      raise exception 'Group not found';
    end if;
  end if;

  with added as (
    insert into public.contacts (name, kind)
    select btrim(m.name), m.kind
    from jsonb_to_recordset(p_new_members) as m (name text, kind public.contact_kind)
    returning id
  )
  select p_contact_ids || coalesce(array_agg(id), '{}') into v_contact_ids from added;

  delete from public.contact_group_members
  where group_id = v_group_id and contact_id <> all (v_contact_ids);
  insert into public.contact_group_members (group_id, contact_id)
  select v_group_id, unnest(v_contact_ids)
  on conflict do nothing;

  -- One invitation covers a group, and an invitation is for at most 20 people.
  if (select count(*) from public.contact_group_members where group_id = v_group_id) not between 1 and 20 then
    raise exception 'A group needs between 1 and 20 members';
  end if;
  return v_group_id;
end;
$$;

-- Each group becomes one guest with its number of members, and each contact one guest.
-- Whoever is already invited is skipped.
create function public.invite_contacts(p_event_id uuid, p_group_ids uuid[], p_contact_ids uuid[])
returns void
language sql volatile security invoker set search_path = ''
as $$
  insert into public.guests (event_id, name, group_id, party_size)
  select p_event_id, g.name, g.id,
    greatest(1, (select count(*) from public.contact_group_members m where m.group_id = g.id))
  from public.contact_groups g
  where g.id = any (p_group_ids)
  on conflict do nothing;

  insert into public.guests (event_id, name, contact_id)
  select p_event_id, c.name, c.id
  from public.contacts c
  where c.id = any (p_contact_ids)
  on conflict do nothing;
$$;

revoke all on function public.save_contact_group(uuid, text, uuid[], jsonb) from public, anon;
revoke all on function public.invite_contacts(uuid, uuid[], uuid[]) from public, anon;
grant execute on function public.save_contact_group(uuid, text, uuid[], jsonb) to authenticated;
grant execute on function public.invite_contacts(uuid, uuid[], uuid[]) to authenticated;
