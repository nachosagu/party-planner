-- Saves guests of a party as one of the user's contact groups, to invite them together another time.
-- Their invitations stay as they are. Guests who aren't contacts yet, such as those who used the open link,
-- become contacts of the user.
-- It is a security definer because planners can't change where a guest came from, so it checks access itself.
create function public.group_guests(p_event_id uuid, p_name text, p_guest_ids uuid[])
returns uuid
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_guest record;
  v_contact_id uuid;
  v_contact_ids uuid[] := '{}';
begin
  if not exists (select 1 from public.my_event_ids() as mine (id) where mine.id = p_event_id) then
    raise exception 'Party not found';
  end if;

  -- Locked, so that grouping the same guest twice at once doesn't save two contacts.
  perform 1 from public.guests where event_id = p_event_id and id = any (p_guest_ids) order by id for update;
  if exists (
    select unnest(p_guest_ids)
    except
    select id from public.guests where event_id = p_event_id
  ) then
    raise exception 'Guest not found';
  end if;

  for v_guest in
    select id, name, contact_id, group_id from public.guests
    where event_id = p_event_id and id = any (p_guest_ids)
    order by created_at, id
  loop
    if v_guest.group_id is not null then
      raise exception 'This guest is already a group';
    end if;
    v_contact_id := v_guest.contact_id;
    if v_contact_id is null then
      insert into public.contacts (name) values (v_guest.name) returning id into v_contact_id;
      update public.guests set contact_id = v_contact_id where id = v_guest.id;
    elsif not exists (
      select 1 from public.contacts where id = v_contact_id and owner_id = (select auth.uid())
    ) then
      raise exception 'This guest is a contact of another planner';
    end if;
    v_contact_ids := v_contact_ids || v_contact_id;
  end loop;

  return public.save_contact_group(null, p_name, v_contact_ids, '[]');
end;
$$;

revoke all on function public.group_guests(uuid, text, uuid[]) from public, anon;
grant execute on function public.group_guests(uuid, text, uuid[]) to authenticated;
