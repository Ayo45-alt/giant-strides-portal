'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  PlusCircle,
  Flame,
  CheckCircle2,
  Clock,
  TrendingUp,
  Calendar,
  Award,
  FileText,
  Bell,
  History,
  ArrowRight,
  ExternalLink,
} from 'lucide-react';
import { useAuth } from '@/components/AuthProvider';
import { createClient } from '@/lib/supabase/client';
import { SubscriptionBadge, ApprovalBadge } from '@/components/BrandUI';
import { calculateAccountabilityScore, computeStreak } from '@/lib/accountability';
import type {
  AssessmentResult,
  AttendanceRecord,
  ClassSession,
  DailySubmission,
  PortalNotification,
} from '@/types/database';

export default function StudentDashboardPage() {
  const { profile, student, subscription } = useAuth();
  const [submissions, setSubmissions] = useState<DailySubmission[]>([]);
  const [nextClass, setNextClass] = useState<ClassSession | null>(null);
  const [latestMock, setLatestMock] = useState<AssessmentResult | null>(null);
  const [announcements, setAnnouncements] = useState<PortalNotification[]>([]);
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);
  const [totalMocks, setTotalMocks] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!student) {
      setLoading(false);
      return;
    }

    const loadDashboard = async () => {
      const supabase = createClient();
      const today = new Date().toISOString().split('T')[0];

      const [subRes, classRes, mockRes, totalMockRes, notifRes, attRes] = await Promise.all([
        supabase
          .from('daily_submissions')
          .select('*, subject:subjects(name, code)')
          .eq('student_id', student.id)
          .order('practice_date', { ascending: false })
          .limit(60),
        supabase
          .from('classes')
          .select('*, subject:subjects(name), tutor:profiles(full_name)')
          .eq('cohort_id', student.cohort_id)
          .eq('is_cancelled', false)
          .gte('class_date', today)
          .order('class_date', { ascending: true })
          .order('start_time', { ascending: true })
          .limit(1)
          .maybeSingle(),
        supabase
          .from('assessment_results')
          .select('*, assessment:assessments(title, assessment_date)')
          .eq('student_id', student.id)
          .order('recorded_at', { ascending: false })
          .limit(1)
          .maybeSingle(),
        supabase
          .from('assessments')
          .select('id', { count: 'exact', head: true })
          .eq('cohort_id', student.cohort_id)
          .eq('is_published', true),
        supabase
          .from('notifications')
          .select('*')
          .or(`recipient_user_id.eq.${student.user_id},cohort_id.eq.${student.cohort_id}`)
          .order('created_at', { ascending: false })
          .limit(3),
        supabase
          .from('attendance')
          .select('*')
          .eq('student_id', student.id),
      ]);

      setSubmissions(subRes.data ?? []);
      setNextClass(classRes.data ?? null);
      setLatestMock(mockRes.data ?? null);
      setTotalMocks(totalMockRes.count ?? 0);
      setAnnouncements(notifRes.data ?? []);
      setAttendance(attRes.data ?? []);
      setLoading(false);
    };

    loadDashboard();
  }, [student]);

  const todayStr = new Date().toISOString().split('T')[0];
  const todaySubmissions = submissions.filter((s) => s.practice_date === todayStr);
  const submittedToday = todaySubmissions.length > 0;
  const todayMinutes = todaySubmissions.reduce(
    (sum, s) => sum + Number(s.time_spent_minutes || 0),
    0
  );

  const avgScore =
    submissions.length > 0
      ? Math.round(
          (submissions.reduce((acc, s) => acc + Number(s.percentage), 0) / submissions.length) *
            10
        ) / 10
      : 0;

  const { currentStreak } = computeStreak(submissions);
  const accountability = calculateAccountabilityScore({
    submissions,
    assessmentResults: latestMock ? [latestMock] : [],
    totalPublishedAssessments: totalMocks,
    attendance,
  });

  if (loading) {
    return (
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[1, 2, 3, 4].map((n) => (
          <div key={n} className="h-28 animate-pulse rounded-2xl bg-slate-200" />
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Hero Greeting + Prominent Submit Daily Score CTA */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-7">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-center">
          <div>
            <div className="text-xs font-bold uppercase tracking-[0.16em] text-slate-500">
              Student Dashboard
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <span className="rounded-lg bg-blue-50 px-2.5 py-1 text-xs font-bold tracking-wide text-blue-800">
                {student?.student_id_number || 'GS-STUDENT'}
              </span>
              {student && <ApprovalBadge status={student.approval_status} />}
              <SubscriptionBadge status={subscription?.status} />
            </div>
            <h1 className="mt-3 text-2xl font-extrabold text-slate-900 sm:text-3xl">
              Good day, {profile?.full_name?.split(' ')[0] || 'Scholar'}
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              {submittedToday
                ? `Great job! You've logged ${todaySubmissions.length} practice session${todaySubmissions.length > 1 ? 's' : ''} today.`
                : 'Complete your daily practice check-in in under 1 minute.'}
            </p>
          </div>

          <Link
            href="/submit-score"
            className="inline-flex shrink-0 items-center justify-center gap-2.5 rounded-2xl bg-yellow-400 px-6 py-4 text-base font-extrabold text-blue-950 shadow-lg transition hover:bg-yellow-300 active:scale-[0.99]"
          >
            <PlusCircle className="h-6 w-6" />
            Submit Daily Score
          </Link>
        </div>
      </div>

      {/* Key Metrics */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Today&apos;s Check-In
            </span>
            {submittedToday ? (
              <CheckCircle2 className="h-5 w-5 text-emerald-600" />
            ) : (
              <Clock className="h-5 w-5 text-amber-500" />
            )}
          </div>
          <div className="mt-2 text-2xl font-extrabold text-slate-900">
            {todayMinutes >= 240 ? '4h Goal Met!' : `${todayMinutes} / 240m`}
          </div>
          <p className="mt-1 text-xs text-slate-500">
            {submittedToday
              ? `${todaySubmissions.length} subject(s) logged • Target: 4 hrs Exam Guide`
              : 'Log 4 hours (240m) of Exam Guide daily'}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Practice Streak
            </span>
            <Flame className="h-5 w-5 text-orange-500" />
          </div>
          <div className="mt-2 text-2xl font-extrabold text-slate-900">
            {currentStreak} {currentStreak === 1 ? 'Day' : 'Days'}
          </div>
          <p className="mt-1 text-xs text-slate-500">Consecutive daily check-ins</p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Average Score
            </span>
            <TrendingUp className="h-5 w-5 text-blue-700" />
          </div>
          <div className="mt-2 text-2xl font-extrabold text-slate-900">{avgScore}%</div>
          <p className="mt-1 text-xs text-slate-500">
            Across {submissions.length} total submission(s)
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Accountability Score
            </span>
            <Award className="h-5 w-5 text-yellow-500" />
          </div>
          <div className="mt-2 text-2xl font-extrabold text-blue-900">
            {accountability.totalScore}%
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Latest Mock: {latestMock ? `${latestMock.total_score}/${latestMock.max_score}` : 'None yet'}
          </p>
        </div>
      </div>

      {/* 6 Main Dashboard Quick Actions */}
      <div>
        <h2 className="mb-3 text-sm font-bold uppercase tracking-wider text-slate-500">
          Quick Actions
        </h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {[
            {
              label: 'Submit Daily Score',
              href: '/submit-score',
              icon: <PlusCircle className="h-5 w-5" />,
              primary: true,
            },
            {
              label: 'My Performance',
              href: '/performance',
              icon: <TrendingUp className="h-5 w-5" />,
            },
            {
              label: 'Class Timetable',
              href: '/timetable',
              icon: <Calendar className="h-5 w-5" />,
            },
            {
              label: 'Mock Results',
              href: '/mocks',
              icon: <Award className="h-5 w-5" />,
            },
            {
              label: 'Score History',
              href: '/history',
              icon: <History className="h-5 w-5" />,
            },
            {
              label: 'Announcements',
              href: '/notifications',
              icon: <Bell className="h-5 w-5" />,
            },
          ].map((btn) => (
            <Link
              key={btn.href}
              href={btn.href}
              className={`flex flex-col items-center justify-center gap-2 rounded-2xl border p-4 text-center text-xs font-bold transition ${
                btn.primary
                  ? 'border-yellow-400 bg-yellow-400 text-blue-950 shadow-sm hover:bg-yellow-300'
                  : 'border-slate-200 bg-white text-slate-800 hover:border-blue-300 hover:bg-blue-50/40'
              }`}
            >
              {btn.icon}
              <span>{btn.label}</span>
            </Link>
          ))}
        </div>
      </div>

      {/* Upcoming Class & Recent Announcements */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900">Next Scheduled Class</h2>
            <Link href="/timetable" className="text-xs font-semibold text-blue-700 hover:underline">
              Full Timetable
            </Link>
          </div>
          {nextClass ? (
            <div className="mt-4 rounded-xl border border-blue-100 bg-blue-50/60 p-4">
              <div className="text-xs font-bold uppercase text-blue-700">
                {nextClass.subject?.name || 'Live Session'} • {nextClass.class_date}
              </div>
              <div className="mt-1 text-lg font-bold text-slate-900">{nextClass.title}</div>
              <div className="mt-1 text-sm text-slate-600">
                {nextClass.start_time.slice(0, 5)} – {nextClass.end_time.slice(0, 5)} • Tutor:{' '}
                {nextClass.tutor?.full_name || 'Assigned Tutor'}
              </div>
              {nextClass.meeting_link && (
                <a
                  href={nextClass.meeting_link}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-blue-900 px-4 py-2 text-xs font-bold text-white hover:bg-blue-800"
                >
                  Join {nextClass.meeting_platform || 'Class'}
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              )}
            </div>
          ) : (
            <div className="mt-4 rounded-xl bg-slate-50 p-6 text-center text-sm text-slate-500">
              No upcoming classes scheduled yet.
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900">Recent Announcements</h2>
            <Link
              href="/notifications"
              className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:underline"
            >
              View All <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          {announcements.length > 0 ? (
            <div className="mt-4 space-y-3">
              {announcements.map((a) => (
                <div key={a.id} className="rounded-xl border border-slate-100 bg-slate-50 p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-bold text-slate-900">{a.title}</span>
                    <span className="text-[11px] text-slate-400">
                      {new Date(a.created_at).toLocaleDateString()}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-600 line-clamp-2">{a.message}</p>
                </div>
              ))}
            </div>
          ) : (
            <div className="mt-4 flex flex-col items-center rounded-xl bg-slate-50 p-6 text-center text-sm text-slate-500">
              <FileText className="mb-2 h-6 w-6 text-slate-400" />
              No announcements yet.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
