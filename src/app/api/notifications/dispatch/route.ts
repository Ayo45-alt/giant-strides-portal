import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const makeWebhookUrl = process.env.MAKE_WEBHOOK_URL;

    let recipientEmails: string[] = body.recipientEmail ? [body.recipientEmail] : [];
    let recipients: Array<{
      email: string;
      phone: string | null;
      fullName: string;
      parentEmail: string | null;
      parentPhone: string | null;
    }> = [];

    // For cohort-wide events (class_scheduled, cohort_announcement), enrich with student emails
    if (body.cohortId && !body.recipientEmail) {
      const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
      const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
      if (supabaseUrl && serviceKey && !serviceKey.includes('your-supabase')) {
        const adminClient = createClient(supabaseUrl, serviceKey, {
          auth: { autoRefreshToken: false, persistSession: false },
        });
        const { data: students } = await adminClient
          .from('students')
          .select('parent_email, parent_phone, profile:profiles(full_name, email, phone)')
          .eq('cohort_id', body.cohortId)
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

    if (makeWebhookUrl && !makeWebhookUrl.includes('your-webhook-id')) {
      await fetch(makeWebhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...body,
          recipientEmails,
          recipients,
          timestamp: new Date().toISOString(),
          source: 'giant-strides-portal',
        }),
      });
    }

    return NextResponse.json({ ok: true, recipientCount: recipientEmails.length });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : 'Dispatch error' },
      { status: 500 }
    );
  }
}
