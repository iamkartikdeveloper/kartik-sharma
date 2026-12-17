'use client';

import React, { useState, useEffect, Suspense } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { supabase } from '@/lib/supabase/client';
import { DEFAULT_AUTH_DISABLED_MESSAGE } from '@/lib/site-auth-settings';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { GoogleAuthButton, AuthOrDivider } from '@/components/auth/GoogleAuthButton';
import { Mail, Lock, AlertCircle, ArrowLeft, UserCheck, CheckCircle2, ShieldAlert } from 'lucide-react';

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-slate-50 flex items-center justify-center text-xs text-slate-500 font-mono">
          Loading login portal...
        </div>
      }
    >
      <LoginContent />
    </Suspense>
  );
}

function LoginContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirectUrl = searchParams.get('redirect') || '/profile';
  const registeredMsg = searchParams.get('registered');
  const oauthErrorParam = searchParams.get('error');

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [oauthLoading, setOauthLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(oauthErrorParam);

  // Public auth availability toggle state
  const [authEnabled, setAuthEnabled] = useState(true);
  const [authDisabledMessage, setAuthDisabledMessage] = useState(DEFAULT_AUTH_DISABLED_MESSAGE);
  const [checkingAuthStatus, setCheckingAuthStatus] = useState(true);

  useEffect(() => {
    let active = true;
    const fetchAuthStatus = async () => {
      try {
        const res = await fetch('/api/auth-status', { cache: 'no-store' });
        if (res.ok) {
          const data = await res.json();
          if (!active) return;
          setAuthEnabled(data.user_auth_enabled !== false);
          if (data.auth_disabled_message) {
            setAuthDisabledMessage(data.auth_disabled_message);
          }
        }
      } catch {
        // Keep enabled default on network error
      } finally {
        if (active) setCheckingAuthStatus(false);
      }
    };

    fetchAuthStatus();
    return () => {
      active = false;
    };
  }, []);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!authEnabled) {
      setErrorMsg(authDisabledMessage);
      return;
    }

    if (!email.trim() || !password) {
      setErrorMsg('Please enter both email and password.');
      return;
    }

    try {
      setLoading(true);
      setErrorMsg(null);

      // Always verify live setting before invoking Supabase signInWithPassword
      const statusRes = await fetch('/api/auth-status', { cache: 'no-store' });
      if (statusRes.ok) {
        const statusData = await statusRes.json();
        if (statusData.user_auth_enabled === false) {
          const msg = statusData.auth_disabled_message || DEFAULT_AUTH_DISABLED_MESSAGE;
          setAuthEnabled(false);
          setAuthDisabledMessage(msg);
          setErrorMsg(msg);
          return;
        }
      }

      const { data, error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (error) throw error;

      if (data?.session) {
        router.replace(redirectUrl);
        router.refresh();
        return;
      }
    } catch (err: any) {
      console.error('Login error:', err);
      setErrorMsg(err.message || 'Invalid email or password.');
    } finally {
      setLoading(false);
    }
  };

  const formDisabled = checkingAuthStatus || !authEnabled || oauthLoading;

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-center py-12 sm:px-6 lg:px-8 relative overflow-hidden">
      {/* Background Glows */}
      <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[300px] bg-gradient-to-tr from-indigo-100/60 to-sky-100/50 blur-3xl rounded-full pointer-events-none" />

      <div className="sm:mx-auto sm:w-full sm:max-w-md relative z-10 px-4">
        {/* Back Link */}
        <Link
          href="/"
          className="inline-flex items-center gap-2 text-xs text-slate-600 hover:text-slate-900 transition-colors mb-6 font-medium"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Home</span>
        </Link>

        {/* Heading */}
        <div className="flex flex-col items-center text-center space-y-2">
          <div className="w-12 h-12 rounded-2xl bg-indigo-50 border border-indigo-200 text-indigo-600 flex items-center justify-center shadow-xs">
            <UserCheck className="w-6 h-6" />
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
            Welcome Back
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 max-w-sm">
            Sign in to access your developer profile, tutorial resources, and account details.
          </p>
        </div>

        {/* Form Card */}
        <div className="mt-8">
          <div className="p-6 sm:p-8 rounded-3xl bg-white border border-slate-200 shadow-sm space-y-5">
            {!authEnabled && (
              <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs leading-relaxed flex items-start gap-2.5 font-medium">
                <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
                <span>{authDisabledMessage}</span>
              </div>
            )}

            {registeredMsg && authEnabled && (
              <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
                <span>Account created successfully! Please sign in below.</span>
              </div>
            )}

            {errorMsg && authEnabled && (
              <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
                <span>{errorMsg}</span>
              </div>
            )}

            <GoogleAuthButton
              disabled={checkingAuthStatus || loading}
              authEnabled={authEnabled}
              authDisabledMessage={authDisabledMessage}
              onAuthDisabledDetected={(msg) => {
                setAuthEnabled(false);
                setAuthDisabledMessage(msg);
              }}
              onError={(msg) => setErrorMsg(msg || null)}
              onLoadingChange={setOauthLoading}
            />

            <AuthOrDivider />

            <form onSubmit={handleLogin} className="space-y-4">
              <Input
                label="Email Address *"
                type="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                leftIcon={<Mail className="w-4 h-4" />}
                disabled={formDisabled}
                className={formDisabled ? 'bg-slate-100 text-slate-400 cursor-not-allowed' : undefined}
                required
              />

              <Input
                label="Password *"
                type="password"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                leftIcon={<Lock className="w-4 h-4" />}
                disabled={formDisabled}
                className={formDisabled ? 'bg-slate-100 text-slate-400 cursor-not-allowed' : undefined}
                required
              />

              <Button
                type="submit"
                variant="primary"
                size="lg"
                className="w-full"
                isLoading={loading}
                disabled={formDisabled}
              >
                {authEnabled ? 'Sign In' : 'Sign In Temporarily Disabled'}
              </Button>
            </form>

            <div className="pt-4 border-t border-slate-100 text-center text-xs text-slate-600">
              <p>
                Don&apos;t have an account yet?{' '}
                <Link
                  href={`/signup${redirectUrl !== '/profile' ? `?redirect=${encodeURIComponent(redirectUrl)}` : ''}`}
                  className="font-bold text-indigo-600 hover:text-indigo-700 hover:underline"
                >
                  Create an account
                </Link>
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
