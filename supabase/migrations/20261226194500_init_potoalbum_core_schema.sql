-- POtoalbum RAMA-01 Core Schema (applied to Supabase project vsdcbpvkpyvxxzznvbss)
create schema if not exists private;
revoke all on schema private from public;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default '',
  username text unique,
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint profiles_username_len check (username is null or char_length(username) >= 3)
);

alter table public.profiles enable row level security;
grant select, insert, update on public.profiles to authenticated;

create policy "profiles_select_own" on public.profiles for select to authenticated using ((select auth.uid()) = id);
create policy "profiles_insert_own" on public.profiles for insert to authenticated with check ((select auth.uid()) = id);
create policy "profiles_update_own" on public.profiles for update to authenticated using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

create or replace function private.handle_new_user()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name)
  values (
    new.id,
    coalesce(nullif(trim(new.raw_user_meta_data ->> 'display_name'), ''), split_part(coalesce(new.email, 'usuario'), '@', 1))
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

revoke all on function private.handle_new_user() from public, anon, authenticated;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users for each row execute function private.handle_new_user();

create table if not exists public.galleries (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  slug text not null,
  title text not null,
  description text,
  visibility text not null default 'private' check (visibility in ('private', 'shared', 'public')),
  cover_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint galleries_owner_slug_unique unique (owner_id, slug)
);

create index if not exists galleries_owner_id_idx on public.galleries (owner_id);
create index if not exists galleries_visibility_idx on public.galleries (visibility);
alter table public.galleries enable row level security;
grant select on public.galleries to anon;
grant select, insert, update, delete on public.galleries to authenticated;

create policy "galleries_select_owner_or_shared" on public.galleries for select to authenticated using ((select auth.uid()) = owner_id or visibility in ('shared', 'public'));
create policy "galleries_select_anon_shared" on public.galleries for select to anon using (visibility in ('shared', 'public'));
create policy "galleries_insert_own" on public.galleries for insert to authenticated with check ((select auth.uid()) = owner_id);
create policy "galleries_update_own" on public.galleries for update to authenticated using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id);
create policy "galleries_delete_own" on public.galleries for delete to authenticated using ((select auth.uid()) = owner_id);

create table if not exists public.trips (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  gallery_id uuid references public.galleries(id) on delete set null,
  slug text not null,
  title text not null,
  destination text,
  summary text,
  start_date date not null default current_date,
  end_date date,
  visibility text not null default 'private' check (visibility in ('private', 'shared', 'public')),
  share_token text unique not null default replace(gen_random_uuid()::text, '-', ''),
  author_label text not null default '',
  cover_url text,
  retention_days integer not null default 365 check (retention_days > 0),
  share_views integer not null default 0 check (share_views >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint trips_owner_slug_unique unique (owner_id, slug)
);

create index if not exists trips_owner_id_idx on public.trips (owner_id);
create index if not exists trips_gallery_id_idx on public.trips (gallery_id);
create index if not exists trips_visibility_idx on public.trips (visibility);
alter table public.trips enable row level security;
grant select on public.trips to anon;
grant select, insert, update, delete on public.trips to authenticated;

create policy "trips_select_owner_or_shared" on public.trips for select to authenticated using ((select auth.uid()) = owner_id or visibility in ('shared', 'public'));
create policy "trips_select_anon_shared" on public.trips for select to anon using (visibility in ('shared', 'public'));
create policy "trips_insert_own" on public.trips for insert to authenticated with check ((select auth.uid()) = owner_id);
create policy "trips_update_own" on public.trips for update to authenticated using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id);
create policy "trips_delete_own" on public.trips for delete to authenticated using ((select auth.uid()) = owner_id);

create table if not exists public.trip_memories (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  filename text not null,
  mime_type text not null,
  width integer not null check (width > 0),
  height integer not null check (height > 0),
  bytes bigint not null check (bytes >= 0),
  alt text not null,
  caption text,
  location_label text,
  captured_at timestamptz not null default now(),
  preview_url text not null,
  visibility text not null default 'private' check (visibility in ('private', 'shared', 'public')),
  storage_location jsonb not null,
  exif jsonb,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists trip_memories_trip_id_idx on public.trip_memories (trip_id);
create index if not exists trip_memories_owner_id_idx on public.trip_memories (owner_id);
alter table public.trip_memories enable row level security;
grant select on public.trip_memories to anon;
grant select, insert, update, delete on public.trip_memories to authenticated;

create policy "trip_memories_select_owner_or_shared_trip" on public.trip_memories for select to authenticated using ((select auth.uid()) = owner_id or exists (select 1 from public.trips t where t.id = trip_id and t.visibility in ('shared', 'public')));
create policy "trip_memories_select_anon_shared_trip" on public.trip_memories for select to anon using (exists (select 1 from public.trips t where t.id = trip_id and t.visibility in ('shared', 'public')));
create policy "trip_memories_insert_own" on public.trip_memories for insert to authenticated with check ((select auth.uid()) = owner_id and exists (select 1 from public.trips t where t.id = trip_id and t.owner_id = (select auth.uid())));
create policy "trip_memories_update_own" on public.trip_memories for update to authenticated using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id);
create policy "trip_memories_delete_own" on public.trip_memories for delete to authenticated using ((select auth.uid()) = owner_id);

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('trip-memories', 'trip-memories', true, 15728640, array['image/jpeg', 'image/png', 'image/webp', 'image/avif', 'image/gif', 'image/svg+xml'])
on conflict (id) do nothing;

create policy "trip_memories_storage_select_public" on storage.objects for select to anon, authenticated using (bucket_id = 'trip-memories');
create policy "trip_memories_storage_insert_own" on storage.objects for insert to authenticated with check (bucket_id = 'trip-memories' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "trip_memories_storage_update_own" on storage.objects for update to authenticated using (bucket_id = 'trip-memories' and (storage.foldername(name))[1] = (select auth.uid())::text) with check (bucket_id = 'trip-memories' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "trip_memories_storage_delete_own" on storage.objects for delete to authenticated using (bucket_id = 'trip-memories' and (storage.foldername(name))[1] = (select auth.uid())::text);
