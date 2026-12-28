'use client';

import React, { useEffect, useState } from 'react';
import { Sparkles, CheckCircle2, XCircle, Trophy, ArrowRight, Play } from 'lucide-react';
import { useAuth } from '@/components/AuthProvider';
import { createClient } from '@/lib/supabase/client';
import { evaluateRewards, getScholarLevel, PORTAL_BADGES } from '@/lib/goals';
import { computeStreak } from '@/lib/accountability';
import type { DailySubmission, PracticeQuestion, Subject } from '@/types/database';

export default function PracticeTestPage() {
  const { student } = useAuth();
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [selectedSubjectId, setSelectedSubjectId] = useState('');
  const [questions, setQuestions] = useState<PracticeQuestion[]>([]);
  const [answers, setAnswers] = useState<Record<string, 'A' | 'B' | 'C' | 'D'>>({});
  const [started, setStarted] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [allSubmissions, setAllSubmissions] = useState<DailySubmission[]>([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const supabase = createClient();
    supabase
      .from('subjects')
      .select('*')
      .eq('is_active', true)
      .order('name')
      .then(({ data }) => {
        if (data && data.length > 0) {
          setSubjects(data);
          setSelectedSubjectId(data[0].id);
        }
      });

    if (student) {
      supabase
        .from('daily_submissions')
        .select('*')
        .eq('student_id', student.id)
        .then(({ data }) => setAllSubmissions(data ?? []));
    }
  }, [student]);

  const startPractice = async () => {
    const supabase = createClient();
    const { data } = await supabase
      .from('practice_questions')
      .select('*')
      .eq('subject_id', selectedSubjectId)
      .eq('is_active', true)
      .limit(20);

    setQuestions((data as PracticeQuestion[]) ?? []);
    setAnswers({});
    setSubmitted(false);
    setStarted(true);
  };

  const handleFinish = async () => {
    if (!student || questions.length === 0) return;
    setSaving(true);
    const correctCount = questions.filter((q) => answers[q.id] === q.correct_option).length;
    const todayDate = new Date().toISOString().split('T')[0];

    const supabase = createClient();
    const { data: inserted } = await supabase
      .from('daily_submissions')
      .insert({
        student_id: student.id,
        cohort_id: student.cohort_id,
        subject_id: selectedSubjectId,
        practice_date: todayDate,
        score_obtained: correctCount,
        total_questions: questions.length,
        practice_source: 'Giant Strides Built-In Practice',
      })
      .select('*')
      .single();

    if (inserted) {
      const updatedSubs = [...allSubmissions, inserted as DailySubmission];
      setAllSubmissions(updatedSubs);
      const { currentStreak } = computeStreak(updatedSubs);
      const rewards = evaluateRewards({ submissions: updatedSubs, currentStreak });

      await supabase.from('student_goals').upsert(
        {
          student_id: student.id,
          xp_points: rewards.xp,
          badges: rewards.badges,
        },
        { onConflict: 'student_id' }
      );
    }

    setSubmitted(true);
    setSaving(false);
  };

  const { currentStreak } = computeStreak(allSubmissions);
  const rewards = evaluateRewards({ submissions: allSubmissions, currentStreak });
  const levelInfo = getScholarLevel(rewards.xp);
  const correctCount = questions.filter((q) => answers[q.id] === q.correct_option).length;
  const pct = questions.length > 0 ? Math.round((correctCount / questions.length) * 100) : 0;

  return (
    <div className="space-y-6">
      {/* Level & Rewards Banner */}
      <div className="rounded-3xl bg-gradient-to-r from-[#060D1F] to-blue-950 p-6 text-white shadow-md">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-amber-300">
              <Trophy className="h-4 w-4" /> Level {levelInfo.level} • {levelInfo.title}
            </div>
            <h1 className="mt-1 text-2xl font-extrabold">Subject Practice &amp; Daily Goals</h1>
            <p className="mt-1 text-xs text-slate-300">
              Complete built-in practice tests to auto-log your daily score, earn XP, and unlock badges.
            </p>
          </div>
          <div className="rounded-2xl border border-white/10 bg-white/10 px-5 py-3 text-right">
            <div className="text-xs text-slate-300">Total XP</div>
            <div className="text-2xl font-extrabold text-amber-300">{rewards.xp} XP</div>
          </div>
        </div>

        {/* Unlocked Badges */}
        <div className="mt-4 flex flex-wrap gap-2">
          {PORTAL_BADGES.map((b) => {
            const unlocked = rewards.badges.includes(b.id);
            return (
              <span
                key={b.id}
                title={b.description}
                className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-semibold ${
                  unlocked
                    ? 'bg-amber-400 text-slate-950'
                    : 'border border-white/15 bg-white/5 text-slate-400'
                }`}
              >
                <Sparkles className="h-3 w-3" /> {b.label}
              </span>
            );
          })}
        </div>
      </div>

      {!started ? (
        <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
          <h2 className="text-lg font-bold text-slate-900">Start a Practice Session</h2>
          <p className="mt-1 text-sm text-slate-500">
            Choose a subject below. Your score is automatically graded and logged to your daily accountability record.
          </p>
          <div className="mt-5 flex flex-col gap-3 sm:flex-row">
            <select
              value={selectedSubjectId}
              onChange={(e) => setSelectedSubjectId(e.target.value)}
              className="flex-1 rounded-xl border border-slate-300 px-4 py-3 text-sm font-semibold"
            >
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
            <button
              onClick={startPractice}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-900 px-6 py-3 text-sm font-bold text-white hover:bg-blue-800"
            >
              <Play className="h-4 w-4" /> Start Practice
            </button>
          </div>
        </div>
      ) : questions.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
          <p className="text-sm font-semibold text-slate-700">
            No practice questions have been added for this subject yet.
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Try English Language or Mathematics, or ask your Tutor/Programme Manager to add questions.
          </p>
          <button
            onClick={() => setStarted(false)}
            className="mt-4 rounded-xl bg-blue-900 px-4 py-2 text-xs font-bold text-white"
          >
            Choose Another Subject
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {submitted && (
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5 text-emerald-950">
              <div className="text-lg font-extrabold">
                Score Auto-Logged: {correctCount} / {questions.length} ({pct}%)
              </div>
              <p className="mt-1 text-xs">
                Review the step-by-step explanations below to improve on every missed question.
              </p>
            </div>
          )}

          {questions.map((q, idx) => {
            const chosen = answers[q.id];
            const opts: Array<{ key: 'A' | 'B' | 'C' | 'D'; text: string }> = [
              { key: 'A', text: q.option_a },
              { key: 'B', text: q.option_b },
              { key: 'C', text: q.option_c },
              { key: 'D', text: q.option_d },
            ];
            return (
              <div key={q.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
                <div className="text-xs font-bold uppercase text-blue-800">
                  Question {idx + 1} • {q.difficulty}
                </div>
                <p className="mt-2 text-sm font-semibold text-slate-900">{q.question_text}</p>
                <div className="mt-3 grid gap-2 sm:grid-cols-2">
                  {opts.map((opt) => {
                    const isSelected = chosen === opt.key;
                    const isCorrect = q.correct_option === opt.key;
                    let cls = 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50';
                    if (submitted) {
                      if (isCorrect) cls = 'border-emerald-500 bg-emerald-50 text-emerald-900 font-bold';
                      else if (isSelected) cls = 'border-rose-400 bg-rose-50 text-rose-800';
                    } else if (isSelected) {
                      cls = 'border-blue-800 bg-blue-50 text-blue-950 font-bold';
                    }
                    return (
                      <button
                        key={opt.key}
                        type="button"
                        disabled={submitted}
                        onClick={() => setAnswers((p) => ({ ...p, [q.id]: opt.key }))}
                        className={`flex items-center justify-between rounded-xl border px-3.5 py-2.5 text-left text-xs transition ${cls}`}
                      >
                        <span>
                          <strong>{opt.key}.</strong> {opt.text}
                        </span>
                        {submitted && isCorrect && <CheckCircle2 className="h-4 w-4 text-emerald-600" />}
                        {submitted && isSelected && !isCorrect && (
                          <XCircle className="h-4 w-4 text-rose-600" />
                        )}
                      </button>
                    );
                  })}
                </div>
                {submitted && q.explanation && (
                  <p className="mt-3 rounded-xl bg-slate-50 p-3 text-xs text-slate-600">
                    <strong>Explanation:</strong> {q.explanation}
                  </p>
                )}
              </div>
            );
          })}

          {!submitted ? (
            <button
              onClick={handleFinish}
              disabled={saving}
              className="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-yellow-400 py-4 text-sm font-extrabold text-blue-950 shadow-sm hover:bg-yellow-300"
            >
              {saving ? 'Grading & Logging Score...' : 'Submit Practice & Log Daily Score'}
              <ArrowRight className="h-4 w-4" />
            </button>
          ) : (
            <button
              onClick={() => setStarted(false)}
              className="w-full rounded-2xl bg-blue-900 py-3.5 text-sm font-bold text-white hover:bg-blue-800"
            >
              Start Another Subject Practice
            </button>
          )}
        </div>
      )}
    </div>
  );
}
