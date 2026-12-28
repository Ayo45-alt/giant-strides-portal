-- Migration 002: Built-in Subject Practice CBT Bank & Student Goal Rewards

CREATE TABLE IF NOT EXISTS public.practice_questions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  subject_id UUID NOT NULL REFERENCES public.subjects(id) ON DELETE CASCADE,
  question_text TEXT NOT NULL,
  option_a TEXT NOT NULL,
  option_b TEXT NOT NULL,
  option_c TEXT NOT NULL,
  option_d TEXT NOT NULL,
  correct_option CHAR(1) NOT NULL CHECK (correct_option IN ('A', 'B', 'C', 'D')),
  explanation TEXT,
  difficulty TEXT NOT NULL DEFAULT 'medium' CHECK (difficulty IN ('easy', 'medium', 'hard')),
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_practice_questions_subject ON public.practice_questions(subject_id, is_active);

CREATE TABLE IF NOT EXISTS public.student_goals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL UNIQUE REFERENCES public.students(id) ON DELETE CASCADE,
  daily_target_sessions INTEGER NOT NULL DEFAULT 2,
  daily_target_score NUMERIC(5,2) NOT NULL DEFAULT 70.00,
  xp_points INTEGER NOT NULL DEFAULT 0,
  badges TEXT[] NOT NULL DEFAULT '{}',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.practice_questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_goals ENABLE ROW LEVEL SECURITY;

-- Practice questions: active students & staff can read; staff can manage
CREATE POLICY "practice_questions_select" ON public.practice_questions FOR SELECT TO authenticated
  USING (public.is_staff() OR public.has_active_learning_access());

CREATE POLICY "practice_questions_manage" ON public.practice_questions FOR ALL TO authenticated
  USING (public.is_staff()) WITH CHECK (public.is_staff());

-- Student goals: students manage own; staff can view all
CREATE POLICY "student_goals_select" ON public.student_goals FOR SELECT TO authenticated
  USING (
    public.is_staff()
    OR EXISTS (SELECT 1 FROM public.students s WHERE s.id = student_goals.student_id AND s.user_id = auth.uid())
  );

CREATE POLICY "student_goals_upsert_own" ON public.student_goals FOR ALL TO authenticated
  USING (
    public.is_manager_or_admin()
    OR EXISTS (SELECT 1 FROM public.students s WHERE s.id = student_goals.student_id AND s.user_id = auth.uid())
  )
  WITH CHECK (
    public.is_manager_or_admin()
    OR EXISTS (SELECT 1 FROM public.students s WHERE s.id = student_goals.student_id AND s.user_id = auth.uid())
  );

GRANT SELECT, INSERT, UPDATE, DELETE ON public.practice_questions, public.student_goals TO authenticated;
GRANT ALL ON public.practice_questions, public.student_goals TO service_role;

-- Seed starter UTME practice questions for English & Mathematics so students can test immediately
DO $$
DECLARE
  v_eng UUID;
  v_mth UUID;
BEGIN
  SELECT id INTO v_eng FROM public.subjects WHERE name ILIKE '%English%' LIMIT 1;
  SELECT id INTO v_mth FROM public.subjects WHERE name ILIKE '%Math%' LIMIT 1;

  IF v_eng IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.practice_questions WHERE subject_id = v_eng) THEN
    INSERT INTO public.practice_questions (subject_id, question_text, option_a, option_b, option_c, option_d, correct_option, explanation, difficulty) VALUES
      (v_eng, 'Choose the option that best completes the sentence: Neither the principal nor the teachers ___ aware of the new timetable.', 'was', 'were', 'is', 'has been', 'B', 'With "neither...nor", the verb agrees with the nearer subject ("teachers", plural).', 'medium'),
      (v_eng, 'Select the word nearest in meaning to "ephemeral":', 'eternal', 'short-lived', 'dangerous', 'fragile', 'B', '"Ephemeral" means lasting for a very short time.', 'medium'),
      (v_eng, 'Identify the figure of speech in: "The classroom was a zoo during break time."', 'Simile', 'Metaphor', 'Personification', 'Hyperbole', 'B', 'It directly compares the classroom to a zoo without using "like" or "as".', 'easy');
  END IF;

  IF v_mth IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.practice_questions WHERE subject_id = v_mth) THEN
    INSERT INTO public.practice_questions (subject_id, question_text, option_a, option_b, option_c, option_d, correct_option, explanation, difficulty) VALUES
      (v_mth, 'Solve for x: 3x - 7 = 2x + 5', '2', '10', '12', '-2', 'C', 'Subtract 2x from both sides to get x - 7 = 5, then add 7 to get x = 12.', 'easy'),
      (v_mth, 'What is the gradient of the line 2y = 6x - 4?', '2', '3', '6', '-2', 'B', 'Divide by 2 to get y = 3x - 2. The gradient m is 3.', 'medium'),
      (v_mth, 'If log10(x) = 2, what is the value of x?', '20', '100', '1000', '2', 'B', 'log10(x) = 2 means 10^2 = 100.', 'easy');
  END IF;
END $$;
