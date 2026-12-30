-- WhatsApp Click Attribution Sessions (`WA-XXXX` ref code -> Google Ads / Meta / GA4 click IDs)
-- Connects website WhatsApp clicks to manual WhatsApp bookings for offline conversion attribution.

CREATE TABLE IF NOT EXISTS public.whatsapp_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ref_code text NOT NULL UNIQUE,
  source_surface text NOT NULL DEFAULT 'floating_button',
  package_id text,
  locale text NOT NULL DEFAULT 'en',
  landing_page text,
  referrer text,
  utm_source text,
  utm_medium text,
  utm_campaign text,
  utm_term text,
  utm_content text,
  gclid text,
  gbraid text,
  wbraid text,
  fbc text,
  fbp text,
  external_id text,
  ga_client_id text,
  ga_session_id text,
  ip_address text,
  user_agent text,
  marketing_consent boolean NOT NULL DEFAULT false,
  converted_booking_id text REFERENCES public.bookings(id) ON DELETE SET NULL,
  converted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_whatsapp_sessions_created_at
  ON public.whatsapp_sessions (created_at DESC);

CREATE INDEX IF NOT EXISTS idx_whatsapp_sessions_converted_booking_id
  ON public.whatsapp_sessions (converted_booking_id)
  WHERE converted_booking_id IS NOT NULL;

ALTER TABLE public.whatsapp_sessions ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.whatsapp_sessions FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.whatsapp_sessions TO service_role;
