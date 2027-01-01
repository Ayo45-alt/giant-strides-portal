import { NextResponse } from 'next/server';
import crypto from 'crypto';
import { createClient } from '@supabase/supabase-js';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { postMakeWebhook } from '@/lib/server-webhook';

async function requireStaffManager() {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data: profile } = await supabase
    .from('profiles')
    .select('id, role')
    .eq('id', user.id)
    .single();

  if (!profile || !['super_admin', 'programme_manager'].includes(profile.role)) {
    return null;
  }
  return profile;
}

function getAdminClient() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !serviceKey || serviceKey.includes('your-supabase')) {
    return null;
  }
  return createClient(supabaseUrl, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

export async function GET() {
  const actor = await requireStaffManager();
  if (!actor) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const adminClient = getAdminClient();
  if (!adminClient) {
    return NextResponse.json(
      { error: 'SUPABASE_SERVICE_ROLE_KEY is missing' },
      { status: 500 }
    );
  }

  const [regRes, profRes] = await Promise.all([
    adminClient
      .from('registrations')
      .select('*')
      .order('created_at', { ascending: false }),
    adminClient.from('profiles').select('email'),
  ]);

  if (regRes.error) {
    return NextResponse.json({ registrations: [], note: regRes.error.message });
  }

  const existingEmails = new Set(
    (profRes.data ?? []).map((p) => String(p.email).toLowerCase())
  );

  const registrations = (regRes.data ?? []).map((r) => ({
    ...r,
    provisioned: existingEmails.has(String(r.student_email || '').toLowerCase()),
  }));

  return NextResponse.json({ registrations });
}

export async function POST(req: Request) {
  const actor = await requireStaffManager();
  if (!actor) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const adminClient = getAdminClient();
  if (!adminClient) {
    return NextResponse.json(
      { error: 'SUPABASE_SERVICE_ROLE_KEY is missing' },
      { status: 500 }
    );
  }

  try {
    const { registrationId } = await req.json();
    if (!registrationId) {
      return NextResponse.json({ error: 'registrationId is required' }, { status: 400 });
    }

    const { data: reg, error: regErr } = await adminClient
      .from('registrations')
      .select('*')
      .eq('id', registrationId)
      .single();

    if (regErr || !reg) {
      return NextResponse.json({ error: 'Registration record not found' }, { status: 404 });
    }

    const tempPassword = `GS-${crypto.randomBytes(4).toString('hex')}`;
    const email = String(reg.student_email).trim();

    const { data: userData, error: userErr } = await adminClient.auth.admin.createUser({
      email,
      password: tempPassword,
      email_confirm: true,
      user_metadata: {
        full_name: reg.student_full_name,
        phone: reg.student_phone || '',
        role: 'student',
      },
    });

    if (userErr) {
      return NextResponse.json({ error: userErr.message }, { status: 400 });
    }

    const userId = userData.user.id;

    await adminClient.from('profiles').upsert(
      {
        id: userId,
        full_name: reg.student_full_name,
        email,
        phone: reg.student_phone || null,
        role: 'student',
      },
      { onConflict: 'id' }
    );

    const { data: defaultCohort } = await adminClient
      .from('cohorts')
      .select('id')
      .eq('is_active', true)
      .order('created_at', { ascending: true })
      .limit(1)
      .maybeSingle();

    const preferredSubjects = [
      reg.utme_subject_1,
      reg.utme_subject_2,
      reg.utme_subject_3,
      reg.utme_subject_4,
    ].filter(Boolean);

    const { data: studData, error: studErr } = await adminClient
      .from('students')
      .insert({
        user_id: userId,
        cohort_id: defaultCohort?.id ?? null,
        student_id_number: '',
        parent_name: reg.guardian_full_name || 'Parent/Guardian',
        parent_phone: reg.guardian_phone || reg.student_phone || '',
        parent_email: reg.guardian_email || email,
        intended_course: reg.intended_course || null,
        preferred_subjects: preferredSubjects,
        approval_status: 'approved',
      })
      .select('id, student_id_number')
      .single();

    if (studErr) {
      return NextResponse.json({ error: studErr.message }, { status: 400 });
    }

    await adminClient.from('subscriptions').insert({
      student_id: studData.id,
      plan_type: 'monthly',
      amount_ngn: 20000,
      status: 'pending_payment',
      grace_period_days: 3,
    });

    await adminClient
      .from('registrations')
      .update({ status: 'approved' })
      .eq('id', registrationId);

    await adminClient.from('audit_logs').insert({
      actor_id: actor.id,
      action: 'provision_external_registration',
      target_table: 'students',
      target_id: studData.id,
      details: { registrationId, studentIdNumber: studData.student_id_number },
    });

    await postMakeWebhook({
      event: 'student_registered',
      recipientEmail: email,
      recipientPhone: String(reg.student_phone || '').trim(),
      studentName: reg.student_full_name,
      cohortId: defaultCohort?.id ?? undefined,
      parentEmail: reg.guardian_email || undefined,
      parentPhone: reg.guardian_phone || undefined,
      data: {
        studentIdNumber: studData.student_id_number,
        tempPassword,
        parentEmail: reg.guardian_email,
        parentPhone: reg.guardian_phone,
      },
    });

    return NextResponse.json({
      studentIdNumber: studData.student_id_number,
      tempPassword,
      email,
      fullName: reg.student_full_name,
      phone: reg.student_phone,
      parentEmail: reg.guardian_email,
      parentPhone: reg.guardian_phone,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Provisioning failed' },
      { status: 500 }
    );
  }
}
