'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { ArrowLeft, Download, Award, Flame, Calendar, BookOpen } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { ApprovalBadge, PerformanceBadge, SubscriptionBadge } from '@/components/BrandUI';
import { useAuth } from '@/components/AuthProvider';
import { calculateAccountabilityScore, computeStreak } from '@/lib/accountability';
import { exportToPDF } from '@/lib/exports';
import type {
  AssessmentResult,
  AttendanceRecord,
  DailySubmission,
  StudentRecord,
  Subscription,
} from '@/types/database';

export default function ManagerStudentDetailPage() {
  const { profile } = useAuth();
  const isOpsAdmin = profile?.role === 'admin';
  const params = useParams<{ id: string }>();
  const studentId = params?.id;

  const [student, setStudent] = useState<StudentRecord | null>(null);
  const [subscription, setSubscription] = useState<Subscription | null>(null);
  const [submissions, setSubmissions] = useState<DailySubmission[]>([]);
  const [mocks, setMocks] = useState<AssessmentResult[]>([]);
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);
  const [totalMocks, setTotalMocks] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!studentId) return;
    const supabase = createClient();

    Promise.all([
      supabase
        .from('students')
        .select('*, profile:profiles(*), cohort:cohorts(*)')
        .eq('id', studentId)
        .single(),
      supabase
        .from('subscriptions')
        .select('*')
        .eq('student_id', studentId)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle(),
      supabase
        .from('daily_submissions')
        .select('*, subject:subjects(name)')
        .eq('student_id', studentId)
        .order('practice_date', { ascending: true }),
      supabase
        .from('assessment_results')
        .select('*, assessment:assessments(title, assessment_date)')
        .eq('student_id', studentId)
        .order('recorded_at', { ascending: false }),
      supabase.from('attendance').select('*').eq('student_id', studentId),
    ]).then(async ([stRes, subRes, dRes, mRes, aRes]) => {
      const st = stRes.data as unknown as StudentRecord | null;
      setStudent(st);
      setSubscription(subRes.data ?? null);
      setSubmissions((dRes.data as unknown as DailySubmission[]) ?? []);
      setMocks((mRes.data as unknown as AssessmentResult[]) ?? []);
      setAttendance(aRes.data ?? []);

      if (st?.cohort_id) {
        const { count } = await supabase
          .from('assessments')
          .select('id', { count: 'exact', head: true })
          .eq('cohort_id', st.cohort_id)
          .eq('is_published', true);
        setTotalMocks(count ?? 0);
      }
      setLoading(false);
    });
  }, [studentId]);

  if (loading) {
    return <div className="h-64 animate-pulse rounded-2xl bg-slate-200" />;
  }

  if (!student) {
    return (
      <div className="rounded-2xl bg-white p-8 text-center">
        <p className="font-bold text-slate-800">Student record not found.</p>
        <Link href="/manager/students" className="mt-3 inline-block text-sm text-blue-800 underline">
          Back to Students
        </Link>
      </div>
    );
  }

  const { currentStreak, longestStreak } = computeStreak(submissions);
  const accountability = calculateAccountabilityScore({
    submissions,
    assessmentResults: mocks,
    totalPublishedAssessments: totalMocks,
    attendance,
  });

  const avgScore =
    submissions.length > 0
      ? Math.round(
          (submissions.reduce((a, b) => a + Number(b.percentage), 0) / submissions.length) * 10
        ) / 10
      : 0;

  const subjectMap = new Map<string, { sum: number; count: number }>();
  submissions.forEach((s) => {
    const name = s.subject?.name || 'Subject';
    const prev = subjectMap.get(name) || { sum: 0, count: 0 };
    subjectMap.set(name, { sum: prev.sum + Number(s.percentage), count: prev.count + 1 });
  });
  const subjectBreakdown = Array.from(subjectMap.entries()).map(([subject, v]) => ({
    subject,
    average: Math.round((v.sum / v.count) * 10) / 10,
    sessions: v.count,
  }));

  const trendData = submissions.slice(-25).map((s) => ({
    date: s.practice_date.slice(5),
    percentage: Number(s.percentage),
  }));

  const attendedCount = attendance.filter(
    (a) => a.status === 'present' || a.status === 'late' || a.status === 'excused'
  ).length;
  const attendanceRate =
    attendance.length > 0 ? Math.round((attendedCount / attendance.length) * 100) : 100;

  const handleExportPDF = () => {
    exportToPDF(
      `Student-Portfolio-${student.student_id_number}`,
      `Student 360° Report — ${student.profile?.full_name || student.student_id_number}`,
      `Cohort: ${student.cohort?.name || '—'} • Accountability: ${accountability.totalScore}% • Avg: ${avgScore}%`,
      [
        { header: 'Date', key: 'date' },
        { header: 'Subject', key: 'subject' },
        { header: 'Score', key: 'score' },
        { header: 'Percentage', key: 'pct' },
      ],
      submissions.map((s) => ({
        date: s.practice_date,
        subject: s.subject?.name || 'Subject',
        score: `${s.score_obtained}/${s.total_questions}`,
        pct: `${s.percentage}%`,
      }))
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/manager/students"
          className="inline-flex items-center gap-1.5 text-xs font-bold text-blue-900 hover:underline"
        >
          <ArrowLeft className="h-4 w-4" /> Back to Student Management
        </Link>
        <button
          onClick={handleExportPDF}
          className="inline-flex items-center gap-1.5 rounded-xl bg-blue-900 px-4 py-2 text-xs font-bold text-white hover:bg-blue-800"
        >
          <Download className="h-4 w-4" /> Export Student PDF
        </button>
      </div>

      {/* Header Profile Card */}
      <div className="rounded-3xl bg-gradient-to-r from-[#060D1F] to-blue-950 p-6 text-white shadow-md sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-lg bg-white/10 px-2.5 py-1 font-mono text-xs font-bold text-amber-300">
                {student.student_id_number}
              </span>
              <ApprovalBadge status={student.approval_status} />
              {!isOpsAdmin && <SubscriptionBadge status={subscription?.status} />}
              <PerformanceBadge status={student.performance_status} />
            </div>
            <h1 className="mt-3 text-2xl font-extrabold sm:text-3xl">
              {student.profile?.full_name || 'Student'}
            </h1>
            <p className="mt-1 text-xs text-slate-300">
              {student.profile?.email} • {student.profile?.phone || 'No phone'} • Cohort:{' '}
              <strong>{student.cohort?.name || 'Unassigned'}</strong> • Intended Course:{' '}
              <strong>{student.intended_course || '—'}</strong>
            </p>
            <p className="mt-1 text-xs text-slate-300">
              Parent/Guardian: <strong>{student.parent_name}</strong> ({student.parent_phone} •{' '}
              {student.parent_email})
            </p>
          </div>
          <div className="rounded-2xl border border-white/10 bg-white/10 px-5 py-3 text-right">
            <div className="text-xs text-slate-300">Accountability</div>
            <div className="text-3xl font-extrabold text-amber-300">
              {accountability.totalScore}%
            </div>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap gap-1.5">
          {(student.preferred_subjects ?? []).map((subj) => (
            <span
              key={subj}
              className="rounded-full bg-white/15 px-3 py-1 text-xs font-semibold text-white"
            >
              {subj}
            </span>
          ))}
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="text-xs font-bold uppercase text-slate-500">Average Daily Score</div>
          <div className="mt-1 text-2xl font-extrabold text-slate-900">{avgScore}%</div>
          <div className="text-xs text-slate-500">{submissions.length} submissions</div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between text-xs font-bold uppercase text-slate-500">
            <span>Practice Streak</span>
            <Flame className="h-4 w-4 text-orange-500" />
          </div>
          <div className="mt-1 text-2xl font-extrabold text-slate-900">{currentStreak} days</div>
          <div className="text-xs text-slate-500">Longest: {longestStreak} days</div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between text-xs font-bold uppercase text-slate-500">
            <span>Class Attendance</span>
            <Calendar className="h-4 w-4 text-blue-700" />
          </div>
          <div className="mt-1 text-2xl font-extrabold text-slate-900">{attendanceRate}%</div>
          <div className="text-xs text-slate-500">
            {attendedCount} / {attendance.length} recorded
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between text-xs font-bold uppercase text-slate-500">
            <span>Mocks Taken</span>
            <Award className="h-4 w-4 text-amber-500" />
          </div>
          <div className="mt-1 text-2xl font-extrabold text-slate-900">{mocks.length}</div>
          <div className="text-xs text-slate-500">
            Latest: {mocks[0] ? `${mocks[0].total_score}/${mocks[0].max_score}` : 'None'}
          </div>
        </div>
      </div>

      {/* Trend & Subject Breakdown */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-6">
          <h2 className="mb-4 font-bold text-slate-900">Daily Score Trajectory (%)</h2>
          {trendData.length > 0 ? (
            <div className="h-60">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={trendData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Line type="monotone" dataKey="percentage" stroke="#1E3A8A" strokeWidth={2.5} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <p className="py-10 text-center text-sm text-slate-500">No daily scores logged yet.</p>
          )}
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6">
          <h2 className="mb-4 flex items-center gap-2 font-bold text-slate-900">
            <BookOpen className="h-4 w-4 text-blue-800" /> Performance by Subject
          </h2>
          {subjectBreakdown.length === 0 ? (
            <p className="text-sm text-slate-500">No subject breakdown available yet.</p>
          ) : (
            <div className="space-y-3">
              {subjectBreakdown.map((sb) => (
                <div key={sb.subject} className="rounded-xl bg-slate-50 p-3">
                  <div className="flex justify-between text-sm font-bold text-slate-900">
                    <span>{sb.subject}</span>
                    <span className="text-blue-900">{sb.average}%</span>
                  </div>
                  <div className="mt-1 text-xs text-slate-500">{sb.sessions} practice sessions</div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
