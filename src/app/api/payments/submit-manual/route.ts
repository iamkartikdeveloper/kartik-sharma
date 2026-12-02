import { NextRequest, NextResponse } from 'next/server';
import { getAuthenticatedUser } from '@/lib/supabase/server-auth';

export const runtime = 'nodejs';

export async function POST(req: NextRequest) {
  try {
    const { supabase, user } = await getAuthenticatedUser();
    if (!user) {
      return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
    }

    const body = await req.json();
    const { orderId, utrNumber, paymentProofNote } = body;

    if (!orderId || !utrNumber) {
      return NextResponse.json(
        { error: 'Order ID and UTR / Transaction Reference Number are required.' },
        { status: 400 }
      );
    }

    const cleanUtr = String(utrNumber).trim();
    if (!/^[a-zA-Z0-9_-]{6,64}$/.test(cleanUtr)) {
      return NextResponse.json(
        { error: 'Please enter a valid UTR / Transaction Reference Number (6-64 alphanumeric characters).' },
        { status: 400 }
      );
    }

    // Verify order ownership & status
    const { data: order, error: fetchErr } = await supabase
      .from('orders')
      .select('*')
      .eq('id', orderId)
      .eq('user_id', user.id)
      .maybeSingle();

    if (fetchErr || !order) {
      return NextResponse.json({ error: 'Order not found.' }, { status: 404 });
    }

    if (order.status === 'SUCCESS') {
      return NextResponse.json({ error: 'This order is already verified and completed.' }, { status: 400 });
    }

    if (!['PENDING', 'VERIFYING'].includes(order.status)) {
      return NextResponse.json(
        { error: `Cannot submit payment details for an order in ${order.status} state.` },
        { status: 400 }
      );
    }

    // Transition ONLY to VERIFYING — never SUCCESS! Admin must manually verify & approve.
    const { data: updatedOrder, error: updErr } = await supabase
      .from('orders')
      .update({
        utr_number: cleanUtr,
        payment_proof_note: paymentProofNote ? String(paymentProofNote).trim().slice(0, 500) : null,
        status: 'VERIFYING',
        updated_at: new Date().toISOString(),
      })
      .eq('id', orderId)
      .eq('user_id', user.id)
      .select('*')
      .single();

    if (updErr) {
      if (updErr.code === '23505') {
        return NextResponse.json(
          { error: 'This UTR / Transaction Reference Number has already been submitted for another order.' },
          { status: 409 }
        );
      }
      throw updErr;
    }

    // Record payment submission as VERIFYING
    await supabase.from('payments').insert([
      {
        order_id: order.id,
        user_id: user.id,
        amount: order.final_amount,
        currency: order.currency || 'INR',
        method: order.payment_method,
        utr_number: cleanUtr,
        status: 'VERIFYING',
      },
    ]);

    return NextResponse.json({
      success: true,
      order: updatedOrder,
      message: 'Payment reference submitted! Your order is now PENDING VERIFICATION by the admin.',
    });
  } catch (error: any) {
    console.error('Submit manual payment error:', error);
    return NextResponse.json(
      { error: error.message || 'Failed to submit manual payment details.' },
      { status: 500 }
    );
  }
}

