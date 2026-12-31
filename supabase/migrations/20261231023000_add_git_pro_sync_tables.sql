-- Git Pro synchronization tables (Option A: Git-First without self-hosted Git server)
-- Stores hashed Personal Access Tokens and commit audit history feeding the `git_pro` quota.

CREATE TABLE IF NOT EXISTS public.git_access_tokens (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name text NOT NULL,
  token_prefix text NOT NULL,
  token_hash text NOT NULL UNIQUE,
  scopes text[] NOT NULL DEFAULT ARRAY['trips:read', 'trips:write', 'media:upload'],
  last_used_at timestamptz,
  expires_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.git_sync_commits (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  trip_id uuid REFERENCES public.trips(id) ON DELETE SET NULL,
  trip_slug text NOT NULL,
  commit_sha text NOT NULL,
  branch text NOT NULL DEFAULT 'main',
  commit_message text,
  files_added integer NOT NULL DEFAULT 0,
  files_updated integer NOT NULL DEFAULT 0,
  files_removed integer NOT NULL DEFAULT 0,
  bytes_delta bigint NOT NULL DEFAULT 0,
  strip_gps boolean NOT NULL DEFAULT true,
  source text NOT NULL DEFAULT 'cli',
  status text NOT NULL DEFAULT 'synced',
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.trip_memories
  ADD COLUMN IF NOT EXISTS content_sha256 text;

CREATE INDEX IF NOT EXISTS idx_trip_memories_trip_sha256
  ON public.trip_memories (trip_id, content_sha256)
  WHERE content_sha256 IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_git_access_tokens_user_id
  ON public.git_access_tokens (user_id);

CREATE INDEX IF NOT EXISTS idx_git_sync_commits_user_created
  ON public.git_sync_commits (user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_git_sync_commits_trip_id
  ON public.git_sync_commits (trip_id);

ALTER TABLE public.git_access_tokens ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users read own git tokens" ON public.git_access_tokens;
CREATE POLICY "Users read own git tokens" ON public.git_access_tokens
  FOR SELECT TO authenticated
  USING ((select auth.uid()) = user_id);

DROP POLICY IF EXISTS "Users insert own git tokens" ON public.git_access_tokens;
CREATE POLICY "Users insert own git tokens" ON public.git_access_tokens
  FOR INSERT TO authenticated
  WITH CHECK ((select auth.uid()) = user_id);

DROP POLICY IF EXISTS "Users update own git tokens" ON public.git_access_tokens;
CREATE POLICY "Users update own git tokens" ON public.git_access_tokens
  FOR UPDATE TO authenticated
  USING ((select auth.uid()) = user_id)
  WITH CHECK ((select auth.uid()) = user_id);

DROP POLICY IF EXISTS "Users delete own git tokens" ON public.git_access_tokens;
CREATE POLICY "Users delete own git tokens" ON public.git_access_tokens
  FOR DELETE TO authenticated
  USING ((select auth.uid()) = user_id);

ALTER TABLE public.git_sync_commits ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users read own git commits" ON public.git_sync_commits;
CREATE POLICY "Users read own git commits" ON public.git_sync_commits
  FOR SELECT TO authenticated
  USING ((select auth.uid()) = user_id);

DROP POLICY IF EXISTS "Users insert own git commits" ON public.git_sync_commits;
CREATE POLICY "Users insert own git commits" ON public.git_sync_commits
  FOR INSERT TO authenticated
  WITH CHECK ((select auth.uid()) = user_id);
