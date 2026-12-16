create table public.store_quote_staff (
  user_id uuid primary key references auth.users(id) on delete cascade
);
alter table public.store_quote_staff enable row level security;
revoke all on public.store_quote_staff from public, anon, authenticated;
grant select (user_id) on public.store_quote_staff to authenticated;
grant select, insert, delete on public.store_quote_staff to service_role;

create policy "Staff membership is readable only by its owner"
  on public.store_quote_staff for select to authenticated
  using (
    user_id = (select auth.uid())
    and coalesce((select auth.jwt() ->> 'is_anonymous'), 'false') = 'false'
  );

alter table public.store_custom_quotes add column revision integer not null default 0;
grant select (revision) on public.store_custom_quotes to authenticated;
grant update (state, total_centavos, deposit_centavos, lead_days)
  on public.store_custom_quotes to authenticated;

create policy "Quote staff can read requests"
  on public.store_custom_quotes for select to authenticated
  using ((select exists(select 1 from public.store_quote_staff where user_id = (select auth.uid()))));

create policy "Quote staff can publish editable requests"
  on public.store_custom_quotes for update to authenticated
  using (
    state in ('requested', 'quoted')
    and (select exists(select 1 from public.store_quote_staff where user_id = (select auth.uid())))
  )
  with check (
    (select exists(select 1 from public.store_quote_staff where user_id = (select auth.uid())))
    and state = 'quoted'
    and total_centavos is not null and total_centavos between 100 and 10000000
    and lead_days is not null and lead_days between 1 and 365
    and (deposit_centavos is null or deposit_centavos between 100 and total_centavos)
  );

-- Customer history must stay owner-scoped even for staff shoppers. The customer
-- endpoint explicitly filters by the authenticated UUID; staff use a separate route.
grant select (customer_id) on public.store_custom_quotes to authenticated;
create index store_custom_quotes_staff_queue_idx
  on public.store_custom_quotes(state, created_at desc, id desc);

create function public.store_quote_bump_revision() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  new.revision := old.revision + 1;
  return new;
end;
$$;
revoke execute on function public.store_quote_bump_revision() from public, anon, authenticated;
create trigger store_quote_revision_before_update
  before update on public.store_custom_quotes for each row
  execute function public.store_quote_bump_revision();
