-- 1. Remove unused pg_graphql extension (eliminates 48 GraphQL table schema exposure warnings)
DROP EXTENSION IF EXISTS pg_graphql;

-- 2. Add explicit admin-only RLS policy on public.documents (resolves lint 0008_rls_enabled_no_policy)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'documents' AND policyname = 'Admins manage documents'
  ) THEN
    CREATE POLICY "Admins manage documents"
      ON public.documents
      FOR ALL
      TO authenticated
      USING (public.is_admin())
      WITH CHECK (public.is_admin());
  END IF;
END $$;

-- 3. Defense-in-depth: revoke unused write privileges from anon on site_settings
REVOKE INSERT, UPDATE, DELETE ON public.site_settings FROM anon;
