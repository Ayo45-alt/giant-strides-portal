'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { CheckCircle2, AlertCircle, ArrowRight, ArrowLeft } from 'lucide-react';
import { createClient, isSupabaseConfigured } from '@/lib/supabase/client';
import { triggerNotificationWebhook } from '@/lib/integrations';
import type { Cohort, Subject } from '@/types/database';

export default function RegisterPage() {
  const router = useRouter();
  const [cohorts, setCohorts] = useState<Cohort[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [loading, setLoading] = useState(false);
  const [step, setStep] = useState(1);
  const formRef = useRef<HTMLFormElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [successId, setSuccessId] = useState<string | null>(null);

  const [form, setForm] = useState({
    fullName: '',
    email: '',
    phone: '',
    password: '',
    parentName: '',
    parentPhone: '',
    parentEmail: '',
    intendedCourse: '',
    cohortId: '',
    preferredSubjects: [] as string[],
    referralCode: '',
    parentalConsent: false,
    dateOfBirth: '',
    gender: '',
    stateOfResidence: '',
    secondarySchool: '',
    educationalStatus: '',
    guardianRelationship: '',
    firstTimeUtme: '',
    preferredInstitution: '',
    challengingSubjects: [] as string[],
    targetScore: '',
    cbtPractice: '',
    biggestChallenge: '',
    paymentOption: 'monthly',
    hearAboutUs: '',
    devices: [] as string[],
    reliableInternet: '',
    consentProgramme: false,
    consentNoAuto: false,
    consentMinor: false,
  });

  useEffect(() => {
    try {
      const ref = new URLSearchParams(window.location.search).get('ref');
      if (ref) setForm((prev) => ({ ...prev, referralCode: ref.toUpperCase() }));
    } catch {
      // ignore
    }
    if (!isSupabaseConfigured()) return;
    const supabase = createClient();
    supabase
      .from('cohorts')
      .select('*')
      .eq('is_active', true)
      .then(({ data }) => {
        if (data && data.length > 0) {
          setCohorts(data);
          setForm((prev) => ({ ...prev, cohortId: data[0].id }));
        }
      });

    supabase
      .from('subjects')
      .select('*')
      .eq('is_active', true)
      .then(({ data }) => {
        if (data) setSubjects(data);
      });
  }, []);

  const toggleSubject = (name: string) => {
    setForm((prev) => ({
      ...prev,
      preferredSubjects: prev.preferredSubjects.includes(name)
        ? prev.preferredSubjects.filter((s) => s !== name)
        : [...prev.preferredSubjects, name],
    }));
  };

  const syncSubjects = () => {
    const values = Array.from(document.querySelectorAll<HTMLSelectElement>('select[name^="utme_subject_"]'))
      .map((el) => el.value)
      .filter(Boolean);
    setForm((prev) => ({ ...prev, preferredSubjects: values }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!isSupabaseConfigured()) {
      setError('Supabase is not configured yet. Add your keys to .env.local first.');
      return;
    }
    if (form.preferredSubjects.length === 0) {
      setError('Please select at least one preferred examination subject.');
      return;
    }
    if (!form.parentalConsent) {
      setError('Please confirm parent/guardian consent to proceed.');
      return;
    }

    setLoading(true);
    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName: form.fullName,
          email: form.email,
          phone: form.phone,
          password: form.password,
          parentName: form.parentName,
          parentPhone: form.parentPhone,
          parentEmail: form.parentEmail,
          intendedCourse: form.intendedCourse,
          cohortId: form.cohortId,
          preferredSubjects: form.preferredSubjects,
          referralCode: form.referralCode,
          enrollment: {
            cohortName: cohorts.find((c) => c.id === form.cohortId)?.name || 'UTME 2027',
            dateOfBirth: form.dateOfBirth,
            gender: form.gender,
            stateOfResidence: form.stateOfResidence,
            secondarySchool: form.secondarySchool,
            educationalStatus: form.educationalStatus,
            guardianRelationship: form.guardianRelationship,
            firstTimeUtme: form.firstTimeUtme,
            preferredInstitution: form.preferredInstitution,
            challengingSubjects: form.challengingSubjects,
            targetScore: form.targetScore,
            cbtPractice: form.cbtPractice,
            biggestChallenge: form.biggestChallenge,
            paymentOption: form.paymentOption,
            hearAboutUs: form.hearAboutUs,
            devices: form.devices,
            reliableInternet: form.reliableInternet,
            consentProgramme: form.consentProgramme,
            consentNoAuto: form.consentNoAuto,
            consentMinor: form.consentMinor,
          },
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Registration failed');

      await triggerNotificationWebhook({
        event: 'student_registered',
        recipientEmail: form.email.trim(),
        recipientPhone: form.phone.trim(),
        studentName: form.fullName.trim(),
        cohortId: form.cohortId,
        data: {
          studentIdNumber: data.studentIdNumber,
          parentEmail: form.parentEmail.trim(),
          parentPhone: form.parentPhone.trim(),
        },
      });

      setSuccessId(data.studentIdNumber);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed');
    } finally {
      setLoading(false);
    }
  };

  if (successId) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-12">
        <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-sm">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
            <CheckCircle2 className="h-8 w-8" />
          </div>
          <h1 className="text-2xl font-extrabold text-slate-900">Registration Complete!</h1>
          <p className="mt-2 text-sm text-slate-600">
            Your Giant Strides Student Identification Number is:
          </p>
          <div className="my-4 rounded-2xl border border-blue-100 bg-blue-50 py-3 text-xl font-extrabold tracking-wider text-[#002CFF]">
            {successId}
          </div>
          <p className="text-sm text-slate-600">
            The Programme Manager has been notified to approve your account. You can sign in now
            to complete your subscription payment (₦20,000/month) and access your dashboard.
          </p>
          <button
            onClick={() => router.push('/login')}
            className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl bg-blue-900 py-3.5 text-sm font-bold text-white hover:bg-blue-800"
          >
            Proceed to Login
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    );
  }

  const defaultSubjectChoices =
    subjects.length > 0
      ? subjects.map((s) => s.name)
      : [
          'English Language',
          'Mathematics',
          'Physics',
          'Chemistry',
          'Biology',
          'Economics',
          'Government',
          'Literature in English',
        ];

  return (
    <div className="min-h-screen bg-slate-50 px-4 py-10 sm:px-6">
      <div className="mx-auto max-w-2xl">
        <Link href="/" className="mb-6 flex items-center justify-center gap-3">
          <span className="inline-flex items-center rounded-xl bg-white p-1.5 shadow-sm ring-1 ring-slate-200">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/logo.png" alt="Giant Strides Online School" className="h-9 w-auto" />
          </span>
          <div>
            <div className="text-base font-extrabold text-blue-950">GIANT STRIDES</div>
            <div className="text-xs text-slate-500">Student Registration</div>
          </div>
        </Link>

        <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          <h1 className="text-2xl font-extrabold text-slate-900">Create Student Account</h1>
          <p className="mt-1 text-sm text-slate-500">
            Step {step} of 5 • Complete each short section below.
          </p>

          {/* 5-Step Progress Indicator */}
          <div className="mt-5 grid grid-cols-5 gap-2">
            {[
              { n: 1, label: 'Student' },
              { n: 2, label: 'Guardian' },
              { n: 3, label: 'UTME' },
              { n: 4, label: 'Plan' },
              { n: 5, label: 'Submit' },
            ].map((s) => (
              <button
                key={s.n}
                type="button"
                onClick={() => {
                  if (s.n < step) setStep(s.n);
                }}
                className={`rounded-xl px-2 py-2 text-center text-[11px] font-bold transition ${
                  step === s.n
                    ? 'bg-blue-900 text-white shadow-xs'
                    : step > s.n
                      ? 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                      : 'bg-slate-100 text-slate-400'
                }`}
              >
                {s.n}. {s.label}
              </button>
            ))}
          </div>

          {error && (
            <div className="mt-4 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
              <span>{error}</span>
            </div>
          )}

          <form ref={formRef} onSubmit={handleSubmit} className="mt-6 space-y-6">
            {/* 1. Student information (copied from /enrollment) */}
            {step === 1 && <section>
              <h2 className="mb-4 text-lg font-extrabold text-slate-900">Student information</h2>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-sm font-semibold text-slate-900">Full name *</label>
                  <input required value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} placeholder="e.g. Chinedu Okafor" className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-700 focus:outline-none" />
                </div>
                <div>
                  <label className="mb-1 block text-sm font-semibold text-slate-900">Phone number *</label>
                  <input type="tel" required value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="0803 123 4567" className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-700 focus:outline-none" />
                  <p className="mt-1 text-xs text-slate-400">Nigerian number. We will normalise it to +234.</p>
                </div>
                <div>
                  <label className="mb-1 block text-sm font-semibold text-slate-900">Email address *</label>
                  <input type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="student@email.com" className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-700 focus:outline-none" />
                </div>
                <div>
                  <label className="mb-1 block text-sm font-semibold text-slate-900">Create password *</label>
                  <input type="password" required minLength={6} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} placeholder="Min. 6 characters" className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-700 focus:outline-none" />
                </div>
                <div>
                  <label className="mb-1 block text-sm font-semibold text-slate-900">Date of birth *</label>
                  <input type="date" required value={form.dateOfBirth} onChange={(e) => setForm({ ...form, dateOfBirth: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-700 focus:outline-none" />
                </div>
                <div>
                  <label className="mb-1 block text-sm font-semibold text-slate-900">Gender (optional)</label>
                  <select value={form.gender} onChange={(e) => setForm({ ...form, gender: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-700 focus:outline-none"><option value="">Select</option><option>Male</option><option>Female</option></select>
                </div>
                <div>
                  <label className="mb-1 block text-sm font-semibold text-slate-900">State of residence *</label>
                  <select required value={form.stateOfResidence} onChange={(e) => setForm({ ...form, stateOfResidence: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-700 focus:outline-none">
                    <option value="">Select state</option>
                      <option>Abia</option>
                      <option>Adamawa</option>
                      <option>Akwa Ibom</option>
                      <option>Anambra</option>
                      <option>Bauchi</option>
                      <option>Bayelsa</option>
                      <option>Benue</option>
                      <option>Borno</option>
                      <option>Cross River</option>
                      <option>Delta</option>
                      <option>Ebonyi</option>
                      <option>Edo</option>
                      <option>Ekiti</option>
                      <option>Enugu</option>
                      <option>FCT Abuja</option>
                      <option>Gombe</option>
                      <option>Imo</option>
                      <option>Jigawa</option>
                      <option>Kaduna</option>
                      <option>Kano</option>
                      <option>Katsina</option>
                      <option>Kebbi</option>
                      <option>Kogi</option>
                      <option>Kwara</option>
                      <option>Lagos</option>
                      <option>Nasarawa</option>
                      <option>Niger</option>
                      <option>Ogun</option>
                      <option>Ondo</option>
                      <option>Osun</option>
                      <option>Oyo</option>
                      <option>Plateau</option>
                      <option>Rivers</option>
                      <option>Sokoto</option>
                      <option>Taraba</option>
                      <option>Yobe</option>
                      <option>Zamfara</option>
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-sm font-semibold text-slate-900">Current or most recent secondary school *</label>
                  <input required value={form.secondarySchool} onChange={(e) => setForm({ ...form, secondarySchool: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-700 focus:outline-none" />
                </div>
                <div>
                  <label className="mb-1 block text-sm font-semibold text-slate-900">Educational status *</label>
                  <select required value={form.educationalStatus} onChange={(e) => setForm({ ...form, educationalStatus: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-700 focus:outline-none"><option value="">Select</option><option>SS3 Student</option><option>Recently Graduated</option><option>Awaiting Results</option><option>Other</option></select>
                </div>
              </div>
            </section>}

            {/* 2. Parent / guardian */}
            {step === 2 && <section>
              <h2 className="mb-4 text-lg font-extrabold text-slate-900">Parent / guardian details</h2>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-sm font-semibold text-slate-900">Full name *</label>
                  <input required value={form.parentName} onChange={(e) => setForm({ ...form, parentName: e.target.value })} placeholder="e.g. Mrs. Ngozi Okafor" className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-700 focus:outline-none" />
                </div>
                <div>
                  <label className="mb-1 block text-sm font-semibold text-slate-900">Phone number *</label>
                  <input type="tel" required value={form.parentPhone} onChange={(e) => setForm({ ...form, parentPhone: e.target.value })} placeholder="0803 123 4567" className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-700 focus:outline-none" />
                </div>
                <div>
                  <label className="mb-1 block text-sm font-semibold text-slate-900">Email address (optional)</label>
                  <input type="email" value={form.parentEmail} onChange={(e) => setForm({ ...form, parentEmail: e.target.value })} placeholder="parent@email.com" className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-700 focus:outline-none" />
                </div>
                <div>
                  <label className="mb-1 block text-sm font-semibold text-slate-900">Relationship *</label>
                  <select required value={form.guardianRelationship} onChange={(e) => setForm({ ...form, guardianRelationship: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-700 focus:outline-none"><option value="">Select</option><option>Father</option><option>Mother</option><option>Guardian</option><option>Other</option></select>
                </div>
              </div>
            </section>}

            {/* 3. UTME preparation */}
            {step === 3 && <section>
              <h2 className="mb-4 text-lg font-extrabold text-slate-900">UTME preparation</h2>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-sm font-semibold text-slate-900">First time writing UTME? *</label>
                  <select required value={form.firstTimeUtme} onChange={(e) => setForm({ ...form, firstTimeUtme: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-700 focus:outline-none"><option value="">Select</option><option>Yes</option><option>No</option></select>
                </div>
                <div>
                  <label className="mb-1 block text-sm font-semibold text-slate-900">Intended course *</label>
                  <input required value={form.intendedCourse} onChange={(e) => setForm({ ...form, intendedCourse: e.target.value })} placeholder="e.g. Medicine, Engineering, Law" className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-700 focus:outline-none" />
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-sm font-semibold text-slate-900">Preferred university or institution *</label>
                  <input required value={form.preferredInstitution} onChange={(e) => setForm({ ...form, preferredInstitution: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-700 focus:outline-none" />
                </div>
                <div className="sm:col-span-2">
                  <span className="mb-1 block text-sm font-semibold text-slate-900">Four UTME subjects *</span>
                  <div className="grid gap-3 sm:grid-cols-2">
                <select name="utme_subject_1" aria-label="UTME subject 1" onChange={syncSubjects} className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-700 focus:outline-none">
                      <option value="">Select subject</option>
                      <option>English Language</option>
                      <option>Mathematics</option>
                      <option>Biology</option>
                      <option>Chemistry</option>
                      <option>Physics</option>
                      <option>Economics</option>
                      <option>Government</option>
                      <option>Literature</option>
                      <option>Further Mathematics</option>
                      <option>Accounting</option>
                      <option>Agricultural Science</option>
                      <option>Commerce</option>
                      <option>Computer Science</option>
                      <option>Christian Religious Studies</option>
                      <option>Islamic Religious Studies</option>
                      <option>Geography</option>
                      <option>History</option>
                      <option>Yoruba</option>
                      <option>Igbo</option>
                      <option>Hausa</option>
                      <option>French</option>
                      <option>Other</option>
                    </select>
                <select name="utme_subject_2" aria-label="UTME subject 2" onChange={syncSubjects} className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-700 focus:outline-none">
                      <option value="">Select subject</option>
                      <option>English Language</option>
                      <option>Mathematics</option>
                      <option>Biology</option>
                      <option>Chemistry</option>
                      <option>Physics</option>
                      <option>Economics</option>
                      <option>Government</option>
                      <option>Literature</option>
                      <option>Further Mathematics</option>
                      <option>Accounting</option>
                      <option>Agricultural Science</option>
                      <option>Commerce</option>
                      <option>Computer Science</option>
                      <option>Christian Religious Studies</option>
                      <option>Islamic Religious Studies</option>
                      <option>Geography</option>
                      <option>History</option>
                      <option>Yoruba</option>
                      <option>Igbo</option>
                      <option>Hausa</option>
                      <option>French</option>
                      <option>Other</option>
                    </select>
                <select name="utme_subject_3" aria-label="UTME subject 3" onChange={syncSubjects} className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-700 focus:outline-none">
                      <option value="">Select subject</option>
                      <option>English Language</option>
                      <option>Mathematics</option>
                      <option>Biology</option>
                      <option>Chemistry</option>
                      <option>Physics</option>
                      <option>Economics</option>
                      <option>Government</option>
                      <option>Literature</option>
                      <option>Further Mathematics</option>
                      <option>Accounting</option>
                      <option>Agricultural Science</option>
                      <option>Commerce</option>
                      <option>Computer Science</option>
                      <option>Christian Religious Studies</option>
                      <option>Islamic Religious Studies</option>
                      <option>Geography</option>
                      <option>History</option>
                      <option>Yoruba</option>
                      <option>Igbo</option>
                      <option>Hausa</option>
                      <option>French</option>
                      <option>Other</option>
                    </select>
                <select name="utme_subject_4" aria-label="UTME subject 4" onChange={syncSubjects} className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-700 focus:outline-none">
                      <option value="">Select subject</option>
                      <option>English Language</option>
                      <option>Mathematics</option>
                      <option>Biology</option>
                      <option>Chemistry</option>
                      <option>Physics</option>
                      <option>Economics</option>
                      <option>Government</option>
                      <option>Literature</option>
                      <option>Further Mathematics</option>
                      <option>Accounting</option>
                      <option>Agricultural Science</option>
                      <option>Commerce</option>
                      <option>Computer Science</option>
                      <option>Christian Religious Studies</option>
                      <option>Islamic Religious Studies</option>
                      <option>Geography</option>
                      <option>History</option>
                      <option>Yoruba</option>
                      <option>Igbo</option>
                      <option>Hausa</option>
                      <option>French</option>
                      <option>Other</option>
                    </select>
                  </div>
                </div>
                <fieldset className="sm:col-span-2">
                  <legend className="mb-2 text-sm font-semibold text-slate-900">Most challenging subject(s) *</legend>
                  <div className="grid gap-2 sm:grid-cols-2">
                  <label className="flex items-center gap-2 text-sm font-medium text-slate-700"><input type="checkbox" name="challenging_subjects" value="English Language" className="h-4 w-4 rounded border-slate-300" /> English Language</label>
                  <label className="flex items-center gap-2 text-sm font-medium text-slate-700"><input type="checkbox" name="challenging_subjects" value="Mathematics" className="h-4 w-4 rounded border-slate-300" /> Mathematics</label>
                  <label className="flex items-center gap-2 text-sm font-medium text-slate-700"><input type="checkbox" name="challenging_subjects" value="Biology" className="h-4 w-4 rounded border-slate-300" /> Biology</label>
                  <label className="flex items-center gap-2 text-sm font-medium text-slate-700"><input type="checkbox" name="challenging_subjects" value="Chemistry" className="h-4 w-4 rounded border-slate-300" /> Chemistry</label>
                  <label className="flex items-center gap-2 text-sm font-medium text-slate-700"><input type="checkbox" name="challenging_subjects" value="Physics" className="h-4 w-4 rounded border-slate-300" /> Physics</label>
                  <label className="flex items-center gap-2 text-sm font-medium text-slate-700"><input type="checkbox" name="challenging_subjects" value="Economics" className="h-4 w-4 rounded border-slate-300" /> Economics</label>
                  <label className="flex items-center gap-2 text-sm font-medium text-slate-700"><input type="checkbox" name="challenging_subjects" value="Government" className="h-4 w-4 rounded border-slate-300" /> Government</label>
                  <label className="flex items-center gap-2 text-sm font-medium text-slate-700"><input type="checkbox" name="challenging_subjects" value="Literature" className="h-4 w-4 rounded border-slate-300" /> Literature</label>
                  <label className="flex items-center gap-2 text-sm font-medium text-slate-700"><input type="checkbox" name="challenging_subjects" value="Other" className="h-4 w-4 rounded border-slate-300" /> Other</label>
                  </div>
                </fieldset>
                <div>
                  <label className="mb-1 block text-sm font-semibold text-slate-900">Target UTME score (0 to 400) *</label>
                  <input type="number" required min={0} max={400} value={form.targetScore} onChange={(e) => setForm({ ...form, targetScore: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-700 focus:outline-none" />
                </div>
                <div>
                  <label className="mb-1 block text-sm font-semibold text-slate-900">Do you practise on a CBT platform? *</label>
                  <select required value={form.cbtPractice} onChange={(e) => setForm({ ...form, cbtPractice: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-700 focus:outline-none"><option value="">Select</option><option>Yes regularly</option><option>Occasionally</option><option>No</option></select>
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-sm font-semibold text-slate-900">Biggest challenge with UTME preparation *</label>
                  <textarea required rows={4} maxLength={2000} value={form.biggestChallenge} onChange={(e) => setForm({ ...form, biggestChallenge: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-700 focus:outline-none" />
                </div>
              </div>
            </section>}

            {/* 4. Programme and payment */}
            {step === 4 && <section>
              <h2 className="mb-4 text-lg font-extrabold text-slate-900">Programme and payment</h2>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-sm font-semibold text-slate-900">Payment option *</label>
                  <select required value={form.paymentOption} onChange={(e) => setForm({ ...form, paymentOption: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-700 focus:outline-none"><option value="">Select</option><option value="monthly">Monthly ₦20,000</option><option value="full">Full three months ₦50,000</option><option value="enquiry">I would like to make further enquiries</option></select>
                </div>
                <div>
                  <label className="mb-1 block text-sm font-semibold text-slate-900">How did you hear about us? *</label>
                  <select required value={form.hearAboutUs} onChange={(e) => setForm({ ...form, hearAboutUs: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-700 focus:outline-none"><option value="">Select</option><option>Facebook</option><option>Instagram</option><option>WhatsApp</option><option>LinkedIn</option><option>Referral</option><option>Other</option></select>
                </div>
                <fieldset className="sm:col-span-2">
                  <legend className="mb-2 text-sm font-semibold text-slate-900">Devices you will use *</legend>
                  <div className="grid gap-2 sm:grid-cols-2">
                  <label className="flex items-center gap-2 text-sm font-medium text-slate-700"><input type="checkbox" name="devices" value="Smartphone" className="h-4 w-4 rounded border-slate-300" /> Smartphone</label>
                  <label className="flex items-center gap-2 text-sm font-medium text-slate-700"><input type="checkbox" name="devices" value="Tablet" className="h-4 w-4 rounded border-slate-300" /> Tablet</label>
                  <label className="flex items-center gap-2 text-sm font-medium text-slate-700"><input type="checkbox" name="devices" value="Laptop" className="h-4 w-4 rounded border-slate-300" /> Laptop</label>
                  <label className="flex items-center gap-2 text-sm font-medium text-slate-700"><input type="checkbox" name="devices" value="Desktop Computer" className="h-4 w-4 rounded border-slate-300" /> Desktop Computer</label>
                  <label className="flex items-center gap-2 text-sm font-medium text-slate-700"><input type="checkbox" name="devices" value="More than one device" className="h-4 w-4 rounded border-slate-300" /> More than one device</label>
                  </div>
                </fieldset>
                <div>
                  <label className="mb-1 block text-sm font-semibold text-slate-900">Reliable internet? *</label>
                  <select required value={form.reliableInternet} onChange={(e) => setForm({ ...form, reliableInternet: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-700 focus:outline-none"><option value="">Select</option><option>Yes</option><option>Sometimes</option><option>No</option></select>
                </div>
                <div>
                  <label className="mb-1 block text-sm font-semibold text-slate-900">Referral Code (Optional)</label>
                  <input
                    value={form.referralCode}
                    onChange={(e) => setForm({ ...form, referralCode: e.target.value.toUpperCase() })}
                    placeholder="e.g. GS-AB12CD"
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 font-mono text-sm uppercase text-slate-900 focus:border-blue-700 focus:outline-none"
                  />
                </div>
              </div>
            </section>}

            {/* 5. Review & submit */}
            {step === 5 && <section>
              <h2 className="mb-4 text-lg font-extrabold text-slate-900">Review &amp; submit</h2>
              <div className="mb-4 rounded-xl border border-slate-200 bg-white p-4 text-xs text-slate-700 space-y-1">
                <div><strong>Student:</strong> {form.fullName} ({form.email})</div>
                <div><strong>Guardian:</strong> {form.parentName} ({form.parentPhone})</div>
                <div><strong>Course &amp; Target:</strong> {form.intendedCourse} • Target {form.targetScore || '—'}/400</div>
                <div><strong>UTME Subjects:</strong> {form.preferredSubjects.join(', ') || 'None selected'}</div>
              </div>
              <div className="grid gap-2.5 rounded-xl bg-slate-50 p-4">
                <label className="flex items-start gap-2.5 text-sm font-medium text-slate-700"><input type="checkbox" required checked={form.consentProgramme} onChange={(e) => setForm({ ...form, consentProgramme: e.target.checked })} className="mt-0.5 h-4 w-4 rounded border-slate-300" /> I understand that this is a three-month UTME preparation programme.</label>
                <label className="flex items-start gap-2.5 text-sm font-medium text-slate-700"><input type="checkbox" required checked={form.consentNoAuto} onChange={(e) => setForm({ ...form, consentNoAuto: e.target.checked })} className="mt-0.5 h-4 w-4 rounded border-slate-300" /> I understand that completing this form does not automatically confirm my enrolment.</label>
                <label className="flex items-start gap-2.5 text-sm font-medium text-slate-700">
                  <input type="checkbox" checked={form.parentalConsent} onChange={(e) => setForm({ ...form, parentalConsent: e.target.checked })} className="mt-0.5 h-4 w-4 rounded border-slate-300" />
                  <span>I agree to receive programme updates and registration information through WhatsApp or email, and my parent/guardian consents to my registration.</span>
                </label>
                <label className="flex items-start gap-2.5 text-sm font-medium text-slate-700"><input type="checkbox" checked={form.consentMinor} onChange={(e) => setForm({ ...form, consentMinor: e.target.checked })} className="mt-0.5 h-4 w-4 rounded border-slate-300" /> If I am registering a minor, I confirm that I am the parent or authorised guardian.</label>
              </div>
            </section>}

            <div className="flex items-center gap-3 pt-2">
              {step > 1 && (
                <button
                  type="button"
                  onClick={() => {
                    setError(null);
                    setStep((s) => s - 1);
                  }}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-5 py-3.5 text-sm font-bold text-slate-700 hover:bg-slate-50"
                >
                  <ArrowLeft className="h-4 w-4" /> Back
                </button>
              )}

              {step < 5 ? (
                <button
                  type="button"
                  onClick={() => {
                    setError(null);
                    if (formRef.current && !formRef.current.reportValidity()) return;
                    if (step === 3 && form.preferredSubjects.length === 0) {
                      setError('Please select at least one UTME subject.');
                      return;
                    }
                    setStep((s) => s + 1);
                  }}
                  className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#002CFF] py-3.5 text-sm font-bold text-white shadow-sm transition hover:bg-[#0033E0]"
                >
                  Continue to Step {step + 1}
                  <ArrowRight className="h-4 w-4" />
                </button>
              ) : (
                <button
                  type="submit"
                  disabled={loading}
                  className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#002CFF] py-3.5 text-sm font-bold text-white shadow-sm transition hover:bg-[#0033E0] disabled:opacity-60"
                >
                  {loading ? 'Creating Account...' : 'Complete Student Registration'}
                  <ArrowRight className="h-4 w-4" />
                </button>
              )}
            </div>
          </form>

          <p className="mt-5 text-center text-sm text-slate-600">
            Already registered?{' '}
            <Link href="/login" className="font-bold text-blue-800 hover:underline">
              Sign in here
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
