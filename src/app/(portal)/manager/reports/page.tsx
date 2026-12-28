'use client';

import React, { useEffect, useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { Download, Trophy, BookOpen, Users, Calendar } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { exportToExcel, exportToPDF } from '@/lib/exports';
import { PerformanceBadge } from '@/components/BrandUI';
import type {
  AttendanceRecord,
  ClassSession,
  Cohort,
  DailySubmission,
  StudentRecord,
} from '@/types/database';

export default function ManagerReportsPage() {
  const [cohorts, setCohorts] = useState<Cohort[]>([]);
  const [cohortFilter, setCohortFilter] = useState('all');
  const [students, setStudents] = useState<StudentRecord[]>([]);
  const [submissions, setSubmissions] = useState<DailySubmission[]>([]);
  const [classes, setClasses] = useState<ClassSession[]>([]);
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);
  const [selectedStudentId, setSelectedStudentId] = useState<string>('all');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const supabase = createClient();
    Promise.all([
      supabase.from('cohorts').select('*').order('created_at'),
      supabase
        .from('students')
        .select('*, profile:profiles(full_name, email, phone)')
        .order('accountability_score', { ascending: false }),
      supabase
        .from('daily_submissions')
        .select('*, subject:subjects(name)')
        .order('practice_date', { ascending: false })
        .limit(500),
      supabase.from('classes').select('*, subject:subjects(name)').order('class_date', { ascending: false }),
      supabase.from('attendance').select('*'),
    ]).then(([cRes, sRes, subRes, clRes, attRes]) => {
      setCohorts(cRes.data ?? []);
      setStudents((sRes.data as unknown as StudentRecord[]) ?? []);
      setSubmissions((subRes.data as unknown as DailySubmission[]) ?? []);
      setClasses((clRes.data as unknown as ClassSession[]) ?? []);
      setAttendance(attRes.data ?? []);
      setLoading(false);
    });
  }, []);

  const filteredStudents = students.filter((s) =>
    cohortFilter === 'all' ? true : s.cohort_id === cohortFilter
  );

  const filteredSubmissions = submissions.filter((s) => {
    const cohortOk = cohortFilter === 'all' ? true : s.cohort_id === cohortFilter;
    const studentOk = selectedStudentId === 'all' ? true : s.student_id === selectedStudentId;
    return cohortOk && studentOk;
  });

  // Per-Subject Analytics
  const subjectStatsMap = new Map<
    string,
    { sum: number; count: number; max: number; min: number }
  >();
  filteredSubmissions.forEach((sub) => {
    const name = sub.subject?.name || 'Subject';
    const pct = Number(sub.percentage);
    const prev = subjectStatsMap.get(name) || { sum: 0, count: 0, max: 0, min: 100 };
    subjectStatsMap.set(name, {
      sum: prev.sum + pct,
      count: prev.count + 1,
      max: Math.max(prev.max, pct),
      min: Math.min(prev.min, pct),
    });
  });

  const subjectAnalytics = Array.from(subjectStatsMap.entries()).map(([subject, v]) => ({
    subject,
    average: Math.round((v.sum / v.count) * 10) / 10,
    attempts: v.count,
    highest: v.max,
    lowest: v.min,
  }));

  // Per-Class Attendance Analytics
  const filteredClasses = classes.filter((c) =>
    cohortFilter === 'all' ? true : c.cohort_id === cohortFilter
  );

  const classAnalytics = filteredClasses.slice(0, 10).map((cls) => {
    const recs = attendance.filter((a) => a.class_id === cls.id);
    const present = recs.filter((a) => a.status === 'present' || a.status === 'late').length;
    const rate = recs.length > 0 ? Math.round((present / recs.length) * 100) : 0;
    return {
      id: cls.id,
      title: cls.title,
      date: cls.class_date,
      subject: cls.subject?.name || 'General',
      recorded: recs.length,
      present,
      rate,
    };
  });

  const handleExportPDF = () => {
    exportToPDF(
      `Giant-Strides-Analytics-${new Date().toISOString().split('T')[0]}`,
      'Programme Performance & Analytics Report',
      `Students: ${filteredStudents.length} • Submissions Analysed: ${filteredSubmissions.length}`,
      [
        { header: 'ID', key: 'id' },
        { header: 'Student Name', key: 'name' },
        { header: 'Accountability', key: 'score' },
        { header: 'Streak', key: 'streak' },
        { header: 'Status', key: 'status' },
      ],
      filteredStudents.map((s) => ({
        id: s.student_id_number,
        name: s.profile?.full_name || 'Student',
        score: `${s.accountability_score}%`,
        streak: `${s.current_streak} days`,
        status: s.performance_status.toUpperCase(),
      }))
    );
  };

  const handleExportExcel = () => {
    exportToExcel(
      `Giant-Strides-Analytics-${new Date().toISOString().split('T')[0]}`,
      'Student Report',
      filteredStudents.map((s) => ({
        StudentID: s.student_id_number,
        Name: s.profile?.full_name || '',
        Email: s.profile?.email || '',
        ParentName: s.parent_name,
        ParentPhone: s.parent_phone,
        AccountabilityScore: s.accountability_score,
        CurrentStreak: s.current_streak,
        Status: s.performance_status,
      }))
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">
            Performance Analytics &amp; Reports
          </h1>
          <p className="text-sm text-slate-500">
            Drill down by cohort, subject, class attendance, or individual student.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={handleExportPDF}
            className="inline-flex items-center gap-1.5 rounded-xl bg-blue-900 px-4 py-2.5 text-xs font-bold text-white hover:bg-blue-800"
          >
            <Download className="h-4 w-4" /> Export PDF
          </button>
          <button
            onClick={handleExportExcel}
            className="inline-flex items-center gap-1.5 rounded-xl bg-yellow-400 px-4 py-2.5 text-xs font-extrabold text-blue-950 hover:bg-yellow-300"
          >
            <Download className="h-4 w-4" /> Export Excel
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="flex items-center gap-2">
          <Users className="h-4 w-4 text-slate-500" />
          <select
            value={cohortFilter}
            onChange={(e) => {
              setCohortFilter(e.target.value);
              setSelectedStudentId('all');
            }}
            className="rounded-xl border border-slate-300 px-3 py-1.5 text-xs font-bold"
          >
            <option value="all">All Cohorts</option>
            {cohorts.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>

        <select
          value={selectedStudentId}
          onChange={(e) => setSelectedStudentId(e.target.value)}
          className="rounded-xl border border-slate-300 px-3 py-1.5 text-xs font-bold"
        >
          <option value="all">All Students ({filteredStudents.length})</option>
          {filteredStudents.map((s) => (
            <option key={s.id} value={s.id}>
              {s.profile?.full_name || s.student_id_number}
            </option>
          ))}
        </select>
      </div>

      {loading ? (
        <div className="h-48 animate-pulse rounded-2xl bg-slate-200" />
      ) : (
        <>
          {/* Per-Subject Analytics */}
          <div className="grid gap-6 lg:grid-cols-2">
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
              <h2 className="mb-4 flex items-center gap-2 font-bold text-slate-900">
                <BookOpen className="h-5 w-5 text-blue-800" /> Per-Subject Average (%)
              </h2>
              {subjectAnalytics.length > 0 ? (
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={subjectAnalytics}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="subject" tick={{ fontSize: 11 }} />
                      <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} />
                      <Tooltip />
                      <Bar dataKey="average" fill="#1E3A8A" radius={[8, 8, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <p className="py-12 text-center text-sm text-slate-500">
                  No subject submissions match this filter yet.
                </p>
              )}
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
              <h2 className="mb-4 font-bold text-slate-900">Subject Performance Breakdown</h2>
              {subjectAnalytics.length === 0 ? (
                <p className="text-sm text-slate-500">No data yet.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 font-bold uppercase text-slate-500">
                      <tr>
                        <th className="px-3 py-2">Subject</th>
                        <th className="px-3 py-2">Avg</th>
                        <th className="px-3 py-2">High</th>
                        <th className="px-3 py-2">Low</th>
                        <th className="px-3 py-2">Attempts</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {subjectAnalytics.map((s) => (
                        <tr key={s.subject}>
                          <td className="px-3 py-2.5 font-bold text-slate-900">{s.subject}</td>
                          <td className="px-3 py-2.5 font-extrabold text-blue-900">{s.average}%</td>
                          <td className="px-3 py-2.5 text-emerald-700">{s.highest}%</td>
                          <td className="px-3 py-2.5 text-rose-600">{s.lowest}%</td>
                          <td className="px-3 py-2.5">{s.attempts}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>

          {/* Per-Class Attendance Analytics */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
            <h2 className="mb-4 flex items-center gap-2 font-bold text-slate-900">
              <Calendar className="h-5 w-5 text-blue-800" /> Per-Class Attendance Analytics
            </h2>
            {classAnalytics.length === 0 ? (
              <p className="text-sm text-slate-500">No classes scheduled for this cohort yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 text-xs font-bold uppercase text-slate-500">
                    <tr>
                      <th className="px-4 py-2.5">Date</th>
                      <th className="px-4 py-2.5">Class</th>
                      <th className="px-4 py-2.5">Subject</th>
                      <th className="px-4 py-2.5">Present / Recorded</th>
                      <th className="px-4 py-2.5">Attendance Rate</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {classAnalytics.map((c) => (
                      <tr key={c.id}>
                        <td className="px-4 py-2.5 text-xs text-slate-500">{c.date}</td>
                        <td className="px-4 py-2.5 font-bold text-slate-900">{c.title}</td>
                        <td className="px-4 py-2.5 text-xs">{c.subject}</td>
                        <td className="px-4 py-2.5">
                          {c.present} / {c.recorded}
                        </td>
                        <td className="px-4 py-2.5 font-extrabold text-blue-900">{c.rate}%</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Per-Student Rankings */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
            <h2 className="mb-4 flex items-center gap-2 font-bold text-slate-900">
              <Trophy className="h-5 w-5 text-yellow-500" /> Per-Student Accountability Rankings
            </h2>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-xs font-bold uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Rank</th>
                    <th className="px-4 py-3">Student</th>
                    <th className="px-4 py-3">Accountability</th>
                    <th className="px-4 py-3">Streak</th>
                    <th className="px-4 py-3">Indicator</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredStudents.map((s, idx) => (
                    <tr key={s.id}>
                      <td className="px-4 py-3 font-bold text-slate-700">#{idx + 1}</td>
                      <td className="px-4 py-3 font-bold text-slate-900">
                        {s.profile?.full_name || s.student_id_number}
                      </td>
                      <td className="px-4 py-3 font-extrabold text-blue-900">
                        {s.accountability_score}%
                      </td>
                      <td className="px-4 py-3">{s.current_streak} days</td>
                      <td className="px-4 py-3">
                        <PerformanceBadge status={s.performance_status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
