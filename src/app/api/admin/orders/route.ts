import { NextRequest, NextResponse } from 'next/server';
import { requireAdminUser } from '@/lib/supabase/server-auth';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const { supabase, user, isAdmin } = await requireAdminUser();
    if (!user || !isAdmin) {
      return NextResponse.json({ error: 'Unauthorized: Admin access required.' }, { status: 403 });
    }

    // Fetch Orders with related Project & Version info
    const { data: orders, error: ordErr } = await supabase
      .from('orders')
      .select(`
        *,
        project:projects(id, title, slug, icon_url, thumbnail_url, platform),
        version:project_versions(id, version_name, version_number, version_type, file_size, pricing_type, price)
      `)
      .order('created_at', { ascending: false });

    if (ordErr && ordErr.code === 'PGRST205') {
      return NextResponse.json({
        orders: [],
        payments: [],
        stats: {
          totalApps: 0,
          freeApps: 0,
          paidApps: 0,
          totalOrders: 0,
          totalRevenue: 0,
          pendingPayments: 0,
          successfulPayments: 0,
          totalDownloads: 0,
        },
        setupNeeded: true,
      });
    }

    // Fetch Payments history
    const { data: payments } = await supabase
      .from('payments')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(200);

    // Fetch Projects for dashboard statistics
    const { data: projects } = await supabase
      .from('projects')
      .select('id, pricing_type, price, total_downloads');

    // Fetch Versions to also identify apps that have any paid version
    const { data: versions } = await supabase
      .from('project_versions')
      .select('project_id, pricing_type, price');

    const paidProjectIds = new Set<string>();
    (versions || []).forEach((v) => {
      if (v.pricing_type === 'paid' && Number(v.price || 0) > 0) {
        paidProjectIds.add(v.project_id);
      }
    });

    let freeApps = 0;
    let paidApps = 0;
    let totalDownloads = 0;

    (projects || []).forEach((p: any) => {
      totalDownloads += Number(p.total_downloads || 0);
      const isPaid =
        (p.pricing_type === 'paid' && Number(p.price || 0) > 0) || paidProjectIds.has(p.id);
      if (isPaid) paidApps++;
      else freeApps++;
    });

    // Also include download_history count if higher than total_downloads
    try {
      const { count: dlCount } = await supabase
        .from('download_history')
        .select('*', { count: 'exact', head: true });
      if (typeof dlCount === 'number' && dlCount > totalDownloads) {
        totalDownloads = dlCount;
      }
    } catch {}

    const allOrders = orders || [];
    const totalOrders = allOrders.length;
    const successfulOrders = allOrders.filter((o) => o.status === 'SUCCESS');
    const pendingOrders = allOrders.filter((o) => ['PENDING', 'VERIFYING'].includes(o.status));
    const totalRevenue = successfulOrders.reduce(
      (sum, o) => sum + Number(o.final_amount || 0),
      0
    );

    return NextResponse.json({
      orders: allOrders,
      payments: payments || [],
      stats: {
        totalApps: (projects || []).length,
        freeApps,
        paidApps,
        totalOrders,
        totalRevenue,
        pendingPayments: pendingOrders.length,
        successfulPayments: successfulOrders.length,
        totalDownloads,
      },
      setupNeeded: false,
    });
  } catch (error: any) {
    console.error('Admin orders GET error:', error);
    return NextResponse.json(
      { error: error.message || 'Failed to load orders.' },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const { supabase, user, isAdmin } = await requireAdminUser();
    if (!user || !isAdmin) {
      return NextResponse.json({ error: 'Unauthorized: Admin access required.' }, { status: 403 });
    }

    const body = await req.json();
    const { orderId, action, adminNotes } = body;

    if (!orderId || !['approve', 'reject', 'refund'].includes(action)) {
      return NextResponse.json(
        { error: 'Valid orderId and action (approve, reject, refund) are required.' },
        { status: 400 }
      );
    }

    const { data: order, error: fetchErr } = await supabase
      .from('orders')
      .select('*')
      .eq('id', orderId)
      .maybeSingle();

    if (fetchErr || !order) {
      return NextResponse.json({ error: 'Order not found.' }, { status: 404 });
    }

    const nowIso = new Date().toISOString();

    if (action === 'approve') {
      if (order.status === 'SUCCESS') {
        return NextResponse.json({ success: true, order, message: 'Order already approved.' });
      }

      const { data: updatedOrder, error: updErr } = await supabase
        .from('orders')
        .update({
          status: 'SUCCESS',
          verified_by: user.id,
          verified_at: nowIso,
          admin_notes: adminNotes || order.admin_notes || 'Verified & approved by admin.',
          updated_at: nowIso,
        })
        .eq('id', orderId)
        .select('*')
        .single();

      if (updErr) throw updErr;

      // Record SUCCESS payment
      await supabase.from('payments').insert([
        {
          order_id: order.id,
          user_id: order.user_id,
          amount: order.final_amount,
          currency: order.currency || 'INR',
          method: order.payment_method,
          transaction_id: order.utr_number || order.gateway_payment_id || order.order_number,
          utr_number: order.utr_number,
          status: 'SUCCESS',
        },
      ]);

      // Grant purchase access in user_purchases
      const { error: purErr } = await supabase.from('user_purchases').upsert(
        {
          user_id: order.user_id,
          project_id: order.project_id,
          version_id: order.version_id,
          order_id: order.id,
          amount_paid: order.final_amount,
          status: 'active',
        },
        { onConflict: 'user_id,version_id' }
      );

      if (purErr) throw purErr;

      return NextResponse.json({
        success: true,
        order: updatedOrder,
        message: 'Payment approved and download access granted to customer.',
      });
    }

    if (action === 'reject') {
      const { data: updatedOrder, error: updErr } = await supabase
        .from('orders')
        .update({
          status: 'REJECTED',
          verified_by: user.id,
          verified_at: nowIso,
          admin_notes: adminNotes || 'Payment could not be verified / UTR mismatch.',
          updated_at: nowIso,
        })
        .eq('id', orderId)
        .select('*')
        .single();

      if (updErr) throw updErr;

      await supabase.from('payments').insert([
        {
          order_id: order.id,
          user_id: order.user_id,
          amount: order.final_amount,
          currency: order.currency || 'INR',
          method: order.payment_method,
          utr_number: order.utr_number,
          status: 'REJECTED',
        },
      ]);

      return NextResponse.json({
        success: true,
        order: updatedOrder,
        message: 'Payment request rejected.',
      });
    }

    if (action === 'refund') {
      const { data: updatedOrder, error: updErr } = await supabase
        .from('orders')
        .update({
          status: 'REFUNDED',
          verified_by: user.id,
          verified_at: nowIso,
          admin_notes: adminNotes || 'Refund issued by admin.',
          updated_at: nowIso,
        })
        .eq('id', orderId)
        .select('*')
        .single();

      if (updErr) throw updErr;

      // Revoke download access
      await supabase
        .from('user_purchases')
        .update({ status: 'refunded' })
        .eq('user_id', order.user_id)
        .eq('version_id', order.version_id);

      await supabase.from('payments').insert([
        {
          order_id: order.id,
          user_id: order.user_id,
          amount: order.final_amount,
          currency: order.currency || 'INR',
          method: order.payment_method,
          transaction_id: order.gateway_payment_id || order.utr_number || order.order_number,
          utr_number: order.utr_number,
          status: 'REFUNDED',
        },
      ]);

      return NextResponse.json({
        success: true,
        order: updatedOrder,
        message: 'Order marked as REFUNDED and download access revoked.',
      });
    }

    return NextResponse.json({ error: 'Invalid action.' }, { status: 400 });
  } catch (error: any) {
    console.error('Admin orders PATCH error:', error);
    return NextResponse.json(
      { error: error.message || 'Failed to update order status.' },
      { status: 500 }
    );
  }
}

