-- New parties start in euros. Existing parties keep their currency.
alter table public.events alter column currency set default 'EUR';
