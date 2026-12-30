'use client';

import React, { useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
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
  const { user, profile, loading } = useAuth();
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
    <div className="min-h-screen bg-gradient-to-b from-[#0033E0] via-[#002CFF] to-[#001BB4] text-slate-100 selection:bg-yellow-400 selection:text-slate-950">
      {/* Subtle Ambient Radial Glow */}
      <div className="pointer-events-none fixed inset-x-0 top-0 -z-0 h-[560px] bg-[radial-gradient(ellipse_at_top,_rgba(37,99,235,0.22),_transparent_65%)]" />

      {/* Top Navigation */}
      <header className="sticky top-0 z-40 border-b border-white/10 bg-[#002CFF]/85 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-4 sm:px-8">
          <Link href="/" className="flex items-center gap-3">
            <span className="inline-flex items-center rounded-lg bg-white p-1.5 shadow-sm">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/logo.png" alt="Giant Strides Online School" className="h-9 w-auto" />
            </span>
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
              className="inline-flex items-center gap-1.5 rounded-xl bg-white px-4 py-2 text-sm font-semibold text-slate-950 shadow-sm transition hover:bg-yellow-300"
            >
              Enroll
              <ChevronRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative z-10 overflow-hidden px-5 pb-40 pt-16 text-center sm:px-8 lg:pb-44 lg:pt-24">
        <div className="hero-waves-layer" aria-hidden="true" />
        <div className="relative mx-auto max-w-3xl">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-yellow-300">
            Giant Strides Online School
          </p>
          <h1 className="mt-5 text-4xl font-extrabold leading-[1.05] tracking-tight text-white sm:text-5xl lg:text-6xl">
            Know your UTME{' '}
            <span className="underline decoration-yellow-400 decoration-[6px] underline-offset-8">score</span>
            <br />
            before exam day.
          </h1>
          <p className="mx-auto mt-6 max-w-xl text-base leading-relaxed text-slate-200 sm:text-lg">
            Practise in ExamGuide every day, submit your score here, and watch your
            progress by subject.
          </p>
          <div className="mt-9 flex flex-col justify-center gap-3.5 sm:flex-row">
            <Link
              href="/login"
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-yellow-300 to-yellow-400 px-6 py-3.5 text-sm font-semibold text-slate-950 shadow-lg shadow-yellow-500/20 transition hover:brightness-105"
            >
              Log in as a student
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/register"
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/25 bg-white/5 px-6 py-3.5 text-sm font-semibold text-white backdrop-blur transition hover:bg-white/10"
            >
              Create student account
            </Link>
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
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-950 text-yellow-400">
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
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-950 text-yellow-400">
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
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-950 text-yellow-400">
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
                className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-slate-950 underline decoration-yellow-400 decoration-2 underline-offset-4 hover:text-blue-900"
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
                  <div className="mb-3 flex h-9 w-9 items-center justify-center rounded-lg bg-yellow-300/80">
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
      <footer className="border-t border-white/10 bg-[#001BB4] py-10 text-slate-400">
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
