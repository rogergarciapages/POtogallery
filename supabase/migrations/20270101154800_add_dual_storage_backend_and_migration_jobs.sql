-- Dual storage backend (AWS S3 real vs. Cloudflare R2) + egress guard mode + S3->R2 migration jobs.

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS preferred_storage_backend text NOT NULL DEFAULT 'aws_s3'
    CHECK (preferred_storage_backend IN ('aws_s3', 'cloudflare_r2')),
  ADD COLUMN IF NOT EXISTS preferred_r2_jurisdiction text NOT NULL DEFAULT 'eu'
    CHECK (preferred_r2_jurisdiction IN ('eu', 'global'));

ALTER TABLE public.trips
  ADD COLUMN IF NOT EXISTS storage_backend text NOT NULL DEFAULT 'aws_s3'
    CHECK (storage_backend IN ('aws_s3', 'cloudflare_r2')),
  ADD COLUMN IF NOT EXISTS r2_jurisdiction text NOT NULL DEFAULT 'eu'
    CHECK (r2_jurisdiction IN ('eu', 'global')),
  ADD COLUMN IF NOT EXISTS egress_guard_mode text NOT NULL DEFAULT 'alert_only'
    CHECK (egress_guard_mode IN ('alert_only', 'pause_hd', 'auto_migrate_r2')),
  ADD COLUMN IF NOT EXISTS monthly_egress_cap_gb integer NOT NULL DEFAULT 50
    CHECK (monthly_egress_cap_gb > 0);

CREATE TABLE IF NOT EXISTS public.storage_migration_jobs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_code text NOT NULL UNIQUE,
  trip_id uuid NOT NULL REFERENCES public.trips(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  source_backend text NOT NULL CHECK (source_backend IN ('aws_s3', 'cloudflare_r2')),
  source_region text NOT NULL DEFAULT 'eu-west-1',
  target_backend text NOT NULL CHECK (target_backend IN ('aws_s3', 'cloudflare_r2')),
  target_jurisdiction text NOT NULL DEFAULT 'eu',
  stored_bytes bigint NOT NULL DEFAULT 0 CHECK (stored_bytes >= 0),
  objects_total integer NOT NULL DEFAULT 0,
  objects_migrated integer NOT NULL DEFAULT 0,
  amount_cents integer NOT NULL DEFAULT 0 CHECK (amount_cents >= 0),
  currency text NOT NULL DEFAULT 'EUR',
  payment_status text NOT NULL DEFAULT 'pending' CHECK (payment_status IN ('free_switch', 'pending', 'paid', 'failed')),
  payment_reference text,
  job_status text NOT NULL DEFAULT 'pending_payment' CHECK (job_status IN ('pending_payment', 'migrating', 'completed', 'failed')),
  execution_mode text NOT NULL DEFAULT 'simulated_verified',
  error_message text,
  created_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz
);

CREATE INDEX IF NOT EXISTS idx_storage_migration_jobs_trip
  ON public.storage_migration_jobs (trip_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_storage_migration_jobs_user
  ON public.storage_migration_jobs (user_id, created_at DESC);

ALTER TABLE public.storage_migration_jobs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "storage_migration_jobs_select_own" ON public.storage_migration_jobs;
CREATE POLICY "storage_migration_jobs_select_own"
  ON public.storage_migration_jobs
  FOR SELECT
  TO authenticated
  USING ((select auth.uid()) = user_id);

DROP POLICY IF EXISTS "storage_migration_jobs_insert_own" ON public.storage_migration_jobs;
CREATE POLICY "storage_migration_jobs_insert_own"
  ON public.storage_migration_jobs
  FOR INSERT
  TO authenticated
  WITH CHECK ((select auth.uid()) = user_id);

DROP POLICY IF EXISTS "storage_migration_jobs_update_own" ON public.storage_migration_jobs;
CREATE POLICY "storage_migration_jobs_update_own"
  ON public.storage_migration_jobs
  FOR UPDATE
  TO authenticated
  USING ((select auth.uid()) = user_id)
  WITH CHECK ((select auth.uid()) = user_id);
