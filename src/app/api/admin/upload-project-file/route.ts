import { NextRequest, NextResponse } from 'next/server';
import { requireAdminUser } from '@/lib/supabase/server-auth';
import { createAdminClient } from '@/lib/supabase/server';
import path from 'path';
import fs from 'fs/promises';

export const runtime = 'nodejs';

const ALLOWED_EXTENSIONS = new Set([
  'apk',
  'xapk',
  'apks',
  'aab',
  'exe',
  'msi',
  'zip',
  'rar',
  '7z',
  'dmg',
  'pkg',
  'deb',
  'appimage',
  'tar',
  'gz',
  'ipa',
]);

function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 MB';
  const mb = bytes / (1024 * 1024);
  if (mb >= 1) return `${mb.toFixed(1)} MB`;
  const kb = bytes / 1024;
  return `${Math.max(1, Math.round(kb))} KB`;
}

export async function POST(req: NextRequest) {
  try {
    const { supabase, user, isAdmin } = await requireAdminUser();
    if (!user || !isAdmin) {
      return NextResponse.json(
        { error: 'Unauthorized: Admin privileges required to upload application files.' },
        { status: 403 }
      );
    }

    const formData = await req.formData();
    const file = formData.get('file') as File | null;

    if (!file) {
      return NextResponse.json({ error: 'No application file provided.' }, { status: 400 });
    }

    // Max 250MB
    if (file.size > 250 * 1024 * 1024) {
      return NextResponse.json(
        { error: 'File too large. Maximum supported upload size is 250MB.' },
        { status: 400 }
      );
    }

    const ext = file.name.split('.').pop()?.toLowerCase() || '';
    if (!ALLOWED_EXTENSIONS.has(ext)) {
      return NextResponse.json(
        { error: `Unsupported file type (.${ext}). Allowed: APK, XAPK, EXE, MSI, ZIP, DMG, IPA.` },
        { status: 400 }
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const cleanBase = file.name
      .replace(/\.[^/.]+$/, '')
      .replace(/[^a-zA-Z0-9_-]/g, '-')
      .substring(0, 40);
    const uniqueName = `${cleanBase}-${Date.now()}.${ext}`;
    const fileSizeFormatted = formatBytes(file.size);

    // 1. Attempt private Supabase Storage upload ('project-files' bucket)
    try {
      const storageClient = supabase;
      const { data: uploadData, error: uploadErr } = await storageClient.storage
        .from('project-files')
        .upload(`releases/${uniqueName}`, buffer, {
          contentType: file.type || 'application/octet-stream',
          upsert: true,
        });

      if (!uploadErr && uploadData?.path) {
        return NextResponse.json({
          success: true,
          file_path: `supabase:${uploadData.path}`,
          file_name: file.name,
          file_size: fileSizeFormatted,
          storage: 'supabase-private',
        });
      }

      // Also retry with createAdminClient if user JWT storage policy not yet added
      const adminClient = createAdminClient();
      const { data: adminUpload, error: adminErr } = await adminClient.storage
        .from('project-files')
        .upload(`releases/${uniqueName}`, buffer, {
          contentType: file.type || 'application/octet-stream',
          upsert: true,
        });

      if (!adminErr && adminUpload?.path) {
        return NextResponse.json({
          success: true,
          file_path: `supabase:${adminUpload.path}`,
          file_name: file.name,
          file_size: fileSizeFormatted,
          storage: 'supabase-private',
        });
      }
    } catch (storageErr) {
      console.warn('Supabase private storage upload failed, falling back to private local storage:', storageErr);
    }

    // 2. Fallback: Save inside private_uploads/project-files/ (NOT publicly served in public/)
    const privateDir = path.join(process.cwd(), 'private_uploads', 'project-files');
    await fs.mkdir(privateDir, { recursive: true });
    const localPath = path.join(privateDir, uniqueName);
    await fs.writeFile(localPath, buffer);

    return NextResponse.json({
      success: true,
      file_path: `local:${uniqueName}`,
      file_name: file.name,
      file_size: fileSizeFormatted,
      storage: 'local-private',
    });
  } catch (error: any) {
    console.error('Upload project file error:', error);
    return NextResponse.json(
      { error: error.message || 'Failed to upload application file.' },
      { status: 500 }
    );
  }
}

