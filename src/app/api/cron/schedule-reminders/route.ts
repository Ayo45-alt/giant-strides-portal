import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { postMakeWebhook } from '@/lib/server-webhook';
import {
  MOCK_EXAM_SESSIONS,
  WEEKLY_TIMETABLE,
  formatTime12,
} from '@/lib/timetable';

const WAT_OFFSET_MS = 60 * 60 * 1000; // UTC+1, no DST
const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

/**
 * Morning-of schedule cron (runs 8:00 am WAT via Vercel Cron):
 * - Sends today's live-class reminder (from the weekly timetable) to each active cohort.
 * - Sends mock-exam reminders on Wednesdays and Saturdays.
 * Each reminder is written in-app and forwarded to Make (class_reminder / mock_exam_reminder).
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
      message: 'Schedule cron endpoint ready (configure SUPABASE_SERVICE_ROLE_KEY to execute).',
    });
  }

  const adminClient = createClient(supabaseUrl, serviceKey);
  const nowWat = new Date(Date.now() + WAT_OFFSET_MS);
  const todayStr = nowWat.toISOString().split('T')[0];
  const dayName = DAY_NAMES[nowWat.getUTCDay()];
  const startOfWatDayIso = new Date(
    Date.UTC(nowWat.getUTCFullYear(), nowWat.getUTCMonth(), nowWat.getUTCDate()) - WAT_OFFSET_MS
  ).toISOString();

  const timetableDay = WEEKLY_TIMETABLE.find((d) => d.day === dayName);
  const mockSessions = MOCK_EXAM_SESSIONS.filter((m) => m.day === dayName);

  const [{ data: cohorts }, { data: classes }, { data: students }, { data: assessments }] =
    await Promise.all([
      adminClient.from('cohorts').select('id, name').eq('is_active', true),
      adminClient
        .from('classes')
        .select('id, cohort_id, subject_id, start_time, meeting_link, meeting_platform, is_cancelled, subject:subjects(name)')
        .eq('class_date', todayStr)
        .eq('is_cancelled', false),
      adminClient
        .from('students')
        .select('user_id, cohort_id, parent_email, parent_phone, profile:profiles(full_name, email, phone)')
        .eq('approval_status', 'approved'),
      adminClient
        .from('assessments')
        .select('id, cohort_id, title, assessment_date, platform_name, platform_link')
        .eq('assessment_date', todayStr)
        .eq('is_published', true),
    ]);

  let classRemindersSent = 0;
  let mockRemindersSent = 0;

  const formatSlots = () =>
    (timetableDay?.slots ?? []).map((slot) => ({
      time: `${formatTime12(slot.start)} – ${formatTime12(slot.end)}`,
      subjects: slot.subjects,
    }));

  for (const cohort of cohorts ?? []) {
    const cohortStudents = (students ?? []).filter((s) => s.cohort_id === cohort.id);
    if (cohortStudents.length === 0) continue;

    const recipients = cohortStudents
      .map((st) => {
        const prof = Array.isArray(st.profile) ? st.profile[0] : st.profile;
        if (!prof?.email) return null;
        return {
          email: prof.email,
          phone: prof.phone ?? null,
          fullName: prof.full_name ?? 'Student',
          parentEmail: st.parent_email ?? null,
          parentPhone: st.parent_phone ?? null,
        };
      })
      .filter((r): r is NonNullable<typeof r> => Boolean(r));

    if (timetableDay && timetableDay.slots.length > 0) {
      const { data: existing } = await adminClient
        .from('notifications')
        .select('id')
        .eq('cohort_id', cohort.id)
        .eq('notification_type', 'class_reminder')
        .gte('created_at', startOfWatDayIso)
        .limit(1);

      if (!existing || existing.length === 0) {
        const slots = formatSlots();
        const slotText = slots.map((s) => `${s.time}: ${s.subjects.join(' / ')}`).join('; ');
        const cohortMeetings = (classes ?? [])
          .filter((c) => c.cohort_id === cohort.id && c.meeting_link)
          .map((c) => {
            const subjectRel = Array.isArray(c.subject) ? c.subject[0] : c.subject;
            return {
              subject: subjectRel?.name || 'Class',
              startTime: c.start_time,
              platform: c.meeting_platform,
              link: c.meeting_link,
            };
          });

        for (const st of cohortStudents) {
          await adminClient.from('notifications').insert({
            recipient_user_id: st.user_id,
            cohort_id: cohort.id,
            title: "Today's Live Classes",
            message: `Today's live classes: ${slotText}. Check the Timetable for meeting links.`,
            notification_type: 'class_reminder',
            channel: 'in_app',
            delivery_status: 'sent',
          });
        }

        await postMakeWebhook({
          event: 'class_reminder',
          cohortId: cohort.id,
          recipients,
          recipientEmails: recipients.map((r) => r.email),
          data: {
            day: dayName,
            date: todayStr,
            slots,
            meetings: cohortMeetings,
            message: `Today's live classes: ${slotText}.`,
          },
        });
        classRemindersSent++;
      }
    }

    if (mockSessions.length > 0) {
      const { data: existing } = await adminClient
        .from('notifications')
        .select('id')
        .eq('cohort_id', cohort.id)
        .eq('notification_type', 'mock_exam_reminder')
        .gte('created_at', startOfWatDayIso)
        .limit(1);

      if (!existing || existing.length === 0) {
        const sessions = mockSessions.map((s) => ({
          day: s.day,
          time: formatTime12(s.time),
        }));
        const cohortAssessments = (assessments ?? [])
          .filter((a) => a.cohort_id === cohort.id)
          .map((a) => ({
            title: a.title,
            platformName: a.platform_name,
            platformLink: a.platform_link,
          }));
        const timeText = sessions.map((s) => s.time).join(' & ');

        for (const st of cohortStudents) {
          await adminClient.from('notifications').insert({
            recipient_user_id: st.user_id,
            cohort_id: cohort.id,
            title: 'Mock Exam Today',
            message: `Weekly mock examination today at ${timeText} (WAT). Check Mock Exams for the link.`,
            notification_type: 'mock_exam_reminder',
            channel: 'in_app',
            delivery_status: 'sent',
          });
        }

        await postMakeWebhook({
          event: 'mock_exam_reminder',
          cohortId: cohort.id,
          recipients,
          recipientEmails: recipients.map((r) => r.email),
          data: {
            day: dayName,
            date: todayStr,
            sessions,
            assessments: cohortAssessments,
            message: `Weekly mock examination today at ${timeText} (WAT).`,
          },
        });
        mockRemindersSent++;
      }
    }
  }

  return NextResponse.json({
    ok: true,
    date: todayStr,
    day: dayName,
    classRemindersSent,
    mockRemindersSent,
  });
}
