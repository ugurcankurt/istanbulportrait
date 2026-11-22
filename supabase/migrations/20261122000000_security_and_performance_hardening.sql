-- Security & Performance Hardening Migration (2026-11-22)
-- Run via `supabase db push` or Supabase Dashboard -> SQL Editor.
-- IMPORTANT: After applying, rotate all previously exposed API keys stored in public.site_settings.

-- 1. Lock down secret columns on public.site_settings from anon & authenticated
REVOKE SELECT ON public.site_settings FROM PUBLIC, anon, authenticated;
GRANT SELECT (
  id,
  contact_email,
  contact_phone,
  whatsapp_number,
  instagram_url,
  facebook_url,
  youtube_url,
  tiktok_url,
  logo_url,
  logo_dark_url,
  favicon_url,
  address,
  working_hours,
  google_analytics_id,
  yandex_metrica_id,
  site_name,
  site_description,
  default_og_image_url,
  organization_name,
  organization_founding_date,
  founder_name,
  founder_image_url,
  theme_color,
  color_mode,
  city,
  country_code,
  latitude,
  longitude,
  opening_time,
  closing_time,
  working_days,
  facebook_pixel_id,
  facebook_dataset_id,
  instagram_account_id,
  app_base_url,
  clarity_project_id,
  yandex_webmaster_key,
  bing_webmaster_key,
  behold_url,
  featurable_widget_id,
  google_ads_id,
  google_ads_purchase_label,
  google_ads_lead_label,
  google_ads_begin_checkout_label,
  google_ads_customer_id
) ON public.site_settings TO anon, authenticated;

-- 2. Harden SECURITY DEFINER & admin/analytics views
ALTER VIEW public.google_ads_conversions_view SET (security_invoker = true);
REVOKE ALL ON public.google_ads_conversions_view FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.admin_dashboard_stats FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.customer_booking_summary FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.google_ads_conversions_view, public.admin_dashboard_stats, public.customer_booking_summary TO service_role;

-- 3. Fix leads RLS (previously exposed to any authenticated customer)
DROP POLICY IF EXISTS "Admins can view all leads" ON public.leads;
CREATE POLICY "Admins can manage all leads"
  ON public.leads
  FOR ALL
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- 4. Fix time_surcharges RLS (previously writable by any authenticated customer + duplicate public read)
DROP POLICY IF EXISTS "Admin full access for time_surcharges" ON public.time_surcharges;
DROP POLICY IF EXISTS "Public read access for time_surcharges" ON public.time_surcharges;

-- 5. Optimize RLS initplan & remove redundant overlapping policies
DROP POLICY IF EXISTS "Users can view their own bookings" ON public.bookings;
DROP POLICY IF EXISTS "Customers can read own bookings" ON public.bookings;
CREATE POLICY "Customers can read own bookings"
  ON public.bookings
  FOR SELECT
  TO authenticated
  USING (
    user_id = (select auth.uid())
    OR lower(user_email) = lower(((select auth.jwt()) ->> 'email'::text))
    OR public.is_admin()
  );

DROP POLICY IF EXISTS "Users can view their own customer data" ON public.customers;
DROP POLICY IF EXISTS "Customers can read own customer record" ON public.customers;
CREATE POLICY "Customers can read own customer record"
  ON public.customers
  FOR SELECT
  TO authenticated
  USING (
    user_id = (select auth.uid())
    OR lower(email) = lower(((select auth.jwt()) ->> 'email'::text))
    OR public.is_admin()
  );

DROP POLICY IF EXISTS "Customers can read own payments" ON public.payments;
CREATE POLICY "Customers can read own payments"
  ON public.payments
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.bookings b
      WHERE b.id = payments.booking_id
        AND (
          b.user_id = (select auth.uid())
          OR lower(b.user_email) = lower(((select auth.jwt()) ->> 'email'::text))
        )
    )
    OR public.is_admin()
  );

DROP POLICY IF EXISTS "Admin can manage authors" ON public.blog_authors;
DROP POLICY IF EXISTS "Enable all access for admins only" ON public.promo_codes;
CREATE POLICY "Admins can manage promo_codes"
  ON public.promo_codes
  FOR ALL
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Service role can manage consent logs" ON public.consent_logs;
CREATE POLICY "Service role can manage consent logs"
  ON public.consent_logs
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

-- 6. Fix mutable search_path on trigger functions & restrict unused SECURITY DEFINER match_documents
ALTER FUNCTION public.update_print_orders_updated_at() SET search_path = '';
ALTER FUNCTION public.handle_updated_at() SET search_path = '';
ALTER FUNCTION public.handle_availability_updated_at() SET search_path = '';
ALTER FUNCTION public.set_updated_at() SET search_path = '';
REVOKE EXECUTE ON FUNCTION public.match_documents(vector, double precision, integer) FROM PUBLIC, anon;

-- 7. Add missing foreign key index & remove duplicate indexes
CREATE INDEX IF NOT EXISTS idx_package_addons_addon_id ON public.package_addons (addon_id);
DROP INDEX IF EXISTS public.idx_blog_categories_slug;
DROP INDEX IF EXISTS public.idx_blog_post_categories_category_id;
DROP INDEX IF EXISTS public.idx_blog_post_tags_tag_id;
DROP INDEX IF EXISTS public.idx_blog_translations_locale;
DROP INDEX IF EXISTS public.idx_blog_translations_post_locale;
DROP INDEX IF EXISTS public.idx_blog_tags_slug;
DROP INDEX IF EXISTS public.idx_bookings_user_email;
DROP INDEX IF EXISTS public.idx_customers_email;
DROP INDEX IF EXISTS public.idx_customers_email_lookup;
