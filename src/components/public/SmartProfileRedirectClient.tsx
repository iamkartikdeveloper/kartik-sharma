'use client';

import React, { useEffect, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import {
  Smartphone,
  Download,
  ExternalLink,
  ShieldCheck,
  Loader2,
  ArrowRight,
  User,
} from 'lucide-react';

interface SmartProfileRedirectClientProps {
  username: string;
  apkDownloadUrl: string;
  projectPagePath: string;
  appVersion?: string | null;
  appSize?: string | null;
}

const emptySubscribe = () => () => {};

export function SmartProfileRedirectClient({
  username,
  apkDownloadUrl,
  projectPagePath,
  appVersion,
  appSize,
}: SmartProfileRedirectClientProps) {
  const [checkingDone, setCheckingDone] = useState(false);

  const guardKey = `ksmods_profile_redirect_${username.toLowerCase()}`;

  const isAndroid = useSyncExternalStore(
    emptySubscribe,
    () => /Android/i.test(navigator.userAgent || ''),
    () => false
  );

  const hasAttemptedBefore = useSyncExternalStore(
    emptySubscribe,
    () => {
      try {
        return sessionStorage.getItem(guardKey) === '1';
      } catch {
        return false;
      }
    },
    () => true
  );

  const checkingApp = isAndroid && !hasAttemptedBefore && !checkingDone;

  const encodedUsername = encodeURIComponent(username);
  const customSchemeUrl = `ksmods://u/${encodedUsername}`;
  const androidIntentUrl = `intent://u/${encodedUsername}#Intent;scheme=ksmods;package=com.kartik.ksstore;S.browser_fallback_url=${encodeURIComponent(
    apkDownloadUrl
  )};end`;

  useEffect(() => {
    if (!isAndroid || hasAttemptedBefore) return;

    try {
      sessionStorage.setItem(guardKey, '1');
    } catch {}

    let movedToBackground = false;

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        movedToBackground = true;
      }
    };

    const handlePageHide = () => {
      movedToBackground = true;
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('pagehide', handlePageHide);

    // Attempt custom scheme once on initial Android load
    window.location.href = customSchemeUrl;

    const fallbackTimer = window.setTimeout(() => {
      if (!movedToBackground && document.visibilityState === 'visible') {
        setCheckingDone(true);
      } else {
        // Ensure returning from background never leaves a stuck spinner
        setCheckingDone(true);
      }
    }, 1500);

    return () => {
      window.clearTimeout(fallbackTimer);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('pagehide', handlePageHide);
    };
  }, [isAndroid, hasAttemptedBefore, guardKey, customSchemeUrl]);

  return (
    <div className="w-full max-w-xl mx-auto px-4 sm:px-6 py-12 sm:py-20">
      <div className="relative overflow-hidden rounded-3xl bg-white border border-slate-200 shadow-sm p-6 sm:p-8 space-y-6">
        {/* Subtle ambient accent matching site light theme */}
        <div className="absolute -top-24 -right-24 w-56 h-56 bg-indigo-100/60 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 -left-24 w-56 h-56 bg-emerald-100/50 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 flex flex-col items-center text-center space-y-4">
          {/* KS MODS Badge */}
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-50 border border-indigo-200 text-indigo-700 text-xs font-bold tracking-wide">
            <Smartphone className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
            <span>KS MODS</span>
            <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold border-l border-indigo-200 pl-2">
              <ShieldCheck className="w-3 h-3 text-emerald-600 shrink-0" />
              <span>Verified</span>
            </span>
          </div>

          {/* Creator Avatar Icon */}
          <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-indigo-600 via-sky-600 to-emerald-500 p-0.5 shadow-sm">
            <div className="w-full h-full rounded-[14px] bg-white flex items-center justify-center text-indigo-600">
              <User className="w-7 h-7" />
            </div>
          </div>

          {/* Heading & Copy */}
          <div className="space-y-2 max-w-md">
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight break-all">
              @{username}
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
              View this creator on KS MODS or download the Android app to open this profile.
            </p>
          </div>

          {checkingApp ? (
            <div className="w-full py-6 px-4 rounded-2xl bg-slate-50 border border-slate-200 flex flex-col items-center justify-center space-y-3">
              <Loader2 className="w-6 h-6 animate-spin text-indigo-600" />
              <p className="text-xs sm:text-sm font-semibold text-slate-700">
                Checking KS MODS app...
              </p>
            </div>
          ) : (
            <div className="w-full space-y-3 pt-1">
              {isAndroid ? (
                <>
                  {/* Primary Android Action: Open in KS MODS App */}
                  <a
                    href={androidIntentUrl}
                    className="w-full inline-flex items-center justify-center gap-2 py-3.5 px-5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold shadow-sm transition-colors"
                  >
                    <ExternalLink className="w-4 h-4 shrink-0" />
                    <span>Open in KS MODS App</span>
                  </a>

                  {/* Secondary Action: Direct Verified APK Download */}
                  <a
                    href={apkDownloadUrl}
                    download
                    className="w-full inline-flex items-center justify-center gap-2 py-3 px-5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-200 text-sm font-bold transition-colors"
                  >
                    <Download className="w-4 h-4 text-indigo-600 shrink-0" />
                    <span>
                      Download KS MODS APK
                      {appVersion ? ` (${appVersion})` : ''}
                    </span>
                  </a>

                  <p className="text-[11px] text-slate-500 leading-relaxed pt-1">
                    Already have KS MODS installed and it didn&apos;t open? Tap{' '}
                    <span className="font-semibold text-slate-700">Open in KS MODS App</span> above
                    to retry directly.
                  </p>
                </>
              ) : (
                <>
                  {/* Non-Android / Desktop Primary Action: Download KS MODS APK */}
                  <a
                    href={apkDownloadUrl}
                    download
                    className="w-full inline-flex items-center justify-center gap-2 py-3.5 px-5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold shadow-sm transition-colors"
                  >
                    <Download className="w-4 h-4 shrink-0" />
                    <span>
                      Download KS MODS APK
                      {appVersion ? ` (${appVersion})` : ''}
                    </span>
                  </a>

                  {/* Secondary Action: Dedicated KS MODS Project Page */}
                  <Link
                    href={projectPagePath}
                    className="w-full inline-flex items-center justify-center gap-2 py-3 px-5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-200 text-sm font-bold transition-colors"
                  >
                    <span>View KS MODS App Details</span>
                    <ArrowRight className="w-4 h-4 text-indigo-600 shrink-0" />
                  </Link>

                  <p className="text-[11px] text-slate-500 leading-relaxed pt-1">
                    Open this link on an Android device with KS MODS installed to jump directly to{' '}
                    <span className="font-mono font-semibold text-slate-700">@{username}</span>.
                  </p>
                </>
              )}
            </div>
          )}

          {/* Footer metadata strip */}
          <div className="w-full pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
            <span className="font-mono">com.kartik.ksstore</span>
            <div className="flex items-center gap-3">
              {appSize && <span>{appSize}</span>}
              <Link
                href={projectPagePath}
                className="font-semibold text-indigo-600 hover:text-indigo-700 hover:underline"
              >
                Release Page
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
