-- SEO Fixed Slugs & Supabase Security/Performance Hardening (2026-12-29)

-- 1. Remove plaintext API key from site_settings.ai_search_config
UPDATE public.site_settings
SET ai_search_config = '{}'::jsonb
WHERE id = 1;

-- 2. Add immutable localized_slugs columns to decouple URLs from title edits
ALTER TABLE public.packages
  ADD COLUMN IF NOT EXISTS localized_slugs jsonb NOT NULL DEFAULT '{}'::jsonb;

ALTER TABLE public.locations
  ADD COLUMN IF NOT EXISTS localized_slugs jsonb NOT NULL DEFAULT '{}'::jsonb;

-- 3. Restrict SECURITY DEFINER RPC execution
REVOKE EXECUTE ON FUNCTION public.is_admin() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_admin() TO authenticated, service_role;

REVOKE EXECUTE ON FUNCTION public.match_documents(extensions.vector, double precision, integer) FROM authenticated;

-- 4. Revoke anon SELECT on private/internal tables to reduce GraphQL schema exposure
REVOKE SELECT ON public.admin_sessions FROM anon;
REVOKE SELECT ON public.consent_logs FROM anon;
REVOKE SELECT ON public.documents FROM anon;
REVOKE SELECT ON public.leads FROM anon;
REVOKE SELECT ON public.rate_limits FROM anon;
REVOKE SELECT ON public.customers FROM anon;
REVOKE SELECT ON public.payments FROM anon;
REVOKE SELECT ON public.bookings FROM anon;

-- 5. Eliminate multiple_permissive_policies on public-readable tables
DROP POLICY IF EXISTS "Allow admins full access to addons" ON public.addons;
CREATE POLICY "Admins insert addons" ON public.addons FOR INSERT TO authenticated WITH CHECK (public.is_admin());
CREATE POLICY "Admins update addons" ON public.addons FOR UPDATE TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY "Admins delete addons" ON public.addons FOR DELETE TO authenticated USING (public.is_admin());

DROP POLICY IF EXISTS "Admin All Access Availability Settings" ON public.availability_settings;
CREATE POLICY "Admins insert availability_settings" ON public.availability_settings FOR INSERT TO authenticated WITH CHECK (public.is_admin());
CREATE POLICY "Admins update availability_settings" ON public.availability_settings FOR UPDATE TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY "Admins delete availability_settings" ON public.availability_settings FOR DELETE TO authenticated USING (public.is_admin());

DROP POLICY IF EXISTS "Admin All Access Blocked Slots" ON public.blocked_slots;
CREATE POLICY "Admins insert blocked_slots" ON public.blocked_slots FOR INSERT TO authenticated WITH CHECK (public.is_admin());
CREATE POLICY "Admins update blocked_slots" ON public.blocked_slots FOR UPDATE TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY "Admins delete blocked_slots" ON public.blocked_slots FOR DELETE TO authenticated USING (public.is_admin());

DROP POLICY IF EXISTS "Allow authenticated full access to blog_authors" ON public.blog_authors;
CREATE POLICY "Admins insert blog_authors" ON public.blog_authors FOR INSERT TO authenticated WITH CHECK (public.is_admin());
CREATE POLICY "Admins update blog_authors" ON public.blog_authors FOR UPDATE TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY "Admins delete blog_authors" ON public.blog_authors FOR DELETE TO authenticated USING (public.is_admin());

DROP POLICY IF EXISTS "Allow authenticated full access to blog_categories" ON public.blog_categories;
CREATE POLICY "Admins insert blog_categories" ON public.blog_categories FOR INSERT TO authenticated WITH CHECK (public.is_admin());
CREATE POLICY "Admins update blog_categories" ON public.blog_categories FOR UPDATE TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY "Admins delete blog_categories" ON public.blog_categories FOR DELETE TO authenticated USING (public.is_admin());

DROP POLICY IF EXISTS "Allow authenticated full access to blog_category_translations" ON public.blog_category_translations;
CREATE POLICY "Admins insert blog_category_translations" ON public.blog_category_translations FOR INSERT TO authenticated WITH CHECK (public.is_admin());
CREATE POLICY "Admins update blog_category_translations" ON public.blog_category_translations FOR UPDATE TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY "Admins delete blog_category_translations" ON public.blog_category_translations FOR DELETE TO authenticated USING (public.is_admin());

