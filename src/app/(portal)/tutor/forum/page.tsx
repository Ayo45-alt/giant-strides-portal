'use client';

import React, { useEffect, useState } from 'react';
import { Layers, Users, Calendar, CheckCircle2, Send } from 'lucide-react';
import { useAuth } from '@/components/AuthProvider';
import { createClient } from '@/lib/supabase/client';
import type { Subject, TopicQuestion } from '@/types/database';

export default function TutorForumPage() {
  const { user } = useAuth();
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [questions, setQuestions] = useState<TopicQuestion[]>([]);
  const [subjectFilter, setSubjectFilter] = useState('all');
  const [studentFilter, setStudentFilter] = useState('all');
  const [viewMode, setViewMode] = useState<'collated' | 'per_student'>('collated');
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);

  const load = async () => {
    const supabase = createClient();
    const [sRes, qRes] = await Promise.all([
      supabase.from('subjects').select('*').eq('is_active', true).order('name'),
      supabase
        .from('topic_questions')
        .select('*, subject:subjects(name), student:students(id, student_id_number, profile:profiles(full_name))')
        .order('upvotes', { ascending: false }),
    ]);
    setSubjects(sRes.data ?? []);
    setQuestions((qRes.data as unknown as TopicQuestion[]) ?? []);
    setLoading(false);
  };

  useEffect(() => {
    load();
  }, []);

  const updateQuestion = async (
    id: string,
    updates: Partial<Pick<TopicQuestion, 'status' | 'tutor_reply'>>
  ) => {
    const supabase = createClient();
    await supabase
      .from('topic_questions')
      .update({
        ...updates,
        answered_by: user?.id ?? null,
        updated_at: new Date().toISOString(),
      })
      .eq('id', id);
    load();
  };

  const filtered = questions.filter((q) => {
    const subjOk = subjectFilter === 'all' || q.subject_id === subjectFilter;
    const studOk = studentFilter === 'all' || q.student_id === studentFilter;
    return subjOk && studOk;
  });

  // Collate by Subject + Domain
  const domainGroups = new Map<
    string,
    { subjectName: string; domain: string; totalUpvotes: number; items: TopicQuestion[] }
  >();

  filtered.forEach((q) => {
    const subjName = q.subject?.name || 'Subject';
    const key = `${subjName}::${q.domain}`;
    const existing = domainGroups.get(key) || {
      subjectName: subjName,
      domain: q.domain,
      totalUpvotes: 0,
      items: [],
    };
    existing.totalUpvotes += q.upvotes || 1;
    existing.items.push(q);
    domainGroups.set(key, existing);
  });

  const collatedList = Array.from(domainGroups.values()).sort(
    (a, b) => b.totalUpvotes - a.totalUpvotes
  );

  // Unique students list for Per-Student filter
  const studentOptions = Array.from(
    new Map(
      questions
        .filter((q) => q.student)
        .map((q) => [
          q.student_id,
          {
            id: q.student_id,
            name: q.student?.profile?.full_name || q.student?.student_id_number || 'Student',
          },
        ])
    ).values()
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">
            Student Difficulty &amp; Topic Collation
          </h1>
          <p className="text-sm text-slate-500">
            See topics per student or collated by Subject &amp; Domain to plan your next live class.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => setViewMode('collated')}
            className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold ${
              viewMode === 'collated'
                ? 'bg-blue-900 text-white'
                : 'border border-slate-300 bg-white text-slate-700'
            }`}
          >
            <Layers className="h-4 w-4" /> Collated by Domain
          </button>
          <button
            onClick={() => setViewMode('per_student')}
            className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold ${
              viewMode === 'per_student'
                ? 'bg-blue-900 text-white'
                : 'border border-slate-300 bg-white text-slate-700'
            }`}
          >
            <Users className="h-4 w-4" /> Per-Student Topics
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <select
          value={subjectFilter}
          onChange={(e) => setSubjectFilter(e.target.value)}
          className="rounded-xl border border-slate-300 px-3.5 py-2 text-xs font-bold"
        >
          <option value="all">All Subjects</option>
          {subjects.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>

        <select
          value={studentFilter}
          onChange={(e) => setStudentFilter(e.target.value)}
          className="rounded-xl border border-slate-300 px-3.5 py-2 text-xs font-bold"
        >
          <option value="all">All Students ({studentOptions.length})</option>
          {studentOptions.map((st) => (
            <option key={st.id} value={st.id}>
              {st.name}
            </option>
          ))}
        </select>
      </div>

      {loading ? (
        <div className="h-48 animate-pulse rounded-2xl bg-slate-200" />
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
          No student difficulty topics match this filter yet.
        </div>
      ) : viewMode === 'collated' ? (
        <div className="space-y-4">
          {collatedList.map((group) => (
            <div
              key={`${group.subjectName}-${group.domain}`}
              className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                <div>
                  <span className="text-xs font-bold uppercase tracking-wider text-blue-800">
                    {group.subjectName}
                  </span>
                  <h2 className="text-lg font-extrabold text-slate-900">
                    Domain: {group.domain}
                  </h2>
                </div>
                <div className="rounded-full bg-amber-100 px-3.5 py-1 text-xs font-extrabold text-amber-900">
                  {group.items.length} topic(s) • {group.totalUpvotes} student demand
                </div>
              </div>

              <div className="mt-4 space-y-3">
                {group.items.map((q) => (
                  <div key={q.id} className="rounded-xl bg-slate-50 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="font-bold text-slate-900">{q.topic_title}</div>
                        <div className="text-xs text-slate-500">
                          Student: <strong>{q.student?.profile?.full_name || 'Student'}</strong> •{' '}
                          {q.upvotes} votes
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        <button
                          onClick={() => updateQuestion(q.id, { status: 'scheduled_for_class' })}
                          className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-bold ${
                            q.status === 'scheduled_for_class'
                              ? 'bg-amber-400 text-blue-950'
                              : 'bg-white border border-slate-300 text-slate-700'
                          }`}
                        >
                          <Calendar className="h-3.5 w-3.5" /> Teach in Class
                        </button>
                        <button
                          onClick={() => updateQuestion(q.id, { status: 'resolved' })}
                          className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-bold ${
                            q.status === 'resolved'
                              ? 'bg-emerald-600 text-white'
                              : 'bg-white border border-slate-300 text-slate-700'
                          }`}
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" /> Resolved
                        </button>
                      </div>
                    </div>
                    <p className="mt-2 text-xs text-slate-700">{q.description}</p>

                    <div className="mt-3 flex gap-2">
                      <input
                        placeholder={q.tutor_reply || 'Write quick explanation or class note...'}
                        value={replyDrafts[q.id] ?? ''}
                        onChange={(e) =>
                          setReplyDrafts((p) => ({ ...p, [q.id]: e.target.value }))
                        }
                        className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
                      />
                      <button
                        onClick={() =>
                          updateQuestion(q.id, { tutor_reply: replyDrafts[q.id] || q.tutor_reply })
                        }
                        className="inline-flex items-center gap-1 rounded-lg bg-blue-900 px-3 py-1.5 text-xs font-bold text-white"
                      >
                        <Send className="h-3 w-3" /> Reply
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs font-bold uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Student</th>
                <th className="px-4 py-3">Subject &amp; Domain</th>
                <th className="px-4 py-3">Topic Struggle</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((q) => (
                <tr key={q.id}>
                  <td className="px-4 py-3 font-bold text-slate-900">
                    {q.student?.profile?.full_name || q.student?.student_id_number}
                  </td>
                  <td className="px-4 py-3 text-xs">
                    <div className="font-bold text-blue-900">{q.subject?.name}</div>
                    <div className="text-slate-500">{q.domain}</div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-semibold text-slate-900">{q.topic_title}</div>
                    <div className="text-xs text-slate-500 line-clamp-2">{q.description}</div>
                  </td>
                  <td className="px-4 py-3 text-xs font-bold capitalize">{q.status.replaceAll('_', ' ')}</td>
                  <td className="px-4 py-3">
                    <button
                      onClick={() => updateQuestion(q.id, { status: 'scheduled_for_class' })}
                      className="rounded-lg bg-amber-400 px-2.5 py-1 text-xs font-bold text-blue-950"
                    >
                      Teach in Class
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
