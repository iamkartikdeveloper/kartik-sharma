import { NextResponse } from 'next/server';
import { getAuthenticatedUser } from '@/lib/supabase/server-auth';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const { supabase, user } = await getAuthenticatedUser();
    if (!user) {
      return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
    }

    const { data: orders, error: ordErr } = await supabase
      .from('orders')
      .select(`
        *,
        project:projects(id, title, slug, icon_url, thumbnail_url, platform, category),
        version:project_versions(id, version_name, version_number, version_type, file_size, architecture)
      `)
      .eq('user_id', user.id)
      .order('created_at', { ascending: false });

    const { data: purchases, error: purErr } = await supabase
      .from('user_purchases')
      .select(`
        *,
        project:projects(id, title, slug, icon_url, thumbnail_url, platform, category),
        version:project_versions(id, version_name, version_number, version_type, file_size, architecture)
      `)
      .eq('user_id', user.id)
      .order('created_at', { ascending: false });

    if (ordErr && ordErr.code === 'PGRST205') {
      return NextResponse.json({ orders: [], purchases: [], setupNeeded: true });
    }

    return NextResponse.json({
      orders: orders || [],
      purchases: purchases || [],
      setupNeeded: false,
    });
  } catch (error: any) {
    console.error('My purchases error:', error);
    return NextResponse.json({ orders: [], purchases: [] });
  }
}

