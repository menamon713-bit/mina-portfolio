-- Restrict public SEO reads to pages that are actually published.
-- Admin reads remain available through the existing private.is_admin() policy.
BEGIN;

DROP POLICY IF EXISTS site_seo_public_select ON public.site_seo;

CREATE POLICY site_seo_public_select
ON public.site_seo
FOR SELECT
TO mash_app_runtime
USING (
  private.is_admin()
  OR EXISTS (
    SELECT 1
    FROM public.site_pages AS published_page
    WHERE published_page.slug = site_seo.page_slug
      AND published_page.is_published IS TRUE
  )
);

COMMIT;
