-- ==============================================================================
-- PROJECTS MARKETPLACE, VERSION-WISE PRICING, PAYMENTS & SECURE DOWNLOADS
-- Run this complete script in your Supabase Dashboard -> SQL Editor -> Run
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. EXTEND PROJECTS TABLE
-- ------------------------------------------------------------------------------
ALTER TABLE public.projects
    ADD COLUMN IF NOT EXISTS package_name TEXT,
    ADD COLUMN IF NOT EXISTS release_date TEXT,
    ADD COLUMN IF NOT EXISTS pricing_type TEXT DEFAULT 'free' CHECK (pricing_type IN ('free', 'paid')),
    ADD COLUMN IF NOT EXISTS price NUMERIC(10, 2) DEFAULT 0 CHECK (price >= 0),
    ADD COLUMN IF NOT EXISTS is_mod BOOLEAN DEFAULT FALSE,
    ADD COLUMN IF NOT EXISTS downloads_enabled BOOLEAN DEFAULT TRUE,
    ADD COLUMN IF NOT EXISTS total_downloads INT DEFAULT 0;

-- Backfill is_mod where mod_info already exists
UPDATE public.projects SET is_mod = TRUE WHERE mod_info IS NOT NULL AND length(trim(mod_info)) > 0;

-- ------------------------------------------------------------------------------
-- 2. EXTEND PROJECT_VERSIONS TABLE (VERSION-WISE PRICING & CONTROLS)
-- ------------------------------------------------------------------------------
ALTER TABLE public.project_versions
    ADD COLUMN IF NOT EXISTS pricing_type TEXT DEFAULT 'free' CHECK (pricing_type IN ('free', 'paid')),
    ADD COLUMN IF NOT EXISTS price NUMERIC(10, 2) DEFAULT 0 CHECK (price >= 0),
    ADD COLUMN IF NOT EXISTS downloads_enabled BOOLEAN DEFAULT TRUE,
    ADD COLUMN IF NOT EXISTS file_path TEXT;

