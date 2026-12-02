'use client';

import React, { useState, useEffect, useRef } from 'react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import {
  Wallet,
  CreditCard,
  QrCode,
  Landmark,
  Save,
  CheckCircle2,
  AlertCircle,
  Upload,
  Copy,
  Check,
  ShieldCheck,
  Database,
} from 'lucide-react';

export default function AdminPaymentSettingsPage() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingQr, setUploadingQr] = useState(false);
  const [setupNeeded, setSetupNeeded] = useState(false);
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [copiedWebhook, setCopiedWebhook] = useState(false);

  // Gateway (Razorpay)
  const [gatewayEnabled, setGatewayEnabled] = useState(false);
  const [razorpayKeyId, setRazorpayKeyId] = useState('');
  const [razorpayKeySecret, setRazorpayKeySecret] = useState('');
  const [razorpayWebhookSecret, setRazorpayWebhookSecret] = useState('');
  const [hasExistingSecret, setHasExistingSecret] = useState(false);
  const [hasExistingWebhookSecret, setHasExistingWebhookSecret] = useState(false);

  // Manual UPI
  const [upiEnabled, setUpiEnabled] = useState(true);
  const [upiId, setUpiId] = useState('');
  const [upiPayeeName, setUpiPayeeName] = useState('Kartik Sharma');
  const [upiQrUrl, setUpiQrUrl] = useState('');

  // Bank Transfer
  const [bankEnabled, setBankEnabled] = useState(false);
  const [bankHolder, setBankHolder] = useState('');
  const [bankName, setBankName] = useState('');
  const [bankAccountNumber, setBankAccountNumber] = useState('');
  const [bankIfsc, setBankIfsc] = useState('');
  const [bankBranch, setBankBranch] = useState('');

  const qrInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    loadSettings();
  }, []);

  const loadSettings = async () => {
    try {
      setLoading(true);
      const res = await fetch('/api/admin/payment-settings');
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load settings');

      const s = data.settings;
      setSetupNeeded(Boolean(data.setupNeeded));
      setGatewayEnabled(Boolean(s.gateway_enabled));
      setRazorpayKeyId(s.razorpay_key_id || '');
      setHasExistingSecret(Boolean(s.has_razorpay_secret));
      setHasExistingWebhookSecret(Boolean(s.has_webhook_secret));

      setUpiEnabled(Boolean(s.upi_enabled));
      setUpiId(s.upi_id || '');
      setUpiPayeeName(s.upi_payee_name || 'Kartik Sharma');
      setUpiQrUrl(s.upi_qr_url || '');

      setBankEnabled(Boolean(s.bank_enabled));
      setBankHolder(s.bank_account_holder || '');
      setBankName(s.bank_name || '');
      setBankAccountNumber(s.bank_account_number || '');
      setBankIfsc(s.bank_ifsc || '');
      setBankBranch(s.bank_branch || '');
    } catch (err: any) {
      setNotice({ type: 'error', text: err.message });
    } finally {
      setLoading(false);
    }
  };

  const handleUploadQr = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      setUploadingQr(true);
      const formData = new FormData();
      formData.append('file', file);
      formData.append('folder', 'payment-qr');

      const res = await fetch('/api/admin/upload-project-image', {
        method: 'POST',
        body: formData,
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'QR upload failed');
      setUpiQrUrl(data.url);
    } catch (err: any) {
      setNotice({ type: 'error', text: err.message });
    } finally {
      setUploadingQr(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSaving(true);
      setNotice(null);

      const res = await fetch('/api/admin/payment-settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          currency: 'INR',
          gateway_enabled: gatewayEnabled,
          gateway_provider: 'razorpay',
          razorpay_key_id: razorpayKeyId,
          razorpay_key_secret: razorpayKeySecret || undefined,
          razorpay_webhook_secret: razorpayWebhookSecret || undefined,
          upi_enabled: upiEnabled,
          upi_id: upiId,
          upi_payee_name: upiPayeeName,
          upi_qr_url: upiQrUrl,
          bank_enabled: bankEnabled,
          bank_account_holder: bankHolder,
          bank_name: bankName,
          bank_account_number: bankAccountNumber,
          bank_ifsc: bankIfsc,
          bank_branch: bankBranch,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Save failed');

      setNotice({ type: 'success', text: data.message });
      if (razorpayKeySecret) setHasExistingSecret(true);
      if (razorpayWebhookSecret) setHasExistingWebhookSecret(true);
      setRazorpayKeySecret('');
      setRazorpayWebhookSecret('');
    } catch (err: any) {
      setNotice({ type: 'error', text: err.message });
    } finally {
      setSaving(false);
    }
  };

  const webhookUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/api/payments/webhook/razorpay`
      : '/api/payments/webhook/razorpay';

  if (loading) {
    return <div className="py-12 text-center text-xs text-slate-500">Loading payment settings...</div>;
  }

  return (
    <div className="space-y-8 max-w-4xl mx-auto pb-16">
      <div className="pb-6 border-b border-slate-200">
        <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight flex items-center gap-2.5">
          <Wallet className="w-7 h-7 text-indigo-600 shrink-0" />
          <span>Payment Settings (INR ₹)</span>
        </h1>
        <p className="text-xs sm:text-sm text-slate-600 mt-1">
          Enable, disable, and configure Online Payment Gateway, Manual UPI QR, and Bank Transfer methods.
        </p>
      </div>

      {setupNeeded && (
        <div className="p-5 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs space-y-2">
          <div className="flex items-center gap-2 font-bold text-sm">
            <Database className="w-4 h-4 text-amber-600" />
            <span>Database Migration Required</span>
          </div>
          <p>
            Please run <code className="font-mono bg-amber-100 px-1.5 py-0.5 rounded">supabase/projects_paid_marketplace_migration.sql</code> in Supabase SQL Editor before saving payment settings.
          </p>
        </div>
      )}

      {notice && (
        <div
          className={`p-4 rounded-2xl border text-xs font-semibold flex items-center gap-2 ${
            notice.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}
        >
          {notice.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
          )}
          <span>{notice.text}</span>
        </div>
      )}

      <form onSubmit={handleSave} className="space-y-6">
        {/* Option A: Online Payment Gateway (Razorpay) */}
        <div className="p-6 rounded-3xl bg-white border border-slate-200 shadow-sm space-y-5">
          <div className="flex items-center justify-between gap-3 pb-4 border-b border-slate-100">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
                <CreditCard className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Option A: Online Payment Gateway (Razorpay)
                </h2>
                <p className="text-xs text-slate-500">
                  Automatic UPI, QR, Cards &amp; Netbanking with signed webhook verification.
                </p>
              </div>
            </div>

            <label className="inline-flex items-center gap-2 text-xs font-bold cursor-pointer">
              <input
                type="checkbox"
                checked={gatewayEnabled}
                onChange={(e) => setGatewayEnabled(e.target.checked)}
                className="w-4 h-4 rounded text-indigo-600 cursor-pointer"
              />
              <span className={gatewayEnabled ? 'text-emerald-600' : 'text-slate-500'}>
                {gatewayEnabled ? 'Enabled' : 'Disabled'}
              </span>
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Razorpay Key ID (Public)"
              placeholder="rzp_test_... or rzp_live_..."
              value={razorpayKeyId}
              onChange={(e) => setRazorpayKeyId(e.target.value)}
            />

            <Input
              label={`Razorpay Key Secret ${hasExistingSecret ? '(Configured — leave blank to keep)' : ''}`}
              type="password"
              placeholder={hasExistingSecret ? '••••••••••••••••' : 'Enter Key Secret'}
              value={razorpayKeySecret}
              onChange={(e) => setRazorpayKeySecret(e.target.value)}
            />
          </div>

          <Input
            label={`Razorpay Webhook Secret ${hasExistingWebhookSecret ? '(Configured — leave blank to keep)' : ''}`}
            type="password"
            placeholder={hasExistingWebhookSecret ? '••••••••••••••••' : 'Enter Webhook Secret'}
            value={razorpayWebhookSecret}
            onChange={(e) => setRazorpayWebhookSecret(e.target.value)}
          />

          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2 text-xs">
            <div className="font-bold text-slate-800 flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-emerald-600" />
              <span>Razorpay Webhook Endpoint URL</span>
            </div>
            <div className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-white border border-slate-200">
              <code className="font-mono text-[11px] text-indigo-600 truncate">{webhookUrl}</code>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard.writeText(webhookUrl);
                  setCopiedWebhook(true);
                  setTimeout(() => setCopiedWebhook(false), 2000);
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-[11px] font-semibold cursor-pointer shrink-0"
              >
                {copiedWebhook ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                <span>{copiedWebhook ? 'Copied' : 'Copy'}</span>
              </button>
            </div>
            <p className="text-[11px] text-slate-500">
              Add this URL in Razorpay Dashboard → Webhooks and enable events: <code className="font-mono">payment.captured</code>, <code className="font-mono">order.paid</code>, <code className="font-mono">payment.failed</code>, <code className="font-mono">refund.processed</code>.
            </p>
          </div>
        </div>

        {/* Option B: Manual UPI Payment */}
        <div className="p-6 rounded-3xl bg-white border border-slate-200 shadow-sm space-y-5">
          <div className="flex items-center justify-between gap-3 pb-4 border-b border-slate-100">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
                <QrCode className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Option B: Manual UPI &amp; QR Code Payment
                </h2>
                <p className="text-xs text-slate-500">
                  Users scan your QR or pay your UPI ID and submit their UTR for admin approval.
                </p>
              </div>
            </div>

            <label className="inline-flex items-center gap-2 text-xs font-bold cursor-pointer">
              <input
                type="checkbox"
                checked={upiEnabled}
                onChange={(e) => setUpiEnabled(e.target.checked)}
                className="w-4 h-4 rounded text-emerald-600 cursor-pointer"
              />
              <span className={upiEnabled ? 'text-emerald-600' : 'text-slate-500'}>
                {upiEnabled ? 'Enabled' : 'Disabled'}
              </span>
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="UPI ID (VPA)"
              placeholder="e.g. kartiksharma@okaxis"
              value={upiId}
              onChange={(e) => setUpiId(e.target.value)}
            />
            <Input
              label="Payee / Merchant Name"
              placeholder="e.g. Kartik Sharma"
              value={upiPayeeName}
              onChange={(e) => setUpiPayeeName(e.target.value)}
            />
          </div>

          <div className="flex flex-col sm:flex-row items-center gap-5 p-4 rounded-2xl bg-slate-50 border border-slate-200">
            <div className="w-28 h-28 rounded-2xl bg-white border border-slate-200 p-1.5 flex items-center justify-center shrink-0">
              {upiQrUrl ? (
                <img src={upiQrUrl} alt="UPI QR" className="w-full h-full object-contain rounded-xl" />
              ) : (
                <QrCode className="w-10 h-10 text-slate-300" />
              )}
            </div>

            <div className="space-y-3 flex-1 w-full">
              <Input
                label="UPI QR Code Image URL"
                placeholder="Paste QR image URL or upload below..."
                value={upiQrUrl}
                onChange={(e) => setUpiQrUrl(e.target.value)}
              />
              <div className="flex items-center gap-2">
                <input
                  type="file"
                  ref={qrInputRef}
                  accept="image/*"
                  className="hidden"
                  onChange={handleUploadQr}
                />
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  isLoading={uploadingQr}
                  onClick={() => qrInputRef.current?.click()}
                  leftIcon={<Upload className="w-3.5 h-3.5" />}
                >
                  Upload UPI QR Code
                </Button>
                {upiQrUrl && (
                  <button
                    type="button"
                    onClick={() => setUpiQrUrl('')}
                    className="text-xs text-rose-600 hover:underline font-semibold ml-2 cursor-pointer"
                  >
                    Remove QR
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Option C: Bank Transfer */}
        <div className="p-6 rounded-3xl bg-white border border-slate-200 shadow-sm space-y-5">
          <div className="flex items-center justify-between gap-3 pb-4 border-b border-slate-100">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-sky-50 text-sky-600 flex items-center justify-center shrink-0">
                <Landmark className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Option C: Direct Bank Transfer (IMPS / NEFT)
                </h2>
                <p className="text-xs text-slate-500">
                  Users transfer funds to your bank account and submit UTR for verification.
                </p>
              </div>
            </div>

            <label className="inline-flex items-center gap-2 text-xs font-bold cursor-pointer">
              <input
                type="checkbox"
                checked={bankEnabled}
                onChange={(e) => setBankEnabled(e.target.checked)}
                className="w-4 h-4 rounded text-sky-600 cursor-pointer"
              />
              <span className={bankEnabled ? 'text-emerald-600' : 'text-slate-500'}>
                {bankEnabled ? 'Enabled' : 'Disabled'}
              </span>
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Account Holder Name"
              placeholder="e.g. Kartik Sharma"
              value={bankHolder}
              onChange={(e) => setBankHolder(e.target.value)}
            />
            <Input
              label="Bank Name"
              placeholder="e.g. HDFC Bank / State Bank of India"
              value={bankName}
              onChange={(e) => setBankName(e.target.value)}
            />
            <Input
              label="Account Number"
              placeholder="e.g. 50100123456789"
              value={bankAccountNumber}
              onChange={(e) => setBankAccountNumber(e.target.value)}
            />
            <Input
              label="IFSC Code"
              placeholder="e.g. HDFC0001234"
              value={bankIfsc}
              onChange={(e) => setBankIfsc(e.target.value.toUpperCase())}
            />
          </div>

          <Input
            label="Branch Name (Optional)"
            placeholder="e.g. Connaught Place, New Delhi"
            value={bankBranch}
            onChange={(e) => setBankBranch(e.target.value)}
          />
        </div>

        <div className="flex justify-end">
          <Button
            type="submit"
            size="lg"
            variant="primary"
            isLoading={saving}
            leftIcon={<Save className="w-4 h-4" />}
          >
            Save Payment Settings
          </Button>
        </div>
      </form>
    </div>
  );
}

