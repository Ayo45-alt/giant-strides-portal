'use client';

import React, { useEffect, useState } from 'react';
import { Download, Trophy } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { exportToExcel, exportToPDF } from '@/lib/exports';
import { PerformanceBadge } from '@/components/BrandUI';
import type { StudentRecord } from '@/types/database';

export default function ManagerReportsPage() {
  const [students, setStudents] = useState<StudentRecord[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const supabase = createClient();
    supabase
      .from('students')
      .select('*, profile:profiles(full_name, email, phone)')
      .order('accountability_score', { ascending: false })
      .then(({ data }) => {
        setStudents((data as unknown as StudentRecord[]) ?? []);
        setLoading(false);
      });
  }, []);

  const handleExportPDF = () => {
    exportToPDF(
      `Giant-Strides-Programme-Report-${new Date().toISOString().split('T')[0]}`,
      'Programme Performance & Accountability Report',
      `Total Students: ${students.length}`,
      [
        { header: 'ID', key: 'id' },
        { header: 'Student Name', key: 'name' },
        { header: 'Accountability', key: 'score' },
        { header: 'Streak', key: 'streak' },
        { header: 'Status', key: 'status' },
      ],
      students.map((s) => ({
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
      `Giant-Strides-Programme-Report-${new Date().toISOString().split('T')[0]}`,
      'Student Report',
      students.map((s) => ({
        StudentID: s.student_id_number,
        Name: s.profile?.full_name || '',
        Email: s.profile?.email || '',
        ParentName: s.parent_name,
        ParentPhone: s.parent_phone,
        ParentEmail: s.parent_email,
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
          <h1 className="text-2xl font-extrabold text-slate-900">Reports &amp; Leaderboard</h1>
          <p className="text-sm text-slate-500">
            Generate downloadable PDF &amp; Excel reports for management and parents.
          </p>
        </div>
        <div className="flex gap-2">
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

      {loading ? (
        <div className="h-48 animate-pulse rounded-2xl bg-slate-200" />
      ) : (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          <h2 className="mb-4 flex items-center gap-2 font-bold text-slate-900">
            <Trophy className="h-5 w-5 text-yellow-500" /> Overall Accountability Rankings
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
                {students.map((s, idx) => (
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
      )}
    </div>
  );
}
