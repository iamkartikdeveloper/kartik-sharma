import { NextRequest, NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/server';
import crypto from 'crypto';

export const runtime = 'nodejs';

export async function POST(req: NextRequest) {
  try {
    const rawBody = await req.text();
    const signature = req.headers.get('x-razorpay-signature');

    if (!signature) {
      return NextResponse.json({ error: 'Missing webhook signature.' }, { status: 400 });
    }

    const adminClient = createAdminClient();

    let webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET || '';
    try {
      const { data: settings } = await adminClient
        .from('payment_settings')
        .select('razorpay_webhook_secret')
        .eq('id', 'default')
        .maybeSingle();

      if (settings?.razorpay_webhook_secret) {
        webhookSecret = settings.razorpay_webhook_secret;
      }
    } catch {}

    if (!webhookSecret) {
      return NextResponse.json(
        { error: 'Webhook secret not configured.' },
        { status: 500 }
      );
    }

    // Verify Razorpay Webhook HMAC-SHA256 signature
    const expectedSig = crypto
      .createHmac('sha256', webhookSecret)
      .update(rawBody)
      .digest('hex');

    const expectedBuf = Buffer.from(expectedSig, 'utf8');
    const actualBuf = Buffer.from(signature, 'utf8');

    if (
      expectedBuf.length !== actualBuf.length ||
      !crypto.timingSafeEqual(expectedBuf, actualBuf)
    ) {
      return NextResponse.json({ error: 'Invalid webhook signature.' }, { status: 401 });
    }

    const event = JSON.parse(rawBody);
    const eventType = event?.event;
    const paymentEntity = event?.payload?.payment?.entity;
    const refundEntity = event?.payload?.refund?.entity;

    const gatewayOrderId = paymentEntity?.order_id;
    const gatewayPaymentId = paymentEntity?.id || refundEntity?.payment_id;

    if (!gatewayOrderId && !gatewayPaymentId) {
      return NextResponse.json({ received: true, ignored: true });
    }

    // Look up matching order
    let orderQuery = adminClient.from('orders').select('*');
    if (gatewayOrderId) {
      orderQuery = orderQuery.eq('gateway_order_id', gatewayOrderId);
    } else {
      orderQuery = orderQuery.eq('gateway_payment_id', gatewayPaymentId);
    }

    const { data: order } = await orderQuery.maybeSingle();
    if (!order) {
      return NextResponse.json({ received: true, note: 'Order not found' });
    }

    const nowIso = new Date().toISOString();

    if (eventType === 'payment.captured' || eventType === 'order.paid') {
      // Idempotency guard: avoid duplicate processing
      if (order.status !== 'SUCCESS') {
        const expectedPaise = Math.round(Number(order.final_amount) * 100);
        if (Number(paymentEntity.amount) === expectedPaise && paymentEntity.currency === 'INR') {
          await adminClient
            .from('orders')
            .update({
              status: 'SUCCESS',
              gateway_payment_id: gatewayPaymentId,
              verified_at: nowIso,
              updated_at: nowIso,
            })
            .eq('id', order.id);

          await adminClient.from('payments').insert([
            {
              order_id: order.id,
              user_id: order.user_id,
              amount: order.final_amount,
              currency: 'INR',
              method: 'razorpay',
              transaction_id: gatewayPaymentId,
              status: 'SUCCESS',
              raw_response: event,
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
        }
      }
    } else if (eventType === 'payment.failed') {
      if (order.status === 'PENDING') {
        await adminClient
          .from('orders')
          .update({
            status: 'FAILED',
            gateway_payment_id: gatewayPaymentId,
            updated_at: nowIso,
          })
          .eq('id', order.id);

        await adminClient.from('payments').insert([
          {
            order_id: order.id,
            user_id: order.user_id,
            amount: order.final_amount,
            currency: 'INR',
            method: 'razorpay',
            transaction_id: gatewayPaymentId,
            status: 'FAILED',
            raw_response: event,
          },
        ]);
      }
    } else if (eventType === 'refund.processed') {
      await adminClient
        .from('orders')
        .update({ status: 'REFUNDED', updated_at: nowIso })
        .eq('id', order.id);

      await adminClient
        .from('user_purchases')
        .update({ status: 'refunded' })
        .eq('order_id', order.id);

      await adminClient.from('payments').insert([
        {
          order_id: order.id,
          user_id: order.user_id,
          amount: order.final_amount,
          currency: 'INR',
          method: 'razorpay',
          transaction_id: refundEntity?.id || gatewayPaymentId,
          status: 'REFUNDED',
          raw_response: event,
        },
      ]);
    }

    return NextResponse.json({ received: true });
  } catch (error: any) {
    console.error('Razorpay webhook error:', error);
    return NextResponse.json(
      { error: error.message || 'Webhook processing error' },
      { status: 500 }
    );
  }
}

