'use client';

import React, { useEffect, useState } from 'react';
import { BookOpen, Plus, ToggleLeft, ToggleRight, HelpCircle, UserPlus, Users, X } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { useAuth } from '@/components/AuthProvider';
import type { Cohort, PracticeQuestion, Profile, Subject } from '@/types/database';

interface TutorAssignment {
  id: string;
  tutor_id: string;
  cohort_id: string;
  subject_id: string | null;
  tutor?: Pick<Profile, 'id' | 'full_name' | 'email'> | null;
}

export default function ManagerSubjectsPage() {
  const { user, profile } = useAuth();
  const [cohorts, setCohorts] = useState<Cohort[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [questions, setQuestions] = useState<PracticeQuestion[]>([]);
  const [tutors, setTutors] = useState<Profile[]>([]);
  const [assignments, setAssignments] = useState<TutorAssignment[]>([]);
  const [assignSelections, setAssignSelections] = useState<Record<string, string>>({});
  const [assignmentError, setAssignmentError] = useState<string | null>(null);
  const [selectedCohort, setSelectedCohort] = useState('all');
  const [selectedSubjectForQ, setSelectedSubjectForQ] = useState('');

  const role = profile?.role;
  const canManageSubjects = role === 'super_admin' || role === 'programme_manager';
  const canAssignTutors =
    canManageSubjects || role === 'admin';

  const [newSubjName, setNewSubjName] = useState('');
  const [newSubjCode, setNewSubjCode] = useState('');
  const [newSubjCohort, setNewSubjCohort] = useState('');

  const [qForm, setQForm] = useState({
    questionText: '',
    optionA: '',
    optionB: '',
    optionC: '',
    optionD: '',
    correctOption: 'A' as 'A' | 'B' | 'C' | 'D',
    explanation: '',
    difficulty: 'medium' as 'easy' | 'medium' | 'hard',
  });

  const load = async () => {
    const supabase = createClient();
    const [cRes, sRes, qRes, tRes, aRes] = await Promise.all([
      supabase.from('cohorts').select('*').order('created_at'),
      supabase.from('subjects').select('*').order('name'),
      supabase
        .from('practice_questions')
        .select('*, subject:subjects(name)')
        .order('created_at', { ascending: false })
        .limit(50),
      supabase.from('profiles').select('*').eq('role', 'tutor').order('full_name'),
      supabase
        .from('tutor_cohorts')
        .select('id, tutor_id, cohort_id, subject_id, tutor:profiles(id, full_name, email)')
        .not('subject_id', 'is', null),
    ]);
    const cList = cRes.data ?? [];
    const sList = sRes.data ?? [];
    setCohorts(cList);
    setSubjects(sList);
    setQuestions((qRes.data as unknown as PracticeQuestion[]) ?? []);
    setTutors((tRes.data as Profile[]) ?? []);
    setAssignments((aRes.data as unknown as TutorAssignment[]) ?? []);
    if (cList.length > 0 && !newSubjCohort) setNewSubjCohort(cList[0].id);
    if (sList.length > 0 && !selectedSubjectForQ) setSelectedSubjectForQ(sList[0].id);
  };

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleAddSubject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSubjName.trim()) return;
    const supabase = createClient();
    await supabase.from('subjects').insert({
      cohort_id: newSubjCohort || null,
      name: newSubjName.trim(),
      code: newSubjCode.trim().toUpperCase() || null,
      is_active: true,
    });
    setNewSubjName('');
    setNewSubjCode('');
    load();
  };

  const toggleSubject = async (subj: Subject) => {
    const supabase = createClient();
    await supabase
      .from('subjects')
      .update({ is_active: !subj.is_active })
      .eq('id', subj.id);
    load();
  };

  const handleAddQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSubjectForQ) return;
    const supabase = createClient();
    await supabase.from('practice_questions').insert({
      subject_id: selectedSubjectForQ,
      question_text: qForm.questionText.trim(),
      option_a: qForm.optionA.trim(),
      option_b: qForm.optionB.trim(),
      option_c: qForm.optionC.trim(),
      option_d: qForm.optionD.trim(),
      correct_option: qForm.correctOption,
      explanation: qForm.explanation.trim() || null,
      difficulty: qForm.difficulty,
      created_by: user?.id ?? null,
    });
    setQForm({
      questionText: '',
      optionA: '',
      optionB: '',
      optionC: '',
      optionD: '',
      correctOption: 'A',
      explanation: '',
      difficulty: 'medium',
    });
    load();
  };

  const getSubjectAssignments = (subjectId: string) =>
    assignments.filter((a) => a.subject_id === subjectId);

  const getAvailableTutors = (subjectId: string) => {
    const assignedIds = new Set(
      getSubjectAssignments(subjectId).map((a) => a.tutor_id)
    );
    return tutors.filter((t) => !assignedIds.has(t.id));
  };

  const getSubjectCohortId = (subject: Subject) =>
    subject.cohort_id ||
    (selectedCohort !== 'all' ? selectedCohort : cohorts[0]?.id) ||
    '';

  const handleAssignTutor = async (subject: Subject) => {
    const tutorId = assignSelections[subject.id];
    if (!tutorId) return;
    const cohortId = getSubjectCohortId(subject);
    if (!cohortId) {
      setAssignmentError('Create a cohort before assigning tutors.');
      return;
    }

    const supabase = createClient();
    const { error } = await supabase.from('tutor_cohorts').insert({
      tutor_id: tutorId,
      cohort_id: cohortId,
      subject_id: subject.id,
    });

    if (error) {
      setAssignmentError(
        error.code === '23505'
          ? 'This tutor is already assigned to this subject.'
          : error.message
      );
      return;
    }

    setAssignmentError(null);
    setAssignSelections((prev) => ({ ...prev, [subject.id]: '' }));
    await load();
  };

  const handleRemoveTutor = async (assignmentId: string) => {
    const supabase = createClient();
    const { error } = await supabase
      .from('tutor_cohorts')
      .delete()
      .eq('id', assignmentId);

    if (error) {
      setAssignmentError(error.message);
      return;
    }

    setAssignmentError(null);
    await load();
  };

  const filteredSubjects =
    selectedCohort === 'all'
      ? subjects
      : subjects.filter((s) => s.cohort_id === selectedCohort);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">
            Courses, Subjects &amp; Practice Bank
          </h1>
          <p className="text-sm text-slate-500">
            Manage cohort subjects, assign one or more tutors to each subject, and add interactive CBT practice questions for students.
          </p>
        </div>
        <select
          value={selectedCohort}
          onChange={(e) => setSelectedCohort(e.target.value)}
          className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-bold text-slate-700"
        >
          <option value="all">All Cohorts</option>
          {cohorts.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </div>

      {assignmentError && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800">
          {assignmentError}
        </div>
      )}

      {/* Add Subject */}
      {canManageSubjects && (
        <form
          onSubmit={handleAddSubject}
          className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
        >
          <h2 className="mb-3 flex items-center gap-2 text-sm font-bold text-slate-900">
            <BookOpen className="h-4 w-4 text-blue-800" /> Add Course / Subject
          </h2>
          <div className="grid gap-3 sm:grid-cols-4">
            <input
              required
              placeholder="Subject Name (e.g. Further Mathematics)"
              value={newSubjName}
              onChange={(e) => setNewSubjName(e.target.value)}
              className="rounded-xl border border-slate-300 px-3.5 py-2 text-sm sm:col-span-2"
            />
            <input
              placeholder="Code (e.g. FMT)"
              value={newSubjCode}
              onChange={(e) => setNewSubjCode(e.target.value)}
              className="rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
            />
            <select
              value={newSubjCohort}
              onChange={(e) => setNewSubjCohort(e.target.value)}
              className="rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
            >
              {cohorts.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <button
            type="submit"
            className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-blue-900 px-4 py-2 text-xs font-bold text-white hover:bg-blue-800"
          >
            <Plus className="h-4 w-4" /> Add Subject
          </button>
        </form>
      )}

      {canAssignTutors && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-blue-100 bg-blue-50/60 px-4 py-3 text-xs text-blue-900">
          <span className="inline-flex items-center gap-2 font-semibold">
            <Users className="h-4 w-4" />
            Assign one or more tutors to each subject using the Assigned Tutors column.
          </span>
          {tutors.length === 0 && (
            <span className="font-bold text-amber-700">
              No tutor accounts found — create or promote tutors in Super Admin → Users &amp; Roles.
            </span>
          )}
        </div>
      )}

      {/* Subject List */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead className="bg-slate-50 text-xs font-bold uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Subject</th>
                <th className="px-4 py-3">Code</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Assigned Tutors</th>
                {canManageSubjects && <th className="px-4 py-3">Toggle</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredSubjects.map((s) => {
                const subjectAssignments = getSubjectAssignments(s.id);
                const availableTutors = getAvailableTutors(s.id);
                const selectedTutor = assignSelections[s.id] || '';

                return (
                  <tr key={s.id} className="align-top">
                    <td className="px-4 py-3 font-bold text-slate-900">{s.name}</td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-500">{s.code || '—'}</td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                          s.is_active
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-slate-200 text-slate-600'
                        }`}
                      >
                        {s.is_active ? 'Active' : 'Archived'}
                      </span>
                    </td>
                    <td className="min-w-[260px] px-4 py-3">
                      {subjectAssignments.length > 0 ? (
                        <div className="flex flex-wrap gap-1.5">
                          {subjectAssignments.map((a) => (
                            <span
                              key={a.id}
                              className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-900"
                            >
                              {a.tutor?.full_name || 'Tutor'}
                              {canAssignTutors && (
                                <button
                                  type="button"
                                  onClick={() => handleRemoveTutor(a.id)}
                                  className="text-rose-600 hover:text-rose-800"
                                  title="Remove tutor from subject"
                                >
                                  <X className="h-3 w-3" />
                                </button>
                              )}
                            </span>
                          ))}
                        </div>
                      ) : (
                        <span className="text-xs text-slate-400">No tutor assigned</span>
                      )}

                      {canAssignTutors && availableTutors.length > 0 && (
                        <div className="mt-2 flex flex-wrap items-center gap-1.5">
                          <select
                            value={selectedTutor}
                            onChange={(e) =>
                              setAssignSelections((prev) => ({
                                ...prev,
                                [s.id]: e.target.value,
                              }))
                            }
                            className="min-w-[120px] flex-1 rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs"
                          >
                            <option value="">Assign tutor…</option>
                            {availableTutors.map((t) => (
                              <option key={t.id} value={t.id}>
                                {t.full_name}
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            onClick={() => handleAssignTutor(s)}
                            disabled={!selectedTutor}
                            className="inline-flex items-center gap-1 rounded-lg bg-blue-900 px-2.5 py-1.5 text-xs font-bold text-white hover:bg-blue-800 disabled:opacity-50"
                          >
                            <UserPlus className="h-3.5 w-3.5" /> Add
                          </button>
                        </div>
                      )}
                    </td>
                    {canManageSubjects && (
                      <td className="px-4 py-3">
                        <button
                          onClick={() => toggleSubject(s)}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-blue-800 hover:underline"
                        >
                          {s.is_active ? (
                            <>
                              <ToggleRight className="h-4 w-4 text-emerald-600" /> Disable
                            </>
                          ) : (
                            <>
                              <ToggleLeft className="h-4 w-4 text-slate-400" /> Enable
                            </>
                          )}
                        </button>
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add Practice Question */}
      <form
        onSubmit={handleAddQuestion}
        className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs space-y-4"
      >
        <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
          <HelpCircle className="h-5 w-5 text-blue-800" /> Add Practice Test Question
        </h2>
        <div className="grid gap-3 sm:grid-cols-3">
          <select
            value={selectedSubjectForQ}
            onChange={(e) => setSelectedSubjectForQ(e.target.value)}
            className="rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
          >
            {subjects.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
          <select
            value={qForm.correctOption}
            onChange={(e) =>
              setQForm({ ...qForm, correctOption: e.target.value as 'A' | 'B' | 'C' | 'D' })
            }
            className="rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
          >
            <option value="A">Correct Answer: A</option>
            <option value="B">Correct Answer: B</option>
            <option value="C">Correct Answer: C</option>
            <option value="D">Correct Answer: D</option>
          </select>
          <select
            value={qForm.difficulty}
            onChange={(e) =>
              setQForm({ ...qForm, difficulty: e.target.value as 'easy' | 'medium' | 'hard' })
            }
            className="rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
          >
            <option value="easy">Easy</option>
            <option value="medium">Medium</option>
            <option value="hard">Hard</option>
          </select>
        </div>
        <textarea
          required
          rows={2}
          placeholder="Enter question..."
          value={qForm.questionText}
          onChange={(e) => setQForm({ ...qForm, questionText: e.target.value })}
          className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
        />
        <div className="grid gap-3 sm:grid-cols-2">
          <input
            required
            placeholder="Option A"
            value={qForm.optionA}
            onChange={(e) => setQForm({ ...qForm, optionA: e.target.value })}
            className="rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
          />
          <input
            required
            placeholder="Option B"
            value={qForm.optionB}
            onChange={(e) => setQForm({ ...qForm, optionB: e.target.value })}
            className="rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
          />
          <input
            required
            placeholder="Option C"
            value={qForm.optionC}
            onChange={(e) => setQForm({ ...qForm, optionC: e.target.value })}
            className="rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
          />
          <input
            required
            placeholder="Option D"
            value={qForm.optionD}
            onChange={(e) => setQForm({ ...qForm, optionD: e.target.value })}
            className="rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
          />
        </div>
        <input
          placeholder="Explanation shown after student answers (optional)"
          value={qForm.explanation}
          onChange={(e) => setQForm({ ...qForm, explanation: e.target.value })}
          className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
        />
        <button
          type="submit"
          className="rounded-xl bg-yellow-400 px-5 py-2.5 text-xs font-extrabold text-blue-950 hover:bg-yellow-300"
        >
          Save Practice Question
        </button>

        <div className="pt-2 text-xs text-slate-500">
          Total Questions in Bank: <strong>{questions.length}</strong>
        </div>
      </form>
    </div>
  );
}
