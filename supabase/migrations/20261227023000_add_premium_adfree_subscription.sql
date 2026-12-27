-- RAMA-02: Premium Sin Anuncios subscription state on profiles + subscription orders table
alter table public.profiles
  add column if not exists subscription_tier text not null default 'free'
    check (subscription_tier in ('free', 'premium')),
  add column if not exists ad_free_enabled boolean not null default false,
  add column if not exists premium_billing_cycle text
    check (premium_billing_cycle in ('monthly', 'annual')),
  add column if not exists premium_activated_at timestamptz,
  add column if not exists premium_renews_at timestamptz,
  add column if not exists account_storage_cap_bytes bigint not null default 52428800
    check (account_storage_cap_bytes > 0);

create table if not exists public.premium_subscription_orders (
  id uuid primary key default gen_random_uuid(),
  order_code text not null unique,
  user_id uuid not null references auth.users(id) on delete cascade,
  billing_cycle text not null check (billing_cycle in ('monthly', 'annual')),
  amount_cents integer not null check (amount_cents > 0),
  currency text not null default 'EUR' check (currency = 'EUR'),
  payment_method text not null check (payment_method in ('stripe', 'bitcoin', 'ethereum')),
  payment_status text not null default 'pending'
    check (payment_status in ('pending', 'awaiting_crypto', 'paid', 'failed')),
  payment_reference text,
  crypto_amount text,
  crypto_address text,
  upgraded_trips_count integer not null default 0 check (upgraded_trips_count >= 0),
  created_at timestamptz not null default now(),
  completed_at timestamptz
);

create index if not exists idx_premium_subscription_orders_user_created
  on public.premium_subscription_orders (user_id, created_at desc);

alter table public.premium_subscription_orders enable row level security;

revoke all on public.premium_subscription_orders from anon;
grant select, insert, update on public.premium_subscription_orders to authenticated;

drop policy if exists "Users can view own premium subscription orders" on public.premium_subscription_orders;
create policy "Users can view own premium subscription orders"
  on public.premium_subscription_orders
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Users can create own premium subscription orders" on public.premium_subscription_orders;
create policy "Users can create own premium subscription orders"
  on public.premium_subscription_orders
  for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can update own premium subscription orders" on public.premium_subscription_orders;
create policy "Users can update own premium subscription orders"
  on public.premium_subscription_orders
  for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
