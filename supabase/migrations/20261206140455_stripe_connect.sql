begin;

set local lock_timeout = '3s';

alter table public.listings
  add column status text not null default 'available',
  add constraint listings_status_check check (status in ('available', 'sold'));

grant select (status) on public.listings to anon, authenticated;

create table public.sellers (
  email text primary key,
  stripe_account_id text not null unique,
  charges_enabled boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references public.listings (id),
  stripe_session_id text not null unique,
  amount_cents bigint not null check (amount_cents > 0),
  fee_cents bigint not null check (fee_cents between 0 and amount_cents),
  status text not null default 'pending' check (status in ('pending', 'paid')),
  created_at timestamptz not null default now()
);

create index orders_listing_id_idx on public.orders (listing_id);

alter table public.sellers enable row level security;
alter table public.orders enable row level security;

revoke all on public.sellers, public.orders from public, anon, authenticated;
grant select, insert, update on public.sellers, public.orders to service_role;

commit;
