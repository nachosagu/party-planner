-- Payments can be corrected. Their party and idea stay out, so a payment can't be moved.
grant update (amount, commission, commission_by, method, paid_on, labels, deposit) on public.payments to authenticated;
