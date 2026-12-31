-- Migration 006: Weekly Timetable Tutors & Subject Tutor Assignments
-- - Index for subject-based tutor lookups (supports multiple tutors per subject)
-- - Seeds timetable subjects missing from the initial seed for existing cohorts
-- - Adds RPC so staff and students can read assigned tutor names for their timetable
--   without exposing staff profile details or weakening profiles RLS.

CREATE INDEX IF NOT EXISTS idx_tutor_cohorts_subject
  ON public.tutor_cohorts(subject_id);

-- Seed timetable subjects that are not yet present for each existing cohort
DO $$
DECLARE
  v_cohort RECORD;
BEGIN
  FOR v_cohort IN SELECT id FROM public.cohorts LOOP
    INSERT INTO public.subjects (cohort_id, name, code)
    SELECT v_cohort.id, s.name, s.code
    FROM (VALUES
      ('Commerce', 'COM'),
      ('Principles of Accounts', 'POA'),
      ('Agricultural Science', 'AGR'),
      ('Geography', 'GEO')
    ) AS s(name, code)
    WHERE NOT EXISTS (
      SELECT 1
      FROM public.subjects sub
      WHERE sub.cohort_id = v_cohort.id
        AND lower(sub.name) = lower(s.name)
    );
  END LOOP;
END $$;

-- Subject tutor lookup used by the weekly timetable page.
-- Staff can query any cohort; students only get rows for their own cohort.
CREATE OR REPLACE FUNCTION public.get_subject_tutors(p_cohort_id UUID DEFAULT NULL)
RETURNS TABLE (
  assignment_id UUID,
  cohort_id UUID,
  subject_id UUID,
  subject_name TEXT,
  tutor_id UUID,
  tutor_name TEXT
)
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
  SELECT
    tc.id AS assignment_id,
    tc.cohort_id,
    tc.subject_id,
    s.name AS subject_name,
    tc.tutor_id,
    p.full_name AS tutor_name
  FROM public.tutor_cohorts tc
  JOIN public.profiles p ON p.id = tc.tutor_id AND p.role = 'tutor'
  LEFT JOIN public.subjects s ON s.id = tc.subject_id
  WHERE tc.subject_id IS NOT NULL
    AND (p_cohort_id IS NULL OR tc.cohort_id = p_cohort_id)
    AND (
      public.is_staff()
      OR EXISTS (
        SELECT 1
        FROM public.students st
        WHERE st.user_id = auth.uid()
          AND st.cohort_id = tc.cohort_id
      )
    );
$$;

GRANT EXECUTE ON FUNCTION public.get_subject_tutors(UUID) TO authenticated;
