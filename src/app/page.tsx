import React from 'react';
import Link from 'next/link';
import { createServerClient } from '@/lib/supabase/server';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { formatDate } from '@/lib/utils/reading-time';
import {
  Sparkles,
  ArrowRight,
  BookOpen,
  FolderGit2,
  Mail,
  Smartphone,
  ShieldCheck,
  Zap,
  Play,
  Clock,
  Compass,
  AlertCircle,
} from 'lucide-react';
import { cn } from '@/lib/utils/cn';

import { MOCK_PROFILE, MOCK_CATEGORIES, MOCK_TUTORIALS, MOCK_PROJECTS } from '@/lib/mock-data';

export const revalidate = 60;

export default async function HomePage() {
  const supabase = createServerClient();

  const [
    { data: profile },
    { data: siteSettings },
    { data: tutorials },
    { data: projects },
    { data: categories },
  ] = await Promise.all([
    supabase
      .from('profiles')
      .select('display_name, avatar_url, skills')
      .order('created_at', { ascending: true })
      .limit(1)
      .maybeSingle(),
    supabase
      .from('website_settings')
      .select('setting_value')
      .eq('setting_key', 'site_config')
      .maybeSingle(),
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
      .limit(6),
    supabase
      .from('projects')
      .select(
        'id, title, slug, short_description, description, icon_url, banner_url, thumbnail_url, latest_version, is_mod, platform, pricing_type, price, downloads_enabled'
      )
      .eq('status', 'published')
      .order('created_at', { ascending: false })
      .limit(4),
    supabase
      .from('categories')
      .select('id, name, slug, description, icon')
      .limit(6),
  ]);

  // Fetch version pricing metadata so FREE / PAID / FREE + PAID badges match marketplace rules
  const versionMap: Record<string, { hasPaid: boolean; hasFree: boolean }> = {};
  if (projects && projects.length > 0) {
    try {
      const { data: vers } = await supabase
        .from('project_versions')
        .select('project_id, pricing_type, price')
        .eq('status', 'published')
        .in(
          'project_id',
          projects.map((p: any) => p.id)
        );

      (vers || []).forEach((v: any) => {
        if (!versionMap[v.project_id]) {
          versionMap[v.project_id] = { hasPaid: false, hasFree: false };
        }
        const isPaid = v.pricing_type === 'paid' && Number(v.price || 0) > 0;
        if (isPaid) versionMap[v.project_id].hasPaid = true;
        else versionMap[v.project_id].hasFree = true;
      });
    } catch {
      // Fall back safely to project-level pricing flags
    }
  }

  const activeProfile = profile || MOCK_PROFILE;
  const activeTutorials =
    tutorials && tutorials.length > 0 ? (tutorials as any) : MOCK_TUTORIALS;
  const activeProjects =
    projects && projects.length > 0
      ? projects.map((p: any) => ({
          ...p,
          has_paid_version: versionMap[p.id]?.hasPaid ?? (p.pricing_type === 'paid' && Number(p.price || 0) > 0),
          has_free_version: versionMap[p.id]?.hasFree ?? (p.pricing_type !== 'paid' || Number(p.price || 0) <= 0),
        }))
      : MOCK_PROJECTS.slice(0, 4);
  const activeCategories =
    categories && categories.length > 0 ? (categories as any) : MOCK_CATEGORIES;

  const heroHeading =
    siteSettings?.setting_value?.hero_heading ||
    'Crafting Scalable Mobile Apps & Educating 100K+ Developers';
  const heroSubheading =
    siteSettings?.setting_value?.hero_subheading ||
    'Explore production-grade Android, Flutter, and Full-Stack tutorials with complete source code, video walk-throughs, and step-by-step guides.';
  const announcement =
    siteSettings?.setting_value?.announcement_banner ||
    '🚀 New Google AdMob & Android Kotlin Masterclass is live!';

  const heroBgImage =
    siteSettings?.setting_value?.hero_background_image !== undefined
      ? siteSettings?.setting_value?.hero_background_image
      : '/images/hero-cinematic.png';

  const heroBgOpacity =
    typeof siteSettings?.setting_value?.hero_background_opacity === 'number'
      ? siteSettings.setting_value.hero_background_opacity
      : 100;

  const hasBgImage = Boolean(heroBgImage && heroBgImage.trim().length > 0);

  const skillsList = activeProfile.skills || [
    'Android Development',
    'Kotlin',
    'Java',
    'Flutter',
    'Dart',
    'Google AdMob',
    'Firebase',
    'Next.js 14',
    'TypeScript',
    'Tailwind CSS',
    'Supabase',
    'REST APIs',
  ];

  return (
    <div className="relative w-full overflow-x-hidden">
      {/* 1. HERO SECTION (CONTAINED EXCLUSIVELY TO UPPER HERO AREA) */}
      <div
        className={cn(
          'relative w-full overflow-hidden transition-colors duration-500',
          hasBgImage ? 'bg-slate-950' : ''
        )}
      >
        {/* Background Layer */}
        {hasBgImage ? (
          <div className="absolute inset-0 z-0 overflow-hidden pointer-events-none select-none">
            <div
              className="absolute inset-0 bg-cover bg-center bg-no-repeat transition-all duration-700 ease-out"
              style={{
                backgroundImage: `url('${heroBgImage}')`,
                backgroundSize: 'cover',
                backgroundPosition: 'center',
                opacity: heroBgOpacity / 100,
              }}
              aria-hidden="true"
            />
            <div
              className="absolute inset-0 bg-slate-950/65 backdrop-brightness-[0.75]"
              aria-hidden="true"
            />
            <div
              className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/45 to-slate-950/70"
              aria-hidden="true"
            />
            <div
              className="absolute inset-0 bg-gradient-to-b from-slate-950/80 via-transparent to-slate-950/90"
              aria-hidden="true"
            />
          </div>
        ) : (
          <div className="absolute inset-0 z-0 overflow-hidden pointer-events-none">
            <div className="absolute top-10 left-1/2 -translate-x-1/2 w-[700px] h-[350px] bg-gradient-to-tr from-indigo-100/70 via-sky-100/50 to-transparent blur-3xl pointer-events-none rounded-full" />
            <div className="absolute top-[600px] -right-20 w-[400px] h-[400px] bg-sky-100/50 blur-3xl pointer-events-none rounded-full" />
          </div>
        )}

        <section className="relative z-10 pt-10 pb-12 sm:pt-16 sm:pb-16 md:pt-24 md:pb-20 max-w-7xl mx-auto px-3 sm:px-6 lg:px-8">
          <div className="flex flex-col items-center text-center space-y-5 sm:space-y-6">
            {/* Announcement pill */}
            {announcement && (
              <div
                className={cn(
                  'inline-flex items-center justify-center gap-2 px-3.5 py-1.5 rounded-full text-[11px] sm:text-xs font-semibold transition-all duration-200 max-w-full text-center',
                  hasBgImage
                    ? 'bg-slate-900/80 backdrop-blur-md border border-slate-700/80 text-indigo-300 shadow-md hover:bg-slate-800/80'
                    : 'bg-indigo-50 border border-indigo-200 text-indigo-700 shadow-2xs hover:bg-indigo-100'
                )}
              >
                <Sparkles
                  className={cn(
                    'w-3.5 h-3.5 shrink-0',
                    hasBgImage ? 'text-indigo-400' : 'text-indigo-600'
                  )}
                />
                <span className="break-words">{announcement}</span>
              </div>
            )}

            {/* Profile Photo / Avatar with Glowing Border */}
            <div className="relative group my-1 sm:my-2">
              <div className="w-22 h-22 sm:w-28 sm:h-28 rounded-full p-1 bg-gradient-to-tr from-indigo-500 via-sky-500 to-emerald-400 shadow-md group-hover:scale-105 transition-transform duration-300">
                <img
                  src={
                    activeProfile.avatar_url ||
                    'http://cdn-icons-png.flaticon.com/512/9131/9131549.png'
                  }
                  alt={activeProfile.display_name || 'Kartik Sharma'}
                  decoding="async"
                  className="w-full h-full rounded-full object-cover border-2 border-white"
                />
              </div>
              <div
                className="absolute -bottom-1 -right-1 bg-emerald-500 text-white p-1 rounded-full border-2 border-white shadow-2xs"
                title="Available for projects"
              >
                <span className="block w-2.5 h-2.5 rounded-full bg-emerald-600" />
              </div>
            </div>

            {/* Hero Titles */}
            <div className="max-w-3xl space-y-2.5 sm:space-y-3 px-1">
              <p
                className={cn(
                  'text-[11px] sm:text-sm font-mono uppercase tracking-widest font-bold',
                  hasBgImage ? 'text-indigo-400 drop-shadow-sm' : 'text-indigo-600'
                )}
              >
                Hello, I am {activeProfile.display_name || 'Kartik Sharma'}
              </p>
              <h1
                className={cn(
                  'text-3xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight leading-tight break-words',
                  hasBgImage ? 'text-white drop-shadow-md' : 'text-slate-900'
                )}
              >
                {heroHeading}
              </h1>
              <p
                className={cn(
                  'text-sm sm:text-lg max-w-2xl mx-auto leading-relaxed pt-1',
                  hasBgImage ? 'text-slate-200 drop-shadow-sm' : 'text-slate-600'
                )}
              >
                {heroSubheading}
              </p>
            </div>

            {/* CTA Buttons */}
            <div className="flex flex-wrap items-center justify-center gap-2.5 sm:gap-3 pt-2 w-full sm:w-auto">
              <Link href="/tutorials" className="w-full sm:w-auto">
                <Button
                  size="lg"
                  variant="primary"
                  rightIcon={<ArrowRight className="w-4 h-4" />}
                  className="w-full sm:w-auto"
                >
                  Browse Tutorials
                </Button>
              </Link>
              <Link href="/projects" className="w-full sm:w-auto">
                <Button
                  size="lg"
                  variant="secondary"
                  leftIcon={<FolderGit2 className="w-4 h-4" />}
                  className={cn(
                    'w-full sm:w-auto',
                    hasBgImage &&
                      'bg-white/95 hover:bg-white text-slate-900 shadow-md border-white/80'
                  )}
                >
                  View Projects
                </Button>
              </Link>
              <Link href="/contact" className="w-full sm:w-auto">
                <Button
                  size="lg"
                  variant="outline"
                  leftIcon={<Mail className="w-4 h-4" />}
                  className={cn(
                    'w-full sm:w-auto',
                    hasBgImage &&
                      'bg-slate-900/70 hover:bg-slate-900/90 text-white border-slate-700/80 backdrop-blur-sm shadow-md'
                  )}
                >
                  Contact Me
                </Button>
              </Link>
            </div>

            {/* Social Proof Stats */}
            <div
              className={cn(
                'pt-8 grid grid-cols-2 sm:grid-cols-4 gap-5 sm:gap-10 w-full max-w-4xl mt-6 transition-colors duration-300',
                hasBgImage ? 'border-t border-slate-800' : 'border-t border-slate-200'
              )}
            >
              <div className="text-center">
                <div
                  className={cn(
                    'text-xl sm:text-3xl font-extrabold font-mono',
                    hasBgImage ? 'text-white drop-shadow-sm' : 'text-slate-900'
                  )}
                >
                  {siteSettings?.setting_value?.youtube_subscribers || '125K+'}
                </div>
                <div
                  className={cn(
                    'text-[11px] sm:text-xs font-medium mt-1',
                    hasBgImage ? 'text-slate-300' : 'text-slate-500'
                  )}
                >
                  YouTube Subscribers
                </div>
              </div>
              <div className="text-center">
                <div
                  className={cn(
                    'text-xl sm:text-3xl font-extrabold font-mono',
                    hasBgImage ? 'text-indigo-400 drop-shadow-sm' : 'text-indigo-600'
                  )}
                >
                  {siteSettings?.setting_value?.total_views || '4.8M+'}
                </div>
                <div
                  className={cn(
                    'text-[11px] sm:text-xs font-medium mt-1',
                    hasBgImage ? 'text-slate-300' : 'text-slate-500'
                  )}
                >
                  Video Views
                </div>
              </div>
              <div className="text-center">
                <div
                  className={cn(
                    'text-xl sm:text-3xl font-extrabold font-mono',
                    hasBgImage ? 'text-white drop-shadow-sm' : 'text-slate-900'
                  )}
                >
                  {tutorials?.length ? `${tutorials.length}+` : '20+'}
                </div>
                <div
                  className={cn(
                    'text-[11px] sm:text-xs font-medium mt-1',
                    hasBgImage ? 'text-slate-300' : 'text-slate-500'
                  )}
                >
                  Free In-Depth Guides
                </div>
              </div>
              <div className="text-center">
                <div
                  className={cn(
                    'text-xl sm:text-3xl font-extrabold font-mono',
                    hasBgImage ? 'text-emerald-400 drop-shadow-sm' : 'text-emerald-600'
                  )}
                >
                  100%
                </div>
                <div
                  className={cn(
                    'text-[11px] sm:text-xs font-medium mt-1',
                    hasBgImage ? 'text-slate-300' : 'text-slate-500'
                  )}
                >
                  Free Source Code
                </div>
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* 2. SKILLS & TECHNOLOGIES TICKER / GRID */}
      <section className="py-8 sm:py-10 bg-white border-y border-slate-200">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8">
          <div className="text-center mb-4 sm:mb-6">
            <h2 className="text-[11px] sm:text-xs font-mono uppercase tracking-widest text-slate-500 font-bold">
              Core Technical Stack &amp; Frameworks
            </h2>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-2.5">
            {skillsList.map((skill: string, index: number) => (
              <span
                key={index}
                className="px-3 py-1.5 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200 text-[11px] sm:text-xs font-semibold text-slate-700 transition-colors shadow-2xs"
              >
                {skill}
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* 3. LATEST YOUTUBE TUTORIALS (Tight mobile spacing: py-10 sm:py-16) */}
      <section className="py-10 sm:py-16 max-w-7xl mx-auto px-3 sm:px-6 lg:px-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between mb-8 sm:mb-10 gap-4">
          <div className="min-w-0">
            <div className="inline-flex items-center gap-2 text-indigo-600 text-xs font-mono uppercase tracking-wider font-bold mb-1.5">
              <BookOpen className="w-4 h-4 shrink-0" />
              <span>Learn by Building</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
              Latest YouTube Tutorials &amp; Source Code
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 mt-1 max-w-xl">
              Every video comes with full step-by-step documentation, architecture breakdown, and downloadable code.
            </p>
          </div>
          <Link href="/tutorials" className="self-start sm:self-auto shrink-0">
            <Button variant="outline" size="sm" rightIcon={<ArrowRight className="w-4 h-4" />}>
              View All Tutorials
            </Button>
          </Link>
        </div>

        {/* Tutorial Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 sm:gap-6">
          {activeTutorials.map((tutorial: any) => {
            const categoryName = (tutorial.category as any)?.name || 'Development';
            return (
              <Link
                key={tutorial.id}
                href={`/tutorials/${tutorial.slug}`}
                className="light-card rounded-2xl overflow-hidden flex flex-col group border border-slate-200 bg-white"
              >
                <div className="relative aspect-video w-full overflow-hidden bg-slate-100">
                  <img
                    src={
                      tutorial.thumbnail_url ||
                      'https://images.unsplash.com/photo-1555066931-4365d14bab8c?auto=format&fit=crop&q=80&w=800'
                    }
                    alt={tutorial.title}
                    loading="lazy"
                    decoding="async"
                    className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                  <div className="absolute top-3 left-3">
                    <Badge variant="primary" size="sm">
                      {categoryName}
                    </Badge>
                  </div>
                  {tutorial.youtube_url && (
                    <div className="absolute bottom-3 right-3 w-8 h-8 rounded-full bg-red-600 text-white flex items-center justify-center shadow-md group-hover:scale-110 transition-transform">
                      <Play className="w-4 h-4 fill-white ml-0.5" />
                    </div>
                  )}
                </div>

                <div className="p-4 sm:p-5 flex-1 flex flex-col justify-between space-y-4">
                  <div className="space-y-2">
                    <div className="flex items-center gap-2.5 text-[11px] text-slate-500 font-mono">
                      <span className="flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5" />
                        {tutorial.reading_time || 8} min read
                      </span>
                      <span>•</span>
                      <span className="text-indigo-600 font-semibold">{tutorial.difficulty}</span>
                    </div>
                    <h3 className="text-base font-bold text-slate-900 group-hover:text-indigo-600 transition-colors line-clamp-2">
                      {tutorial.title}
                    </h3>
                    <p className="text-xs text-slate-600 line-clamp-2 leading-relaxed">
                      {tutorial.description}
                    </p>
                  </div>

                  <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                    <span>{formatDate(tutorial.published_at)}</span>
                    <span className="text-indigo-600 font-bold group-hover:translate-x-1 transition-transform inline-flex items-center gap-1">
                      Read Guide <ArrowRight className="w-3 h-3" />
                    </span>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* 4. LATEST PROJECTS & APPS SECTION */}
      <section className="py-10 sm:py-16 bg-slate-50/80 border-y border-slate-200">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between mb-8 sm:mb-10 gap-4">
            <div className="min-w-0">
              <div className="inline-flex items-center gap-2 text-indigo-600 text-xs font-mono uppercase tracking-wider font-bold mb-1.5">
                <FolderGit2 className="w-4 h-4 shrink-0" />
                <span>App Marketplace &amp; Releases</span>
              </div>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
                Latest Projects &amp; Apps
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 mt-1 max-w-xl">
                Production-ready Android applications, custom MOD builds, and developer software tools.
              </p>
            </div>
            <Link href="/projects" className="self-start sm:self-auto shrink-0">
              <Button variant="outline" size="sm" rightIcon={<ArrowRight className="w-4 h-4" />}>
                View All Projects
              </Button>
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {activeProjects.map((project: any) => {
              const iconSrc =
                project.icon_url ||
                project.thumbnail_url ||
                'https://images.unsplash.com/photo-1551288049-bebda4e38f71?auto=format&fit=crop&q=80&w=300';
              const coverSrc = project.banner_url || project.thumbnail_url || null;
              const isVerifiedClean = project.downloads_enabled !== false;
              const hasFree = Boolean(project.has_free_version);
              const hasPaid = Boolean(project.has_paid_version);

              return (
                <article
                  key={project.id}
                  className="light-card rounded-2xl overflow-hidden flex flex-col border border-slate-200 bg-white group hover:border-indigo-300 transition-all"
                >
                  {/* Cover / Banner Preview */}
                  {coverSrc ? (
                    <Link
                      href={`/projects/${project.slug}`}
                      className="relative aspect-[16/9] w-full overflow-hidden bg-slate-100 block"
                    >
                      <img
                        src={coverSrc}
                        alt={`${project.title} preview`}
                        loading="lazy"
                        decoding="async"
                        className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                      />
                    </Link>
                  ) : (
                    <Link
                      href={`/projects/${project.slug}`}
                      className="h-24 w-full bg-gradient-to-br from-indigo-50 via-sky-50 to-slate-100 border-b border-slate-100 block"
                    />
                  )}

                  <div className="p-4 sm:p-5 flex-1 flex flex-col justify-between space-y-4">
                    <div className="space-y-3">
                      {/* Rounded App Icon + Title + Version Badge */}
                      <div className="flex items-start gap-3">
                        <Link
                          href={`/projects/${project.slug}`}
                          className="w-12 h-12 rounded-2xl overflow-hidden bg-slate-50 border border-slate-200 p-0.5 shadow-2xs shrink-0 block"
                        >
                          <img
                            src={iconSrc}
                            alt={project.title}
                            loading="lazy"
                            decoding="async"
                            className="w-full h-full object-cover rounded-[14px]"
                          />
                        </Link>
                        <div className="min-w-0 flex-1">
                          <Link href={`/projects/${project.slug}`} className="block">
                            <h3 className="text-base font-extrabold text-slate-900 group-hover:text-indigo-600 transition-colors line-clamp-1">
                              {project.title}
                            </h3>
                          </Link>
                          <div className="flex flex-wrap items-center gap-1.5 mt-1">
                            {project.latest_version && (
                              <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-slate-100 border border-slate-200 text-slate-700 text-[10px] font-mono font-bold">
                                {project.latest_version}
                              </span>
                            )}
                            {project.is_mod && (
                              <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-700 text-[10px] font-bold">
                                <Zap className="w-2.5 h-2.5 fill-emerald-600" />
                                <span>MOD</span>
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Platform & Status Pills */}
                      <div className="flex flex-wrap items-center gap-1.5">
                        {project.platform && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 text-[10px] font-semibold">
                            <Smartphone className="w-2.5 h-2.5 text-slate-500" />
                            <span>{project.platform}</span>
                          </span>
                        )}

                        {hasFree && hasPaid ? (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-gradient-to-r from-emerald-500 to-indigo-600 text-white text-[10px] font-extrabold">
                            FREE + PAID
                          </span>
                        ) : hasPaid ? (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-gradient-to-r from-orange-500 to-purple-600 text-white text-[10px] font-extrabold">
                            PAID
                          </span>
                        ) : (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-emerald-600 text-white text-[10px] font-extrabold">
                            FREE
                          </span>
                        )}

                        {isVerifiedClean ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-700 text-[10px] font-bold">
                            <ShieldCheck className="w-2.5 h-2.5" />
                            <span>Verified Clean</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-50 border border-amber-200 text-amber-800 text-[10px] font-bold">
                            <AlertCircle className="w-2.5 h-2.5" />
                            <span>Paused</span>
                          </span>
                        )}
                      </div>

                      {/* Short 2-Line Description */}
                      <p className="text-xs text-slate-600 line-clamp-2 leading-relaxed">
                        {project.short_description ||
                          project.description ||
                          'Explore detailed release notes, screenshots, and verified application downloads.'}
                      </p>
                    </div>

                    {/* Full-width Action Link */}
                    <div className="pt-3 border-t border-slate-100">
                      <Link
                        href={`/projects/${project.slug}`}
                        className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition-colors shadow-2xs"
                      >
                        <span>View Details &amp; Download</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </Link>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* 5. TUTORIAL CATEGORIES */}
      <section className="py-12 sm:py-16 bg-white">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-8 sm:mb-10">
            <h2 className="text-2xl font-extrabold text-slate-900 tracking-tight">
              Explore by Topic
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 mt-2">
              Dive deep into specific ecosystems from Android native apps to Google AdMob revenue optimization.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {activeCategories.map((cat: any) => (
              <Link
                key={cat.id}
                href={`/tutorials?category=${cat.slug}`}
                className="p-5 rounded-2xl bg-slate-50/70 border border-slate-200 hover:bg-white hover:border-indigo-300 hover:shadow-md transition-all flex items-start gap-4 group"
              >
                <div className="w-10 h-10 rounded-xl bg-indigo-50 border border-indigo-200 text-indigo-600 flex items-center justify-center shrink-0 group-hover:scale-110 transition-transform">
                  <Compass className="w-5 h-5" />
                </div>
                <div className="space-y-1 min-w-0">
                  <h3 className="text-sm font-bold text-slate-900 group-hover:text-indigo-600 transition-colors">
                    {cat.name}
                  </h3>
                  <p className="text-xs text-slate-600 line-clamp-2 leading-relaxed">
                    {cat.description || 'Comprehensive video guides and source code tutorials.'}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* 6. ABOUT SUMMARY / CTA */}
      <section className="py-12 sm:py-16 bg-slate-50 border-t border-slate-200">
        <div className="max-w-5xl mx-auto px-3 sm:px-6 lg:px-8 text-center space-y-5 sm:space-y-6">
          <Badge variant="gradient" size="md">
            Let&apos;s Collaborate
          </Badge>
          <h2 className="text-2xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">
            Need high-performance mobile apps or technical consulting?
          </h2>
          <p className="text-slate-600 text-xs sm:text-base max-w-2xl mx-auto leading-relaxed">
            Whether you want to build a new Android or Flutter app from scratch, integrate Google AdMob monetization strategies, or collaborate on developer content, I&apos;d love to chat.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 sm:gap-4 pt-2">
            <Link href="/contact" className="w-full sm:w-auto">
              <Button
                size="lg"
                variant="primary"
                leftIcon={<Mail className="w-4 h-4" />}
                className="w-full sm:w-auto"
              >
                Send a Message
              </Button>
            </Link>
            <Link href="/about" className="w-full sm:w-auto">
              <Button size="lg" variant="outline" className="w-full sm:w-auto">
                Read Full Bio &amp; Journey
              </Button>
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
