begin;

grant select (id, title, description, price, category, seller_email, image_url,
  location, created_at, updated_at)
  on public.listings to anon, authenticated;

drop policy if exists "Guests can browse marketplace listings" on public.listings;
create policy "Guests can browse marketplace listings"
  on public.listings for select to anon, authenticated
  using (true);

commit;
