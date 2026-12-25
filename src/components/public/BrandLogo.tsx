'use client';

import React, { useEffect, useState } from 'react';
import { cn } from '@/lib/utils/cn';
import { BRAND_LOGO_EVENT } from '@/lib/site-branding';

export interface BrandLogoProps {
  variant?: 'navbar' | 'footer' | 'preview';
  initialLogoUrl?: string | null;
  /** Controlled override used by the Admin Panel live preview (skips live fetch/subscription). */
  logoUrlOverride?: string | null;
  className?: string;
}

export function BrandLogo({
  variant = 'navbar',
  initialLogoUrl = null,
  logoUrlOverride,
  className,
}: BrandLogoProps) {
  const isControlled = logoUrlOverride !== undefined;
  const [liveLogoUrl, setLiveLogoUrl] = useState<string | null | undefined>(undefined);
  const [failedUrl, setFailedUrl] = useState<string | null>(null);

  // Listen for instant same-tab updates & fetch fresh logo on mount for live sync on static pages
  useEffect(() => {
    if (isControlled) return;

    let active = true;

    const handleLogoUpdated = (event: Event) => {
      const custom = event as CustomEvent<{ logoUrl?: string | null }>;
      const nextUrl =
        typeof custom.detail?.logoUrl === 'string' && custom.detail.logoUrl.trim().length > 0
          ? custom.detail.logoUrl.trim()
          : null;
      setFailedUrl(null);
      setLiveLogoUrl(nextUrl);
    };

    window.addEventListener(BRAND_LOGO_EVENT, handleLogoUpdated);

    fetch('/api/brand-logo', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data) return;
        const freshUrl =
          typeof data.logoUrl === 'string' && data.logoUrl.trim().length > 0
            ? data.logoUrl.trim()
            : null;
        setLiveLogoUrl(freshUrl);
      })
      .catch(() => {
        // Keep SSR/initial logo or <K/> fallback silently
      });

    return () => {
      active = false;
      window.removeEventListener(BRAND_LOGO_EVENT, handleLogoUpdated);
    };
  }, [isControlled]);

  const activeLogoUrl = isControlled
    ? logoUrlOverride
    : liveLogoUrl !== undefined
      ? liveLogoUrl
      : initialLogoUrl;

  const imgError = Boolean(activeLogoUrl && failedUrl === activeLogoUrl);

  const isNavbar = variant === 'navbar' || variant === 'preview';
  const imageContainerClass = isNavbar
    ? 'w-9 h-9 sm:w-10 sm:h-10 rounded-lg overflow-hidden bg-white border border-slate-200 shadow-sm flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform'
    : 'w-9 h-9 rounded-lg overflow-hidden bg-white border border-slate-200 shadow-sm flex items-center justify-center shrink-0';

  if (activeLogoUrl && !imgError) {
    return (
      <div className={cn(imageContainerClass, className)}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={activeLogoUrl}
          alt="Kartik Sharma Logo"
          decoding="async"
          onError={() => setFailedUrl(activeLogoUrl)}
          className="w-full h-full object-contain"
        />
      </div>
    );
  }

  // Exact default <K/> logo box fallback
  if (isNavbar) {
    return (
      <div
        className={cn(
          'w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-gradient-to-br from-indigo-600 via-sky-600 to-emerald-600 p-0.5 shadow-sm group-hover:scale-105 transition-transform shrink-0',
          className
        )}
      >
        <div className="w-full h-full bg-white rounded-[10px] flex items-center justify-center">
          <span className="font-mono font-black text-indigo-600 text-sm sm:text-base">
            &lt;K/&gt;
          </span>
        </div>
      </div>
    );
  }

  return (
    <div
      className={cn(
        'w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-600 to-sky-600 p-0.5 shadow-sm shrink-0',
        className
      )}
    >
      <div className="w-full h-full bg-white rounded-[10px] flex items-center justify-center font-mono font-bold text-indigo-600 text-sm">
        &lt;K/&gt;
      </div>
    </div>
  );
}
