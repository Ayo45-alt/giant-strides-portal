'use client';

import React, { useEffect, useState } from 'react';
import { CheckSquare } from 'lucide-react';
import { useAuth } from '@/components/AuthProvider';
import { createClient } from '@/lib/supabase/client';
import type { AttendanceStatus, ClassSession, StudentRecord } from '@/types/database';

export default function TutorClassesPage() {
  const { user } = useAuth();
  const [classes, setClasses] = useState<ClassSession[]>([]);
  const [selectedClassId, setSelectedClassId] = useState('');
  const [students, setStudents] = useState<StudentRecord[]>([]);
  const [attendanceMap, setAttendanceMap] = useState<Record<string, AttendanceStatus>>({});

  useEffect(() => {
    if (!user) return;
    const supabase = createClient();
    supabase
      .from('classes')
      .select('*, subject:subjects(name)')
      .order('class_date', { ascending: false })
      .then(({ data }) => {
        const list = data ?? [];
        setClasses(list);
        if (list.length > 0) setSelectedClassId(list[0].id);
      });
  }, [user]);

  useEffect(() => {
    if (!selectedClassId) return;
    const cls = classes.find((c) => c.id === selectedClassId);
    if (!cls) return;
    const supabase = createClient();
    Promise.all([
      supabase
        .from('students')
        .select('*, profile:profiles(full_name)')
        .eq('cohort_id', cls.cohort_id)
        .eq('approval_status', 'approved'),
      supabase.from('attendance').select('*').eq('class_id', selectedClassId),
    ]).then(([sRes, aRes]) => {
      setStudents((sRes.data as unknown as StudentRecord[]) ?? []);
      const map: Record<string, AttendanceStatus> = {};
      (aRes.data ?? []).forEach((a) => {
        map[a.student_id] = a.status;
      });
      setAttendanceMap(map);
    });
  }, [selectedClassId, classes]);

  const markAttendance = async (studentId: string, status: AttendanceStatus) => {
    if (!selectedClassId) return;
    const supabase = createClient();
    await supabase.from('attendance').upsert(
      {
        class_id: selectedClassId,
        student_id: studentId,
        status,
        recorded_by: user?.id ?? null,
      },
      { onConflict: 'class_id,student_id' }
    );
    setAttendanceMap((prev) => ({ ...prev, [studentId]: status }));
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">Class Attendance</h1>
        <p className="text-sm text-slate-500">Select a class session to record student attendance.</p>
      </div>

      <select
        value={selectedClassId}
        onChange={(e) => setSelectedClassId(e.target.value)}
        className="w-full max-w-md rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold"
      >
        {classes.map((c) => (
          <option key={c.id} value={c.id}>
            {c.class_date} — {c.title}
          </option>
        ))}
      </select>

      <div className="rounded-2xl border border-slate-200 bg-white shadow-xs">
        <div className="divide-y divide-slate-100">
          {students.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              No approved students in this cohort yet.
            </div>
          ) : (
            students.map((st) => (
              <div
                key={st.id}
                className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5"
              >
                <div>
                  <div className="font-bold text-slate-900">{st.profile?.full_name}</div>
                  <div className="text-xs text-slate-500">{st.student_id_number}</div>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {(['present', 'late', 'absent', 'excused'] as AttendanceStatus[]).map((status) => {
                    const active = attendanceMap[st.id] === status;
                    return (
                      <button
                        key={status}
                        onClick={() => markAttendance(st.id, status)}
                        className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-bold capitalize transition ${
                          active
                            ? 'bg-blue-900 text-yellow-300'
                            : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                        }`}
                      >
                        {active && <CheckSquare className="h-3.5 w-3.5" />}
                        {status}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
