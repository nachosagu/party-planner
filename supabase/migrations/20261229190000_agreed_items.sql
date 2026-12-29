-- What a vendor agreed to provide for an idea, in the party's currency. It can be anything, also what is not in the
-- vendor's offers. Together these prices replace the idea's own.
create table public.agreed_items (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events (id) on delete cascade,
  item_id uuid not null,
  description text not null check (description = btrim(description) and char_length(description) between 1 and 200),
  price numeric(12, 2) not null check (price >= 0),
  -- Asked on top of the price, and given back after the party. What was really paid is in payments.
  deposit numeric(12, 2) not null default 0 check (deposit >= 0),
  created_at timestamptz not null default now(),
  foreign key (event_id, item_id) references public.event_items (event_id, id) on delete cascade
);
create index agreed_items_item_idx on public.agreed_items (event_id, item_id);

alter table public.agreed_items enable row level security;
revoke all on public.agreed_items from anon, authenticated;
grant select, insert, delete on public.agreed_items to authenticated;
-- The party and idea stay out, so an agreed item can't be moved.
grant update (description, price, deposit) on public.agreed_items to authenticated;
grant all on public.agreed_items to service_role;

create policy "Planners manage agreed items" on public.agreed_items
  for all to authenticated
  using (event_id in (select public.my_event_ids()))
  with check (event_id in (select public.my_event_ids()));
