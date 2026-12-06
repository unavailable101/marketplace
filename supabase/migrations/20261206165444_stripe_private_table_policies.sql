begin;

create policy "Block client access to sellers"
  on public.sellers
  as restrictive
  for all
  to anon, authenticated
  using (false)
  with check (false);

create policy "Block client access to orders"
  on public.orders
  as restrictive
  for all
  to anon, authenticated
  using (false)
  with check (false);

commit;
