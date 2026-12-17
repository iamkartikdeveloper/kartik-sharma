'use client';

import React, { useState, useMemo } from 'react';
import Link from 'next/link';
import { Project } from '@/types/database';
import {
  FolderGit2,
  Search,
  ExternalLink,
  Download,
  Sparkles,
  ShieldCheck,
  Smartphone,
  ArrowRight,
  SlidersHorizontal,
  HardDrive,
  Zap,
  CheckCircle2,
  X,
  Star,
} from 'lucide-react';
import { GitHubIcon } from '@/components/ui/Icons';

export interface ProjectWithMeta extends Project {
  has_paid_version?: boolean;
  has_free_version?: boolean;
}

export function ProjectsListClient({ initialProjects }: { initialProjects: ProjectWithMeta[] }) {
  const [projects] = useState<ProjectWithMeta[]>(initialProjects);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedPlatform, setSelectedPlatform] = useState('all');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [pricingFilter, setPricingFilter] = useState<'all' | 'free' | 'paid'>('all');
  const [sortBy, setSortBy] = useState<'featured' | 'newest' | 'name'>('featured');

  const categories = useMemo(() => {
    const set = new Set<string>();
    projects.forEach((p) => {
      if (p.category) set.add(p.category);
    });
    return Array.from(set);
  }, [projects]);

  const filteredProjects = useMemo(() => {
    return projects
      .filter((project) => {
        const query = searchQuery.toLowerCase().trim();
        const matchesSearch =
          !query ||
          project.title.toLowerCase().includes(query) ||
          (project.description && project.description.toLowerCase().includes(query)) ||
          (project.short_description && project.short_description.toLowerCase().includes(query)) ||
          (project.category && project.category.toLowerCase().includes(query)) ||
          (project.publisher && project.publisher.toLowerCase().includes(query)) ||
          (project.package_name && project.package_name.toLowerCase().includes(query)) ||
          (project.technologies && project.technologies.some((t) => t.toLowerCase().includes(query)));

        const matchesPlatform =
          selectedPlatform === 'all' ||
          (project.platform &&
            project.platform.toLowerCase().includes(selectedPlatform.toLowerCase()));

        const matchesCategory =
          selectedCategory === 'all' ||
          (project.category && project.category.toLowerCase() === selectedCategory.toLowerCase());

        const hasPaid =
          Boolean(project.has_paid_version) ||
          (project.pricing_type === 'paid' && Number(project.price || 0) > 0);
        const hasFree =
          Boolean(project.has_free_version) ||
          (project.pricing_type !== 'paid' || Number(project.price || 0) <= 0);

        const matchesPricing =
          pricingFilter === 'all' ||
          (pricingFilter === 'paid' && hasPaid) ||
          (pricingFilter === 'free' && hasFree);

        return matchesSearch && matchesPlatform && matchesCategory && matchesPricing;
      })
      .sort((a, b) => {
        if (sortBy === 'featured') {
          if (a.is_featured === b.is_featured) {
            return new Date(b.created_at || '').getTime() - new Date(a.created_at || '').getTime();
          }
          return a.is_featured ? -1 : 1;
        }
        if (sortBy === 'name') {
          return a.title.localeCompare(b.title);
        }
        return new Date(b.created_at || '').getTime() - new Date(a.created_at || '').getTime();
      });
  }, [projects, searchQuery, selectedPlatform, selectedCategory, pricingFilter, sortBy]);

  return (
    <div className="w-full max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-6 sm:py-10 md:py-14 space-y-6 sm:space-y-10 overflow-x-hidden">
      {/* Header Banner */}
      <div className="relative overflow-hidden rounded-2xl sm:rounded-3xl bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 p-5 sm:p-8 md:p-12 text-white shadow-xl border border-slate-800">
        <div className="absolute top-0 right-0 w-72 sm:w-96 h-72 sm:h-96 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 left-1/3 w-64 sm:w-80 h-64 sm:h-80 bg-sky-500/10 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 max-w-3xl space-y-3 sm:space-y-4">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-500/20 border border-indigo-400/30 text-indigo-300 text-[11px] sm:text-xs font-semibold backdrop-blur-md">
            <Zap className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
            <span>Verified App Marketplace &amp; Software Repository</span>
          </div>

          <h1 className="text-2xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-white leading-tight break-words">
            Developer Apps, MODs &amp; Premium Releases
          </h1>

          <p className="text-slate-300 text-xs sm:text-base leading-relaxed max-w-2xl">
            Explore free open-source tools, custom MOD builds, and premium full-featured releases with multi-version architecture packages and secure instant downloads.
          </p>

          {/* Trust Highlights */}
          <div className="pt-1 flex flex-wrap items-center gap-x-4 gap-y-2 text-[11px] sm:text-xs text-slate-300 font-medium">
            <span className="flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>Verified Clean Builds</span>
            </span>
            <span className="flex items-center gap-1.5">
              <Smartphone className="w-4 h-4 text-sky-400 shrink-0" />
              <span>Multi-Version Releases</span>
            </span>
            <span className="flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-indigo-400 shrink-0" />
              <span>Instant Secure Downloads</span>
            </span>
          </div>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="p-4 sm:p-5 rounded-2xl bg-white border border-slate-200 shadow-sm space-y-4">
        <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
          {/* Search Box */}
          <div className="relative flex-1 min-w-0">
            <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
              <Search className="w-4 h-4" />
            </div>
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search apps by name, package, or features..."
              className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-10 pr-9 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-indigo-600 focus:bg-white transition-all shadow-2xs"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-slate-600"
                aria-label="Clear search"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Pricing Quick Filter + Sort Selector */}
          <div className="flex flex-wrap items-center justify-between md:justify-end gap-2 shrink-0">
            <div className="inline-flex items-center rounded-xl bg-slate-100 p-1 border border-slate-200">
              {(['all', 'free', 'paid'] as const).map((mode) => (
                <button
                  key={mode}
                  onClick={() => setPricingFilter(mode)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold uppercase tracking-wide transition-all cursor-pointer ${
                    pricingFilter === mode
                      ? mode === 'paid'
                        ? 'bg-gradient-to-r from-orange-500 to-purple-600 text-white shadow-2xs'
                        : mode === 'free'
                        ? 'bg-emerald-600 text-white shadow-2xs'
                        : 'bg-white text-slate-900 shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {mode}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1.5">
              <SlidersHorizontal className="w-4 h-4 text-slate-500 hidden sm:block" />
              <select
                value={sortBy}
                onChange={(e: any) => setSortBy(e.target.value)}
                className="px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-700 focus:outline-none focus:border-indigo-600 shadow-2xs cursor-pointer"
                aria-label="Sort projects"
              >
                <option value="featured">Featured First</option>
                <option value="newest">Latest Releases</option>
                <option value="name">Alphabetical</option>
              </select>
            </div>
          </div>
        </div>

        {/* Platform & Category Filters */}
        <div className="pt-3 border-t border-slate-100 flex flex-col gap-3">
          {/* Platform Pills */}
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <span className="text-[11px] font-mono uppercase tracking-wider text-slate-400 font-semibold mr-1">
              Platform:
            </span>
            <button
              onClick={() => setSelectedPlatform('all')}
              className={`px-3 py-1.5 rounded-xl font-semibold transition-all cursor-pointer ${
                selectedPlatform === 'all'
                  ? 'bg-indigo-600 text-white shadow-2xs'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              All
            </button>
            {['Android', 'Windows', 'Web', 'Cross-Platform'].map((plat) => (
              <button
                key={plat}
                onClick={() => setSelectedPlatform(plat.toLowerCase())}
                className={`px-3 py-1.5 rounded-xl font-semibold transition-all cursor-pointer ${
                  selectedPlatform === plat.toLowerCase()
                    ? 'bg-indigo-600 text-white shadow-2xs'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {plat}
              </button>
            ))}
          </div>

          {/* Categories Pill list */}
          {categories.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              <span className="text-[11px] font-mono uppercase tracking-wider text-slate-400 font-semibold mr-1">
                Category:
              </span>
              <button
                onClick={() => setSelectedCategory('all')}
                className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                  selectedCategory === 'all'
                    ? 'bg-slate-800 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                All
              </button>
              {categories.map((cat) => (
                <button
                  key={cat}
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                    selectedCategory === cat
                      ? 'bg-slate-800 text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Projects Grid — 1 col on mobile, 2 on tablet, 3 on desktop */}
      {filteredProjects.length === 0 ? (
        <div className="py-16 sm:py-20 text-center rounded-3xl bg-white border border-slate-200 shadow-sm p-6 sm:p-8 space-y-3">
          <FolderGit2 className="w-12 h-12 text-slate-400 mx-auto" />
          <h3 className="text-lg font-bold text-slate-900">No applications or projects found</h3>
          <p className="text-xs text-slate-500 max-w-sm mx-auto">
            No projects matched your active filters. Try clearing search keywords or switching platforms.
          </p>
          <button
            onClick={() => {
              setSearchQuery('');
              setSelectedPlatform('all');
              setSelectedCategory('all');
              setPricingFilter('all');
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-semibold bg-indigo-50 text-indigo-700 hover:bg-indigo-100 border border-indigo-200 transition-colors cursor-pointer"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
          {filteredProjects.map((project) => {
            const iconImage =
              project.icon_url ||
              project.thumbnail_url ||
              'https://images.unsplash.com/photo-1607252650355-f7fd0460ccdb?auto=format&fit=crop&q=80&w=200';
            const versionTag = project.latest_version || 'v1.0.0';
            const fileSize = project.app_size || '45 MB';
            const platformName = project.platform || 'Android';
            const categoryName = project.category || 'Android Apps';
            const publisherName = project.publisher || 'Kartik Sharma';
            const isMod = Boolean(project.is_mod || project.mod_info);

            // Compute availability from versions (never show prices on main project cards)
            const hasPaid = Boolean(project.has_paid_version);
            const hasFree =
              project.has_free_version !== undefined
                ? Boolean(project.has_free_version)
                : project.pricing_type !== 'paid' || Number(project.price || 0) <= 0;

            return (
              <div
                key={project.id}
                className="group relative rounded-3xl bg-white border border-slate-200 hover:border-indigo-300 hover:shadow-lg transition-all duration-300 flex flex-col justify-between overflow-hidden shadow-xs min-w-0"
              >
                {/* Top Badge Strip — wraps cleanly on 320px screens */}
                <div className="px-4 sm:px-5 pt-4 pb-3 flex flex-wrap items-center justify-between gap-2 border-b border-slate-100">
                  <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 text-slate-700 border border-slate-200">
                      <Smartphone className="w-3 h-3 text-slate-500 shrink-0" />
                      <span>{platformName}</span>
                    </span>
                    <span className="text-[11px] font-semibold text-slate-500 truncate max-w-[120px]">
                      {categoryName}
                    </span>
                  </div>

                  {/* Standardized Badges: FREE (Green), PAID (Purple/Orange), FREE + PAID, MOD (Green), Featured (Blue) */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    {hasFree && hasPaid ? (
                      <span className="inline-flex items-center overflow-hidden rounded-full text-[10px] font-extrabold uppercase tracking-wider shadow-2xs border border-purple-300">
                        <span className="bg-emerald-600 text-white px-2 py-0.5">FREE</span>
                        <span className="bg-gradient-to-r from-orange-500 to-purple-600 text-white px-2 py-0.5">
                          + PAID
                        </span>
                      </span>
                    ) : hasPaid ? (
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-gradient-to-r from-orange-500 to-purple-600 text-white shadow-2xs uppercase tracking-wider">
                        PAID
                      </span>
                    ) : (
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-50 text-emerald-700 border border-emerald-200 uppercase tracking-wider">
                        FREE
                      </span>
                    )}

                    {isMod && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200 uppercase tracking-wider">
                        <Zap className="w-3 h-3 text-emerald-600 fill-emerald-600" />
                        MOD
                      </span>
                    )}

                    {project.is_featured && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-600 text-white shadow-2xs uppercase tracking-wider">
                        <Star className="w-2.5 h-2.5 fill-white" />
                        Featured
                      </span>
                    )}
                  </div>
                </div>

                {/* Main Card Body */}
                <div className="p-4 sm:p-5 flex-1 space-y-3.5 min-w-0">
                  {/* App Icon + Title Header */}
                  <div className="flex items-start gap-3.5 min-w-0">
                    <Link
                      href={`/projects/${project.slug}`}
                      className="shrink-0 relative group-hover:scale-105 transition-transform"
                    >
                      <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl overflow-hidden bg-slate-100 border border-slate-200 shadow-sm p-0.5">
                        <img
                          src={iconImage}
                          alt={project.title}
                          className="w-full h-full object-cover rounded-[14px]"
                          loading="lazy"
                          decoding="async"
                        />
                      </div>
                    </Link>

                    <div className="space-y-1 min-w-0 flex-1">
                      <h3 className="font-bold text-slate-900 text-base leading-snug group-hover:text-indigo-600 transition-colors line-clamp-1 break-words">
                        <Link href={`/projects/${project.slug}`}>{project.title}</Link>
                      </h3>
                      <p className="text-xs text-slate-500 flex items-center gap-1 truncate">
                        <span className="truncate">By {publisherName}</span>
                        <CheckCircle2 className="w-3 h-3 text-indigo-500 shrink-0" />
                      </p>

                      {/* Version & Size Pills */}
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 pt-0.5 font-mono text-[11px] text-slate-600">
                        <span className="font-semibold text-indigo-600 bg-indigo-50 px-1.5 py-0.5 rounded">
                          {versionTag}
                        </span>
                        <span className="text-slate-300">•</span>
                        <span className="flex items-center gap-0.5 text-slate-500">
                          <HardDrive className="w-3 h-3 text-slate-400 shrink-0" />
                          <span>{fileSize}</span>
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Short Description */}
                  <p className="text-xs text-slate-600 line-clamp-2 leading-relaxed break-words">
                    {project.short_description ||
                      project.description ||
                      'Production grade application with complete architecture documentation and source code.'}
                  </p>

                  {/* MOD Information Snippet if available */}
                  {project.mod_info && (
                    <div className="p-2.5 rounded-xl bg-emerald-50/60 border border-emerald-100 text-[11px] text-emerald-800 space-y-0.5">
                      <div className="font-bold flex items-center gap-1 text-[10px] uppercase tracking-wider text-emerald-700">
                        <Sparkles className="w-3 h-3 text-emerald-600 shrink-0" />
                        <span>MOD Info</span>
                      </div>
                      <p className="line-clamp-1 font-medium text-emerald-700">
                        {project.mod_info.replace(/\n/g, ' • ')}
                      </p>
                    </div>
                  )}

                  {/* Tech Tags */}
                  {project.technologies && project.technologies.length > 0 && (
                    <div className="flex flex-wrap gap-1 pt-0.5">
                      {project.technologies.slice(0, 3).map((tech, i) => (
                        <span
                          key={i}
                          className="text-[10px] px-2 py-0.5 rounded-md bg-slate-50 text-slate-600 border border-slate-200 font-medium"
                        >
                          {tech}
                        </span>
                      ))}
                      {project.technologies.length > 3 && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded text-slate-400 font-mono">
                          +{project.technologies.length - 3}
                        </span>
                      )}
                    </div>
                  )}
                </div>

                {/* Card Action Footer — touch-friendly, never shows price */}
                <div className="p-3.5 sm:p-4 bg-slate-50/80 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    {project.github_url && (
                      <a
                        href={project.github_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="p-2.5 rounded-xl bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 transition-colors shadow-2xs"
                        title="GitHub Repository"
                      >
                        <GitHubIcon className="w-4 h-4" />
                      </a>
                    )}
                    {project.original_url && (
                      <a
                        href={project.original_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="p-2.5 rounded-xl bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 transition-colors shadow-2xs"
                        title="Official App Source / Store"
                      >
                        <ExternalLink className="w-4 h-4" />
                      </a>
                    )}
                  </div>

                  <div className="flex items-center gap-2 ml-auto">
                    <Link
                      href={`/projects/${project.slug}`}
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-xs transition-all"
                    >
                      <Download className="w-3.5 h-3.5 shrink-0" />
                      <span>Get App</span>
                    </Link>

                    <Link
                      href={`/projects/${project.slug}`}
                      className="inline-flex items-center justify-center p-2.5 rounded-xl text-slate-500 hover:text-indigo-600 hover:bg-white border border-transparent hover:border-slate-200 transition-colors"
                      title="View App Details"
                      aria-label="View App Details"
                    >
                      <ArrowRight className="w-4 h-4" />
                    </Link>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

