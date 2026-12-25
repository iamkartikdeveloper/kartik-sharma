import { NextRequest, NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import type { SupabaseClient } from '@supabase/supabase-js';
import { requireAdminUser } from '@/lib/supabase/server-auth';
import { createAdminClient } from '@/lib/supabase/server';
import {
  BRAND_LOGO_ALLOWED_TYPES,
  BRAND_LOGO_BUCKET,
  BRAND_LOGO_FOLDER,
  BRAND_LOGO_MAX_BYTES,
  extractBrandStoragePath,
  readBrandLogoSettings,
} from '@/lib/site-branding';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const MIME_TO_EXT: Record<string, string> = {
  'image/png': 'png',
  'image/webp': 'webp',
  'image/jpeg': 'jpg',
};

function matchesImageSignature(buffer: Buffer, mimeType: string): boolean {
  if (buffer.length < 12) return false;

  if (mimeType === 'image/png') {
    return (
      buffer[0] === 0x89 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x4e &&
      buffer[3] === 0x47 &&
      buffer[4] === 0x0d &&
      buffer[5] === 0x0a &&
      buffer[6] === 0x1a &&
      buffer[7] === 0x0a
    );
  }

  if (mimeType === 'image/jpeg') {
    return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  }

  if (mimeType === 'image/webp') {
    const riff = buffer.subarray(0, 4).toString('ascii');
    const webp = buffer.subarray(8, 12).toString('ascii');
    return riff === 'RIFF' && webp === 'WEBP';
  }

  return false;
}

function getMissingMigrationMessage(rawMessage?: string): string {
  return (
    rawMessage ||
    'Brand logo database columns or Storage bucket are not set up yet. Please run supabase/migrations/brand_logo.sql in your Supabase SQL Editor first.'
  );
}

function isRlsError(message?: string, statusCode?: string | number): boolean {
  const m = (message || '').toLowerCase();
  return (
    String(statusCode) === '403' ||
    m.includes('row-level security') ||
    m.includes('violates row-level') ||
    m.includes('permission denied') ||
    m.includes('not authorized')
  );
}

function isJwtOrJwsError(message?: string): boolean {
  const m = (message || '').toLowerCase();
  return (
    m.includes('invalid compact jws') ||
    m.includes('jwt') ||
    m.includes('jws') ||
    m.includes('invalid token')
  );
}

function isBucketMissingError(message?: string): boolean {
  const m = (message || '').toLowerCase();
  return m.includes('bucket not found') || (m.includes('bucket') && m.includes('not found'));
}

function classifyErrorResponse(
  errMessage: string | undefined,
  context: 'storage' | 'database',
  statusCode?: string | number
): { status: number; error: string } {
  const msg = errMessage || '';

  if (isJwtOrJwsError(msg)) {
    return {
      status: 500,
      error:
        'Supabase authentication token format was rejected (Invalid Compact JWS). Please sign out and sign back in, and verify your Supabase API keys in .env.local / Vercel (if using an sb_secret_ key with Storage, ensure your legacy JWT service_role key or updated SDK config is used).',
    };
  }

  if (isBucketMissingError(msg)) {
    return {
      status: 400,
      error: getMissingMigrationMessage(
        `Storage bucket '${BRAND_LOGO_BUCKET}' not found. Run supabase/migrations/brand_logo.sql in Supabase SQL Editor first.`
      ),
    };
  }

  if (isRlsError(msg, statusCode)) {
    return {
      status: 403,
      error: `Supabase ${context} RLS policy denied this action. Ensure your admin account has role 'admin' or 'owner' in public.profiles (so public.is_admin() returns true) and that supabase/migrations/brand_logo.sql has been executed.`,
    };
  }

  if (
    msg.toLowerCase().includes('missing supabase admin environment') ||
    msg.toLowerCase().includes('invalid supabase_service_role_key')
  ) {
    return {
      status: 500,
      error: msg,
    };
  }

  return {
    status: 500,
    error:
      msg ||
      (context === 'storage'
        ? 'Failed to upload logo image to Supabase Storage.'
        : 'Failed to save brand logo URL in Supabase database.'),
  };
}

/**
 * Runs a Storage upload using the authenticated admin user's SSR client first
 * (sending their real 3-segment session JWT so Storage RLS `public.is_admin()` applies).
 * Falls back to `createAdminClient()` only if RLS rejects the user client.
 */
async function uploadLogoWithFallback(
  userClient: SupabaseClient,
  objectPath: string,
  buffer: Buffer,
  contentType: string
): Promise<{ clientUsed: SupabaseClient; error: { message: string; statusCode?: string | number } | null }> {
  const userUpload = await userClient.storage
    .from(BRAND_LOGO_BUCKET)
    .upload(objectPath, buffer, {
      contentType,
      cacheControl: '31536000',
      upsert: false,
    });

  if (!userUpload.error) {
    return { clientUsed: userClient, error: null };
  }

  const userErrMsg = userUpload.error.message || '';
  const statusCode = (userUpload.error as { statusCode?: string | number }).statusCode;

  // Fall back to admin client only on RLS denial (e.g., email-allowlisted owner not yet promoted in profiles.role)
  if (!isRlsError(userErrMsg, statusCode)) {
    return {
      clientUsed: userClient,
      error: { message: userErrMsg, statusCode },
    };
  }

  try {
    const adminClient = createAdminClient();
    const adminUpload = await adminClient.storage
      .from(BRAND_LOGO_BUCKET)
      .upload(objectPath, buffer, {
        contentType,
        cacheControl: '31536000',
        upsert: false,
      });

    if (!adminUpload.error) {
      return { clientUsed: adminClient, error: null };
    }

    return {
      clientUsed: adminClient,
      error: {
        message: adminUpload.error.message || userErrMsg,
        statusCode: (adminUpload.error as { statusCode?: string | number }).statusCode,
      },
    };
  } catch (adminErr: unknown) {
    const adminMsg = adminErr instanceof Error ? adminErr.message : userErrMsg;
    return {
      clientUsed: userClient,
      error: { message: adminMsg, statusCode },
    };
  }
}

async function upsertBrandLogoSetting(
  preferredClient: SupabaseClient,
  userClient: SupabaseClient,
  logoUrl: string | null,
  nowIso: string
): Promise<{ error: { message: string; code?: string } | null }> {
  const payload = {
    key: 'default',
    brand_logo_url: logoUrl,
    brand_logo_updated_at: nowIso,
    updated_at: nowIso,
  };

  const primary = await preferredClient
    .from('site_settings')
    .upsert(payload, { onConflict: 'key' });

  if (!primary.error) {
    return { error: null };
  }

  // If user client hit RLS on DB table, retry once with admin client
  if (preferredClient === userClient && isRlsError(primary.error.message, primary.error.code)) {
    try {
      const adminClient = createAdminClient();
      const fallback = await adminClient
        .from('site_settings')
        .upsert(payload, { onConflict: 'key' });
      return { error: fallback.error };
    } catch (adminErr: unknown) {
      return {
        error: {
          message: adminErr instanceof Error ? adminErr.message : primary.error.message,
        },
      };
    }
  }

  return { error: primary.error };
}

export async function GET() {
  try {
    const { supabase, user, isAdmin } = await requireAdminUser();
    if (!user) {
      return NextResponse.json(
        { error: 'Your admin session has expired. Please sign in again.' },
        { status: 401 }
      );
    }
    if (!isAdmin) {
      return NextResponse.json(
        { error: 'Unauthorized: Admin access required.' },
        { status: 403 }
      );
    }

    const { settings, migrationReady } = await readBrandLogoSettings(supabase);
    return NextResponse.json({ ...settings, migrationReady });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to load brand logo settings.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const { supabase, user, isAdmin } = await requireAdminUser();
    if (!user) {
      return NextResponse.json(
        { error: 'Your admin session has expired. Please sign in again.' },
        { status: 401 }
      );
    }
    if (!isAdmin) {
      return NextResponse.json(
        { error: 'Unauthorized: Admin access required.' },
        { status: 403 }
      );
    }

    const {
      data: { session },
    } = await supabase.auth.getSession();
    if (!session?.access_token) {
      return NextResponse.json(
        { error: 'Missing active session token. Please sign out and sign back in.' },
        { status: 401 }
      );
    }

    const formData = await req.formData();
    const file = formData.get('file') as File | null;

    if (!file) {
      return NextResponse.json({ error: 'Please select an image file to upload.' }, { status: 400 });
    }

    if (
      !BRAND_LOGO_ALLOWED_TYPES.includes(
        file.type as (typeof BRAND_LOGO_ALLOWED_TYPES)[number]
      )
    ) {
      return NextResponse.json(
        { error: 'Invalid file type. Only PNG, WebP, and JPG/JPEG images are allowed.' },
        { status: 400 }
      );
    }

    if (file.size <= 0 || file.size > BRAND_LOGO_MAX_BYTES) {
      return NextResponse.json(
        { error: 'File size must be greater than 0 and no larger than 2 MB.' },
        { status: 400 }
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    if (!matchesImageSignature(buffer, file.type)) {
      return NextResponse.json(
        { error: 'The selected file does not appear to be a valid PNG, WebP, or JPEG image.' },
        { status: 400 }
      );
    }

    const { settings: previousSettings, migrationReady } = await readBrandLogoSettings(supabase);
    if (!migrationReady) {
      return NextResponse.json(
        { error: getMissingMigrationMessage() },
        { status: 400 }
      );
    }

    const ext = MIME_TO_EXT[file.type];
    const objectPath = `${BRAND_LOGO_FOLDER}/logo-${Date.now()}.${ext}`;

    const { clientUsed, error: uploadError } = await uploadLogoWithFallback(
      supabase,
      objectPath,
      buffer,
      file.type
    );

    if (uploadError) {
      const classified = classifyErrorResponse(
        uploadError.message,
        'storage',
        uploadError.statusCode
      );
      return NextResponse.json({ error: classified.error }, { status: classified.status });
    }

    const { data: publicUrlData } = clientUsed.storage
      .from(BRAND_LOGO_BUCKET)
      .getPublicUrl(objectPath);

    const newLogoUrl = publicUrlData?.publicUrl;
    if (!newLogoUrl) {
      await clientUsed.storage.from(BRAND_LOGO_BUCKET).remove([objectPath]).catch(() => {});
      return NextResponse.json(
        { error: 'Failed to generate public URL for uploaded logo.' },
        { status: 500 }
      );
    }

    const nowIso = new Date().toISOString();
    const { error: dbError } = await upsertBrandLogoSetting(
      clientUsed,
      supabase,
      newLogoUrl,
      nowIso
    );

    if (dbError) {
      await clientUsed.storage.from(BRAND_LOGO_BUCKET).remove([objectPath]).catch(() => {});
      const classified = classifyErrorResponse(dbError.message, 'database', dbError.code);
      return NextResponse.json({ error: classified.error }, { status: classified.status });
    }

    // Delete the previous stored logo file if present
    const previousPath = extractBrandStoragePath(previousSettings.logoUrl);
    if (previousPath && previousPath !== objectPath) {
      await clientUsed.storage
        .from(BRAND_LOGO_BUCKET)
        .remove([previousPath])
        .catch(() => {});
    }

    revalidatePath('/', 'layout');

    return NextResponse.json({
      success: true,
      logoUrl: newLogoUrl,
      updatedAt: nowIso,
    });
  } catch (err: unknown) {
    console.error('Brand logo upload error:', err instanceof Error ? err.message : 'unknown error');
    const classified = classifyErrorResponse(
      err instanceof Error ? err.message : undefined,
      'storage'
    );
    return NextResponse.json({ error: classified.error }, { status: classified.status });
  }
}

export async function DELETE() {
  try {
    const { supabase, user, isAdmin } = await requireAdminUser();
    if (!user) {
      return NextResponse.json(
        { error: 'Your admin session has expired. Please sign in again.' },
        { status: 401 }
      );
    }
    if (!isAdmin) {
      return NextResponse.json(
        { error: 'Unauthorized: Admin access required.' },
        { status: 403 }
      );
    }

    const { settings: previousSettings, migrationReady } = await readBrandLogoSettings(supabase);
    if (!migrationReady) {
      return NextResponse.json(
        { error: getMissingMigrationMessage() },
        { status: 400 }
      );
    }

    const nowIso = new Date().toISOString();
    const { error: dbError } = await upsertBrandLogoSetting(supabase, supabase, null, nowIso);

    if (dbError) {
      const classified = classifyErrorResponse(dbError.message, 'database', dbError.code);
      return NextResponse.json({ error: classified.error }, { status: classified.status });
    }

    const previousPath = extractBrandStoragePath(previousSettings.logoUrl);
    if (previousPath) {
      const removeRes = await supabase.storage
        .from(BRAND_LOGO_BUCKET)
        .remove([previousPath]);

      if (removeRes.error && isRlsError(removeRes.error.message)) {
        try {
          const adminClient = createAdminClient();
          await adminClient.storage.from(BRAND_LOGO_BUCKET).remove([previousPath]);
        } catch {
          // Best-effort cleanup only
        }
      }
    }

    revalidatePath('/', 'layout');

    return NextResponse.json({
      success: true,
      logoUrl: null,
      updatedAt: nowIso,
    });
  } catch (err: unknown) {
    console.error('Brand logo reset error:', err instanceof Error ? err.message : 'unknown error');
    const classified = classifyErrorResponse(
      err instanceof Error ? err.message : undefined,
      'database'
    );
    return NextResponse.json({ error: classified.error }, { status: classified.status });
  }
}