DROP POLICY IF EXISTS "Allow authenticated full access to blog_tags" ON public.blog_tags;
CREATE POLICY "Admins insert blog_tags" ON public.blog_tags FOR INSERT TO authenticated WITH CHECK (public.is_admin());
CREATE POLICY "Admins update blog_tags" ON public.blog_tags FOR UPDATE TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY "Admins delete blog_tags" ON public.blog_tags FOR DELETE TO authenticated USING (public.is_admin());

DROP POLICY IF EXISTS "Allow authenticated full access to blog_tag_translations" ON public.blog_tag_translations;
CREATE POLICY "Admins insert blog_tag_translations" ON public.blog_tag_translations FOR INSERT TO authenticated WITH CHECK (public.is_admin());
CREATE POLICY "Admins update blog_tag_translations" ON public.blog_tag_translations FOR UPDATE TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY "Admins delete blog_tag_translations" ON public.blog_tag_translations FOR DELETE TO authenticated USING (public.is_admin());

DROP POLICY IF EXISTS "Allow admins full access to discounts" ON public.discounts;
CREATE POLICY "Admins insert discounts" ON public.discounts FOR INSERT TO authenticated WITH CHECK (public.is_admin());
CREATE POLICY "Admins update discounts" ON public.discounts FOR UPDATE TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY "Admins delete discounts" ON public.discounts FOR DELETE TO authenticated USING (public.is_admin());

DROP POLICY IF EXISTS "Allow admins full access to package_addons" ON public.package_addons;
CREATE POLICY "Admins insert package_addons" ON public.package_addons FOR INSERT TO authenticated WITH CHECK (public.is_admin());
CREATE POLICY "Admins update package_addons" ON public.package_addons FOR UPDATE TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY "Admins delete package_addons" ON public.package_addons FOR DELETE TO authenticated USING (public.is_admin());

DROP POLICY IF EXISTS "Allow admins full access to packages" ON public.packages;
CREATE POLICY "Admins insert packages" ON public.packages FOR INSERT TO authenticated WITH CHECK (public.is_admin());
CREATE POLICY "Admins update packages" ON public.packages FOR UPDATE TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY "Admins delete packages" ON public.packages FOR DELETE TO authenticated USING (public.is_admin());

DROP POLICY IF EXISTS "Allow admins full access to pages" ON public.pages;
CREATE POLICY "Admins insert pages" ON public.pages FOR INSERT TO authenticated WITH CHECK (public.is_admin());
CREATE POLICY "Admins update pages" ON public.pages FOR UPDATE TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY "Admins delete pages" ON public.pages FOR DELETE TO authenticated USING (public.is_admin());

DROP POLICY IF EXISTS "Admins can manage promo_codes" ON public.promo_codes;
CREATE POLICY "Admins insert promo_codes" ON public.promo_codes FOR INSERT TO authenticated WITH CHECK (public.is_admin());
CREATE POLICY "Admins update promo_codes" ON public.promo_codes FOR UPDATE TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY "Admins delete promo_codes" ON public.promo_codes FOR DELETE TO authenticated USING (public.is_admin());

DROP POLICY IF EXISTS "Allow admins full access to site_settings" ON public.site_settings;
CREATE POLICY "Admins insert site_settings" ON public.site_settings FOR INSERT TO authenticated WITH CHECK (public.is_admin());
CREATE POLICY "Admins update site_settings" ON public.site_settings FOR UPDATE TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY "Admins delete site_settings" ON public.site_settings FOR DELETE TO authenticated USING (public.is_admin());

DROP POLICY IF EXISTS "Admin All Access Time Surcharges" ON public.time_surcharges;
CREATE POLICY "Admins insert time_surcharges" ON public.time_surcharges FOR INSERT TO authenticated WITH CHECK (public.is_admin());
CREATE POLICY "Admins update time_surcharges" ON public.time_surcharges FOR UPDATE TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY "Admins delete time_surcharges" ON public.time_surcharges FOR DELETE TO authenticated USING (public.is_admin());

DROP POLICY IF EXISTS "Allow authenticated full access on locations" ON public.locations;
DROP POLICY IF EXISTS "Allow public read access on locations" ON public.locations;
CREATE POLICY "Read active or admin locations" ON public.locations FOR SELECT TO public USING (is_active = true OR public.is_admin());
CREATE POLICY "Admins insert locations" ON public.locations FOR INSERT TO authenticated WITH CHECK (public.is_admin());
CREATE POLICY "Admins update locations" ON public.locations FOR UPDATE TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY "Admins delete locations" ON public.locations FOR DELETE TO authenticated USING (public.is_admin());

