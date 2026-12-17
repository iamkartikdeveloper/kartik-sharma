'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase/client';
import { cn } from '@/lib/utils/cn';
import {
  Code2,
  BookOpen,
  FolderGit2,
  User,
  Mail,
  Search,
  Menu,
  X,
  Shield,
  ShieldCheck,
  ExternalLink,
  LogIn,
} from 'lucide-react';
import { isUserAdminOrOwner, getUserDisplayInfo } from '@/lib/auth-helpers';
import { YouTubeIcon } from '@/components/ui/Icons';

export function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [user, setUser] = useState<any>(null);
  const [isOwnerAdmin, setIsOwnerAdmin] = useState(false);
  const [displayName, setDisplayName] = useState<string>('Profile');
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [avatarError, setAvatarError] = useState(false);

  // Hide public navbar on admin pages
  const isAdminPage = pathname.startsWith('/admin');

  useEffect(() => {
    let active = true;
    let lastResolvedUserId: string | null | undefined = undefined;

    const resolveAdminState = async (sessionUser: any, forceProfileRefresh = false) => {
      if (!active) return;
      const incomingId = sessionUser?.id ?? null;
      if (!forceProfileRefresh && lastResolvedUserId === incomingId) {
        return;
      }
      lastResolvedUserId = incomingId;
      setUser(sessionUser);

      if (!sessionUser) {
        setIsOwnerAdmin(false);
        setDisplayName('Profile');
        setAvatarUrl(null);
        setAvatarError(false);
        return;
      }

      const metaDisplay = getUserDisplayInfo(sessionUser);
      setDisplayName(metaDisplay.displayName);
      setAvatarUrl(metaDisplay.avatarUrl);
      setAvatarError(false);

      const emailAdmin = isUserAdminOrOwner(sessionUser.email);
      if (emailAdmin) {
        setIsOwnerAdmin(true);
      }

      try {
        const { data: profile } = await supabase
          .from('profiles')
          .select('role, display_name, avatar_url')
          .eq('id', sessionUser.id)
          .maybeSingle();

        if (!active) return;

        const merged = getUserDisplayInfo(sessionUser, profile);
        setDisplayName(merged.displayName);
        setAvatarUrl(merged.avatarUrl);
        setAvatarError(false);

        if (!emailAdmin) {
          setIsOwnerAdmin(profile?.role === 'admin' || profile?.role === 'owner');
        }
      } catch {
        if (active && !emailAdmin) setIsOwnerAdmin(false);
      }
    };

    const { data: authListener } = supabase.auth.onAuthStateChange((_event, session) => {
      resolveAdminState(session?.user ?? null);
    });

    supabase.auth.getSession().then(({ data: { session } }) => {
      resolveAdminState(session?.user ?? null);
    });

    const handleProfileUpdated = () => {
      supabase.auth.getSession().then(({ data: { session } }) => {
        resolveAdminState(session?.user ?? null, true);
      });
    };
    window.addEventListener('profile-updated', handleProfileUpdated);

    return () => {
      active = false;
      authListener.subscription.unsubscribe();
      window.removeEventListener('profile-updated', handleProfileUpdated);
    };
  }, []);

  // Close mobile drawer automatically on route change
  useEffect(() => {
    setMobileMenuOpen(false);
  }, [pathname]);

  // Press `/` anywhere (outside inputs) to jump to tutorial/guide search
  useEffect(() => {
    if (isAdminPage) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target?.isContentEditable) {
        return;
      }
      e.preventDefault();
      router.push('/tutorials');
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isAdminPage, router]);

  if (isAdminPage) return null;

  const navLinks = [
    { href: '/', label: 'Home', icon: Code2 },
    { href: '/tutorials', label: 'Tutorials', icon: BookOpen },
    { href: '/projects', label: 'Projects', icon: FolderGit2 },
    { href: '/about', label: 'About', icon: User },
    { href: '/contact', label: 'Contact', icon: Mail },
  ];

  const showAdminShortcut = Boolean(user && isOwnerAdmin);

  return (
    <header className="sticky top-0 z-50 w-full border-b border-slate-200 bg-white/95 backdrop-blur-md shadow-xs">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-2">
        {/* Brand Logo */}
        <Link href="/" className="flex items-center gap-2 sm:gap-2.5 group min-w-0 shrink-0">
          <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-gradient-to-br from-indigo-600 via-sky-600 to-emerald-600 p-0.5 shadow-sm group-hover:scale-105 transition-transform shrink-0">
            <div className="w-full h-full bg-white rounded-[10px] flex items-center justify-center">
              <span className="font-mono font-black text-indigo-600 text-sm sm:text-base">
                &lt;K/&gt;
              </span>
            </div>
          </div>
          <div className="min-w-0">
            <span className="font-bold text-slate-900 text-sm sm:text-base tracking-tight group-hover:text-indigo-600 transition-colors block truncate">
              Kartik Sharma
            </span>
            <span className="block text-[9px] sm:text-[10px] text-slate-500 font-mono tracking-widest uppercase font-medium truncate">
              Dev &amp; Tutorials
            </span>
          </div>
        </Link>

        {/* Desktop & Tablet Navigation Links */}
        <nav className="hidden md:flex items-center gap-1 bg-slate-100/80 p-1.5 rounded-2xl border border-slate-200/80">
          {navLinks.map((link) => {
            const Icon = link.icon;
            const isActive =
              link.href === '/' ? pathname === '/' : pathname.startsWith(link.href);
            return (
              <Link
                key={link.href}
                href={link.href}
                className={cn(
                  'flex items-center gap-1.5 lg:gap-2 px-2.5 lg:px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all duration-200 whitespace-nowrap',
                  isActive
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-white'
                )}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{link.label}</span>
              </Link>
            );
          })}
        </nav>

        {/* Desktop Action Buttons (1024px+) */}
        <div className="hidden lg:flex items-center gap-2.5">
          {/* Quick Search Link */}
          <Link
            href="/tutorials"
            className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-500 hover:text-slate-800 hover:border-slate-300 transition-colors cursor-pointer"
          >
            <Search className="w-3.5 h-3.5 text-slate-400" />
            <span>Search guides...</span>
            <kbd className="text-[10px] px-1.5 py-0.5 rounded bg-white text-slate-500 border border-slate-200 shadow-2xs font-mono">
              /
            </kbd>
          </Link>

          {/* YouTube Channel Button */}
          <a
            href="https://www.youtube.com/@kartik_sharma546"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-red-50 hover:bg-red-100 border border-red-200 text-red-600 text-xs font-semibold transition-all"
          >
            <YouTubeIcon className="w-4 h-4" />
            <span>YouTube</span>
            <ExternalLink className="w-3 h-3 opacity-70" />
          </a>

          {/* User Auth Action Button */}
          {user ? (
            <Link
              href="/profile"
              className="flex items-center gap-2 pl-1.5 pr-3 py-1 rounded-xl bg-slate-100 hover:bg-slate-200 border border-slate-200 text-xs font-semibold text-slate-800 transition-colors"
              title={`${displayName} — View Profile`}
            >
              {avatarUrl && !avatarError ? (
                <img
                  src={avatarUrl}
                  alt={displayName}
                  referrerPolicy="no-referrer"
                  decoding="async"
                  onError={() => setAvatarError(true)}
                  className="w-6 h-6 rounded-lg object-cover border border-slate-200 bg-white shrink-0"
                />
              ) : isOwnerAdmin || user.email_confirmed_at ? (
                <ShieldCheck className="w-4 h-4 ml-1 text-emerald-600 shrink-0" />
              ) : (
                <User className="w-4 h-4 ml-1 text-indigo-600 shrink-0" />
              )}
              <span className="max-w-[120px] truncate">{displayName}</span>
              {(isOwnerAdmin || user.email_confirmed_at) && (
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" />
              )}
            </Link>
          ) : (
            <Link
              href="/login"
              className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold transition-colors shadow-2xs"
            >
              <LogIn className="w-3.5 h-3.5" />
              <span>Sign In</span>
            </Link>
          )}

          {/* Owner/Admin-Only Dashboard Shortcut (never rendered for visitors or regular users) */}
          {showAdminShortcut && (
            <Link
              href="/admin"
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-50 text-indigo-700 hover:bg-indigo-100 border border-indigo-200 text-xs font-semibold transition-colors"
              title="Admin Dashboard"
            >
              <Shield className="w-3.5 h-3.5" />
              <span>Admin</span>
            </Link>
          )}
        </div>

        {/* Mobile & Tablet Compact Action Controls (< 1024px) */}
        <div className="flex lg:hidden items-center gap-1.5 shrink-0">
          <Link
            href="/tutorials"
            className="p-2 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors"
            aria-label="Search guides"
            title="Search Guides"
          >
            <Search className="w-5 h-5" />
          </Link>

          {user ? (
            <Link
              href="/profile"
              className="p-1.5 rounded-lg text-indigo-600 hover:text-indigo-700 hover:bg-indigo-50 transition-colors flex items-center"
              title={displayName}
              aria-label="My Profile"
            >
              {avatarUrl && !avatarError ? (
                <img
                  src={avatarUrl}
                  alt={displayName}
                  referrerPolicy="no-referrer"
                  decoding="async"
                  onError={() => setAvatarError(true)}
                  className="w-7 h-7 rounded-full object-cover border border-slate-200 bg-white"
                />
              ) : (
                <User className="w-5 h-5" />
              )}
            </Link>
          ) : (
            <Link
              href="/login"
              className="p-2 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors"
              title="Sign In"
              aria-label="Sign In"
            >
              <LogIn className="w-5 h-5" />
            </Link>
          )}

          {showAdminShortcut && (
            <Link
              href="/admin"
              className="hidden md:inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-indigo-50 border border-indigo-200 text-indigo-700 text-xs font-semibold"
              title="Admin Dashboard"
            >
              <Shield className="w-3.5 h-3.5" />
              <span>Admin</span>
            </Link>
          )}

          <button
            type="button"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="md:hidden p-2 rounded-lg bg-slate-100 border border-slate-200 text-slate-700 hover:text-slate-900 cursor-pointer"
            aria-label="Toggle Navigation Menu"
            aria-expanded={mobileMenuOpen}
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="md:hidden border-b border-slate-200 bg-white px-4 pt-3 pb-6 space-y-3 shadow-lg">
          <nav className="space-y-1">
            {navLinks.map((link) => {
              const Icon = link.icon;
              const isActive =
                link.href === '/' ? pathname === '/' : pathname.startsWith(link.href);
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className={cn(
                    'flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-colors',
                    isActive
                      ? 'bg-indigo-600 text-white'
                      : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                  )}
                >
                  <Icon className="w-4 h-4" />
                  <span>{link.label}</span>
                </Link>
              );
            })}
          </nav>

          <div className="pt-3 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
            {user ? (
              <Link
                href="/profile"
                onClick={() => setMobileMenuOpen(false)}
                className="flex items-center gap-2 px-3 py-2 rounded-xl bg-indigo-50 border border-indigo-200 text-xs font-semibold text-indigo-700"
              >
                {avatarUrl && !avatarError ? (
                  <img
                    src={avatarUrl}
                    alt={displayName}
                    referrerPolicy="no-referrer"
                    decoding="async"
                    onError={() => setAvatarError(true)}
                    className="w-5 h-5 rounded-full object-cover border border-indigo-200 bg-white shrink-0"
                  />
                ) : (
                  <User className="w-4 h-4 shrink-0" />
                )}
                <span className="max-w-[180px] truncate">{displayName}</span>
              </Link>
            ) : (
              <Link
                href="/login"
                onClick={() => setMobileMenuOpen(false)}
                className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-indigo-600 text-xs font-semibold text-white"
              >
                <LogIn className="w-4 h-4" />
                <span>Sign In</span>
              </Link>
            )}

            <a
              href="https://www.youtube.com/@kartik_sharma546"
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => setMobileMenuOpen(false)}
              className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-red-50 border border-red-200 text-xs font-semibold text-red-600"
            >
              <YouTubeIcon className="w-4 h-4" />
              <span>YouTube</span>
              <ExternalLink className="w-3 h-3 opacity-70" />
            </a>

            {/* Owner/Admin-Only Mobile Shortcut */}
            {showAdminShortcut && (
              <Link
                href="/admin"
                onClick={() => setMobileMenuOpen(false)}
                className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-indigo-50 border border-indigo-200 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
              >
                <Shield className="w-4 h-4 text-indigo-600" />
                <span>Admin</span>
              </Link>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
