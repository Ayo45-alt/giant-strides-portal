'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  CheckCircle2,
  AlertTriangle,
  Upload,
  Sparkles,
  ArrowRight,
  Clock,
} from 'lucide-react';
import { useAuth } from '@/components/AuthProvider';
import { createClient } from '@/lib/supabase/client';
import { triggerNotificationWebhook } from '@/lib/integrations';
import type { Subject } from '@/types/database';

export default function SubmitScorePage() {
  const { student, profile, activeCohort } = useAuth();
  const router = useRouter();
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [todayExistingSubjects, setTodayExistingSubjects] = useState<string[]>([]);
  const [subjectId, setSubjectId] = useState('');
  const [scoreObtained, setScoreObtained] = useState('');
  const [totalQuestions, setTotalQuestions] = useState('40');
  const [timeSpent, setTimeSpent] = useState('60');
  const [todayMinutes, setTodayMinutes] = useState(0);
  const [practiceSource, setPracticeSource] = useState('Exam Guide');
  const [screenshotFile, setScreenshotFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submittedRecord, setSubmittedRecord] = useState<{
    subjectName: string;
    score: number;
    total: number;
    percentage: number;
  } | null>(null);

  const todayDate = new Date().toISOString().split('T')[0];

  useEffect(() => {
    if (!student) return;
    const supabase = createClient();

    supabase
      .from('subjects')
      .select('*')
      .eq('is_active', true)
      .order('name')
      .then(({ data }) => {
        if (data && data.length > 0) {
          setSubjects(data);
          setSubjectId(data[0].id);
        }
      });

    supabase
      .from('daily_submissions')
      .select('subject_id, time_spent_minutes')
      .eq('student_id', student.id)
      .eq('practice_date', todayDate)
      .then(({ data }) => {
        if (data) {
          setTodayExistingSubjects(data.map((d) => d.subject_id));
          setTodayMinutes(
            data.reduce((sum, d) => sum + Number(d.time_spent_minutes || 0), 0)
          );
        }
      });
  }, [student, todayDate]);

  const numericScore = Number(scoreObtained);
  const numericTotal = Number(totalQuestions);
  const livePercentage =
    numericTotal > 0 && !Number.isNaN(numericScore) && numericScore >= 0
      ? Math.min(100, Math.round((numericScore / numericTotal) * 1000) / 10)
      : null;

  const isDuplicateSubjectToday = todayExistingSubjects.includes(subjectId);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!student) {
      setError('Student profile not found.');
      return;
    }
    if (numericScore < 0 || numericScore > numericTotal) {
      setError('Score obtained cannot exceed total questions attempted.');
      return;
    }
    if (activeCohort?.require_screenshot && !screenshotFile) {
      setError('A result screenshot is required by your cohort verification policy.');
      return;
    }

    setSubmitting(true);
    try {
      const supabase = createClient();
      let screenshotUrl: string | null = null;

      if (screenshotFile) {
        const ext = screenshotFile.name.split('.').pop() || 'png';
        const path = `${student.id}/${todayDate}-${Date.now()}.${ext}`;
        const { error: uploadErr } = await supabase.storage
          .from('score-screenshots')
          .upload(path, screenshotFile);
        if (!uploadErr) {
          const { data: urlData } = supabase.storage
            .from('score-screenshots')
            .getPublicUrl(path);
          screenshotUrl = urlData.publicUrl;
        }
      }

      const { error: insertErr } = await supabase.from('daily_submissions').insert({
        student_id: student.id,
        cohort_id: student.cohort_id,
        subject_id: subjectId,
        practice_date: todayDate,
        score_obtained: numericScore,
        total_questions: numericTotal,
        time_spent_minutes: timeSpent ? Number(timeSpent) : null,
        practice_source: practiceSource.trim() || 'JAMB CBT Practice',
        screenshot_url: screenshotUrl,
      });

      if (insertErr) throw insertErr;

      const selectedSubj = subjects.find((s) => s.id === subjectId);

      await triggerNotificationWebhook({
        event: 'daily_score_submitted',
        recipientEmail: profile?.email,
        studentName: profile?.full_name,
        cohortId: student.cohort_id ?? undefined,
        data: {
          subject: selectedSubj?.name,
          score: numericScore,
          total: numericTotal,
          percentage: livePercentage,
          date: todayDate,
        },
      });

      setSubmittedRecord({
        subjectName: selectedSubj?.name || 'Subject',
        score: numericScore,
        total: numericTotal,
        percentage: livePercentage ?? 0,
      });
      setTodayExistingSubjects((prev) => [...prev, subjectId]);
      setTodayMinutes((prev) => prev + Number(timeSpent || 0));
      setScoreObtained('');
      setTimeSpent('60');
      setScreenshotFile(null);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Could not submit score. Ensure your subscription is active.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (submittedRecord) {
    return (
      <div className="mx-auto max-w-lg rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-sm">
        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
          <CheckCircle2 className="h-8 w-8" />
        </div>
        <h1 className="text-2xl font-extrabold text-slate-900">Daily Score Logged!</h1>
        <p className="mt-1 text-sm text-slate-500">
          {submittedRecord.subjectName} • {todayDate}
        </p>

        <div className="my-6 rounded-2xl border border-blue-100 bg-blue-50 p-5">
          <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Calculated Percentage
          </div>
          <div className="mt-1 text-4xl font-extrabold text-[#002CFF]">
            {submittedRecord.percentage}%
          </div>
          <div className="mt-1 text-sm text-slate-600">
            {submittedRecord.score} out of {submittedRecord.total} questions
          </div>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row">
          <button
            onClick={() => setSubmittedRecord(null)}
            className="flex-1 rounded-xl bg-yellow-400 py-3 text-sm font-bold text-blue-950 hover:bg-yellow-300"
          >
            Submit Another Subject
          </button>
          <button
            onClick={() => router.push('/dashboard')}
            className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-blue-900 py-3 text-sm font-bold text-white hover:bg-blue-800"
          >
            Back to Dashboard <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-xl">
      <div className="mb-4 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Submit Daily Score</h1>
          <p className="text-sm text-slate-500">
            Quick 1-minute check-in for <span className="font-semibold text-blue-800">{todayDate}</span>
          </p>
        </div>
        <div className="hidden items-center gap-1.5 rounded-full bg-blue-50 px-3 py-1 text-xs font-bold text-blue-800 sm:flex">
          <Clock className="h-3.5 w-3.5" /> &lt; 60 sec
        </div>
      </div>

      <div className="mb-4 rounded-2xl border border-blue-200 bg-blue-50 p-4">
        <div className="flex items-center justify-between text-xs font-bold text-blue-950">
          <span>Daily Exam Guide Target: 4 Hours (240 mins)</span>
          <span>{todayMinutes} / 240 mins today</span>
        </div>
        <div className="mt-2 h-2 overflow-hidden rounded-full bg-blue-200">
          <div
            className="h-full rounded-full bg-blue-900 transition-all"
            style={{ width: `${Math.min(100, Math.round((todayMinutes / 240) * 100))}%` }}
          />
        </div>
      </div>

      <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        {error && (
          <div className="mb-4 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
            <span>{error}</span>
          </div>
        )}

        {isDuplicateSubjectToday && (
          <div className="mb-4 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
            <span>
              You already submitted a score for this subject today. Only submit again if you
              completed a separate practice session.
            </span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <label className="mb-1.5 block text-sm font-bold text-slate-700">Subject *</label>
            <select
              required
              value={subjectId}
              onChange={(e) => setSubjectId(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm font-medium focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/20"
            >
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="mb-1.5 block text-sm font-bold text-slate-700">
                Score Obtained *
              </label>
              <input
                type="number"
                required
                min={0}
                step="any"
                value={scoreObtained}
                onChange={(e) => setScoreObtained(e.target.value)}
                placeholder="e.g. 28"
                className="w-full rounded-xl border border-slate-300 px-4 py-3 text-lg font-bold text-slate-900 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/20"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-bold text-slate-700">
                Total Questions *
              </label>
              <input
                type="number"
                required
                min={1}
                value={totalQuestions}
                onChange={(e) => setTotalQuestions(e.target.value)}
                placeholder="e.g. 40"
                className="w-full rounded-xl border border-slate-300 px-4 py-3 text-lg font-bold text-slate-900 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/20"
              />
            </div>
          </div>

          {/* Live Auto-Calculated Percentage */}
          {livePercentage !== null && (
            <div className="flex items-center justify-between rounded-2xl bg-blue-50 px-4 py-3">
              <div className="flex items-center gap-2 text-sm font-semibold text-blue-900">
                <Sparkles className="h-4 w-4 text-blue-700" />
                Auto-Calculated Score
              </div>
              <span className="text-xl font-extrabold text-blue-900">{livePercentage}%</span>
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-bold text-slate-700">
                Time Spent on Exam Guide (minutes) *
              </label>
              <input
                type="number"
                required
                min={1}
                value={timeSpent}
                onChange={(e) => setTimeSpent(e.target.value)}
                placeholder="e.g. 60"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-semibold focus:border-blue-700 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-600">
                Practice Platform / Source
              </label>
              <input
                value={practiceSource}
                onChange={(e) => setPracticeSource(e.target.value)}
                placeholder="e.g. Exam Guide, Myschool"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-blue-700 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-600">
              Result Screenshot ({activeCohort?.require_screenshot ? 'Required' : 'Optional'})
            </label>
            <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-3 text-xs font-medium text-slate-600 hover:bg-slate-100">
              <Upload className="h-4 w-4 text-blue-700" />
              <span>{screenshotFile ? screenshotFile.name : 'Tap to attach result screenshot'}</span>
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => setScreenshotFile(e.target.files?.[0] ?? null)}
              />
            </label>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-2xl bg-yellow-400 py-4 text-base font-extrabold text-blue-950 shadow-sm transition hover:bg-yellow-300 disabled:opacity-60"
          >
            {submitting ? 'Submitting...' : 'Submit Score Now'}
          </button>
        </form>
      </div>
    </div>
  );
}
