'use client';

import React, { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/Button';
import { BrandLogo } from '@/components/public/BrandLogo';
import {
  BRAND_LOGO_ALLOWED_TYPES,
  BRAND_LOGO_EVENT,
  BRAND_LOGO_MAX_BYTES,
} from '@/lib/site-branding';
import {
  Image as ImageIcon,
  Upload,
  RotateCcw,
  CheckCircle2,
  AlertCircle,
  Info,
} from 'lucide-react';

function dispatchBrandLogoUpdate(logoUrl: string | null) {
  window.dispatchEvent(
    new CustomEvent(BRAND_LOGO_EVENT, {
      detail: { logoUrl },
    })
  );
}

export function BrandLogoCard() {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [loading, setLoading] = useState(true);
  const [migrationReady, setMigrationReady] = useState(true);
  const [currentLogoUrl, setCurrentLogoUrl] = useState<string | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewObjectUrl, setPreviewObjectUrl] = useState<string | null>(null);

  const [uploading, setUploading] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    fetch('/api/admin/brand-logo', { cache: 'no-store' })
      .then(async (res) => {
        if (!res.ok) return null;
        return res.json();
      })
      .then((data) => {
        if (!active || !data) return;
        setCurrentLogoUrl(typeof data.logoUrl === 'string' ? data.logoUrl : null);
        if (typeof data.migrationReady === 'boolean') {
          setMigrationReady(data.migrationReady);
        }
      })
      .catch(() => {
        // Leave default fallback state
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  // Revoke temporary local preview URLs when replaced or unmounted
  useEffect(() => {
    return () => {
      if (previewObjectUrl) {
        URL.revokeObjectURL(previewObjectUrl);
      }
    };
  }, [previewObjectUrl]);

  const clearSelectedFile = () => {
    setSelectedFile(null);
    setPreviewObjectUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return null;
    });
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    setValidationError(null);
    setActionError(null);
    setSuccessMsg(null);

    if (!file) {
      clearSelectedFile();
      return;
    }

    if (
      !BRAND_LOGO_ALLOWED_TYPES.includes(
        file.type as (typeof BRAND_LOGO_ALLOWED_TYPES)[number]
      )
    ) {
      clearSelectedFile();
      setValidationError(
        'Invalid file type. Please choose a PNG, WebP, or JPG/JPEG image (SVG is disabled).'
      );
      return;
    }

    if (file.size > BRAND_LOGO_MAX_BYTES) {
      clearSelectedFile();
      setValidationError('File is too large. Maximum allowed size is 2 MB.');
      return;
    }

    setPreviewObjectUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return URL.createObjectURL(file);
    });
    setSelectedFile(file);
  };

  const handleUploadAndSave = async () => {
    if (!selectedFile) {
      setValidationError('Please select a PNG, WebP, or JPG/JPEG image first.');
      return;
    }

    try {
      setUploading(true);
      setValidationError(null);
      setActionError(null);
      setSuccessMsg(null);

      const formData = new FormData();
      formData.append('file', selectedFile);

      const res = await fetch('/api/admin/brand-logo', {
        method: 'POST',
        body: formData,
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data?.error || 'Failed to upload and save brand logo.');
      }

      const newUrl = typeof data.logoUrl === 'string' ? data.logoUrl : null;
      setCurrentLogoUrl(newUrl);
      setMigrationReady(true);
      clearSelectedFile();
      dispatchBrandLogoUpdate(newUrl);
      router.refresh();
      setSuccessMsg('Brand logo uploaded and saved! Navbar & Footer updated live.');
      setTimeout(() => setSuccessMsg(null), 5000);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to upload brand logo.';
      setActionError(message);
    } finally {
      setUploading(false);
    }
  };

  const handleReset = async () => {
    try {
      setResetting(true);
      setValidationError(null);
      setActionError(null);
      setSuccessMsg(null);

      const res = await fetch('/api/admin/brand-logo', {
        method: 'DELETE',
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data?.error || 'Failed to reset brand logo.');
      }

      setCurrentLogoUrl(null);
      setMigrationReady(true);
      clearSelectedFile();
      dispatchBrandLogoUpdate(null);
      router.refresh();
      setSuccessMsg('Reset to default <K/> logo box. Navbar & Footer updated live.');
      setTimeout(() => setSuccessMsg(null), 5000);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to reset brand logo.';
      setActionError(message);
    } finally {
      setResetting(false);
    }
  };

  const previewUrl = previewObjectUrl ?? currentLogoUrl;

  return (
    <div className="p-6 rounded-3xl bg-white border border-slate-200 shadow-sm space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
        <div>
          <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <ImageIcon className="w-4 h-4 text-indigo-600" />
            <span>Brand Logo</span>
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Replace the &lt;K/&gt; box in the Navbar and Footer with a custom logo image via Supabase Storage.
          </p>
        </div>
        <span className="inline-flex items-center px-3 py-1 rounded-full text-[11px] font-semibold bg-slate-100 text-slate-700 border border-slate-200 self-start sm:self-auto">
          {currentLogoUrl ? 'Custom Logo Active' : 'Default <K/> Active'}
        </span>
      </div>

      {/* Migration Notice (only shown if SQL migration hasn't been run yet) */}
      {!loading && !migrationReady && (
        <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs">
          <Info className="w-4 h-4 shrink-0 text-amber-600 mt-0.5" />
          <p className="leading-relaxed">
            Run <code className="font-mono font-semibold bg-amber-100/80 px-1 py-0.5 rounded">supabase/migrations/brand_logo.sql</code> once in your Supabase SQL Editor to create the <code className="font-mono font-semibold">site-assets</code> bucket and <code className="font-mono font-semibold">brand_logo_url</code> column.
          </p>
        </div>
      )}

      {/* Live Preview Box (Light Background matching Navbar) */}
      <div className="space-y-2">
        <span className="text-xs font-semibold text-slate-700 block">
          Live Navbar Preview
          {selectedFile && (
            <span className="ml-2 text-[11px] font-medium text-indigo-600">
              (Unsaved preview — click &quot;Upload &amp; Save Logo&quot; to apply)
            </span>
          )}
        </span>
        <div className="p-4 sm:p-5 rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <BrandLogo
              variant="preview"
              logoUrlOverride={loading ? null : previewUrl}
            />
            <div className="min-w-0">
              <span className="font-bold text-slate-900 text-sm sm:text-base tracking-tight block truncate">
                Kartik Sharma
              </span>
              <span className="block text-[9px] sm:text-[10px] text-slate-500 font-mono tracking-widest uppercase font-medium truncate">
                Dev &amp; Tutorials
              </span>
            </div>
          </div>

          <span className="hidden sm:inline-flex text-[11px] font-mono text-slate-400 shrink-0">
            {previewUrl ? 'Custom Image' : 'Default <K/>'}
          </span>
        </div>
      </div>

      {/* File Picker & Controls */}
      <div className="p-4 rounded-2xl bg-slate-50 border border-dashed border-slate-300 space-y-3">
        <div>
          <span className="text-xs font-bold text-slate-800 block">
            Choose Logo Image
          </span>
          <p className="text-[11px] text-slate-500 mt-0.5">
            Accepted formats: PNG, WebP, JPG/JPEG (max 2 MB). Square images (~256×256 px) look sharpest. SVG is disabled.
          </p>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept="image/png,image/webp,image/jpeg"
          onChange={handleFileChange}
          className="block w-full text-xs text-slate-600 file:mr-3 file:py-2 file:px-3.5 file:rounded-xl file:border file:border-slate-300 file:text-xs file:font-semibold file:bg-white file:text-slate-700 hover:file:bg-slate-100 file:cursor-pointer cursor-pointer"
        />

        {selectedFile && (
          <p className="text-[11px] font-mono text-slate-600">
            Selected: <span className="font-semibold text-slate-800">{selectedFile.name}</span> (
            {(selectedFile.size / 1024).toFixed(1)} KB)
          </p>
        )}
      </div>

      {/* Inline Validation / Error / Success Feedback */}
      {validationError && (
        <div className="flex items-center gap-2 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
          <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
          <span>{validationError}</span>
        </div>
      )}

      {actionError && (
        <div className="flex items-center gap-2 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
          <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
          <span>{actionError}</span>
        </div>
      )}

      {successMsg && (
        <div className="flex items-center gap-2 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-medium">
          <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* Action Buttons */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={handleReset}
          isLoading={resetting}
          disabled={uploading || (!currentLogoUrl && !selectedFile)}
          leftIcon={<RotateCcw className="w-3.5 h-3.5" />}
        >
          Reset to Default &lt;K/&gt;
        </Button>

        <Button
          type="button"
          variant="primary"
          size="sm"
          onClick={handleUploadAndSave}
          isLoading={uploading}
          disabled={resetting || !selectedFile}
          leftIcon={<Upload className="w-3.5 h-3.5" />}
        >
          Upload &amp; Save Logo
        </Button>
      </div>
    </div>
  );
}
