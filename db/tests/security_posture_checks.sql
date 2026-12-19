-- Read-only security posture checks. Run against the isolated Neon security-audit branch.
WITH app_tables AS (
  SELECT c.oid, n.nspname, c.relname, c.relrowsecurity, c.relforcerowsecurity
  FROM pg_class c
  JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname IN ('public', 'private') AND c.relkind = 'r'
),
runtime_role AS (
  SELECT rolname, rolsuper, rolcreatedb, rolcreaterole, rolbypassrls
  FROM pg_roles
  WHERE rolname = 'mash_app_runtime'
),
public_grants AS (
  SELECT count(*)::integer AS grant_count
  FROM information_schema.role_table_grants
  WHERE grantee IN ('PUBLIC', 'anon', 'authenticated')
    AND table_schema IN ('public', 'private')
)
SELECT
  (SELECT count(*) FROM app_tables)::integer AS application_table_count,
  (SELECT bool_and(relrowsecurity AND relforcerowsecurity) FROM app_tables) AS all_tables_force_rls,
  (SELECT count(*) FROM app_tables WHERE NOT relrowsecurity OR NOT relforcerowsecurity)::integer AS tables_missing_rls,
  (SELECT rolsuper = false AND rolcreatedb = false AND rolcreaterole = false AND rolbypassrls = false FROM runtime_role) AS runtime_role_restricted,
  has_schema_privilege('mash_app_runtime', 'public', 'CREATE') AS runtime_can_create_public,
  has_schema_privilege('mash_app_runtime', 'private', 'CREATE') AS runtime_can_create_private,
  has_table_privilege('mash_app_runtime', 'public.site_projects', 'TRUNCATE') AS runtime_can_truncate_projects,
  has_table_privilege('mash_app_runtime', 'private.admin_security', 'SELECT') AS runtime_can_read_admin_security,
  has_table_privilege('mash_app_runtime', 'public.contact_messages', 'SELECT') AS runtime_has_contact_select_grant,
  (SELECT grant_count = 0 FROM public_grants) AS no_public_or_anon_table_grants,
  has_table_privilege('mash_app_runtime', 'private.admin_token_nonces', 'SELECT') AS runtime_can_read_admin_nonces,
  has_table_privilege('mash_app_runtime', 'private.admin_token_nonces', 'INSERT') AS runtime_can_insert_admin_nonces,
  has_table_privilege('mash_app_runtime', 'public.admin_activity_logs', 'INSERT') AS runtime_can_insert_audit_logs,
  has_function_privilege('mash_app_runtime', 'public.audit_admin_mutation()', 'EXECUTE') AS runtime_can_execute_audit_trigger,
  (
    SELECT count(DISTINCT event_object_table)::integer
    FROM information_schema.triggers
    WHERE event_object_schema = 'public'
      AND trigger_name IN (
        'audit_site_content_mutation',
        'audit_site_pages_mutation',
        'audit_site_skills_mutation',
        'audit_site_social_links_mutation',
        'audit_site_seo_mutation',
        'audit_site_profile_mutation'
      )
  ) AS tables_with_atomic_audit_triggers;