import { NextResponse } from 'next/server';
import { createServerClient } from '@/lib/supabase/server';
import { readBrandLogoSettings } from '@/lib/site-branding';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const supabase = createServerClient();
    const { settings } = await readBrandLogoSettings(supabase);

    return NextResponse.json(settings, {
      headers: {
        'Cache-Control': 'no-store, max-age=0',
      },
    });
  } catch {
    return NextResponse.json(
      { logoUrl: null, updatedAt: null },
      {
        headers: {
          'Cache-Control': 'no-store, max-age=0',
        },
      }
    );
  }
}
