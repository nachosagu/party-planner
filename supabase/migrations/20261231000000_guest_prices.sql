-- Kids are part of expected_guests, because some things cost less for them.
alter table public.events
  add column expected_kids integer not null default 0,
  add constraint events_expected_kids_check check (expected_kids between 0 and coalesce(expected_guests, 0));
grant insert (expected_kids), update (expected_kids) on public.events to authenticated;

-- One of these:
--   {"kind": "guest", "adult": 120, "kid": 60}   for each adult and kid; a null kid pays like an adult
--   {"kind": "range", "ranges": [...]}           in total for a group of that size, as in valid_pricing
-- A missing one is fine, so nothing is checked for null.
create function public.valid_item_pricing(p_pricing jsonb)
returns boolean
language sql immutable strict set search_path = ''
as $$
  select case
    when jsonb_typeof(p_pricing) <> 'object' then false
    when p_pricing ->> 'kind' = 'guest' then
      public.valid_price(p_pricing -> 'adult')
      and p_pricing ? 'kid'
      and (p_pricing -> 'kid' = 'null'::jsonb or public.valid_price(p_pricing -> 'kid'))
      and p_pricing - array['kind', 'adult', 'kid'] = '{}'::jsonb
    when p_pricing ->> 'kind' = 'range' then public.valid_pricing(p_pricing)
    else false
  end;
$$;
revoke all on function public.valid_item_pricing(jsonb) from public, anon;
-- Whoever writes a row runs its checks.
grant execute on function public.valid_item_pricing(jsonb) to authenticated, service_role;

-- What depends on how many people come. Without it, price is what each one costs, times the quantity.
alter table public.agreed_items
  add column pricing jsonb check (public.valid_item_pricing(pricing)),
  add constraint agreed_items_one_price_check check (pricing is null or price is null);
grant update (pricing) on public.agreed_items to authenticated;
