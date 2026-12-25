/**
 * Shared Auth & Role-Based Access Control (RBAC) Helpers
 */

export const DEFAULT_ADMIN_EMAILS = [
  'kartiksharma20081186@gmail.com',
];

/**
 * Returns a normalized list of admin/owner email addresses from environment or defaults.
 */
export function getAdminEmails(): string[] {
  const envEmails =
    process.env.ADMIN_EMAILS ||
    process.env.NEXT_PUBLIC_ADMIN_EMAILS ||
    '';

  const list = envEmails
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);

  // Combine with default admin emails, removing duplicates
  const all = Array.from(new Set([...DEFAULT_ADMIN_EMAILS.map((e) => e.toLowerCase()), ...list]));
  return all;
}

/**
 * Checks whether an email or assigned role qualifies as an Admin or Owner.
 */
export function isUserAdminOrOwner(
  email?: string | null,
  role?: string | null
): boolean {
  if (role === 'admin' || role === 'owner') {
    return true;
  }

  if (email) {
    const adminEmails = getAdminEmails();
    if (adminEmails.includes(email.trim().toLowerCase())) {
      return true;
    }
  }

  return false;
}

/**
 * Derives the effective display role ('owner', 'admin', or 'user') for a given user.
 */
export function getEffectiveRole(
  email?: string | null,
  databaseRole?: string | null
): 'owner' | 'admin' | 'user' {
  if (databaseRole === 'owner') return 'owner';
  if (databaseRole === 'admin') return 'admin';

  if (email) {
    const adminEmails = getAdminEmails();
    if (adminEmails.includes(email.trim().toLowerCase())) {
      return 'owner';
    }
  }

  return 'user';
}

export interface UserMetadataLike {
  full_name?: string | null;
  name?: string | null;
  display_name?: string | null;
  avatar_url?: string | null;
  picture?: string | null;
  [key: string]: unknown;
}

export interface AuthUserLike {
  email?: string | null;
  user_metadata?: UserMetadataLike | null;
}

export interface ProfileDisplayLike {
  display_name?: string | null;
  avatar_url?: string | null;
  email?: string | null;
}

/**
 * Resolves a user's display name and avatar URL from their profile row and
 * Supabase Auth metadata (including Google OAuth `full_name`/`name` and
 * `avatar_url`/`picture`).
 */
export function getUserDisplayInfo(
  user?: AuthUserLike | null,
  profile?: ProfileDisplayLike | null
): { displayName: string; avatarUrl: string | null; email: string } {
  const meta = user?.user_metadata || {};
  const email = user?.email || profile?.email || '';
  const emailPrefix = email ? email.split('@')[0] : '';

  const metaName =
    (typeof meta.full_name === 'string' && meta.full_name.trim()) ||
    (typeof meta.name === 'string' && meta.name.trim()) ||
    (typeof meta.display_name === 'string' && meta.display_name.trim()) ||
    '';

  const profileName =
    (typeof profile?.display_name === 'string' && profile.display_name.trim()) || '';

  const displayName = profileName || metaName || emailPrefix || 'Developer';

  const metaAvatar =
    (typeof meta.avatar_url === 'string' && meta.avatar_url.trim()) ||
    (typeof meta.picture === 'string' && meta.picture.trim()) ||
    null;

  const profileAvatar =
    (typeof profile?.avatar_url === 'string' && profile.avatar_url.trim()) || null;

  const avatarUrl = profileAvatar || metaAvatar;

  return { displayName, avatarUrl, email };
}
