-- RAMA-04: Redefine Galleries as top-level storage & presentation unit
-- Categories: trip, client, event, studio, product, general
-- Indefinite or time-limited unique share links (/g/[token])
-- Category-specific cards (event date/time, client, studio, product, general merch + Pixabay resellers)
-- Linked gear for sale on the gallery

alter table public.galleries
  add column if not exists category text not null default 'trip'
    check (category in ('trip', 'client', 'event', 'studio', 'product', 'general')),
  add column if not exists share_token text unique default encode(gen_random_bytes(12), 'hex'),
  add column if not exists share_mode text not null default 'private'
    check (share_mode in ('private', 'indefinite', 'timed')),
  add column if not exists share_expires_at timestamptz,
  add column if not exists category_meta jsonb not null default '{}'::jsonb,
  add column if not exists linked_gear_ids jsonb not null default '[]'::jsonb;

update public.galleries
set
  share_token = coalesce(share_token, encode(gen_random_bytes(12), 'hex')),
  share_mode = case
    when share_mode = 'private' and visibility in ('shared', 'public') then 'indefinite'
    else share_mode
  end;

create index if not exists idx_galleries_share_token
  on public.galleries (share_token);
