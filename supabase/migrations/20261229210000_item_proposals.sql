-- Vendors can be added to a party under a category people created, or under a new one that a moderator will review.
alter table public.event_items
  add column proposal_id uuid references public.vendor_type_proposals (id) on delete set null,
  -- Only to count how many different people propose the same.
  add column proposed_by uuid references auth.users (id) on delete set null,
  drop constraint event_items_event_id_type_id_name_vendor_id_key,
  -- With the proposal, so approving or merging one never collides with what the party already has.
  add constraint event_items_unique unique nulls not distinct (event_id, type_id, proposal_id, name, vendor_id);
create index event_items_proposal_id_idx on public.event_items (proposal_id);
create index event_items_proposed_by_idx on public.event_items (proposed_by);

-- By column, so only add_item_from_category can say what was proposed and by whom.
revoke insert, update on public.event_items from authenticated;
grant insert (
  id, event_id, type_id, name, created_at, price, kept, quantity, pricing, pricing_currency,
  vendor_id, vendor_name, vendor_contact, vendor_status
) on public.event_items to authenticated;
grant update (
  id, event_id, type_id, name, created_at, price, kept, quantity, pricing, pricing_currency,
  vendor_id, vendor_name, vendor_contact, vendor_status
) on public.event_items to authenticated;

-- Adds a vendor that is only in this party. Returns false when the category already has it.
create function public.add_item_from_category(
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
  insert into public.event_items (event_id, type_id, proposal_id, proposed_by, name, vendor_name, vendor_contact)
  values (
    p_event_id, v_type_id, v_proposal_id, case when v_proposal_id is not null then auth.uid() end,
    v_name, v_name, btrim(p_contact)
  )
  on conflict on constraint event_items_unique do nothing;
  return found;
end;
$$;

-- Categories waiting for a moderator in the parties the user plans.
create function public.my_item_proposals()
returns table (id uuid, name text)
language sql stable security definer set search_path = ''
as $$
  select p.id, p.name from public.vendor_type_proposals p
  where p.status = 'pending' and exists (
    select 1 from public.event_items i
    where i.proposal_id = p.id and i.event_id in (select public.my_event_ids())
  )
  order by p.name;
$$;

-- As before, also counting what was proposed from parties.
create or replace function public.list_type_proposals()
returns table (id uuid, name text, status public.proposal_status, people bigint, vendors bigint)
language plpgsql stable security definer set search_path = ''
as $$
#variable_conflict use_column
begin
  perform public.require_moderator();
  return query
    select p.id, p.name, p.status, count(distinct u.person), count(distinct u.vendor)
    from public.vendor_type_proposals p
    left join (
      select o.proposal_id, o.added_by as person, o.vendor_id as vendor from public.vendor_offers o
      union all
      select i.proposal_id, i.proposed_by, i.id from public.event_items i
    ) u on u.proposal_id = p.id
    group by p.id
    order by count(distinct u.person) desc, count(distinct u.vendor) desc, p.created_at;
end;
$$;

-- As before, also giving the type to what was proposed from parties.
create or replace function public.merge_type_proposal(p_proposal_id uuid, p_type_id uuid)
returns void
language plpgsql volatile security definer set search_path = ''
as $$
begin
  perform public.require_moderator();
  update public.vendor_type_proposals set status = 'approved', type_id = p_type_id
  where id = p_proposal_id and status <> 'approved';
  if not found then
    raise exception 'This proposal was already decided';
  end if;
  update public.vendor_offers set type_id = p_type_id where proposal_id = p_proposal_id;
  update public.event_items i set type_id = p_type_id
  from public.vendor_offers o
  where o.proposal_id = p_proposal_id and i.vendor_id = o.vendor_id and i.name = o.name;
  update public.event_items set type_id = p_type_id where proposal_id = p_proposal_id;
end;
$$;

revoke all on function public.add_item_from_category(uuid, text, text, uuid, text) from public, anon;
revoke all on function public.my_item_proposals() from public, anon;
grant execute on function public.add_item_from_category(uuid, text, text, uuid, text) to authenticated;
grant execute on function public.my_item_proposals() to authenticated;
