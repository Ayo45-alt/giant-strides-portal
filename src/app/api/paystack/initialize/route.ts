import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

export async function POST(req: Request) {
  try {
    const { studentId, email, planType, amountNgn } = await req.json();

    if (!studentId || !email || !amountNgn) {
      return NextResponse.json({ error: 'Missing required payment fields' }, { status: 400 });
    }

    const paystackSecret = process.env.PAYSTACK_SECRET_KEY;
    const reference = `GS-${Date.now()}-${Math.floor(Math.random() * 10000)}`;

    // Record pending payment if service role is configured
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (supabaseUrl && serviceKey && !serviceKey.includes('your-supabase')) {
      const adminClient = createClient(supabaseUrl, serviceKey);
      await adminClient.from('payments').insert({
        student_id: studentId,
        amount_ngn: amountNgn,
        paystack_reference: reference,
        status: 'pending',
      });
    }

    if (!paystackSecret || paystackSecret.includes('your_paystack')) {
      return NextResponse.json({
        reference,
        message:
          'Paystack secret key is not yet configured in .env.local. Payment reference created in sandbox mode.',
      });
    }

    const res = await fetch('https://api.paystack.co/transaction/initialize', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${paystackSecret}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        email,
        amount: Math.round(Number(amountNgn) * 100), // kobo
        reference,
        metadata: {
          student_id: studentId,
          plan_type: planType || 'monthly',
        },
        callback_url: `${req.headers.get('origin') || ''}/subscription`,
      }),
    });

    const data = await res.json();
    if (!data.status) {
      return NextResponse.json(
        { error: data.message || 'Paystack initialization failed' },
        { status: 400 }
      );
    }

    return NextResponse.json({
      authorization_url: data.data.authorization_url,
      reference: data.data.reference,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Server error' },
      { status: 500 }
    );
  }
}
