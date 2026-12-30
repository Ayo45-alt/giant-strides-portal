'use client';

import React, { useEffect, useState } from 'react';
import { Users, Calendar, Award, Plus, Trash2 } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import type {
  AttendanceRecord,
  ClassSession,
  Cohort,
  Profile,
  StudentRecord,
  Subject,
} from '@/types/database';

interface TutorCohortLink {
  id: string;
  tutor_id: string;
  cohort_id: string;
  subject_id: string | null;
  cohort?: Cohort;
  subject?: Subject;
}

export default function ManagerTutorsPage() {
  const [tutors, setTutors] = useState<Profile[]>([]);
  const [cohorts, setCohorts] = useState<Cohort[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [links, setLinks] = useState<TutorCohortLink[]>([]);
  const [classes, setClasses] = useState<ClassSession[]>([]);
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);
  const [students, setStudents] = useState<StudentRecord[]>([]);
  const [cohortFilter, setCohortFilter] = useState('all');
  const [loading, setLoading] = useState(true);

  const [assignTutorId, setAssignTutorId] = useState('');
  const [assignCohortId, setAssignCohortId] = useState('');
  const [assignSubjectId, setAssignSubjectId] = useState('');

  const load = async () => {
    const supabase = createClient();
    const [tRes, cRes, sRes, lRes, clRes, attRes, stRes] = await Promise.all([
      supabase.from('profiles').select('*').eq('role', 'tutor').order('full_name'),
      supabase.from('cohorts').select('*').order('created_at'),
      supabase.from('subjects').select('*').eq('is_active', true).order('name'),
      supabase.from('tutor_cohorts').select('*, cohort:cohorts(name), subject:subjects(name)'),
      supabase.from('classes').select('*'),
      supabase.from('attendance').select('*'),
      supabase.from('students').select('id, cohort_id, accountability_score'),
    ]);

    const tList = tRes.data ?? [];
    const cList = cRes.data ?? [];
    setTutors(tList);
    setCohorts(cList);
    setSubjects(sRes.data ?? []);
    setLinks((lRes.data as unknown as TutorCohortLink[]) ?? []);
    setClasses(clRes.data ?? []);
    setAttendance(attRes.data ?? []);
    setStudents((stRes.data as unknown as StudentRecord[]) ?? []);

    if (tList.length > 0 && !assignTutorId) setAssignTutorId(tList[0].id);
    if (cList.length > 0 && !assignCohortId) setAssignCohortId(cList[0].id);
    setLoading(false);
  };

  useEffect(() => {
    load();
  }, []);

  const handleAssign = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assignTutorId || !assignCohortId) return;
    const supabase = createClient();
    await supabase.from('tutor_cohorts').insert({
      tutor_id: assignTutorId,
      cohort_id: assignCohortId,
      subject_id: assignSubjectId || null,
    });
    load();
  };

  const removeLink = async (id: string) => {
    const supabase = createClient();
    await supabase.from('tutor_cohorts').delete().eq('id', id);
    load();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">
            Tutor Portfolios &amp; Performance
          </h1>
          <p className="text-sm text-slate-500">
            Evaluate tutor delivery, class attendance, and student accountability per cohort or across all cohorts.
          </p>
        </div>
        <select
          value={cohortFilter}
          onChange={(e) => setCohortFilter(e.target.value)}
          className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-slate-800"
        >
          <option value="all">All Cohorts (Cross-Cohort View)</option>
          {cohorts.map((c) => (
            <option key={c.id} value={c.id}>
              Cohort: {c.name}
            </option>
          ))}
        </select>
      </div>

      {/* Assign Tutor to Cohort / Subject */}
      {tutors.length > 0 && (
        <form
          onSubmit={handleAssign}
          className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
        >
          <h2 className="mb-3 text-sm font-bold text-slate-900">
            Assign Tutor to Cohort &amp; Subject
          </h2>
          <div className="grid gap-3 sm:grid-cols-4">
            <select
              value={assignTutorId}
              onChange={(e) => setAssignTutorId(e.target.value)}
              className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
            >
              {tutors.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.full_name}
                </option>
              ))}
            </select>
            <select
              value={assignCohortId}
              onChange={(e) => setAssignCohortId(e.target.value)}
              className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
            >
              {cohorts.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <select
              value={assignSubjectId}
              onChange={(e) => setAssignSubjectId(e.target.value)}
              className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
            >
              <option value="">All Subjects in Cohort</option>
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-blue-900 px-4 py-2 text-xs font-bold text-white hover:bg-blue-800"
            >
              <Plus className="h-4 w-4" /> Assign
            </button>
          </div>
        </form>
      )}

      {loading ? (
        <div className="h-48 animate-pulse rounded-2xl bg-slate-200" />
      ) : tutors.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
          No tutor accounts yet. Promote a user to <strong>Tutor</strong> in Super Admin → Users &amp; Roles.
        </div>
      ) : (
        <div className="grid gap-5 md:grid-cols-2">
          {tutors.map((tutor) => {
            const tutorLinks = links.filter(
              (l) =>
                l.tutor_id === tutor.id &&
                (cohortFilter === 'all' ? true : l.cohort_id === cohortFilter)
            );
            const tutorClasses = classes.filter(
              (c) =>
                c.tutor_id === tutor.id &&
                !c.is_cancelled &&
                (cohortFilter === 'all' ? true : c.cohort_id === cohortFilter)
            );
            const classIds = new Set(tutorClasses.map((c) => c.id));
            const tutorAttendance = attendance.filter((a) => classIds.has(a.class_id));
            const presentCount = tutorAttendance.filter(
              (a) => a.status === 'present' || a.status === 'late'
            ).length;
            const attendanceRate =
              tutorAttendance.length > 0
                ? Math.round((presentCount / tutorAttendance.length) * 100)
                : 0;

            const assignedCohortIds = new Set(tutorLinks.map((l) => l.cohort_id));
            const cohortStudents = students.filter((s) =>
              s.cohort_id ? assignedCohortIds.has(s.cohort_id) : false
            );
            const avgStudentAccountability =
              cohortStudents.length > 0
                ? Math.round(
                    (cohortStudents.reduce((a, b) => a + Number(b.accountability_score || 0), 0) /
                      cohortStudents.length) *
                      10
                  ) / 10
                : 0;

            return (
              <div
                key={tutor.id}
                className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs"
              >
                <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-4">
                  <div>
                    <h2 className="text-lg font-extrabold text-slate-900">{tutor.full_name}</h2>
                    <p className="text-xs text-slate-500">
                      {tutor.email} {tutor.phone ? `• ${tutor.phone}` : ''}
                    </p>
                  </div>
                  <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-bold text-blue-900">
                    {cohortFilter === 'all' ? 'Cross-Cohort' : 'Cohort Scoped'}
                  </span>
                </div>

                {/* Performance Metrics */}
                <div className="mt-4 grid grid-cols-3 gap-3">
                  <div className="rounded-xl bg-slate-50 p-3 text-center">
                    <Calendar className="mx-auto h-4 w-4 text-blue-800" />
                    <div className="mt-1 text-lg font-extrabold text-slate-900">
                      {tutorClasses.length}
                    </div>
                    <div className="text-[11px] text-slate-500">Classes</div>
                  </div>
                  <div className="rounded-xl bg-slate-50 p-3 text-center">
                    <Users className="mx-auto h-4 w-4 text-emerald-700" />
                    <div className="mt-1 text-lg font-extrabold text-slate-900">
                      {attendanceRate}%
                    </div>
                    <div className="text-[11px] text-slate-500">Attendance</div>
                  </div>
                  <div className="rounded-xl bg-slate-50 p-3 text-center">
                    <Award className="mx-auto h-4 w-4 text-amber-500" />
                    <div className="mt-1 text-lg font-extrabold text-slate-900">
                      {avgStudentAccountability}%
                    </div>
                    <div className="text-[11px] text-slate-500">Cohort Avg</div>
                  </div>
                </div>

                {/* Cohort & Subject Assignments */}
                <div className="mt-4">
                  <div className="mb-2 text-xs font-bold uppercase text-slate-400">
                    Assigned Portfolios
                  </div>
                  {tutorLinks.length === 0 ? (
                    <p className="text-xs text-slate-500">No cohort assignments in this view.</p>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      {tutorLinks.map((l) => (
                        <span
                          key={l.id}
                          className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-900"
                        >
                          {l.cohort?.name}
                          {l.subject?.name ? ` • ${l.subject.name}` : ' • All Subjects'}
                          <button
                            onClick={() => removeLink(l.id)}
                            className="text-rose-600 hover:text-rose-800"
                            title="Remove assignment"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
