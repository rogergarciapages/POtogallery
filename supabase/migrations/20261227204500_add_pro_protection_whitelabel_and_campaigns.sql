-- RAMA-05: Pro Gallery Suite — Watermarking, Right-Click & Password Protection,
-- White-Label Branding, Cinematic Covers, and Marketing Automation Campaigns

alter table public.galleries
  add column if not exists cover_style text not null default 'editorial_minimal'
    check (cover_style in ('editorial_minimal', 'cinematic_fullbleed', 'split_editorial', 'framed_film', 'triptych_mosaic')),
  add column if not exists protection_config jsonb not null default '{}'::jsonb,
  add column if not exists whitelabel_config jsonb not null default '{}'::jsonb,
  add column if not exists marketing_campaigns jsonb not null default '[]'::jsonb;
