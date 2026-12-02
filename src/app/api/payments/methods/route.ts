import { NextResponse } from 'next/server';
import { createServerClient, createAdminClient } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const supabase = createServerClient();

    // 1. Try secure SECURITY DEFINER RPC (works with anon/publishable key, exposes ZERO secrets)
    try {
      const { data: rpcData, error: rpcErr } = await supabase.rpc('get_public_payment_methods');
      if (!rpcErr && rpcData) {
        return NextResponse.json({
          currency: rpcData.currency || 'INR',
          gateway_enabled: Boolean(rpcData.gateway_enabled && (rpcData.razorpay_key_id || process.env.RAZORPAY_KEY_ID)),
          gateway_provider: rpcData.gateway_provider || 'razorpay',
          razorpay_key_id: rpcData.razorpay_key_id || process.env.RAZORPAY_KEY_ID || null,
          upi_enabled: Boolean(rpcData.upi_enabled),
          upi_id: rpcData.upi_id || null,
          upi_payee_name: rpcData.upi_payee_name || 'Kartik Sharma',
          upi_qr_url: rpcData.upi_qr_url || null,
          bank_enabled: Boolean(rpcData.bank_enabled),
          bank_account_holder: rpcData.bank_account_holder || null,
          bank_name: rpcData.bank_name || null,
          bank_account_number: rpcData.bank_account_number || null,
          bank_ifsc: rpcData.bank_ifsc || null,
          bank_branch: rpcData.bank_branch || null,
        });
      }
    } catch {}

    // 2. Fallback: admin client if service role key is configured
    try {
      const adminClient = createAdminClient();
      const { data } = await adminClient
        .from('payment_settings')
        .select(
          'currency, gateway_enabled, gateway_provider, razorpay_key_id, upi_enabled, upi_id, upi_payee_name, upi_qr_url, bank_enabled, bank_account_holder, bank_name, bank_account_number, bank_ifsc, bank_branch'
        )
        .eq('id', 'default')
        .maybeSingle();

      if (data) {
        return NextResponse.json({
          ...data,
          razorpay_key_id: data.razorpay_key_id || process.env.RAZORPAY_KEY_ID || null,
        });
      }
    } catch {}

    // 3. Minimal fallback if payment_settings table hasn't been created yet
    return NextResponse.json({
      currency: 'INR',
      gateway_enabled: Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET),
      gateway_provider: 'razorpay',
      razorpay_key_id: process.env.RAZORPAY_KEY_ID || null,
      upi_enabled: false,
      upi_id: null,
      upi_payee_name: null,
      upi_qr_url: null,
      bank_enabled: false,
      bank_account_holder: null,
      bank_name: null,
      bank_account_number: null,
      bank_ifsc: null,
      bank_branch: null,
      setup_pending: true,
    });
  } catch (error: any) {
    console.error('Get payment methods error:', error);
    return NextResponse.json({ error: 'Unable to load payment methods' }, { status: 500 });
  }
}

