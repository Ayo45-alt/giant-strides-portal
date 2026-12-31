import { NextResponse } from 'next/server';
import crypto from 'crypto';
import { createClient } from '@supabase/supabase-js';
import { postMakeWebhook } from '@/lib/server-webhook';

export async function POST(req: Request) {
  try {
    const rawBody = await req.text();
    const signature = req.headers.get('x-paystack-signature');
    const secret = process.env.PAYSTACK_SECRET_KEY;

    if (!secret || !signature) {
      return NextResponse.json({ error: 'Unauthorized webhook' }, { status: 401 });
    }

    const hash = crypto.createHmac('sha512', secret).update(rawBody).digest('hex');
    if (hash !== signature) {
      return NextResponse.json({ error: 'Invalid signature' }, { status: 401 });
    }

    const event = JSON.parse(rawBody);
    if (event.event !== 'charge.success') {
      return NextResponse.json({ received: true });
    }

    const data = event.data;
    const reference = data.reference as string;
    const studentId = data.metadata?.student_id as string | undefined;
    const planType = (data.metadata?.plan_type as string | undefined) || 'monthly';
    const amountNgn = Number(data.amount || 0) / 100;

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!supabaseUrl || !serviceKey) {
      return NextResponse.json({ error: 'Database service key missing' }, { status: 500 });
    }

    const adminClient = createClient(supabaseUrl, serviceKey);

    if (studentId) {
      const months = planType === 'full' ? 3 : 1;
      const start = new Date();
      const expiry = new Date(start);
      expiry.setMonth(expiry.getMonth() + months);

      await adminClient.from('payments').upsert(
        {
          student_id: studentId,
          amount_ngn: amountNgn,
          paystack_reference: reference,
          status: 'success',
          paid_at: new Date().toISOString(),
          webhook_payload: event,
        },
        { onConflict: 'paystack_reference' }
      );

      await adminClient
        .from('subscriptions')
        .update({
          plan_type: planType,
          amount_ngn: amountNgn,
          status: 'active',
          start_date: start.toISOString().split('T')[0],
          expiry_date: expiry.toISOString().split('T')[0],
          next_renewal_date: expiry.toISOString().split('T')[0],
        })
        .eq('student_id', studentId);

      await adminClient
        .from('students')
        .update({ approval_status: 'approved' })
        .eq('id', studentId);

      // Fetch student & parent info for payment receipt email
      const { data: studentInfo } = await adminClient
        .from('students')
        .select('student_id_number, parent_email, profile:profiles(full_name, email)')
        .eq('id', studentId)
        .single();

      const studProf = Array.isArray(studentInfo?.profile)
        ? studentInfo?.profile[0]
        : studentInfo?.profile;

      await postMakeWebhook({
        event: 'payment_verified',
        recipientEmail: studProf?.email || data.customer?.email,
        studentName: studProf?.full_name || 'Student',
        data: {
          studentIdNumber: studentInfo?.student_id_number,
          parentEmail: studentInfo?.parent_email,
          amountNgn,
          planType,
          reference,
          expiryDate: expiry.toISOString().split('T')[0],
        },
      });

      // Award 10% referral commission if this student was referred
      const { data: pendingRef } = await adminClient
        .from('referrals')
        .select('id, status, referrer_user_id')
        .eq('referred_student_id', studentId)
        .eq('status', 'pending_payment')
        .maybeSingle();

      if (pendingRef) {
        const rewardNgn = Math.round(amountNgn * 0.1 * 100) / 100;
        await adminClient
          .from('referrals')
          .update({
            status: 'paid',
            payment_amount_ngn: amountNgn,
            reward_amount_ngn: rewardNgn,
            paid_at: new Date().toISOString(),
          })
          .eq('id', pendingRef.id);

        const { data: referrerProf } = await adminClient
          .from('profiles')
          .select('full_name, email')
          .eq('id', pendingRef.referrer_user_id)
          .single();

        if (referrerProf?.email) {
          await postMakeWebhook({
            event: 'referral_reward_earned',
            recipientEmail: referrerProf.email,
            studentName: referrerProf.full_name,
            data: {
              rewardNgn,
              referredStudentName: studProf?.full_name || 'A referred student',
            },
          });
        }
      }
    }

    return NextResponse.json({ received: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Webhook error' },
      { status: 500 }
    );
  }
}
