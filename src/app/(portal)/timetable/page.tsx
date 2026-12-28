'use client';

import React, { useEffect, useState } from 'react';
import { Calendar, ExternalLink, FileText, Video } from 'lucide-react';
import { useAuth } from '@/components/AuthProvider';
import { createClient } from '@/lib/supabase/client';
import { EmptyState } from '@/components/BrandUI';
import type { ClassSession } from '@/types/database';

export default function TimetablePage() {
  const { student } = useAuth();
  const [classes, setClasses] = useState<ClassSession[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!student?.cohort_id) {
      setLoading(false);
      return;
    }
    const supabase = createClient();
    supabase
      .from('classes')
      .select('*, subject:subjects(name), tutor:profiles(full_name)')
      .eq('cohort_id', student.cohort_id)
      .order('class_date', { ascending: true })
      .order('start_time', { ascending: true })
      .then(({ data }) => {
        setClasses(data ?? []);
        setLoading(false);
      });
  }, [student]);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">Weekly Class Timetable</h1>
        <p className="text-sm text-slate-500">
          Join live classes and access lesson resources uploaded by your tutors.
        </p>
      </div>

      {loading ? (
        <div className="h-48 animate-pulse rounded-2xl bg-slate-200" />
      ) : classes.length === 0 ? (
        <EmptyState
          icon={<Calendar className="h-6 w-6" />}
          title="No classes scheduled yet"
          description="Upcoming live classes and meeting links will appear here once scheduled by your Programme Manager."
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
  );
}
