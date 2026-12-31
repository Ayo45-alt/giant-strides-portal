'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  Calendar,
  CalendarX,
  CheckCircle2,
  ExternalLink,
  FileText,
  GraduationCap,
  Trophy,
  Video,
} from 'lucide-react';
import { useAuth } from '@/components/AuthProvider';
import { createClient } from '@/lib/supabase/client';
import { EmptyState } from '@/components/BrandUI';
import type { ClassSession } from '@/types/database';
import {
  MOCK_EXAM_SESSIONS,
  PROGRAMME_ACTIVITIES,
  TIMETABLE_TIMEZONE,
  TIMETABLE_TITLE,
  WEEKLY_TIMETABLE,
  formatTime12,
  getTimetableSubjectKeys,
  normalizeSubjectName,
} from '@/lib/timetable';

interface SubjectTutorRow {
  assignment_id: string;
  cohort_id: string | null;
  subject_id: string | null;
  subject_name: string | null;
  tutor_id: string;
  tutor_name: string | null;
}

export default function TimetablePage() {
  const { student, activeCohort } = useAuth();
  const [classes, setClasses] = useState<ClassSession[]>([]);
  const [subjectTutors, setSubjectTutors] = useState<SubjectTutorRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingTutors, setLoadingTutors] = useState(true);

  const cohortId = student?.cohort_id ?? activeCohort?.id ?? null;

  useEffect(() => {
    let cancelled = false;

    const loadClasses = async () => {
      const supabase = createClient();
      const result = cohortId
        ? await supabase
            .from('classes')
            .select('*, subject:subjects(name), tutor:profiles(full_name)')
            .eq('cohort_id', cohortId)
            .order('class_date', { ascending: true })
            .order('start_time', { ascending: true })
        : { data: [] as ClassSession[] };

      if (!cancelled) {
        setClasses((result.data as ClassSession[]) ?? []);
        setLoading(false);
      }
    };

    loadClasses();
    return () => {
      cancelled = true;
    };
  }, [cohortId]);

  useEffect(() => {
    let cancelled = false;

    const loadSubjectTutors = async () => {
      setLoadingTutors(true);
      const supabase = createClient();
      const { data, error } = await supabase.rpc('get_subject_tutors', {
        p_cohort_id: cohortId,
      });

      if (cancelled) return;

      if (error) {
        console.warn('Unable to load subject tutors:', error.message);
        setSubjectTutors([]);
      } else {
        setSubjectTutors((data as SubjectTutorRow[]) ?? []);
      }
      setLoadingTutors(false);
    };

    loadSubjectTutors();
    return () => {
      cancelled = true;
    };
  }, [cohortId]);

  const tutorsBySubjectKey = useMemo(() => {
    const map = new Map<string, Set<string>>();
    subjectTutors.forEach((row) => {
      if (!row.subject_name || !row.tutor_name) return;
      const key = normalizeSubjectName(row.subject_name);
      if (!map.has(key)) map.set(key, new Set());
      map.get(key)!.add(row.tutor_name);
    });
    return map;
  }, [subjectTutors]);

  const getTutorsForSubject = (label: string): string[] => {
    const names = new Set<string>();
    getTimetableSubjectKeys(label).forEach((key) => {
      tutorsBySubjectKey.get(key)?.forEach((name) => names.add(name));
    });
    return Array.from(names).sort();
  };

  const renderTutorLine = (label: string) => {
    if (loadingTutors) return 'Loading tutors…';
    const names = getTutorsForSubject(label);
    if (names.length === 0) return 'Tutor: To be assigned';
    return `Tutor${names.length > 1 ? 's' : ''}: ${names.join(', ')}`;
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="text-xs font-bold uppercase tracking-[0.16em] text-blue-700">
            {TIMETABLE_TITLE}
          </div>
          <h1 className="mt-1 text-2xl font-extrabold text-slate-900">
            Weekly Live Class Timetable
          </h1>
          <p className="text-sm text-slate-500">
            Join live classes and access lesson resources uploaded by your tutors.
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-3 py-1.5 text-xs font-bold text-blue-800">
          <GraduationCap className="h-4 w-4" />
          {TIMETABLE_TIMEZONE}
        </span>
      </div>

      {/* Desktop Timetable */}
      <div className="hidden overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs md:block">
        <table className="w-full border-collapse text-left text-sm">
          <thead className="bg-[#002CFF] text-white">
            <tr>
              <th className="px-5 py-3.5 text-xs font-bold uppercase tracking-wider">Day</th>
              <th className="px-5 py-3.5 text-xs font-bold uppercase tracking-wider">Time</th>
              <th className="px-5 py-3.5 text-xs font-bold uppercase tracking-wider">
                Subject (Choose Your Class)
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {WEEKLY_TIMETABLE.map((day) =>
              day.slots.length === 0 ? (
                <tr key={day.day} className="bg-slate-50/70">
                  <td className="px-5 py-4 align-top font-extrabold text-slate-900">
                    <span className="inline-flex items-center gap-2">
                      <CalendarX className="h-4 w-4 text-slate-400" />
                      {day.day}
                    </span>
                  </td>
                  <td colSpan={2} className="px-5 py-4 text-sm font-medium text-slate-600">
                    {day.note || 'No live classes'}
                  </td>
                </tr>
              ) : (
                day.slots.map((slot, slotIndex) => (
                  <tr key={`${day.day}-${slot.start}`} className="align-top">
                    {slotIndex === 0 && (
                      <td
                        rowSpan={day.slots.length}
                        className="border-r border-slate-100 bg-slate-50/60 px-5 py-4 align-top font-extrabold text-slate-900"
                      >
                        <span className="inline-flex items-center gap-2">
                          <Calendar className="h-4 w-4 text-blue-700" />
                          {day.day}
                        </span>
                      </td>
                    )}
                    <td className="whitespace-nowrap border-r border-slate-100 px-5 py-4 align-top font-bold text-slate-900">
                      {formatTime12(slot.start)} – {formatTime12(slot.end)}
                    </td>
                    <td className="px-5 py-4">
                      <div className="flex flex-wrap gap-2">
                        {slot.subjects.map((label) => (
                          <div
                            key={label}
                            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2"
                          >
                            <div className="text-sm font-bold text-slate-900">{label}</div>
                            <div className="mt-0.5 text-[11px] font-medium text-slate-500">
                              {renderTutorLine(label)}
                            </div>
                          </div>
                        ))}
                      </div>
                    </td>
                  </tr>
                ))
              )
            )}
          </tbody>
        </table>
      </div>

      {/* Mobile Timetable */}
      <div className="space-y-3 md:hidden">
        {WEEKLY_TIMETABLE.map((day) => (
          <div
            key={day.day}
            className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2 font-extrabold text-slate-900">
                {day.slots.length === 0 ? (
                  <CalendarX className="h-4 w-4 text-slate-400" />
                ) : (
                  <Calendar className="h-4 w-4 text-blue-700" />
                )}
                {day.day}
              </span>
              {day.slots.length === 0 && (
                <span className="text-xs font-semibold text-slate-500">No live classes</span>
              )}
            </div>
            {day.slots.length === 0 ? (
              <p className="mt-2 text-sm text-slate-600">{day.note}</p>
            ) : (
              <div className="mt-3 space-y-3">
                {day.slots.map((slot) => (
                  <div key={slot.start} className="rounded-xl bg-slate-50 p-3">
                    <div className="text-xs font-bold text-blue-800">
                      {formatTime12(slot.start)} – {formatTime12(slot.end)}
                    </div>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {slot.subjects.map((label) => (
                        <div
                          key={label}
                          className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5"
                        >
                          <div className="text-xs font-bold text-slate-900">{label}</div>
                          <div className="mt-0.5 text-[10px] font-medium text-slate-500">
                            {renderTutorLine(label)}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Mock Exams & Programme Activities */}
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <h2 className="flex items-center gap-2 text-sm font-extrabold text-slate-900">
            <Trophy className="h-4 w-4 text-amber-500" /> Weekly Mock Examinations
          </h2>
          <div className="mt-3 flex flex-wrap gap-2">
            {MOCK_EXAM_SESSIONS.map((session) => (
              <span
                key={session.day}
                className="rounded-xl bg-blue-50 px-3 py-2 text-xs font-bold text-blue-900"
              >
                {session.day}: {formatTime12(session.time)}
              </span>
            ))}
          </div>
          <p className="mt-2 text-xs text-slate-500">
            Mock exam links are shared by your programme manager.
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-2">
          <h2 className="flex items-center gap-2 text-sm font-extrabold text-slate-900">
            <CheckCircle2 className="h-4 w-4 text-emerald-600" /> Other Programme Activities
          </h2>
          <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
            {PROGRAMME_ACTIVITIES.map((activity) => (
              <div
                key={activity}
                className="rounded-xl border border-slate-100 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700"
              >
                {activity}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Scheduled dated classes & meeting links */}
      <div className="space-y-3">
        <div>
          <h2 className="text-base font-extrabold text-slate-900">
            Scheduled Sessions & Meeting Links
          </h2>
          <p className="text-xs text-slate-500">
            Live meeting links and lesson materials uploaded by your tutors.
          </p>
        </div>

        {loading ? (
          <div className="grid gap-4 md:grid-cols-2">
            {[1, 2].map((n) => (
              <div key={n} className="h-36 animate-pulse rounded-2xl bg-slate-200" />
            ))}
          </div>
        ) : classes.length === 0 ? (
          <EmptyState
            icon={<Calendar className="h-6 w-6" />}
            title="No scheduled sessions yet"
            description="Meeting links for the weekly timetable will appear here once scheduled by your Programme Manager."
          />
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {classes.map((cls) => (
              <div
                key={cls.id}
                className={`rounded-2xl border bg-white p-5 shadow-xs ${
                  cls.is_cancelled ? 'border-rose-200 opacity-70' : 'border-slate-200'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded-lg bg-blue-50 px-2.5 py-1 text-xs font-bold text-blue-800">
                    {cls.subject?.name || 'General Session'}
                  </span>
                  <span className="text-xs font-semibold text-slate-500">
                    {cls.class_date} • {cls.start_time.slice(0, 5)}–{cls.end_time.slice(0, 5)}
                  </span>
                </div>

                <h3 className="mt-3 text-lg font-bold text-slate-900">
                  {cls.title}
                  {cls.is_cancelled && (
                    <span className="ml-2 rounded bg-rose-100 px-2 py-0.5 text-xs text-rose-700">
                      Cancelled
                    </span>
                  )}
                </h3>
                {cls.description && (
                  <p className="mt-1 text-sm text-slate-600">{cls.description}</p>
                )}
                <p className="mt-2 text-xs text-slate-500">
                  Tutor: <span className="font-semibold text-slate-700">{cls.tutor?.full_name || 'TBA'}</span>
                </p>

                <div className="mt-4 flex flex-wrap gap-2">
                  {cls.meeting_link && !cls.is_cancelled && (
                    <a
                      href={cls.meeting_link}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-xl bg-blue-900 px-4 py-2 text-xs font-bold text-white hover:bg-blue-800"
                    >
                      <Video className="h-4 w-4" />
                      Join {cls.meeting_platform || 'Class'}
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  )}
                  {cls.resources_url && (
                    <a
                      href={cls.resources_url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      <FileText className="h-4 w-4" />
                      Lesson Materials
                    </a>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
