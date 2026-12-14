-- Only signed server-side development checkouts use this table; no addresses or payment credentials.
create table public.store_test_checkouts (
  id text primary key check (id ~ '^DEMO-[0-9a-f-]{36}$'),
  revision integer not null default 0 check (revision >= 0),
  state jsonb not null check (jsonb_typeof(state) = 'object' and state ? 'id' and state->>'id' = id),
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);
create index store_test_checkouts_expiry_idx on public.store_test_checkouts (expires_at);
alter table public.store_test_checkouts enable row level security;
revoke all on public.store_test_checkouts from public, anon, authenticated;
grant select, insert, update on public.store_test_checkouts to service_role;