-- ------------------------------------------------------------------------------
-- 3. SECURE VERSION FILES TABLE (Protects Paid Download URLs at DB Level)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.project_version_files (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    version_id UUID NOT NULL UNIQUE REFERENCES public.project_versions(id) ON DELETE CASCADE,
    download_url TEXT,
    file_path TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.project_version_files ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admin manage project_version_files" ON public.project_version_files;
CREATE POLICY "Admin manage project_version_files" ON public.project_version_files
    FOR ALL USING (public.is_admin());

-- ------------------------------------------------------------------------------
-- 4. PAYMENT SETTINGS TABLE (Admin Configurable)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.payment_settings (
    id TEXT PRIMARY KEY DEFAULT 'default',
    currency TEXT NOT NULL DEFAULT 'INR',
    gateway_enabled BOOLEAN DEFAULT FALSE,
    gateway_provider TEXT DEFAULT 'razorpay' CHECK (gateway_provider IN ('razorpay', 'cashfree')),
    razorpay_key_id TEXT,
    razorpay_key_secret TEXT,
    razorpay_webhook_secret TEXT,
    upi_enabled BOOLEAN DEFAULT TRUE,
    upi_id TEXT,
    upi_payee_name TEXT DEFAULT 'Kartik Sharma',
    upi_qr_url TEXT,
    bank_enabled BOOLEAN DEFAULT FALSE,
    bank_account_holder TEXT,
    bank_name TEXT,
    bank_account_number TEXT,
    bank_ifsc TEXT,
    bank_branch TEXT,
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

INSERT INTO public.payment_settings (id, currency, gateway_enabled, upi_enabled, bank_enabled)
VALUES ('default', 'INR', FALSE, TRUE, FALSE)
ON CONFLICT (id) DO NOTHING;

ALTER TABLE public.payment_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admin manage payment_settings" ON public.payment_settings;
CREATE POLICY "Admin manage payment_settings" ON public.payment_settings
    FOR ALL USING (public.is_admin());

-- ------------------------------------------------------------------------------
-- 5. ORDERS TABLE
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.orders (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_number TEXT NOT NULL UNIQUE,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    user_email TEXT,
    user_name TEXT,
    project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
    version_id UUID NOT NULL REFERENCES public.project_versions(id) ON DELETE CASCADE,
    original_price NUMERIC(10, 2) NOT NULL DEFAULT 0,
    final_amount NUMERIC(10, 2) NOT NULL DEFAULT 0,
    currency TEXT NOT NULL DEFAULT 'INR',
    payment_method TEXT NOT NULL CHECK (payment_method IN ('razorpay', 'cashfree', 'upi', 'bank_transfer')),
    status TEXT NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'VERIFYING', 'SUCCESS', 'FAILED', 'REJECTED', 'REFUNDED')),
    gateway_order_id TEXT UNIQUE,
    gateway_payment_id TEXT UNIQUE,
    utr_number TEXT,
    payment_proof_note TEXT,
    admin_notes TEXT,
    verified_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    verified_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Prevent duplicate active UTR numbers across non-rejected/non-failed orders
CREATE UNIQUE INDEX IF NOT EXISTS idx_orders_unique_active_utr
    ON public.orders (lower(trim(utr_number)))
    WHERE utr_number IS NOT NULL AND length(trim(utr_number)) > 0 AND status IN ('VERIFYING', 'SUCCESS');

CREATE INDEX IF NOT EXISTS idx_orders_user_id ON public.orders(user_id);
CREATE INDEX IF NOT EXISTS idx_orders_status ON public.orders(status);
CREATE INDEX IF NOT EXISTS idx_orders_project_version ON public.orders(project_id, version_id);

ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users read own orders or admin all" ON public.orders;
CREATE POLICY "Users read own orders or admin all" ON public.orders
    FOR SELECT USING (auth.uid() = user_id OR public.is_admin());

DROP POLICY IF EXISTS "Users create own pending orders" ON public.orders;
CREATE POLICY "Users create own pending orders" ON public.orders
    FOR INSERT WITH CHECK (
        auth.uid() = user_id
        AND status = 'PENDING'
    );

-- Users can ONLY transition their own order between PENDING and VERIFYING (e.g. submitting UTR).
-- They can NEVER set status to SUCCESS, REFUNDED, etc.
DROP POLICY IF EXISTS "Users update own pending order to verifying" ON public.orders;
CREATE POLICY "Users update own pending order to verifying" ON public.orders
    FOR UPDATE
    USING (auth.uid() = user_id AND status IN ('PENDING', 'VERIFYING'))
    WITH CHECK (auth.uid() = user_id AND status IN ('PENDING', 'VERIFYING'));

DROP POLICY IF EXISTS "Admin manage all orders" ON public.orders;
CREATE POLICY "Admin manage all orders" ON public.orders
    FOR ALL USING (public.is_admin());

-- ------------------------------------------------------------------------------
-- 6. PAYMENTS TABLE
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.payments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    amount NUMERIC(10, 2) NOT NULL,
    currency TEXT NOT NULL DEFAULT 'INR',
    method TEXT NOT NULL CHECK (method IN ('razorpay', 'cashfree', 'upi', 'bank_transfer')),
    transaction_id TEXT,
    utr_number TEXT,
    gateway_signature TEXT,
    status TEXT NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'VERIFYING', 'SUCCESS', 'FAILED', 'REJECTED', 'REFUNDED')),
    raw_response JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_payments_order_id ON public.payments(order_id);
CREATE INDEX IF NOT EXISTS idx_payments_user_id ON public.payments(user_id);
CREATE INDEX IF NOT EXISTS idx_payments_status ON public.payments(status);

ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users read own payments or admin all" ON public.payments;
CREATE POLICY "Users read own payments or admin all" ON public.payments
    FOR SELECT USING (auth.uid() = user_id OR public.is_admin());

DROP POLICY IF EXISTS "Users insert own pending payments" ON public.payments;
CREATE POLICY "Users insert own pending payments" ON public.payments
    FOR INSERT WITH CHECK (
        auth.uid() = user_id
        AND status IN ('PENDING', 'VERIFYING')
    );

