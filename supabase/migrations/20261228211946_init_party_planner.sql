create type public.rsvp_status as enum ('pending', 'yes', 'maybe', 'no');
create type public.task_kind as enum ('todo', 'shopping');

create table public.events (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 120),
  description text not null default '' check (char_length(description) <= 2000),
  location text not null default '' check (char_length(location) <= 300),
  -- Wall-clock time at the venue, so it reads the same for every guest.
  starts_at timestamp not null,
  currency text not null default 'USD' check (currency ~ '^[A-Z]{3}$'),
  budget numeric(12, 2) not null default 0 check (budget >= 0),
  rsvp_token uuid not null unique default gen_random_uuid(),
  created_at timestamptz not null default now()
);
create index events_owner_id_idx on public.events (owner_id, starts_at);

create table public.guests (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 100),
  status public.rsvp_status not null default 'pending',
  party_size integer not null default 1 check (party_size between 1 and 20),
  note text not null default '' check (char_length(note) <= 500),
  invite_token uuid not null unique default gen_random_uuid(),
  created_at timestamptz not null default now()
);
create index guests_event_id_idx on public.guests (event_id, created_at);

create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events (id) on delete cascade,
  kind public.task_kind not null default 'todo',
  title text not null check (char_length(title) between 1 and 200),
  assignee text not null default '' check (char_length(assignee) <= 100),
  done boolean not null default false,
  created_at timestamptz not null default now()
);
create index tasks_event_id_idx on public.tasks (event_id, created_at);

create table public.expenses (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events (id) on delete cascade,
  label text not null check (char_length(label) between 1 and 200),
  planned numeric(12, 2) not null default 0 check (planned >= 0),
  actual numeric(12, 2) check (actual >= 0),
  created_at timestamptz not null default now()
);
create index expenses_event_id_idx on public.expenses (event_id, created_at);

alter table public.events enable row level security;
alter table public.guests enable row level security;
alter table public.tasks enable row level security;
alter table public.expenses enable row level security;

revoke all on public.events, public.guests, public.tasks, public.expenses from anon, authenticated;
grant select, insert, update, delete on public.events, public.guests, public.tasks, public.expenses to authenticated;

create policy "Owners manage their events" on public.events
  for all to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));

create policy "Owners manage guests" on public.guests
  for all to authenticated
  using (event_id in (select id from public.events where owner_id = (select auth.uid())))
  with check (event_id in (select id from public.events where owner_id = (select auth.uid())));

create policy "Owners manage tasks" on public.tasks
  for all to authenticated
  using (event_id in (select id from public.events where owner_id = (select auth.uid())))
  with check (event_id in (select id from public.events where owner_id = (select auth.uid())));

create policy "Owners manage expenses" on public.expenses
  for all to authenticated
  using (event_id in (select id from public.events where owner_id = (select auth.uid())))
  with check (event_id in (select id from public.events where owner_id = (select auth.uid())));

-- Guests have no account. They only reach data through these two functions,
-- which need an unguessable token: an event's open link or a guest's own link.
create function public.get_invitation(p_token uuid)
returns jsonb
language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object(
    'title', e.title, 'description', e.description, 'location', e.location, 'starts_at', e.starts_at,
    'guest', case when g.id is null then null else jsonb_build_object(
      'name', g.name, 'status', g.status, 'party_size', g.party_size, 'note', g.note) end
  )
  from public.events e
  left join public.guests g on g.event_id = e.id and g.invite_token = p_token
  where e.rsvp_token = p_token or g.id is not null
  limit 1;
$$;

-- Returns the guest's personal token, so they can change their reply later.
create function public.submit_rsvp(
  p_token uuid, p_name text, p_status public.rsvp_status, p_party_size integer, p_note text
)
returns uuid
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_event_id uuid;
  v_guest_token uuid;
begin
  if p_status is null or p_status = 'pending' then
    raise exception 'Choose a reply';
  end if;

  update public.guests
  set status = p_status, party_size = p_party_size, note = coalesce(p_note, '')
  where invite_token = p_token
  returning invite_token into v_guest_token;
  if found then
    return v_guest_token;
  end if;

  -- The row lock makes the guest cap hold under concurrent replies.
  select id into v_event_id from public.events where rsvp_token = p_token for update;
  if not found then
    raise exception 'Invitation not found';
  end if;
  if (select count(*) from public.guests where event_id = v_event_id) >= 500 then
    raise exception 'This guest list is full';
  end if;

  insert into public.guests (event_id, name, status, party_size, note)
  values (v_event_id, btrim(p_name), p_status, p_party_size, coalesce(p_note, ''))
  returning invite_token into v_guest_token;
  return v_guest_token;
end;
$$;

revoke all on function public.get_invitation(uuid) from public;
revoke all on function public.submit_rsvp(uuid, text, public.rsvp_status, integer, text) from public;
grant execute on function public.get_invitation(uuid) to anon, authenticated;
grant execute on function public.submit_rsvp(uuid, text, public.rsvp_status, integer, text) to anon, authenticated;
