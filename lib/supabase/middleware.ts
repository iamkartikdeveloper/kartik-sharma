import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
import { isUserAdminOrOwner } from '@/lib/auth-helpers';

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({
    request,
  });

  const pathname = request.nextUrl.pathname;
  const isAdminRoute = pathname.startsWith('/admin');
  const isProfileRoute = pathname.startsWith('/profile');
  const isAuthPage = pathname === '/login' || pathname === '/signup';
  const isProtectedOrAuthRoute = isAdminRoute || isProfileRoute || isAuthPage;
  const isAuthAwareDynamicRoute =
    pathname.startsWith('/projects/') ||
    pathname.startsWith('/api/payments') ||
    pathname.startsWith('/api/admin');

  const hasSupabaseAuthCookie = request.cookies
    .getAll()
    .some((cookie) => cookie.name.startsWith('sb-') && cookie.name.includes('auth-token'));

  // Fast-path public routes and unauthenticated visitors to avoid a Supabase Auth network roundtrip on every navigation/prefetch
  if (!isProtectedOrAuthRoute && (!isAuthAwareDynamicRoute || !hasSupabaseAuthCookie)) {
    return supabaseResponse;
  }

  // Unauthenticated visitors with no session cookie hitting /admin/* or /profile/* can redirect immediately
  if (!hasSupabaseAuthCookie) {
    if (isAdminRoute && pathname !== '/admin/login') {
      const url = request.nextUrl.clone();
      url.pathname = '/';
      return NextResponse.redirect(url);
    }
    if (isProfileRoute) {
      const url = request.nextUrl.clone();
      url.pathname = '/login';
      url.searchParams.set('redirect', pathname);
      return NextResponse.redirect(url);
    }
    return supabaseResponse;
  }

  const supabaseUrl =
    process.env.NEXT_PUBLIC_SUPABASE_URL ||
    process.env.NEXTPUBLICSUPABASE_URL ||
    'https://igrritzxmfjymshjdphy.supabase.co';

  const supabaseAnonKey =
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXTPUBLICSUPABASEPUBLISHABLEKEY ||
    'sb_publishable_sJj6tpWldPBL8GDtJUtYLA_NQ9G9jXf';

  const supabase = createServerClient(supabaseUrl, supabaseAnonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        supabaseResponse = NextResponse.next({
          request,
        });
        cookiesToSet.forEach(({ name, value, options }) =>
          supabaseResponse.cookies.set(name, value, options)
        );
      },
    },
  });

  // Helper to create a redirect that preserves any refreshed session cookies
  const createRedirectResponse = (url: URL) => {
    const redirectResponse = NextResponse.redirect(url);
    supabaseResponse.cookies.getAll().forEach((cookie) => {
      redirectResponse.cookies.set(cookie.name, cookie.value, cookie);
    });
    return redirectResponse;
  };

  // Cryptographically verify auth state via Supabase Auth
  let user = null;
  try {
    const {
      data: { user: authUser },
    } = await supabase.auth.getUser();
    user = authUser;
  } catch {
    // If Supabase is unreachable or session invalid
    user = null;
  }

  // 1. ADMIN ROUTES PROTECTION (/admin/*)
  if (pathname.startsWith('/admin')) {
    const checkAdminAccess = async (authUser: typeof user) => {
      if (!authUser) return false;
      if (isUserAdminOrOwner(authUser.email)) return true;

      try {
        const { data: profile } = await supabase
          .from('profiles')
          .select('role')
          .eq('id', authUser.id)
          .maybeSingle();

        if (profile?.role === 'admin' || profile?.role === 'owner') {
          return true;
        }
      } catch {}

      try {
        const { data: adminRecord } = await supabase
          .from('admin_users')
          .select('role')
          .eq('user_id', authUser.id)
          .maybeSingle();

        if (adminRecord) {
          return true;
        }
      } catch {}

      return false;
    };

    // Admin login page handler (/admin/login): always accessible for the owner even if public user login is disabled
    if (pathname === '/admin/login') {
      if (user) {
        const authorized = await checkAdminAccess(user);
        const url = request.nextUrl.clone();
        url.pathname = authorized ? '/admin' : '/';
        return createRedirectResponse(url);
      }

      // Unauthenticated -> allow direct access to admin portal login page
      return supabaseResponse;
    }

    // Protected admin dashboard & subpages (/admin, /admin/tutorials, /admin/projects, etc.)
    // Unauthenticated visitors or non-admin users attempting to visit /admin directly are immediately redirected to Home (/)
    if (!user) {
      const url = request.nextUrl.clone();
      url.pathname = '/';
      return createRedirectResponse(url);
    }

    const authorized = await checkAdminAccess(user);
    if (!authorized) {
      const url = request.nextUrl.clone();
      url.pathname = '/';
      return createRedirectResponse(url);
    }

    return supabaseResponse;
  }

  // 2. USER PROFILE ROUTE PROTECTION (/profile)
  if (pathname.startsWith('/profile')) {
    if (!user) {
      const url = request.nextUrl.clone();
      url.pathname = '/login';
      url.searchParams.set('redirect', pathname);
      return createRedirectResponse(url);
    }
    return supabaseResponse;
  }

  // 3. PUBLIC AUTH PAGES (/login, /signup)
  if (pathname === '/login' || pathname === '/signup') {
    if (user) {
      const url = request.nextUrl.clone();
      url.pathname = '/profile';
      return createRedirectResponse(url);
    }
    return supabaseResponse;
  }

  return supabaseResponse;
}
