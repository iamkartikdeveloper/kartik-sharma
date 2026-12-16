import { NextResponse } from 'next/server';
import { createServerClient } from '@/lib/supabase/server';
import { readSiteAuthSettings } from '@/lib/site-auth-settings';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const supabase = createServerClient();
    const { settings } = await readSiteAuthSettings(supabase);

    return NextResponse.json(
      {
        user_auth_enabled: settings.user_auth_enabled,
        auth_disabled_message: settings.auth_disabled_message,
        updated_at: settings.updated_at || null,
      },
      {
        headers: {
          'Cache-Control': 'no-store, no-cache, must-revalidate',
        },
      }
    );
  } catch {
    return NextResponse.json(
      {
        user_auth_enabled: true,
        auth_disabled_message:
          'User login & registration are temporarily disabled by the administrator. Please try again later.',
      },
      {
        headers: {
          'Cache-Control': 'no-store, no-cache, must-revalidate',
        },
      }
    );
  }
}
