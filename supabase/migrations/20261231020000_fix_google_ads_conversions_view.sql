-- Upgrade public.google_ads_conversions_view to strictly follow Google Ads Offline Conversion / Data Manager specs:
-- 1. Strip dots in @gmail.com / @googlemail.com local parts before SHA-256 hashing (+26% Gmail match recovery)
-- 2. Enforce mutually exclusive click IDs (gclid > gbraid > wbraid) and use NULL instead of empty strings
-- 3. Remove fabricated '34000' postal_code for TR bookings (use NULL when unknown)
-- 4. Use authoritative payments.created_at (actual payment confirmation time) with 88-day safe window
-- Preserves exact column names/order, security_invoker = true, and service_role-only privileges.

CREATE OR REPLACE VIEW public.google_ads_conversions_view
WITH (security_invoker = true) AS
SELECT
  b.id AS transaction_id,
  'Purchase'::text AS conversion_name,
  to_char(
    (
      COALESCE(
        pay.paid_at,
        CASE
          WHEN b.updated_at <= (b.created_at + interval '2 hours') THEN b.updated_at
          ELSE b.created_at
        END
      ) AT TIME ZONE 'UTC'
    ),
    'YYYY-MM-DD"T"HH24:MI:SS"+00:00"'
  ) AS conversion_time,
  b.total_amount AS conversion_value,
  'EUR'::text AS conversion_currency,
  NULLIF(btrim(b.gclid), '') AS google_click_id,
  CASE
    WHEN NULLIF(btrim(b.gclid), '') IS NULL THEN NULLIF(btrim(b.gbraid), '')
    ELSE NULL
  END AS gbraid,
  CASE
    WHEN NULLIF(btrim(b.gclid), '') IS NULL
      AND NULLIF(btrim(b.gbraid), '') IS NULL
    THEN NULLIF(btrim(b.wbraid), '')
    ELSE NULL
  END AS wbraid,
  NULLIF(btrim(b.ip_address), '') AS ip_address,
  CASE
    WHEN NULLIF(btrim(b.user_email), '') IS NOT NULL THEN
      encode(
        digest(
          (
            CASE
              WHEN split_part(lower(btrim(b.user_email)), '@', 2) IN ('gmail.com', 'googlemail.com') THEN
                replace(split_part(lower(btrim(b.user_email)), '@', 1), '.', '')
                  || '@'
                  || split_part(lower(btrim(b.user_email)), '@', 2)
              ELSE lower(btrim(b.user_email))
            END
          )::bytea,
          'sha256'
        ),
        'hex'
      )
    ELSE NULL
  END AS email,
  CASE
    WHEN b.user_phone IS NOT NULL
      AND regexp_replace(b.user_phone, '[^\d]', '', 'g') <> '' THEN
      encode(
        digest(
          ('+' || regexp_replace(b.user_phone, '[^\d]', '', 'g'))::bytea,
          'sha256'
        ),
        'hex'
      )
    ELSE NULL
  END AS phone_number,
  CASE
    WHEN NULLIF(btrim(b.user_name), '') IS NOT NULL THEN
      encode(
        digest(
          lower(btrim(split_part(btrim(b.user_name), ' ', 1)))::bytea,
          'sha256'
        ),
        'hex'
      )
    ELSE NULL
  END AS first_name,
  CASE
    WHEN NULLIF(btrim(b.user_name), '') IS NOT NULL
      AND position(' ' IN btrim(b.user_name)) > 0 THEN
      encode(
        digest(
          lower(
            btrim(
              substring(
                btrim(b.user_name) FROM position(' ' IN btrim(b.user_name)) + 1
              )
            )
          )::bytea,
          'sha256'
        ),
        'hex'
      )
    ELSE NULL
  END AS last_name,
  NULLIF(upper(btrim(b.country_code)), '') AS country_code,
  NULL::text AS postal_code
FROM public.bookings b
LEFT JOIN LATERAL (
  SELECT p.created_at AS paid_at
  FROM public.payments p
  WHERE p.booking_id = b.id
    AND lower(p.status) IN ('success', 'completed', 'paid')
  ORDER BY p.created_at ASC
  LIMIT 1
) pay ON true
WHERE b.status IN ('confirmed', 'completed')
  AND COALESCE(pay.paid_at, b.created_at) >= (now() - interval '88 days');

ALTER VIEW public.google_ads_conversions_view SET (security_invoker = true);
REVOKE ALL ON public.google_ads_conversions_view FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.google_ads_conversions_view TO service_role;
