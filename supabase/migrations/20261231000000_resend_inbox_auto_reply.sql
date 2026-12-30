-- Resend Inbox AI Auto-Reply System
-- Adds server-only auto-reply configuration columns to site_settings
-- and creates public.inbound_emails with strict admin-only RLS & idempotency constraints.

-- 1. Extend public.site_settings with Resend Inbound & AI Auto-Reply settings
-- Note: Column-level SELECT on site_settings for anon/authenticated is restricted to public columns only;
-- newly added columns are automatically inaccessible to anon/authenticated roles and readable only via service_role.
ALTER TABLE public.site_settings
  ADD COLUMN IF NOT EXISTS resend_webhook_secret text,
  ADD COLUMN IF NOT EXISTS resend_inbox_id text,
  ADD COLUMN IF NOT EXISTS ai_auto_reply_enabled boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS ai_auto_reply_mode text NOT NULL DEFAULT 'draft',
  ADD COLUMN IF NOT EXISTS ai_auto_reply_instructions text,
  ADD COLUMN IF NOT EXISTS ai_auto_reply_max_per_sender_24h integer NOT NULL DEFAULT 3,
  ADD COLUMN IF NOT EXISTS ai_auto_reply_notify_admin boolean NOT NULL DEFAULT true;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'site_settings_ai_auto_reply_mode_check'
  ) THEN
    ALTER TABLE public.site_settings
      ADD CONSTRAINT site_settings_ai_auto_reply_mode_check
      CHECK (ai_auto_reply_mode IN ('auto', 'draft'));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'site_settings_ai_auto_reply_max_check'
  ) THEN
    ALTER TABLE public.site_settings
      ADD CONSTRAINT site_settings_ai_auto_reply_max_check
      CHECK (ai_auto_reply_max_per_sender_24h >= 1 AND ai_auto_reply_max_per_sender_24h <= 20);
  END IF;
END $$;

-- 2. Create public.inbound_emails log & workflow table
CREATE TABLE IF NOT EXISTS public.inbound_emails (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  resend_email_id text NOT NULL UNIQUE,
  resend_inbox_id text,
  resend_thread_id text,
  event_type text NOT NULL DEFAULT 'inbox.email.received',
  message_id text,
  from_email text NOT NULL,
  from_name text,
  to_emails text[] NOT NULL DEFAULT '{}',
  subject text,
  text_body text,
  html_body text,
  detected_locale text NOT NULL DEFAULT 'en',
  category text,
  ai_confidence numeric(3, 2),
  ai_summary text,
  reply_subject text,
  reply_text text,
  reply_html text,
  resend_reply_id text,
  resend_draft_id text,
  status text NOT NULL DEFAULT 'received'
    CHECK (status IN ('received', 'replied', 'draft', 'skipped', 'needs_human', 'failed')),
  skip_reason text,
  error_message text,
  matched_booking_id text,
  replied_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Indexes for admin inbox filtering, thread lookup, and O(log n) 24h sender rate limiting
CREATE INDEX IF NOT EXISTS idx_inbound_emails_created_at
  ON public.inbound_emails (created_at DESC);

CREATE INDEX IF NOT EXISTS idx_inbound_emails_from_created
  ON public.inbound_emails (lower(from_email), created_at DESC);

CREATE INDEX IF NOT EXISTS idx_inbound_emails_status_created
  ON public.inbound_emails (status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_inbound_emails_thread
  ON public.inbound_emails (resend_thread_id)
  WHERE resend_thread_id IS NOT NULL;

-- 3. Lock down public.inbound_emails with RLS (admin & service_role only; zero anon exposure)
ALTER TABLE public.inbound_emails ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.inbound_emails FROM anon;
REVOKE ALL ON public.inbound_emails FROM PUBLIC;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.inbound_emails TO authenticated;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'inbound_emails'
      AND policyname = 'Admins manage inbound_emails'
  ) THEN
    CREATE POLICY "Admins manage inbound_emails"
      ON public.inbound_emails
      FOR ALL
      TO authenticated
      USING (public.is_admin())
      WITH CHECK (public.is_admin());
  END IF;
END $$;
