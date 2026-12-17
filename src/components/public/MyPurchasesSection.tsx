'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { Order, OrderStatus } from '@/types/database';
import { formatDate } from '@/lib/utils/reading-time';
import {
  ShoppingBag,
  Download,
  Receipt,
  Clock,
  CheckCircle2,
  XCircle,
  AlertCircle,
  X,
  ExternalLink,
  Loader2,
  ShieldCheck,
} from 'lucide-react';

export function MyPurchasesSection() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [purchasedIds, setPurchasedIds] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [receiptOrder, setReceiptOrder] = useState<Order | null>(null);

  useEffect(() => {
    loadPurchases();
  }, []);

  const loadPurchases = async () => {
    try {
      setLoading(true);
      const res = await fetch('/api/payments/my-purchases');
      if (!res.ok) return;
      const data = await res.json();
      setOrders(data.orders || []);

      const activeSet = new Set<string>();
      (data.purchases || []).forEach((p: any) => {
        if (p.status === 'active' && p.version_id) {
          activeSet.add(p.version_id);
        }
      });
      (data.orders || []).forEach((o: Order) => {
        if (o.status === 'SUCCESS' && o.version_id) {
          activeSet.add(o.version_id);
        }
      });
      setPurchasedIds(activeSet);
    } catch (err) {
      console.error('Failed to load purchases:', err);
    } finally {
      setLoading(false);
    }
  };

  const statusBadge = (status: OrderStatus) => {
    switch (status) {
      case 'SUCCESS':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
            <CheckCircle2 className="w-3 h-3" />
            <span>VERIFIED</span>
          </span>
        );
      case 'VERIFYING':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-300">
            <Clock className="w-3 h-3" />
            <span>PENDING VERIFICATION</span>
          </span>
        );
      case 'PENDING':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">
            <Clock className="w-3 h-3" />
            <span>PENDING PAYMENT</span>
          </span>
        );
      case 'REJECTED':
      case 'FAILED':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-rose-50 text-rose-700 border border-rose-200">
            <XCircle className="w-3 h-3" />
            <span>{status}</span>
          </span>
        );
      case 'REFUNDED':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-700 border border-slate-300">
            <AlertCircle className="w-3 h-3" />
            <span>REFUNDED</span>
          </span>
        );
    }
  };

  return (
    <section
      id="purchases"
      className="p-5 sm:p-8 rounded-3xl bg-white border border-slate-200 shadow-sm space-y-6 scroll-mt-24"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
        <div>
          <h2 className="text-base sm:text-lg font-extrabold text-slate-900 flex items-center gap-2">
            <ShoppingBag className="w-5 h-5 text-indigo-600 shrink-0" />
            <span>My Purchases &amp; Orders</span>
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Access your purchased app versions, view payment receipts, and track manual verification requests.
          </p>
        </div>

        <Link
          href="/projects"
          className="text-xs font-bold text-indigo-600 hover:text-indigo-700 inline-flex items-center gap-1"
        >
          <span>Browse Marketplace</span>
          <ExternalLink className="w-3.5 h-3.5" />
        </Link>
      </div>

      {loading ? (
        <div className="py-10 flex flex-col items-center justify-center space-y-2 text-xs text-slate-500">
          <Loader2 className="w-5 h-5 animate-spin text-indigo-600" />
          <span>Loading your purchases...</span>
        </div>
      ) : orders.length === 0 ? (
        <div className="p-8 rounded-2xl bg-slate-50 border border-dashed border-slate-200 text-center space-y-2">
          <ShoppingBag className="w-9 h-9 text-slate-300 mx-auto" />
          <h3 className="text-sm font-bold text-slate-800">No purchases yet</h3>
          <p className="text-xs text-slate-500 max-w-sm mx-auto">
            Apps and premium versions you purchase will appear here with instant re-download links and receipts.
          </p>
          <div className="pt-2">
            <Link
              href="/projects"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold"
            >
              Explore Apps &amp; Projects
            </Link>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {orders.map((ord) => {
            const icon =
              ord.project?.icon_url ||
              ord.project?.thumbnail_url ||
              'https://images.unsplash.com/photo-1607252650355-f7fd0460ccdb?auto=format&fit=crop&q=80&w=150';
            const canDownload = ord.status === 'SUCCESS' && purchasedIds.has(ord.version_id);

            return (
              <div
                key={ord.id}
                className="p-4 sm:p-5 rounded-2xl bg-slate-50/70 border border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-4"
              >
                <div className="flex items-start gap-3.5 min-w-0">
                  <img
                    src={icon}
                    alt={ord.project?.title || 'App'}
                    loading="lazy"
                    decoding="async"
                    className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl object-cover border border-slate-200 shrink-0"
                  />
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-bold text-slate-900 text-sm truncate">
                        {ord.project?.title || 'Application'}
                      </h3>
                      {statusBadge(ord.status)}
                    </div>

                    <p className="text-xs font-semibold text-indigo-600">
                      {ord.version?.version_name || 'App Version'}{' '}
                      {ord.version?.version_number ? `(v${ord.version.version_number})` : ''}
                    </p>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-mono text-slate-500">
                      <span>Order: {ord.order_number}</span>
                      <span>•</span>
                      <span className="font-bold text-slate-800">
                        ₹{Number(ord.final_amount).toFixed(2)}
                      </span>
                      <span>•</span>
                      <span className="uppercase">{ord.payment_method}</span>
                      {(ord.utr_number || ord.gateway_payment_id) && (
                        <>
                          <span>•</span>
                          <span>TXN: {ord.utr_number || ord.gateway_payment_id}</span>
                        </>
                      )}
                    </div>

                    {ord.status === 'VERIFYING' && (
                      <p className="text-[11px] text-amber-700 pt-1">
                        Your manual UTR submission is awaiting admin verification.
                      </p>
                    )}
                    {ord.status === 'REJECTED' && ord.admin_notes && (
                      <p className="text-[11px] text-rose-600 pt-1">Reason: {ord.admin_notes}</p>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setReceiptOrder(ord)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white hover:bg-slate-100 border border-slate-200 text-slate-700 text-xs font-semibold cursor-pointer"
                  >
                    <Receipt className="w-3.5 h-3.5" />
                    <span>Receipt</span>
                  </button>

                  {canDownload ? (
                    <a
                      href={`/api/projects/download?versionId=${encodeURIComponent(ord.version_id)}`}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-xs"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Download</span>
                    </a>
                  ) : ord.status === 'PENDING' && ord.project?.slug ? (
                    <Link
                      href={`/projects/${ord.project.slug}/checkout?version=${encodeURIComponent(
                        ord.version_id
                      )}`}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold"
                    >
                      <span>Complete Payment</span>
                    </Link>
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Payment Receipt Modal */}
      {receiptOrder && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white border border-slate-200 rounded-3xl p-6 space-y-5 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-indigo-600" />
                <h3 className="text-base font-extrabold text-slate-900">Payment Receipt</h3>
              </div>
              <button
                onClick={() => setReceiptOrder(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <dl className="space-y-2.5 text-xs">
              <div className="flex justify-between">
                <dt className="text-slate-500">Order ID</dt>
                <dd className="font-mono font-bold text-slate-900">{receiptOrder.order_number}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-500">Application</dt>
                <dd className="font-bold text-slate-900">{receiptOrder.project?.title}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-500">Version</dt>
                <dd className="font-semibold text-indigo-600">{receiptOrder.version?.version_name}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-500">Payment Method</dt>
                <dd className="uppercase font-semibold text-slate-800">
                  {receiptOrder.payment_method}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-500">Transaction / UTR ID</dt>
                <dd className="font-mono text-slate-800">
                  {receiptOrder.gateway_payment_id || receiptOrder.utr_number || '—'}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-500">Date</dt>
                <dd className="text-slate-700">{formatDate(receiptOrder.created_at)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-500">Status</dt>
                <dd>{statusBadge(receiptOrder.status)}</dd>
              </div>
              <div className="flex justify-between pt-3 border-t border-slate-200 text-sm font-extrabold">
                <dt className="text-slate-900">Amount Paid</dt>
                <dd className="font-mono text-indigo-600">
                  ₹{Number(receiptOrder.final_amount).toFixed(2)} INR
                </dd>
              </div>
            </dl>

            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => window.print()}
                className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold cursor-pointer"
              >
                Print Receipt
              </button>
              <button
                onClick={() => setReceiptOrder(null)}
                className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