DROP POLICY IF EXISTS "Allow authenticated full access to blog_posts" ON public.blog_posts;
DROP POLICY IF EXISTS "Public can view published blog posts" ON public.blog_posts;
CREATE POLICY "Read published or admin blog_posts" ON public.blog_posts FOR SELECT TO public USING (status = 'published'::text OR public.is_admin());
CREATE POLICY "Admins insert blog_posts" ON public.blog_posts FOR INSERT TO authenticated WITH CHECK (public.is_admin());
CREATE POLICY "Admins update blog_posts" ON public.blog_posts FOR UPDATE TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY "Admins delete blog_posts" ON public.blog_posts FOR DELETE TO authenticated USING (public.is_admin());

DROP POLICY IF EXISTS "Allow authenticated full access to blog_post_translations" ON public.blog_post_translations;
DROP POLICY IF EXISTS "Public can view blog translations" ON public.blog_post_translations;
CREATE POLICY "Read published or admin blog_post_translations" ON public.blog_post_translations FOR SELECT TO public USING (
  public.is_admin() OR EXISTS (SELECT 1 FROM public.blog_posts WHERE blog_posts.id = blog_post_translations.post_id AND blog_posts.status = 'published'::text)
);
CREATE POLICY "Admins insert blog_post_translations" ON public.blog_post_translations FOR INSERT TO authenticated WITH CHECK (public.is_admin());
CREATE POLICY "Admins update blog_post_translations" ON public.blog_post_translations FOR UPDATE TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY "Admins delete blog_post_translations" ON public.blog_post_translations FOR DELETE TO authenticated USING (public.is_admin());

DROP POLICY IF EXISTS "Allow authenticated full access to blog_post_categories" ON public.blog_post_categories;
DROP POLICY IF EXISTS "Public can view post categories" ON public.blog_post_categories;
CREATE POLICY "Read published or admin blog_post_categories" ON public.blog_post_categories FOR SELECT TO public USING (
  public.is_admin() OR EXISTS (SELECT 1 FROM public.blog_posts WHERE blog_posts.id = blog_post_categories.post_id AND blog_posts.status = 'published'::text)
);
CREATE POLICY "Admins insert blog_post_categories" ON public.blog_post_categories FOR INSERT TO authenticated WITH CHECK (public.is_admin());
CREATE POLICY "Admins update blog_post_categories" ON public.blog_post_categories FOR UPDATE TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY "Admins delete blog_post_categories" ON public.blog_post_categories FOR DELETE TO authenticated USING (public.is_admin());

DROP POLICY IF EXISTS "Allow authenticated full access to blog_post_tags" ON public.blog_post_tags;
DROP POLICY IF EXISTS "Public can view post tags" ON public.blog_post_tags;
CREATE POLICY "Read published or admin blog_post_tags" ON public.blog_post_tags FOR SELECT TO public USING (
  public.is_admin() OR EXISTS (SELECT 1 FROM public.blog_posts WHERE blog_posts.id = blog_post_tags.post_id AND blog_posts.status = 'published'::text)
);
CREATE POLICY "Admins insert blog_post_tags" ON public.blog_post_tags FOR INSERT TO authenticated WITH CHECK (public.is_admin());
CREATE POLICY "Admins update blog_post_tags" ON public.blog_post_tags FOR UPDATE TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY "Admins delete blog_post_tags" ON public.blog_post_tags FOR DELETE TO authenticated USING (public.is_admin());

DROP POLICY IF EXISTS "Admins have full access to bookings" ON public.bookings;
CREATE POLICY "Admins update bookings" ON public.bookings FOR UPDATE TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY "Admins delete bookings" ON public.bookings FOR DELETE TO authenticated USING (public.is_admin());

DROP POLICY IF EXISTS "Admins have full access to customers" ON public.customers;
CREATE POLICY "Admins insert customers" ON public.customers FOR INSERT TO authenticated WITH CHECK (public.is_admin());
CREATE POLICY "Admins update customers" ON public.customers FOR UPDATE TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY "Admins delete customers" ON public.customers FOR DELETE TO authenticated USING (public.is_admin());

DROP POLICY IF EXISTS "Admins have full access to payments" ON public.payments;
CREATE POLICY "Admins insert payments" ON public.payments FOR INSERT TO authenticated WITH CHECK (public.is_admin());
CREATE POLICY "Admins update payments" ON public.payments FOR UPDATE TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY "Admins delete payments" ON public.payments FOR DELETE TO authenticated USING (public.is_admin());
