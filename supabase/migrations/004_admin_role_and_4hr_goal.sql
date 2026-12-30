-- Migration 004: Add 'admin' (Operations Admin) role & 4-hour (240 min) daily Exam Guide target

-- 1. Add 'admin' to user_role enum
ALTER TYPE public.user_role ADD VALUE IF NOT EXISTS 'admin';

-- 2. Add daily_target_minutes (default 240 mins = 4 hours) to cohorts
ALTER TABLE public.cohorts
  ADD COLUMN IF NOT EXISTS daily_target_minutes INTEGER NOT NULL DEFAULT 240;

-- 3. Update helper functions
-- NOTE: is_manager_or_admin() remains strictly ('super_admin', 'programme_manager')
-- so 'admin' CANNOT modify students, view subscriptions/payments, or change system settings.
CREATE OR REPLACE FUNCTION public.is_staff()
RETURNS BOOLEAN AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role IN ('super_admin', 'programme_manager', 'admin', 'tutor')
  );
$$ LANGUAGE sql SECURITY DEFINER STABLE;

CREATE OR REPLACE FUNCTION public.is_ops_admin()
RETURNS BOOLEAN AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role = 'admin'
  );
$$ LANGUAGE sql SECURITY DEFINER STABLE;

-- 4. RLS for 'admin' on students: ONLY SELECT approved students (no pending/suspended, no UPDATE)
DROP POLICY IF EXISTS "students_select_ops_admin" ON public.students;
CREATE POLICY "students_select_ops_admin" ON public.students FOR SELECT TO authenticated
  USING (public.is_ops_admin() AND approval_status = 'approved');

-- 5. RLS for 'admin' on daily_submissions: SELECT approved students' submissions
DROP POLICY IF EXISTS "submissions_select_ops_admin" ON public.daily_submissions;
CREATE POLICY "submissions_select_ops_admin" ON public.daily_submissions FOR SELECT TO authenticated
  USING (
    public.is_ops_admin()
    AND EXISTS (
      SELECT 1 FROM public.students s
      WHERE s.id = daily_submissions.student_id AND s.approval_status = 'approved'
    )
  );

-- 6. RLS for 'admin' to fully manage tutors (tutor_cohorts) & classes
DROP POLICY IF EXISTS "tutor_cohorts_ops_admin" ON public.tutor_cohorts;
CREATE POLICY "tutor_cohorts_ops_admin" ON public.tutor_cohorts FOR ALL TO authenticated
  USING (public.is_ops_admin()) WITH CHECK (public.is_ops_admin());

DROP POLICY IF EXISTS "classes_ops_admin" ON public.classes;
CREATE POLICY "classes_ops_admin" ON public.classes FOR ALL TO authenticated
  USING (public.is_ops_admin()) WITH CHECK (public.is_ops_admin());
