'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import Script from 'next/script';
import { Project, ProjectVersion, OrderStatus, PaymentMethodType } from '@/types/database';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import {
  ArrowLeft,
  ShieldCheck,
  Lock,
  CreditCard,
  QrCode,
  Landmark,
  CheckCircle2,
  Clock,
  Copy,
  Check,
  AlertCircle,
  Download,
  LogIn,
  Smartphone,
  HardDrive,
  Cpu,
  Receipt,
  Loader2,
  ExternalLink,
} from 'lucide-react';

interface CheckoutClientProps {
  project: Project;
  version: ProjectVersion;
  user: { id: string; email: string; name: string } | null;
  alreadyPurchased: boolean;
  existingPendingOrder: any | null;
}

interface PublicPaymentMethods {
  currency: string;
  gateway_enabled: boolean;
  gateway_provider: string;
  razorpay_key_id: string | null;
  upi_enabled: boolean;
  upi_id: string | null;
  upi_payee_name: string | null;
  upi_qr_url: string | null;
  bank_enabled: boolean;
  bank_account_holder: string | null;
  bank_name: string | null;
  bank_account_number: string | null;
  bank_ifsc: string | null;
  bank_branch: string | null;
}

declare global {
  interface Window {
    Razorpay: any;
  }
}

export function CheckoutClient({
  project,
  version,
  user,
  alreadyPurchased: initialPurchased,
  existingPendingOrder: initialPendingOrder,
}: CheckoutClientProps) {
  const [methods, setMethods] = useState<PublicPaymentMethods | null>(null);
  const [loadingMethods, setLoadingMethods] = useState(true);
  const [selectedMethod, setSelectedMethod] = useState<PaymentMethodType | null>(null);

  const [order, setOrder] = useState<any>(initialPendingOrder || null);
  const [purchased, setPurchased] = useState(initialPurchased);
  const [paymentStatus, setPaymentStatus] = useState<OrderStatus>(
    initialPurchased
      ? 'SUCCESS'
      : initialPendingOrder?.status || 'PENDING'
  );

  // Manual UTR state
  const [utrNumber, setUtrNumber] = useState(initialPendingOrder?.utr_number || '');
  const [proofNote, setProofNote] = useState(initialPendingOrder?.payment_proof_note || '');
  const [processing, setProcessing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const price = Number(version.price || project.price || 0);
  const isFree = version.pricing_type !== 'paid' || price <= 0;
  const iconUrl =
    project.icon_url ||
    project.thumbnail_url ||
    'https://images.unsplash.com/photo-1607252650355-f7fd0460ccdb?auto=format&fit=crop&q=80&w=200';

  useEffect(() => {
    loadPaymentMethods();
  }, []);

  const loadPaymentMethods = async () => {
    try {
      setLoadingMethods(true);
      const res = await fetch('/api/payments/methods');
      const data = await res.json();
      setMethods(data);

      // Default select first available method
      let defaultMethod: PaymentMethodType | null = null;
      if (data.gateway_enabled) defaultMethod = 'razorpay';
      else if (data.upi_enabled) defaultMethod = 'upi';
      else if (data.bank_enabled) defaultMethod = 'bank_transfer';

      if (defaultMethod) {
        setSelectedMethod(defaultMethod);
        // Pre-create/reuse PENDING order for manual methods so unique Order ID displays immediately
        if (user && !purchased && !isFree && (defaultMethod === 'upi' || defaultMethod === 'bank_transfer')) {
          try {
            await ensureOrderCreated(defaultMethod);
          } catch {}
        }
      }
    } catch (err) {
      console.error('Failed to load payment methods:', err);
    } finally {
      setLoadingMethods(false);
    }
  };

  const handleCopy = (label: string, value: string) => {
    navigator.clipboard.writeText(value);
    setCopiedKey(label);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  // Initialize / Get Order on backend for selected method
  const ensureOrderCreated = async (method: PaymentMethodType) => {
    const res = await fetch('/api/payments/create-order', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        projectId: project.id,
        versionId: version.id,
        paymentMethod: method,
      }),
    });

    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Failed to create order.');
    }

    if (data.alreadyPurchased) {
      setPurchased(true);
      setPaymentStatus('SUCCESS');
      return null;
    }

    setOrder(data.order);
    setPaymentStatus(data.order.status);
    return data;
  };

  // Option A: Online Razorpay Checkout
  const handleRazorpayPayment = async () => {
    try {
      setProcessing(true);
      setErrorMsg(null);
      setSuccessMsg(null);

      const orderRes = await ensureOrderCreated('razorpay');
      if (!orderRes || !orderRes.razorpay) {
        setProcessing(false);
        return;
      }

      if (!window.Razorpay) {
        throw new Error('Razorpay payment script is still loading. Please try again in a moment.');
      }

      const options = {
        key: orderRes.razorpay.keyId,
        amount: orderRes.razorpay.amount,
        currency: orderRes.razorpay.currency || 'INR',
        name: project.title,
        description: `${version.version_name} (${version.version_number})`,
        image: iconUrl,
        order_id: orderRes.razorpay.razorpayOrderId,
        prefill: {
          name: user?.name || '',
          email: user?.email || '',
        },
        theme: {
          color: '#4f46e5',
        },
        handler: async function (response: any) {
          try {
            setProcessing(true);
            const verifyRes = await fetch('/api/payments/verify-razorpay', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                orderId: orderRes.order.id,
                razorpay_order_id: response.razorpay_order_id,
                razorpay_payment_id: response.razorpay_payment_id,
                razorpay_signature: response.razorpay_signature,
              }),
            });

            const verifyData = await verifyRes.json();
            if (!verifyRes.ok) {
              throw new Error(verifyData.error || 'Payment verification failed.');
            }

            setOrder(verifyData.order);
            setPaymentStatus('SUCCESS');
            setPurchased(true);
            setSuccessMsg('Payment verified! Your download is unlocked below.');
          } catch (err: any) {
            setErrorMsg(err.message || 'Payment signature verification failed.');
            setPaymentStatus('FAILED');
          } finally {
            setProcessing(false);
          }
        },
        modal: {
          ondismiss: function () {
            setProcessing(false);
          },
        },
      };

      const rzp = new window.Razorpay(options);
      rzp.on('payment.failed', function (response: any) {
        setErrorMsg(response?.error?.description || 'Payment failed or was cancelled.');
        setPaymentStatus('FAILED');
        setProcessing(false);
      });
      rzp.open();
    } catch (err: any) {
      setErrorMsg(err.message || 'Could not initiate online payment.');
      setProcessing(false);
    }
  };

  // Option B / C: Manual UPI or Bank Transfer Submission
  const handleManualSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedMethod || !['upi', 'bank_transfer'].includes(selectedMethod)) return;

    if (!utrNumber.trim() || utrNumber.trim().length < 6) {
      setErrorMsg('Please enter a valid 6+ character UTR / Transaction Reference Number.');
      return;
    }

    try {
      setProcessing(true);
      setErrorMsg(null);
      setSuccessMsg(null);

      let activeOrder = order;
      if (!activeOrder || activeOrder.payment_method !== selectedMethod || !['PENDING', 'VERIFYING'].includes(activeOrder.status)) {
        const orderRes = await ensureOrderCreated(selectedMethod);
        if (!orderRes) {
          setProcessing(false);
          return;
        }
        activeOrder = orderRes.order;
      }

      const submitRes = await fetch('/api/payments/submit-manual', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orderId: activeOrder.id,
          utrNumber: utrNumber.trim(),
          paymentProofNote: proofNote.trim(),
        }),
      });

      const submitData = await submitRes.json();
      if (!submitRes.ok) {
        throw new Error(submitData.error || 'Failed to submit payment reference.');
      }

      setOrder(submitData.order);
      setPaymentStatus('VERIFYING');
      setSuccessMsg(
        'UTR submitted! Your order is now PENDING VERIFICATION. Download access unlocks automatically once the admin confirms your payment.'
      );
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to submit UTR.');
    } finally {
      setProcessing(false);
    }
  };

  const statusBadgeClass = (st: OrderStatus) => {
    switch (st) {
      case 'SUCCESS':
        return 'bg-emerald-50 text-emerald-700 border-emerald-200';
      case 'VERIFYING':
        return 'bg-amber-50 text-amber-800 border-amber-300';
      case 'FAILED':
      case 'REJECTED':
        return 'bg-rose-50 text-rose-700 border-rose-200';
      case 'REFUNDED':
        return 'bg-slate-100 text-slate-700 border-slate-300';
      default:
        return 'bg-indigo-50 text-indigo-700 border-indigo-200';
    }
  };

  const upiDeepLink =
    methods?.upi_id && price > 0
      ? `upi://pay?pa=${encodeURIComponent(methods.upi_id)}&pn=${encodeURIComponent(
          methods.upi_payee_name || 'Kartik Sharma'
        )}&am=${price}&cu=INR&tn=${encodeURIComponent(
          `${project.title} ${version.version_number}`
        )}`
      : null;

  return (
    <div className="w-full max-w-4xl mx-auto px-3 sm:px-6 lg:px-8 py-6 sm:py-12 space-y-6 sm:space-y-8 overflow-x-hidden">
      <Script src="https://checkout.razorpay.com/v1/checkout.js" strategy="lazyOnload" />

      {/* Back Link */}
      <Link
        href={`/projects/${project.slug}#downloads`}
        className="inline-flex items-center gap-2 text-xs font-semibold text-slate-600 hover:text-indigo-600 transition-colors"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Back to {project.title}</span>
      </Link>

      {/* Main Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-200">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-mono uppercase font-bold text-indigo-600">
            <Lock className="w-3.5 h-3.5" />
            <span>Secure App Checkout</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight mt-1">
            Complete Your Purchase
          </h1>
        </div>

        <span
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold border self-start sm:self-auto ${statusBadgeClass(
            paymentStatus
          )}`}
        >
          {paymentStatus === 'SUCCESS' ? (
            <CheckCircle2 className="w-3.5 h-3.5" />
          ) : paymentStatus === 'VERIFYING' ? (
            <Clock className="w-3.5 h-3.5" />
          ) : (
            <Receipt className="w-3.5 h-3.5" />
          )}
          <span>Status: {paymentStatus === 'VERIFYING' ? 'PENDING VERIFICATION' : paymentStatus}</span>
        </span>
      </div>

      {/* Free Version Guard */}
      {isFree ? (
        <div className="p-6 sm:p-8 rounded-3xl bg-emerald-50 border border-emerald-200 text-center space-y-4">
          <CheckCircle2 className="w-12 h-12 text-emerald-600 mx-auto" />
          <h2 className="text-lg font-extrabold text-emerald-950">This Version is Free!</h2>
          <p className="text-xs sm:text-sm text-emerald-800 max-w-md mx-auto">
            {version.version_name} does not require payment. You can download it immediately.
          </p>
          <a
            href={`/api/projects/download?versionId=${encodeURIComponent(version.id)}`}
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold shadow-sm"
          >
            <Download className="w-4 h-4" />
            <span>Free Download Now</span>
          </a>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8">
          {/* Left Summary Column */}
          <div className="lg:col-span-5 space-y-5 order-1 lg:order-2">
            <div className="p-5 sm:p-6 rounded-3xl bg-white border border-slate-200 shadow-sm space-y-5">
              <h2 className="text-sm font-extrabold uppercase tracking-wider text-slate-500 font-mono border-b border-slate-100 pb-3">
                Order Summary
              </h2>

              <div className="flex items-start gap-3.5">
                <img
                  src={iconUrl}
                  alt={project.title}
                  decoding="async"
                  className="w-16 h-16 rounded-2xl object-cover border border-slate-200 shrink-0"
                />
                <div className="min-w-0 space-y-1">
                  <h3 className="font-bold text-slate-900 text-base leading-snug break-words">
                    {project.title}
                  </h3>
                  <p className="text-xs font-semibold text-indigo-600">{version.version_name}</p>
                  <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono text-slate-500">
                    <span>v{version.version_number}</span>
                    <span>•</span>
                    <span>{version.version_type}</span>
                    <span>•</span>
                    <span>{version.file_size}</span>
                  </div>
                </div>
              </div>

              <dl className="space-y-2.5 pt-3 border-t border-slate-100 text-xs">
                <div className="flex justify-between">
                  <dt className="text-slate-500">Selected Version</dt>
                  <dd className="font-semibold text-slate-800 text-right">{version.version_number}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-500">Architecture</dt>
                  <dd className="font-mono text-slate-700">{version.architecture}</dd>
                </div>
                {order?.order_number && (
                  <div className="flex justify-between">
                    <dt className="text-slate-500">Order ID</dt>
                    <dd className="font-mono font-bold text-slate-900">{order.order_number}</dd>
                  </div>
                )}
                <div className="flex justify-between">
                  <dt className="text-slate-500">Original Price</dt>
                  <dd className="font-mono text-slate-700">₹{price.toFixed(2)}</dd>
                </div>
                <div className="flex justify-between pt-3 border-t border-slate-200 text-base font-extrabold text-slate-900">
                  <dt>Final Amount (INR)</dt>
                  <dd className="font-mono text-indigo-600">₹{price.toFixed(2)}</dd>
                </div>
              </dl>

              <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200 text-[11px] text-slate-600 flex items-start gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <span>
                  Lifetime access to this purchased version. Re-download anytime from your Profile → My Purchases.
                </span>
              </div>
            </div>
          </div>

          {/* Right Payment Flow Column */}
          <div className="lg:col-span-7 space-y-5 order-2 lg:order-1 min-w-0">
            {/* Alerts */}
            {errorMsg && (
              <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}

            {successMsg && (
              <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <span>{successMsg}</span>
              </div>
            )}

            {/* Case 1: User Not Logged In */}
            {!user ? (
              <div className="p-6 sm:p-8 rounded-3xl bg-white border border-slate-200 shadow-sm text-center space-y-4">
                <div className="w-12 h-12 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center mx-auto">
                  <LogIn className="w-6 h-6" />
                </div>
                <h2 className="text-lg font-extrabold text-slate-900">Sign In Required to Purchase</h2>
                <p className="text-xs sm:text-sm text-slate-600 max-w-md mx-auto">
                  Your purchase is securely linked to your developer account so you can re-download your software anytime.
                </p>
                <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                  <Link
                    href={`/login?redirect=${encodeURIComponent(
                      `/projects/${project.slug}/checkout?version=${version.id}`
                    )}`}
                  >
                    <Button variant="primary" size="md" leftIcon={<LogIn className="w-4 h-4" />}>
                      Sign In to Continue
                    </Button>
                  </Link>
                  <Link
                    href={`/signup?redirect=${encodeURIComponent(
                      `/projects/${project.slug}/checkout?version=${version.id}`
                    )}`}
                  >
                    <Button variant="outline" size="md">
                      Create Free Account
                    </Button>
                  </Link>
                </div>
              </div>
            ) : purchased ? (
              /* Case 2: Purchase Verified! Unlock Secure Download */
              <div className="p-6 sm:p-8 rounded-3xl bg-white border border-emerald-200 shadow-md space-y-5">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-2xl bg-emerald-100 text-emerald-600 flex items-center justify-center shrink-0">
                    <CheckCircle2 className="w-6 h-6" />
                  </div>
                  <div>
                    <h2 className="text-lg font-extrabold text-slate-900">
                      Purchase Verified &amp; Unlocked
                    </h2>
                    <p className="text-xs text-slate-500">
                      Thank you! Your order {order?.order_number ? `(${order.order_number})` : ''} is verified.
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-3 pt-2">
                  <a
                    href={`/api/projects/download?versionId=${encodeURIComponent(version.id)}`}
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold shadow-sm transition-all"
                  >
                    <Download className="w-4 h-4" />
                    <span>Download {version.version_name}</span>
                  </a>

                  <Link
                    href="/profile#purchases"
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold transition-colors"
                  >
                    <Receipt className="w-4 h-4" />
                    <span>View Receipt in My Purchases</span>
                  </Link>
                </div>
              </div>
            ) : paymentStatus === 'VERIFYING' && order ? (
              /* Case 3: Manual UTR Submitted -> Pending Admin Verification */
              <div className="p-6 sm:p-8 rounded-3xl bg-white border border-amber-300 shadow-sm space-y-5">
                <div className="flex items-start gap-3">
                  <div className="w-11 h-11 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
                    <Clock className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="text-lg font-extrabold text-slate-900">
                      Payment Pending Verification
                    </h2>
                    <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                      We have received your transaction reference. Our admin team verifies manual UPI and bank transfers before granting download access.
                    </p>
                  </div>
                </div>

                <div className="p-4 rounded-2xl bg-amber-50/70 border border-amber-200 space-y-2 text-xs">
                  <div className="flex justify-between">
                    <span className="text-amber-800">Order ID:</span>
                    <span className="font-mono font-bold text-amber-950">{order.order_number}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-amber-800">Submitted UTR / Ref:</span>
                    <span className="font-mono font-bold text-amber-950">{order.utr_number}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-amber-800">Method:</span>
                    <span className="font-semibold uppercase text-amber-950">{order.payment_method}</span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <Link href="/profile#purchases">
                    <Button variant="primary" size="sm" leftIcon={<Receipt className="w-4 h-4" />}>
                      Track Status in My Purchases
                    </Button>
                  </Link>
                  <button
                    type="button"
                    onClick={() => window.location.reload()}
                    className="px-4 py-2 rounded-xl text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
                  >
                    Refresh Status
                  </button>
                </div>
              </div>
            ) : loadingMethods ? (
              <div className="p-12 rounded-3xl bg-white border border-slate-200 flex flex-col items-center justify-center space-y-3 text-xs text-slate-500">
                <Loader2 className="w-6 h-6 animate-spin text-indigo-600" />
                <span>Loading available payment methods...</span>
              </div>
            ) : !methods?.gateway_enabled && !methods?.upi_enabled && !methods?.bank_enabled ? (
              <div className="p-6 sm:p-8 rounded-3xl bg-white border border-slate-200 text-center space-y-3">
                <AlertCircle className="w-10 h-10 text-amber-500 mx-auto" />
                <h2 className="text-base font-bold text-slate-900">
                  No Payment Methods Enabled Yet
                </h2>
                <p className="text-xs text-slate-500 max-w-md mx-auto">
                  The site administrator has not enabled any payment methods in Admin → Payment Settings yet.
                </p>
              </div>
            ) : (
              /* Case 4: Payment Method Selection & Execution */
              <div className="p-5 sm:p-7 rounded-3xl bg-white border border-slate-200 shadow-sm space-y-6">
                <div className="space-y-2">
                  <h2 className="text-base font-extrabold text-slate-900">Select Payment Method</h2>
                  <p className="text-xs text-slate-500">
                    Choose your preferred method below. All prices are in Indian Rupees (₹).
                  </p>
                </div>

                {/* Method Selector Cards */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {methods?.gateway_enabled && (
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedMethod('razorpay');
                        setErrorMsg(null);
                      }}
                      className={`p-3.5 rounded-2xl border text-left transition-all cursor-pointer space-y-1.5 ${
                        selectedMethod === 'razorpay'
                          ? 'bg-indigo-50 border-indigo-600 ring-2 ring-indigo-100'
                          : 'bg-slate-50 border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      <CreditCard className="w-5 h-5 text-indigo-600" />
                      <div className="text-xs font-bold text-slate-900">Online Gateway</div>
                      <div className="text-[10px] text-slate-500">UPI, Cards, Netbanking</div>
                    </button>
                  )}

                  {methods?.upi_enabled && (
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedMethod('upi');
                        setErrorMsg(null);
                      }}
                      className={`p-3.5 rounded-2xl border text-left transition-all cursor-pointer space-y-1.5 ${
                        selectedMethod === 'upi'
                          ? 'bg-indigo-50 border-indigo-600 ring-2 ring-indigo-100'
                          : 'bg-slate-50 border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      <QrCode className="w-5 h-5 text-emerald-600" />
                      <div className="text-xs font-bold text-slate-900">Manual UPI / QR</div>
                      <div className="text-[10px] text-slate-500">GPay, PhonePe, Paytm</div>
                    </button>
                  )}

                  {methods?.bank_enabled && (
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedMethod('bank_transfer');
                        setErrorMsg(null);
                      }}
                      className={`p-3.5 rounded-2xl border text-left transition-all cursor-pointer space-y-1.5 ${
                        selectedMethod === 'bank_transfer'
                          ? 'bg-indigo-50 border-indigo-600 ring-2 ring-indigo-100'
                          : 'bg-slate-50 border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      <Landmark className="w-5 h-5 text-sky-600" />
                      <div className="text-xs font-bold text-slate-900">Bank Transfer</div>
                      <div className="text-[10px] text-slate-500">IMPS / NEFT / RTGS</div>
                    </button>
                  )}
                </div>

                {/* Option A: Online Razorpay Panel */}
                {selectedMethod === 'razorpay' && methods?.gateway_enabled && (
                  <div className="p-5 rounded-2xl bg-indigo-50/50 border border-indigo-200 space-y-4">
                    <div className="flex items-start gap-3">
                      <ShieldCheck className="w-5 h-5 text-indigo-600 shrink-0 mt-0.5" />
                      <div className="space-y-1">
                        <h3 className="text-sm font-bold text-slate-900">
                          Instant Verification via Razorpay
                        </h3>
                        <p className="text-xs text-slate-600 leading-relaxed">
                          Pay securely using UPI QR, GPay, PhonePe, Debit/Credit Card, or Netbanking. Download access unlocks immediately upon server verification.
                        </p>
                      </div>
                    </div>

                    <Button
                      type="button"
                      variant="primary"
                      size="lg"
                      className="w-full"
                      isLoading={processing}
                      onClick={handleRazorpayPayment}
                      leftIcon={<Lock className="w-4 h-4" />}
                    >
                      Pay ₹{price.toFixed(2)} Online Now
                    </Button>
                  </div>
                )}

                {/* Option B: Manual UPI Payment Panel */}
                {selectedMethod === 'upi' && methods?.upi_enabled && (
                  <form onSubmit={handleManualSubmit} className="space-y-5">
                    <div className="p-4 sm:p-5 rounded-2xl bg-slate-50 border border-slate-200 space-y-4">
                      <div className="flex flex-col sm:flex-row items-center gap-5">
                        {methods.upi_qr_url && (
                          <div className="w-40 h-40 rounded-2xl bg-white border border-slate-200 p-2 shadow-2xs shrink-0">
                            <img
                              src={methods.upi_qr_url}
                              alt="UPI Payment QR Code"
                              loading="lazy"
                              decoding="async"
                              className="w-full h-full object-contain rounded-xl"
                            />
                          </div>
                        )}

                        <div className="space-y-3 flex-1 w-full text-center sm:text-left min-w-0">
                          <div>
                            <span className="text-[10px] font-mono uppercase tracking-wider text-slate-500 block">
                              Payee Name
                            </span>
                            <span className="text-sm font-bold text-slate-900">
                              {methods.upi_payee_name || 'Kartik Sharma'}
                            </span>
                          </div>

                          {methods.upi_id && (
                            <div>
                              <span className="text-[10px] font-mono uppercase tracking-wider text-slate-500 block">
                                UPI ID
                              </span>
                              <div className="mt-1 flex items-center justify-between gap-2 p-2.5 rounded-xl bg-white border border-slate-200">
                                <span className="font-mono text-xs font-bold text-indigo-600 truncate">
                                  {methods.upi_id}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => handleCopy('upi', methods.upi_id!)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-[11px] font-semibold text-slate-700 shrink-0 cursor-pointer"
                                >
                                  {copiedKey === 'upi' ? (
                                    <Check className="w-3 h-3 text-emerald-600" />
                                  ) : (
                                    <Copy className="w-3 h-3" />
                                  )}
                                  <span>{copiedKey === 'upi' ? 'Copied' : 'Copy'}</span>
                                </button>
                              </div>
                            </div>
                          )}

                          {upiDeepLink && (
                            <a
                              href={upiDeepLink}
                              className="inline-flex sm:hidden items-center justify-center gap-1.5 w-full px-4 py-2.5 rounded-xl bg-emerald-600 text-white text-xs font-bold"
                            >
                              <Smartphone className="w-4 h-4" />
                              <span>Open UPI App (₹{price})</span>
                            </a>
                          )}
                        </div>
                      </div>

                      <p className="text-[11px] text-slate-500 leading-relaxed border-t border-slate-200 pt-3">
                        1. Scan the QR code or copy the UPI ID above and pay exactly <strong>₹{price.toFixed(2)}</strong>.<br />
                        2. Enter your 12-digit <strong>UTR / Transaction Reference Number</strong> below for verification.
                      </p>
                    </div>

                    <Input
                      label="UTR / Transaction Reference Number *"
                      placeholder="e.g. 431209876543"
                      value={utrNumber}
                      onChange={(e) => setUtrNumber(e.target.value)}
                      required
                    />

                    <Input
                      label="Payment Note / Sender Name (Optional)"
                      placeholder="e.g. Paid via Google Pay from Rahul"
                      value={proofNote}
                      onChange={(e) => setProofNote(e.target.value)}
                    />

                    <Button
                      type="submit"
                      variant="primary"
                      size="lg"
                      className="w-full"
                      isLoading={processing}
                      leftIcon={<CheckCircle2 className="w-4 h-4" />}
                    >
                      Submit UTR for Verification
                    </Button>
                  </form>
                )}

                {/* Option C: Bank Transfer Panel */}
                {selectedMethod === 'bank_transfer' && methods?.bank_enabled && (
                  <form onSubmit={handleManualSubmit} className="space-y-5">
                    <div className="p-4 sm:p-5 rounded-2xl bg-slate-50 border border-slate-200 space-y-3 text-xs">
                      <h3 className="font-bold text-slate-900 text-sm">Bank Account Details</h3>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="p-3 rounded-xl bg-white border border-slate-200">
                          <span className="text-[10px] text-slate-400 uppercase block">Account Holder</span>
                          <span className="font-bold text-slate-900">
                            {methods.bank_account_holder || '—'}
                          </span>
                        </div>
                        <div className="p-3 rounded-xl bg-white border border-slate-200">
                          <span className="text-[10px] text-slate-400 uppercase block">Bank Name</span>
                          <span className="font-bold text-slate-900">
                            {methods.bank_name || '—'}
                          </span>
                        </div>
                        <div className="p-3 rounded-xl bg-white border border-slate-200 flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <span className="text-[10px] text-slate-400 uppercase block">Account Number</span>
                            <span className="font-mono font-bold text-indigo-600 break-all">
                              {methods.bank_account_number || '—'}
                            </span>
                          </div>
                          {methods.bank_account_number && (
                            <button
                              type="button"
                              onClick={() => handleCopy('acc', methods.bank_account_number!)}
                              className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 shrink-0 cursor-pointer"
                            >
                              {copiedKey === 'acc' ? (
                                <Check className="w-3.5 h-3.5 text-emerald-600" />
                              ) : (
                                <Copy className="w-3.5 h-3.5" />
                              )}
                            </button>
                          )}
                        </div>
                        <div className="p-3 rounded-xl bg-white border border-slate-200 flex items-center justify-between gap-2">
                          <div>
                            <span className="text-[10px] text-slate-400 uppercase block">IFSC Code</span>
                            <span className="font-mono font-bold text-slate-900">
                              {methods.bank_ifsc || '—'}
                            </span>
                          </div>
                          {methods.bank_ifsc && (
                            <button
                              type="button"
                              onClick={() => handleCopy('ifsc', methods.bank_ifsc!)}
                              className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 shrink-0 cursor-pointer"
                            >
                              {copiedKey === 'ifsc' ? (
                                <Check className="w-3.5 h-3.5 text-emerald-600" />
                              ) : (
                                <Copy className="w-3.5 h-3.5" />
                              )}
                            </button>
                          )}
                        </div>
                      </div>
                      {methods.bank_branch && (
                        <div className="text-[11px] text-slate-500">
                          Branch: <strong>{methods.bank_branch}</strong>
                        </div>
                      )}
                    </div>

                    <Input
                      label="Bank UTR / IMPS / NEFT Reference Number *"
                      placeholder="e.g. SBIN00012345678"
                      value={utrNumber}
                      onChange={(e) => setUtrNumber(e.target.value)}
                      required
                    />

                    <Input
                      label="Transfer Details / Sender Account Name (Optional)"
                      placeholder="e.g. Transferred via IMPS from HDFC"
                      value={proofNote}
                      onChange={(e) => setProofNote(e.target.value)}
                    />

                    <Button
                      type="submit"
                      variant="primary"
                      size="lg"
                      className="w-full"
                      isLoading={processing}
                      leftIcon={<CheckCircle2 className="w-4 h-4" />}
                    >
                      Submit Bank Reference for Verification
                    </Button>
                  </form>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

