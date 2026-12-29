-- What was paid for each idea, in the party's currency.
create type public.payment_method as enum ('cash', 'transfer');
create type public.payment_status as enum ('paid', 'lost');
create type public.commission_source as enum ('bank', 'store', 'other');

create function public.valid_labels(p_labels text[])
returns boolean
language sql immutable set search_path = ''
as $$
  select cardinality(p_labels) <= 10
    and not exists (
      select 1 from unnest(p_labels) as label
      where label is null or label <> btrim(label) or char_length(label) not between 1 and 50
    );
$$;
revoke all on function public.valid_labels(text[]) from public, anon;
-- Whoever writes a row runs its checks.
grant execute on function public.valid_labels(text[]) to authenticated, service_role;

alter table public.event_items add unique (event_id, id);

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events (id) on delete cascade,
  item_id uuid not null,
  amount numeric(12, 2) not null check (amount > 0),
  -- On top of the amount.
  commission numeric(12, 2) not null default 0 check (commission >= 0),
  commission_by public.commission_source,
  method public.payment_method not null,
  paid_on date not null,
  labels text[] not null default '{}' check (public.valid_labels(labels)),
  -- The part of the amount that comes back after the party.
  deposit numeric(12, 2) not null default 0 check (deposit >= 0),
  -- How much of the deposit came back. Missing while waiting for it.
  deposit_returned numeric(12, 2) check (deposit_returned >= 0),
  status public.payment_status not null default 'paid',
  created_at timestamptz not null default now(),
  unique (event_id, id),
  check (commission > 0 or commission_by is null),
  check (deposit <= amount),
  check (deposit_returned <= deposit),
  -- An idea with payments can't be deleted, only cancelled. "No action" still lets its whole party be deleted.
  foreign key (event_id, item_id) references public.event_items (event_id, id) on delete no action
);
create index payments_item_idx on public.payments (event_id, item_id);

-- The file is in storage, at <event_id>/<payment_id>/<id>.
create table public.payment_attachments (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null,
  payment_id uuid not null,
  name text not null check (char_length(name) between 1 and 200),
  created_at timestamptz not null default now(),
  foreign key (event_id, payment_id) references public.payments (event_id, id) on delete cascade
);
create index payment_attachments_payment_idx on public.payment_attachments (event_id, payment_id);

alter table public.payments enable row level security;
alter table public.payment_attachments enable row level security;
revoke all on public.payments, public.payment_attachments from anon, authenticated;
grant select, insert, delete on public.payments, public.payment_attachments to authenticated;
grant update (status, deposit_returned) on public.payments to authenticated;
grant all on public.payments, public.payment_attachments to service_role;

create policy "Planners manage payments" on public.payments
  for all to authenticated
  using (event_id in (select public.my_event_ids()))
  with check (event_id in (select public.my_event_ids()));
create policy "Planners manage attachments" on public.payment_attachments
  for all to authenticated
  using (event_id in (select public.my_event_ids()))
  with check (event_id in (select public.my_event_ids()));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'payment-attachments', 'payment-attachments', false, 10485760,
  array['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif', 'application/pdf']
);

create policy "Planners see payment files" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'payment-attachments'
    and (storage.foldername(name))[1] in (select id::text from public.my_event_ids() as id)
  );
-- Payments are limited to the user's own parties by their own policy.
create policy "Planners add payment files" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'payment-attachments'
    and exists (
      select 1 from public.payments p
      where p.event_id::text = (storage.foldername(objects.name))[1]
        and p.id::text = (storage.foldername(objects.name))[2]
    )
  );
create policy "Planners delete payment files" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'payment-attachments'
    and (storage.foldername(name))[1] in (select id::text from public.my_event_ids() as id)
  );

-- Takes an idea out of the party. What was paid for it is lost, except payments that are only a deposit.
create function public.cancel_item(p_item_id uuid)
returns void
language plpgsql volatile security invoker set search_path = ''
as $$
begin
  update public.event_items set kept = false where id = p_item_id;
  update public.payments set status = 'lost' where item_id = p_item_id and deposit < amount;
end;
$$;
revoke all on function public.cancel_item(uuid) from public, anon;
grant execute on function public.cancel_item(uuid) to authenticated;
