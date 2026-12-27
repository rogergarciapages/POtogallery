alter table public.trips
  add column if not exists layout_config jsonb not null default '{"mode":"mosaic","gap":"normal","defaultBorderRadius":"rounded"}'::jsonb;

alter table public.trip_memories
  add column if not exists presentation jsonb not null default '{"fullWidth":false,"bentoSpan":"auto","borderWidth":"none","borderStyle":"solid","margin":"none","frameStyle":"none","stampExifOnFrame":false}'::jsonb;

update storage.buckets
set
  file_size_limit = 52428800,
  allowed_mime_types = array[
    'image/jpeg',
    'image/png',
    'image/webp',
    'image/avif',
    'image/gif',
    'image/svg+xml',
    'video/mp4',
    'video/webm',
    'video/quicktime'
  ]
where id = 'trip-memories';
