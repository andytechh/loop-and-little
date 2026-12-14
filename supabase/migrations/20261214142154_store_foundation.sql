create table public.store_products (
  slug text primary key check (slug ~ '^[a-z0-9-]+$'),
  name text not null,
  category text not null check (category in ('small','large','random')),
  description text not null,
  price_centavos integer not null check (price_centavos > 0),
  stock integer not null default 0 check (stock >= 0),
  is_published boolean not null default false,
  is_demo boolean not null default false,
  position integer not null default 0
);
alter table public.store_products enable row level security;
revoke all on public.store_products from public, anon, authenticated;
grant select on public.store_products to anon, authenticated;
grant all on public.store_products to service_role;
create policy "Published products are readable" on public.store_products for select to anon, authenticated using (is_published);
insert into public.store_products(slug,name,category,description,price_centavos,stock,is_published,is_demo,position) values
('small-hirono','Small Hirono','small','A pocket-sized clay collectible. Sample listing.',24900,8,true,true,1),
('large-hirono','Large Hirono','large','A bigger clay collectible with more room for detail. Sample listing.',39900,5,true,true,2),
('random-design','Random Design','random','A surprise clay design. The exact piece is selected by the maker. Sample listing.',19900,10,true,true,3);
create table public.store_orders (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  currency text not null default 'PHP' check (currency='PHP'),
  total_centavos integer not null check (total_centavos > 0),
  paid_centavos integer not null default 0 check (paid_centavos between 0 and total_centavos),
  payment_plan text not null check (payment_plan in ('online','cod','deposit')),
  fulfillment_status text not null default 'unfulfilled' check (fulfillment_status in ('unfulfilled','in_progress','shipped','delivered','cancelled')),
  is_test boolean not null default true
);
create table public.store_order_items (
  id bigint generated always as identity primary key,
  order_id uuid not null references public.store_orders(id) on delete cascade,
  product_slug text references public.store_products(slug) on delete set null,
  product_name text not null,
  unit_centavos integer not null check (unit_centavos > 0),
  quantity integer not null check (quantity between 1 and 100)
);
create table public.store_payments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.store_orders(id) on delete cascade,
  amount_centavos integer not null check (amount_centavos > 0),
  stage text not null check (stage in ('full','cod','deposit','balance')),
  state text not null check (state in ('pending','paid','failed','expired','refunded')),
  provider_reference text unique,
  created_at timestamptz not null default now()
);
create table public.store_custom_quotes (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid references auth.users(id) on delete set null,
  description text not null check (length(description) between 1 and 2000),
  private_reference_path text,
  total_centavos integer check (total_centavos > 0),
  deposit_centavos integer check (deposit_centavos > 0 and deposit_centavos <= total_centavos),
  state text not null default 'requested' check (state in ('requested','quoted','accepted','declined','expired')),
  created_at timestamptz not null default now()
);
create index store_orders_customer_idx on public.store_orders(customer_id);
create index store_order_items_order_idx on public.store_order_items(order_id);
create index store_payments_order_idx on public.store_payments(order_id);
create index store_custom_quotes_customer_idx on public.store_custom_quotes(customer_id);
alter table public.store_orders enable row level security;
alter table public.store_order_items enable row level security;
alter table public.store_payments enable row level security;
alter table public.store_custom_quotes enable row level security;
revoke all on public.store_orders,public.store_order_items,public.store_payments,public.store_custom_quotes from public,anon,authenticated;
grant all on public.store_orders,public.store_order_items,public.store_payments,public.store_custom_quotes to service_role;
grant usage,select on sequence public.store_order_items_id_seq to service_role;
