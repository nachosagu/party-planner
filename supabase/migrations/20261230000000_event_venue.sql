-- A venue from Google Maps can have a rent, saved in place_price. A plain address, or a typed place, can't.
alter table public.events add column location_is_venue boolean not null default false;
grant insert (location_is_venue), update (location_is_venue) on public.events to authenticated;

-- Google suggests addresses too, and which ones were venues wasn't saved, so this keeps every price already there.
update public.events
set location_is_venue = true
where location <> '' and (location_place_id <> '' or place_price is not null);
