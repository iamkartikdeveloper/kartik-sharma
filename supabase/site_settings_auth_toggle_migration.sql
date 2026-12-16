-- ==============================================================================
-- SITE SETTINGS TABLE (Public Auth Toggle & Global Feature Flags)
-- Run in Supabase Dashboard -> SQL Editor -> Run
-- ==============================================================================

CREATE TABLE IF NOT EXISTS public.site_settings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    key TEXT NOT NULL UNIQUE DEFAULT 'default',
    user_auth_enabled BOOLEAN NOT NULL DEFAULT TRUE,
    auth_disabled_message TEXT NOT NULL DEFAULT 'User login & registration are temporarily disabled by the administrator. Please try again later.',
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Insert default row if missing
INSERT INTO public.site_settings (key, user_auth_enabled, auth_disabled_message)
VALUES (
    'default',
    TRUE,
    'User login & registration are temporarily disabled by the administrator. Please try again later.'
)
ON CONFLICT (key) DO NOTHING;

-- Auto-update timestamp trigger
DROP TRIGGER IF EXISTS set_site_settings_updated_at ON public.site_settings;
CREATE TRIGGER set_site_settings_updated_at
BEFORE UPDATE ON public.site_settings
FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- Enable Row Level Security (RLS)
ALTER TABLE public.site_settings ENABLE ROW LEVEL SECURITY;

-- Anyone (authenticated or anonymous) can read site_settings
DROP POLICY IF EXISTS "Public read site_settings" ON public.site_settings;
CREATE POLICY "Public read site_settings" ON public.site_settings
    FOR SELECT USING (true);

-- Only authenticated admins/owners can insert or update site_settings
DROP POLICY IF EXISTS "Admin insert site_settings" ON public.site_settings;
CREATE POLICY "Admin insert site_settings" ON public.site_settings
    FOR INSERT WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Admin update site_settings" ON public.site_settings;
CREATE POLICY "Admin update site_settings" ON public.site_settings
    FOR UPDATE USING (public.is_admin())
    WITH CHECK (public.is_admin());
