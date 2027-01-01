import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { postMakeWebhook } from '@/lib/server-webhook';

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const {
      fullName,
      email,
      phone,
      password,
      parentName,
      parentPhone,
      parentEmail,
      intendedCourse,
      cohortId,
      preferredSubjects,
      referralCode,
      enrollment,
    } = body;

    if (!fullName || !email || !password || !parentName || !parentPhone || !parentEmail) {
      return NextResponse.json(
        { error: 'Please fill in all required student and parent fields.' },
        { status: 400 }
      );
    }

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

    if (!supabaseUrl || !serviceKey || serviceKey.includes('your-supabase')) {
      return NextResponse.json(
        { error: 'Server configuration incomplete: SUPABASE_SERVICE_ROLE_KEY is missing.' },
        { status: 500 }
      );
    }

    const adminClient = createClient(supabaseUrl, serviceKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    // 1. Create Auth user server-side (avoids 429 email rate limits & 401 unconfirmed session)
    const { data: userData, error: createErr } = await adminClient.auth.admin.createUser({
      email: String(email).trim(),
      password: String(password),
      email_confirm: true,
      user_metadata: {
        full_name: String(fullName).trim(),
        phone: String(phone || '').trim(),
        role: 'student',
      },
    });

    if (createErr) {
      return NextResponse.json({ error: createErr.message }, { status: 400 });
    }
    if (!userData.user) {
      return NextResponse.json({ error: 'Account creation failed.' }, { status: 500 });
    }

    // Ensure profile exists even if trigger wasn't updated yet
    await adminClient.from('profiles').upsert(
      {
        id: userData.user.id,
        full_name: String(fullName).trim(),
        email: String(email).trim(),
        phone: String(phone || '').trim(),
        role: 'student',
      },
      { onConflict: 'id' }
    );

    // 2. Create Student record (trigger generates GS-YYYY-XXXX)
    const { data: studData, error: studErr } = await adminClient
      .from('students')
      .insert({
        user_id: userData.user.id,
        cohort_id: cohortId || null,
        student_id_number: '',
        parent_name: String(parentName).trim(),
        parent_phone: String(parentPhone).trim(),
        parent_email: String(parentEmail).trim(),
        intended_course: String(intendedCourse || '').trim(),
        preferred_subjects: Array.isArray(preferredSubjects) ? preferredSubjects : [],
        approval_status: 'pending',
      })
      .select('id, student_id_number')
      .single();

    if (studErr) {
      return NextResponse.json({ error: studErr.message }, { status: 400 });
    }

    // 3. Create initial pending subscription (₦20,000/month)
    await adminClient.from('subscriptions').insert({
      student_id: studData.id,
      plan_type: 'monthly',
      amount_ngn: 20000,
      status: 'pending_payment',
      grace_period_days: 3,
    });

    // 4. Link referral if a valid referralCode was supplied
    if (referralCode && String(referralCode).trim()) {
      const normalizedCode = String(referralCode).trim().toUpperCase();
      const { data: referrer } = await adminClient
        .from('profiles')
        .select('id')
        .eq('referral_code', normalizedCode)
        .maybeSingle();

      if (referrer && referrer.id !== userData.user.id) {
        await adminClient.from('referrals').insert({
          referrer_user_id: referrer.id,
          referred_student_id: studData.id,
          referral_code_used: normalizedCode,
          status: 'pending_payment',
        });
      }
    }

    // 5. Mirror full enrollment payload into `public.registrations` if table exists (unified with gsutmebootcamp.com/enrollment)
    if (enrollment && typeof enrollment === 'object') {
      try {
        const subs = Array.isArray(preferredSubjects) ? preferredSubjects : [];
        await adminClient.from('registrations').insert({
          cohort: enrollment.cohortName || 'UTME 2027',
          status: 'pending',
          student_full_name: String(fullName).trim(),
          student_phone: String(phone || '').trim(),
          student_email: String(email).trim(),
          date_of_birth: enrollment.dateOfBirth || null,
          gender: enrollment.gender || null,
          state_of_residence: enrollment.stateOfResidence || null,
          secondary_school: enrollment.secondarySchool || null,
          educational_status: enrollment.educationalStatus || null,
          guardian_full_name: String(parentName).trim(),
          guardian_phone: String(parentPhone).trim(),
          guardian_email: String(parentEmail || '').trim() || null,
          guardian_relationship: enrollment.guardianRelationship || null,
          first_time_utme: enrollment.firstTimeUtme === 'Yes' ? true : enrollment.firstTimeUtme === 'No' ? false : null,
          intended_course: String(intendedCourse || '').trim(),
          preferred_institution: enrollment.preferredInstitution || null,
          utme_subject_1: subs[0] || null,
          utme_subject_2: subs[1] || null,
          utme_subject_3: subs[2] || null,
          utme_subject_4: subs[3] || null,
          challenging_subjects: Array.isArray(enrollment.challengingSubjects) ? enrollment.challengingSubjects : [],
          target_score: enrollment.targetScore ? Number(enrollment.targetScore) : null,
          biggest_challenge: enrollment.biggestChallenge || null,
          cbt_practice: enrollment.cbtPractice || null,
          payment_option: enrollment.paymentOption || 'monthly',
          hear_about_us: enrollment.hearAboutUs || null,
          devices: Array.isArray(enrollment.devices) ? enrollment.devices : [],
          reliable_internet: enrollment.reliableInternet || null,
          consent_programme: Boolean(enrollment.consentProgramme),
          consent_no_auto_enrolment: Boolean(enrollment.consentNoAuto),
          consent_updates: true,
          consent_minor: Boolean(enrollment.consentMinor),
        });
      } catch {
        // Ignore if `registrations` table is not present in standalone DB
      }
    }

    // 6. Notify Make server-side so the welcome email is not lost if the browser closes.
    await postMakeWebhook({
      event: 'student_registered',
      recipientEmail: String(email).trim(),
      recipientPhone: String(phone || '').trim(),
      studentName: String(fullName).trim(),
      cohortId: cohortId || undefined,
      parentEmail: String(parentEmail).trim(),
      parentPhone: String(parentPhone).trim(),
      data: {
        studentIdNumber: studData.student_id_number,
        parentName: String(parentName).trim(),
        parentEmail: String(parentEmail).trim(),
        parentPhone: String(parentPhone).trim(),
      },
    });

    return NextResponse.json({
      studentIdNumber: studData.student_id_number,
      studentId: studData.id,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Registration failed' },
      { status: 500 }
    );
  }
}
