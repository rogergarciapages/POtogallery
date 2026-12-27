-- P2P Photographic Gear Marketplace (Chrono24-style Escrow)
-- Tables: gear_listings, shipping_addresses, escrow_orders + atomic listing status sync trigger.

create schema if not exists private;
revoke all on schema private from public;

create table if not exists public.gear_listings (
  id text primary key,
  seller_id uuid not null references auth.users(id) on delete cascade,
  seller_display_name text not null default '',
  seller_avatar_url text,
  category text not null check (category in ('camera','lens','film','filter','bag','accessory','other')),
  brand text,
  name text not null,
  notes text,
  specs jsonb not null default '{}'::jsonb,
  for_sale boolean not null default false,
  status text not null default 'available' check (status in ('available','reserved','sold')),
  price_cents integer not null default 0 check (price_cents >= 0),
  currency text not null default 'EUR' check (currency in ('EUR','USD','GBP','CHF')),
  shipping_cents integer not null default 0 check (shipping_cents >= 0),
  condition text not null default 'excellent' check (condition in ('mint','excellent','very_good','good','fair')),
  description text,
  photos jsonb not null default '[]'::jsonb,
  location_city text,
  accepts_escrow boolean not null default true,
  escrow_fee_percent numeric(5,2) not null default 3.50,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists gear_listings_seller_id_idx on public.gear_listings (seller_id);
create index if not exists gear_listings_for_sale_status_idx on public.gear_listings (for_sale, status);

alter table public.gear_listings enable row level security;

create policy "gear_listings_select_public_or_owner"
  on public.gear_listings
  for select
  to anon, authenticated
  using (for_sale = true or (select auth.uid()) = seller_id);

create policy "gear_listings_insert_owner"
  on public.gear_listings
  for insert
  to authenticated
  with check ((select auth.uid()) = seller_id);

create policy "gear_listings_update_owner"
  on public.gear_listings
  for update
  to authenticated
  using ((select auth.uid()) = seller_id)
  with check ((select auth.uid()) = seller_id);

create policy "gear_listings_delete_owner"
  on public.gear_listings
  for delete
  to authenticated
  using ((select auth.uid()) = seller_id);

create table if not exists public.shipping_addresses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  label text not null,
  recipient_name text not null,
  line1 text not null,
  line2 text,
  city text not null,
  postal_code text not null,
  region text,
  country text not null,
  phone text,
  is_default boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists shipping_addresses_user_id_idx on public.shipping_addresses (user_id);

alter table public.shipping_addresses enable row level security;

create policy "shipping_addresses_select_owner"
  on public.shipping_addresses
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "shipping_addresses_insert_owner"
  on public.shipping_addresses
  for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "shipping_addresses_update_owner"
  on public.shipping_addresses
  for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "shipping_addresses_delete_owner"
  on public.shipping_addresses
  for delete
  to authenticated
  using ((select auth.uid()) = user_id);

create table if not exists public.escrow_orders (
  id uuid primary key default gen_random_uuid(),
  order_code text not null unique,
  listing_id text not null references public.gear_listings(id) on delete restrict,
  seller_id uuid not null references auth.users(id) on delete cascade,
  buyer_id uuid not null references auth.users(id) on delete cascade,
  seller_label text not null,
  buyer_label text not null,
  item_snapshot jsonb not null,
  item_price_cents integer not null check (item_price_cents > 0),
  shipping_cents integer not null default 0 check (shipping_cents >= 0),
  escrow_fee_cents integer not null default 0 check (escrow_fee_cents >= 0),
  total_cents integer not null check (total_cents > 0),
  currency text not null default 'EUR' check (currency in ('EUR','USD','GBP','CHF')),
  shipping_address jsonb not null,
  status text not null default 'escrow_funded' check (status in ('escrow_funded','shipped','delivered','completed','disputed','cancelled','refunded')),
  carrier text,
  tracking_number text,
  dispute_reason text,
  inspection_deadline_at timestamptz,
  timeline jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint escrow_orders_buyer_neq_seller check (buyer_id <> seller_id)
);

create index if not exists escrow_orders_listing_id_idx on public.escrow_orders (listing_id);
create index if not exists escrow_orders_seller_id_idx on public.escrow_orders (seller_id);
create index if not exists escrow_orders_buyer_id_idx on public.escrow_orders (buyer_id);

alter table public.escrow_orders enable row level security;

create policy "escrow_orders_select_party"
  on public.escrow_orders
  for select
  to authenticated
  using ((select auth.uid()) = buyer_id or (select auth.uid()) = seller_id);

create policy "escrow_orders_insert_buyer"
  on public.escrow_orders
  for insert
  to authenticated
  with check ((select auth.uid()) = buyer_id and buyer_id <> seller_id);

create policy "escrow_orders_update_party"
  on public.escrow_orders
  for update
  to authenticated
  using ((select auth.uid()) = buyer_id or (select auth.uid()) = seller_id)
  with check ((select auth.uid()) = buyer_id or (select auth.uid()) = seller_id);

create or replace function private.sync_gear_listing_from_escrow()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_for_sale boolean;
  v_status text;
  v_seller uuid;
begin
  if tg_op = 'INSERT' then
    select for_sale, status, seller_id
      into v_for_sale, v_status, v_seller
      from public.gear_listings
      where id = new.listing_id
      for update;

    if not found or v_for_sale is not true or v_status <> 'available' then
      raise exception 'Este artículo ya no está disponible para la compra.';
    end if;

    if v_seller <> new.seller_id then
      raise exception 'Vendedor inválido para el artículo.';
    end if;

    update public.gear_listings
      set status = 'reserved', updated_at = now()
      where id = new.listing_id;

    return new;
  end if;

  if tg_op = 'UPDATE' and new.status is distinct from old.status then
    if new.status = 'completed' then
      update public.gear_listings
        set status = 'sold', updated_at = now()
        where id = new.listing_id;
    elsif new.status in ('cancelled', 'refunded') then
      update public.gear_listings
        set status = 'available', updated_at = now()
        where id = new.listing_id;
    end if;
  end if;

  return new;
end;
$$;

revoke all on function private.sync_gear_listing_from_escrow() from public;

drop trigger if exists trg_sync_gear_listing_from_escrow on public.escrow_orders;
create trigger trg_sync_gear_listing_from_escrow
  after insert or update of status on public.escrow_orders
  for each row
  execute function private.sync_gear_listing_from_escrow();
