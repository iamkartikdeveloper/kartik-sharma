import React from 'react';
import { Metadata } from 'next';
import { createServerClient } from '@/lib/supabase/server';
import { ProjectsListClient, ProjectWithMeta } from '@/components/public/ProjectsListClient';
import { MOCK_PROJECTS } from '@/lib/mock-data';
import { Project, ProjectVersion } from '@/types/database';

export const metadata: Metadata = {
  title: 'Projects & App Marketplace | Kartik Sharma',
  description:
    'Explore free and premium Android apps, custom MOD builds, Windows tools, and open-source developer software.',
};

export const revalidate = 60;

export default async function ProjectsPage() {
  const supabase = createServerClient();
  let enrichedProjects: ProjectWithMeta[] = MOCK_PROJECTS;

  try {
    const [projectsRes, versionsRes] = await Promise.all([
      supabase
        .from('projects')
        .select(
          'id, title, slug, short_description, description, category, publisher, package_name, technologies, platform, pricing_type, price, is_featured, created_at, icon_url, thumbnail_url, latest_version, app_size, is_mod, mod_info, github_url, original_url'
        )
        .eq('status', 'published')
        .order('is_featured', { ascending: false })
        .order('created_at', { ascending: false })
        .range(0, 99),
      supabase
        .from('project_versions')
        .select('project_id, pricing_type, price')
        .eq('status', 'published'),
    ]);

    const { data, error } = projectsRes;

    if (!error && data && data.length > 0) {
      const versionMap: Record<string, { hasPaid: boolean; hasFree: boolean }> = {};
      const vers = versionsRes?.error ? null : versionsRes?.data;

      if (vers) {
        (vers as Pick<ProjectVersion, 'project_id' | 'pricing_type' | 'price'>[]).forEach((v) => {
          if (!versionMap[v.project_id]) {
            versionMap[v.project_id] = { hasPaid: false, hasFree: false };
          }
          const vPrice = Number(v.price || 0);
          if (v.pricing_type === 'paid' && vPrice > 0) {
            versionMap[v.project_id].hasPaid = true;
          } else {
            versionMap[v.project_id].hasFree = true;
          }
        });
      }

      enrichedProjects = (data as Project[]).map((proj: Project) => {
        const meta = versionMap[proj.id];
        const hasPaid = meta
          ? meta.hasPaid
          : proj.pricing_type === 'paid' && Number(proj.price || 0) > 0;
        const hasFree = meta
          ? meta.hasFree
          : proj.pricing_type !== 'paid' || Number(proj.price || 0) <= 0;

        return {
          ...proj,
          has_paid_version: hasPaid,
          has_free_version: hasFree,
        };
      });
    }
  } catch {
    enrichedProjects = MOCK_PROJECTS;
  }

  return <ProjectsListClient initialProjects={enrichedProjects} />;
}
