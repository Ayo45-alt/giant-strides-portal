'use client';

import React, { useEffect, useState } from 'react';
import { Check, Ban, Search, UserPlus, CheckCircle2, Globe } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { ApprovalBadge, PerformanceBadge } from '@/components/BrandUI';
import { logAuditAction, triggerNotificationWebhook } from '@/lib/integrations';
import { useAuth } from '@/components/AuthProvider';
import type {
  ApprovalStatus,
  ExternalRegistration,
  PerformanceIndicator,
  StudentRecord,
} from '@/types/database';

export default function ManagerStudentsPage() {
  const { user } = useAuth();
  const [tab, setTab] = useState<'portal' | 'enrollments'>('portal');
  const [students, setStudents] = useState<StudentRecord[]>([]);
  const [enrollments, setEnrollments] = useState<ExternalRegistration[]>([]);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [provisioningId, setProvisioningId] = useState<string | null>(null);
  const [provisionedResult, setProvisionedResult] = useState<{
    studentIdNumber: string;
    tempPassword: string;
    email: string;
    fullName: string;
  } | null>(null);

  const loadStudents = async () => {
    const supabase = createClient();
    const { data } = await supabase
      .from('students')
      .select('*, profile:profiles(full_name, email, phone)')
      .order('created_at', { ascending: false });
    setStudents((data as unknown as StudentRecord[]) ?? []);
    setLoading(false);
  };

  const loadEnrollments = async () => {
    try {
      const res = await fetch('/api/manager/enrollments');
      if (res.ok) {
        const data = await res.json();
        setEnrollments(data.registrations ?? []);
      }
    } catch {
      // ignore if external table not present
    }
  };

  useEffect(() => {
    loadStudents();
    loadEnrollments();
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

  const handleProvision = async (regId: string) => {
    setProvisioningId(regId);
    setProvisionedResult(null);
    try {
      const res = await fetch('/api/manager/enrollments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ registrationId: regId }),
      });
      const data = await res.json();
      if (!res.ok) {
        alert(data.error || 'Could not provision account');
        return;
      }

      await triggerNotificationWebhook({
        event: 'student_registered',
        recipientEmail: data.email,
        recipientPhone: data.phone,
        studentName: data.fullName,
        data: {
          studentIdNumber: data.studentIdNumber,
          tempPassword: data.tempPassword,
          parentEmail: data.parentEmail,
          parentPhone: data.parentPhone,
        },
      });

      setProvisionedResult(data);
      loadStudents();
      loadEnrollments();
    } finally {
      setProvisioningId(null);
    }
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

  const pendingEnrollmentsCount = enrollments.filter((e) => !e.provisioned).length;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Student Management</h1>
          <p className="text-sm text-slate-500">
            Approve registrations, provision website enrollments, and monitor status.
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

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        <button
          onClick={() => setTab('portal')}
          className={`rounded-xl px-4 py-2 text-xs font-bold transition ${
            tab === 'portal'
              ? 'bg-blue-900 text-white'
              : 'bg-white text-slate-600 hover:bg-slate-100'
          }`}
        >
          Portal Students ({students.length})
        </button>
        <button
          onClick={() => setTab('enrollments')}
          className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition ${
            tab === 'enrollments'
              ? 'bg-blue-900 text-white'
              : 'bg-white text-slate-600 hover:bg-slate-100'
          }`}
        >
          <Globe className="h-3.5 w-3.5" />
          Website Enrollments
          {pendingEnrollmentsCount > 0 && (
            <span className="rounded-full bg-yellow-400 px-2 py-0.5 text-[10px] font-extrabold text-blue-950">
              {pendingEnrollmentsCount} new
            </span>
          )}
        </button>
      </div>

      {provisionedResult && (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
          <div className="flex items-center gap-2 font-bold">
            <CheckCircle2 className="h-5 w-5 text-emerald-600" />
            Portal Account Created for {provisionedResult.fullName}
          </div>
          <p className="mt-1 text-xs">
            Student ID: <strong>{provisionedResult.studentIdNumber}</strong> • Email:{' '}
            <strong>{provisionedResult.email}</strong> • Temporary Password:{' '}
            <code className="rounded bg-white px-1.5 py-0.5 font-bold">
              {provisionedResult.tempPassword}
            </code>
          </p>
        </div>
      )}

      {tab === 'portal' ? (
        loading ? (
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
        )
      ) : (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
          {enrollments.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              No website enrollments found in <code className="font-mono">registrations</code>.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-xs font-bold uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Applicant</th>
                    <th className="px-4 py-3">Subjects &amp; Course</th>
                    <th className="px-4 py-3">Guardian</th>
                    <th className="px-4 py-3">Portal Status</th>
                    <th className="px-4 py-3">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {enrollments.map((reg) => (
                    <tr key={reg.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3">
                        <div className="font-bold text-slate-900">{reg.student_full_name}</div>
                        <div className="text-xs text-slate-500">
                          {reg.student_email} • {reg.student_phone || '—'}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-700">
                        <div className="font-semibold">{reg.intended_course || '—'}</div>
                        <div className="text-slate-500">
                          {[
                            reg.utme_subject_1,
                            reg.utme_subject_2,
                            reg.utme_subject_3,
                            reg.utme_subject_4,
                          ]
                            .filter(Boolean)
                            .join(', ')}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600">
                        <div className="font-semibold text-slate-800">
                          {reg.guardian_full_name || '—'}
                        </div>
                        <div>{reg.guardian_phone || reg.guardian_email || ''}</div>
                      </td>
                      <td className="px-4 py-3">
                        {reg.provisioned ? (
                          <span className="inline-flex rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-bold text-emerald-800">
                            Active in Portal
                          </span>
                        ) : (
                          <span className="inline-flex rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-bold text-amber-800">
                            Pending Provisioning
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        {!reg.provisioned && (
                          <button
                            onClick={() => handleProvision(reg.id)}
                            disabled={provisioningId === reg.id}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-yellow-400 px-3 py-1.5 text-xs font-extrabold text-blue-950 hover:bg-yellow-300 disabled:opacity-60"
                          >
                            <UserPlus className="h-3.5 w-3.5" />
                            {provisioningId === reg.id
                              ? 'Provisioning...'
                              : 'Approve & Create Account'}
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
