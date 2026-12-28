'use client';

import React, { useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  GraduationCap,
  CheckCircle2,
  Clock,
  TrendingUp,
  ShieldCheck,
  ArrowRight,
  Sparkles,
} from 'lucide-react';
import { useAuth } from '@/components/AuthProvider';

export default function HomePage() {
  const { user, profile, loading, configured } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading && user && profile) {
      if (profile.role === 'super_admin') router.replace('/admin');
      else if (profile.role === 'programme_manager') router.replace('/manager');
      else if (profile.role === 'tutor') router.replace('/tutor');
      else router.replace('/dashboard');
    }
  }, [loading, user, profile, router]);

  return (
    <div className="min-h-screen bg-gradient-to-b from-blue-950 via-blue-900 to-blue-800 text-white">
      {/* Top Bar */}
      <header className="mx-auto flex max-w-6xl items-center justify-between px-4 py-5 sm:px-6">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-yellow-400 text-blue-950 shadow-md">
            <GraduationCap className="h-6 w-6 stroke-[2.3]" />
          </div>
          <div>
            <div className="text-base font-extrabold tracking-tight">GIANT STRIDES</div>
            <div className="text-xs text-blue-200">Online School Portal</div>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <Link
            href="/login"
            className="rounded-xl px-4 py-2 text-sm font-semibold text-white hover:bg-white/10"
          >
            Sign In
          </Link>
          <Link
            href="/register"
            className="rounded-xl bg-yellow-400 px-4 py-2 text-sm font-bold text-blue-950 shadow-sm hover:bg-yellow-300"
          >
            Register
          </Link>
        </div>
      </header>

      {/* Hero Section */}
      <main className="mx-auto max-w-6xl px-4 pb-20 pt-10 sm:px-6 lg:pt-16">
        {!configured && (
          <div className="mb-8 rounded-2xl border border-yellow-400/40 bg-yellow-400/15 p-4 text-sm text-yellow-100">
            <strong>Setup Notice:</strong> Add your Supabase URL and Anon Key to{' '}
            <code className="rounded bg-blue-950/70 px-1.5 py-0.5 text-yellow-300">.env.local</code>{' '}
            and run <code className="rounded bg-blue-950/70 px-1.5 py-0.5 text-yellow-300">supabase/migrations/001_initial_schema.sql</code>{' '}
            to activate live authentication and database storage.
          </div>
        )}

        <div className="grid items-center gap-10 lg:grid-cols-2">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full bg-blue-800/80 px-3.5 py-1.5 text-xs font-semibold text-yellow-300 ring-1 ring-yellow-400/30">
              <Sparkles className="h-3.5 w-3.5" />
              Building a Smarter, More Accountable Learning Experience
            </div>

            <h1 className="mt-5 text-3xl font-extrabold leading-tight tracking-tight sm:text-5xl">
              Daily Practice.{' '}
              <span className="text-yellow-400">Real Accountability.</span>{' '}
              Top Results.
            </h1>

            <p className="mt-4 max-w-xl text-base leading-relaxed text-blue-100 sm:text-lg">
              Welcome to the Giant Strides Online School Student Accountability &amp; Programme
              Management Portal. Complete your daily score check-in in under 60 seconds, track
              weekly mocks, join live classes, and stay on target.
            </p>

            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link
                href="/register"
                className="inline-flex items-center justify-center gap-2 rounded-2xl bg-yellow-400 px-6 py-4 text-base font-bold text-blue-950 shadow-lg transition hover:bg-yellow-300"
              >
                Register as a Student
                <ArrowRight className="h-5 w-5" />
              </Link>
              <Link
                href="/login"
                className="inline-flex items-center justify-center gap-2 rounded-2xl border border-blue-400/40 bg-white/10 px-6 py-4 text-base font-semibold text-white backdrop-blur transition hover:bg-white/20"
              >
                Student &amp; Staff Login
              </Link>
            </div>
          </div>

          {/* Highlight Cards */}
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-2xl bg-white p-6 text-slate-900 shadow-xl">
              <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-blue-100 text-blue-800">
                <Clock className="h-6 w-6" />
              </div>
              <h3 className="font-bold text-slate-900">1-Minute Daily Check-In</h3>
              <p className="mt-1.5 text-sm text-slate-600">
                Submit your practice subject, score, and total questions in seconds from any phone.
              </p>
            </div>

            <div className="rounded-2xl bg-white p-6 text-slate-900 shadow-xl">
              <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-yellow-100 text-yellow-700">
                <TrendingUp className="h-6 w-6" />
              </div>
              <h3 className="font-bold text-slate-900">Accountability Score</h3>
              <p className="mt-1.5 text-sm text-slate-600">
                Tracks daily consistency, mock participation, academic growth, and class attendance.
              </p>
            </div>

            <div className="rounded-2xl bg-white p-6 text-slate-900 shadow-xl">
              <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
                <CheckCircle2 className="h-6 w-6" />
              </div>
              <h3 className="font-bold text-slate-900">Automated Reminders</h3>
              <p className="mt-1.5 text-sm text-slate-600">
                Timely WhatsApp &amp; email nudges for daily practice, live classes, and weekly mocks.
              </p>
            </div>

            <div className="rounded-2xl bg-white p-6 text-slate-900 shadow-xl">
              <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-blue-100 text-blue-800">
                <ShieldCheck className="h-6 w-6" />
              </div>
              <h3 className="font-bold text-slate-900">Parent &amp; Manager Reports</h3>
              <p className="mt-1.5 text-sm text-slate-600">
                Real-time visibility with downloadable PDF &amp; Excel weekly/monthly reports.
              </p>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
