'use client';

import React, { useEffect, useState } from 'react';
import { Plus, Award } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { useAuth } from '@/components/AuthProvider';
import { triggerNotificationWebhook } from '@/lib/integrations';
import type { Assessment, Cohort, StudentRecord } from '@/types/database';

export default function ManagerAssessmentsPage() {
  const { user } = useAuth();
  const [assessments, setAssessments] = useState<Assessment[]>([]);
  const [cohorts, setCohorts] = useState<Cohort[]>([]);
  const [students, setStudents] = useState<StudentRecord[]>([]);
  const [showCreate, setShowCreate] = useState(false);
  const [selectedAssessmentId, setSelectedAssessmentId] = useState('');
  const [scoreStudentId, setScoreStudentId] = useState('');
  const [scoreValue, setScoreValue] = useState('');
  const [remarks, setRemarks] = useState('');

  const [form, setForm] = useState({
    cohortId: '',
    title: '',
    assessmentDate: new Date().toISOString().split('T')[0],
    platformName: 'Exam Guide',
    platformLink: '',
    maxScore: '400',
  });

  const load = async () => {
    const supabase = createClient();
    const [aRes, cRes, sRes] = await Promise.all([
      supabase.from('assessments').select('*').order('assessment_date', { ascending: false }),
      supabase.from('cohorts').select('*').eq('is_active', true),
      supabase.from('students').select('*, profile:profiles(full_name)').eq('approval_status', 'approved'),
    ]);
    const aList = aRes.data ?? [];
    setAssessments(aList);
    const cList = cRes.data ?? [];
    setCohorts(cList);
    setStudents((sRes.data as unknown as StudentRecord[]) ?? []);
    if (cList.length > 0 && !form.cohortId) setForm((p) => ({ ...p, cohortId: cList[0].id }));
    if (aList.length > 0 && !selectedAssessmentId) setSelectedAssessmentId(aList[0].id);
  };

  useEffect(() => {
    load();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const supabase = createClient();
    await supabase.from('assessments').insert({
      cohort_id: form.cohortId,
      title: form.title,
      assessment_date: form.assessmentDate,
      platform_name: form.platformName,
      platform_link: form.platformLink || null,
      max_score: Number(form.maxScore) || 400,
      is_published: true,
      created_by: user?.id ?? null,
    });
    await triggerNotificationWebhook({
      event: 'assessment_published',
      cohortId: form.cohortId,
      data: {
        title: form.title,
        date: form.assessmentDate,
        platformName: form.platformName,
        platformLink: form.platformLink,
      },
    });
    setShowCreate(false);
    setForm((p) => ({ ...p, title: '', platformLink: '' }));
    load();
  };

  const handleRecordScore = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedAssessmentId || !scoreStudentId) return;
    const assessment = assessments.find((a) => a.id === selectedAssessmentId);
    const supabase = createClient();
    await supabase.from('assessment_results').upsert({
      assessment_id: selectedAssessmentId,
      student_id: scoreStudentId,
      total_score: Number(scoreValue),
      max_score: assessment?.max_score ?? 400,
      remarks: remarks || null,
    });
    setScoreValue('');
    setRemarks('');
    alert('Mock score recorded!');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Weekly Mock Assessments</h1>
          <p className="text-sm text-slate-500">
            Create weekly mocks, link Exam Guide CBT tests, and record student scores.
          </p>
        </div>
        <button
          onClick={() => setShowCreate(!showCreate)}
          className="inline-flex items-center gap-1.5 rounded-xl bg-blue-900 px-4 py-2.5 text-xs font-bold text-white hover:bg-blue-800"
        >
          <Plus className="h-4 w-4" /> Create Assessment
        </button>
      </div>

      {showCreate && (
        <form
          onSubmit={handleCreate}
          className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs space-y-4"
        >
          <h2 className="font-bold text-slate-900">New Mock Assessment</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <input
              required
              placeholder="Title (e.g. Week 4 Full UTME Mock)"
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
            <input
              type="date"
              required
              value={form.assessmentDate}
              onChange={(e) => setForm({ ...form, assessmentDate: e.target.value })}
              className="rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
            />
            <input
              placeholder="Platform (e.g. Exam Guide)"
              value={form.platformName}
              onChange={(e) => setForm({ ...form, platformName: e.target.value })}
              className="rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
            />
            <input
              type="number"
              placeholder="Max Score (400)"
              value={form.maxScore}
              onChange={(e) => setForm({ ...form, maxScore: e.target.value })}
              className="rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
            />
          </div>
          <button
            type="submit"
            className="rounded-xl bg-yellow-400 px-5 py-2.5 text-xs font-extrabold text-blue-950"
          >
            Publish Assessment
          </button>
        </form>
      )}

      {/* Manual Result Entry */}
      {assessments.length > 0 && (
        <form
          onSubmit={handleRecordScore}
          className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs space-y-4"
        >
          <h2 className="flex items-center gap-2 font-bold text-slate-900">
            <Award className="h-5 w-5 text-blue-800" /> Record Mock Result
          </h2>
          <div className="grid gap-3 sm:grid-cols-4">
            <select
              value={selectedAssessmentId}
              onChange={(e) => setSelectedAssessmentId(e.target.value)}
              className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
            >
              {assessments.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.title}
                </option>
              ))}
            </select>
            <select
              required
              value={scoreStudentId}
              onChange={(e) => setScoreStudentId(e.target.value)}
              className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
            >
              <option value="">Select Student</option>
              {students.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.profile?.full_name} ({s.student_id_number})
                </option>
              ))}
            </select>
            <input
              type="number"
              required
              placeholder="Score (e.g. 285)"
              value={scoreValue}
              onChange={(e) => setScoreValue(e.target.value)}
              className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              placeholder="Remarks (Optional)"
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <button
            type="submit"
            className="rounded-xl bg-blue-900 px-5 py-2 text-xs font-bold text-white hover:bg-blue-800"
          >
            Save Student Result
          </button>
        </form>
      )}
    </div>
  );
}
