'use client';

import React, { useEffect, useState } from 'react';
import { MessageSquarePlus, ThumbsUp, CheckCircle2, Calendar, MessageCircle } from 'lucide-react';
import { useAuth } from '@/components/AuthProvider';
import { createClient } from '@/lib/supabase/client';
import type { Subject, TopicQuestion } from '@/types/database';

const COMMON_DOMAINS = [
  'Algebra',
  'Calculus',
  'Geometry & Trigonometry',
  'Grammar & Lexis',
  'Comprehension & Oral',
  'Mechanics',
  'Electricity & Waves',
  'Organic Chemistry',
  'Stoichiometry',
  'Genetics & Ecology',
  'General',
];

export default function StudentForumPage() {
  const { student } = useAuth();
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [questions, setQuestions] = useState<TopicQuestion[]>([]);
  const [subjectFilter, setSubjectFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const [form, setForm] = useState({
    subjectId: '',
    domain: 'Algebra',
    topicTitle: '',
    description: '',
  });

  const load = async () => {
    const supabase = createClient();
    const [sRes, qRes] = await Promise.all([
      supabase.from('subjects').select('*').eq('is_active', true).order('name'),
      supabase
        .from('topic_questions')
        .select('*, subject:subjects(name), student:students(student_id_number, profile:profiles(full_name)), answered_by_profile:profiles(full_name)')
        .order('created_at', { ascending: false }),
    ]);

    const sList = sRes.data ?? [];
    setSubjects(sList);
    if (sList.length > 0 && !form.subjectId) {
      setForm((p) => ({ ...p, subjectId: sList[0].id }));
    }
    setQuestions((qRes.data as unknown as TopicQuestion[]) ?? []);
    setLoading(false);
  };

  useEffect(() => {
    load();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!student || !form.subjectId) return;
    setSubmitting(true);

    const supabase = createClient();
    await supabase.from('topic_questions').insert({
      student_id: student.id,
      cohort_id: student.cohort_id,
      subject_id: form.subjectId,
      domain: form.domain,
      topic_title: form.topicTitle.trim(),
      description: form.description.trim(),
    });

    setForm((p) => ({ ...p, topicTitle: '', description: '' }));
    setSubmitting(false);
    load();
  };

  const handleUpvote = async (q: TopicQuestion) => {
    const supabase = createClient();
    await supabase
      .from('topic_questions')
      .update({ upvotes: (q.upvotes || 1) + 1 })
      .eq('id', q.id);
    setQuestions((prev) =>
      prev.map((item) => (item.id === q.id ? { ...item, upvotes: (item.upvotes || 1) + 1 } : item))
    );
  };

  const filtered =
    subjectFilter === 'all'
      ? questions
      : questions.filter((q) => q.subject_id === subjectFilter);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">
          Topic Difficulty &amp; Question Forum
        </h1>
        <p className="text-sm text-slate-500">
          Post any topic you find difficult. Your subject tutors review these and teach the top struggles in live class.
        </p>
      </div>

      {/* Post a Difficult Topic */}
      <form
        onSubmit={handleSubmit}
        className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs space-y-4"
      >
        <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
          <MessageSquarePlus className="h-5 w-5 text-blue-800" /> Ask About a Difficult Topic
        </h2>

        <div className="grid gap-3 sm:grid-cols-3">
          <select
            required
            value={form.subjectId}
            onChange={(e) => setForm({ ...form, subjectId: e.target.value })}
            className="rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-semibold"
          >
            {subjects.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>

          <select
            value={form.domain}
            onChange={(e) => setForm({ ...form, domain: e.target.value })}
            className="rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-semibold"
          >
            {COMMON_DOMAINS.map((d) => (
              <option key={d} value={d}>
                Domain: {d}
              </option>
            ))}
          </select>

          <input
            required
            placeholder="Topic Title (e.g. Quadratic Inequalities)"
            value={form.topicTitle}
            onChange={(e) => setForm({ ...form, topicTitle: e.target.value })}
            className="rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
          />
        </div>

        <textarea
          required
          rows={3}
          placeholder="Describe what part is confusing you or paste the question you're stuck on..."
          value={form.description}
          onChange={(e) => setForm({ ...form, description: e.target.value })}
          className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
        />

        <button
          type="submit"
          disabled={submitting}
          className="rounded-xl bg-yellow-400 px-6 py-3 text-xs font-extrabold text-blue-950 hover:bg-yellow-300 disabled:opacity-60"
        >
          {submitting ? 'Posting...' : 'Post Topic to Tutor Forum'}
        </button>
      </form>

      {/* Filter & Forum Feed */}
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-base font-bold text-slate-900">
          Cohort Questions ({filtered.length})
        </h2>
        <select
          value={subjectFilter}
          onChange={(e) => setSubjectFilter(e.target.value)}
          className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold"
        >
          <option value="all">All Subjects</option>
          {subjects.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
      </div>

      {loading ? (
        <div className="h-40 animate-pulse rounded-2xl bg-slate-200" />
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
          No difficulty topics posted yet. Be the first to ask!
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((q) => (
            <div key={q.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-lg bg-blue-50 px-2.5 py-1 text-xs font-bold text-blue-900">
                    {q.subject?.name}
                  </span>
                  <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">
                    {q.domain}
                  </span>
                  {q.status === 'scheduled_for_class' && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-bold text-amber-800">
                      <Calendar className="h-3 w-3" /> Scheduled for Class
                    </span>
                  )}
                  {q.status === 'resolved' && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-bold text-emerald-800">
                      <CheckCircle2 className="h-3 w-3" /> Resolved
                    </span>
                  )}
                </div>

                <button
                  onClick={() => handleUpvote(q)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-1 text-xs font-bold text-slate-700 hover:bg-slate-50"
                >
                  <ThumbsUp className="h-3.5 w-3.5 text-blue-700" />
                  Me too ({q.upvotes})
                </button>
              </div>

              <h3 className="mt-3 text-base font-bold text-slate-900">{q.topic_title}</h3>
              <p className="mt-1 text-sm text-slate-600">{q.description}</p>
              <div className="mt-2 text-[11px] text-slate-400">
                Posted by {q.student?.profile?.full_name || 'Student'} •{' '}
                {new Date(q.created_at).toLocaleDateString()}
              </div>

              {q.tutor_reply && (
                <div className="mt-3 rounded-xl border border-blue-100 bg-blue-50/70 p-3.5 text-xs text-slate-800">
                  <div className="flex items-center gap-1.5 font-bold text-blue-900">
                    <MessageCircle className="h-3.5 w-3.5" />
                    Tutor Response ({q.answered_by_profile?.full_name || 'Tutor'}):
                  </div>
                  <p className="mt-1">{q.tutor_reply}</p>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
