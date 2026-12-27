-- Profile avatar priority (custom upload overrides inherited OAuth provider avatar)
-- and personal photographic gear kit (cameras, lenses, film rolls, filters, other)
-- plus per-memory assigned gear snapshot.

alter table public.profiles
  add column if not exists custom_avatar_url text,
  add column if not exists oauth_avatar_url text,
  add column if not exists oauth_provider text,
  add column if not exists gear_items jsonb not null default '[]'::jsonb;

alter table public.trip_memories
  add column if not exists gear_items jsonb not null default '[]'::jsonb;
