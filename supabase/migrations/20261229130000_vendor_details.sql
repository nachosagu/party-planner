-- The single "phone or email" text becomes separate details, all of them optional.
alter table public.vendors
  add column phone text not null default '' check (phone = '' or phone ~ '^\+?[0-9 ().-]{5,50}$'),
  add column email text not null default ''
    check (email = '' or (char_length(email) <= 320 and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$')),
  -- Shown as a link, so only web pages are allowed.
  add column website text not null default ''
    check (website = '' or (char_length(website) <= 300 and website ~ '^https?://[^\s]+$')),
  add column instagram text not null default '' check (instagram = '' or instagram ~ '^[A-Za-z0-9._]{1,30}$'),
  add column address text not null default '' check (char_length(address) <= 300),
  add column hours text not null default '' check (char_length(hours) <= 300),
  add column description text not null default '' check (char_length(description) <= 1000);

-- Anything that is neither a phone number nor an email address is kept in the description.
update public.vendors set
  phone = case when btrim(contact) ~ '^\+?[0-9 ().-]{5,50}$' then btrim(contact) else '' end,
  email = case when btrim(contact) ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then btrim(contact) else '' end;
update public.vendors set description = btrim(contact) where phone = '' and email = '';

drop function public.create_vendor(
  public.vendor_source, text, text, text, text, text, numeric, uuid, text);
alter table public.vendors drop column contact;
grant select (phone, email, website, instagram, address, hours, description) on public.vendors to authenticated;

-- Who added each offer. Private, like who created the vendor.
alter table public.vendor_offers add column added_by uuid default auth.uid() references auth.users (id) on delete set null;
update public.vendor_offers o set added_by = v.created_by from public.vendors v where v.id = o.vendor_id;
create index vendor_offers_added_by_idx on public.vendor_offers (added_by);

create type public.vendor_field as enum (
  'name', 'city', 'phone', 'email', 'website', 'instagram', 'address', 'hours', 'description', 'offer'
);
create type public.change_status as enum ('applied', 'pending', 'rejected', 'undone');

-- What people added or want to change, so moderators can decide on it or undo it.
create table public.vendor_changes (
  id uuid primary key default gen_random_uuid(),
  vendor_id uuid not null references public.vendors (id) on delete cascade,
  user_id uuid references auth.users (id) on delete set null,
  field public.vendor_field not null,
  -- Only for a new offer.
  offer_id uuid references public.vendor_offers (id) on delete cascade,
  old_value text not null default '',
  new_value text not null check (char_length(new_value) <= 1000),
  status public.change_status not null,
  created_at timestamptz not null default now()
);
create index vendor_changes_vendor_id_idx on public.vendor_changes (vendor_id);
create index vendor_changes_user_id_idx on public.vendor_changes (user_id);
create index vendor_changes_offer_id_idx on public.vendor_changes (offer_id);
-- Each person has one open suggestion per detail. A newer one replaces it.
create unique index vendor_changes_pending_key on public.vendor_changes (vendor_id, user_id, field) where status = 'pending';

alter table public.vendor_changes enable row level security;
revoke all on public.vendor_changes from anon, authenticated;
grant all on public.vendor_changes to service_role;

-- Fills in a missing detail, or changes it if the user created the vendor. For anyone else a change waits
-- for a moderator. Returns 'applied' or 'pending'.
create function public.save_vendor_detail(p_vendor_id uuid, p_field public.vendor_field, p_value text)
returns public.change_status
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_vendor public.vendors;
  v_old text;
  v_new text := btrim(p_value);
  v_mine boolean;
  v_status public.change_status;
begin
  if p_field = 'offer' then
    raise exception 'Not a detail' using errcode = 'check_violation';
  end if;
  -- The lock makes the second of two people filling the same gap see the first one's answer.
  select * into v_vendor from public.vendors where id = p_vendor_id and not hidden for update;
  if not found then
    raise exception 'Vendor not found';
  end if;
  v_old := to_jsonb(v_vendor) ->> p_field::text;
  v_mine := v_vendor.created_by is not distinct from auth.uid();
  if v_new = v_old then
    return 'applied';
  end if;
  if v_new = '' and not v_mine then
    raise exception 'Only the creator can remove a detail' using errcode = 'check_violation';
  end if;

  v_status := case when v_mine or v_old = '' then 'applied' else 'pending' end;
  if v_status = 'applied' then
    execute format('update public.vendors set %I = $1 where id = $2', p_field) using v_new, p_vendor_id;
  end if;
  insert into public.vendor_changes (vendor_id, user_id, field, old_value, new_value, status)
  values (p_vendor_id, auth.uid(), p_field, v_old, v_new, v_status)
  on conflict (vendor_id, user_id, field) where status = 'pending'
    do update set old_value = excluded.old_value, new_value = excluded.new_value, created_at = now();
  return v_status;
end;
$$;

-- Shared by new vendors and by offers added later.
create function public.insert_offer(
  p_vendor_id uuid, p_offer text, p_price_from numeric, p_type_id uuid, p_proposed_type text
)
returns uuid
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_id uuid;
  v_type_id uuid := p_type_id;
  v_proposal_id uuid;
begin
  if v_type_id is null then
    if btrim(coalesce(p_proposed_type, '')) = '' then
      raise exception 'Choose or propose a type' using errcode = 'check_violation';
    end if;
    select r.type_id, r.proposal_id into v_type_id, v_proposal_id from public.resolve_type(p_proposed_type) r;
  end if;
  insert into public.vendor_offers (vendor_id, type_id, proposal_id, name, price_from, added_by)
  values (p_vendor_id, v_type_id, v_proposal_id, btrim(p_offer), p_price_from, auth.uid())
  returning id into v_id;
  return v_id;
end;
$$;

create function public.add_vendor_offer(
  p_vendor_id uuid, p_offer text, p_price_from numeric, p_type_id uuid, p_proposed_type text
)
returns uuid
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_id uuid;
begin
  if not exists (select 1 from public.vendors where id = p_vendor_id and not hidden) then
    raise exception 'Vendor not found';
  end if;
  v_id := public.insert_offer(p_vendor_id, p_offer, p_price_from, p_type_id, p_proposed_type);
  insert into public.vendor_changes (vendor_id, user_id, field, offer_id, new_value, status)
  values (p_vendor_id, auth.uid(), 'offer', v_id, btrim(p_offer), 'applied');
  return v_id;
end;
$$;

create function public.create_vendor(
  p_source public.vendor_source, p_name text, p_city text, p_phone text, p_email text, p_currency text,
  p_offer text, p_price_from numeric, p_type_id uuid, p_proposed_type text
)
returns uuid
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_id uuid;
begin
  insert into public.vendors (created_by, source, name, city, phone, email, currency)
  values (auth.uid(), p_source, btrim(p_name), btrim(p_city), btrim(p_phone), btrim(p_email), p_currency)
  returning id into v_id;
  perform public.insert_offer(v_id, p_offer, p_price_from, p_type_id, p_proposed_type);
  return v_id;
end;
$$;

-- Proposals now belong to whoever added the offer, who may not be the vendor's creator.
create or replace function public.my_type_proposals(p_vendor_id uuid)
returns table (offer_id uuid, name text)
language sql stable security definer set search_path = ''
as $$
  select o.id, p.name
  from public.vendor_offers o
  join public.vendor_type_proposals p on p.id = o.proposal_id and p.status = 'pending'
  where o.vendor_id = p_vendor_id and o.added_by = (select auth.uid());
$$;

create or replace function public.list_type_proposals()
returns table (id uuid, name text, status public.proposal_status, people bigint, vendors bigint)
language plpgsql stable security definer set search_path = ''
as $$
#variable_conflict use_column
begin
  perform public.require_moderator();
  return query
    select p.id, p.name, p.status, count(distinct o.added_by), count(distinct o.vendor_id)
    from public.vendor_type_proposals p
    left join public.vendor_offers o on o.proposal_id = p.id
    group by p.id
    order by count(distinct o.added_by) desc, count(distinct o.vendor_id) desc, p.created_at;
end;
$$;

-- Every open suggestion, oldest first, and then the latest 50 things added by people other than the creator.
create function public.list_vendor_changes()
returns table (
  id uuid, vendor_id uuid, vendor_name text, field public.vendor_field, old_value text, new_value text,
  status public.change_status
)
language plpgsql stable security definer set search_path = ''
as $$
#variable_conflict use_column
begin
  perform public.require_moderator();
  return query
    (select c.id, c.vendor_id, v.name, c.field, to_jsonb(v) ->> c.field::text, c.new_value, c.status
     from public.vendor_changes c join public.vendors v on v.id = c.vendor_id
     where c.status = 'pending' order by c.created_at)
    union all
    (select c.id, c.vendor_id, v.name, c.field, c.old_value, c.new_value, c.status
     from public.vendor_changes c join public.vendors v on v.id = c.vendor_id
     where c.status = 'applied' and c.user_id is distinct from v.created_by
     order by c.created_at desc limit 50);
end;
$$;

create function public.decide_vendor_change(p_change_id uuid, p_accept boolean)
returns void
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_change public.vendor_changes;
  v_old text;
begin
  perform public.require_moderator();
  select * into v_change from public.vendor_changes where id = p_change_id and status = 'pending' for update;
  if not found then
    raise exception 'This change was already decided';
  end if;
  if not p_accept then
    update public.vendor_changes set status = 'rejected' where id = p_change_id;
    return;
  end if;
  select to_jsonb(v) ->> v_change.field::text into v_old from public.vendors v where v.id = v_change.vendor_id for update;
  execute format('update public.vendors set %I = $1 where id = $2', v_change.field)
    using v_change.new_value, v_change.vendor_id;
  update public.vendor_changes set status = 'applied', old_value = v_old where id = p_change_id;
end;
$$;

-- Puts back what was there before. A detail that changed again since then is left as it is.
create function public.undo_vendor_change(p_change_id uuid)
returns void
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_change public.vendor_changes;
begin
  perform public.require_moderator();
  select * into v_change from public.vendor_changes where id = p_change_id and status = 'applied' for update;
  if not found then
    raise exception 'This change was already undone';
  end if;
  if v_change.field = 'offer' then
    -- Also deletes the change itself.
    delete from public.vendor_offers where id = v_change.offer_id;
    return;
  end if;
  execute format('update public.vendors set %1$I = $1 where id = $2 and %1$I = $3', v_change.field)
    using v_change.old_value, v_change.vendor_id, v_change.new_value;
  update public.vendor_changes set status = 'undone' where id = p_change_id;
end;
$$;

revoke all on function public.insert_offer(uuid, text, numeric, uuid, text) from public, anon, authenticated;
revoke all on function public.save_vendor_detail(uuid, public.vendor_field, text) from public, anon;
revoke all on function public.add_vendor_offer(uuid, text, numeric, uuid, text) from public, anon;
revoke all on function public.create_vendor(
  public.vendor_source, text, text, text, text, text, text, numeric, uuid, text) from public, anon;
revoke all on function public.list_vendor_changes() from public, anon;
revoke all on function public.decide_vendor_change(uuid, boolean) from public, anon;
revoke all on function public.undo_vendor_change(uuid) from public, anon;
grant execute on function public.save_vendor_detail(uuid, public.vendor_field, text) to authenticated;
grant execute on function public.add_vendor_offer(uuid, text, numeric, uuid, text) to authenticated;
grant execute on function public.create_vendor(
  public.vendor_source, text, text, text, text, text, text, numeric, uuid, text) to authenticated;
grant execute on function public.list_vendor_changes() to authenticated;
grant execute on function public.decide_vendor_change(uuid, boolean) to authenticated;
grant execute on function public.undo_vendor_change(uuid) to authenticated;
