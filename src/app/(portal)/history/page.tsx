'use client';

import React, { useEffect, useState } from 'react';
import { History, Download } from 'lucide-react';
import { useAuth } from '@/components/AuthProvider';
import { createClient } from '@/lib/supabase/client';
import { EmptyState } from '@/components/BrandUI';
import { exportToExcel } from '@/lib/exports';
import type { DailySubmission } from '@/types/database';

export default function HistoryPage() {
  const { student } = useAuth();
  const [submissions, setSubmissions] = useState<DailySubmission[]>([]);
  const [subjectFilter, setSubjectFilter] = useState('all');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!student) {
      setLoading(false);
      return;
    }
    const supabase = createClient();
    supabase
      .from('daily_submissions')
      .select('*, subject:subjects(name, code)')
      .eq('student_id', student.id)
      .order('practice_date', { ascending: false })
      .order('submitted_at', { ascending: false })
      .then(({ data }) => {
        setSubmissions(data ?? []);
        setLoading(false);
      });
  }, [student]);

  const subjects = Array.from(
    new Set(submissions.map((s) => s.subject?.name).filter(Boolean))
  ) as string[];

  const filtered =
    subjectFilter === 'all'
      ? submissions
      : submissions.filter((s) => s.subject?.name === subjectFilter);

  const handleExport = () => {
    exportToExcel(
      `Score-History-${student?.student_id_number || 'Student'}`,
      'Score History',
      filtered.map((s) => ({
        Date: s.practice_date,
        Subject: s.subject?.name || 'Subject',
        Score: s.score_obtained,
        TotalQuestions: s.total_questions,
        Percentage: `${s.percentage}%`,
        Source: s.practice_source || '',
        Status: s.status,
      }))
    );
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Score History</h1>
          <p className="text-sm text-slate-500">
            Immutable log of all your daily practice submissions.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <select
            value={subjectFilter}
            onChange={(e) => setSubjectFilter(e.target.value)}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700"
          >
            <option value="all">All Subjects</option>
            {subjects.map((sub) => (
              <option key={sub} value={sub}>
                {sub}
              </option>
            ))}
          </select>
          <button
            onClick={handleExport}
            disabled={filtered.length === 0}
            className="inline-flex items-center gap-1.5 rounded-xl bg-blue-900 px-3.5 py-2 text-xs font-bold text-white hover:bg-blue-800 disabled:opacity-50"
          >
            <Download className="h-4 w-4" /> Excel
          </button>
        </div>
      </div>

      {loading ? (
        <div className="h-48 animate-pulse rounded-2xl bg-slate-200" />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<History className="h-6 w-6" />}
          title="No score submissions yet"
          description="Your daily practice records will appear here once you submit your first score."
        />
      ) : (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs font-bold uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Subject</th>
                  <th className="px-4 py-3">Score</th>
                  <th className="px-4 py-3">Percentage</th>
                  <th className="px-4 py-3">Source</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-medium text-slate-900">
                      {item.practice_date}
                    </td>
                    <td className="px-4 py-3 font-semibold text-blue-900">
                      {item.subject?.name || 'Subject'}
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      {item.score_obtained} / {item.total_questions}
                    </td>
                    <td className="px-4 py-3 font-extrabold text-slate-900">
                      {item.percentage}%
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500">
                      {item.practice_source || '—'}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex rounded-full px-2 py-0.5 text-xs font-semibold capitalize ${
                          item.status === 'flagged'
                            ? 'bg-rose-100 text-rose-800'
                            : item.status === 'corrected'
                              ? 'bg-blue-100 text-blue-800'
                              : 'bg-emerald-100 text-emerald-800'
                        }`}
                      >
                        {item.status}
                      </span>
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
