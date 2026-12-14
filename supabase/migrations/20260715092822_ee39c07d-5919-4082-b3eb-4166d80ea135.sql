
-- Drop overly permissive public policies on signups
DROP POLICY IF EXISTS "Public delete signups" ON public.signups;
DROP POLICY IF EXISTS "Public insert signups" ON public.signups;
DROP POLICY IF EXISTS "Public read signups" ON public.signups;
DROP POLICY IF EXISTS "Public update signups" ON public.signups;

-- Drop overly permissive public policies on system_settings
DROP POLICY IF EXISTS "Public read settings" ON public.system_settings;
DROP POLICY IF EXISTS "Public update settings" ON public.system_settings;
DROP POLICY IF EXISTS "Public upsert settings" ON public.system_settings;

-- Ensure RLS remains enabled (default deny)
ALTER TABLE public.signups ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.system_settings ENABLE ROW LEVEL SECURITY;

-- Revoke direct Data API access from anon/authenticated. Access goes through
-- server functions using the service role.
REVOKE ALL ON public.signups FROM anon, authenticated;
REVOKE ALL ON public.system_settings FROM anon, authenticated;

GRANT ALL ON public.signups TO service_role;
GRANT ALL ON public.system_settings TO service_role;
