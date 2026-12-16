create table public.store_test_clay_quotes (
  id uuid primary key,
  idea text not null check (idea = btrim(idea) and char_length(idea) between 3 and 2000),
  receipt_hash text not null unique check (receipt_hash ~ '^[a-f0-9]{64}$'),
  state text not null default 'new' check (state in ('new','reviewed','quoted','closed')),
  price_centavos integer check (price_centavos between 100 and 10000000),
  lead_days integer check (lead_days between 1 and 365),
  has_photo boolean not null default false,
  created_at timestamptz not null default now(),
  check (state <> 'quoted' or (price_centavos is not null and lead_days is not null))
);
create index store_test_clay_quotes_created_at_idx on public.store_test_clay_quotes (created_at desc);
alter table public.store_test_clay_quotes enable row level security;
revoke all on table public.store_test_clay_quotes from public, anon, authenticated, service_role;
grant select, insert, update on table public.store_test_clay_quotes to service_role;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('loop-test-clay-references','loop-test-clay-references',false,1048576,array['image/webp']);
