-- What is added under a category is an idea, not a vendor, so its name is no longer saved as the vendor's too.
create or replace function public.add_item_from_category(
  p_event_id uuid, p_name text, p_contact text, p_type_id uuid, p_proposed_type text
)
returns boolean
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_name text := btrim(p_name);
  v_type_id uuid := p_type_id;
  v_proposal_id uuid;
begin
  if not exists (select 1 from public.my_event_ids() as id where id = p_event_id) then
    raise exception 'Only for people planning this party' using errcode = 'insufficient_privilege';
  end if;
  if v_type_id is null then
    if btrim(coalesce(p_proposed_type, '')) = '' then
      raise exception 'Choose or propose a type' using errcode = 'check_violation';
    end if;
    select r.type_id, r.proposal_id into v_type_id, v_proposal_id from public.resolve_type(p_proposed_type) r;
    -- Once there is a type, there is nothing to wait for.
    if v_type_id is not null then
      v_proposal_id := null;
    end if;
  end if;
  if exists (
    select 1 from public.event_items i
    where i.event_id = p_event_id and i.vendor_id is null and lower(i.name) = lower(v_name)
      and i.type_id is not distinct from v_type_id
      and (v_type_id is not null or i.proposal_id = v_proposal_id)
  ) then
    return false;
  end if;
  insert into public.event_items (event_id, type_id, proposal_id, proposed_by, name, vendor_contact)
  values (
    p_event_id, v_type_id, v_proposal_id, case when v_proposal_id is not null then auth.uid() end,
    v_name, btrim(p_contact)
  )
  on conflict on constraint event_items_unique do nothing;
  return found;
end;
$$;
