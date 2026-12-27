alter table public.trip_memories
  add column if not exists note_content jsonb;
