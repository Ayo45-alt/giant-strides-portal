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
  Calendar,
  Award,
  BarChart3,
  Bell,
  ChevronRight,
} from 'lucide-react';
import { useAuth } from '@/components/AuthProvider';

export default function HomePage() {
  const { user, profile, loading, configured } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading && user && profile) {
      if (profile.role === 'super_admin') router.replace('/admin');
      else if (profile.role === 'programme_manager') router.replace('/manager');
      else if (profile.role === 'admin') router.replace('/manager/tutors');
      else if (profile.role === 'tutor') router.replace('/tutor');
      else router.replace('/dashboard');
    }
  }, [loading, user, profile, router]);

  return (
    <div className="min-h-screen bg-[#060D1F] text-slate-100 selection:bg-amber-400 selection:text-slate-950">
      {/* Subtle Ambient Radial Glow */}
      <div className="pointer-events-none fixed inset-x-0 top-0 -z-0 h-[560px] bg-[radial-gradient(ellipse_at_top,_rgba(37,99,235,0.22),_transparent_65%)]" />

      {/* Top Navigation */}
      <header className="sticky top-0 z-40 border-b border-white/10 bg-[#060D1F]/80 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-4 sm:px-8">
          <Link href="/" className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-amber-300 to-amber-500 text-slate-950 shadow-lg shadow-amber-500/20">
              <GraduationCap className="h-5 w-5 stroke-[2.2]" />
            </div>
            <div className="leading-tight">
              <div className="text-sm font-bold tracking-[0.14em] text-white">
                GIANT STRIDES
              </div>
              <div className="text-[11px] font-medium text-slate-400">
                Online School
              </div>
            </div>
          </Link>

          <nav className="hidden items-center gap-8 text-sm font-medium text-slate-300 md:flex">
            <a href="#system" className="transition hover:text-white">
              The System
            </a>
            <a href="#accountability" className="transition hover:text-white">
              Accountability
            </a>
            <a href="#roles" className="transition hover:text-white">
              For Schools &amp; Parents
            </a>
          </nav>

          <div className="flex items-center gap-3">
            <Link
              href="/login"
              className="rounded-xl px-4 py-2 text-sm font-medium text-slate-200 transition hover:bg-white/5 hover:text-white"
            >
              Sign In
            </Link>
            <Link
              href="/register"
              className="inline-flex items-center gap-1.5 rounded-xl bg-white px-4 py-2 text-sm font-semibold text-slate-950 shadow-sm transition hover:bg-amber-300"
            >
              Enroll
              <ChevronRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative z-10 mx-auto max-w-7xl px-5 pb-20 pt-14 sm:px-8 lg:pb-28 lg:pt-20">
        {!configured && (
          <div className="mb-8 rounded-2xl border border-amber-400/30 bg-amber-400/10 px-4 py-3 text-xs text-amber-200">
            <strong>Environment Setup:</strong> Add your Supabase keys in{' '}
            <code className="rounded bg-white/10 px-1.5 py-0.5">.env.local</code> to enable live
            authentication.
          </div>
        )}

        <div className="grid items-center gap-14 lg:grid-cols-12">
          {/* Left Editorial Copy */}
          <div className="lg:col-span-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3.5 py-1.5 text-xs font-medium tracking-wide text-amber-300">
              <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />
              Structured Academic Accountability
            </div>

            <h1 className="mt-6 text-4xl font-semibold leading-[1.1] tracking-tight text-white sm:text-5xl lg:text-[3.4rem]">
              Precision tracking for{' '}
              <span className="bg-gradient-to-r from-amber-200 via-amber-400 to-yellow-200 bg-clip-text text-transparent">
                serious scholars.
              </span>
            </h1>

            <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-300 sm:text-lg">
              The Giant Strides Student Accountability &amp; Programme Portal unifies 60-second
              daily practice check-ins, live class attendance, weekly mock analytics, and
              automated parent reporting in one disciplined workspace.
            </p>

            <div className="mt-9 flex flex-col gap-3.5 sm:flex-row">
              <Link
                href="/register"
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-300 to-amber-400 px-6 py-3.5 text-sm font-semibold text-slate-950 shadow-lg shadow-amber-500/15 transition hover:brightness-105"
              >
                Create Student Account
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/login"
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 px-6 py-3.5 text-sm font-semibold text-white backdrop-blur transition hover:bg-white/10"
              >
                Sign In to Portal
              </Link>
            </div>

            {/* Subtle Metrics Strip */}
            <div className="mt-12 grid grid-cols-3 gap-6 border-t border-white/10 pt-8">
              <div>
                <div className="text-2xl font-semibold text-white">&lt; 60s</div>
                <div className="mt-1 text-xs text-slate-400">Daily check-in flow</div>
              </div>
              <div>
                <div className="text-2xl font-semibold text-white">100%</div>
                <div className="mt-1 text-xs text-slate-400">Weighted accountability</div>
              </div>
              <div>
                <div className="text-2xl font-semibold text-white">Real-Time</div>
                <div className="mt-1 text-xs text-slate-400">Manager &amp; parent visibility</div>
              </div>
            </div>
          </div>

          {/* Right Executive UI Preview Card */}
          <div className="lg:col-span-6">
            <div className="relative rounded-3xl border border-white/10 bg-gradient-to-b from-white/[0.08] to-white/[0.02] p-6 shadow-2xl backdrop-blur-xl sm:p-8">
              <div className="flex items-center justify-between border-b border-white/10 pb-5">
                <div>
                  <div className="text-xs font-medium uppercase tracking-widest text-slate-400">
                    Scholar Overview
                  </div>
                  <div className="mt-1 text-lg font-semibold text-white">
                    Accountability Index
                  </div>
                </div>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/30 bg-emerald-400/10 px-3 py-1 text-xs font-medium text-emerald-300">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                  On Track
                </span>
              </div>

              <div className="mt-6 flex items-end justify-between">
                <div>
                  <div className="text-5xl font-semibold tracking-tight text-white">
                    92.4<span className="text-xl font-normal text-slate-400">%</span>
                  </div>
                  <div className="mt-1 text-xs text-slate-400">
                    14-day practice streak • Cohort Rank #3
                  </div>
                </div>
                <div className="rounded-xl border border-amber-400/20 bg-amber-400/10 px-3.5 py-2 text-right">
                  <div className="text-[11px] font-medium text-amber-200">Latest Mock</div>
                  <div className="text-base font-semibold text-amber-300">318 / 400</div>
                </div>
              </div>

              {/* 4 Accountability Pillars */}
              <div className="mt-7 space-y-3.5">
                {[
                  { label: 'Daily Practice Consistency', weight: '30%', pct: 94 },
                  { label: 'Weekly Mock Participation', weight: '30%', pct: 100 },
                  { label: 'Academic Growth Trajectory', weight: '25%', pct: 86 },
                  { label: 'Live Class Attendance', weight: '15%', pct: 90 },
                ].map((bar) => (
                  <div key={bar.label}>
                    <div className="mb-1.5 flex items-center justify-between text-xs">
                      <span className="text-slate-300">{bar.label}</span>
                      <span className="font-mono text-slate-400">{bar.weight}</span>
                    </div>
                    <div className="h-1.5 overflow-hidden rounded-full bg-white/10">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-amber-300 to-amber-500"
                        style={{ width: `${bar.pct}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>

              <div className="mt-7 flex items-center justify-between rounded-2xl border border-white/10 bg-[#060D1F]/70 px-4 py-3 text-xs text-slate-300">
                <span className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                  Today&apos;s Mathematics &amp; Physics scores logged
                </span>
                <span className="font-mono text-slate-400">18:42</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Architectural Light Section: Bento Feature Grid */}
      <section id="system" className="bg-slate-50 py-20 text-slate-900 sm:py-24">
        <div className="mx-auto max-w-7xl px-5 sm:px-8">
          <div className="max-w-2xl">
            <div className="text-xs font-bold uppercase tracking-[0.16em] text-slate-500">
              Built for Discipline &amp; Clarity
            </div>
            <h2 className="mt-2 text-3xl font-semibold tracking-tight text-slate-950 sm:text-4xl">
              Every detail engineered to eliminate manual chasing.
            </h2>
            <p className="mt-3 text-base text-slate-600">
              Designed mobile-first so secondary school scholars check in effortlessly, while
              programme managers and parents see real progress without spreadsheets.
            </p>
          </div>

          <div className="mt-12 grid gap-5 md:grid-cols-3">
            <div className="rounded-2xl border border-slate-200/80 bg-white p-7 shadow-xs transition hover:border-slate-300">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-950 text-amber-400">
                <Clock className="h-5 w-5" />
              </div>
              <h3 className="mt-5 text-lg font-semibold text-slate-950">
                60-Second Daily Check-In
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                Select subject, enter score and total questions, and let the portal auto-calculate
                percentages, detect duplicates, and lock immutable history.
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200/80 bg-white p-7 shadow-xs transition hover:border-slate-300">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-950 text-amber-400">
                <Bell className="h-5 w-5" />
              </div>
              <h3 className="mt-5 text-lg font-semibold text-slate-950">
                Automated Escalation Engine
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                Scheduled daily nudges, class reminders, and automatic manager alerts when a
                student misses two consecutive practice days.
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200/80 bg-white p-7 shadow-xs transition hover:border-slate-300">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-950 text-amber-400">
                <BarChart3 className="h-5 w-5" />
              </div>
              <h3 className="mt-5 text-lg font-semibold text-slate-950">
                PDF &amp; Excel Reporting
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                Export weekly and monthly performance reports, mock rankings, and attendance logs
                for parents and school leadership in one click.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Accountability & Role Section */}
      <section id="accountability" className="border-t border-slate-200 bg-white py-20 text-slate-900">
        <div id="roles" className="mx-auto max-w-7xl px-5 sm:px-8">
          <div className="grid gap-12 lg:grid-cols-12 lg:items-center">
            <div className="lg:col-span-5">
              <div className="text-xs font-bold uppercase tracking-[0.16em] text-slate-500">
                Four Role-Based Workspaces
              </div>
              <h2 className="mt-2 text-3xl font-semibold tracking-tight text-slate-950">
                Strict privacy. Effortless oversight.
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-slate-600">
                Enforced at the database level with PostgreSQL Row Level Security—students only
                see their own academic records, tutors see assigned cohorts, and leadership retains
                complete visibility.
              </p>
              <Link
                href="/register"
                className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-slate-950 underline decoration-amber-400 decoration-2 underline-offset-4 hover:text-blue-900"
              >
                Register a student now <ArrowRight className="h-4 w-4" />
              </Link>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:col-span-7">
              {[
                {
                  icon: <TrendingUp className="h-5 w-5 text-slate-950" />,
                  title: 'Students',
                  desc: 'Submit daily scores, track streaks, join live classes, and view mock rankings.',
                },
                {
                  icon: <Calendar className="h-5 w-5 text-slate-950" />,
                  title: 'Programme Managers',
                  desc: 'Monitor daily submissions, approve enrollments, schedule mocks, and spot Red/Amber flags.',
                },
                {
                  icon: <Award className="h-5 w-5 text-slate-950" />,
                  title: 'Tutors',
                  desc: 'Record live attendance, share lesson resources, and support struggling learners.',
                },
                {
                  icon: <ShieldCheck className="h-5 w-5 text-slate-950" />,
                  title: 'Founder / Admin',
                  desc: 'Full control over cohorts, deadlines, staff permissions, revenue, and audit logs.',
                },
              ].map((role) => (
                <div
                  key={role.title}
                  className="rounded-2xl border border-slate-200 bg-slate-50/70 p-5"
                >
                  <div className="mb-3 flex h-9 w-9 items-center justify-center rounded-lg bg-amber-300/80">
                    {role.icon}
                  </div>
                  <div className="font-semibold text-slate-950">{role.title}</div>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600">{role.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-white/10 bg-[#060D1F] py-10 text-slate-400">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-5 text-xs sm:flex-row sm:px-8">
          <div className="font-medium text-slate-300">
            © 2026 Giant Strides Online School. All rights reserved.
          </div>
          <div className="flex items-center gap-6">
            <Link href="/login" className="hover:text-white">
              Portal Login
            </Link>
            <Link href="/register" className="hover:text-white">
              Student Registration
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
