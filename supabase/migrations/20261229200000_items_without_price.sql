-- Planners list what they have in mind before they know what it costs. Null means not known yet, and 0 means free.
alter table public.agreed_items alter column price drop not null;
