'use client';

import React, { useEffect, useState } from 'react';
import { Check, Ban, Search } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { ApprovalBadge, PerformanceBadge } from '@/components/BrandUI';
import { logAuditAction } from '@/lib/integrations';
import { useAuth } from '@/components/AuthProvider';
import type { ApprovalStatus, PerformanceIndicator, StudentRecord } from '@/types/database';

export default function ManagerStudentsPage() {
  const { user } = useAuth();
  const [students, setStudents] = useState<StudentRecord[]>([]);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);

  const loadStudents = async () => {
    const supabase = createClient();
    const { data } = await supabase
      .from('students')
      .select('*, profile:profiles(full_name, email, phone)')
      .order('created_at', { ascending: false });
    setStudents((data as unknown as StudentRecord[]) ?? []);
    setLoading(false);
  };

  useEffect(() => {
    loadStudents();
  }, []);

  const updateApproval = async (studentId: string, status: ApprovalStatus) => {
    const supabase = createClient();
    await supabase.from('students').update({ approval_status: status }).eq('id', studentId);
    if (user) {
      await logAuditAction({
        actorId: user.id,
        action: `student_approval_${status}`,
        targetTable: 'students',
        targetId: studentId,
      });
    }
    loadStudents();
  };

  const updateIndicator = async (studentId: string, indicator: PerformanceIndicator) => {
    const supabase = createClient();
    await supabase.from('students').update({ performance_status: indicator }).eq('id', studentId);
    loadStudents();
  };

  const filtered = students.filter((s) => {
    const q = query.toLowerCase();
    return (
      !q ||
      s.student_id_number.toLowerCase().includes(q) ||
      (s.profile?.full_name || '').toLowerCase().includes(q) ||
      (s.profile?.email || '').toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Student Management</h1>
          <p className="text-sm text-slate-500">
            Approve registrations, manage access, and review parent contact details.
          </p>
        </div>
        <div className="relative w-full sm:w-72">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search name, email, or ID..."
            className="w-full rounded-xl border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm"
          />
        </div>
      </div>

      {loading ? (
        <div className="h-48 animate-pulse rounded-2xl bg-slate-200" />
      ) : (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs font-bold uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Student</th>
                  <th className="px-4 py-3">ID</th>
                  <th className="px-4 py-3">Parent Contact</th>
                  <th className="px-4 py-3">Approval</th>
                  <th className="px-4 py-3">Indicator</th>
                  <th className="px-4 py-3">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <div className="font-bold text-slate-900">{s.profile?.full_name}</div>
                      <div className="text-xs text-slate-500">{s.profile?.email}</div>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs font-semibold text-blue-900">
                      {s.student_id_number}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      <div className="font-semibold text-slate-800">{s.parent_name}</div>
                      <div>{s.parent_phone}</div>
                    </td>
                    <td className="px-4 py-3">
                      <ApprovalBadge status={s.approval_status} />
                    </td>
                    <td className="px-4 py-3">
                      <select
                        value={s.performance_status}
                        onChange={(e) =>
                          updateIndicator(s.id, e.target.value as PerformanceIndicator)
                        }
                        className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-semibold"
                      >
                        <option value="green">GREEN - On Track</option>
                        <option value="amber">AMBER - Attention</option>
                        <option value="red">RED - Intervention</option>
                      </select>
                      <div className="mt-1">
                        <PerformanceBadge status={s.performance_status} />
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex gap-1.5">
                        {s.approval_status !== 'approved' && (
                          <button
                            onClick={() => updateApproval(s.id, 'approved')}
                            className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-xs font-bold text-white hover:bg-emerald-700"
                          >
                            <Check className="h-3.5 w-3.5" /> Approve
                          </button>
                        )}
                        {s.approval_status !== 'suspended' && (
                          <button
                            onClick={() => updateApproval(s.id, 'suspended')}
                            className="inline-flex items-center gap-1 rounded-lg bg-rose-100 px-2.5 py-1.5 text-xs font-bold text-rose-700 hover:bg-rose-200"
                          >
                            <Ban className="h-3.5 w-3.5" /> Suspend
                          </button>
                        )}
                      </div>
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
