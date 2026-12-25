import type { SupabaseClient } from '@supabase/supabase-js';

export const BRAND_LOGO_BUCKET = 'site-assets';
export const BRAND_LOGO_FOLDER = 'brand';
export const BRAND_LOGO_MAX_BYTES = 2 * 1024 * 1024; // 2 MB
export const BRAND_LOGO_ALLOWED_TYPES = ['image/png', 'image/webp', 'image/jpeg'] as const;
export const BRAND_LOGO_EVENT = 'brand-logo-updated';

export interface BrandLogoSettings {
  logoUrl: string | null;
  updatedAt: string | null;
}

export const DEFAULT_BRAND_LOGO_SETTINGS: BrandLogoSettings = {
  logoUrl: null,
  updatedAt: null,
};

/**
 * Safely extracts the Storage object path (`brand/...`) from a public Supabase URL
 * belonging to the `site-assets` bucket. Returns null for external or invalid URLs.
 */
export function extractBrandStoragePath(url: string | null | undefined): string | null {
  if (!url || typeof url !== 'string') return null;

  try {
    const parsed = new URL(url);
    const marker = `/storage/v1/object/public/${BRAND_LOGO_BUCKET}/`;
    const idx = parsed.pathname.indexOf(marker);
    if (idx === -1) return null;

    const objectPath = decodeURIComponent(parsed.pathname.slice(idx + marker.length));
    if (!objectPath.startsWith(`${BRAND_LOGO_FOLDER}/`) || objectPath.includes('..')) {
      return null;
    }

    return objectPath;
  } catch {
    return null;
  }
}

/**
 * Reads `brand_logo_url` and `brand_logo_updated_at` from `public.site_settings`.
 * Falls back cleanly to `{ logoUrl: null, updatedAt: null }` if the migration
 * hasn't been executed yet or the database is temporarily unreachable.
 */
export async function readBrandLogoSettings(
  supabase: SupabaseClient
): Promise<{ settings: BrandLogoSettings; migrationReady: boolean }> {
  try {
    const { data, error } = await supabase
      .from('site_settings')
      .select('brand_logo_url, brand_logo_updated_at')
      .eq('key', 'default')
      .maybeSingle();

    if (error) {
      const missingSchema =
        error.code === '42703' || // undefined_column
        error.code === 'PGRST205' || // table missing from schema cache
        error.code === 'PGRST204' || // column missing from schema cache
        error.message?.includes('brand_logo_url') ||
        error.message?.includes('schema cache');

      return {
        settings: DEFAULT_BRAND_LOGO_SETTINGS,
        migrationReady: !missingSchema,
      };
    }

    const rawUrl =
      typeof data?.brand_logo_url === 'string' ? data.brand_logo_url.trim() : '';

    return {
      settings: {
        logoUrl: rawUrl.length > 0 ? rawUrl : null,
        updatedAt: data?.brand_logo_updated_at || null,
      },
      migrationReady: true,
    };
  } catch {
    return {
      settings: DEFAULT_BRAND_LOGO_SETTINGS,
      migrationReady: false,
    };
  }
}
