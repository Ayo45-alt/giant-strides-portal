-- Giant Strides Online School - Student Accountability & Programme Management Portal
-- Initial PostgreSQL Schema + Row Level Security (RLS)

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. ENUMS
DO $$ BEGIN
  CREATE TYPE user_role AS ENUM ('super_admin', 'programme_manager', 'tutor', 'student');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE approval_status AS ENUM ('pending', 'approved', 'suspended', 'inactive');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE subscription_plan AS ENUM ('monthly', 'quarterly', 'biannual');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE subscription_status AS ENUM ('pending_payment', 'active', 'payment_due', 'grace_period', 'suspended');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE submission_status AS ENUM ('submitted', 'flagged', 'corrected');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE attendance_status AS ENUM ('present', 'absent', 'late', 'excused');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE performance_indicator AS ENUM ('green', 'amber', 'red');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE notification_channel AS ENUM ('in_app', 'email', 'whatsapp');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- 2. COHORTS & PROGRAMME CONFIGURATION
CREATE TABLE IF NOT EXISTS public.cohorts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  programme_type TEXT NOT NULL DEFAULT 'UTME',
  description TEXT,
  start_date DATE NOT NULL DEFAULT CURRENT_DATE,
  end_date DATE,
  is_active BOOLEAN NOT NULL DEFAULT true,
  daily_deadline_time TIME NOT NULL DEFAULT '21:00:00',
  morning_reminder_time TIME NOT NULL DEFAULT '08:00:00',
  afternoon_reminder_time TIME NOT NULL DEFAULT '15:00:00',
  evening_reminder_time TIME NOT NULL DEFAULT '19:30:00',
  grace_period_days INTEGER NOT NULL DEFAULT 3 CHECK (grace_period_days >= 0),
  monthly_fee_ngn NUMERIC(12,2) NOT NULL DEFAULT 20000.00,
  leaderboard_enabled BOOLEAN NOT NULL DEFAULT true,
  require_screenshot BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 3. USER PROFILES
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT,
  role user_role NOT NULL DEFAULT 'student',
  avatar_url TEXT,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 4. SUBJECTS
