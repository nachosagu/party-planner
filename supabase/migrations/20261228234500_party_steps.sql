-- A party goes from collecting ideas, to deciding what fits the budget, to planning and vendors.
create type public.party_step as enum ('ideas', 'deciding', 'planning');
create type public.vendor_status as enum ('to_contact', 'contacted', 'booked');

alter table public.events
  add column step public.party_step not null default 'ideas',
  add column place_price numeric(12, 2) check (place_price >= 0);

-- A missing price means "not known yet", which is different from free.
alter table public.event_items
  add column price numeric(12, 2) check (price >= 0),
  add column kept boolean not null default true,
  add column vendor_name text not null default '' check (char_length(vendor_name) <= 100),
  add column vendor_contact text not null default '' check (char_length(vendor_contact) <= 200),
  add column vendor_status public.vendor_status not null default 'to_contact';

-- Parties already being planned keep showing their guests, lists and budget.
update public.events e
set step = 'planning'
where e.budget > 0
  or exists (select 1 from public.guests where event_id = e.id)
  or exists (select 1 from public.tasks where event_id = e.id)
  or exists (select 1 from public.expenses where event_id = e.id);
