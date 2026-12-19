-- Atomic audit logging for admin-managed content resources.
-- Every row mutation and its audit record commit or roll back together.

CREATE OR REPLACE FUNCTION public.audit_admin_mutation()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_entity text;
  v_action text;
  v_operation text;
  v_id bigint;
BEGIN
  v_entity := CASE TG_TABLE_NAME
    WHEN 'site_content' THEN 'site_content'
    WHEN 'site_pages' THEN 'site_pages'
    WHEN 'site_skills' THEN 'site_skills'
    WHEN 'site_social_links' THEN 'site_social_links'
    WHEN 'site_seo' THEN 'site_seo'
    WHEN 'site_profile' THEN 'site_profile'
    ELSE NULL
  END;

  IF v_entity IS NULL THEN
    RAISE EXCEPTION 'AUDIT_UNSUPPORTED_TABLE';
  END IF;

  IF TG_OP = 'DELETE' THEN
    v_id := OLD.id;
  ELSE
    v_id := NEW.id;
  END IF;

  v_operation := CASE TG_OP
    WHEN 'INSERT' THEN 'created'
    WHEN 'UPDATE' THEN 'updated'
    WHEN 'DELETE' THEN 'deleted'
    ELSE NULL
  END;

  v_action := CASE
    WHEN TG_TABLE_NAME = 'site_seo' AND TG_OP <> 'DELETE' THEN 'seo.saved'
    WHEN TG_TABLE_NAME = 'site_seo' AND TG_OP = 'DELETE' THEN 'seo.deleted'
    WHEN TG_TABLE_NAME = 'site_profile' AND TG_OP = 'UPDATE' THEN 'profile.updated'
    WHEN TG_TABLE_NAME = 'site_content' THEN 'content.' || v_operation
    WHEN TG_TABLE_NAME = 'site_pages' THEN 'page.' || v_operation
    WHEN TG_TABLE_NAME = 'site_skills' THEN 'skill.' || v_operation
    WHEN TG_TABLE_NAME = 'site_social_links' THEN 'social.' || v_operation
    ELSE NULL
  END;

  IF v_action IS NULL THEN
    RAISE EXCEPTION 'AUDIT_UNSUPPORTED_OPERATION';
  END IF;

  INSERT INTO public.admin_activity_logs (
    action, entity_type, entity_id, description
  )
  VALUES (
    v_action, v_entity, v_id, v_operation || ' ' || TG_TABLE_NAME
  );

  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.audit_admin_mutation() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.audit_admin_mutation() TO mash_app_runtime;

DROP TRIGGER IF EXISTS audit_site_content_mutation ON public.site_content;
CREATE TRIGGER audit_site_content_mutation
AFTER INSERT OR UPDATE OR DELETE ON public.site_content
FOR EACH ROW EXECUTE FUNCTION public.audit_admin_mutation();

DROP TRIGGER IF EXISTS audit_site_pages_mutation ON public.site_pages;
CREATE TRIGGER audit_site_pages_mutation
AFTER INSERT OR UPDATE OR DELETE ON public.site_pages
FOR EACH ROW EXECUTE FUNCTION public.audit_admin_mutation();

DROP TRIGGER IF EXISTS audit_site_skills_mutation ON public.site_skills;
CREATE TRIGGER audit_site_skills_mutation
AFTER INSERT OR UPDATE OR DELETE ON public.site_skills
FOR EACH ROW EXECUTE FUNCTION public.audit_admin_mutation();

DROP TRIGGER IF EXISTS audit_site_social_links_mutation ON public.site_social_links;
CREATE TRIGGER audit_site_social_links_mutation
AFTER INSERT OR UPDATE OR DELETE ON public.site_social_links
FOR EACH ROW EXECUTE FUNCTION public.audit_admin_mutation();

DROP TRIGGER IF EXISTS audit_site_seo_mutation ON public.site_seo;
CREATE TRIGGER audit_site_seo_mutation
AFTER INSERT OR UPDATE OR DELETE ON public.site_seo
FOR EACH ROW EXECUTE FUNCTION public.audit_admin_mutation();


DROP TRIGGER IF EXISTS audit_site_profile_mutation ON public.site_profile;
CREATE TRIGGER audit_site_profile_mutation
AFTER UPDATE ON public.site_profile
FOR EACH ROW EXECUTE FUNCTION public.audit_admin_mutation();
