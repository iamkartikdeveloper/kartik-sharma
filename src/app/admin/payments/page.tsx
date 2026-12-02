'use client';

import React, { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import { Order, OrderStatus, Payment } from '@/types/database';
import { Button } from '@/components/ui/Button';
import { formatDate } from '@/lib/utils/reading-time';
import {
  CreditCard,
  CheckCircle2,
  XCircle,
  Clock,
  RefreshCw,
  Search,
  AlertCircle,
  IndianRupee,
  Download,
  FolderGit2,
  RotateCcw,
  Wallet,
  Database,
} from 'lucide-react';

interface DashboardStats {
  totalApps: number;
  freeApps: number;
  paidApps: number;
  totalOrders: number;
  totalRevenue: number;
  pendingPayments: number;
  successfulPayments: number;
  totalDownloads: number;
}

export default function AdminPaymentsPage() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [stats, setStats] = useState<DashboardStats>({
    totalApps: 0,
    freeApps: 0,
    paidApps: 0,
    totalOrders: 0,
    totalRevenue: 0,
    pendingPayments: 0,
    successfulPayments: 0,
    totalDownloads: 0,
  });
  const [loading, setLoading] = useState(true);
  const [setupNeeded, setSetupNeeded] = useState(false);
  const [activeTab, setActiveTab] = useState<'orders' | 'payments'>('orders');
  const [statusFilter, setStatusFilter] = useState<'ALL' | OrderStatus>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [actionLoadingId, setActionLoadingId] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    loadOrders();
  }, []);

  const loadOrders = async () => {
    try {
      setLoading(true);
      const res = await fetch('/api/admin/orders');
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load orders.');

      setOrders(data.orders || []);
      setPayments(data.payments || []);
      if (data.stats) setStats(data.stats);
      setSetupNeeded(Boolean(data.setupNeeded));
    } catch (err: any) {
      setNotice({ type: 'error', text: err.message });
    } finally {
      setLoading(false);
    }
  };

  const handleOrderAction = async (orderId: string, action: 'approve' | 'reject' | 'refund') => {
    let adminNotes = '';
    if (action === 'reject') {
      const reason = window.prompt('Enter rejection reason (optional):', 'UTR number could not be verified');
      if (reason === null) return;
      adminNotes = reason;
    } else if (action === 'refund') {
      if (!window.confirm('Issue refund and revoke download access for this customer?')) return;
      adminNotes = 'Refunded by administrator';
    } else if (action === 'approve') {
      if (!window.confirm('Confirm you have verified this payment in your bank/UPI app and grant download access?')) {
        return;
      }
      adminNotes = 'Verified and approved by administrator';
    }

    try {
      setActionLoadingId(orderId);
      setNotice(null);

      const res = await fetch('/api/admin/orders', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderId, action, adminNotes }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Action failed');

      setNotice({ type: 'success', text: data.message });
      await loadOrders();
    } catch (err: any) {
      setNotice({ type: 'error', text: err.message });
    } finally {
      setActionLoadingId(null);
    }
  };

  const pendingManualOrders = useMemo(
    () => orders.filter((o) => o.status === 'VERIFYING'),
    [orders]
  );

  const filteredOrders = useMemo(() => {
    return orders.filter((o) => {
      const matchesStatus = statusFilter === 'ALL' || o.status === statusFilter;
      const q = searchQuery.toLowerCase().trim();
      const matchesSearch =
        !q ||
        o.order_number.toLowerCase().includes(q) ||
        (o.user_email && o.user_email.toLowerCase().includes(q)) ||
        (o.user_name && o.user_name.toLowerCase().includes(q)) ||
        (o.utr_number && o.utr_number.toLowerCase().includes(q)) ||
        (o.project?.title && o.project.title.toLowerCase().includes(q));
      return matchesStatus && matchesSearch;
    });
  }, [orders, statusFilter, searchQuery]);

  const statusBadge = (status: OrderStatus) => {
    const styles: Record<OrderStatus, string> = {
      SUCCESS: 'bg-emerald-50 text-emerald-700 border-emerald-200',
      VERIFYING: 'bg-amber-50 text-amber-800 border-amber-300',
      PENDING: 'bg-indigo-50 text-indigo-700 border-indigo-200',
      FAILED: 'bg-rose-50 text-rose-700 border-rose-200',
      REJECTED: 'bg-rose-50 text-rose-800 border-rose-300',
      REFUNDED: 'bg-slate-100 text-slate-700 border-slate-300',
    };
    return (
      <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${styles[status]}`}>
        {status === 'VERIFYING' ? 'PENDING VERIFICATION' : status}
      </span>
    );
  };

  return (
    <div className="space-y-8 max-w-7xl mx-auto pb-16">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-200">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight flex items-center gap-2.5">
            <CreditCard className="w-7 h-7 text-indigo-600 shrink-0" />
            <span>Orders &amp; Payment Verification</span>
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 mt-1">
            Verify manual UPI/bank UTR submissions, monitor Razorpay orders, and manage refunds.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link href="/admin/payment-settings">
            <Button size="md" variant="outline" leftIcon={<Wallet className="w-4 h-4" />}>
              Payment Settings
            </Button>
          </Link>
          <Button
            size="md"
            variant="secondary"
            onClick={loadOrders}
            isLoading={loading}
            leftIcon={<RefreshCw className="w-4 h-4" />}
          >
            Refresh
          </Button>
        </div>
      </div>

      {setupNeeded && (
        <div className="p-5 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs space-y-2">
          <div className="flex items-center gap-2 font-bold text-sm">
            <Database className="w-4 h-4 text-amber-600" />
            <span>Database Migration Required</span>
          </div>
          <p>
            Run <code className="font-mono bg-amber-100 px-1.5 py-0.5 rounded">supabase/projects_paid_marketplace_migration.sql</code> in your Supabase SQL Editor to activate orders, payments, and version-wise pricing tables.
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

      {/* 8 Dashboard Statistics Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-2xs">
          <span className="text-[11px] font-mono uppercase font-bold text-slate-500 flex items-center gap-1">
            <FolderGit2 className="w-3.5 h-3.5 text-indigo-600" />
            Total Applications
          </span>
          <div className="text-2xl font-extrabold text-slate-900 mt-1 font-mono">{stats.totalApps}</div>
        </div>

        <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-2xs">
          <span className="text-[11px] font-mono uppercase font-bold text-emerald-600">
            Total Free Apps
          </span>
          <div className="text-2xl font-extrabold text-emerald-700 mt-1 font-mono">{stats.freeApps}</div>
        </div>

        <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-2xs">
          <span className="text-[11px] font-mono uppercase font-bold text-purple-600">
            Total Paid Apps
          </span>
          <div className="text-2xl font-extrabold text-purple-700 mt-1 font-mono">{stats.paidApps}</div>
        </div>

        <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-2xs">
          <span className="text-[11px] font-mono uppercase font-bold text-sky-600 flex items-center gap-1">
            <Download className="w-3.5 h-3.5" />
            Total Downloads
          </span>
          <div className="text-2xl font-extrabold text-sky-700 mt-1 font-mono">{stats.totalDownloads}</div>
        </div>

        <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-2xs">
          <span className="text-[11px] font-mono uppercase font-bold text-slate-500">Total Orders</span>
          <div className="text-2xl font-extrabold text-slate-900 mt-1 font-mono">{stats.totalOrders}</div>
        </div>

        <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-2xs">
          <span className="text-[11px] font-mono uppercase font-bold text-emerald-600 flex items-center gap-1">
            <IndianRupee className="w-3.5 h-3.5" />
            Total Revenue
          </span>
          <div className="text-2xl font-extrabold text-emerald-700 mt-1 font-mono">
            ₹{stats.totalRevenue.toFixed(0)}
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-2xs">
          <span className="text-[11px] font-mono uppercase font-bold text-amber-600">
            Pending Payments
          </span>
          <div className="text-2xl font-extrabold text-amber-700 mt-1 font-mono">
            {stats.pendingPayments}
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-2xs">
          <span className="text-[11px] font-mono uppercase font-bold text-indigo-600">
            Successful Payments
          </span>
          <div className="text-2xl font-extrabold text-indigo-700 mt-1 font-mono">
            {stats.successfulPayments}
          </div>
        </div>
      </div>

      {/* Pending Manual Verification Queue */}
      {pendingManualOrders.length > 0 && (
        <div className="p-5 sm:p-6 rounded-3xl bg-amber-50/70 border border-amber-300 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-extrabold text-amber-950 flex items-center gap-2">
              <Clock className="w-5 h-5 text-amber-600" />
              <span>Pending Manual Verifications ({pendingManualOrders.length})</span>
            </h2>
            <span className="text-xs font-medium text-amber-800">
              Verify UTR numbers against your bank / UPI app before approving
            </span>
          </div>

          <div className="space-y-3">
            {pendingManualOrders.map((ord) => (
              <div
                key={ord.id}
                className="p-4 rounded-2xl bg-white border border-amber-200 flex flex-col lg:flex-row lg:items-center justify-between gap-4 shadow-2xs"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono font-bold text-xs text-indigo-600">
                      {ord.order_number}
                    </span>
                    <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-[10px] font-bold uppercase">
                      {ord.payment_method}
                    </span>
                    <span className="font-mono font-extrabold text-sm text-emerald-700">
                      ₹{Number(ord.final_amount).toFixed(2)}
                    </span>
                  </div>

                  <p className="text-xs font-bold text-slate-900">
                    {ord.project?.title || 'App'} —{' '}
                    <span className="text-indigo-600">{ord.version?.version_name || 'Version'}</span>
                  </p>

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
                    <span>
                      Customer: <strong>{ord.user_name || ord.user_email}</strong> ({ord.user_email})
                    </span>
                    <span>
                      UTR / Ref:{' '}
                      <strong className="font-mono text-slate-900 bg-amber-50 px-1.5 py-0.5 rounded border border-amber-200">
                        {ord.utr_number || '—'}
                      </strong>
                    </span>
                  </div>
                  {ord.payment_proof_note && (
                    <p className="text-[11px] text-slate-500 italic">Note: {ord.payment_proof_note}</p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <Button
                    size="sm"
                    variant="primary"
                    isLoading={actionLoadingId === ord.id}
                    onClick={() => handleOrderAction(ord.id, 'approve')}
                    leftIcon={<CheckCircle2 className="w-3.5 h-3.5" />}
                  >
                    Approve &amp; Unlock
                  </Button>
                  <Button
                    size="sm"
                    variant="danger"
                    disabled={actionLoadingId === ord.id}
                    onClick={() => handleOrderAction(ord.id, 'reject')}
                    leftIcon={<XCircle className="w-3.5 h-3.5" />}
                  >
                    Reject
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Tabs: All Orders / Payment History */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex rounded-xl bg-white p-1 border border-slate-200 shadow-2xs">
            <button
              onClick={() => setActiveTab('orders')}
              className={`px-4 py-2 rounded-lg text-xs font-bold cursor-pointer ${
                activeTab === 'orders' ? 'bg-indigo-600 text-white' : 'text-slate-600'
              }`}
            >
              All Orders ({orders.length})
            </button>
            <button
              onClick={() => setActiveTab('payments')}
              className={`px-4 py-2 rounded-lg text-xs font-bold cursor-pointer ${
                activeTab === 'payments' ? 'bg-indigo-600 text-white' : 'text-slate-600'
              }`}
            >
              Payment Logs ({payments.length})
            </button>
          </div>

          {activeTab === 'orders' && (
            <div className="flex flex-wrap items-center gap-2 flex-1 justify-end">
              <div className="relative min-w-[220px]">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search order ID, email, UTR..."
                  className="w-full pl-9 pr-3 py-2 rounded-xl bg-white border border-slate-200 text-xs focus:outline-none focus:border-indigo-600"
                />
              </div>

              <select
                value={statusFilter}
                onChange={(e: any) => setStatusFilter(e.target.value)}
                className="px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-slate-700 cursor-pointer"
              >
                <option value="ALL">All Statuses</option>
                <option value="VERIFYING">Pending Verification</option>
                <option value="PENDING">Pending</option>
                <option value="SUCCESS">Success</option>
                <option value="FAILED">Failed</option>
                <option value="REJECTED">Rejected</option>
                <option value="REFUNDED">Refunded</option>
              </select>
            </div>
          )}
        </div>

        {activeTab === 'orders' ? (
          <div className="bg-white border border-slate-200 rounded-3xl overflow-hidden shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-slate-600">
                <thead className="bg-slate-50 border-b border-slate-200 text-[11px] font-mono uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="py-3.5 px-4 font-bold">Order ID</th>
                    <th className="py-3.5 px-4 font-bold">Customer</th>
                    <th className="py-3.5 px-4 font-bold">App &amp; Version</th>
                    <th className="py-3.5 px-4 font-bold">Amount</th>
                    <th className="py-3.5 px-4 font-bold">Method / UTR</th>
                    <th className="py-3.5 px-4 font-bold">Status</th>
                    <th className="py-3.5 px-4 font-bold text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredOrders.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-12 text-center text-slate-400">
                        No orders found.
                      </td>
                    </tr>
                  ) : (
                    filteredOrders.map((ord) => (
                      <tr key={ord.id} className="hover:bg-slate-50/70">
                        <td className="py-3.5 px-4 font-mono font-bold text-slate-900 whitespace-nowrap">
                          {ord.order_number}
                          <span className="block text-[10px] text-slate-400 font-normal">
                            {formatDate(ord.created_at)}
                          </span>
                        </td>
                        <td className="py-3.5 px-4">
                          <span className="font-semibold text-slate-900 block">
                            {ord.user_name || 'Customer'}
                          </span>
                          <span className="text-[11px] text-slate-500">{ord.user_email}</span>
                        </td>
                        <td className="py-3.5 px-4">
                          <span className="font-bold text-slate-900 block">
                            {ord.project?.title || 'App'}
                          </span>
                          <span className="text-[11px] text-indigo-600 font-mono">
                            {ord.version?.version_name || 'Version'}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 font-mono font-bold text-slate-900 whitespace-nowrap">
                          ₹{Number(ord.final_amount).toFixed(2)}
                        </td>
                        <td className="py-3.5 px-4">
                          <span className="uppercase text-[10px] font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                            {ord.payment_method}
                          </span>
                          <span className="block font-mono text-[11px] text-slate-600 mt-1">
                            {ord.utr_number || ord.gateway_payment_id || '—'}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">{statusBadge(ord.status)}</td>
                        <td className="py-3.5 px-4 text-right whitespace-nowrap">
                          <div className="flex items-center justify-end gap-1.5">
                            {['PENDING', 'VERIFYING'].includes(ord.status) && (
                              <>
                                <button
                                  onClick={() => handleOrderAction(ord.id, 'approve')}
                                  disabled={actionLoadingId === ord.id}
                                  className="px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 text-[11px] font-bold cursor-pointer"
                                >
                                  Approve
                                </button>
                                <button
                                  onClick={() => handleOrderAction(ord.id, 'reject')}
                                  disabled={actionLoadingId === ord.id}
                                  className="px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-[11px] font-bold cursor-pointer"
                                >
                                  Reject
                                </button>
                              </>
                            )}
                            {ord.status === 'SUCCESS' && (
                              <button
                                onClick={() => handleOrderAction(ord.id, 'refund')}
                                disabled={actionLoadingId === ord.id}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 text-[11px] font-semibold cursor-pointer"
                              >
                                <RotateCcw className="w-3 h-3" />
                                <span>Refund</span>
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          <div className="bg-white border border-slate-200 rounded-3xl overflow-hidden shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-slate-600">
                <thead className="bg-slate-50 border-b border-slate-200 text-[11px] font-mono uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="py-3.5 px-4 font-bold">Date</th>
                    <th className="py-3.5 px-4 font-bold">Method</th>
                    <th className="py-3.5 px-4 font-bold">Transaction / UTR</th>
                    <th className="py-3.5 px-4 font-bold">Amount</th>
                    <th className="py-3.5 px-4 font-bold">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {payments.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-12 text-center text-slate-400">
                        No payment transaction logs recorded yet.
                      </td>
                    </tr>
                  ) : (
                    payments.map((p) => (
                      <tr key={p.id}>
                        <td className="py-3 px-4 font-mono text-[11px]">
                          {formatDate(p.created_at)}
                        </td>
                        <td className="py-3 px-4 uppercase font-bold text-[11px]">{p.method}</td>
                        <td className="py-3 px-4 font-mono">{p.utr_number || p.transaction_id || '—'}</td>
                        <td className="py-3 px-4 font-mono font-bold text-slate-900">
                          ₹{Number(p.amount).toFixed(2)}
                        </td>
                        <td className="py-3 px-4">{statusBadge(p.status)}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

