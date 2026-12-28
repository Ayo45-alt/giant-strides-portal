'use client';

import React, { useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { PerformanceBadge } from '@/components/BrandUI';
import type { StudentRecord } from '@/types/database';

export default function TutorStudentsPage() {
  const [students, setStudents] = useState<StudentRecord[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const supabase = createClient();
    supabase
      .from('students')
      .select('*, profile:profiles(full_name)')
      .eq('approval_status', 'approved')
      .order('accountability_score', { ascending: true })
      .then(({ data }) => {
        setStudents((data as unknown as StudentRecord[]) ?? []);
        setLoading(false);
      });
  }, []);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">Assigned Students</h1>
        <p className="text-sm text-slate-500">
          Monitor student consistency and identify learners needing academic support.
        </p>
      </div>

      {loading ? (
        <div className="h-48 animate-pulse rounded-2xl bg-slate-200" />
      ) : (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs font-bold uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Student</th>
                <th className="px-4 py-3">ID</th>
                <th className="px-4 py-3">Streak</th>
                <th className="px-4 py-3">Accountability</th>
                <th className="px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {students.map((s) => (
                <tr key={s.id}>
                  <td className="px-4 py-3 font-bold text-slate-900">{s.profile?.full_name}</td>
                  <td className="px-4 py-3 font-mono text-xs">{s.student_id_number}</td>
                  <td className="px-4 py-3">{s.current_streak} days</td>
                  <td className="px-4 py-3 font-bold text-blue-900">{s.accountability_score}%</td>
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
  );
}