DROP POLICY IF EXISTS "Admin manage all payments" ON public.payments;
CREATE POLICY "Admin manage all payments" ON public.payments
    FOR ALL USING (public.is_admin());

-- ------------------------------------------------------------------------------
-- 7. USER PURCHASES TABLE (Entitlements)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.user_purchases (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
    version_id UUID NOT NULL REFERENCES public.project_versions(id) ON DELETE CASCADE,
    order_id UUID REFERENCES public.orders(id) ON DELETE SET NULL,
    amount_paid NUMERIC(10, 2) NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'revoked', 'refunded')),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE (user_id, version_id)
);

CREATE INDEX IF NOT EXISTS idx_user_purchases_user_id ON public.user_purchases(user_id);
CREATE INDEX IF NOT EXISTS idx_user_purchases_version_id ON public.user_purchases(version_id);

ALTER TABLE public.user_purchases ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users read own purchases or admin all" ON public.user_purchases;
CREATE POLICY "Users read own purchases or admin all" ON public.user_purchases
    FOR SELECT USING (auth.uid() = user_id OR public.is_admin());

-- ONLY admins (or service role) can insert/update/delete user_purchases
DROP POLICY IF EXISTS "Admin manage user_purchases" ON public.user_purchases;
CREATE POLICY "Admin manage user_purchases" ON public.user_purchases
    FOR ALL USING (public.is_admin());

