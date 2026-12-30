-- Marketing Drip & Lead Recovery Automation (System 1 + System 2)
-- Extends public.leads with travel_date, consent, unsubscribe, and drip progress tracking,
-- creates public.marketing_email_logs with idempotent delivery constraints & admin-only RLS,
-- and adds server-only feature toggles to public.site_settings.

-- 1. Extend public.site_settings with server-only automation toggles
ALTER TABLE public.site_settings
  ADD COLUMN IF NOT EXISTS marketing_drip_enabled boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS booking_recovery_drip_enabled boolean NOT NULL DEFAULT true;

-- 2. Extend public.leads for travel-date drip & 3-step recovery tracking
ALTER TABLE public.leads
  ADD COLUMN IF NOT EXISTS locale text NOT NULL DEFAULT 'en',
  ADD COLUMN IF NOT EXISTS travel_date date,
  ADD COLUMN IF NOT EXISTS marketing_consent boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS consent_at timestamptz,
  ADD COLUMN IF NOT EXISTS unsubscribed_at timestamptz,
  ADD COLUMN IF NOT EXISTS drip_stage integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS last_drip_sent_at timestamptz,
  ADD COLUMN IF NOT EXISTS converted_booking_id text;

-- Backfill locale & travel_date from existing booking_started raw_data JSONB where valid
UPDATE public.leads
SET
  locale = COALESCE(NULLIF(trim(raw_data->>'locale'), ''), 'en'),
  travel_date = CASE
    WHEN (raw_data->>'bookingDate') ~ '^\d{4}-\d{2}-\d{2}$'
      THEN (raw_data->>'bookingDate')::date
    ELSE travel_date
  END
WHERE lead_source = 'booking_started'
  AND raw_data IS NOT NULL;

-- Mark existing leads that already converted to a confirmed/completed booking
UPDATE public.leads l
SET converted_booking_id = b.id
FROM (
  SELECT DISTINCT ON (lower(trim(user_email)))
    id,
    lower(trim(user_email)) AS norm_email
  FROM public.bookings
  WHERE status IN ('confirmed', 'completed')
    AND user_email IS NOT NULL
  ORDER BY lower(trim(user_email)), created_at DESC
) b
WHERE l.converted_booking_id IS NULL
  AND l.email IS NOT NULL
  AND lower(trim(l.email)) = b.norm_email;

-- Indexes for fast cron candidate selection & unsubscribe lookups
CREATE INDEX IF NOT EXISTS idx_leads_lower_email
  ON public.leads (lower(email))
  WHERE email IS NOT NULL AND email <> '';

CREATE INDEX IF NOT EXISTS idx_leads_travel_date_active
  ON public.leads (travel_date)
  WHERE travel_date IS NOT NULL
    AND unsubscribed_at IS NULL
    AND converted_booking_id IS NULL;

CREATE INDEX IF NOT EXISTS idx_leads_drip_pipeline
  ON public.leads (lead_source, created_at DESC)
  WHERE unsubscribed_at IS NULL
    AND converted_booking_id IS NULL;

-- 3. Create public.marketing_email_logs for idempotent campaign delivery & analytics
CREATE TABLE IF NOT EXISTS public.marketing_email_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  lead_id uuid REFERENCES public.leads(id) ON DELETE CASCADE,
  email text NOT NULL,
  campaign_type text NOT NULL CHECK (campaign_type IN ('travel_guide', 'booking_recovery')),
  campaign_key text NOT NULL,
  locale text NOT NULL DEFAULT 'en',
  subject text NOT NULL,
  resend_email_id text,
  status text NOT NULL DEFAULT 'sent' CHECK (status IN ('sent', 'skipped', 'failed')),
  error_message text,
  sent_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (lead_id, campaign_key)
);

CREATE INDEX IF NOT EXISTS idx_marketing_email_logs_sent_at
  ON public.marketing_email_logs (sent_at DESC);

CREATE INDEX IF NOT EXISTS idx_marketing_email_logs_email_campaign
  ON public.marketing_email_logs (lower(email), campaign_key);

ALTER TABLE public.marketing_email_logs ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.marketing_email_logs FROM anon;
REVOKE ALL ON public.marketing_email_logs FROM PUBLIC;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.marketing_email_logs TO authenticated;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'marketing_email_logs'
      AND policyname = 'Admins manage marketing_email_logs'
  ) THEN
    CREATE POLICY "Admins manage marketing_email_logs"
      ON public.marketing_email_logs
      FOR ALL
      TO authenticated
      USING (public.is_admin())
      WITH CHECK (public.is_admin());
  END IF;
END $$;
