-- Real customer requests; do not grant access to the separate test quote table.
alter table public.store_custom_quotes
  add column lead_days integer check (lead_days between 1 and 365);

create index store_custom_quotes_customer_history_idx
  on public.store_custom_quotes(customer_id, created_at desc, id desc);

-- Shoppers cannot read storage paths or choose state, pricing, or timestamps.
revoke all on public.store_custom_quotes from public, anon, authenticated;
grant select (id, description, state, total_centavos, deposit_centavos, lead_days, created_at)
  on public.store_custom_quotes to authenticated;
grant insert (customer_id, description) on public.store_custom_quotes to authenticated;

create policy "Customers can read their own quotes"
  on public.store_custom_quotes for select to authenticated
  using (
    customer_id = (select auth.uid())
    and coalesce((select auth.jwt() ->> 'is_anonymous'), 'false') = 'false'
  );

create policy "Customers can request their own quotes"
  on public.store_custom_quotes for insert to authenticated
  with check (
    customer_id = (select auth.uid())
    and coalesce((select auth.jwt() ->> 'is_anonymous'), 'false') = 'false'
    and char_length(btrim(description)) between 3 and 2000
  );
