-- Strictly anonymous aggregated metrics snapshot table for /transparency,
-- kept automatically up to date via private-schema triggers (zero exposed SECURITY DEFINER RPCs).

drop function if exists public.get_anonymous_transparency_summary();

create table if not exists public.transparency_metrics (
  id smallint primary key default 1 check (id = 1),
  active_albums_count integer not null default 0,
  shared_trips_count integer not null default 0,
  stored_memories_count integer not null default 0,
  total_stored_bytes bigint not null default 0,
  store_items_count integer not null default 0,
  escrow_orders_count integer not null default 0,
  max_retention_days integer not null default 365,
  cloud_distribution jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.transparency_metrics enable row level security;

create policy "transparency_metrics_select_public"
  on public.transparency_metrics
  for select
  to anon, authenticated
  using (true);

create or replace function private.refresh_transparency_metrics()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_trips_count integer;
  v_shared_trips_count integer;
  v_memories_count integer;
  v_total_bytes bigint;
  v_store_items_count integer;
  v_escrow_orders_count integer;
  v_max_retention integer;
  v_cloud_dist jsonb;
begin
  select
    count(*)::integer,
    count(*) filter (where visibility in ('shared', 'public'))::integer,
    coalesce(max(retention_days), 365)::integer
  into v_trips_count, v_shared_trips_count, v_max_retention
  from public.trips;

  select
    count(*)::integer,
    coalesce(sum(bytes), 0)::bigint
  into v_memories_count, v_total_bytes
  from public.trip_memories;

  select count(*)::integer
  into v_store_items_count
  from public.gear_listings
  where for_sale = true;

  select count(*)::integer
  into v_escrow_orders_count
  from public.escrow_orders;

  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'provider', provider_val,
        'region', region_val,
        'totalBytes', bucket_bytes,
        'objectCount', obj_count,
        'sharePercent',
          case
            when v_total_bytes > 0
            then round((bucket_bytes::numeric / v_total_bytes::numeric) * 100, 1)
            else 100.0
          end
      )
    ),
    '[]'::jsonb
  )
  into v_cloud_dist
  from (
    select
      coalesce(storage_location->>'provider', 'aws') as provider_val,
      coalesce(storage_location->>'region', 'eu-west-1') as region_val,
      coalesce(sum(bytes), 0)::bigint as bucket_bytes,
      count(*)::integer as obj_count
    from public.trip_memories
    group by 1, 2
  ) agg;

  insert into public.transparency_metrics (
    id,
    active_albums_count,
    shared_trips_count,
    stored_memories_count,
    total_stored_bytes,
    store_items_count,
    escrow_orders_count,
    max_retention_days,
    cloud_distribution,
    updated_at
  )
  values (
    1,
    v_trips_count,
    v_shared_trips_count,
    v_memories_count,
    v_total_bytes,
    v_store_items_count,
    v_escrow_orders_count,
    v_max_retention,
    v_cloud_dist,
    now()
  )
  on conflict (id) do update set
    active_albums_count = excluded.active_albums_count,
    shared_trips_count = excluded.shared_trips_count,
    stored_memories_count = excluded.stored_memories_count,
    total_stored_bytes = excluded.total_stored_bytes,
    store_items_count = excluded.store_items_count,
    escrow_orders_count = excluded.escrow_orders_count,
    max_retention_days = excluded.max_retention_days,
    cloud_distribution = excluded.cloud_distribution,
    updated_at = now();

  return null;
end;
$$;

revoke all on function private.refresh_transparency_metrics() from public;

drop trigger if exists trg_refresh_transparency_trips on public.trips;
create trigger trg_refresh_transparency_trips
  after insert or update or delete on public.trips
  for each statement execute function private.refresh_transparency_metrics();

drop trigger if exists trg_refresh_transparency_memories on public.trip_memories;
create trigger trg_refresh_transparency_memories
  after insert or update or delete on public.trip_memories
  for each statement execute function private.refresh_transparency_metrics();

drop trigger if exists trg_refresh_transparency_listings on public.gear_listings;
create trigger trg_refresh_transparency_listings
  after insert or update or delete on public.gear_listings
  for each statement execute function private.refresh_transparency_metrics();

drop trigger if exists trg_refresh_transparency_orders on public.escrow_orders;
create trigger trg_refresh_transparency_orders
  after insert or update or delete on public.escrow_orders
  for each statement execute function private.refresh_transparency_metrics();
