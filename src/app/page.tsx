'use client';

import React, { useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight, ChevronRight } from 'lucide-react';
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
            <a href="https://www.gsutmebootcamp.com/register" className="transition hover:text-white">
              Programme details
            </a>
            <Link href="/login" className="transition hover:text-white">
              Staff portal
            </Link>
          </nav>

          <div className="flex items-center gap-3">
            <Link
              href="/login"
              className="inline-flex items-center gap-1.5 rounded-xl bg-yellow-400 px-4 py-2 text-sm font-semibold text-slate-950 shadow-sm transition hover:bg-yellow-300"
            >
              Log in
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

      {/* Progress preview (Variant C card) */}
      <section className="bg-[#EEF3FF] py-20 text-slate-900 sm:py-24">
        <div className="mx-auto grid max-w-7xl items-center gap-12 px-5 sm:px-8 lg:grid-cols-2">
          <div>
            <div className="text-xs font-bold uppercase tracking-[0.16em] text-slate-500">Your Progress</div>
            <h2 className="mt-2 text-3xl font-extrabold tracking-tight text-slate-950 sm:text-4xl">
              Accountability you can see.
            </h2>
            <ul className="mt-6 space-y-3 text-[15px] text-slate-700">
              <li><span className="mr-2 font-extrabold text-[#002CFF]">✓</span>Daily score submission and streaks</li>
              <li><span className="mr-2 font-extrabold text-[#002CFF]">✓</span>Weekly mock examinations</li>
              <li><span className="mr-2 font-extrabold text-[#002CFF]">✓</span>Performance tracking by subject</li>
              <li><span className="mr-2 font-extrabold text-[#002CFF]">✓</span>Weak-topic feedback from your results</li>
              <li><span className="mr-2 font-extrabold text-[#002CFF]">✓</span>Weekly progress updates for parents</li>
              <li><span className="mr-2 font-extrabold text-[#002CFF]">✓</span>Automatic reminders when a day is missed</li>
            </ul>
          </div>
          <div className="relative rounded-3xl bg-gradient-to-br from-blue-100/70 to-yellow-100/50 p-5 sm:p-7" aria-hidden="true">
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#002CFF] text-sm font-extrabold text-white">AO</span>
                  <span>
                    <span className="block font-bold text-slate-900">Today&apos;s practice</span>
                    <span className="block text-xs font-semibold text-slate-500">Test Student</span>
                  </span>
                </div>
                <span className="rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700">Submitted</span>
              </div>
              <div className="mt-6 space-y-4">
                <div><div className="mb-1.5 text-sm font-bold text-slate-800">Biology — 81%</div><div className="h-2 rounded-full bg-slate-200"><div className="h-full rounded-full bg-[#002CFF]" style={{ width: '81%' }} /></div></div>
                <div><div className="mb-1.5 text-sm font-bold text-slate-800">Use of English — 74%</div><div className="h-2 rounded-full bg-slate-200"><div className="h-full rounded-full bg-[#002CFF]" style={{ width: '74%' }} /></div></div>
                <div><div className="mb-1.5 text-sm font-bold text-slate-800">Mathematics — 66%</div><div className="h-2 rounded-full bg-slate-200"><div className="h-full rounded-full bg-[#002CFF]" style={{ width: '66%' }} /></div></div>
                <div><div className="mb-1.5 text-sm font-bold text-slate-800">Physics — 49% · needs practice</div><div className="h-2 rounded-full bg-slate-200"><div className="h-full rounded-full bg-yellow-500" style={{ width: '49%' }} /></div></div>
              </div>
              <div className="mt-5 flex items-center justify-between rounded-xl bg-blue-50 px-4 py-3">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Accountability Index</span>
                <span className="text-base font-extrabold text-[#002CFF]">92.4%</span>
              </div>
              <div className="mt-4 flex items-end justify-between border-t border-slate-100 pt-4">
                <span className="text-sm font-semibold text-slate-600">🔥 6-day streak</span>
                <span className="text-right"><span className="block text-[11px] font-bold uppercase tracking-wider text-slate-400">Weekly mock</span><span className="text-xl font-extrabold text-[#002CFF]">251 / 400</span></span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* How the portal works */}
      <section className="bg-white py-20 text-slate-900 sm:py-24">
        <div className="mx-auto max-w-7xl px-5 sm:px-8">
          <div className="text-xs font-bold uppercase tracking-[0.16em] text-slate-500">How It Works</div>
          <h2 className="mt-2 max-w-2xl text-3xl font-extrabold tracking-tight text-slate-950 sm:text-4xl">
            Simple steps, every day.
          </h2>
          <div className="mt-12 grid gap-10 md:grid-cols-3">
            <div className="border-t-2 border-slate-200 pt-6">
              <div className="text-4xl font-extrabold text-[#002CFF]/20">01</div>
              <h3 className="mt-4 text-lg font-bold text-slate-950">Register your interest</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">Complete the short form and our team will contact you with next steps.</p>
            </div>
            <div className="border-t-2 border-slate-200 pt-6">
              <div className="text-4xl font-extrabold text-[#002CFF]/20">02</div>
              <h3 className="mt-4 text-lg font-bold text-slate-950">Practise in ExamGuide</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">Daily CBT practice in the ExamGuide app, our partner for UTME preparation.</p>
            </div>
            <div className="border-t-2 border-slate-200 pt-6">
              <div className="text-4xl font-extrabold text-[#002CFF]/20">03</div>
              <h3 className="mt-4 text-lg font-bold text-slate-950">Submit here daily</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">Send your score with a screenshot or result link. It takes under a minute — and staff are alerted automatically if two days are missed.</p>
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
