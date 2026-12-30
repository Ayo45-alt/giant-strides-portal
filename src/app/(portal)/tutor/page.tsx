'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Calendar, Users, ArrowRight } from 'lucide-react';
import { useAuth } from '@/components/AuthProvider';
import { createClient } from '@/lib/supabase/client';
import type { ClassSession } from '@/types/database';

export default function TutorHomePage() {
  const { user, profile } = useAuth();
  const [classes, setClasses] = useState<ClassSession[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) {
      setLoading(false);
      return;
    }
    const supabase = createClient();
    supabase
      .from('classes')
      .select('*, subject:subjects(name)')
      .eq('tutor_id', user.id)
      .order('class_date', { ascending: true })
      .limit(6)
      .then(({ data }) => {
        setClasses(data ?? []);
        setLoading(false);
      });
  }, [user]);

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-7">
        <div className="text-xs font-bold uppercase tracking-[0.16em] text-slate-500">Tutor Dashboard</div>
        <h1 className="mt-2 text-2xl font-extrabold text-slate-900">
          Welcome, {profile?.full_name || 'Tutor'}
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          View your assigned classes, record attendance, and monitor assigned students.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Link
          href="/tutor/classes"
          className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-xs hover:border-blue-300"
        >
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-blue-800">
              <Calendar className="h-6 w-6" />
            </div>
            <div>
              <div className="font-bold text-slate-900">Classes &amp; Attendance</div>
              <div className="text-xs text-slate-500">Mark Present, Absent, Late, or Excused</div>
            </div>
          </div>
          <ArrowRight className="h-5 w-5 text-slate-400" />
        </Link>

        <Link
          href="/tutor/students"
          className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-xs hover:border-blue-300"
        >
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-yellow-100 text-yellow-800">
              <Users className="h-6 w-6" />
            </div>
            <div>
              <div className="font-bold text-slate-900">Assigned Students</div>
              <div className="text-xs text-slate-500">View academic progress &amp; feedback</div>
            </div>
          </div>
          <ArrowRight className="h-5 w-5 text-slate-400" />
        </Link>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
        <h2 className="mb-4 text-base font-bold text-slate-900">Your Upcoming Sessions</h2>
        {loading ? (
          <div className="h-24 animate-pulse rounded-xl bg-slate-100" />
        ) : classes.length === 0 ? (
          <p className="text-sm text-slate-500">No classes assigned to you yet.</p>
        ) : (
          <div className="space-y-3">
            {classes.map((c) => (
              <div
                key={c.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 p-4"
              >
                <div>
                  <div className="font-bold text-slate-900">{c.title}</div>
                  <div className="text-xs text-slate-500">
                    {c.subject?.name || 'Subject'} • {c.class_date} ({c.start_time.slice(0, 5)}–
                    {c.end_time.slice(0, 5)})
                  </div>
                </div>
                <Link
                  href="/tutor/classes"
                  className="rounded-lg bg-blue-900 px-3 py-1.5 text-xs font-bold text-white"
                >
                  Record Attendance
                </Link>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
