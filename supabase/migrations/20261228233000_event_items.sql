create type public.item_category as enum ('food', 'snack', 'entertainment');

-- What the owner plans to have at the party. The place lives in events.location.
create table public.event_items (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events (id) on delete cascade,
  category public.item_category not null,
  name text not null check (char_length(name) between 1 and 100),
  created_at timestamptz not null default now(),
  -- Also serves lookups by event. Tapping an idea twice adds it once.
  unique (event_id, category, name)
);

alter table public.event_items enable row level security;

revoke all on public.event_items from anon, authenticated;
grant select, insert, update, delete on public.event_items to authenticated;

create policy "Owners manage items" on public.event_items
  for all to authenticated
  using (event_id in (select id from public.events where owner_id = (select auth.uid())))
  with check (event_id in (select id from public.events where owner_id = (select auth.uid())));
