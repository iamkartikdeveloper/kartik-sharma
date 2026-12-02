import { NextRequest, NextResponse } from 'next/server';
import { getAuthenticatedUser } from '@/lib/supabase/server-auth';
import { createAdminClient } from '@/lib/supabase/server';
import crypto from 'crypto';

export const runtime = 'nodejs';

export async function POST(req: NextRequest) {
  try {
    const { user } = await getAuthenticatedUser();
    if (!user) {
      return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
    }

    const body = await req.json();
    const { orderId, razorpay_order_id, razorpay_payment_id, razorpay_signature } = body;

    if (!orderId || !razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      return NextResponse.json(
        { error: 'Missing Razorpay verification parameters.' },
        { status: 400 }
      );
    }

    const adminClient = createAdminClient();

    // 1. Fetch key_id & key_secret on server ONLY
    let keyId = process.env.RAZORPAY_KEY_ID || '';
    let keySecret = process.env.RAZORPAY_KEY_SECRET || '';

    try {
      const { data: settings } = await adminClient
        .from('payment_settings')
        .select('razorpay_key_id, razorpay_key_secret')
        .eq('id', 'default')
        .maybeSingle();

      if (settings?.razorpay_key_id) keyId = settings.razorpay_key_id;
      if (settings?.razorpay_key_secret) keySecret = settings.razorpay_key_secret;
    } catch {}

    if (!keyId || !keySecret) {
      return NextResponse.json(
        { error: 'Server payment gateway credentials are not configured.' },
        { status: 500 }
      );
    }

    // 2. Cryptographic HMAC-SHA256 signature verification
    const generatedSignature = crypto
      .createHmac('sha256', keySecret)
      .update(`${razorpay_order_id}|${razorpay_payment_id}`)
      .digest('hex');

    const sigBuffer = Buffer.from(generatedSignature, 'utf8');
    const providedBuffer = Buffer.from(String(razorpay_signature), 'utf8');

    if (
      sigBuffer.length !== providedBuffer.length ||
      !crypto.timingSafeEqual(sigBuffer, providedBuffer)
    ) {
      return NextResponse.json(
        { error: 'Invalid payment signature. Verification failed.' },
        { status: 400 }
      );
    }

    // 3. Load order from DB and verify ownership + amount
    const { data: order, error: orderErr } = await adminClient
      .from('orders')
      .select('*')
      .eq('id', orderId)
      .eq('user_id', user.id)
      .maybeSingle();

    if (orderErr || !order) {
      return NextResponse.json(
        {
          error:
            orderErr?.message?.includes('API key')
              ? 'Server database service key is invalid. Configure SUPABASE_SERVICE_ROLE_KEY in .env.local.'
              : 'Order not found.',
        },
        { status: 404 }
      );
    }

    if (order.gateway_order_id !== razorpay_order_id) {
      return NextResponse.json({ error: 'Order ID mismatch.' }, { status: 400 });
    }

    // Prevent duplicate processing if already verified
    if (order.status === 'SUCCESS') {
      return NextResponse.json({
        success: true,
        order,
        message: 'Payment already verified.',
      });
    }

    // 4. Verify live payment status & amount directly with Razorpay REST API
    const authHeader = Buffer.from(`${keyId}:${keySecret}`).toString('base64');
    const rzpPaymentRes = await fetch(
      `https://api.razorpay.com/v1/payments/${razorpay_payment_id}`,
      {
        headers: { Authorization: `Basic ${authHeader}` },
      }
    );
    const rzpPayment = await rzpPaymentRes.json();

    if (!rzpPaymentRes.ok || !rzpPayment.id) {
      return NextResponse.json(
        { error: 'Unable to confirm transaction with Razorpay servers.' },
        { status: 502 }
      );
    }

    const expectedPaise = Math.round(Number(order.final_amount) * 100);
    if (
      rzpPayment.order_id !== razorpay_order_id ||
      Number(rzpPayment.amount) !== expectedPaise ||
      rzpPayment.currency !== 'INR' ||
      !['captured', 'authorized'].includes(rzpPayment.status)
    ) {
      await adminClient
        .from('orders')
        .update({ status: 'FAILED', updated_at: new Date().toISOString() })
        .eq('id', order.id);

      return NextResponse.json(
        { error: 'Payment status or amount verification failed.' },
        { status: 400 }
      );
    }

    // 5. Mark order SUCCESS and grant entitlement in user_purchases
    const nowIso = new Date().toISOString();
    const { data: updatedOrder, error: updErr } = await adminClient
      .from('orders')
      .update({
        status: 'SUCCESS',
        gateway_payment_id: razorpay_payment_id,
        verified_at: nowIso,
        updated_at: nowIso,
      })
      .eq('id', order.id)
      .select('*')
      .single();

    if (updErr) throw updErr;

    await adminClient.from('payments').insert([
      {
        order_id: order.id,
        user_id: order.user_id,
        amount: order.final_amount,
        currency: 'INR',
        method: 'razorpay',
        transaction_id: razorpay_payment_id,
        gateway_signature: razorpay_signature,
        status: 'SUCCESS',
        raw_response: rzpPayment,
      },
    ]);

    await adminClient.from('user_purchases').upsert(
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

    return NextResponse.json({
      success: true,
      order: updatedOrder,
      message: 'Payment verified and download access unlocked!',
    });
  } catch (error: any) {
    console.error('Verify Razorpay error:', error);
    return NextResponse.json(
      { error: error.message || 'Payment verification failed.' },
      { status: 500 }
    );
  }
}

