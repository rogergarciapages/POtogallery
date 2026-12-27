-- Per-trip/gallery default limits: 5 MB storage and 10 days retention, scalable via AWS + Stripe/BTC/ETH

alter table public.trips
  add column if not exists storage_limit_bytes bigint not null default 5242880 check (storage_limit_bytes > 0),
  add column if not exists expires_at timestamptz,
  add column if not exists aws_storage_class text not null default 'STANDARD' check (aws_storage_class in ('STANDARD','STANDARD_IA','GLACIER_IR')),
  add column if not exists aws_lifecycle_rule_id text;

alter table public.trips
  alter column retention_days set default 10;

update public.trips
set
  retention_days = case when retention_days = 365 and aws_lifecycle_rule_id is null then 10 else retention_days end,
  expires_at = coalesce(
    expires_at,
    created_at + make_interval(days => case when retention_days = 365 and aws_lifecycle_rule_id is null then 10 else retention_days end)
  );

create table if not exists public.quota_upgrade_orders (
  id uuid primary key default gen_random_uuid(),
  order_code text not null unique,
  trip_id uuid not null references public.trips(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  previous_limit_bytes bigint not null check (previous_limit_bytes > 0),
  new_limit_bytes bigint not null check (new_limit_bytes > 0),
  previous_retention_days integer not null check (previous_retention_days > 0),
  new_retention_days integer not null check (new_retention_days > 0),
  amount_cents integer not null check (amount_cents > 0),
  currency text not null default 'EUR' check (currency in ('EUR')),
  payment_method text not null check (payment_method in ('stripe','bitcoin','ethereum')),
  payment_status text not null default 'pending' check (payment_status in ('pending','awaiting_crypto','paid','failed')),
  payment_reference text,
  crypto_amount text,
  crypto_address text,
  aws_scaling_result jsonb,
  created_at timestamptz not null default now(),
  completed_at timestamptz
);

create index if not exists quota_upgrade_orders_trip_id_idx on public.quota_upgrade_orders (trip_id);
create index if not exists quota_upgrade_orders_user_id_idx on public.quota_upgrade_orders (user_id);

alter table public.quota_upgrade_orders enable row level security;

create policy "quota_upgrade_orders_select_owner"
  on public.quota_upgrade_orders
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "quota_upgrade_orders_insert_owner"
  on public.quota_upgrade_orders
  for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "quota_upgrade_orders_update_owner"
  on public.quota_upgrade_orders
  for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create table if not exists public.aws_scaling_events (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips(id) on delete cascade,
  order_id uuid references public.quota_upgrade_orders(id) on delete set null,
  user_id uuid not null references auth.users(id) on delete cascade,
  provider text not null default 'aws',
  region text not null default 'eu-west-1',
  bucket text not null,
  prefix text not null,
  storage_class text not null check (storage_class in ('STANDARD','STANDARD_IA','GLACIER_IR')),
  lifecycle_rule_id text not null,
  max_bytes bigint not null check (max_bytes > 0),
  retention_days integer not null check (retention_days > 0),
  execution_mode text not null check (execution_mode in ('aws_live','simulated_verified')),
  aws_request_id text not null,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists aws_scaling_events_trip_id_idx on public.aws_scaling_events (trip_id);
create index if not exists aws_scaling_events_user_id_idx on public.aws_scaling_events (user_id);
create index if not exists aws_scaling_events_order_id_idx on public.aws_scaling_events (order_id);

alter table public.aws_scaling_events enable row level security;

create policy "aws_scaling_events_select_owner"
  on public.aws_scaling_events
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "aws_scaling_events_insert_owner"
  on public.aws_scaling_events
  for insert
  to authenticated
  with check ((select auth.uid()) = user_id);
