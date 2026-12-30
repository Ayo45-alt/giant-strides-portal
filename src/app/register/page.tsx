'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { CheckCircle2, AlertCircle, ArrowRight } from 'lucide-react';
import { createClient, isSupabaseConfigured } from '@/lib/supabase/client';
import { triggerNotificationWebhook } from '@/lib/integrations';
import type { Cohort, Subject } from '@/types/database';

export default function RegisterPage() {
  const router = useRouter();
  const [cohorts, setCohorts] = useState<Cohort[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [loading, setLoading] = useState(false);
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
    parentalConsent: false,
  });

  useEffect(() => {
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
          <div className="my-4 rounded-2xl bg-blue-950 py-3 text-xl font-extrabold tracking-wider text-yellow-400">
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
            Fill in your details below. A unique Student ID will be generated automatically.
          </p>

          {error && (
            <div className="mt-4 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-6">
            {/* Student Details */}
            <div>
              <h2 className="mb-3 text-xs font-bold uppercase tracking-wider text-blue-800">
                1. Student Information
              </h2>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-sm font-semibold text-slate-700">
                    Student Full Name *
                  </label>
                  <input
                    required
                    value={form.fullName}
                    onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                    placeholder="e.g. Chinedu Okafor"
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-blue-700 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-sm font-semibold text-slate-700">
                    Email Address *
                  </label>
                  <input
                    type="email"
                    required
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    placeholder="student@email.com"
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-blue-700 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-sm font-semibold text-slate-700">
                    WhatsApp / Phone Number *
                  </label>
                  <input
                    type="tel"
                    required
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    placeholder="08012345678"
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-blue-700 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-sm font-semibold text-slate-700">
                    Create Password *
                  </label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={form.password}
                    onChange={(e) => setForm({ ...form, password: e.target.value })}
                    placeholder="Min. 6 characters"
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-blue-700 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-sm font-semibold text-slate-700">
                    Intended Course of Study *
                  </label>
                  <input
                    required
                    value={form.intendedCourse}
                    onChange={(e) => setForm({ ...form, intendedCourse: e.target.value })}
                    placeholder="e.g. Medicine, Engineering, Law"
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-blue-700 focus:outline-none"
                  />
                </div>
                {cohorts.length > 0 && (
                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-sm font-semibold text-slate-700">
                      Programme Cohort
                    </label>
                    <select
                      value={form.cohortId}
                      onChange={(e) => setForm({ ...form, cohortId: e.target.value })}
                      className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-blue-700 focus:outline-none"
                    >
                      {cohorts.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name} ({c.programme_type})
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>
            </div>

            {/* Preferred Subjects */}
            <div>
              <h2 className="mb-2 text-xs font-bold uppercase tracking-wider text-blue-800">
                2. Preferred Examination Subjects *
              </h2>
              <div className="flex flex-wrap gap-2">
                {defaultSubjectChoices.map((subj) => {
                  const selected = form.preferredSubjects.includes(subj);
                  return (
                    <button
                      type="button"
                      key={subj}
                      onClick={() => toggleSubject(subj)}
                      className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
                        selected
                          ? 'border-blue-800 bg-blue-900 text-yellow-300'
                          : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      {subj}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Parent / Guardian Details */}
            <div>
              <h2 className="mb-3 text-xs font-bold uppercase tracking-wider text-blue-800">
                3. Parent / Guardian Contact
              </h2>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-sm font-semibold text-slate-700">
                    Parent / Guardian Full Name *
                  </label>
                  <input
                    required
                    value={form.parentName}
                    onChange={(e) => setForm({ ...form, parentName: e.target.value })}
                    placeholder="e.g. Mrs. Ngozi Okafor"
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-blue-700 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-sm font-semibold text-slate-700">
                    Parent Phone (WhatsApp) *
                  </label>
                  <input
                    type="tel"
                    required
                    value={form.parentPhone}
                    onChange={(e) => setForm({ ...form, parentPhone: e.target.value })}
                    placeholder="08098765432"
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-blue-700 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-sm font-semibold text-slate-700">
                    Parent Email Address *
                  </label>
                  <input
                    type="email"
                    required
                    value={form.parentEmail}
                    onChange={(e) => setForm({ ...form, parentEmail: e.target.value })}
                    placeholder="parent@email.com"
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-blue-700 focus:outline-none"
                  />
                </div>
              </div>
            </div>

            <label className="flex items-start gap-2.5 rounded-xl bg-blue-50 p-3.5 text-xs text-slate-700">
              <input
                type="checkbox"
                checked={form.parentalConsent}
                onChange={(e) => setForm({ ...form, parentalConsent: e.target.checked })}
                className="mt-0.5 h-4 w-4 rounded border-slate-300 text-blue-900"
              />
              <span>
                I confirm that my parent/guardian has consented to my registration on Giant
                Strides Online School and to receiving weekly progress and attendance updates.
              </span>
            </label>

            <button
              type="submit"
              disabled={loading}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-yellow-400 py-3.5 text-sm font-extrabold text-blue-950 shadow-sm transition hover:bg-yellow-300 disabled:opacity-60"
            >
              {loading ? 'Creating Account...' : 'Complete Student Registration'}
              <ArrowRight className="h-4 w-4" />
            </button>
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
