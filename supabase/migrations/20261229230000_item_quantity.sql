-- How many of an item to get. Its price is what each one costs, and its deposit is for all of them.
alter table public.agreed_items
  add column quantity integer not null default 1 check (quantity between 1 and 9999);
grant update (quantity) on public.agreed_items to authenticated;
