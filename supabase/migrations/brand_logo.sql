-- ==============================================================================
-- BRAND LOGO MANAGEMENT (site_settings + site-assets Storage Bucket)
-- Run once in Supabase Dashboard -> SQL Editor -> Run
-- ==============================================================================

-- 1. Ensure public.site_settings exists (matches site_settings_auth_toggle_migration.sql)
CREATE TABLE IF NOT EXISTS public.site_settings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    key TEXT NOT NULL UNIQUE DEFAULT 'default',
    user_auth_enabled BOOLEAN NOT NULL DEFAULT TRUE,
    auth_disabled_message TEXT NOT NULL DEFAULT 'User login & registration are temporarily disabled by the administrator. Please try again later.',
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Add nullable brand logo columns cleanly (idempotent)
ALTER TABLE public.site_settings
    ADD COLUMN IF NOT EXISTS brand_logo_url TEXT,
    ADD COLUMN IF NOT EXISTS brand_logo_updated_at TIMESTAMPTZ;

-- Ensure default configuration row exists
INSERT INTO public.site_settings (key)
VALUES ('default')
ON CONFLICT (key) DO NOTHING;

-- Enable Row Level Security (RLS) on site_settings
ALTER TABLE public.site_settings ENABLE ROW LEVEL SECURITY;

-- Public read access for site settings (including brand_logo_url)
DROP POLICY IF EXISTS "Public read site_settings" ON public.site_settings;
CREATE POLICY "Public read site_settings" ON public.site_settings
    FOR SELECT USING (true);

-- Strict admin/owner-only write access using the project's existing public.is_admin() helper
DROP POLICY IF EXISTS "Admin insert site_settings" ON public.site_settings;
CREATE POLICY "Admin insert site_settings" ON public.site_settings
    FOR INSERT WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Admin update site_settings" ON public.site_settings;
CREATE POLICY "Admin update site_settings" ON public.site_settings
    FOR UPDATE USING (public.is_admin())
    WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Admin delete site_settings" ON public.site_settings;
CREATE POLICY "Admin delete site_settings" ON public.site_settings
    FOR DELETE USING (public.is_admin());

-- 2. Create public Storage bucket 'site-assets' (2 MB limit, PNG/WebP/JPG only)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
    'site-assets',
    'site-assets',
    true,
    2097152,
    ARRAY['image/png', 'image/webp', 'image/jpeg']
)
ON CONFLICT (id) DO UPDATE
SET
    public = true,
    file_size_limit = EXCLUDED.file_size_limit,
    allowed_mime_types = EXCLUDED.allowed_mime_types;

-- 3. Strict Storage RLS Policies scoped to 'site-assets' bucket -> 'brand/' folder
DROP POLICY IF EXISTS "Public read brand assets" ON storage.objects;
CREATE POLICY "Public read brand assets" ON storage.objects
    FOR SELECT USING (
        bucket_id = 'site-assets'
        AND (storage.foldername(name))[1] = 'brand'
    );

DROP POLICY IF EXISTS "Admin insert brand assets" ON storage.objects;
CREATE POLICY "Admin insert brand assets" ON storage.objects
    FOR INSERT WITH CHECK (
        bucket_id = 'site-assets'
        AND (storage.foldername(name))[1] = 'brand'
        AND public.is_admin()
    );

DROP POLICY IF EXISTS "Admin update brand assets" ON storage.objects;
CREATE POLICY "Admin update brand assets" ON storage.objects
    FOR UPDATE USING (
        bucket_id = 'site-assets'
        AND (storage.foldername(name))[1] = 'brand'
        AND public.is_admin()
    )
    WITH CHECK (
        bucket_id = 'site-assets'
        AND (storage.foldername(name))[1] = 'brand'
        AND public.is_admin()
    );

DROP POLICY IF EXISTS "Admin delete brand assets" ON storage.objects;
CREATE POLICY "Admin delete brand assets" ON storage.objects
    FOR DELETE USING (
        bucket_id = 'site-assets'
        AND (storage.foldername(name))[1] = 'brand'
        AND public.is_admin()
    );
