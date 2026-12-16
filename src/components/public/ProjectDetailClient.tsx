'use client';

import React, { useState, useRef, useEffect } from 'react';
import Link from 'next/link';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Project, ProjectVersion } from '@/types/database';
import { normalizeMarkdown } from '@/lib/utils/markdown';
import { formatDate } from '@/lib/utils/reading-time';
import {
  ChevronRight,
  ChevronDown,
  ChevronUp,
  ChevronLeft,
  Download,
  ExternalLink,
  Smartphone,
  HardDrive,
  ShieldCheck,
  Zap,
  Sparkles,
  Info,
  CheckCircle2,
  X,
  Share2,
  Tag,
  Cpu,
  Lock,
  ShoppingCart,
  Clock,
  Star,
  AlertCircle,
  User,
  Package,
  Layers,
  Calendar,
  ZoomIn,
} from 'lucide-react';
import { GitHubIcon } from '@/components/ui/Icons';

export function ProjectMarkdown({ content }: { content: string }) {
  if (!content) return null;
  const clean = normalizeMarkdown(content);

  return (
    <div className="w-full min-w-0 text-slate-700 leading-relaxed break-words">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          h1: ({ children }) => (
            <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 mt-5 mb-2.5 pb-2 border-b border-slate-200 tracking-tight">
              {children}
            </h1>
          ),
          h2: ({ children }) => (
            <h2 className="text-lg sm:text-xl font-bold text-slate-900 mt-5 mb-2 tracking-tight">
              {children}
            </h2>
          ),
          h3: ({ children }) => (
            <h3 className="text-base sm:text-lg font-bold text-slate-800 mt-4 mb-1.5 tracking-tight">
              {children}
            </h3>
          ),
          h4: ({ children }) => (
            <h4 className="text-sm sm:text-base font-bold text-slate-800 mt-3 mb-1">
              {children}
            </h4>
          ),
          p: ({ children }) => (
            <p className="text-xs sm:text-sm text-slate-700 leading-relaxed mb-3 break-words">
              {children}
            </p>
          ),
          ul: ({ children }) => (
            <ul className="list-disc pl-5 space-y-1.5 text-xs sm:text-sm text-slate-700 mb-3.5">
              {children}
            </ul>
          ),
          ol: ({ children }) => (
            <ol className="list-decimal pl-5 space-y-1.5 text-xs sm:text-sm text-slate-700 mb-3.5">
              {children}
            </ol>
          ),
          li: ({ children }) => <li className="leading-relaxed break-words">{children}</li>,
          strong: ({ children }) => (
            <strong className="font-semibold text-slate-900">{children}</strong>
          ),
          em: ({ children }) => <em className="italic text-slate-700">{children}</em>,
          a: ({ href, children }) => (
            <a
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              className="text-indigo-600 hover:underline font-medium break-all"
            >
              {children}
            </a>
          ),
          blockquote: ({ children }) => (
            <blockquote className="border-l-4 border-indigo-500 bg-indigo-50/50 pl-4 pr-3 py-2 my-3 rounded-r-xl text-xs sm:text-sm text-slate-700 italic">
              {children}
            </blockquote>
          ),
          hr: () => <hr className="my-4 border-slate-200" />,
          table: ({ children }) => (
            <div className="overflow-x-auto my-3 rounded-xl border border-slate-200">
              <table className="w-full text-left text-xs border-collapse">{children}</table>
            </div>
          ),
          thead: ({ children }) => <thead className="bg-slate-100">{children}</thead>,
          th: ({ children }) => (
            <th className="font-bold text-slate-900 px-3 py-2 border-b border-slate-200 whitespace-nowrap">
              {children}
            </th>
          ),
          td: ({ children }) => (
            <td className="px-3 py-2 border-b border-slate-100 text-slate-700">{children}</td>
          ),
          pre: ({ children }) => (
            <pre className="bg-slate-900 text-slate-100 p-3.5 rounded-xl overflow-x-auto text-xs font-mono my-3 leading-relaxed [&_code]:bg-transparent [&_code]:text-slate-100 [&_code]:p-0 [&_code]:rounded-none">
              {children}
            </pre>
          ),
          code: ({ children }) => (
            <code className="bg-slate-100 text-indigo-700 px-1.5 py-0.5 rounded text-xs font-mono break-all">
              {children}
            </code>
          ),
        }}
      >
        {clean}
      </ReactMarkdown>
    </div>
  );
}

