import { NextRequest, NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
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

export async function GET() {
  try {
    const { supabase, user, isAdmin } = await requireAdminUser();
    if (!user || !isAdmin) {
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
    if (!user || !isAdmin) {
      return NextResponse.json(
        { error: 'Unauthorized: Admin access required.' },
        { status: 403 }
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

    const ext = MIME_TO_EXT[file.type];
    const objectPath = `${BRAND_LOGO_FOLDER}/logo-${Date.now()}.${ext}`;
    const adminClient = createAdminClient();

    // Read previous logo URL before overwriting so we can clean up the old asset afterward
    const { settings: previousSettings, migrationReady } = await readBrandLogoSettings(supabase);
    if (!migrationReady) {
      return NextResponse.json(
        { error: getMissingMigrationMessage() },
        { status: 400 }
      );
    }

    const { error: uploadError } = await adminClient.storage
      .from(BRAND_LOGO_BUCKET)
      .upload(objectPath, buffer, {
        contentType: file.type,
        cacheControl: '31536000',
        upsert: false,
      });

    if (uploadError) {
      const bucketMissing =
        uploadError.message?.toLowerCase().includes('bucket') ||
        uploadError.message?.toLowerCase().includes('not found');
      return NextResponse.json(
        {
          error: bucketMissing
            ? getMissingMigrationMessage(
                `Storage bucket '${BRAND_LOGO_BUCKET}' not found. Run supabase/migrations/brand_logo.sql in Supabase SQL Editor first.`
              )
            : uploadError.message || 'Failed to upload logo image.',
        },
        { status: bucketMissing ? 400 : 500 }
      );
    }

    const { data: publicUrlData } = adminClient.storage
      .from(BRAND_LOGO_BUCKET)
      .getPublicUrl(objectPath);

    const newLogoUrl = publicUrlData?.publicUrl;
    if (!newLogoUrl) {
      await adminClient.storage.from(BRAND_LOGO_BUCKET).remove([objectPath]);
      return NextResponse.json(
        { error: 'Failed to generate public URL for uploaded logo.' },
        { status: 500 }
      );
    }

    const nowIso = new Date().toISOString();
    const { error: dbError } = await adminClient.from('site_settings').upsert(
      {
        key: 'default',
        brand_logo_url: newLogoUrl,
        brand_logo_updated_at: nowIso,
        updated_at: nowIso,
      },
      { onConflict: 'key' }
    );

    if (dbError) {
      // Roll back the uploaded file if DB save fails
      await adminClient.storage.from(BRAND_LOGO_BUCKET).remove([objectPath]);
      return NextResponse.json(
        { error: getMissingMigrationMessage(dbError.message) },
        { status: 500 }
      );
    }

    // Delete the previous stored logo file if present
    const previousPath = extractBrandStoragePath(previousSettings.logoUrl);
    if (previousPath && previousPath !== objectPath) {
      await adminClient.storage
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
    console.error('Brand logo upload error:', err);
    const message = err instanceof Error ? err.message : 'Failed to upload and save brand logo.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE() {
  try {
    const { supabase, user, isAdmin } = await requireAdminUser();
    if (!user || !isAdmin) {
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

    const adminClient = createAdminClient();
    const nowIso = new Date().toISOString();

    const { error: dbError } = await adminClient.from('site_settings').upsert(
      {
        key: 'default',
        brand_logo_url: null,
        brand_logo_updated_at: nowIso,
        updated_at: nowIso,
      },
      { onConflict: 'key' }
    );

    if (dbError) {
      return NextResponse.json(
        { error: getMissingMigrationMessage(dbError.message) },
        { status: 500 }
      );
    }

    const previousPath = extractBrandStoragePath(previousSettings.logoUrl);
    if (previousPath) {
      await adminClient.storage
        .from(BRAND_LOGO_BUCKET)
        .remove([previousPath])
        .catch(() => {});
    }

    revalidatePath('/', 'layout');

    return NextResponse.json({
      success: true,
      logoUrl: null,
      updatedAt: nowIso,
    });
  } catch (err: unknown) {
    console.error('Brand logo reset error:', err);
    const message = err instanceof Error ? err.message : 'Failed to reset brand logo.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
