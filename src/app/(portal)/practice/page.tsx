'use client';

import React, { useEffect, useState } from 'react';
import {
  Sparkles,
  CheckCircle2,
  XCircle,
  Trophy,
  ArrowRight,
  Play,
  Flame,
  Target,
  RotateCcw,
  Zap,
  Clock,
} from 'lucide-react';
import { useAuth } from '@/components/AuthProvider';
import { createClient } from '@/lib/supabase/client';
import { evaluateRewards, getScholarLevel, PORTAL_BADGES } from '@/lib/goals';
import { computeStreak } from '@/lib/accountability';
import type { DailySubmission, PracticeQuestion, Subject } from '@/types/database';

type DifficultyMode = 'adaptive' | 'easy' | 'medium' | 'hard' | 'mistakes';

export default function PracticeTestPage() {
  const { student } = useAuth();
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [selectedSubjectId, setSelectedSubjectId] = useState('');
  const [mode, setMode] = useState<DifficultyMode>('adaptive');
  const [questions, setQuestions] = useState<PracticeQuestion[]>([]);
  const [answers, setAnswers] = useState<Record<string, 'A' | 'B' | 'C' | 'D'>>({});
  const [started, setStarted] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [allSubmissions, setAllSubmissions] = useState<DailySubmission[]>([]);
  const [mistakeIds, setMistakeIds] = useState<string[]>([]);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    try {
      const saved = localStorage.getItem('gs_mistake_vault');
      if (saved) setMistakeIds(JSON.parse(saved));
    } catch {
      // ignore storage errors
    }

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
        .select('*, subject:subjects(name)')
        .eq('student_id', student.id)
        .then(({ data }) => setAllSubmissions(data ?? []));
    }
  }, [student]);

  useEffect(() => {
    if (!started || submitted) return;
    const timer = setInterval(() => setElapsedSec((s) => s + 1), 1000);
    return () => clearInterval(timer);
  }, [started, submitted]);

  // Compute subject average to auto-select Adaptive Difficulty Tier
  const subjectSubs = allSubmissions.filter((s) => s.subject_id === selectedSubjectId);
  const subjectAvg =
    subjectSubs.length > 0
      ? Math.round(
          subjectSubs.reduce((acc, s) => acc + Number(s.percentage), 0) / subjectSubs.length
        )
      : 0;

  const recommendedDifficulty: 'easy' | 'medium' | 'hard' =
    subjectAvg >= 80 ? 'hard' : subjectAvg >= 60 ? 'medium' : 'easy';

  // Projected UTME /400 score from recent subject averages
  const recentAvgPct =
    allSubmissions.length > 0
      ? allSubmissions.slice(-12).reduce((a, b) => a + Number(b.percentage), 0) /
        Math.min(12, allSubmissions.length)
      : 0;
  const projectedUtme = Math.round((recentAvgPct / 100) * 400);
  const utmeGap = Math.max(0, 320 - projectedUtme);

  const startPractice = async (customQuestions?: PracticeQuestion[]) => {
    if (customQuestions) {
      setQuestions(customQuestions);
      setAnswers({});
      setElapsedSec(0);
      setSubmitted(false);
      setStarted(true);
      return;
    }

    const supabase = createClient();
    let query = supabase
      .from('practice_questions')
      .select('*')
      .eq('is_active', true);

    if (mode === 'mistakes') {
      if (mistakeIds.length === 0) {
        setQuestions([]);
        setStarted(true);
        setSubmitted(false);
        return;
      }
      query = query.in('id', mistakeIds).limit(20);
    } else {
      query = query.eq('subject_id', selectedSubjectId);
      const targetDiff = mode === 'adaptive' ? recommendedDifficulty : mode;
      const { data: diffData } = await query.eq('difficulty', targetDiff).limit(20);
      if (diffData && diffData.length > 0) {
        setQuestions(diffData as PracticeQuestion[]);
        setAnswers({});
        setElapsedSec(0);
        setSubmitted(false);
        setStarted(true);
        return;
      }
      // Fallback to all active questions for this subject if specific tier has none yet
      const { data: fallbackData } = await supabase
        .from('practice_questions')
        .select('*')
        .eq('subject_id', selectedSubjectId)
        .eq('is_active', true)
        .limit(20);
      setQuestions((fallbackData as PracticeQuestion[]) ?? []);
      setAnswers({});
      setElapsedSec(0);
      setSubmitted(false);
      setStarted(true);
      return;
    }

    const { data } = await query;
    setQuestions((data as PracticeQuestion[]) ?? []);
    setAnswers({});
    setElapsedSec(0);
    setSubmitted(false);
    setStarted(true);
  };

  const handleFinish = async () => {
    if (!student || questions.length === 0) return;
    setSaving(true);
    const correctCount = questions.filter((q) => answers[q.id] === q.correct_option).length;
    const todayDate = new Date().toISOString().split('T')[0];

    // Update Mistake Vault: add newly missed, remove newly mastered
    const missedNow = questions.filter((q) => answers[q.id] !== q.correct_option).map((q) => q.id);
    const masteredNow = new Set(
      questions.filter((q) => answers[q.id] === q.correct_option).map((q) => q.id)
    );
    const updatedVault = Array.from(
      new Set([...mistakeIds.filter((id) => !masteredNow.has(id)), ...missedNow])
    );
    setMistakeIds(updatedVault);
    try {
      localStorage.setItem('gs_mistake_vault', JSON.stringify(updatedVault));
    } catch {
      // ignore
    }

    const supabase = createClient();
    const { data: inserted } = await supabase
      .from('daily_submissions')
      .insert({
        student_id: student.id,
        cohort_id: student.cohort_id,
        subject_id: questions[0]?.subject_id || selectedSubjectId,
        practice_date: todayDate,
        score_obtained: correctCount,
        total_questions: questions.length,
        time_spent_minutes: Math.max(1, Math.round(elapsedSec / 60)),
        practice_source: `Giant Strides ${mode === 'mistakes' ? 'Mistake Rematch' : 'Adaptive Arena'}`,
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

  const retryMissedOnly = () => {
    const missed = questions.filter((q) => answers[q.id] !== q.correct_option);
    if (missed.length > 0) startPractice(missed);
  };

  const { currentStreak } = computeStreak(allSubmissions);
  const rewards = evaluateRewards({ submissions: allSubmissions, currentStreak });
  const levelInfo = getScholarLevel(rewards.xp);
  const correctCount = questions.filter((q) => answers[q.id] === q.correct_option).length;
  const pct = questions.length > 0 ? Math.round((correctCount / questions.length) * 100) : 0;
  const secPerQuestion =
    questions.length > 0 ? Math.round(elapsedSec / questions.length) : 0;

  return (
    <div className="space-y-6">
      {/* UTME 320+ Path & Gamified Level Banner */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500">
              <Trophy className="h-4 w-4 text-yellow-500" /> Level {levelInfo.level} • {levelInfo.title}
            </div>
            <h1 className="mt-1 text-2xl font-extrabold text-slate-900">UTME Mastery Arena</h1>
            <p className="mt-1 max-w-md text-sm text-slate-500">
              Adaptive difficulty levels up with you—master easy rounds, unlock 320+ boss questions, and clear mistakes for bonus XP.
            </p>
          </div>
          <div className="flex gap-3">
            <div className="rounded-2xl border border-blue-100 bg-blue-50 px-4 py-3 text-right">
              <div className="flex items-center justify-end gap-1 text-[11px] text-slate-500">
                <Target className="h-3.5 w-3.5 text-emerald-600" /> Projected UTME
              </div>
              <div className="text-xl font-extrabold text-slate-900">
                {projectedUtme} <span className="text-xs font-normal text-slate-400">/ 400</span>
              </div>
              <div className="text-[10px] font-semibold text-amber-600">
                {utmeGap === 0 ? '320+ Target Reached!' : `${utmeGap} pts to 320 target`}
              </div>
            </div>
            <div className="rounded-2xl border border-blue-100 bg-blue-50 px-4 py-3 text-right">
              <div className="text-[11px] text-slate-500">Total XP</div>
              <div className="text-xl font-extrabold text-[#002CFF]">{rewards.xp} XP</div>
              <div className="text-[10px] text-slate-500">{mistakeIds.length} in Mistake Vault</div>
            </div>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          {PORTAL_BADGES.map((b) => {
            const unlocked = rewards.badges.includes(b.id);
            return (
              <span
                key={b.id}
                title={b.description}
                className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-semibold ${
                  unlocked
                    ? 'bg-yellow-400 text-slate-950'
                    : 'border border-slate-200 bg-slate-50 text-slate-400'
                }`}
              >
                <Sparkles className="h-3 w-3" /> {b.label}
              </span>
            );
          })}
        </div>
      </div>

      {!started ? (
        <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8 space-y-5">
          <div>
            <h2 className="text-lg font-bold text-slate-900">Choose Your Challenge</h2>
            <p className="mt-1 text-sm text-slate-500">
              Recommended tier for this subject:{' '}
              <span className="font-bold uppercase text-blue-800">{recommendedDifficulty}</span>{' '}
              (based on your {subjectAvg}% average).
            </p>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <select
              value={selectedSubjectId}
              onChange={(e) => setSelectedSubjectId(e.target.value)}
              disabled={mode === 'mistakes'}
              className="rounded-xl border border-slate-300 px-4 py-3 text-sm font-semibold disabled:opacity-50"
            >
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>

            <select
              value={mode}
              onChange={(e) => setMode(e.target.value as DifficultyMode)}
              className="rounded-xl border border-slate-300 px-4 py-3 text-sm font-semibold"
            >
              <option value="adaptive">Adaptive Ladder (Auto: {recommendedDifficulty.toUpperCase()})</option>
              <option value="easy">Tier 1: Warm-Up (Easy)</option>
              <option value="medium">Tier 2: UTME Standard (Medium)</option>
              <option value="hard">Tier 3: 320+ Boss Mode (Hard)</option>
              <option value="mistakes">Mistake Rematch ({mistakeIds.length} queued)</option>
            </select>
          </div>

          <button
            onClick={() => startPractice()}
            className="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-[#002CFF] px-6 py-4 text-sm font-bold text-white hover:bg-[#0033E0] sm:w-auto"
          >
            <Play className="h-4 w-4" /> Launch Practice Arena
          </button>
        </div>
      ) : questions.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
          <p className="text-sm font-semibold text-slate-700">
            {mode === 'mistakes'
              ? 'Your Mistake Vault is empty! Every missed question you get wrong will appear here for a rematch.'
              : 'No practice questions have been added for this subject yet.'}
          </p>
          <button
            onClick={() => setStarted(false)}
            className="mt-4 rounded-xl bg-[#002CFF] px-4 py-2 text-xs font-bold text-white"
          >
            Back to Arena Setup
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Live Pacing & Progress Bar */}
          {!submitted && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-blue-100 bg-blue-50 px-4 py-3 text-xs font-bold text-blue-900">
              <span className="flex items-center gap-1.5">
                <Zap className="h-4 w-4 text-amber-500" />
                Answered {Object.keys(answers).length} / {questions.length}
              </span>
              <span className="flex items-center gap-1.5">
                <Clock className="h-4 w-4 text-blue-700" />
                Elapsed: {Math.floor(elapsedSec / 60)}m {elapsedSec % 60}s (Target: &lt;45s/question)
              </span>
            </div>
          )}

          {submitted && (
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5 text-emerald-950">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 text-lg font-extrabold">
                    <Flame className="h-5 w-5 text-orange-500" />
                    Score Auto-Logged: {correctCount} / {questions.length} ({pct}%)
                  </div>
                  <p className="mt-1 text-xs">
                    Pacing: {secPerQuestion}s per question •{' '}
                    {pct >= 80
                      ? 'Elite 320+ pace! Higher difficulty unlocked.'
                      : 'Review explanations below and hit Retry Missed Questions to lock in mastery.'}
                  </p>
                </div>
                {correctCount < questions.length && (
                  <button
                    onClick={retryMissedOnly}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-amber-400 px-4 py-2 text-xs font-extrabold text-slate-950 hover:bg-amber-300"
                  >
                    <RotateCcw className="h-3.5 w-3.5" /> Retry Missed Questions
                  </button>
                )}
              </div>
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
                      if (isCorrect)
                        cls = 'border-emerald-500 bg-emerald-50 text-emerald-900 font-bold';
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
                        {submitted && isCorrect && (
                          <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                        )}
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
              className="w-full rounded-2xl bg-[#002CFF] py-3.5 text-sm font-bold text-white hover:bg-[#0033E0]"
            >
              Back to Arena Setup
            </button>
          )}
        </div>
      )}
    </div>
  );
}
