'use client';

import React, { useEffect, useState } from 'react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  BarChart,
  Bar,
} from 'recharts';
import { Award, TrendingUp, Trophy, Download } from 'lucide-react';
import { useAuth } from '@/components/AuthProvider';
import { createClient } from '@/lib/supabase/client';
import { calculateAccountabilityScore } from '@/lib/accountability';
import { exportToPDF } from '@/lib/exports';
import type {
  AssessmentResult,
  AttendanceRecord,
  DailySubmission,
  StudentRecord,
} from '@/types/database';

export default function PerformancePage() {
  const { student, profile, activeCohort } = useAuth();
  const [submissions, setSubmissions] = useState<DailySubmission[]>([]);
  const [results, setResults] = useState<AssessmentResult[]>([]);
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);
  const [totalMocks, setTotalMocks] = useState(0);
  const [leaderboard, setLeaderboard] = useState<StudentRecord[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!student) {
      setLoading(false);
      return;
    }

    const load = async () => {
      const supabase = createClient();
      const [subRes, resRes, attRes, mockCount, lbRes] = await Promise.all([
        supabase
          .from('daily_submissions')
          .select('*, subject:subjects(name)')
          .eq('student_id', student.id)
          .order('practice_date', { ascending: true }),
        supabase
          .from('assessment_results')
          .select('*, assessment:assessments(title, assessment_date)')
          .eq('student_id', student.id),
        supabase.from('attendance').select('*').eq('student_id', student.id),
        supabase
          .from('assessments')
          .select('id', { count: 'exact', head: true })
          .eq('cohort_id', student.cohort_id)
          .eq('is_published', true),
        supabase
          .from('students')
          .select('id, student_id_number, accountability_score, current_streak, profile:profiles(full_name)')
          .eq('cohort_id', student.cohort_id)
          .eq('approval_status', 'approved')
          .order('accountability_score', { ascending: false })
          .limit(10),
      ]);

      setSubmissions(subRes.data ?? []);
      setResults(resRes.data ?? []);
      setAttendance(attRes.data ?? []);
      setTotalMocks(mockCount.count ?? 0);
      setLeaderboard((lbRes.data as unknown as StudentRecord[]) ?? []);
      setLoading(false);
    };

    load();
  }, [student]);

  const accountability = calculateAccountabilityScore({
    submissions,
    assessmentResults: results,
    totalPublishedAssessments: totalMocks,
    attendance,
  });

  // Group by subject
  const subjectMap = new Map<string, { total: number; count: number }>();
  submissions.forEach((s) => {
    const name = s.subject?.name || 'General';
    const prev = subjectMap.get(name) || { total: 0, count: 0 };
    subjectMap.set(name, {
      total: prev.total + Number(s.percentage),
      count: prev.count + 1,
    });
  });

  const subjectAverages = Array.from(subjectMap.entries()).map(([subject, v]) => ({
    subject,
    average: Math.round((v.total / v.count) * 10) / 10,
    sessions: v.count,
  }));

  const trendData = submissions.slice(-20).map((s) => ({
    date: s.practice_date.slice(5),
    percentage: Number(s.percentage),
    subject: s.subject?.name || '',
  }));

  const handleDownloadReport = () => {
    exportToPDF(
      `Giant-Strides-Report-${student?.student_id_number || 'Student'}`,
      'Student Performance & Accountability Report',
      `${profile?.full_name || 'Student'} (${student?.student_id_number || ''})`,
      [
        { header: 'Date', key: 'practice_date' },
        { header: 'Subject', key: 'subject' },
        { header: 'Score', key: 'score' },
        { header: 'Percentage', key: 'percentage' },
      ],
      submissions.map((s) => ({
        practice_date: s.practice_date,
        subject: s.subject?.name || 'Subject',
        score: `${s.score_obtained}/${s.total_questions}`,
        percentage: `${s.percentage}%`,
      }))
    );
  };

  if (loading) {
    return <div className="h-64 animate-pulse rounded-2xl bg-slate-200" />;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">My Performance</h1>
          <p className="text-sm text-slate-500">
            Accountability score is tracked separately from academic averages to reward consistency.
          </p>
        </div>
        <button
          onClick={handleDownloadReport}
          className="inline-flex items-center gap-2 rounded-xl bg-blue-900 px-4 py-2.5 text-xs font-bold text-white hover:bg-blue-800"
        >
          <Download className="h-4 w-4" />
          Download PDF Report
        </button>
      </div>

      {/* Accountability Breakdown */}
      <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-yellow-400 text-blue-950">
              <Award className="h-6 w-6" />
            </div>
            <div>
              <h2 className="text-lg font-extrabold text-slate-900">Accountability Score</h2>
              <p className="text-xs text-slate-500">
                30% Daily Practice • 30% Mocks • 25% Improvement • 15% Attendance
              </p>
            </div>
          </div>
          <div className="text-3xl font-extrabold text-blue-900">
            {accountability.totalScore}
            <span className="text-base font-semibold text-slate-400">/100</span>
          </div>
        </div>

        <div className="mt-5 grid gap-4 sm:grid-cols-4">
          {[
            { label: 'Daily Practice (30%)', val: accountability.dailyConsistency, max: 30 },
            { label: 'Mock Participation (30%)', val: accountability.mockParticipation, max: 30 },
            { label: 'Academic Growth (25%)', val: accountability.academicImprovement, max: 25 },
            { label: 'Class Attendance (15%)', val: accountability.classAttendance, max: 15 },
          ].map((m) => (
            <div key={m.label} className="rounded-xl bg-slate-50 p-3.5">
              <div className="text-xs font-semibold text-slate-500">{m.label}</div>
              <div className="mt-1 text-xl font-extrabold text-slate-900">
                {m.val} <span className="text-xs font-normal text-slate-400">/ {m.max}</span>
              </div>
              <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-200">
                <div
                  className="h-full rounded-full bg-blue-800"
                  style={{ width: `${Math.min(100, (m.val / m.max) * 100)}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Charts */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          <div className="mb-4 flex items-center gap-2">
            <TrendingUp className="h-5 w-5 text-blue-800" />
            <h3 className="font-bold text-slate-900">Daily Score Trend (%)</h3>
          </div>
          {trendData.length > 0 ? (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={trendData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Line
                    type="monotone"
                    dataKey="percentage"
                    stroke="#1E3A8A"
                    strokeWidth={3}
                    dot={{ r: 4, fill: '#FACC15', stroke: '#1E3A8A', strokeWidth: 2 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <p className="py-12 text-center text-sm text-slate-500">
              Submit daily scores to see your progress chart.
            </p>
          )}
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          <h3 className="mb-4 font-bold text-slate-900">Subject-by-Subject Average (%)</h3>
          {subjectAverages.length > 0 ? (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={subjectAverages}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="subject" tick={{ fontSize: 11 }} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="average" fill="#1D4ED8" radius={[8, 8, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <p className="py-12 text-center text-sm text-slate-500">
              No subject averages available yet.
            </p>
          )}
        </div>
      </div>

      {/* Cohort Leaderboard (if enabled) */}
      {activeCohort?.leaderboard_enabled !== false && leaderboard.length > 0 && (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          <div className="mb-4 flex items-center gap-2">
            <Trophy className="h-5 w-5 text-yellow-500" />
            <h3 className="font-bold text-slate-900">Cohort Accountability Leaderboard</h3>
          </div>
          <div className="divide-y divide-slate-100">
            {leaderboard.map((row, idx) => (
              <div key={row.id} className="flex items-center justify-between py-3">
                <div className="flex items-center gap-3">
                  <span
                    className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-extrabold ${
                      idx === 0
                        ? 'bg-yellow-400 text-blue-950'
                        : idx === 1
                          ? 'bg-slate-200 text-slate-800'
                          : idx === 2
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {idx + 1}
                  </span>
                  <div>
                    <div className="text-sm font-bold text-slate-900">
                      {row.profile?.full_name || row.student_id_number}
                      {row.id === student?.id && (
                        <span className="ml-2 rounded bg-blue-100 px-1.5 py-0.5 text-[10px] font-bold text-blue-800">
                          YOU
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-slate-500">{row.current_streak} day streak</div>
                  </div>
                </div>
                <div className="text-sm font-extrabold text-blue-900">
                  {row.accountability_score}%
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
