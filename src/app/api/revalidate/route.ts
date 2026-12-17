import { NextRequest, NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { requireAdminUser } from '@/lib/supabase/server-auth';

export async function POST(request: NextRequest) {
  try {
    const { isAdmin } = await requireAdminUser();
    if (!isAdmin) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json().catch(() => ({}));
    const paths = Array.isArray(body?.paths)
      ? body.paths.filter((p: unknown): p is string => typeof p === 'string' && p.startsWith('/'))
      : ['/', '/projects', '/tutorials', '/about'];

    for (const path of paths) {
      revalidatePath(path);
    }

    return NextResponse.json({ revalidated: true, paths });
  } catch {
    return NextResponse.json({ revalidated: false }, { status: 500 });
  }
}
