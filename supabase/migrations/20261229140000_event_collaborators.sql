-- People who plan a party together with its owner. They choose the name the others see, because emails are private.
create table public.event_collaborators (
  event_id uuid not null references public.events (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 100),
  created_at timestamptz not null default now(),
  primary key (event_id, user_id)
);
create index event_collaborators_user_id_idx on public.event_collaborators (user_id);

-- Whoever has this link can join. It is separate from the guests' link, which only lets them reply.
alter table public.events add column collaborator_token uuid not null unique default gen_random_uuid();

-- Skips row-level security, because the policies of events and collaborators would otherwise check each other forever.
create function public.my_event_ids()
returns setof uuid
language sql stable security definer set search_path = ''
as $$
  select id from public.events where owner_id = (select auth.uid())
  union
  select event_id from public.event_collaborators where user_id = (select auth.uid());
$$;
revoke all on function public.my_event_ids() from public, anon;
grant execute on function public.my_event_ids() to authenticated;

alter table public.event_collaborators enable row level security;
revoke all on public.event_collaborators from anon, authenticated;
grant select, delete on public.event_collaborators to authenticated;
grant all on public.event_collaborators to service_role;
create policy "Planners see each other" on public.event_collaborators
  for select to authenticated using (event_id in (select public.my_event_ids()));
create policy "Collaborators leave" on public.event_collaborators
  for delete to authenticated using (user_id = (select auth.uid()));

-- By column, so nobody can change a party's owner or its links.
revoke insert, update on public.events from authenticated;
grant insert (title, description, location, location_place_id, starts_at, currency, budget, step, place_price)
  on public.events to authenticated;
grant update (title, description, location, location_place_id, starts_at, currency, budget, step, place_price)
  on public.events to authenticated;

drop policy "Owners manage their events" on public.events;
-- The owner is checked directly too, because my_event_ids can't see a party while it is being created.
create policy "Planners see their events" on public.events
  for select to authenticated
  using (owner_id = (select auth.uid()) or id in (select public.my_event_ids()));
create policy "People create their own events" on public.events
  for insert to authenticated with check (owner_id = (select auth.uid()));
create policy "Planners edit their events" on public.events
  for update to authenticated
  using (id in (select public.my_event_ids()))
  with check (id in (select public.my_event_ids()));
create policy "Owners delete their events" on public.events
  for delete to authenticated using (owner_id = (select auth.uid()));

alter policy "Owners manage tasks" on public.tasks
  using (event_id in (select public.my_event_ids()))
  with check (event_id in (select public.my_event_ids()));
alter policy "Owners manage tasks" on public.tasks rename to "Planners manage tasks";
alter policy "Owners manage expenses" on public.expenses
  using (event_id in (select public.my_event_ids()))
  with check (event_id in (select public.my_event_ids()));
alter policy "Owners manage expenses" on public.expenses rename to "Planners manage expenses";
alter policy "Owners manage items" on public.event_items
  using (event_id in (select public.my_event_ids()))
  with check (event_id in (select public.my_event_ids()));
alter policy "Owners manage items" on public.event_items rename to "Planners manage items";

-- A guest can come from another planner's contacts, which are private. So where a guest came from is only checked
-- when adding them, and can't be changed later.
revoke update on public.guests from authenticated;
grant update (name, status, party_size, note) on public.guests to authenticated;
drop policy "Owners manage guests" on public.guests;
create policy "Planners see guests" on public.guests
  for select to authenticated using (event_id in (select public.my_event_ids()));
create policy "Planners add guests from their own contacts" on public.guests
  for insert to authenticated
  with check (
    event_id in (select public.my_event_ids())
    and (contact_id is null or contact_id in (select id from public.contacts))
    and (group_id is null or group_id in (select id from public.contact_groups))
  );
create policy "Planners edit guests" on public.guests
  for update to authenticated
  using (event_id in (select public.my_event_ids()))
  with check (event_id in (select public.my_event_ids()));
create policy "Planners remove guests" on public.guests
  for delete to authenticated using (event_id in (select public.my_event_ids()));

-- What a visitor sees before joining.
create function public.get_collaboration(p_token uuid)
returns jsonb
language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object('title', title, 'starts_at', starts_at)
  from public.events where collaborator_token = p_token;
$$;

-- Returns the party. Nothing changes for its owner, or for someone who already joined.
create function public.join_event(p_token uuid, p_name text)
returns uuid
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_event_id uuid;
begin
  -- The row lock makes the limit hold when several people join at once.
  select id into v_event_id from public.events where collaborator_token = p_token for update;
  if not found then
    raise exception 'Invitation not found';
  end if;
  if v_event_id in (select public.my_event_ids()) then
    return v_event_id;
  end if;
  if (select count(*) from public.event_collaborators where event_id = v_event_id) >= 20 then
    raise exception 'A party has at most 20 collaborators';
  end if;
  insert into public.event_collaborators (event_id, user_id, name) values (v_event_id, auth.uid(), btrim(p_name));
  return v_event_id;
end;
$$;

-- Also replaces the link, so they can't come back with the old one.
create function public.remove_collaborator(p_event_id uuid, p_user_id uuid)
returns void
language plpgsql volatile security definer set search_path = ''
as $$
begin
  update public.events set collaborator_token = gen_random_uuid()
  where id = p_event_id and owner_id = auth.uid();
  if not found then
    raise exception 'Only the owner can remove collaborators' using errcode = 'insufficient_privilege';
  end if;
  delete from public.event_collaborators where event_id = p_event_id and user_id = p_user_id;
end;
$$;

revoke all on function public.get_collaboration(uuid) from public;
revoke all on function public.join_event(uuid, text) from public, anon;
revoke all on function public.remove_collaborator(uuid, uuid) from public, anon;
grant execute on function public.get_collaboration(uuid) to anon, authenticated;
grant execute on function public.join_event(uuid, text) to authenticated;
grant execute on function public.remove_collaborator(uuid, uuid) to authenticated;
