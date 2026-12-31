'use client';

import React, { useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight } from 'lucide-react';
import { useAuth } from '@/components/AuthProvider';

export default function HomePage() {
  const { user, profile, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading && user && profile) {
      if (profile.role === 'super_admin') router.replace('/admin');
      else if (profile.role === 'programme_manager') router.replace('/manager');
      else if (profile.role === 'admin') router.replace('/manager/tutors');
      else if (profile.role === 'referral_partner') router.replace('/referrals');
      else if (profile.role === 'tutor') router.replace('/tutor');
      else router.replace('/dashboard');
    }
  }, [loading, user, profile, router]);

  return (
    <div className="min-h-screen bg-gradient-to-b from-[#0033E0] via-[#002CFF] to-[#001BB4] text-slate-100 selection:bg-yellow-400 selection:text-slate-950">
      {/* Subtle Ambient Radial Glow */}
      <div className="pointer-events-none fixed inset-x-0 top-0 -z-0 h-[560px] bg-[radial-gradient(ellipse_at_top,_rgba(37,99,235,0.22),_transparent_65%)]" />

      {/* Hero — Variant A exact copy: nav inside hero, compact height, waves */}
      <section className="relative z-10 overflow-hidden px-5 pb-20 pt-6 text-center sm:px-8 lg:pb-24">
        <div className="hero-waves-layer" aria-hidden="true" />
        <div className="hero-scrim" aria-hidden="true" />
        <div className="relative mx-auto flex max-w-[1040px] flex-wrap items-center justify-between gap-4">
          <span className="inline-flex items-center rounded-xl bg-white p-1.5 shadow-sm">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/logo.png" alt="Giant Strides Online School" className="h-9 w-auto" />
          </span>
          <nav className="hidden items-center gap-6 text-sm font-semibold text-white/80 md:flex" aria-label="Portal">
            <a href="https://www.gsutmebootcamp.com/register" className="transition hover:text-white">
              Programme details
            </a>
            <a href="#how-it-works" className="transition hover:text-white">
              How it works
            </a>
            <Link href="/login" className="transition hover:text-white">
              Staff portal
            </Link>
            <Link
              href="/login"
              className="inline-flex items-center gap-1.5 rounded-xl bg-yellow-400 px-4 py-2 text-sm font-semibold text-slate-950 shadow-sm transition hover:bg-yellow-300"
            >
              Log in
            </Link>
          </nav>
        </div>
        <div className="relative mx-auto mt-14 max-w-3xl lg:mt-16">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-yellow-300">
            Giant Strides Online School
          </p>
          <h1 className="mt-4 text-4xl font-extrabold leading-[1.05] tracking-tight text-white sm:text-5xl lg:text-[3.4rem]">
            Know your UTME{' '}
            <span className="underline decoration-yellow-400 decoration-[6px] underline-offset-8">score</span>
            <br />
            before exam day.
          </h1>
          <p className="mx-auto mt-5 max-w-xl text-base leading-relaxed text-slate-200">
            Practise in ExamGuide every day, submit your score here, and watch your
            progress by subject.
          </p>
          <div className="mt-7 flex flex-col justify-center gap-3.5 sm:flex-row">
            <Link
              href="/login"
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-yellow-300 to-yellow-400 px-6 py-[13px] text-sm font-semibold text-slate-950 shadow-lg shadow-yellow-500/20 transition hover:brightness-105"
            >
              Log in as a student
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/register"
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/25 bg-white/5 px-6 py-[13px] text-sm font-semibold text-white backdrop-blur transition hover:bg-white/10"
            >
              Create student account
            </Link>
          </div>
        </div>
      </section>

      {/* Progress preview (Variant C card) */}
      <section className="border-t border-slate-200 bg-white py-20 text-slate-900 sm:py-24">
        <div className="mx-auto max-w-6xl px-5 sm:px-8">
          <div className="max-w-2xl">
            <div className="text-xs font-bold uppercase tracking-[0.16em] text-slate-500">Your Progress</div>
            <h2 className="mt-2 text-3xl font-extrabold tracking-tight text-slate-950 sm:text-4xl">
              Accountability you can see.
            </h2>
            <p className="mt-3 text-[15px] leading-relaxed text-slate-600">
              One daily check-in feeds your streak, subject progress, and weekly mock trend — visible to you, our team, and your parents.
            </p>
          </div>

          <div className="mt-10 grid gap-px overflow-hidden rounded-2xl border border-slate-200 bg-slate-200 shadow-[0_18px_40px_rgba(23,59,114,0.08)] md:grid-cols-3" aria-hidden="true">
            <div className="bg-white p-6">
              <div className="flex items-center justify-between gap-3">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Today&apos;s check-in</span>
                <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700">Submitted</span>
              </div>
              <div className="mt-4 flex h-10 w-10 items-center justify-center rounded-full bg-[#002CFF] text-sm font-extrabold text-white">AO</div>
              <div className="mt-3 font-bold text-slate-900">Adaeze · Test Student</div>
              <div className="mt-1 text-sm text-slate-500">Physics · 42/60 questions</div>
              <div className="mt-3 inline-flex rounded-full bg-blue-50 px-3 py-1 text-xs font-bold text-[#002CFF]">Screenshot received ✓</div>
            </div>
            <div className="bg-white p-6">
              <div className="text-xs font-bold uppercase tracking-wider text-slate-500">Streak &amp; Consistency</div>
              <div className="mt-4 flex items-center gap-2">
                <span className="text-3xl font-extrabold text-slate-900">6 days</span>
                <span className="text-sm font-semibold text-slate-500">in a row</span>
              </div>
              <div className="mt-4 h-2 overflow-hidden rounded-full bg-slate-200"><div className="h-full w-[86%] rounded-full bg-[#002CFF]" /></div>
              <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Accountability Index</span>
                <span className="font-extrabold text-[#002CFF]">92.4%</span>
              </div>
            </div>
            <div className="bg-white p-6">
              <div className="text-xs font-bold uppercase tracking-wider text-slate-500">Weekly Mock Trend</div>
              <div className="mt-4 flex h-16 items-end gap-2">
                <span className="w-8 rounded-t-md bg-slate-300" style={{ height: '52%' }} />
                <span className="w-8 rounded-t-md bg-slate-400" style={{ height: '68%' }} />
                <span className="w-8 rounded-t-md bg-[#002CFF]" style={{ height: '84%' }} />
                <span className="ml-2 text-sm font-semibold text-slate-500">210 → 232 → <span className="font-extrabold text-[#002CFF]">251</span></span>
              </div>
              <div className="mt-2 text-sm text-slate-500">Latest mock <span className="font-bold text-slate-900">251 / 400</span> · up 14 points</div>
            </div>
          </div>
        </div>
      </section>

      {/* How the portal works */}
      <section id="how-it-works" className="bg-white py-20 text-slate-900 sm:py-24">
        <div className="mx-auto max-w-7xl px-5 sm:px-8">
          <div className="text-xs font-bold uppercase tracking-[0.16em] text-slate-500">How It Works</div>
          <h2 className="mt-2 max-w-2xl text-3xl font-extrabold tracking-tight text-slate-950 sm:text-4xl">
            Simple steps, every day.
          </h2>
          <div className="mt-12 grid gap-10 md:grid-cols-3">
            <div className="border-t-2 border-slate-200 pt-6">
              <div className="text-4xl font-extrabold text-[#002CFF]/20">01</div>
              <h3 className="mt-4 text-lg font-bold text-slate-950">Log in to your portal</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">Sign in with your student account — your dashboard, streak, and subjects are waiting.</p>
            </div>
            <div className="border-t-2 border-slate-200 pt-6">
              <div className="text-4xl font-extrabold text-[#002CFF]/20">02</div>
              <h3 className="mt-4 text-lg font-bold text-slate-950">Practise, then submit your score</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">Do your daily ExamGuide session, then log the score here with a screenshot or result link — under a minute.</p>
            </div>
            <div className="border-t-2 border-slate-200 pt-6">
              <div className="text-4xl font-extrabold text-[#002CFF]/20">03</div>
              <h3 className="mt-4 text-lg font-bold text-slate-950">Watch your progress grow</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">Streaks, subject averages, weekly mock results, and weak topics flagged for extra practice — with a weekly update for parents.</p>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-white/10 bg-[#001BB4] py-10 text-slate-400">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-5 text-xs sm:flex-row sm:px-8">
          <div className="font-medium text-slate-300">
            © 2027 Giant Strides Online School · In partnership with Exam Guide
          </div>
          <div className="flex items-center gap-6">
            <a href="https://www.gsutmebootcamp.com/register" className="hover:text-white">
              Programme details
            </a>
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