CREATE TABLE IF NOT EXISTS public.subjects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  cohort_id UUID REFERENCES public.cohorts(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  code TEXT,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 5. STUDENTS
CREATE SEQUENCE IF NOT EXISTS public.student_id_seq START 1;

CREATE TABLE IF NOT EXISTS public.students (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES public.profiles(id) ON DELETE CASCADE,
  cohort_id UUID REFERENCES public.cohorts(id) ON DELETE SET NULL,
  student_id_number TEXT NOT NULL UNIQUE,
  parent_name TEXT NOT NULL,
  parent_phone TEXT NOT NULL,
  parent_email TEXT NOT NULL,
  intended_course TEXT,
  preferred_subjects TEXT[] NOT NULL DEFAULT '{}',
  approval_status approval_status NOT NULL DEFAULT 'pending',
  performance_status performance_indicator NOT NULL DEFAULT 'green',
  current_streak INTEGER NOT NULL DEFAULT 0,
  longest_streak INTEGER NOT NULL DEFAULT 0,
  accountability_score NUMERIC(5,2) NOT NULL DEFAULT 0,
  registration_date DATE NOT NULL DEFAULT CURRENT_DATE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Auto-generate GS-YYYY-XXXX student ID
CREATE OR REPLACE FUNCTION public.generate_student_id_number()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.student_id_number IS NULL OR NEW.student_id_number = '' THEN
    NEW.student_id_number := 'GS-' || to_char(CURRENT_DATE, 'YYYY') || '-' || lpad(nextval('public.student_id_seq')::text, 4, '0');
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_generate_student_id ON public.students;
CREATE TRIGGER trg_generate_student_id
  BEFORE INSERT ON public.students
  FOR EACH ROW EXECUTE FUNCTION public.generate_student_id_number();

-- 6. TUTOR ASSIGNMENTS
CREATE TABLE IF NOT EXISTS public.tutor_cohorts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tutor_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  cohort_id UUID NOT NULL REFERENCES public.cohorts(id) ON DELETE CASCADE,
  subject_id UUID REFERENCES public.subjects(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(tutor_id, cohort_id, subject_id)
);

-- 7. DAILY SCORE SUBMISSIONS
CREATE TABLE IF NOT EXISTS public.daily_submissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  cohort_id UUID REFERENCES public.cohorts(id) ON DELETE SET NULL,
  subject_id UUID NOT NULL REFERENCES public.subjects(id) ON DELETE RESTRICT,
  practice_date DATE NOT NULL DEFAULT CURRENT_DATE,
  score_obtained NUMERIC(6,2) NOT NULL CHECK (score_obtained >= 0),
  total_questions INTEGER NOT NULL CHECK (total_questions > 0),
  percentage NUMERIC(5,2) GENERATED ALWAYS AS (ROUND((score_obtained / total_questions) * 100, 2)) STORED,
  time_spent_minutes INTEGER CHECK (time_spent_minutes IS NULL OR time_spent_minutes >= 0),
  practice_source TEXT DEFAULT 'JAMB CBT Practice',
  screenshot_url TEXT,
  status submission_status NOT NULL DEFAULT 'submitted',
  flag_reason TEXT,
  submitted_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_daily_submissions_student_date ON public.daily_submissions(student_id, practice_date DESC);

-- 8. SUBMISSION CORRECTIONS (Audit Trail)
CREATE TABLE IF NOT EXISTS public.submission_corrections (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  submission_id UUID NOT NULL REFERENCES public.daily_submissions(id) ON DELETE CASCADE,
  corrected_by UUID NOT NULL REFERENCES public.profiles(id),
  old_score NUMERIC(6,2) NOT NULL,
  new_score NUMERIC(6,2) NOT NULL,
  old_total INTEGER NOT NULL,
  new_total INTEGER NOT NULL,
  reason TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 9. WEEKLY CLASSES
CREATE TABLE IF NOT EXISTS public.classes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  cohort_id UUID NOT NULL REFERENCES public.cohorts(id) ON DELETE CASCADE,
  subject_id UUID REFERENCES public.subjects(id) ON DELETE SET NULL,
  tutor_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  description TEXT,
  class_date DATE NOT NULL,
  start_time TIME NOT NULL,
  end_time TIME NOT NULL,
  meeting_platform TEXT DEFAULT 'Zoom',
  meeting_link TEXT,
  resources_url TEXT,
  is_cancelled BOOLEAN NOT NULL DEFAULT false,
  created_by UUID REFERENCES public.profiles(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 10. CLASS ATTENDANCE
CREATE TABLE IF NOT EXISTS public.attendance (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  class_id UUID NOT NULL REFERENCES public.classes(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  status attendance_status NOT NULL,
  notes TEXT,
  recorded_by UUID REFERENCES public.profiles(id),
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(class_id, student_id)
);

-- 11. WEEKLY MOCK ASSESSMENTS
CREATE TABLE IF NOT EXISTS public.assessments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  cohort_id UUID NOT NULL REFERENCES public.cohorts(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  assessment_date DATE NOT NULL,
  platform_name TEXT DEFAULT 'Exam Guide',
  platform_link TEXT,
  max_score NUMERIC(6,2) NOT NULL DEFAULT 400,
  is_published BOOLEAN NOT NULL DEFAULT false,
  created_by UUID REFERENCES public.profiles(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 12. ASSESSMENT RESULTS
CREATE TABLE IF NOT EXISTS public.assessment_results (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  assessment_id UUID NOT NULL REFERENCES public.assessments(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  total_score NUMERIC(6,2) NOT NULL CHECK (total_score >= 0),
  max_score NUMERIC(6,2) NOT NULL DEFAULT 400 CHECK (max_score > 0),
  percentage NUMERIC(5,2) GENERATED ALWAYS AS (ROUND((total_score / max_score) * 100, 2)) STORED,
  subject_scores JSONB NOT NULL DEFAULT '{}'::jsonb,
  rank_in_cohort INTEGER,
  remarks TEXT,
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(assessment_id, student_id)
);

-- 13. SUBSCRIPTIONS
CREATE TABLE IF NOT EXISTS public.subscriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  plan_type subscription_plan NOT NULL DEFAULT 'monthly',
  amount_ngn NUMERIC(12,2) NOT NULL DEFAULT 20000.00,
  status subscription_status NOT NULL DEFAULT 'pending_payment',
  start_date DATE,
  expiry_date DATE,
  next_renewal_date DATE,
  grace_period_days INTEGER NOT NULL DEFAULT 3,
  auto_renew BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 14. PAYMENTS
CREATE TABLE IF NOT EXISTS public.payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  subscription_id UUID REFERENCES public.subscriptions(id) ON DELETE SET NULL,
  student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  amount_ngn NUMERIC(12,2) NOT NULL,
  paystack_reference TEXT UNIQUE,
  payment_channel TEXT DEFAULT 'paystack',
  status TEXT NOT NULL DEFAULT 'pending',
  paid_at TIMESTAMPTZ,
  webhook_payload JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 15. NOTIFICATIONS & ANNOUNCEMENTS
CREATE TABLE IF NOT EXISTS public.notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  recipient_user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  cohort_id UUID REFERENCES public.cohorts(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  notification_type TEXT NOT NULL DEFAULT 'announcement',
  channel notification_channel NOT NULL DEFAULT 'in_app',
  delivery_status TEXT NOT NULL DEFAULT 'sent',
  is_read BOOLEAN NOT NULL DEFAULT false,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 16. AUDIT LOGS
CREATE TABLE IF NOT EXISTS public.audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  target_table TEXT NOT NULL,
  target_id TEXT,
  details JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 17. HELPER FUNCTIONS FOR RLS (SECURITY DEFINER avoids recursion)
CREATE OR REPLACE FUNCTION public.get_my_role()
RETURNS user_role AS $$
  SELECT role FROM public.profiles WHERE id = auth.uid();
$$ LANGUAGE sql SECURITY DEFINER STABLE;

CREATE OR REPLACE FUNCTION public.is_staff()
RETURNS BOOLEAN AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role IN ('super_admin', 'programme_manager', 'tutor')
  );
$$ LANGUAGE sql SECURITY DEFINER STABLE;

CREATE OR REPLACE FUNCTION public.is_manager_or_admin()
RETURNS BOOLEAN AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role IN ('super_admin', 'programme_manager')
  );
$$ LANGUAGE sql SECURITY DEFINER STABLE;

CREATE OR REPLACE FUNCTION public.has_active_learning_access()
RETURNS BOOLEAN AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.students s
    LEFT JOIN public.subscriptions sub ON sub.student_id = s.id
    WHERE s.user_id = auth.uid()
      AND s.approval_status = 'approved'
      AND (
        sub.status IN ('active', 'payment_due', 'grace_period')
      )
  );
$$ LANGUAGE sql SECURITY DEFINER STABLE;

-- Auto-create profile on auth signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, email, phone, role)
  VALUES (
    NEW.id,
    COALESCE(NULLIF(NEW.raw_user_meta_data->>'full_name', ''), split_part(COALESCE(NEW.email, ''), '@', 1), 'User'),
    COALESCE(NEW.email, ''),
    NEW.raw_user_meta_data->>'phone',
    COALESCE(NULLIF(NEW.raw_user_meta_data->>'role', '')::public.user_role, 'student'::public.user_role)
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- 18. ENABLE RLS ON ALL TABLES
ALTER TABLE public.cohorts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subjects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.students ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tutor_cohorts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.daily_submissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.submission_corrections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.classes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.attendance ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assessments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assessment_results ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

-- 19. RLS POLICIES

-- COHORTS: Readable by authenticated users, writable by managers/admins
CREATE POLICY "cohorts_select_all" ON public.cohorts FOR SELECT TO authenticated USING (true);
CREATE POLICY "cohorts_select_anon" ON public.cohorts FOR SELECT TO anon USING (is_active = true);
CREATE POLICY "cohorts_manage" ON public.cohorts FOR ALL TO authenticated USING (public.is_manager_or_admin()) WITH CHECK (public.is_manager_or_admin());

-- PROFILES: Own profile or staff
CREATE POLICY "profiles_select_own_or_staff" ON public.profiles FOR SELECT TO authenticated
  USING (id = auth.uid() OR public.is_staff());
CREATE POLICY "profiles_update_own" ON public.profiles FOR UPDATE TO authenticated
  USING (id = auth.uid()) WITH CHECK (id = auth.uid());
CREATE POLICY "profiles_admin_manage" ON public.profiles FOR ALL TO authenticated
  USING (public.get_my_role() = 'super_admin') WITH CHECK (public.get_my_role() = 'super_admin');

-- SUBJECTS: Readable by all (needed on registration), writable by managers/admins
CREATE POLICY "subjects_select_all" ON public.subjects FOR SELECT TO authenticated USING (true);
CREATE POLICY "subjects_select_anon" ON public.subjects FOR SELECT TO anon USING (is_active = true);
CREATE POLICY "subjects_manage" ON public.subjects FOR ALL TO authenticated USING (public.is_manager_or_admin()) WITH CHECK (public.is_manager_or_admin());

-- STUDENTS: Students see own; tutors see assigned cohort students; managers/admins see all
CREATE POLICY "students_select" ON public.students FOR SELECT TO authenticated
  USING (
    user_id = auth.uid()
    OR public.is_manager_or_admin()
    OR (
      public.get_my_role() = 'tutor'
      AND EXISTS (SELECT 1 FROM public.tutor_cohorts tc WHERE tc.tutor_id = auth.uid() AND tc.cohort_id = students.cohort_id)
    )
  );
CREATE POLICY "students_insert_own" ON public.students FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid() OR public.is_manager_or_admin());
CREATE POLICY "students_update_manager" ON public.students FOR UPDATE TO authenticated
  USING (public.is_manager_or_admin() OR user_id = auth.uid())
  WITH CHECK (public.is_manager_or_admin() OR user_id = auth.uid());

-- TUTOR_COHORTS
CREATE POLICY "tutor_cohorts_select" ON public.tutor_cohorts FOR SELECT TO authenticated
  USING (tutor_id = auth.uid() OR public.is_manager_or_admin());
CREATE POLICY "tutor_cohorts_manage" ON public.tutor_cohorts FOR ALL TO authenticated
  USING (public.is_manager_or_admin()) WITH CHECK (public.is_manager_or_admin());

-- DAILY_SUBMISSIONS: Active students can view & insert their own; suspended students are blocked at DB level!
CREATE POLICY "submissions_select" ON public.daily_submissions FOR SELECT TO authenticated
  USING (
    (EXISTS (SELECT 1 FROM public.students s WHERE s.id = daily_submissions.student_id AND s.user_id = auth.uid()) AND public.has_active_learning_access())
    OR public.is_manager_or_admin()
    OR (public.get_my_role() = 'tutor' AND EXISTS (SELECT 1 FROM public.tutor_cohorts tc WHERE tc.tutor_id = auth.uid() AND tc.cohort_id = daily_submissions.cohort_id))
  );
CREATE POLICY "submissions_insert_student" ON public.daily_submissions FOR INSERT TO authenticated
  WITH CHECK (
    EXISTS (SELECT 1 FROM public.students s WHERE s.id = daily_submissions.student_id AND s.user_id = auth.uid())
    AND public.has_active_learning_access()
  );
CREATE POLICY "submissions_update_manager" ON public.daily_submissions FOR UPDATE TO authenticated
  USING (public.is_manager_or_admin()) WITH CHECK (public.is_manager_or_admin());

-- SUBMISSION_CORRECTIONS
CREATE POLICY "corrections_select" ON public.submission_corrections FOR SELECT TO authenticated
  USING (public.is_manager_or_admin() OR EXISTS (
    SELECT 1 FROM public.daily_submissions ds JOIN public.students s ON s.id = ds.student_id
    WHERE ds.id = submission_corrections.submission_id AND s.user_id = auth.uid()
  ));
CREATE POLICY "corrections_insert" ON public.submission_corrections FOR INSERT TO authenticated
  WITH CHECK (public.is_manager_or_admin());

-- CLASSES: Active students can view their cohort classes; staff can view/manage
CREATE POLICY "classes_select" ON public.classes FOR SELECT TO authenticated
  USING (
    public.is_staff()
    OR (
      EXISTS (SELECT 1 FROM public.students s WHERE s.user_id = auth.uid() AND s.cohort_id = classes.cohort_id)
      AND public.has_active_learning_access()
    )
  );
CREATE POLICY "classes_manage" ON public.classes FOR ALL TO authenticated
  USING (public.is_manager_or_admin()) WITH CHECK (public.is_manager_or_admin());

-- ATTENDANCE
CREATE POLICY "attendance_select" ON public.attendance FOR SELECT TO authenticated
  USING (
    public.is_staff()
    OR EXISTS (SELECT 1 FROM public.students s WHERE s.id = attendance.student_id AND s.user_id = auth.uid())
  );
CREATE POLICY "attendance_manage" ON public.attendance FOR ALL TO authenticated
  USING (public.is_staff()) WITH CHECK (public.is_staff());

-- ASSESSMENTS & RESULTS
CREATE POLICY "assessments_select" ON public.assessments FOR SELECT TO authenticated
  USING (
    public.is_staff()
    OR (
      EXISTS (SELECT 1 FROM public.students s WHERE s.user_id = auth.uid() AND s.cohort_id = assessments.cohort_id)
      AND public.has_active_learning_access()
    )
  );
CREATE POLICY "assessments_manage" ON public.assessments FOR ALL TO authenticated
  USING (public.is_manager_or_admin()) WITH CHECK (public.is_manager_or_admin());

CREATE POLICY "assessment_results_select" ON public.assessment_results FOR SELECT TO authenticated
  USING (
    public.is_staff()
    OR (
      EXISTS (SELECT 1 FROM public.students s WHERE s.id = assessment_results.student_id AND s.user_id = auth.uid())
      AND public.has_active_learning_access()
    )
  );
CREATE POLICY "assessment_results_manage" ON public.assessment_results FOR ALL TO authenticated
  USING (public.is_manager_or_admin()) WITH CHECK (public.is_manager_or_admin());

-- SUBSCRIPTIONS & PAYMENTS: Even suspended students MUST be able to view their subscription & pay!
CREATE POLICY "subscriptions_select" ON public.subscriptions FOR SELECT TO authenticated
  USING (
    public.is_manager_or_admin()
    OR EXISTS (SELECT 1 FROM public.students s WHERE s.id = subscriptions.student_id AND s.user_id = auth.uid())
  );
CREATE POLICY "subscriptions_insert_own" ON public.subscriptions FOR INSERT TO authenticated
  WITH CHECK (
    public.is_manager_or_admin()
    OR EXISTS (SELECT 1 FROM public.students s WHERE s.id = subscriptions.student_id AND s.user_id = auth.uid())
  );
CREATE POLICY "subscriptions_update_manager" ON public.subscriptions FOR UPDATE TO authenticated
  USING (public.is_manager_or_admin()) WITH CHECK (public.is_manager_or_admin());

CREATE POLICY "payments_select" ON public.payments FOR SELECT TO authenticated
  USING (
    public.is_manager_or_admin()
    OR EXISTS (SELECT 1 FROM public.students s WHERE s.id = payments.student_id AND s.user_id = auth.uid())
  );
CREATE POLICY "payments_insert_own" ON public.payments FOR INSERT TO authenticated
  WITH CHECK (
    public.is_manager_or_admin()
    OR EXISTS (SELECT 1 FROM public.students s WHERE s.id = payments.student_id AND s.user_id = auth.uid())
  );

-- NOTIFICATIONS
CREATE POLICY "notifications_select" ON public.notifications FOR SELECT TO authenticated
  USING (
    recipient_user_id = auth.uid()
    OR (recipient_user_id IS NULL AND cohort_id IS NOT NULL AND EXISTS (SELECT 1 FROM public.students s WHERE s.user_id = auth.uid() AND s.cohort_id = notifications.cohort_id))
    OR public.is_manager_or_admin()
  );
CREATE POLICY "notifications_update_own" ON public.notifications FOR UPDATE TO authenticated
  USING (recipient_user_id = auth.uid() OR public.is_manager_or_admin());
CREATE POLICY "notifications_insert_staff" ON public.notifications FOR INSERT TO authenticated
  WITH CHECK (public.is_staff());

-- AUDIT LOGS
CREATE POLICY "audit_logs_select_admin" ON public.audit_logs FOR SELECT TO authenticated
  USING (public.get_my_role() = 'super_admin');
CREATE POLICY "audit_logs_insert_auth" ON public.audit_logs FOR INSERT TO authenticated
  WITH CHECK (actor_id = auth.uid());

-- 20. DEFAULT PROGRAMME SEED (Cohort + Core UTME Subjects ONLY, zero dummy student records)
-- 21. EXPLICIT GRANTS (ensures service_role, authenticated & anon work on restricted projects)
GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO authenticated;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO authenticated;
GRANT SELECT ON public.cohorts, public.subjects TO anon;

INSERT INTO public.cohorts (name, programme_type, description, daily_deadline_time, grace_period_days, monthly_fee_ngn)
VALUES ('UTME 2027 Cohort A', 'UTME', 'Giant Strides Flagship UTME Accountability & Preparation Cohort', '21:00:00', 3, 20000.00)
ON CONFLICT DO NOTHING;

DO $$
DECLARE
  v_cohort_id UUID;
BEGIN
  SELECT id INTO v_cohort_id FROM public.cohorts LIMIT 1;
  IF v_cohort_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.subjects WHERE cohort_id = v_cohort_id) THEN
    INSERT INTO public.subjects (cohort_id, name, code) VALUES
      (v_cohort_id, 'English Language', 'ENG'),
      (v_cohort_id, 'Mathematics', 'MTH'),
      (v_cohort_id, 'Physics', 'PHY'),
      (v_cohort_id, 'Chemistry', 'CHM'),
      (v_cohort_id, 'Biology', 'BIO'),
      (v_cohort_id, 'Economics', 'ECO'),
      (v_cohort_id, 'Government', 'GOV'),
      (v_cohort_id, 'Literature in English', 'LIT'),
      (v_cohort_id, 'Christian Religious Studies', 'CRS'),
      (v_cohort_id, 'Accounting', 'ACC');
  END IF;
END $$;
