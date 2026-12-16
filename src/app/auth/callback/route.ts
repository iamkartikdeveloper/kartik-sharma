import { createServerClient as createSSRServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
import { createServerClient } from '@/lib/supabase/server';
import { readSiteAuthSettings } from '@/lib/site-auth-settings';
import { getUserDisplayInfo, isUserAdminOrOwner } from '@/lib/auth-helpers';

const supabaseUrl =
  process.env.NEXT_PUBLIC_SUPABASE_URL ||
  process.env.NEXTPUBLICSUPABASE_URL ||
  'https://igrritzxmfjymshjdphy.supabase.co';

const supabaseAnonKey =
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
  process.env.NEXTPUBLICSUPABASEPUBLISHABLEKEY ||
  'sb_publishable_sJj6tpWldPBL8GDtJUtYLA_NQ9G9jXf';

function formatOAuthErrorMessage(
  errorCode?: string | null,
  errorDescription?: string | null
): string {
  const code = (errorCode || '').toLowerCase();
  const desc = (errorDescription || '').toLowerCase();

  if (code === 'access_denied' || desc.includes('access_denied') || desc.includes('cancelled')) {
    return 'Google sign-in was cancelled. Please try again or sign in with your email and password.';
  }

  if (code === 'server_error' || code === 'temporarily_unavailable') {
    return 'Google authentication is temporarily unavailable. Please try again in a moment.';
  }

  if (desc.includes('expired') || desc.includes('invalid flow state') || desc.includes('code verifier')) {
    return 'Your sign-in session expired. Please click "Continue with Google" again.';
  }

  return 'Unable to complete Google sign-in. Please try again.';
}

function getRedirectOrigin(request: NextRequest, requestUrl: URL): string {
  const forwardedHost = request.headers.get('x-forwarded-host');
  const forwardedProto = request.headers.get('x-forwarded-proto') || 'https';

  if (process.env.NODE_ENV !== 'development' && forwardedHost) {
    return `${forwardedProto}://${forwardedHost}`;
  }

  return requestUrl.origin;
}

export async function GET(request: NextRequest) {
  const requestUrl = new URL(request.url);
  const origin = getRedirectOrigin(request, requestUrl);

  const oauthError = requestUrl.searchParams.get('error');
  const errorDescription = requestUrl.searchParams.get('error_description');
  const code = requestUrl.searchParams.get('code');

  if (oauthError) {
    const friendlyError = formatOAuthErrorMessage(oauthError, errorDescription);
    return NextResponse.redirect(
      `${origin}/login?error=${encodeURIComponent(friendlyError)}`
    );
  }

  const cookiesToSet: Array<{
    name: string;
    value: string;
    options?: Parameters<NextResponse['cookies']['set']>[2];
  }> = [];

  const supabase = createSSRServerClient(supabaseUrl, supabaseAnonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookies) {
        cookies.forEach(({ name, value, options }) => {
          request.cookies.set(name, value);
          cookiesToSet.push({ name, value, options });
        });
      },
    },
  });

  const redirectWithCookies = (targetUrl: string) => {
    const response = NextResponse.redirect(targetUrl);
    cookiesToSet.forEach(({ name, value, options }) => {
      response.cookies.set(name, value, options);
    });
    return response;
  };

  if (!code) {
    // If the user already has a valid session, send them home cleanly
    const {
      data: { user: existingUser },
    } = await supabase.auth.getUser();
    if (existingUser) {
      return redirectWithCookies(`${origin}/`);
    }

    return redirectWithCookies(
      `${origin}/login?error=${encodeURIComponent('Authentication session could not be verified. Please try signing in again.')}`
    );
  }

  const { data, error } = await supabase.auth.exchangeCodeForSession(code);

  if (error || !data?.user) {
    const friendlyError = formatOAuthErrorMessage(error?.message, error?.message);
    return redirectWithCookies(
      `${origin}/login?error=${encodeURIComponent(friendlyError)}`
    );
  }

  const authUser = data.user;

  // Enforce temporary auth disable toggle so OAuth cannot bypass the admin lock
  try {
    const publicSupabase = createServerClient();
    const { settings } = await readSiteAuthSettings(publicSupabase);
    if (settings.user_auth_enabled === false && !isUserAdminOrOwner(authUser.email)) {
      await supabase.auth.signOut();
      return redirectWithCookies(`${origin}/login`);
    }
  } catch {
    // Keep going if site settings check is temporarily unreachable
  }

  // Sync Google OAuth metadata into public.profiles strictly as a standard user
  // (never granting admin/owner role unless email matches authorized owner/admin list)
  try {
    const { displayName, avatarUrl } = getUserDisplayInfo(authUser);
    const isAuthorizedAdmin = isUserAdminOrOwner(authUser.email);

    const { data: existingProfile } = await supabase
      .from('profiles')
      .select('id, display_name, avatar_url, email, role, is_verified')
      .eq('id', authUser.id)
      .maybeSingle();

    if (!existingProfile) {
      const emailPrefix = (authUser.email?.split('@')[0] || 'user')
        .toLowerCase()
        .replace(/[^a-z0-9_]/g, '_');
      const uniqueSuffix = authUser.id.replace(/-/g, '').slice(0, 6);

      await supabase.from('profiles').insert({
        id: authUser.id,
        email: authUser.email,
        display_name: displayName,
        full_name: displayName,
        username: `${emailPrefix}_${uniqueSuffix}`,
        avatar_url: avatarUrl,
        role: isAuthorizedAdmin ? 'owner' : 'user',
        is_verified: Boolean(authUser.email_confirmed_at),
        updated_at: new Date().toISOString(),
      });
    } else {
      const updates: Record<string, unknown> = {};
      if (!existingProfile.display_name && displayName) {
        updates.display_name = displayName;
        updates.full_name = displayName;
      }
      if (!existingProfile.avatar_url && avatarUrl) {
        updates.avatar_url = avatarUrl;
      }
      if (!existingProfile.email && authUser.email) {
        updates.email = authUser.email;
      }
      if (!existingProfile.is_verified && authUser.email_confirmed_at) {
        updates.is_verified = true;
      }

      if (Object.keys(updates).length > 0) {
        updates.updated_at = new Date().toISOString();
        await supabase.from('profiles').update(updates).eq('id', authUser.id);
      }
    }
  } catch (syncErr) {
    console.warn('OAuth profile sync notice:', syncErr);
  }

  return redirectWithCookies(`${origin}/`);
}
