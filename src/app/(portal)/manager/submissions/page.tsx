'use client';

import React, { useEffect, useState } from 'react';
import { Flag, CheckCircle2 } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { useAuth } from '@/components/AuthProvider';
import { logAuditAction } from '@/lib/integrations';
import type { DailySubmission } from '@/types/database';

export default function ManagerSubmissionsPage() {
  const { user, profile } = useAuth();
  const isOpsAdmin = profile?.role === 'admin';
  const [submissions, setSubmissions] = useState<DailySubmission[]>([]);
  const [dateFilter, setDateFilter] = useState(new Date().toISOString().split('T')[0]);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    const supabase = createClient();
    const { data } = await supabase
      .from('daily_submissions')
      .select('*, subject:subjects(name), student:students(student_id_number, profile:profiles(full_name))')
      .eq('practice_date', dateFilter)
      .order('submitted_at', { ascending: false });
    setSubmissions((data as unknown as DailySubmission[]) ?? []);
    setLoading(false);
  };

  useEffect(() => {
    load();
  }, [dateFilter]);

  const flagSubmission = async (id: string) => {
    const reason = window.prompt('Enter reason for flagging this entry:');
    if (!reason) return;
    const supabase = createClient();
    await supabase
      .from('daily_submissions')
      .update({ status: 'flagged', flag_reason: reason })
      .eq('id', id);
    if (user) {
      await logAuditAction({
        actorId: user.id,
        action: 'flag_daily_submission',
        targetTable: 'daily_submissions',
        targetId: id,
        details: { reason },
      });
    }
    load();
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Daily Submissions Monitor</h1>
          <p className="text-sm text-slate-500">
            Review daily practice scores and flag suspicious or incorrect entries.
          </p>
        </div>
        <input
          type="date"
          value={dateFilter}
          onChange={(e) => setDateFilter(e.target.value)}
          className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-semibold"
        />
      </div>

      {loading ? (
        <div className="h-48 animate-pulse rounded-2xl bg-slate-200" />
      ) : submissions.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
          No submissions recorded for {dateFilter}.
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs font-bold uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Student</th>
                  <th className="px-4 py-3">Subject</th>
                  <th className="px-4 py-3">Score</th>
                  <th className="px-4 py-3">%</th>
                  <th className="px-4 py-3">Time (4h Goal)</th>
                  <th className="px-4 py-3">Status</th>
                  {!isOpsAdmin && <th className="px-4 py-3">Action</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {submissions.map((sub) => (
                  <tr key={sub.id}>
                    <td className="px-4 py-3">
                      <div className="font-bold text-slate-900">
                        {sub.student?.profile?.full_name || 'Student'}
                      </div>
                      <div className="text-xs text-slate-500">
                        {sub.student?.student_id_number}
                      </div>
                    </td>
                    <td className="px-4 py-3 font-semibold text-blue-900">
                      {sub.subject?.name}
                    </td>
                    <td className="px-4 py-3">
                      {sub.score_obtained}/{sub.total_questions}
                    </td>
                    <td className="px-4 py-3 font-extrabold">{sub.percentage}%</td>
                    <td className="px-4 py-3 text-xs font-semibold text-slate-700">
                      {sub.time_spent_minutes ? `${sub.time_spent_minutes} mins` : '—'}
                    </td>
                    <td className="px-4 py-3">
                      {sub.status === 'flagged' ? (
                        <span className="rounded-full bg-rose-100 px-2 py-0.5 text-xs font-bold text-rose-700">
                          Flagged
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-bold text-emerald-700">
                          <CheckCircle2 className="h-3 w-3" /> Valid
                        </span>
                      )}
                    </td>
                    {!isOpsAdmin && (
                      <td className="px-4 py-3">
                        <button
                          onClick={() => flagSubmission(sub.id)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          <Flag className="h-3.5 w-3.5 text-rose-600" /> Flag
                        </button>
                      </td>
                    )}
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
