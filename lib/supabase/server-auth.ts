import { createServerClient as createSSRServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';
import { isUserAdminOrOwner } from '@/lib/auth-helpers';

function normalizeEnvValue(value: string | undefined): string {
  if (!value) return '';
  const trimmed = value.trim();
  if (
    trimmed.length >= 2 &&
    ((trimmed.startsWith('"') && trimmed.endsWith('"')) ||
      (trimmed.startsWith("'") && trimmed.endsWith("'")))
  ) {
    return trimmed.slice(1, -1).trim();
  }
  return trimmed;
}

const supabaseUrl = normalizeEnvValue(
  process.env.NEXT_PUBLIC_SUPABASE_URL ||
    process.env.NEXTPUBLICSUPABASE_URL ||
    'https://igrritzxmfjymshjdphy.supabase.co'
);

const supabaseAnonKey = normalizeEnvValue(
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXTPUBLICSUPABASEPUBLISHABLEKEY ||
    'sb_publishable_sJj6tpWldPBL8GDtJUtYLA_NQ9G9jXf'
);

/**
 * Creates a Supabase client bound to the incoming request's auth cookies.
 * Always passes the authenticated user's JWT to Supabase Postgres & RLS.
 */
export async function createAuthServerClient() {
  const cookieStore = await cookies();

  return createSSRServerClient(supabaseUrl, supabaseAnonKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) =>
            cookieStore.set(name, value, options)
          );
        } catch {
          // Ignore cookie writes inside Server Components
        }
      },
    },
  });
}

/**
 * Returns the cryptographically verified user from Supabase Auth (or null).
 */
export async function getAuthenticatedUser() {
  const cookieStore = await cookies();
  const hasAuthCookie = cookieStore
    .getAll()
    .some((cookie) => cookie.name.startsWith('sb-') && cookie.name.includes('auth-token'));

  const supabase = createSSRServerClient(supabaseUrl, supabaseAnonKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) =>
            cookieStore.set(name, value, options)
          );
        } catch {
          // Ignore cookie writes inside Server Components
        }
      },
    },
  });

  if (!hasAuthCookie) {
    return { supabase, user: null };
  }

  try {
    const {
      data: { user },
      error,
    } = await supabase.auth.getUser();
    if (error || !user) return { supabase, user: null };
    return { supabase, user };
  } catch {
    return { supabase, user: null };
  }
}

/**
 * Verifies whether the current authenticated user is an Admin or Owner.
 */
export async function requireAdminUser() {
  const { supabase, user } = await getAuthenticatedUser();
  if (!user) {
    return { supabase, user: null, isAdmin: false };
  }

  if (isUserAdminOrOwner(user.email)) {
    return { supabase, user, isAdmin: true };
  }

  try {
    const { data: profile } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', user.id)
      .maybeSingle();

    if (profile?.role === 'admin' || profile?.role === 'owner') {
      return { supabase, user, isAdmin: true };
    }
  } catch {}

  try {
    const { data: adminRecord } = await supabase
      .from('admin_users')
      .select('role')
      .eq('user_id', user.id)
      .maybeSingle();

    if (adminRecord) {
      return { supabase, user, isAdmin: true };
    }
  } catch {}

  return { supabase, user, isAdmin: false };
}

