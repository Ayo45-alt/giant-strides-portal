import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { postMakeWebhook } from '@/lib/server-webhook';

const ALLOWED_EVENTS = new Set([
  'daily_score_submitted',
  'cohort_announcement',
  'class_scheduled',
  'assessment_published',
  'student_status_changed',
  'referral_settled',
  'automation_test',
]);

const STAFF_ONLY_EVENTS = new Set([
  'cohort_announcement',
  'class_scheduled',
  'assessment_published',
  'student_status_changed',
  'referral_settled',
  'automation_test',
]);

const STAFF_ROLES = new Set(['super_admin', 'programme_manager', 'admin']);

export async function POST(req: Request) {
  try {
    const serverSupabase = await createServerSupabaseClient();
    const {
      data: { user },
    } = await serverSupabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ ok: false, error: 'Unauthorized' }, { status: 401 });
    }

    const body = (await req.json()) as Record<string, unknown>;
    const event = typeof body.event === 'string' ? body.event : '';

    if (!ALLOWED_EVENTS.has(event)) {
      return NextResponse.json(
        { ok: false, error: `Unsupported automation event: ${event || '(missing)'}` },
        { status: 400 }
      );
    }

    if (STAFF_ONLY_EVENTS.has(event)) {
      const { data: profile } = await serverSupabase
        .from('profiles')
        .select('role')
        .eq('id', user.id)
        .single();
      if (!profile || !STAFF_ROLES.has(profile.role)) {
        return NextResponse.json({ ok: false, error: 'Forbidden' }, { status: 403 });
      }
    }

    const recipientEmails: string[] = [];
    const recipients: Array<{
      email: string;
      phone: string | null;
      fullName: string | null;
      parentEmail: string | null;
      parentPhone: string | null;
    }> = [];

    const explicitRecipient =
      typeof body.recipientEmail === 'string' && body.recipientEmail.trim()
        ? body.recipientEmail.trim()
        : null;

    if (explicitRecipient) {
      recipientEmails.push(explicitRecipient);
      recipients.push({
        email: explicitRecipient,
        phone: typeof body.recipientPhone === 'string' ? body.recipientPhone : null,
        fullName: typeof body.studentName === 'string' ? body.studentName : null,
        parentEmail: typeof body.parentEmail === 'string' ? body.parentEmail : null,
        parentPhone: typeof body.parentPhone === 'string' ? body.parentPhone : null,
      });
    }

    // For cohort-wide events (class_scheduled, cohort_announcement, assessments),
    // enrich recipients with approved students and their parents.
    const cohortId = typeof body.cohortId === 'string' ? body.cohortId : null;
    if (cohortId && !explicitRecipient) {
      const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
      const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
      if (supabaseUrl && serviceKey && !serviceKey.includes('your-supabase')) {
        const adminClient = createClient(supabaseUrl, serviceKey, {
          auth: { autoRefreshToken: false, persistSession: false },
        });
        const { data: students } = await adminClient
          .from('students')
          .select('parent_email, parent_phone, profile:profiles(full_name, email, phone)')
          .eq('cohort_id', cohortId)
          .eq('approval_status', 'approved');

        for (const st of students ?? []) {
          const prof = Array.isArray(st.profile) ? st.profile[0] : st.profile;
          if (prof?.email) {
            recipientEmails.push(prof.email);
            recipients.push({
              email: prof.email,
              phone: prof.phone ?? null,
              fullName: prof.full_name ?? 'Student',
              parentEmail: st.parent_email ?? null,
              parentPhone: st.parent_phone ?? null,
            });
          }
        }
      }
    }

    const data =
      typeof body.data === 'object' && body.data !== null
        ? (body.data as Record<string, unknown>)
        : {};

    const result = await postMakeWebhook({
      ...body,
      event,
      cohortId,
      recipients,
      recipientEmails,
      data,
    });

    if (!result.ok) {
      return NextResponse.json(
        {
          ok: false,
          delivered: false,
          recipientCount: recipientEmails.length,
          error: result.error,
          httpStatus: result.status ?? null,
        },
        { status: result.skipped ? 503 : 502 }
      );
    }

    return NextResponse.json({
      ok: true,
      delivered: true,
      recipientCount: recipientEmails.length,
      httpStatus: result.status ?? null,
    });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : 'Dispatch error' },
      { status: 500 }
    );
  }
}
