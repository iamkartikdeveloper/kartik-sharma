import { NextRequest, NextResponse } from 'next/server';
import { requireAdminUser } from '@/lib/supabase/server-auth';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const { supabase, user, isAdmin } = await requireAdminUser();
    if (!user || !isAdmin) {
      return NextResponse.json({ error: 'Unauthorized: Admin access required.' }, { status: 403 });
    }

    const { data, error } = await supabase
      .from('payment_settings')
      .select('*')
      .eq('id', 'default')
      .maybeSingle();

    if (error && error.code === 'PGRST205') {
      return NextResponse.json({
        settings: {
          id: 'default',
          currency: 'INR',
          gateway_enabled: false,
          gateway_provider: 'razorpay',
          razorpay_key_id: '',
          has_razorpay_secret: false,
          has_webhook_secret: false,
          upi_enabled: true,
          upi_id: '',
          upi_payee_name: 'Kartik Sharma',
          upi_qr_url: '',
          bank_enabled: false,
          bank_account_holder: '',
          bank_name: '',
          bank_account_number: '',
          bank_ifsc: '',
          bank_branch: '',
        },
        setupNeeded: true,
      });
    }

    if (error) throw error;

    // Never return raw secret keys to frontend; return boolean indicators
    return NextResponse.json({
      settings: {
        id: data?.id || 'default',
        currency: data?.currency || 'INR',
        gateway_enabled: Boolean(data?.gateway_enabled),
        gateway_provider: data?.gateway_provider || 'razorpay',
        razorpay_key_id: data?.razorpay_key_id || '',
        has_razorpay_secret: Boolean(data?.razorpay_key_secret),
        has_webhook_secret: Boolean(data?.razorpay_webhook_secret),
        upi_enabled: data?.upi_enabled !== undefined ? Boolean(data.upi_enabled) : true,
        upi_id: data?.upi_id || '',
        upi_payee_name: data?.upi_payee_name || 'Kartik Sharma',
        upi_qr_url: data?.upi_qr_url || '',
        bank_enabled: Boolean(data?.bank_enabled),
        bank_account_holder: data?.bank_account_holder || '',
        bank_name: data?.bank_name || '',
        bank_account_number: data?.bank_account_number || '',
        bank_ifsc: data?.bank_ifsc || '',
        bank_branch: data?.bank_branch || '',
        updated_at: data?.updated_at,
      },
      setupNeeded: false,
    });
  } catch (error: any) {
    console.error('Payment settings GET error:', error);
    return NextResponse.json(
      { error: error.message || 'Failed to load payment settings.' },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const { supabase, user, isAdmin } = await requireAdminUser();
    if (!user || !isAdmin) {
      return NextResponse.json({ error: 'Unauthorized: Admin access required.' }, { status: 403 });
    }

    const body = await req.json();

    // Load existing record so we preserve secrets when not explicitly updated
    const { data: existing } = await supabase
      .from('payment_settings')
      .select('razorpay_key_secret, razorpay_webhook_secret')
      .eq('id', 'default')
      .maybeSingle();

    const payload: any = {
      id: 'default',
      currency: 'INR',
      gateway_enabled: Boolean(body.gateway_enabled),
      gateway_provider: body.gateway_provider === 'cashfree' ? 'cashfree' : 'razorpay',
      razorpay_key_id: body.razorpay_key_id ? String(body.razorpay_key_id).trim() : null,
      razorpay_key_secret:
        body.razorpay_key_secret && String(body.razorpay_key_secret).trim()
          ? String(body.razorpay_key_secret).trim()
          : existing?.razorpay_key_secret || null,
      razorpay_webhook_secret:
        body.razorpay_webhook_secret && String(body.razorpay_webhook_secret).trim()
          ? String(body.razorpay_webhook_secret).trim()
          : existing?.razorpay_webhook_secret || null,
      upi_enabled: Boolean(body.upi_enabled),
      upi_id: body.upi_id ? String(body.upi_id).trim() : null,
      upi_payee_name: body.upi_payee_name ? String(body.upi_payee_name).trim() : 'Kartik Sharma',
      upi_qr_url: body.upi_qr_url ? String(body.upi_qr_url).trim() : null,
      bank_enabled: Boolean(body.bank_enabled),
      bank_account_holder: body.bank_account_holder
        ? String(body.bank_account_holder).trim()
        : null,
      bank_name: body.bank_name ? String(body.bank_name).trim() : null,
      bank_account_number: body.bank_account_number
        ? String(body.bank_account_number).trim()
        : null,
      bank_ifsc: body.bank_ifsc ? String(body.bank_ifsc).trim().toUpperCase() : null,
      bank_branch: body.bank_branch ? String(body.bank_branch).trim() : null,
      updated_at: new Date().toISOString(),
    };

    const { error } = await supabase
      .from('payment_settings')
      .upsert(payload, { onConflict: 'id' });

    if (error) throw error;

    return NextResponse.json({
      success: true,
      message: 'Payment settings saved securely!',
    });
  } catch (error: any) {
    console.error('Payment settings POST error:', error);
    return NextResponse.json(
      { error: error.message || 'Failed to save payment settings.' },
      { status: 500 }
    );
  }
}

