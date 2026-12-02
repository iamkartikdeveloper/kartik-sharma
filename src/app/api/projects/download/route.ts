import { NextRequest, NextResponse } from 'next/server';
import { getAuthenticatedUser } from '@/lib/supabase/server-auth';
import { createAdminClient } from '@/lib/supabase/server';
import { MOCK_PROJECTS } from '@/lib/mock-data';
import path from 'path';
import fs from 'fs/promises';

export const runtime = 'nodejs';

export async function GET(req: NextRequest) {
  try {
    const versionId = req.nextUrl.searchParams.get('versionId');
    if (!versionId) {
      return NextResponse.json({ error: 'Missing versionId parameter.' }, { status: 400 });
    }

    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(versionId);
    if (!isUuid) {
      const mockVersion = MOCK_PROJECTS.flatMap((p) => p.versions || []).find(
        (v) => v.id === versionId
      );
      if (mockVersion && mockVersion.pricing_type !== 'paid' && mockVersion.download_url) {
        return NextResponse.redirect(mockVersion.download_url);
      }
      return NextResponse.json({ error: 'Invalid or unavailable version.' }, { status: 404 });
    }

    const { supabase, user } = await getAuthenticatedUser();

    // 1. Always verify version pricing & purchase ownership strictly on server first (never bypass for admin)
    const { data: version, error: verErr } = await supabase
      .from('project_versions')
      .select('*, projects(id, title, downloads_enabled, total_downloads)')
      .eq('id', versionId)
      .maybeSingle();

    if (verErr || !version) {
      return NextResponse.json({ error: 'Application version not found.' }, { status: 404 });
    }

    const project = (version as any).projects;
    if (project?.downloads_enabled === false || version.downloads_enabled === false) {
      return NextResponse.json(
        { error: 'Downloads are currently disabled for this release.' },
        { status: 403 }
      );
    }

    const isPaid = version.pricing_type === 'paid' && Number(version.price || 0) > 0;

    if (isPaid) {
      if (!user) {
        return NextResponse.json(
          { error: 'Please sign in and purchase this version to download.' },
          { status: 401 }
        );
      }

      // Strictly verify exact version purchase record in user_purchases or orders
      const { data: purchase } = await supabase
        .from('user_purchases')
        .select('id, status')
        .eq('user_id', user.id)
        .eq('version_id', versionId)
        .eq('status', 'active')
        .maybeSingle();

      const { data: successOrder } = await supabase
        .from('orders')
        .select('id, status')
        .eq('user_id', user.id)
        .eq('version_id', versionId)
        .eq('status', 'SUCCESS')
        .maybeSingle();

      if (!purchase && !successOrder) {
        return NextResponse.json(
          { error: 'Purchase required: you do not have a verified purchase for this version.' },
          { status: 403 }
        );
      }
    }

    let downloadUrl: string | null = version.download_url || null;
    let filePath: string | null = version.file_path || null;
    let versionName = version.version_name || 'application';
    let projectId: string | null = version.project_id || null;

    // 2. Fetch protected file target & log download via secure DB RPC `get_authorized_download_target`
    let rpcHandled = false;
    try {
      const { data: rpcRes, error: rpcErr } = await supabase.rpc('get_authorized_download_target', {
        p_version_id: versionId,
      });

      if (!rpcErr && rpcRes) {
        if (!rpcRes.authorized) {
          return NextResponse.json(
            { error: rpcRes.error || 'Unauthorized download request.' },
            { status: rpcRes.status || 403 }
          );
        }

        rpcHandled = true;
        downloadUrl = rpcRes.download_url || downloadUrl;
        filePath = rpcRes.file_path || filePath;
        versionName = rpcRes.version_name || versionName;
        projectId = rpcRes.project_id || projectId;
      }
    } catch {}

    if (!rpcHandled) {
      // Fallback: log download history when RPC is unavailable
      try {
        await supabase.from('download_history').insert([
          {
            user_id: user?.id || null,
            project_id: projectId,
            version_id: versionId,
            ip_address: req.headers.get('x-forwarded-for') || null,
            user_agent: req.headers.get('user-agent') || null,
          },
        ]);
      } catch {}
    }

    // 3. Deliver the file securely
    // Case A: Local private file (`local:filename.apk`)
    if (filePath && filePath.startsWith('local:')) {
      const safeFileName = path.basename(filePath.replace(/^local:/, ''));
      const fullPath = path.join(process.cwd(), 'private_uploads', 'project-files', safeFileName);
      try {
        const fileBuffer = await fs.readFile(fullPath);
        return new NextResponse(fileBuffer, {
          status: 200,
          headers: {
            'Content-Type': 'application/octet-stream',
            'Content-Disposition': `attachment; filename="${safeFileName}"`,
            'Cache-Control': 'no-store, no-cache, must-revalidate',
          },
        });
      } catch {
        return NextResponse.json(
          { error: 'Uploaded file missing on server storage.' },
          { status: 404 }
        );
      }
    }

    // Case B: Supabase private storage (`supabase:releases/filename.apk`)
    if (filePath && filePath.startsWith('supabase:')) {
      const storageObjectPath = filePath.replace(/^supabase:/, '');
      const storageClients = [supabase, createAdminClient()];
      for (const client of storageClients) {
        try {
          const { data: signedData, error: signErr } = await client.storage
            .from('project-files')
            .createSignedUrl(storageObjectPath, 60, {
              download: true,
            });
          if (!signErr && signedData?.signedUrl) {
            return NextResponse.redirect(signedData.signedUrl);
          }
        } catch {}
      }
    }

    // Case C: External or direct download URL (masked from unauthenticated HTML)
    if (downloadUrl && downloadUrl.trim()) {
      const target = downloadUrl.startsWith('/')
        ? new URL(downloadUrl, req.nextUrl.origin).toString()
        : downloadUrl;
      return NextResponse.redirect(target);
    }

    return NextResponse.json(
      { error: `No downloadable package attached to ${versionName}.` },
      { status: 404 }
    );
  } catch (error: any) {
    console.error('Secure download error:', error);
    return NextResponse.json(
      { error: error.message || 'Download authorization failed.' },
      { status: 500 }
    );
  }
}
