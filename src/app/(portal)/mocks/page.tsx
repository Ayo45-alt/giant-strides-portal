'use client';

import React, { useEffect, useState } from 'react';
import { Award, ExternalLink } from 'lucide-react';
import { useAuth } from '@/components/AuthProvider';
import { createClient } from '@/lib/supabase/client';
import { EmptyState } from '@/components/BrandUI';
import type { Assessment, AssessmentResult } from '@/types/database';

export default function MockResultsPage() {
  const { student } = useAuth();
  const [results, setResults] = useState<AssessmentResult[]>([]);
  const [upcomingMocks, setUpcomingMocks] = useState<Assessment[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!student) {
      setLoading(false);
      return;
    }
    const supabase = createClient();
    Promise.all([
      supabase
        .from('assessment_results')
        .select('*, assessment:assessments(*)')
        .eq('student_id', student.id)
        .order('recorded_at', { ascending: false }),
      supabase
        .from('assessments')
        .select('*')
        .eq('cohort_id', student.cohort_id)
        .gte('assessment_date', new Date().toISOString().split('T')[0])
        .order('assessment_date', { ascending: true }),
    ]).then(([resData, upData]) => {
      setResults(resData.data ?? []);
      setUpcomingMocks(upData.data ?? []);
      setLoading(false);
    });
  }, [student]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">Mock Examination Results</h1>
        <p className="text-sm text-slate-500">
          View upcoming weekly assessments and your published mock examination scores.
        </p>
      </div>

      {upcomingMocks.length > 0 && (
        <div className="rounded-2xl border border-blue-200 bg-blue-50 p-5">
          <h2 className="text-sm font-bold uppercase tracking-wider text-blue-900">
            Upcoming Mock Assessments
          </h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            {upcomingMocks.map((m) => (
              <div
                key={m.id}
                className="flex items-center justify-between rounded-xl bg-white p-4 shadow-xs"
              >
                <div>
                  <div className="font-bold text-slate-900">{m.title}</div>
                  <div className="text-xs text-slate-500">
                    {m.assessment_date} • {m.platform_name || 'Exam Guide'}
                  </div>
                </div>
                {m.platform_link && (
                  <a
                    href={m.platform_link}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 rounded-lg bg-blue-900 px-3 py-1.5 text-xs font-bold text-white"
                  >
                    Open <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {loading ? (
        <div className="h-48 animate-pulse rounded-2xl bg-slate-200" />
      ) : results.length === 0 ? (
        <EmptyState
          icon={<Award className="h-6 w-6" />}
          title="No mock results published yet"
          description="Once your Programme Manager records or imports your weekly mock examination results, they will appear here."
        />
      ) : (
        <div className="grid gap-4">
          {results.map((r) => (
            <div
              key={r.id}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-base font-bold text-slate-900">
                    {r.assessment?.title || 'Weekly Mock Examination'}
                  </h3>
                  <p className="text-xs text-slate-500">
                    Date: {r.assessment?.assessment_date || r.recorded_at.slice(0, 10)}
                    {r.rank_in_cohort ? ` • Cohort Rank: #${r.rank_in_cohort}` : ''}
                  </p>
                </div>
                <div className="text-right">
                  <div className="text-2xl font-extrabold text-blue-900">
                    {r.total_score}
                    <span className="text-sm font-normal text-slate-400">/{r.max_score}</span>
                  </div>
                  <div className="text-xs font-bold text-emerald-700">{r.percentage}%</div>
                </div>
              </div>

              {r.subject_scores && Object.keys(r.subject_scores).length > 0 && (
                <div className="mt-4 flex flex-wrap gap-2">
                  {Object.entries(r.subject_scores).map(([subj, score]) => (
                    <span
                      key={subj}
                      className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700"
                    >
                      {subj}: <strong>{score}</strong>
                    </span>
                  ))}
                </div>
              )}

              {r.remarks && (
                <p className="mt-3 rounded-xl bg-slate-50 p-3 text-xs text-slate-600">
                  <strong>Tutor/Manager Remarks:</strong> {r.remarks}
                </p>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
