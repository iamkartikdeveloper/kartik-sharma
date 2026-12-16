import { NextRequest, NextResponse } from 'next/server';
import { requireAdminUser } from '@/lib/supabase/server-auth';
import {
  DEFAULT_AUTH_DISABLED_MESSAGE,
  readSiteAuthSettings,
} from '@/lib/site-auth-settings';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const { supabase, user, isAdmin } = await requireAdminUser();
    if (!user || !isAdmin) {
      return NextResponse.json(
        { error: 'Unauthorized: Admin access required.' },
        { status: 403 }
      );
    }

    const { settings, siteSettingsTableExists } = await readSiteAuthSettings(supabase);
    return NextResponse.json({
      settings,
      siteSettingsTableExists,
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: err.message || 'Failed to load site auth settings.' },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const { supabase, user, isAdmin } = await requireAdminUser();
    if (!user || !isAdmin) {
      return NextResponse.json(
        { error: 'Unauthorized: Admin access required.' },
        { status: 403 }
      );
    }

    const body = await req.json();
    const userAuthEnabled = Boolean(body.user_auth_enabled);
    const rawMessage =
      typeof body.auth_disabled_message === 'string' ? body.auth_disabled_message.trim() : '';
    const authDisabledMessage = rawMessage || DEFAULT_AUTH_DISABLED_MESSAGE;
    const nowIso = new Date().toISOString();

    let savedPrimary = false;
    let savedFallback = false;

    // 1. Try primary `site_settings` table (uses admin session + RLS)
    const { error: siteErr } = await supabase.from('site_settings').upsert(
      {
        key: 'default',
        user_auth_enabled: userAuthEnabled,
        auth_disabled_message: authDisabledMessage,
        updated_at: nowIso,
      },
      { onConflict: 'key' }
    );

    if (!siteErr) {
      savedPrimary = true;
    } else if (siteErr.code !== 'PGRST205' && !siteErr.message?.includes('schema cache')) {
      throw siteErr;
    }

    // 2. Sync to existing `website_settings` table so persistence always succeeds out-of-the-box
    const { error: webErr } = await supabase.from('website_settings').upsert(
      {
        setting_key: 'auth_config',
        setting_value: {
          user_auth_enabled: userAuthEnabled,
          auth_disabled_message: authDisabledMessage,
        },
        updated_at: nowIso,
      },
      { onConflict: 'setting_key' }
    );

    if (!webErr) {
      savedFallback = true;
    } else if (!savedPrimary) {
      throw webErr;
    }

    return NextResponse.json({
      success: true,
      settings: {
        user_auth_enabled: userAuthEnabled,
        auth_disabled_message: authDisabledMessage,
        updated_at: nowIso,
      },
      savedPrimary,
      savedFallback,
    });
  } catch (err: any) {
    console.error('Site auth settings update error:', err);
    return NextResponse.json(
      { error: err.message || 'Failed to save site auth settings.' },
      { status: 500 }
    );
  }
}
