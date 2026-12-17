import React, { cache } from 'react';
import { notFound } from 'next/navigation';
import { Metadata } from 'next';
import { createServerClient } from '@/lib/supabase/server';
import { getAuthenticatedUser } from '@/lib/supabase/server-auth';
import { ProjectDetailClient } from '@/components/public/ProjectDetailClient';
import { MOCK_PROJECTS } from '@/lib/mock-data';
import { Project, ProjectVersion } from '@/types/database';

interface ProjectPageProps {
  params: Promise<{ slug: string }>;
}

const getPublicProjectBySlug = cache(async (slug: string): Promise<Project | null> => {
  const supabase = createServerClient();
  try {
    const { data, error } = await supabase
      .from('projects')
      .select(
        'id, title, slug, description, short_description, content, package_name, publisher, category, platform, app_size, latest_version, release_date, pricing_type, price, is_mod, downloads_enabled, total_downloads, mod_info, whats_new, icon_url, banner_url, thumbnail_url, screenshots, technologies, github_url, demo_url, original_url, is_featured, status, display_order, created_at, updated_at'
      )
      .eq('slug', slug)
      .maybeSingle();

    if (!error && data) {
      return data as Project;
    }
  } catch {}
  return null;
});

export async function generateMetadata({ params }: ProjectPageProps): Promise<Metadata> {
  const { slug } = await params;

  let projectData: any = await getPublicProjectBySlug(slug);

  if (!projectData) {
    projectData = MOCK_PROJECTS.find((p) => p.slug === slug);
  }

  if (!projectData) return { title: 'Application Not Found' };

  const image =
    projectData.banner_url ||
    projectData.thumbnail_url ||
    projectData.icon_url ||
    'https://images.unsplash.com/photo-1551288049-bebda4e38f71?auto=format&fit=crop&q=80&w=1200';

  return {
    title: `${projectData.title} Download & Releases | Kartik Sharma`,
    description:
      projectData.short_description ||
      projectData.description ||
      'Download verified application packages and explore architecture.',
    openGraph: {
      title: `${projectData.title}`,
      description: projectData.short_description || projectData.description || '',
      images: [image],
    },
  };
}

export const dynamic = 'force-dynamic';

export default async function ProjectDetailPage({ params }: ProjectPageProps) {
  const { slug } = await params;
  const [{ supabase, user }, cachedPublicProject] = await Promise.all([
    getAuthenticatedUser(),
    getPublicProjectBySlug(slug),
  ]);

  let project: Project | null = cachedPublicProject;
  let versions: ProjectVersion[] = [];
  let purchasedVersionIds: string[] = [];
  let pendingVersionIds: string[] = [];

  try {
    // Fallback to auth-scoped client if project is a draft previewed by an authenticated admin
    if (!project && user) {
      const { data: projData, error: projErr } = await supabase
        .from('projects')
        .select('*')
        .eq('slug', slug)
        .maybeSingle();
      if (!projErr && projData) {
        project = projData as Project;
      }
    }

    if (project) {
      const versionPromise = supabase
        .from('project_versions')
        .select(
          'id, project_id, version_name, version_number, version_type, file_size, architecture, root_requirement, pricing_type, price, downloads_enabled, changelog, release_date, is_latest, status, display_order, created_at'
        )
        .eq('project_id', project.id)
        .eq('status', 'published')
        .order('display_order', { ascending: true })
        .order('created_at', { ascending: false });

      if (user) {
        const [verRes, purchasesRes, ordersRes] = await Promise.all([
          versionPromise,
          supabase
            .from('user_purchases')
            .select('version_id')
            .eq('user_id', user.id)
            .eq('project_id', project.id)
            .eq('status', 'active'),
          supabase
            .from('orders')
            .select('version_id, status')
            .eq('user_id', user.id)
            .eq('project_id', project.id)
            .in('status', ['SUCCESS', 'VERIFYING']),
        ]);

        if (!verRes.error && verRes.data && verRes.data.length > 0) {
          versions = verRes.data.map((v: any) => ({
            ...v,
            download_url: '',
            file_path: null,
          }));
        }

        if (purchasesRes.data) {
          purchasedVersionIds = purchasesRes.data.map((p: any) => p.version_id);
        }

        if (ordersRes.data) {
          ordersRes.data.forEach((o: any) => {
            if (o.status === 'SUCCESS' && !purchasedVersionIds.includes(o.version_id)) {
              purchasedVersionIds.push(o.version_id);
            } else if (o.status === 'VERIFYING' && !pendingVersionIds.includes(o.version_id)) {
              pendingVersionIds.push(o.version_id);
            }
          });
        }
      } else {
        const verRes = await versionPromise;
        if (!verRes.error && verRes.data && verRes.data.length > 0) {
          // Strip raw download_url & file_path so paid URLs never appear in client HTML/props
          versions = verRes.data.map((v: any) => ({
            ...v,
            download_url: '',
            file_path: null,
          }));
        }
      }
    }
  } catch {}

  if (!project) {
    const mockMatch = MOCK_PROJECTS.find((p) => p.slug === slug);
    if (mockMatch) {
      project = mockMatch;
      versions = (mockMatch.versions || []).map((v) => ({
        ...v,
        download_url: v.download_url,
      }));
    }
  }

  if (!project) notFound();

  if (versions.length === 0 && (project as any).versions?.length > 0) {
    versions = (project as any).versions;
  }

  return (
    <ProjectDetailClient
      project={project}
      versions={versions}
      isAuthenticated={Boolean(user)}
      purchasedVersionIds={purchasedVersionIds}
      pendingVersionIds={pendingVersionIds}
    />
  );
}
