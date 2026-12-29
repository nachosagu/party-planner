-- Accounts that become moderators in every environment, even if they sign up later. Only a SHA-256 hash of the
-- lowercase email is kept, so the addresses can't be read here.
create table public.moderator_emails (
  email_hash text primary key check (email_hash ~ '^[0-9a-f]{64}$'),
  -- Says who it is, as the hash doesn't.
  label text not null check (char_length(label) between 1 and 100),
  created_at timestamptz not null default now()
);
alter table public.moderator_emails enable row level security;
revoke all on public.moderator_emails from anon, authenticated;
grant all on public.moderator_emails to service_role;

create function public.hash_email(p_email text)
returns text
language sql immutable strict set search_path = ''
as $$
  select encode(sha256(convert_to(lower(btrim(p_email)), 'UTF8')), 'hex');
$$;

-- Waits until the email is confirmed, so nobody becomes a moderator with an address that isn't theirs.
create function public.add_listed_moderator()
returns trigger
language plpgsql volatile security definer set search_path = ''
as $$
begin
  if new.email_confirmed_at is not null
    and exists (select 1 from public.moderator_emails where email_hash = public.hash_email(new.email)) then
    insert into public.moderators (user_id) values (new.id) on conflict do nothing;
  end if;
  return null;
end;
$$;
revoke all on function public.hash_email(text) from public, anon, authenticated;
revoke all on function public.add_listed_moderator() from public, anon, authenticated;

create trigger add_listed_moderator
  after insert or update of email, email_confirmed_at on auth.users
  for each row execute function public.add_listed_moderator();

insert into public.moderator_emails (email_hash, label) values
  ('5b9a3451ee8a25a22b5c0fdba9fc64cb09092adf9b0ad267dde11f61de74fc24', 'owner');

-- Accounts that already exist.
insert into public.moderators (user_id)
select u.id
from auth.users u
join public.moderator_emails m on m.email_hash = public.hash_email(u.email)
where u.email_confirmed_at is not null
on conflict do nothing;
