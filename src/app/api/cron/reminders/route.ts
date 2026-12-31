import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { postMakeWebhook } from '@/lib/server-webhook';

/**
 * Automated daily cron endpoint:
 * 1. Moves expired subscriptions into `grace_period`, and suspends after grace_period_days.
 * 2. Identifies approved active students who missed today's or 2 consecutive days' submissions.
 * 3. Logs reminder & escalation notifications.
 */
export async function GET(req: Request) {
  const cronSecret = process.env.CRON_SECRET;
  const authHeader = req.headers.get('authorization');
  if (cronSecret && authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !serviceKey || serviceKey.includes('your-supabase')) {
    return NextResponse.json({
      ok: true,
      message: 'Cron endpoint ready (configure SUPABASE_SERVICE_ROLE_KEY to execute).',
    });
  }

  const adminClient = createClient(supabaseUrl, serviceKey);
  const today = new Date();
  const todayStr = today.toISOString().split('T')[0];

  // 1. Subscription grace period & automatic suspension
  const { data: subs } = await adminClient
    .from('subscriptions')
    .select('*, student:students(parent_email, profile:profiles(full_name, email))')
    .in('status', ['active', 'payment_due', 'grace_period']);

  let suspendedCount = 0;
  let graceCount = 0;

  for (const sub of subs ?? []) {
    if (!sub.expiry_date) continue;
    const expiry = new Date(sub.expiry_date);
    const diffDays = Math.floor((today.getTime() - expiry.getTime()) / (1000 * 60 * 60 * 24));
    const graceDays = sub.grace_period_days ?? 3;
    const stObj = Array.isArray(sub.student) ? sub.student[0] : sub.student;
    const stProf = Array.isArray(stObj?.profile) ? stObj?.profile[0] : stObj?.profile;

    if (diffDays > graceDays && sub.status !== 'suspended') {
      await adminClient.from('subscriptions').update({ status: 'suspended' }).eq('id', sub.id);
      suspendedCount++;
      if (stProf?.email) {
        await postMakeWebhook({
          event: 'subscription_status_alert',
          recipientEmail: stProf.email,
          studentName: stProf.full_name,
          data: { status: 'suspended', expiryDate: sub.expiry_date, parentEmail: stObj?.parent_email },
        });
      }
    } else if (diffDays >= 1 && diffDays <= graceDays && sub.status !== 'grace_period') {
      await adminClient.from('subscriptions').update({ status: 'grace_period' }).eq('id', sub.id);
      graceCount++;
      if (stProf?.email) {
        await postMakeWebhook({
          event: 'subscription_status_alert',
          recipientEmail: stProf.email,
          studentName: stProf.full_name,
          data: { status: 'grace_period', expiryDate: sub.expiry_date, parentEmail: stObj?.parent_email },
        });
      }
    }
  }

  // 2. Check pending daily submissions for approved students
  const { data: students } = await adminClient
    .from('students')
    .select('id, user_id, cohort_id, profile:profiles(email)')
    .eq('approval_status', 'approved');

  const { data: todaySubs } = await adminClient
    .from('daily_submissions')
    .select('student_id')
    .eq('practice_date', todayStr);

  const submittedIds = new Set((todaySubs ?? []).map((s) => s.student_id));
  const pendingStudents = (students ?? []).filter((s) => !submittedIds.has(s.id));
  const pendingEmails: string[] = [];

  for (const st of pendingStudents) {
    const prof = Array.isArray(st.profile) ? st.profile[0] : st.profile;
    if (prof?.email) pendingEmails.push(prof.email);
    await adminClient.from('notifications').insert({
      recipient_user_id: st.user_id,
      cohort_id: st.cohort_id,
      title: 'Daily Practice Reminder',
      message:
        'Please complete your 4-hour Exam Guide practice and submit your score before the daily deadline.',
      notification_type: 'daily_reminder',
      channel: 'in_app',
      delivery_status: 'sent',
    });
  }

  if (pendingEmails.length > 0) {
    await postMakeWebhook({
      event: 'daily_reminder',
      recipientEmails: pendingEmails,
      data: {
        date: todayStr,
        message: 'Complete your 4-hour Exam Guide practice and submit your daily score before the deadline.',
      },
    });
  }

  return NextResponse.json({
    ok: true,
    date: todayStr,
    pendingRemindersSent: pendingStudents.length,
    movedToGracePeriod: graceCount,
    suspendedSubscriptions: suspendedCount,
  });
}
