import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { postMakeWebhook } from '@/lib/server-webhook';

const WAT_OFFSET_MS = 60 * 60 * 1000; // UTC+1, no DST

/**
 * Automated daily cron endpoint (runs 8:00 pm WAT via Vercel Cron):
 * 1. Moves expired subscriptions into `grace_period`, and suspends after grace_period_days.
 * 2. Identifies approved active students who missed today's submissions and sends reminders.
 * 3. On Sundays (or when `?weekly=1`), sends the weekly parent progress update to Make.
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
  const nowWat = new Date(Date.now() + WAT_OFFSET_MS);
  const todayStr = nowWat.toISOString().split('T')[0];
  const watDay = nowWat.getUTCDay(); // 0 = Sunday
  const forceWeekly = new URL(req.url).searchParams.get('weekly') === '1';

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
    const diffDays = Math.floor((nowWat.getTime() - expiry.getTime()) / (1000 * 60 * 60 * 24));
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
    .select('id, user_id, cohort_id, parent_email, parent_name, student_id_number, profile:profiles(full_name, email)')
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

  // 3. Weekly parent progress update (Sunday 8:00 pm WAT, or forced via ?weekly=1)
  let weeklyParentUpdatesSent = 0;
  if (watDay === 0 || forceWeekly) {
    const weekStart = new Date(nowWat.getTime() - 6 * 24 * 60 * 60 * 1000);
    const weekStartStr = weekStart.toISOString().split('T')[0];
    const weekStartIso = new Date(
      Date.UTC(weekStart.getUTCFullYear(), weekStart.getUTCMonth(), weekStart.getUTCDate()) - WAT_OFFSET_MS
    ).toISOString();

    const [subsRes, assessRes] = await Promise.all([
      adminClient
        .from('daily_submissions')
        .select('student_id, subject_id, percentage, time_spent_minutes, subject:subjects(name)')
        .gte('practice_date', weekStartStr),
      adminClient
        .from('assessment_results')
        .select('student_id, percentage, assessment:assessments(title, assessment_date)')
        .gte('recorded_at', weekStartIso),
    ]);

    type SubjectAgg = { name: string; sum: number; count: number };
    const byStudent = new Map<
      string,
      {
        sessions: number;
        minutes: number;
        percentageSum: number;
        subjects: Map<string, SubjectAgg>;
        mockCount: number;
        mockPercentageSum: number;
      }
    >();

    for (const sub of subsRes.data ?? []) {
      const subjectRel = Array.isArray(sub.subject) ? sub.subject[0] : sub.subject;
      const subjectName = subjectRel?.name || 'General';
      const entry =
        byStudent.get(sub.student_id) ??
        {
          sessions: 0,
          minutes: 0,
          percentageSum: 0,
          subjects: new Map<string, SubjectAgg>(),
          mockCount: 0,
          mockPercentageSum: 0,
        };
      entry.sessions += 1;
      entry.minutes += Number(sub.time_spent_minutes || 0);
      entry.percentageSum += Number(sub.percentage || 0);
      const subj = entry.subjects.get(subjectName) ?? { name: subjectName, sum: 0, count: 0 };
      subj.sum += Number(sub.percentage || 0);
      subj.count += 1;
      entry.subjects.set(subjectName, subj);
      byStudent.set(sub.student_id, entry);
    }

    for (const result of assessRes.data ?? []) {
      const entry =
        byStudent.get(result.student_id) ??
        {
          sessions: 0,
          minutes: 0,
          percentageSum: 0,
          subjects: new Map<string, SubjectAgg>(),
          mockCount: 0,
          mockPercentageSum: 0,
        };
      entry.mockCount += 1;
      entry.mockPercentageSum += Number(result.percentage || 0);
      byStudent.set(result.student_id, entry);
    }

    for (const st of students ?? []) {
      if (!st.parent_email) continue;
      const prof = Array.isArray(st.profile) ? st.profile[0] : st.profile;
      const agg = byStudent.get(st.id);
      const subjectList = agg ? Array.from(agg.subjects.values()) : [];
      const subjectAverages = subjectList
        .map((s) => ({ name: s.name, average: Math.round((s.sum / s.count) * 10) / 10 }))
        .sort((a, b) => a.average - b.average);
      const weakest = subjectAverages[0] ?? null;
      const strongest = subjectAverages[subjectAverages.length - 1] ?? null;

      const result = await postMakeWebhook({
        event: 'weekly_parent_update',
        recipientEmail: st.parent_email,
        parentEmail: st.parent_email,
        parentName: st.parent_name,
        studentName: prof?.full_name || 'Student',
        cohortId: st.cohort_id ?? undefined,
        data: {
          studentName: prof?.full_name || 'Student',
          studentIdNumber: st.student_id_number,
          parentName: st.parent_name,
          weekEnding: todayStr,
          practiceSessions: agg?.sessions ?? 0,
          practiceMinutes: agg?.minutes ?? 0,
          averageScore:
            agg && agg.sessions > 0
              ? Math.round((agg.percentageSum / agg.sessions) * 10) / 10
              : null,
          strongestSubject: strongest,
          weakestSubject: weakest,
          learningGap: weakest,
          mockCount: agg?.mockCount ?? 0,
          mockAverage:
            agg && agg.mockCount > 0
              ? Math.round((agg.mockPercentageSum / agg.mockCount) * 10) / 10
              : null,
        },
      });
      if (result.ok) weeklyParentUpdatesSent++;
    }
  }

  return NextResponse.json({
    ok: true,
    date: todayStr,
    pendingRemindersSent: pendingStudents.length,
    movedToGracePeriod: graceCount,
    suspendedSubscriptions: suspendedCount,
    weeklyParentUpdatesSent,
  });
}
