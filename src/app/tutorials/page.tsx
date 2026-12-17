import React, { Suspense } from 'react';
import { Metadata } from 'next';
import { createServerClient } from '@/lib/supabase/server';
import { TutorialsClient } from '@/components/public/TutorialsClient';
import { MOCK_CATEGORIES, MOCK_TUTORIALS } from '@/lib/mock-data';
import { Category, Tutorial } from '@/types/database';

export const metadata: Metadata = {
  title: 'Tutorials & Source Code | Kartik Sharma',
  description:
    'Search comprehensive step-by-step guides for Android, Google AdMob, Firebase, Flutter, and Next.js.',
};

export const revalidate = 60;

export default async function TutorialsPage() {
  const supabase = createServerClient();

  let initialCategories: Category[] = MOCK_CATEGORIES;
  let initialTutorials: Tutorial[] = MOCK_TUTORIALS;

  try {
    const [catRes, tutRes] = await Promise.all([
      supabase
        .from('categories')
        .select('id, name, slug, description, icon, created_at')
        .order('name'),
      supabase
        .from('tutorials')
        .select(`
          id,
          title,
          slug,
          description,
          thumbnail_url,
          youtube_url,
          difficulty,
          reading_time,
          is_featured,
          published_at,
          category:categories(name, slug)
        `)
        .eq('status', 'published')
        .order('published_at', { ascending: false })
        .range(0, 99),
    ]);

    if (!catRes.error && catRes.data && catRes.data.length > 0) {
      initialCategories = catRes.data as Category[];
    }
    if (!tutRes.error && tutRes.data && tutRes.data.length > 0) {
      initialTutorials = tutRes.data as unknown as Tutorial[];
    }
  } catch {
    initialCategories = MOCK_CATEGORIES;
    initialTutorials = MOCK_TUTORIALS;
  }

  return (
    <Suspense
      fallback={
        <div className="max-w-7xl mx-auto px-4 py-16 text-center text-slate-500 text-xs">
          Loading tutorials catalog...
        </div>
      }
    >
      <TutorialsClient
        initialTutorials={initialTutorials}
        initialCategories={initialCategories}
      />
    </Suspense>
  );
}
