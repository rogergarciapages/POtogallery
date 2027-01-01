-- Unify PLAN_CATALOG columns on profiles, add trip archival column,
-- monthly real CDN telemetry table (Cloudflare / CloudFront), and Stripe real fee audit ledger.

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS plan_id text NOT NULL DEFAULT 'free'
    CHECK (plan_id IN ('free', 'archive', 'photographer_git', 'studio')),
  ADD COLUMN IF NOT EXISTS cdn_bandwidth_limit_gb integer NOT NULL DEFAULT 5
    CHECK (cdn_bandwidth_limit_gb > 0),
  ADD COLUMN IF NOT EXISTS stripe_customer_id text,
  ADD COLUMN IF NOT EXISTS stripe_subscription_id text;

ALTER TABLE public.trips
  ADD COLUMN IF NOT EXISTS archived_at timestamptz;

CREATE TABLE IF NOT EXISTS public.trip_cdn_usage_monthly (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  trip_id uuid NOT NULL REFERENCES public.trips(id) ON DELETE CASCADE,
  owner_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  month_key text NOT NULL CHECK (month_key ~ '^\d{4}-\d{2}$'),
  egress_bytes bigint NOT NULL DEFAULT 0 CHECK (egress_bytes >= 0),
  request_count bigint NOT NULL DEFAULT 0 CHECK (request_count >= 0),
  source text NOT NULL DEFAULT 'cloudflare' CHECK (source IN ('cloudflare', 'aws_cloudfront', 'supabase', 'worker')),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (trip_id, month_key)
);

CREATE INDEX IF NOT EXISTS idx_trip_cdn_usage_monthly_owner_month
  ON public.trip_cdn_usage_monthly (owner_id, month_key);

CREATE INDEX IF NOT EXISTS idx_trip_cdn_usage_monthly_month
  ON public.trip_cdn_usage_monthly (month_key);

ALTER TABLE public.trip_cdn_usage_monthly ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "trip_cdn_usage_monthly_select_own" ON public.trip_cdn_usage_monthly;
CREATE POLICY "trip_cdn_usage_monthly_select_own"
  ON public.trip_cdn_usage_monthly
  FOR SELECT
  TO authenticated
  USING ((select auth.uid()) = owner_id);

CREATE TABLE IF NOT EXISTS public.stripe_fee_ledger (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  stripe_event_id text NOT NULL UNIQUE,
  event_type text NOT NULL,
  stripe_account text NOT NULL DEFAULT 'platform',
  balance_transaction_id text,
  currency text NOT NULL DEFAULT 'eur',
  gross_amount_cents integer NOT NULL DEFAULT 0,
  net_amount_cents integer NOT NULL DEFAULT 0,
  actual_fee_cents integer NOT NULL DEFAULT 0,
  fee_details jsonb NOT NULL DEFAULT '[]'::jsonb,
  plan_id text,
  user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_stripe_fee_ledger_created_at
  ON public.stripe_fee_ledger (created_at DESC);

CREATE INDEX IF NOT EXISTS idx_stripe_fee_ledger_user_id
  ON public.stripe_fee_ledger (user_id);

ALTER TABLE public.stripe_fee_ledger ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "stripe_fee_ledger_select_admin" ON public.stripe_fee_ledger;
CREATE POLICY "stripe_fee_ledger_select_admin"
  ON public.stripe_fee_ledger
  FOR SELECT
  TO authenticated
  USING (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin');
