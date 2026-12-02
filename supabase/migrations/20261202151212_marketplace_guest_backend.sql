begin;

create table if not exists public.listings (
  id uuid primary key default gen_random_uuid(),
  title varchar(255) not null check (length(trim(title)) > 0),
  description text not null check (length(description) between 1 and 10000),
  price numeric(10,2) not null check (price >= 0),
  category varchar(100) not null,
  seller_email varchar(255) not null,
  image_url text not null,
  location varchar(255) not null default 'Palo Alto, CA',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references public.listings(id) on delete cascade,
  buyer_email varchar(255) not null,
  seller_email varchar(255) not null,
  message text not null check (length(message) between 1 and 5000),
  created_at timestamptz not null default now()
);

-- Catch missing columns before changing permissions on an existing project.
do $$
begin
  perform id, title, description, price, category, seller_email, image_url,
    location, created_at, updated_at from public.listings limit 0;
  perform id, listing_id, buyer_email, seller_email, message, created_at
    from public.messages limit 0;

  if not exists (
    select 1
    from pg_constraint
    where contype = 'f'
      and conrelid = 'public.messages'::regclass
      and confrelid = 'public.listings'::regclass
      and conkey = array[(select attnum from pg_attribute
        where attrelid = conrelid and attname = 'listing_id')]
      and confkey = array[(select attnum from pg_attribute
        where attrelid = confrelid and attname = 'id')]
  ) then
    alter table public.messages add foreign key (listing_id)
      references public.listings(id) on delete cascade;
  end if;
end
$$;

create index if not exists messages_listing_idx on public.messages (listing_id);

alter table public.listings enable row level security;
alter table public.messages enable row level security;
revoke all on public.listings, public.messages from public, anon, authenticated;
grant select, insert on public.listings, public.messages to service_role;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('listing-images', 'listing-images', true, 5242880,
  array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

-- Restrict existing guest policies to other buckets. Public object URLs still work.
drop policy if exists "Marketplace listing images require server access" on storage.objects;
create policy "Marketplace listing images require server access"
  on storage.objects as restrictive for all to anon, authenticated
  using (bucket_id <> 'listing-images')
  with check (bucket_id <> 'listing-images');

commit;
