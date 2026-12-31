'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Check,
  Ban,
  Search,
  UserPlus,
  CheckCircle2,
  Globe,
  BookOpen,
  Eye,
  X,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { ApprovalBadge, PerformanceBadge } from '@/components/BrandUI';
import { logAuditAction, triggerNotificationWebhook } from '@/lib/integrations';
import { useAuth } from '@/components/AuthProvider';
import type {
  ApprovalStatus,
  ExternalRegistration,
  PerformanceIndicator,
  StudentRecord,
  Subject,
} from '@/types/database';

export default function ManagerStudentsPage() {
  const { user, profile } = useAuth();
  const isOpsAdmin = profile?.role === 'admin';
  const [tab, setTab] = useState<'portal' | 'enrollments'>('portal');
  const [students, setStudents] = useState<StudentRecord[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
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

  // Course editor modal state
  const [editingStudent, setEditingStudent] = useState<StudentRecord | null>(null);
  const [selectedCourses, setSelectedCourses] = useState<string[]>([]);
  const [savingCourses, setSavingCourses] = useState(false);

  const loadStudents = async () => {
    const supabase = createClient();
    let stQuery = supabase
      .from('students')
      .select('*, profile:profiles(full_name, email, phone)')
      .order('created_at', { ascending: false });

    if (isOpsAdmin) {
      stQuery = stQuery.eq('approval_status', 'approved');
    }

    const [studRes, subjRes] = await Promise.all([
      stQuery,
      supabase.from('subjects').select('*').eq('is_active', true).order('name'),
    ]);
    setStudents((studRes.data as unknown as StudentRecord[]) ?? []);
    setSubjects(subjRes.data ?? []);
    setLoading(false);
  };

  const loadEnrollments = async () => {
    if (isOpsAdmin) return;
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
  }, [isOpsAdmin]);

  const updateApproval = async (studentId: string, status: ApprovalStatus) => {
    const supabase = createClient();
    await supabase.from('students').update({ approval_status: status }).eq('id', studentId);
    const target = students.find((s) => s.id === studentId);
    if (target?.profile?.email) {
      await triggerNotificationWebhook({
        event: 'student_status_changed',
        recipientEmail: target.profile.email,
        studentName: target.profile.full_name,
        data: { status, studentIdNumber: target.student_id_number },
      });
    }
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

  const openCourseEditor = (st: StudentRecord) => {
    setEditingStudent(st);
    setSelectedCourses(st.preferred_subjects ?? []);
  };

  const toggleCourse = (name: string) => {
    setSelectedCourses((prev) =>
      prev.includes(name) ? prev.filter((c) => c !== name) : [...prev, name]
    );
  };

  const saveStudentCourses = async () => {
    if (!editingStudent) return;
    setSavingCourses(true);
    const supabase = createClient();
    await supabase
      .from('students')
      .update({ preferred_subjects: selectedCourses })
      .eq('id', editingStudent.id);

    if (user) {
      await logAuditAction({
        actorId: user.id,
        action: 'update_student_courses',
        targetTable: 'students',
        targetId: editingStudent.id,
        details: {
          old_courses: editingStudent.preferred_subjects,
          new_courses: selectedCourses,
        },
      });
    }
    setSavingCourses(false);
    setEditingStudent(null);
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
  const uniqueSubjectNames = Array.from(new Set(subjects.map((s) => s.name)));

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Student Management</h1>
          <p className="text-sm text-slate-500">
            Approve registrations, manage enrolled courses, and inspect full student portfolios.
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
          {isOpsAdmin ? `Approved Students (${students.length})` : `Portal Students (${students.length})`}
        </button>
        {!isOpsAdmin && (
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
        )}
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
                    <th className="px-4 py-3">ID &amp; Courses</th>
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
                        <Link
                          href={`/manager/students/${s.id}`}
                          className="font-bold text-blue-900 hover:underline"
                        >
                          {s.profile?.full_name || 'Student'}
                        </Link>
                        <div className="text-xs text-slate-500">{s.profile?.email}</div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-mono text-xs font-semibold text-blue-900">
                          {s.student_id_number}
                        </div>
                        <div className="mt-1 flex flex-wrap gap-1">
                          {(s.preferred_subjects ?? []).slice(0, 4).map((subj) => (
                            <span
                              key={subj}
                              className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-700"
                            >
                              {subj}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600">
                        <div className="font-semibold text-slate-800">{s.parent_name}</div>
                        <div>{s.parent_phone}</div>
                      </td>
                      <td className="px-4 py-3">
                        <ApprovalBadge status={s.approval_status} />
                      </td>
                      <td className="px-4 py-3">
                        {!isOpsAdmin && (
                          <select
                            value={s.performance_status}
                            onChange={(e) =>
                              updateIndicator(s.id, e.target.value as PerformanceIndicator)
                            }
                            className="mb-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-semibold"
                          >
                            <option value="green">GREEN - On Track</option>
                            <option value="amber">AMBER - Attention</option>
                            <option value="red">RED - Intervention</option>
                          </select>
                        )}
                        <div>
                          <PerformanceBadge status={s.performance_status} />
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap gap-1.5">
                          <Link
                            href={`/manager/students/${s.id}`}
                            className="inline-flex items-center gap-1 rounded-lg bg-blue-900 px-2.5 py-1.5 text-xs font-bold text-white hover:bg-blue-800"
                          >
                            <Eye className="h-3.5 w-3.5" /> Profile
                          </Link>
                          {!isOpsAdmin && (
                            <>
                              <button
                                onClick={() => openCourseEditor(s)}
                                className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
                              >
                                <BookOpen className="h-3.5 w-3.5 text-blue-700" /> Courses
                              </button>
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
                            </>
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

      {/* Edit Student Courses Modal */}
      {editingStudent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-lg rounded-3xl bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h2 className="text-lg font-extrabold text-slate-900">
                  Manage Student Courses
                </h2>
                <p className="text-xs text-slate-500">
                  {editingStudent.profile?.full_name} ({editingStudent.student_id_number})
                </p>
              </div>
              <button
                onClick={() => setEditingStudent(null)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4">
              <p className="mb-3 text-xs font-semibold text-slate-600">
                Select or deselect courses for this student:
              </p>
              <div className="flex flex-wrap gap-2">
                {uniqueSubjectNames.map((name) => {
                  const active = selectedCourses.includes(name);
                  return (
                    <button
                      key={name}
                      type="button"
                      onClick={() => toggleCourse(name)}
                      className={`rounded-full border px-3.5 py-1.5 text-xs font-bold transition ${
                        active
                          ? 'border-blue-900 bg-blue-900 text-yellow-300'
                          : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      {active ? '✓ ' : '+ '}
                      {name}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="mt-6 flex justify-end gap-2">
              <button
                onClick={() => setEditingStudent(null)}
                className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-bold text-slate-700"
              >
                Cancel
              </button>
              <button
                onClick={saveStudentCourses}
                disabled={savingCourses}
                className="rounded-xl bg-yellow-400 px-5 py-2 text-xs font-extrabold text-blue-950 hover:bg-yellow-300 disabled:opacity-60"
              >
                {savingCourses ? 'Saving...' : 'Save Courses'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
