'use client';

import React, { useState } from 'react';
import { User, CheckCircle2 } from 'lucide-react';
import { useAuth } from '@/components/AuthProvider';
import { createClient } from '@/lib/supabase/client';

export default function ProfilePage() {
  const { profile, student, refreshSession } = useAuth();
  const [phone, setPhone] = useState(profile?.phone || '');
  const [intendedCourse, setIntendedCourse] = useState(student?.intended_course || '');
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    setSaving(true);
    setSaved(false);

    const supabase = createClient();
    await supabase.from('profiles').update({ phone }).eq('id', profile.id);
    if (student) {
      await supabase
        .from('students')
        .update({ intended_course: intendedCourse })
        .eq('id', student.id);
    }
    await refreshSession();
    setSaving(false);
    setSaved(true);
  };

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">My Profile</h1>
        <p className="text-sm text-slate-500">
          View your student identification and keep your contact details up to date.
        </p>
      </div>

      <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
        <div className="flex items-center gap-4 border-b border-slate-100 pb-6">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-900 text-yellow-400">
            <User className="h-7 w-7" />
          </div>
          <div>
            <h2 className="text-lg font-extrabold text-slate-900">
              {profile?.full_name || 'Student'}
            </h2>
            <p className="text-sm text-slate-500">
              {student?.student_id_number || 'ID Pending'} • {profile?.email}
            </p>
          </div>
        </div>

        {saved && (
          <div className="mt-4 flex items-center gap-2 rounded-xl bg-emerald-50 p-3 text-sm font-medium text-emerald-800">
            <CheckCircle2 className="h-4 w-4 text-emerald-600" /> Profile updated!
          </div>
        )}

        <form onSubmit={handleSave} className="mt-6 space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-bold uppercase text-slate-500">
                Phone / WhatsApp
              </label>
              <input
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold uppercase text-slate-500">
                Intended Course
              </label>
              <input
                value={intendedCourse}
                onChange={(e) => setIntendedCourse(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
              />
            </div>
          </div>

          {student && (
            <div className="rounded-2xl bg-slate-50 p-4 text-sm">
              <div className="font-bold text-slate-800">Parent / Guardian On File</div>
              <div className="mt-1 text-slate-600">
                {student.parent_name} • {student.parent_phone} • {student.parent_email}
              </div>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {student.preferred_subjects.map((s) => (
                  <span
                    key={s}
                    className="rounded-full bg-blue-100 px-2.5 py-0.5 text-xs font-semibold text-blue-800"
                  >
                    {s}
                  </span>
                ))}
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={saving}
            className="rounded-xl bg-blue-900 px-6 py-3 text-sm font-bold text-white hover:bg-blue-800 disabled:opacity-60"
          >
            {saving ? 'Saving...' : 'Save Changes'}
          </button>
        </form>
      </div>
    </div>
  );
}
