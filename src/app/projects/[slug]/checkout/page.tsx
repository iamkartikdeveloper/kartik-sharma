import React from 'react';
import { notFound } from 'next/navigation';
import { Metadata } from 'next';
import { getAuthenticatedUser } from '@/lib/supabase/server-auth';
import { CheckoutClient } from '@/components/public/CheckoutClient';
import { Project, ProjectVersion } from '@/types/database';

interface CheckoutPageProps {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ version?: string }>;
}

export const metadata: Metadata = {
  title: 'Secure Checkout | Kartik Sharma',
  description: 'Complete secure payment to unlock verified application download.',
};

export const dynamic = 'force-dynamic';

export default async function CheckoutPage({ params, searchParams }: CheckoutPageProps) {
  const { slug } = await params;
  const { version: versionIdParam } = await searchParams;
  const { supabase, user } = await getAuthenticatedUser();

  const { data: projectData, error: projErr } = await supabase
    .from('projects')
    .select('*')
    .eq('slug', slug)
    .maybeSingle();

  if (projErr || !projectData) {
    notFound();
  }

  const project = projectData as Project;

  // Fetch published paid versions for this project (never select download_url)
  const { data: verData } = await supabase
    .from('project_versions')
    .select(
      'id, project_id, version_name, version_number, version_type, file_size, architecture, root_requirement, pricing_type, price, downloads_enabled, changelog, release_date, is_latest, status, display_order'
    )
    .eq('project_id', project.id)
    .eq('status', 'published')
    .order('display_order', { ascending: true });

  const versions = (verData || []).map((v: any) => ({
    ...v,
    download_url: '',
  })) as ProjectVersion[];

  // Find selected version
  let selectedVersion = versions.find((v) => v.id === versionIdParam);
  if (!selectedVersion) {
    selectedVersion =
      versions.find((v) => v.pricing_type === 'paid' && Number(v.price || 0) > 0) ||
      versions[0];
  }

  if (!selectedVersion) {
    notFound();
  }

  let alreadyPurchased = false;
  let existingPendingOrder: any = null;

  if (user) {
    const { data: purchase } = await supabase
      .from('user_purchases')
      .select('id, status')
      .eq('user_id', user.id)
      .eq('version_id', selectedVersion.id)
      .eq('status', 'active')
      .maybeSingle();

    if (purchase) {
      alreadyPurchased = true;
    } else {
      const { data: orderData } = await supabase
        .from('orders')
        .select('*')
        .eq('user_id', user.id)
        .eq('version_id', selectedVersion.id)
        .in('status', ['SUCCESS', 'VERIFYING'])
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (orderData?.status === 'SUCCESS') {
        alreadyPurchased = true;
      } else if (orderData?.status === 'VERIFYING') {
        existingPendingOrder = orderData;
      }
    }
  }

  return (
    <CheckoutClient
      project={project}
      version={selectedVersion}
      user={
        user
          ? {
              id: user.id,
              email: user.email || '',
              name:
                user.user_metadata?.full_name ||
                user.user_metadata?.name ||
                '',
            }
          : null
      }
      alreadyPurchased={alreadyPurchased}
      existingPendingOrder={existingPendingOrder}
    />
  );
}

