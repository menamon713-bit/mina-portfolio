-- Allow the public runtime API to read only the maintenance flag.
-- This replaces an admin-token query in the public site-data handler with
-- a normal runtime query while keeping every other site setting restricted.
BEGIN;

DROP POLICY IF EXISTS site_settings_public_maintenance_select
ON public.site_settings;

CREATE POLICY site_settings_public_maintenance_select
ON public.site_settings
FOR SELECT
TO mash_app_runtime
USING (setting_key = 'maintenance_mode');

COMMIT;
