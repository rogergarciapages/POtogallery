alter table public.galleries
  add column if not exists layout_config jsonb not null default '{}'::jsonb;

alter table public.trips
  add column if not exists inherit_gallery_style boolean not null default true;
