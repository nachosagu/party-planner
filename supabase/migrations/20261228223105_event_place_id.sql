-- Google place ID of the location. Empty when the owner typed the place by hand.
alter table public.events
  add column location_place_id text not null default '' check (char_length(location_place_id) <= 1000);

-- Same as before, plus the place ID, so guests can open the place in Google Maps.
create or replace function public.get_invitation(p_token uuid)
returns jsonb
language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object(
    'title', e.title, 'description', e.description, 'location', e.location,
    'location_place_id', e.location_place_id, 'starts_at', e.starts_at,
    'guest', case when g.id is null then null else jsonb_build_object(
      'name', g.name, 'status', g.status, 'party_size', g.party_size, 'note', g.note) end
  )
  from public.events e
  left join public.guests g on g.event_id = e.id and g.invite_token = p_token
  where e.rsvp_token = p_token or g.id is not null
  limit 1;
$$;
