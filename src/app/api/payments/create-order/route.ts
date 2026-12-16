import { NextRequest, NextResponse } from 'next/server';
import { getAuthenticatedUser } from '@/lib/supabase/server-auth';
import { createAdminClient } from '@/lib/supabase/server';

export const runtime = 'nodejs';

function generateOrderNumber(): string {
  const now = new Date();
  const datePart = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(
    now.getDate()
  ).padStart(2, '0')}`;
  const randomPart = Math.random().toString(36).substring(2, 8).toUpperCase();
  return `ORD-${datePart}-${randomPart}`;
}

export async function POST(req: NextRequest) {
  try {
    const { supabase, user } = await getAuthenticatedUser();
    if (!user) {
      return NextResponse.json(
        { error: 'Please sign in to purchase this application.' },
        { status: 401 }
      );
    }

    const body = await req.json();
    const { projectId, versionId, paymentMethod } = body;

    if (!projectId || !versionId || !paymentMethod) {
      return NextResponse.json(
        { error: 'projectId, versionId, and paymentMethod are required.' },
        { status: 400 }
      );
    }

    if (!['razorpay', 'upi', 'bank_transfer'].includes(paymentMethod)) {
      return NextResponse.json({ error: 'Unsupported payment method.' }, { status: 400 });
    }

    // 1. Fetch authoritative project & version price from database (NEVER trust client price)
    const { data: version, error: verErr } = await supabase
      .from('project_versions')
      .select('*, projects(id, title, slug, status)')
      .eq('id', versionId)
      .eq('project_id', projectId)
      .maybeSingle();

    if (verErr || !version) {
      return NextResponse.json({ error: 'Selected version not found.' }, { status: 404 });
    }

    const price = Number(version.price || 0);
    if (version.pricing_type !== 'paid' || price <= 0) {
      return NextResponse.json(
        { error: 'This version is free and does not require purchase.' },
        { status: 400 }
      );
    }

    // 2. Prevent duplicate purchases
    const { data: existingPurchase } = await supabase
      .from('user_purchases')
      .select('id, status')
      .eq('user_id', user.id)
      .eq('version_id', versionId)
      .eq('status', 'active')
      .maybeSingle();

    if (existingPurchase) {
      return NextResponse.json({
        alreadyPurchased: true,
        message: 'You already own this version.',
      });
    }

    const { data: existingSuccessOrder } = await supabase
      .from('orders')
      .select('id, order_number, status')
      .eq('user_id', user.id)
      .eq('version_id', versionId)
      .eq('status', 'SUCCESS')
      .maybeSingle();

    if (existingSuccessOrder) {
      return NextResponse.json({
        alreadyPurchased: true,
        order: existingSuccessOrder,
        message: 'You already have a verified purchase for this version.',
      });
    }

    // Fetch user's display name
    const { data: profile } = await supabase
      .from('profiles')
      .select('display_name')
      .eq('id', user.id)
      .maybeSingle();

    const userName =
      profile?.display_name ||
      user.user_metadata?.full_name ||
      user.user_metadata?.name ||
      user.email?.split('@')[0] ||
      'Customer';

    // For manual UPI / Bank Transfer, reuse an existing PENDING order for this user + version if one exists
    if (paymentMethod === 'upi' || paymentMethod === 'bank_transfer') {
      const { data: existingPending } = await supabase
        .from('orders')
        .select('*')
        .eq('user_id', user.id)
        .eq('version_id', versionId)
        .eq('status', 'PENDING')
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (existingPending) {
        if (existingPending.payment_method !== paymentMethod) {
          const { data: updatedPending } = await supabase
            .from('orders')
            .update({ payment_method: paymentMethod, updated_at: new Date().toISOString() })
            .eq('id', existingPending.id)
            .select('*')
            .single();

          return NextResponse.json({
            success: true,
            order: updatedPending || existingPending,
            razorpay: null,
          });
        }
        return NextResponse.json({
          success: true,
          order: existingPending,
          razorpay: null,
        });
      }
    }

    const orderNumber = generateOrderNumber();
    let gatewayOrderId: string | null = null;
    let razorpayKeyId: string | null = null;

    // 3. If Razorpay online gateway is selected, create an official Razorpay order on server
    if (paymentMethod === 'razorpay') {
      let keyId = process.env.RAZORPAY_KEY_ID || '';
      let keySecret = process.env.RAZORPAY_KEY_SECRET || '';
      let gatewayEnabled = Boolean(keyId && keySecret);

      try {
        const adminClient = createAdminClient();
        const { data: settings } = await adminClient
          .from('payment_settings')
          .select('gateway_enabled, razorpay_key_id, razorpay_key_secret')
          .eq('id', 'default')
          .maybeSingle();

        if (settings) {
          gatewayEnabled = Boolean(settings.gateway_enabled);
          if (settings.razorpay_key_id) keyId = settings.razorpay_key_id;
          if (settings.razorpay_key_secret) keySecret = settings.razorpay_key_secret;
        }
      } catch {}

      if (!gatewayEnabled || !keyId || !keySecret) {
        return NextResponse.json(
          {
            error:
              'Online payment gateway is not configured yet. Please select UPI / Bank Transfer or contact admin to configure Razorpay API keys.',
          },
          { status: 400 }
        );
      }

      const authHeader = Buffer.from(`${keyId}:${keySecret}`).toString('base64');
      const rzpRes = await fetch('https://api.razorpay.com/v1/orders', {
        method: 'POST',
        headers: {
          Authorization: `Basic ${authHeader}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          amount: Math.round(price * 100), // paise
          currency: 'INR',
          receipt: orderNumber,
          notes: {
            project_id: projectId,
            version_id: versionId,
            user_id: user.id,
          },
        }),
      });

      const rzpJson = await rzpRes.json();
      if (!rzpRes.ok || !rzpJson.id) {
        console.error('Razorpay order creation failed:', rzpJson);
        return NextResponse.json(
          { error: rzpJson?.error?.description || 'Failed to initialize Razorpay order.' },
          { status: 502 }
        );
      }

      gatewayOrderId = rzpJson.id;
      razorpayKeyId = keyId;
    }

    // 4. Create Order in database (RLS enforces user_id = auth.uid() AND status = 'PENDING')
    const { data: order, error: orderErr } = await supabase
      .from('orders')
      .insert([
        {
          order_number: orderNumber,
          user_id: user.id,
          user_email: user.email,
          user_name: userName,
          project_id: projectId,
          version_id: versionId,
          original_price: price,
          final_amount: price,
          currency: 'INR',
          payment_method: paymentMethod,
          status: 'PENDING',
          gateway_order_id: gatewayOrderId,
        },
      ])
      .select('*')
      .single();

    if (orderErr) {
      console.error('Order insert error:', orderErr);
      return NextResponse.json(
        { error: orderErr.message || 'Could not create order.' },
        { status: 500 }
      );
    }

    // 5. Create initial Payment record
    await supabase.from('payments').insert([
      {
        order_id: order.id,
        user_id: user.id,
        amount: price,
        currency: 'INR',
        method: paymentMethod,
        transaction_id: gatewayOrderId,
        status: 'PENDING',
      },
    ]);

    return NextResponse.json({
      success: true,
      order,
      razorpay:
        paymentMethod === 'razorpay'
          ? {
              keyId: razorpayKeyId,
              razorpayOrderId: gatewayOrderId,
              amount: Math.round(price * 100),
              currency: 'INR',
            }
          : null,
    });
  } catch (error: any) {
    console.error('Create order error:', error);
    return NextResponse.json(
      { error: error.message || 'Failed to create payment order.' },
      { status: 500 }
    );
  }
}

