begin;

create table public.stripe_checkout_reservations (
  listing_id uuid primary key references public.listings (id),
  id uuid not null unique default gen_random_uuid(),
  stripe_account_id text not null,
  stripe_session_id text unique,
  amount_cents bigint not null check (amount_cents > 0),
  fee_cents bigint not null check (fee_cents between 0 and amount_cents),
  expires_at timestamptz not null
);

alter table public.stripe_checkout_reservations enable row level security;
revoke all on public.stripe_checkout_reservations from public, anon, authenticated;
grant select, insert, update, delete on public.stripe_checkout_reservations to service_role;

create function public.complete_stripe_checkout(
  reservation_id uuid,
  checkout_id text,
  connected_account text,
  purchased_listing uuid,
  paid_cents bigint
)
returns boolean
language plpgsql
security invoker
set search_path = ''
as $$
declare
  reservation public.stripe_checkout_reservations%rowtype;
begin
  select * into reservation
  from public.stripe_checkout_reservations
  where id = reservation_id and stripe_session_id = checkout_id
    and stripe_account_id = connected_account and listing_id = purchased_listing
    and amount_cents = paid_cents
  for update;

  if not found then
    return false;
  end if;

  if exists (select 1 from public.orders where stripe_session_id = checkout_id and status = 'paid') then
    return true;
  end if;

  update public.listings
  set status = 'sold'
  where id = purchased_listing and status = 'available';

  if not found then
    return false;
  end if;

  insert into public.orders (listing_id, stripe_session_id, amount_cents, fee_cents, status)
  values (purchased_listing, checkout_id, reservation.amount_cents, reservation.fee_cents, 'paid');

  return true;
end;
$$;

revoke all on function public.complete_stripe_checkout(uuid, text, text, uuid, bigint)
  from public, anon, authenticated;
grant execute on function public.complete_stripe_checkout(uuid, text, text, uuid, bigint)
  to service_role;

commit;
