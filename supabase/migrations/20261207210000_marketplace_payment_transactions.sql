begin;

create schema marketplace_payments;
revoke all on schema marketplace_payments from public, anon, authenticated;

create view marketplace_payments.transactions
with (security_invoker = true)
as
select
  orders.id as order_id,
  orders.listing_id,
  reservations.stripe_account_id,
  orders.stripe_session_id,
  'usd'::text as currency,
  orders.amount_cents as paid_cents,
  orders.fee_cents as marketplace_fee_cents,
  orders.amount_cents - orders.fee_cents as seller_amount_before_stripe_fees_cents,
  orders.created_at as confirmed_at
from public.orders
left join public.stripe_checkout_reservations as reservations
  on reservations.stripe_session_id = orders.stripe_session_id
where orders.status = 'paid';

revoke all on marketplace_payments.transactions from public, anon, authenticated;

commit;
