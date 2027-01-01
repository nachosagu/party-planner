-- Edits one of the user's contact groups from a party where it is invited, and updates that party in the same step.
-- Other parties stay as they are. Row-level security applies to everything it does.
create function public.save_guest_group(
  p_event_id uuid, p_group_id uuid, p_name text, p_contact_ids uuid[], p_new_members jsonb
)
returns void
language plpgsql volatile security invoker set search_path = ''
as $$
declare
  v_before uuid[];
begin
  if not exists (select 1 from public.my_event_ids() as mine (id) where mine.id = p_event_id) then
    raise exception 'Party not found';
  end if;
  if p_group_id is null then
    raise exception 'Group not found';
  end if;

  v_before := array(select contact_id from public.contact_group_members where group_id = p_group_id);
  perform public.save_contact_group(p_group_id, p_name, p_contact_ids, p_new_members);

  -- With a shared invitation, it covers whoever is in the group now. A reply already says how many come.
  update public.guests set
    name = btrim(p_name),
    party_size = case
      when status = 'pending' then (select count(*) from public.contact_group_members where group_id = p_group_id)
      else party_size
    end
  where event_id = p_event_id and group_id = p_group_id;
  if found then
    return;
  end if;

  -- Otherwise each member has their own invitation, so whoever joins gets one. Whoever leaves keeps theirs.
  insert into public.guests (event_id, name, contact_id)
  select p_event_id, c.name, c.id
  from public.contact_group_members m
  join public.contacts c on c.id = m.contact_id
  where m.group_id = p_group_id and m.contact_id <> all (v_before)
  on conflict do nothing;
end;
$$;

revoke all on function public.save_guest_group(uuid, uuid, text, uuid[], jsonb) from public, anon;
grant execute on function public.save_guest_group(uuid, uuid, text, uuid[], jsonb) to authenticated;
