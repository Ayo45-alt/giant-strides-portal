'use client';

import React, { useEffect, useState } from 'react';
import { Calendar, Plus, Video } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { useAuth } from '@/components/AuthProvider';
import { triggerNotificationWebhook } from '@/lib/integrations';
import type { ClassSession, Cohort, Profile, Subject } from '@/types/database';

export default function ManagerClassesPage() {
  const { user } = useAuth();
  const [classes, setClasses] = useState<ClassSession[]>([]);
  const [cohorts, setCohorts] = useState<Cohort[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [tutors, setTutors] = useState<Profile[]>([]);
  const [showForm, setShowForm] = useState(false);

  const [form, setForm] = useState({
    cohortId: '',
    subjectId: '',
    tutorId: '',
    title: '',
    classDate: new Date().toISOString().split('T')[0],
    startTime: '16:00',
    endTime: '17:30',
    meetingPlatform: 'Zoom',
    meetingLink: '',
    resourcesUrl: '',
  });

  const loadData = async () => {
    const supabase = createClient();
    const [cRes, cohRes, subRes, tutRes] = await Promise.all([
      supabase
        .from('classes')
        .select('*, subject:subjects(name), tutor:profiles(full_name)')
        .order('class_date', { ascending: false }),
      supabase.from('cohorts').select('*').eq('is_active', true),
      supabase.from('subjects').select('*').eq('is_active', true),
      supabase.from('profiles').select('*').eq('role', 'tutor'),
    ]);
    setClasses(cRes.data ?? []);
    const cohList = cohRes.data ?? [];
    setCohorts(cohList);
    setSubjects(subRes.data ?? []);
    setTutors(tutRes.data ?? []);
    if (cohList.length > 0 && !form.cohortId) {
      setForm((p) => ({ ...p, cohortId: cohList[0].id }));
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const supabase = createClient();
    await supabase.from('classes').insert({
      cohort_id: form.cohortId,
      subject_id: form.subjectId || null,
      tutor_id: form.tutorId || null,
      title: form.title,
      class_date: form.classDate,
      start_time: form.startTime,
      end_time: form.endTime,
      meeting_platform: form.meetingPlatform,
      meeting_link: form.meetingLink,
      resources_url: form.resourcesUrl || null,
      created_by: user?.id ?? null,
    });

    await triggerNotificationWebhook({
      event: 'class_scheduled',
      cohortId: form.cohortId,
      data: {
        title: form.title,
        date: form.classDate,
        startTime: form.startTime,
        meetingLink: form.meetingLink,
      },
    });

    setShowForm(false);
    setForm((p) => ({ ...p, title: '', meetingLink: '', resourcesUrl: '' }));
    loadData();
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Class Scheduling</h1>
          <p className="text-sm text-slate-500">
            Schedule weekly classes, assign tutors, and distribute meeting links.
          </p>
        </div>
        <button
          onClick={() => setShowForm(!showForm)}
          className="inline-flex items-center gap-1.5 rounded-xl bg-blue-900 px-4 py-2.5 text-xs font-bold text-white hover:bg-blue-800"
        >
          <Plus className="h-4 w-4" /> Schedule Class
        </button>
      </div>

      {showForm && (
        <form
          onSubmit={handleCreate}
          className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs space-y-4"
        >
          <h2 className="font-bold text-slate-900">New Weekly Class</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <input
              required
              placeholder="Class Title (e.g. Algebra & Quadratics)"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              className="rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm sm:col-span-2"
            />
            <select
              value={form.cohortId}
              onChange={(e) => setForm({ ...form, cohortId: e.target.value })}
              className="rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
            >
              {cohorts.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <select
              value={form.subjectId}
              onChange={(e) => setForm({ ...form, subjectId: e.target.value })}
              className="rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
            >
              <option value="">Select Subject</option>
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
            <input
              type="date"
              required
              value={form.classDate}
              onChange={(e) => setForm({ ...form, classDate: e.target.value })}
              className="rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="time"
                required
                value={form.startTime}
                onChange={(e) => setForm({ ...form, startTime: e.target.value })}
                className="rounded-xl border border-slate-300 px-3 py-2.5 text-sm"
              />
              <input
                type="time"
                required
                value={form.endTime}
                onChange={(e) => setForm({ ...form, endTime: e.target.value })}
                className="rounded-xl border border-slate-300 px-3 py-2.5 text-sm"
              />
            </div>
            <select
              value={form.tutorId}
              onChange={(e) => setForm({ ...form, tutorId: e.target.value })}
              className="rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
            >
              <option value="">Assign Tutor (Optional)</option>
              {tutors.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.full_name}
                </option>
              ))}
            </select>
            <input
              placeholder="Meeting Link (Zoom / Google Meet)"
              value={form.meetingLink}
              onChange={(e) => setForm({ ...form, meetingLink: e.target.value })}
              className="rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
            />
          </div>
          <button
            type="submit"
            className="rounded-xl bg-yellow-400 px-5 py-2.5 text-xs font-extrabold text-blue-950 hover:bg-yellow-300"
          >
            Save &amp; Notify Students
          </button>
        </form>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        {classes.map((cls) => (
          <div key={cls.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <div className="flex items-center justify-between text-xs font-bold text-blue-800">
              <span>{cls.subject?.name || 'General'}</span>
              <span className="text-slate-500">
                <Calendar className="mr-1 inline h-3.5 w-3.5" />
                {cls.class_date} ({cls.start_time.slice(0, 5)}–{cls.end_time.slice(0, 5)})
              </span>
            </div>
            <h3 className="mt-2 font-bold text-slate-900">{cls.title}</h3>
            <p className="mt-1 text-xs text-slate-500">
              Tutor: {cls.tutor?.full_name || 'Unassigned'}
            </p>
            {cls.meeting_link && (
              <a
                href={cls.meeting_link}
                target="_blank"
                rel="noreferrer"
                className="mt-3 inline-flex items-center gap-1.5 text-xs font-bold text-blue-700 hover:underline"
              >
                <Video className="h-3.5 w-3.5" /> {cls.meeting_link}
              </a>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
