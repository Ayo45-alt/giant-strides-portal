-- Migration 003: Student Difficulty & Question Forum (Collated by Subject & Domain for Tutors)

CREATE TABLE IF NOT EXISTS public.topic_questions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  cohort_id UUID REFERENCES public.cohorts(id) ON DELETE CASCADE,
  subject_id UUID NOT NULL REFERENCES public.subjects(id) ON DELETE CASCADE,
  domain TEXT NOT NULL DEFAULT 'General',
  topic_title TEXT NOT NULL,
  description TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'scheduled_for_class', 'resolved')),
  tutor_reply TEXT,
  answered_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  upvotes INTEGER NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_topic_questions_subject_domain ON public.topic_questions(subject_id, domain, status);
CREATE INDEX IF NOT EXISTS idx_topic_questions_student ON public.topic_questions(student_id);

ALTER TABLE public.topic_questions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "topic_questions_select" ON public.topic_questions FOR SELECT TO authenticated
  USING (
    public.is_staff()
    OR (
      public.has_active_learning_access()
      AND (
        cohort_id IS NULL
        OR EXISTS (SELECT 1 FROM public.students s WHERE s.user_id = auth.uid() AND s.cohort_id = topic_questions.cohort_id)
      )
    )
  );

CREATE POLICY "topic_questions_insert_student" ON public.topic_questions FOR INSERT TO authenticated
  WITH CHECK (
    public.is_staff()
    OR (
      public.has_active_learning_access()
      AND EXISTS (SELECT 1 FROM public.students s WHERE s.id = topic_questions.student_id AND s.user_id = auth.uid())
    )
  );

CREATE POLICY "topic_questions_update" ON public.topic_questions FOR UPDATE TO authenticated
  USING (public.is_staff() OR public.has_active_learning_access())
  WITH CHECK (public.is_staff() OR public.has_active_learning_access());

GRANT SELECT, INSERT, UPDATE, DELETE ON public.topic_questions TO authenticated;
GRANT ALL ON public.topic_questions TO service_role;