interface ProjectDetailClientProps {
  project: Project;
  versions: ProjectVersion[];
  isAuthenticated?: boolean;
  purchasedVersionIds?: string[];
  pendingVersionIds?: string[];
}

export function ProjectDetailClient({
  project,
  versions,
  purchasedVersionIds = [],
  pendingVersionIds = [],
}: ProjectDetailClientProps) {
  const [modInfoOpen, setModInfoOpen] = useState(true);
  const [activeLightboxIndex, setActiveLightboxIndex] = useState<number | null>(null);
  const [activeSlideIndex, setActiveSlideIndex] = useState(0);
  const [copiedLink, setCopiedLink] = useState(false);
  const carouselRef = useRef<HTMLDivElement>(null);

  const iconImage =
    project.icon_url ||
    project.thumbnail_url ||
    'https://images.unsplash.com/photo-1607252650355-f7fd0460ccdb?auto=format&fit=crop&q=80&w=300';
  const bannerImage =
    project.banner_url ||
    project.thumbnail_url ||
    'https://images.unsplash.com/photo-1551288049-bebda4e38f71?auto=format&fit=crop&q=80&w=1400';

  const screenshots =
    project.screenshots && project.screenshots.length > 0
      ? project.screenshots
      : project.banner_url
      ? [bannerImage]
      : [];

  const isMod = Boolean(project.is_mod || project.mod_info);
  const downloadsDisabled = project.downloads_enabled === false;

  const hasAnyPaid = versions.some((v) => v.pricing_type === 'paid' && Number(v.price || 0) > 0);
  const hasAnyFree = versions.some((v) => v.pricing_type !== 'paid' || Number(v.price || 0) <= 0);
  const projectIsPaidFallback =
    versions.length === 0 && project.pricing_type === 'paid' && Number(project.price || 0) > 0;

  const primaryVersion =
    versions.find((v) => v.is_latest) || (versions.length > 0 ? versions[0] : null);

  const handleShare = () => {
    if (typeof window !== 'undefined') {
      navigator.clipboard.writeText(window.location.href);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2500);
    }
  };

  const scrollToDownloads = (e?: React.MouseEvent) => {
    if (e) e.preventDefault();
    const elem = document.getElementById('downloads');
    if (elem) {
      elem.scrollIntoView({ behavior: 'smooth' });
    }
  };

  // Carousel scroll tracking & navigation
  const handleCarouselScroll = () => {
    const el = carouselRef.current;
    if (!el || screenshots.length <= 1) return;
    const maxScroll = el.scrollWidth - el.clientWidth;
    if (maxScroll <= 0) return;
    const ratio = el.scrollLeft / maxScroll;
    const idx = Math.round(ratio * (screenshots.length - 1));
    setActiveSlideIndex(Math.max(0, Math.min(screenshots.length - 1, idx)));
  };

  const scrollToSlide = (idx: number) => {
    const el = carouselRef.current;
    if (!el) return;
    const clamped = Math.max(0, Math.min(screenshots.length - 1, idx));
    const child = el.children[clamped] as HTMLElement | undefined;
    if (child) {
      el.scrollTo({
        left: child.offsetLeft - el.offsetLeft,
        behavior: 'smooth',
      });
    }
    setActiveSlideIndex(clamped);
  };

  // Lightbox keyboard navigation
  useEffect(() => {
    if (activeLightboxIndex === null) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setActiveLightboxIndex(null);
      if (e.key === 'ArrowRight') {
        setActiveLightboxIndex((prev) =>
          prev === null ? null : (prev + 1) % screenshots.length
        );
      }
      if (e.key === 'ArrowLeft') {
        setActiveLightboxIndex((prev) =>
          prev === null ? null : (prev - 1 + screenshots.length) % screenshots.length
        );
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeLightboxIndex, screenshots.length]);

  // Determine Primary Full-Width Download CTA
  const renderPrimaryCta = () => {
    const sizeLabel = primaryVersion?.file_size || project.app_size || 'APK';

    if (downloadsDisabled) {
      return (
        <div className="w-full py-3.5 px-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 font-bold text-sm flex items-center justify-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>Downloads Temporarily Paused</span>
        </div>
      );
    }

    if (primaryVersion) {
      const pvPrice = Number(primaryVersion.price || 0);
      const pvIsPaid = primaryVersion.pricing_type === 'paid' && pvPrice > 0;
      const pvPurchased = purchasedVersionIds.includes(primaryVersion.id);
      const pvPending = pendingVersionIds.includes(primaryVersion.id);

      if (primaryVersion.downloads_enabled === false) {
        return (
          <button
            type="button"
            onClick={scrollToDownloads}
            className="w-full py-3.5 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-sm shadow-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <Download className="w-4 h-4 shrink-0" />
            <span>View Available Versions ({versions.length})</span>
          </button>
        );
      }

      if (!pvIsPaid) {
        return (
          <a
            href={`/api/projects/download?versionId=${encodeURIComponent(primaryVersion.id)}`}
            className="w-full py-3.5 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-sm shadow-sm flex items-center justify-center gap-2 transition-all"
          >
            <Download className="w-4 h-4 shrink-0" />
            <span>Download ({sizeLabel})</span>
          </a>
        );
      }

      if (pvPurchased) {
        return (
          <a
            href={`/api/projects/download?versionId=${encodeURIComponent(primaryVersion.id)}`}
            className="w-full py-3.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm shadow-sm flex items-center justify-center gap-2 transition-all"
          >
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>Purchased • Download ({sizeLabel})</span>
          </a>
        );
      }

      if (pvPending) {
        return (
          <Link
            href="/profile#purchases"
            className="w-full py-3.5 px-4 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-300 font-bold text-sm flex items-center justify-center gap-2 transition-all"
          >
            <Clock className="w-4 h-4 shrink-0 text-amber-600" />
            <span>Pending Verification</span>
          </Link>
        );
      }

      return (
        <Link
          href={`/projects/${project.slug}/checkout?version=${encodeURIComponent(
            primaryVersion.id
          )}`}
          className="w-full py-3.5 px-4 rounded-xl bg-gradient-to-r from-orange-500 to-purple-600 hover:from-orange-600 hover:to-purple-700 text-white font-bold text-sm shadow-sm flex items-center justify-center gap-2 transition-all"
        >
          <ShoppingCart className="w-4 h-4 shrink-0" />
          <span>
            Buy Now • ₹{pvPrice} ({sizeLabel})
          </span>
        </Link>
      );
    }

    if (project.demo_url && !projectIsPaidFallback) {
      return (
        <a
          href={project.demo_url}
          target="_blank"
          rel="noopener noreferrer"
          className="w-full py-3.5 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-sm shadow-sm flex items-center justify-center gap-2 transition-all"
        >
          <Download className="w-4 h-4 shrink-0" />
          <span>Download ({sizeLabel})</span>
        </a>
      );
    }

    return (
      <button
        type="button"
        onClick={scrollToDownloads}
        className="w-full py-3.5 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-sm shadow-sm flex items-center justify-center gap-2 transition-all cursor-pointer"
      >
        <Download className="w-4 h-4 shrink-0" />
        <span>Download ({sizeLabel})</span>
      </button>
    );
  };

  // Striped App Info Rows
  const infoRows = [
    {
      label: 'App Name',
      value: project.title,
      icon: Smartphone,
      valueClass: 'font-bold text-slate-900',
    },
    {
      label: 'Developer',
      value: project.publisher || 'Kartik Sharma',
      icon: User,
      valueClass: 'font-semibold text-slate-800',
    },
    {
      label: 'Package',
      value: project.package_name || '—',
      icon: Package,
      valueClass: 'font-mono text-xs text-slate-700 break-all',
    },
    {
      label: 'Category',
      value: project.category || 'Android Apps',
      icon: Tag,
      valueClass: 'font-semibold text-indigo-600',
    },
    {
      label: 'Size',
      value: project.app_size || primaryVersion?.file_size || '—',
      icon: HardDrive,
      valueClass: 'font-mono font-bold text-slate-900',
    },
    {
      label: 'Latest Version',
      value: project.latest_version || primaryVersion?.version_number || 'v1.0.0',
      icon: Layers,
      valueClass: 'font-mono font-bold text-indigo-600',
    },
    {
      label: 'Last Updated',
      value: formatDate(project.updated_at),
      icon: Calendar,
      valueClass: 'text-slate-700 font-medium',
    },
    {
      label: 'Security',
      value: downloadsDisabled ? 'Downloads Paused' : 'Verified Clean',
      icon: ShieldCheck,
      valueClass: downloadsDisabled
        ? 'font-bold text-amber-700'
        : 'font-bold text-emerald-700',
      isSecurity: true,
    },
  ];

  return (
    <div className="w-full max-w-3xl mx-auto px-3 sm:px-6 py-5 sm:py-8 space-y-5 sm:space-y-6 overflow-x-hidden">
      {/* 1. Compact Breadcrumb Bar */}
      <nav className="flex items-center gap-1.5 text-xs text-slate-500 overflow-x-auto whitespace-nowrap pb-1">
        <Link href="/" className="hover:text-indigo-600 transition-colors shrink-0">
          Home
        </Link>
        <ChevronRight className="w-3.5 h-3.5 shrink-0 text-slate-400" />
        <Link href="/projects" className="hover:text-indigo-600 transition-colors shrink-0">
          Projects &amp; Apps
        </Link>
        <ChevronRight className="w-3.5 h-3.5 shrink-0 text-slate-400" />
        <span className="text-slate-900 font-semibold truncate">{project.title}</span>
      </nav>

      {/* 2. Modyolo-Style Top App Card */}
      <section className="rounded-2xl bg-white border border-slate-200 shadow-sm p-4 sm:p-6 space-y-4">
        {/* App Header Row: Rounded-square Icon + Title/Version/Pills */}
        <div className="flex items-start gap-3.5 sm:gap-4">
          <div className="w-20 h-20 rounded-2xl overflow-hidden bg-slate-100 border border-slate-200 shadow-xs shrink-0 p-0.5">
            <img
              src={iconImage}
              alt={project.title}
              className="w-full h-full object-cover rounded-[14px]"
            />
          </div>

          <div className="min-w-0 flex-1 space-y-1.5">
            <h1 className="text-lg sm:text-2xl font-extrabold text-slate-900 tracking-tight leading-snug break-words">
              {project.title}{' '}
              {project.latest_version && (
                <span className="text-indigo-600 font-bold">{project.latest_version}</span>
              )}{' '}
              {isMod ? 'MOD APK' : ''}{' '}
              <span className="text-xs sm:text-sm font-semibold text-emerald-700 align-middle">
                ({downloadsDisabled ? 'Paused' : 'Verified Clean'})
              </span>
            </h1>

            <p className="text-xs text-slate-500">
              Updated {formatDate(project.updated_at)} • By{' '}
              <span className="font-semibold text-slate-700">
                {project.publisher || 'Kartik Sharma'}
              </span>
            </p>

            {/* Compact Inline Status Pills */}
            <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 text-slate-700 border border-slate-200">
                <Smartphone className="w-3 h-3 text-slate-500 shrink-0" />
                <span>{project.platform || 'Android'}</span>
              </span>

              {hasAnyPaid && hasAnyFree ? (
                <span className="inline-flex items-center overflow-hidden rounded-full text-[10px] font-extrabold uppercase tracking-wider border border-purple-300">
                  <span className="bg-emerald-600 text-white px-2 py-0.5">FREE</span>
                  <span className="bg-gradient-to-r from-orange-500 to-purple-600 text-white px-2 py-0.5">
                    + PAID
                  </span>
                </span>
              ) : hasAnyPaid || projectIsPaidFallback ? (
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-gradient-to-r from-orange-500 to-purple-600 text-white uppercase tracking-wider">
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
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-600 text-white uppercase tracking-wider">
                  <Star className="w-2.5 h-2.5 fill-white" />
                  FEATURED
                </span>
              )}

              {!downloadsDisabled && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                  <ShieldCheck className="w-3 h-3 text-emerald-600 shrink-0" />
                  Verified Clean
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Short Summary Callout Box */}
        {(project.short_description || project.description) && (
          <div className="p-3.5 sm:p-4 rounded-xl bg-slate-100 border border-slate-200/80 text-xs sm:text-sm text-slate-700 leading-relaxed break-words">
            {project.short_description || project.description}
          </div>
        )}

        {/* Download & Action Buttons */}
        <div className="space-y-2.5 pt-1">
          {renderPrimaryCta()}

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={handleShare}
              className="w-full py-2.5 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-200 font-semibold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              <Share2 className="w-3.5 h-3.5 text-slate-600 shrink-0" />
              <span>{copiedLink ? 'Link Copied!' : 'Share'}</span>
            </button>

            <button
              type="button"
              onClick={scrollToDownloads}
              className="w-full py-2.5 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-200 font-semibold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              <Layers className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
              <span>View Downloads ({versions.length})</span>
            </button>
          </div>
        </div>
      </section>

      {/* 3. Modyolo-Style Striped App Info Table */}
      <section className="rounded-2xl bg-white border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-4 sm:px-6 py-3.5 border-b border-slate-200 flex items-center justify-between bg-white">
          <h2 className="text-sm sm:text-base font-extrabold text-slate-900 flex items-center gap-2">
            <Info className="w-4 h-4 text-indigo-600 shrink-0" />
            <span>Application Information</span>
          </h2>
          {project.original_url && (
            <a
              href={project.original_url}
              target="_blank"
              rel="noopener noreferrer"
              className="text-xs font-semibold text-indigo-600 hover:underline inline-flex items-center gap-1 shrink-0"
            >
              <span>Official Page</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          )}
        </div>

        <div className="divide-y divide-slate-200/70">
          {infoRows.map((row) => {
            const Icon = row.icon;
            return (
              <div
                key={row.label}
                className="px-4 sm:px-6 py-3 grid grid-cols-12 gap-2 items-center odd:bg-slate-50 even:bg-white text-xs sm:text-sm"
              >
                <div className="col-span-5 sm:col-span-4 flex items-center gap-2 text-slate-500 font-medium min-w-0">
                  <Icon className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <span className="truncate">{row.label}</span>
                </div>
                <div className={`col-span-7 sm:col-span-8 text-right min-w-0 ${row.valueClass}`}>
                  {row.isSecurity ? (
                    <span className="inline-flex items-center gap-1 justify-end">
                      <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                      <span>{row.value}</span>
                    </span>
                  ) : (
                    row.value
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 4. Horizontal Swipeable Screenshot Slider (Carousel) */}
      {screenshots.length > 0 && (
        <section className="p-4 sm:p-6 rounded-2xl bg-white border border-slate-200 shadow-sm space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm sm:text-base font-extrabold text-slate-900 tracking-tight">
                Screenshots &amp; App Previews
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Swipe horizontally or tap any image to zoom full-screen.
              </p>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {screenshots.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={() => scrollToSlide(activeSlideIndex - 1)}
                    disabled={activeSlideIndex === 0}
                    className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 disabled:opacity-40 transition-colors cursor-pointer"
                    aria-label="Previous screenshot"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => scrollToSlide(activeSlideIndex + 1)}
                    disabled={activeSlideIndex === screenshots.length - 1}
                    className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 disabled:opacity-40 transition-colors cursor-pointer"
                    aria-label="Next screenshot"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </>
              )}
              <span className="text-[11px] font-mono font-semibold text-slate-400 ml-1">
                {activeSlideIndex + 1}/{screenshots.length}
              </span>
            </div>
          </div>

          {/* Horizontal Scroll Track */}
          <div
            ref={carouselRef}
            onScroll={handleCarouselScroll}
            className="flex gap-3 overflow-x-auto snap-x snap-mandatory scroll-smooth pb-2"
          >
            {screenshots.map((imgUrl, i) => (
              <button
                key={i}
                type="button"
                onClick={() => setActiveLightboxIndex(i)}
                className="h-56 sm:h-64 w-auto max-w-[85vw] shrink-0 snap-start rounded-xl overflow-hidden border border-slate-200 bg-slate-100 group relative cursor-pointer"
                aria-label={`Open screenshot ${i + 1}`}
              >
                <img
                  src={imgUrl}
                  alt={`${project.title} screenshot ${i + 1}`}
                  className="h-full w-auto object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                  loading="lazy"
                />
                <div className="absolute inset-0 bg-slate-900/25 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-900/80 text-white text-xs font-semibold backdrop-blur-xs">
                    <ZoomIn className="w-3.5 h-3.5" />
                    <span>Zoom</span>
                  </span>
                </div>
              </button>
            ))}
          </div>

          {/* Pagination Dots */}
          {screenshots.length > 1 && (
            <div className="flex items-center justify-center gap-1.5 pt-1">
              {screenshots.map((_, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => scrollToSlide(i)}
                  className={`h-1.5 rounded-full transition-all cursor-pointer ${
                    activeSlideIndex === i ? 'w-5 bg-indigo-600' : 'w-1.5 bg-slate-300 hover:bg-slate-400'
                  }`}
                  aria-label={`Go to screenshot ${i + 1}`}
                />
              ))}
            </div>
          )}
        </section>
      )}

      {/* 5. Collapsible MOD Information */}
      {project.mod_info && (
        <section className="rounded-2xl bg-white border border-emerald-200 overflow-hidden shadow-sm">
          <button
            type="button"
            onClick={() => setModInfoOpen(!modInfoOpen)}
            className="w-full p-4 sm:p-5 bg-emerald-50/70 flex items-center justify-between gap-3 text-left cursor-pointer hover:bg-emerald-50 transition-colors"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
                <Zap className="w-4 h-4 fill-white" />
              </div>
              <div className="min-w-0">
                <h2 className="text-sm sm:text-base font-extrabold text-slate-900 flex flex-wrap items-center gap-2">
                  <span>MOD Information</span>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 uppercase">
                    Active
                  </span>
                </h2>
                <p className="text-xs text-slate-500 mt-0.5 truncate">
                  Unlocked features and modifications in this release
                </p>
              </div>
            </div>
            <div className="p-1.5 rounded-lg bg-white border border-emerald-200 text-emerald-700 shrink-0">
              {modInfoOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            </div>
          </button>

          {modInfoOpen && (
            <div className="p-4 sm:p-5 bg-white border-t border-emerald-100">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {project.mod_info
                  .split('\n')
                  .filter(Boolean)
                  .map((line, idx) => (
                    <div
                      key={idx}
                      className="flex items-start gap-2 p-2.5 rounded-xl bg-emerald-50/40 border border-emerald-100 text-xs font-semibold text-slate-800 break-words"
                    >
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                      <span>{line.replace(/^\d+[\.\)]\s*/, '')}</span>
                    </div>
                  ))}
              </div>
            </div>
          )}
        </section>
      )}

      {/* 6. What's New Section */}
      {project.whats_new && (
        <section className="p-4 sm:p-6 rounded-2xl bg-white border border-slate-200 shadow-sm space-y-2.5">
          <div className="flex items-center gap-2 text-indigo-600">
            <Sparkles className="w-4 h-4 shrink-0" />
            <h2 className="text-xs sm:text-sm font-extrabold uppercase tracking-wider font-mono">
              What&apos;s New in {project.latest_version || 'Latest Version'}
            </h2>
          </div>
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/70 text-xs text-slate-700 leading-relaxed whitespace-pre-line break-words">
            {project.whats_new}
          </div>
        </section>
      )}

      {/* 7. Core Features & Full Description (Rendered via react-markdown + remark-gfm) */}
      {project.content && (
        <section className="p-4 sm:p-6 rounded-2xl bg-white border border-slate-200 shadow-sm space-y-3 overflow-hidden">
          <h2 className="text-base sm:text-lg font-extrabold text-slate-900 tracking-tight border-b border-slate-100 pb-2.5">
            Core Features &amp; Overview
          </h2>
          <ProjectMarkdown content={project.content} />
        </section>
      )}

      {/* 8. Available Versions & Downloads Section */}
      <section
        id="downloads"
        className="p-4 sm:p-6 rounded-2xl bg-white border border-indigo-200 shadow-sm space-y-4 scroll-mt-24"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3.5">
          <div>
            <div className="inline-flex items-center gap-1.5 text-[11px] font-mono uppercase font-bold text-indigo-600">
              <Download className="w-3.5 h-3.5" />
              <span>Available Releases</span>
            </div>
            <h2 className="text-base sm:text-xl font-extrabold text-slate-900 tracking-tight mt-0.5">
              Versions &amp; Downloads ({versions.length})
            </h2>
          </div>

          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 text-[11px] font-semibold self-start sm:self-auto">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
            <span>Verified &amp; Secured</span>
          </div>
        </div>

        {downloadsDisabled ? (
          <div className="p-6 rounded-xl bg-amber-50 border border-amber-200 text-center space-y-1.5">
            <AlertCircle className="w-7 h-7 text-amber-600 mx-auto" />
            <h3 className="text-sm font-bold text-amber-950">Downloads Temporarily Disabled</h3>
            <p className="text-xs text-amber-800">
              The administrator has temporarily paused downloads for this application.
            </p>
          </div>
        ) : versions.length === 0 ? (
          <div className="p-6 rounded-xl bg-slate-50 border border-dashed border-slate-200 text-center space-y-1.5">
            <Info className="w-7 h-7 text-slate-400 mx-auto" />
            <h3 className="text-sm font-bold text-slate-800">No version packages added yet</h3>
            <p className="text-xs text-slate-500">
              Check back soon or use the primary download link above if available.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {versions.map((ver) => {
              const isModVer = ver.version_type === 'MOD';
              const isOriginal = ver.version_type === 'Original';
              const isBeta = ver.version_type === 'Beta';
              const verPrice = Number(ver.price || 0);
              const isPaidVer = ver.pricing_type === 'paid' && verPrice > 0;
              const isPurchased = purchasedVersionIds.includes(ver.id);
              const isPendingVerify = pendingVersionIds.includes(ver.id);
              const verDisabled = ver.downloads_enabled === false;

              return (
                <div
                  key={ver.id}
                  className={`p-4 rounded-xl border transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3.5 ${
                    ver.is_latest
                      ? 'bg-indigo-50/40 border-indigo-200'
                      : 'bg-slate-50/60 border-slate-200'
                  }`}
                >
                  <div className="space-y-1.5 flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-extrabold text-sm text-slate-900 break-words">
                        {ver.version_name}
                      </span>

                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                          isModVer
                            ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                            : isOriginal
                            ? 'bg-sky-100 text-sky-800 border border-sky-200'
                            : isBeta
                            ? 'bg-amber-100 text-amber-800 border border-amber-200'
                            : 'bg-slate-200 text-slate-700'
                        }`}
                      >
                        {ver.version_type}
                      </span>

                      {isPaidVer ? (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-gradient-to-r from-orange-500 to-purple-600 text-white uppercase">
                          PAID • ₹{verPrice}
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-50 text-emerald-700 border border-emerald-200 uppercase">
                          FREE
                        </span>
                      )}

                      {ver.is_latest && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-600 text-white">
                          LATEST
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] text-slate-600 font-mono">
                      <span className="flex items-center gap-1">
                        <HardDrive className="w-3 h-3 text-slate-400 shrink-0" />
                        <span>{ver.file_size}</span>
                      </span>
                      <span className="text-slate-300">•</span>
                      <span className="flex items-center gap-1">
                        <Cpu className="w-3 h-3 text-slate-400 shrink-0" />
                        <span>{ver.architecture}</span>
                      </span>
                      <span className="text-slate-300">•</span>
                      <span className="flex items-center gap-1">
                        <Lock className="w-3 h-3 text-slate-400 shrink-0" />
                        <span>{ver.root_requirement}</span>
                      </span>
                      {ver.release_date && (
                        <>
                          <span className="text-slate-300">•</span>
                          <span className="text-slate-500 font-sans">{ver.release_date}</span>
                        </>
                      )}
                    </div>

                    {ver.changelog && (
                      <p className="text-xs text-slate-600 leading-relaxed break-words">
                        {ver.changelog}
                      </p>
                    )}
                  </div>

                  <div className="shrink-0">
                    {verDisabled ? (
                      <span className="inline-flex items-center justify-center w-full sm:w-auto px-4 py-2.5 rounded-xl bg-slate-100 text-slate-500 text-xs font-semibold border border-slate-200">
                        Unavailable
                      </span>
                    ) : !isPaidVer ? (
                      <a
                        href={`/api/projects/download?versionId=${encodeURIComponent(ver.id)}`}
                        className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs shadow-2xs transition-all"
                      >
                        <Download className="w-3.5 h-3.5 shrink-0" />
                        <span>Free Download</span>
                      </a>
                    ) : isPurchased ? (
                      <a
                        href={`/api/projects/download?versionId=${encodeURIComponent(ver.id)}`}
                        className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-2xs transition-all"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                        <span>Purchased • Download Now</span>
                      </a>
                    ) : isPendingVerify ? (
                      <Link
                        href="/profile#purchases"
                        className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-300 font-bold text-xs transition-all"
                      >
                        <Clock className="w-3.5 h-3.5 shrink-0 text-amber-600" />
                        <span>Pending Verification</span>
                      </Link>
                    ) : (
                      <Link
                        href={`/projects/${project.slug}/checkout?version=${encodeURIComponent(
                          ver.id
                        )}`}
                        className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-gradient-to-r from-orange-500 to-purple-600 hover:from-orange-600 hover:to-purple-700 text-white font-bold text-xs shadow-2xs transition-all"
                      >
                        <ShoppingCart className="w-3.5 h-3.5 shrink-0" />
                        <span>Buy Now • ₹{verPrice}</span>
                      </Link>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* 9. Technologies & External Links Footer Card */}
      {((project.technologies && project.technologies.length > 0) ||
        project.github_url ||
        project.demo_url) && (
        <section className="p-4 sm:p-6 rounded-2xl bg-white border border-slate-200 shadow-sm space-y-4">
          {project.technologies && project.technologies.length > 0 && (
            <div className="space-y-2">
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 font-mono flex items-center gap-1.5">
                <Tag className="w-3.5 h-3.5 text-indigo-600" />
                <span>Technologies Used</span>
              </h3>
              <div className="flex flex-wrap gap-1.5">
                {project.technologies.map((tech, i) => (
                  <span
                    key={i}
                    className="px-2.5 py-1 rounded-lg bg-slate-50 text-slate-700 border border-slate-200 text-xs font-semibold"
                  >
                    {tech}
                  </span>
                ))}
              </div>
            </div>
          )}

          {(project.github_url || project.demo_url) && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
              {project.github_url && (
                <a
                  href={project.github_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-between p-3 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-800 text-xs font-semibold transition-colors"
                >
                  <span className="flex items-center gap-2">
                    <GitHubIcon className="w-4 h-4 shrink-0" />
                    <span>GitHub Repository</span>
                  </span>
                  <ExternalLink className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                </a>
              )}
              {project.demo_url && (
                <a
                  href={project.demo_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-between p-3 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-800 text-xs font-semibold transition-colors"
                >
                  <span className="flex items-center gap-2">
                    <ExternalLink className="w-4 h-4 text-indigo-600 shrink-0" />
                    <span>Direct / Mirror Link</span>
                  </span>
                  <ExternalLink className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                </a>
              )}
            </div>
          )}
        </section>
      )}

      {/* Tap-to-Zoom Fullscreen Lightbox Modal */}
      {activeLightboxIndex !== null && (
        <div
          className="fixed inset-0 z-50 bg-black/92 backdrop-blur-md flex items-center justify-center p-3 sm:p-6"
          onClick={() => setActiveLightboxIndex(null)}
        >
          <button
            type="button"
            onClick={() => setActiveLightboxIndex(null)}
            className="absolute top-4 right-4 p-2.5 rounded-full bg-white/15 hover:bg-white/25 text-white transition-colors cursor-pointer z-20"
            aria-label="Close Preview"
          >
            <X className="w-6 h-6" />
          </button>

          {screenshots.length > 1 && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setActiveLightboxIndex(
                  (activeLightboxIndex - 1 + screenshots.length) % screenshots.length
                );
              }}
              className="absolute left-2 sm:left-5 p-2.5 sm:p-3 rounded-full bg-white/15 hover:bg-white/25 text-white transition-colors cursor-pointer z-20"
              aria-label="Previous screenshot"
            >
              <ChevronLeft className="w-6 h-6" />
            </button>
          )}

          <div
            className="max-w-4xl max-h-[88vh] flex flex-col items-center px-8 sm:px-14"
            onClick={(e) => e.stopPropagation()}
          >
            <img
              src={screenshots[activeLightboxIndex]}
              alt={`Screenshot ${activeLightboxIndex + 1}`}
              className="max-w-full max-h-[78vh] object-contain rounded-xl shadow-2xl"
            />
            <span className="text-white/80 text-xs mt-3 font-mono">
              {activeLightboxIndex + 1} / {screenshots.length}
            </span>
          </div>

          {screenshots.length > 1 && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setActiveLightboxIndex((activeLightboxIndex + 1) % screenshots.length);
              }}
              className="absolute right-2 sm:right-5 p-2.5 sm:p-3 rounded-full bg-white/15 hover:bg-white/25 text-white transition-colors cursor-pointer z-20"
              aria-label="Next screenshot"
            >
              <ChevronRight className="w-6 h-6" />
            </button>
          )}
        </div>
      )}
    </div>
  );
}
