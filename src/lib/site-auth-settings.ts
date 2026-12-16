import type { SupabaseClient } from '@supabase/supabase-js';

export const DEFAULT_AUTH_DISABLED_MESSAGE =
  'User login & registration are temporarily disabled by the administrator. Please try again later.';

export interface SiteAuthSettings {
  user_auth_enabled: boolean;
  auth_disabled_message: string;
  updated_at?: string | null;
}

export const DEFAULT_SITE_AUTH_SETTINGS: SiteAuthSettings = {
  user_auth_enabled: true,
  auth_disabled_message: DEFAULT_AUTH_DISABLED_MESSAGE,
  updated_at: null,
};

/**
 * Reads the public user authentication toggle from `site_settings` (preferred),
 * falling back to `website_settings` (`setting_key = 'auth_config'`) if the
 * dedicated `site_settings` table has not been created yet.
 */
export async function readSiteAuthSettings(
  supabase: SupabaseClient<any, any, any>
): Promise<{ settings: SiteAuthSettings; siteSettingsTableExists: boolean }> {
  let siteRow: SiteAuthSettings | null = null;
  let tableExists = true;

  try {
    const { data, error } = await supabase
      .from('site_settings')
      .select('user_auth_enabled, auth_disabled_message, updated_at')
      .eq('key', 'default')
      .maybeSingle();

    if (error) {
      if (error.code === 'PGRST205' || error.message?.includes('schema cache')) {
        tableExists = false;
      }
    } else if (data) {
      siteRow = {
        user_auth_enabled: data.user_auth_enabled !== false,
        auth_disabled_message:
          (typeof data.auth_disabled_message === 'string' && data.auth_disabled_message.trim()) ||
          DEFAULT_AUTH_DISABLED_MESSAGE,
        updated_at: data.updated_at || null,
      };
    }
  } catch {
    tableExists = false;
  }

  let fallbackRow: SiteAuthSettings | null = null;
  try {
    const { data } = await supabase
      .from('website_settings')
      .select('setting_value, updated_at')
      .eq('setting_key', 'auth_config')
      .maybeSingle();

    if (data?.setting_value) {
      const val = data.setting_value as Record<string, unknown>;
      fallbackRow = {
        user_auth_enabled: val.user_auth_enabled !== false,
        auth_disabled_message:
          (typeof val.auth_disabled_message === 'string' && val.auth_disabled_message.trim()) ||
          DEFAULT_AUTH_DISABLED_MESSAGE,
        updated_at: data.updated_at || null,
      };
    }
  } catch {
    // Ignore if unreachable
  }

  if (siteRow && fallbackRow) {
    const siteTs = siteRow.updated_at ? Date.parse(siteRow.updated_at) : 0;
    const fallbackTs = fallbackRow.updated_at ? Date.parse(fallbackRow.updated_at) : 0;
    return {
      settings: fallbackTs > siteTs ? fallbackRow : siteRow,
      siteSettingsTableExists: tableExists,
    };
  }

  return {
    settings: siteRow || fallbackRow || DEFAULT_SITE_AUTH_SETTINGS,
    siteSettingsTableExists: tableExists,
  };
}