-- ------------------------------------------------------------------------------
-- 8. DOWNLOAD HISTORY TABLE
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.download_history (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
    version_id UUID NOT NULL REFERENCES public.project_versions(id) ON DELETE CASCADE,
    ip_address TEXT,
    user_agent TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_download_history_project_id ON public.download_history(project_id);
CREATE INDEX IF NOT EXISTS idx_download_history_user_id ON public.download_history(user_id);

ALTER TABLE public.download_history ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public or user insert download_history" ON public.download_history;
CREATE POLICY "Public or user insert download_history" ON public.download_history
    FOR INSERT WITH CHECK (user_id IS NULL OR auth.uid() = user_id);

DROP POLICY IF EXISTS "Users read own download_history or admin all" ON public.download_history;
CREATE POLICY "Users read own download_history or admin all" ON public.download_history
    FOR SELECT USING (auth.uid() = user_id OR public.is_admin());

DROP POLICY IF EXISTS "Admin manage download_history" ON public.download_history;
CREATE POLICY "Admin manage download_history" ON public.download_history
    FOR ALL USING (public.is_admin());

-- ------------------------------------------------------------------------------
-- 9. STORAGE BUCKET FOR PRIVATE PROJECT EXECUTABLES (APK / EXE / ZIP)
-- ------------------------------------------------------------------------------
INSERT INTO storage.buckets (id, name, public)
VALUES ('project-files', 'project-files', FALSE)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "Admins manage project-files storage" ON storage.objects;
CREATE POLICY "Admins manage project-files storage" ON storage.objects
    FOR ALL USING (
        bucket_id = 'project-files' AND public.is_admin()
    )
    WITH CHECK (
        bucket_id = 'project-files' AND public.is_admin()
    );

-- ------------------------------------------------------------------------------
-- 10. SECURE RPC FUNCTIONS (No secret leakage)
-- ------------------------------------------------------------------------------

-- Returns ONLY non-secret public payment configuration for checkout
CREATE OR REPLACE FUNCTION public.get_public_payment_methods()
RETURNS JSONB
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
STABLE
AS $$
    SELECT jsonb_build_object(
        'currency', COALESCE(currency, 'INR'),
        'gateway_enabled', COALESCE(gateway_enabled, FALSE),
        'gateway_provider', COALESCE(gateway_provider, 'razorpay'),
        'razorpay_key_id', CASE WHEN gateway_enabled THEN razorpay_key_id ELSE NULL END,
        'upi_enabled', COALESCE(upi_enabled, FALSE),
        'upi_id', CASE WHEN upi_enabled THEN upi_id ELSE NULL END,
        'upi_payee_name', CASE WHEN upi_enabled THEN upi_payee_name ELSE NULL END,
        'upi_qr_url', CASE WHEN upi_enabled THEN upi_qr_url ELSE NULL END,
        'bank_enabled', COALESCE(bank_enabled, FALSE),
        'bank_account_holder', CASE WHEN bank_enabled THEN bank_account_holder ELSE NULL END,
        'bank_name', CASE WHEN bank_enabled THEN bank_name ELSE NULL END,
        'bank_account_number', CASE WHEN bank_enabled THEN bank_account_number ELSE NULL END,
        'bank_ifsc', CASE WHEN bank_enabled THEN bank_ifsc ELSE NULL END,
        'bank_branch', CASE WHEN bank_enabled THEN bank_branch ELSE NULL END
    )
    FROM public.payment_settings
    WHERE id = 'default'
    LIMIT 1;
$$;

-- Verifies purchase entitlement (or free status) on the database and returns download target
CREATE OR REPLACE FUNCTION public.get_authorized_download_target(p_version_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_ver RECORD;
    v_proj RECORD;
    v_file RECORD;
    v_purchased BOOLEAN := FALSE;
    v_is_admin BOOLEAN := FALSE;
    v_target_url TEXT;
    v_target_path TEXT;
BEGIN
    SELECT * INTO v_ver FROM public.project_versions WHERE id = p_version_id;
    IF NOT FOUND THEN
        RETURN jsonb_build_object('authorized', FALSE, 'error', 'Version not found', 'status', 404);
    END IF;

    SELECT * INTO v_proj FROM public.projects WHERE id = v_ver.project_id;
    IF NOT FOUND THEN
        RETURN jsonb_build_object('authorized', FALSE, 'error', 'Project not found', 'status', 404);
    END IF;

    IF COALESCE(v_proj.downloads_enabled, TRUE) = FALSE OR COALESCE(v_ver.downloads_enabled, TRUE) = FALSE THEN
        RETURN jsonb_build_object('authorized', FALSE, 'error', 'Downloads are currently disabled for this release', 'status', 403);
    END IF;

    -- Check if version is free or paid (never auto-unlock paid versions without verified purchase)
    IF COALESCE(v_ver.pricing_type, 'free') = 'free' OR COALESCE(v_ver.price, 0) <= 0 THEN
        v_purchased := TRUE;
    ELSIF auth.uid() IS NOT NULL THEN
        SELECT EXISTS (
            SELECT 1 FROM public.user_purchases
            WHERE user_id = auth.uid()
              AND version_id = p_version_id
              AND status = 'active'
        ) OR EXISTS (
            SELECT 1 FROM public.orders
            WHERE user_id = auth.uid()
              AND version_id = p_version_id
              AND status = 'SUCCESS'
        ) INTO v_purchased;
    END IF;

    IF NOT v_purchased THEN
        IF auth.uid() IS NULL THEN
            RETURN jsonb_build_object('authorized', FALSE, 'error', 'Authentication and purchase required', 'status', 401);
        ELSE
            RETURN jsonb_build_object('authorized', FALSE, 'error', 'Purchase required to download this paid version', 'status', 403);
        END IF;
    END IF;

    -- Fetch secure file record if present
    SELECT * INTO v_file FROM public.project_version_files WHERE version_id = p_version_id;
    v_target_url := COALESCE(v_file.download_url, v_ver.download_url);
    v_target_path := COALESCE(v_file.file_path, v_ver.file_path);

    -- Increment project download counter
    UPDATE public.projects SET total_downloads = COALESCE(total_downloads, 0) + 1 WHERE id = v_proj.id;

    -- Log download history
    INSERT INTO public.download_history (user_id, project_id, version_id)
    VALUES (auth.uid(), v_proj.id, p_version_id);

    RETURN jsonb_build_object(
        'authorized', TRUE,
        'project_id', v_proj.id,
        'version_id', v_ver.id,
        'version_name', v_ver.version_name,
        'download_url', v_target_url,
        'file_path', v_target_path
    );
END;
$$;

