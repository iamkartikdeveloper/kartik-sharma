'use client';

import React, { useState } from 'react';
import { supabase } from '@/lib/supabase/client';
import { DEFAULT_AUTH_DISABLED_MESSAGE } from '@/lib/site-auth-settings';
import { Button } from '@/components/ui/Button';
import { GoogleIcon } from '@/components/ui/Icons';
import { cn } from '@/lib/utils/cn';

interface GoogleAuthButtonProps {
  disabled?: boolean;
  authEnabled: boolean;
  authDisabledMessage: string;
  onAuthDisabledDetected?: (message: string) => void;
  onError?: (message: string) => void;
  onLoadingChange?: (loading: boolean) => void;
}

export function GoogleAuthButton({
  disabled = false,
  authEnabled,
  authDisabledMessage,
  onAuthDisabledDetected,
  onError,
  onLoadingChange,
}: GoogleAuthButtonProps) {
  const [loading, setLoading] = useState(false);

  const isDisabled = disabled || !authEnabled || loading;

  const handleGoogleAuth = async () => {
    if (disabled || !authEnabled) {
      onError?.(authDisabledMessage);
      return;
    }

    try {
      setLoading(true);
      onLoadingChange?.(true);
      onError?.('');

      // Always verify live setting before invoking Supabase OAuth
      try {
        const statusRes = await fetch('/api/auth-status', { cache: 'no-store' });
        if (statusRes.ok) {
          const statusData = await statusRes.json();
          if (statusData.user_auth_enabled === false) {
            const msg = statusData.auth_disabled_message || DEFAULT_AUTH_DISABLED_MESSAGE;
            onAuthDisabledDetected?.(msg);
            onError?.(msg);
            setLoading(false);
            onLoadingChange?.(false);
            return;
          }
        }
      } catch {
        // Proceed if status endpoint is temporarily unreachable
      }

      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: `${window.location.origin}/auth/callback`,
        },
      });

      if (error) {
        throw error;
      }
    } catch (err: unknown) {
      console.error('Google OAuth error:', err);
      const message =
        err instanceof Error
          ? err.message
          : 'Unable to sign in with Google. Please try again.';
      onError?.(message);
      setLoading(false);
      onLoadingChange?.(false);
    }
  };

  return (
    <Button
      type="button"
      variant="outline"
      size="lg"
      onClick={handleGoogleAuth}
      isLoading={loading}
      disabled={isDisabled}
      leftIcon={!loading ? <GoogleIcon className="w-4 h-4 shrink-0" /> : undefined}
      className={cn(
        'w-full font-semibold',
        disabled || !authEnabled
          ? 'bg-slate-100 text-slate-400 border-slate-200 hover:bg-slate-100 hover:text-slate-400 hover:border-slate-200 cursor-not-allowed'
          : 'bg-white text-slate-800 border-slate-300 hover:bg-slate-50 hover:border-slate-400'
      )}
    >
      {authEnabled ? 'Continue with Google' : 'Google Sign In Disabled'}
    </Button>
  );
}

export function AuthOrDivider() {
  return (
    <div className="relative flex items-center py-1" role="separator" aria-label="or">
      <div className="flex-grow border-t border-slate-200" />
      <span className="shrink-0 mx-3 text-[11px] font-semibold uppercase tracking-wider text-slate-400 select-none">
        OR
      </span>
      <div className="flex-grow border-t border-slate-200" />
    </div>
  );
}
