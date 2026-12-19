import React from 'react';
import { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { createServerClient } from '@/lib/supabase/server';
import { SmartProfileRedirectClient } from '@/components/public/SmartProfileRedirectClient';

interface ProfileRedirectPageProps {
  params: Promise<{ username: string }>;
}

const VERIFIED_KS_MODS_APK_URL =
  'https://llryoeyrpaczozfbmiob.supabase.co/storage/v1/object/public/APKS/KS%20MODS%20NOTES_.apk';
const VERIFIED_KS_MODS_PROJECT_PATH = '/projects/ks-mods';
const SITE_BASE_URL = 'https://kartik-sharma-rho.vercel.app';

function sanitizeUsername(raw: string): string {
  let decoded = raw;
  try {
    decoded = decodeURIComponent(raw);
  } catch {
    decoded = raw;
  }
  return decoded.trim().replace(/^@+/, '').trim();
}

function isAndroidApkUrl(url: string | null | undefined): url is string {
  if (!url) return false;
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (/\.(exe|msi|dmg|pkg)(\?|$)/i.test(trimmed)) return false;
  return /^https?:\/\//i.test(trimmed) || trimmed.startsWith('/');
}

async function resolveKsModsAndroidInfo() {
  const supabase = createServerClient();

  let apkDownloadUrl = VERIFIED_KS_MODS_APK_URL;
  let projectPagePath = VERIFIED_KS_MODS_PROJECT_PATH;
  let appVersion: string | null = 'v1.1.0';
  let appSize: string | null = null;

  try {
    const { data: project } = await supabase
      .from('projects')
      .select('id, slug, platform, latest_version, app_size, downloads_enabled')
      .eq('status', 'published')
      .or('package_name.eq.com.kartik.ksstore,slug.eq.ks-mods')
      .not('platform', 'ilike', '%windows%')
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (project) {
      if (project.slug) {
        projectPagePath = `/projects/${project.slug}`;
      }
      if (project.latest_version) {
        appVersion = project.latest_version;
      }
      if (project.app_size) {
        appSize = project.app_size;
      }

      if (project.downloads_enabled !== false) {
        const { data: versions } = await supabase
          .from('project_versions')
          .select('id, version_number, file_size, download_url, file_path, pricing_type, downloads_enabled, is_latest')
          .eq('project_id', project.id)
          .eq('status', 'published')
          .eq('pricing_type', 'free')
          .order('is_latest', { ascending: false })
          .order('display_order', { ascending: true })
          .limit(5);

        const eligibleVersion = (versions || []).find(
          (v) =>
            v.downloads_enabled !== false &&
            (isAndroidApkUrl(v.download_url) || Boolean(v.file_path))
        );

        if (eligibleVersion) {
          if (eligibleVersion.version_number) {
            appVersion = eligibleVersion.version_number.startsWith('v')
              ? eligibleVersion.version_number
              : `v${eligibleVersion.version_number}`;
          }
          if (eligibleVersion.file_size) {
            appSize = eligibleVersion.file_size;
          }
          if (isAndroidApkUrl(eligibleVersion.download_url)) {
            const rawUrl = eligibleVersion.download_url.trim();
            apkDownloadUrl = rawUrl.startsWith('/')
              ? `${SITE_BASE_URL}${rawUrl}`
              : rawUrl;
          } else if (eligibleVersion.file_path) {
            apkDownloadUrl = `${SITE_BASE_URL}/api/projects/download?versionId=${encodeURIComponent(
              eligibleVersion.id
            )}`;
          }
        }
      }
    }
  } catch {
    // Keep verified fallback URLs if Supabase is unreachable
  }

  return {
    apkDownloadUrl,
    projectPagePath,
    appVersion,
    appSize,
  };
}

export const revalidate = 60;

export async function generateMetadata({
  params,
}: ProfileRedirectPageProps): Promise<Metadata> {
  const { username: rawUsername } = await params;
  const cleanUsername = sanitizeUsername(rawUsername);

  if (!cleanUsername) {
    return { title: 'Profile Not Found | KS MODS' };
  }

  return {
    title: `@${cleanUsername} on KS MODS | Kartik Sharma`,
    description: `View @${cleanUsername} on KS MODS or download the Android app to open this profile.`,
  };
}

export default async function UserProfileRedirectPage({
  params,
}: ProfileRedirectPageProps) {
  const { username: rawUsername } = await params;
  const cleanUsername = sanitizeUsername(rawUsername);

  if (!cleanUsername) {
    notFound();
  }

  const { apkDownloadUrl, projectPagePath, appVersion, appSize } =
    await resolveKsModsAndroidInfo();

  return (
    <SmartProfileRedirectClient
      username={cleanUsername}
      apkDownloadUrl={apkDownloadUrl}
      projectPagePath={projectPagePath}
      appVersion={appVersion}
      appSize={appSize}
    />
  );
}
