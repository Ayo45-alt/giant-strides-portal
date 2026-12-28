'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Users,
  CheckCircle2,
  Clock,
  AlertTriangle,
  TrendingUp,
  Calendar,
  CreditCard,
  ArrowRight,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { PerformanceBadge, SubscriptionBadge } from '@/components/BrandUI';
import type {
  ClassSession,
  DailySubmission,
  StudentRecord,
  Subscription,
} from '@/types/database';

interface StudentRow extends StudentRecord {
  latestSub?: DailySubmission;
  subRecord?: Subscription;
}

export default function ManagerDashboardPage() {
  const [students, setStudents] = useState<StudentRow[]>([]);
  const [todaySubmissions, setTodaySubmissions] = useState<DailySubmission[]>([]);
  const [upcomingClasses, setUpcomingClasses] = useState<ClassSession[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      const supabase = createClient();
      const today = new Date().toISOString().split('T')[0];

      const [studRes, subRes, subsRes, classRes] = await Promise.all([
        supabase
          .from('students')
          .select('*, profile:profiles(full_name, email, phone)')
          .order('created_at', { ascending: false }),
        supabase
          .from('daily_submissions')
          .select('*, subject:subjects(name)')
          .eq('practice_date', today),
        supabase
          .from('subscriptions')
          .select('*')
          .order('created_at', { ascending: false }),
        supabase
          .from('classes')
          .select('*, subject:subjects(name)')
          .gte('class_date', today)
          .eq('is_cancelled', false)
          .order('class_date', { ascending: true })
          .limit(4),
      ]);

      const subMap = new Map<string, Subscription>();
      (subsRes.data ?? []).forEach((s) => {
        if (!subMap.has(s.student_id)) subMap.set(s.student_id, s);
      });

      const todayMap = new Map<string, DailySubmission>();
      (subRes.data ?? []).forEach((d) => {
        if (!todayMap.has(d.student_id)) todayMap.set(d.student_id, d);
      });

      const merged: StudentRow[] = ((studRes.data as unknown as StudentRecord[]) ?? []).map(
        (st) => ({
          ...st,
          latestSub: todayMap.get(st.id),
          subRecord: subMap.get(st.id),
        })
      );

      setStudents(merged);
      setTodaySubmissions(subRes.data ?? []);
      setUpcomingClasses(classRes.data ?? []);
      setLoading(false);
    };

    load();
  }, []);

  const totalStudents = students.length;
  const activeStudents = students.filter((s) => s.approval_status === 'approved').length;
  const suspendedStudents = students.filter(
    (s) => s.subRecord?.status === 'suspended' || s.approval_status === 'suspended'
  ).length;
  const submittedStudentIds = new Set(todaySubmissions.map((s) => s.student_id));
  const pendingSubmissions = Math.max(0, activeStudents - submittedStudentIds.size);
  const participationRate =
    activeStudents > 0 ? Math.round((submittedStudentIds.size / activeStudents) * 100) : 0;
  const avgTodayScore =
    todaySubmissions.length > 0
      ? Math.round(
          (todaySubmissions.reduce((a, b) => a + Number(b.percentage), 0) /
            todaySubmissions.length) *
            10
        ) / 10
      : 0;
  const outstandingSubs = students.filter(
    (s) =>
      s.subRecord?.status === 'pending_payment' ||
      s.subRecord?.status === 'payment_due' ||
      s.subRecord?.status === 'grace_period' ||
      s.subRecord?.status === 'suspended'
  ).length;

  if (loading) {
    return <div className="h-64 animate-pulse rounded-2xl bg-slate-200" />;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">
            Programme Manager Dashboard
          </h1>
          <p className="text-sm text-slate-500">
            Real-time overview of student accountability, daily check-ins, and subscriptions.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/manager/students"
            className="rounded-xl bg-blue-900 px-4 py-2 text-xs font-bold text-white hover:bg-blue-800"
          >
            Manage Students
          </Link>
          <Link
            href="/manager/reports"
            className="rounded-xl bg-yellow-400 px-4 py-2 text-xs font-extrabold text-blue-950 hover:bg-yellow-300"
          >
            Export Reports
          </Link>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between text-xs font-bold uppercase text-slate-500">
            <span>Students</span>
            <Users className="h-4 w-4 text-blue-700" />
          </div>
          <div className="mt-2 text-2xl font-extrabold text-slate-900">{totalStudents}</div>
          <p className="mt-1 text-xs text-slate-500">
            {activeStudents} active • {suspendedStudents} suspended
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between text-xs font-bold uppercase text-slate-500">
            <span>Today&apos;s Submissions</span>
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="mt-2 text-2xl font-extrabold text-slate-900">
            {submittedStudentIds.size}
          </div>
          <p className="mt-1 text-xs text-slate-500">
            {pendingSubmissions} pending • {participationRate}% participation
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between text-xs font-bold uppercase text-slate-500">
            <span>Avg Today Score</span>
            <TrendingUp className="h-4 w-4 text-blue-700" />
          </div>
          <div className="mt-2 text-2xl font-extrabold text-slate-900">{avgTodayScore}%</div>
          <p className="mt-1 text-xs text-slate-500">
            From {todaySubmissions.length} subject check-ins
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between text-xs font-bold uppercase text-slate-500">
            <span>Outstanding Fees</span>
            <CreditCard className="h-4 w-4 text-amber-600" />
          </div>
          <div className="mt-2 text-2xl font-extrabold text-slate-900">{outstandingSubs}</div>
          <p className="mt-1 text-xs text-slate-500">Pending, grace period or suspended</p>
        </div>
      </div>

      {/* Student Management Table */}
      <div className="rounded-2xl border border-slate-200 bg-white shadow-xs">
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
          <h2 className="text-base font-bold text-slate-900">Student Accountability Monitor</h2>
          <Link
            href="/manager/students"
            className="inline-flex items-center gap-1 text-xs font-bold text-blue-800 hover:underline"
          >
            All Students <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
        {students.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            No students registered yet. Share the registration page or add students manually.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs font-bold uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Student</th>
                  <th className="px-4 py-3">Reg ID</th>
                  <th className="px-4 py-3">Today</th>
                  <th className="px-4 py-3">Latest Score</th>
                  <th className="px-4 py-3">Streak</th>
                  <th className="px-4 py-3">Subscription</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {students.slice(0, 12).map((s) => (
                  <tr key={s.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <div className="font-bold text-slate-900">
                        {s.profile?.full_name || 'Student'}
                      </div>
                      <div className="text-xs text-slate-500">{s.profile?.phone || s.profile?.email}</div>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs font-semibold text-blue-900">
                      {s.student_id_number}
                    </td>
                    <td className="px-4 py-3">
                      {s.latestSub ? (
                        <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700">
                          <CheckCircle2 className="h-3.5 w-3.5" /> Submitted
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-600">
                          <Clock className="h-3.5 w-3.5" /> Pending
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 font-bold text-slate-800">
                      {s.latestSub ? `${s.latestSub.percentage}%` : '—'}
                    </td>
                    <td className="px-4 py-3 text-slate-700">{s.current_streak}d</td>
                    <td className="px-4 py-3">
                      <SubscriptionBadge status={s.subRecord?.status} />
                    </td>
                    <td className="px-4 py-3">
                      <PerformanceBadge status={s.performance_status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Upcoming Classes & Intervention Alert */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="flex items-center gap-2 font-bold text-slate-900">
              <Calendar className="h-4 w-4 text-blue-800" /> Upcoming Classes
            </h3>
            <Link href="/manager/classes" className="text-xs font-bold text-blue-700 hover:underline">
              Schedule Class
            </Link>
          </div>
          {upcomingClasses.length === 0 ? (
            <p className="text-sm text-slate-500">No upcoming classes scheduled.</p>
          ) : (
            <div className="space-y-2.5">
              {upcomingClasses.map((c) => (
                <div key={c.id} className="rounded-xl bg-slate-50 p-3 text-sm">
                  <div className="font-bold text-slate-900">{c.title}</div>
                  <div className="text-xs text-slate-500">
                    {c.class_date} • {c.start_time.slice(0, 5)}–{c.end_time.slice(0, 5)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          <h3 className="mb-3 flex items-center gap-2 font-bold text-slate-900">
            <AlertTriangle className="h-4 w-4 text-rose-600" /> Students Requiring Intervention
          </h3>
          {students.filter((s) => s.performance_status === 'red').length === 0 ? (
            <p className="text-sm text-slate-500">No students currently flagged as RED.</p>
          ) : (
            <div className="space-y-2.5">
              {students
                .filter((s) => s.performance_status === 'red')
                .slice(0, 5)
                .map((s) => (
                  <div
                    key={s.id}
                    className="flex items-center justify-between rounded-xl border border-rose-100 bg-rose-50/50 p-3 text-sm"
                  >
                    <div>
                      <div className="font-bold text-slate-900">{s.profile?.full_name}</div>
                      <div className="text-xs text-slate-500">
                        Parent: {s.parent_name} ({s.parent_phone})
                      </div>
                    </div>
                    <PerformanceBadge status="red" />
                  </div>
                ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
