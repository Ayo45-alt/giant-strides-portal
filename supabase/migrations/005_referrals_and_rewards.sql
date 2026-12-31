-- Migration 005: Referral Partner Role, 10% Rewards & Army Hierarchy Badges
-- NOTE: Run Query 1 alone first in Supabase SQL Editor, then run Query 2!

-- === QUERY 1 (Run alone first) ===
ALTER TYPE public.user_role ADD VALUE IF NOT EXISTS 'referral_partner';

-- === QUERY 2 (Run after Query 1 commits) ===
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS referral_code TEXT UNIQUE;

-- Backfill referral codes for existing profiles
UPDATE public.profiles
SET referral_code = 'GS-' || upper(substr(replace(id::text, '-', ''), 1, 6))
WHERE referral_code IS NULL;

-- Auto-generate referral_code on new profile insert
CREATE OR REPLACE FUNCTION public.assign_referral_code()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.referral_code IS NULL OR NEW.referral_code = '' THEN
    NEW.referral_code := 'GS-' || upper(substr(replace(NEW.id::text, '-', ''), 1, 6));
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_assign_referral_code ON public.profiles;
CREATE TRIGGER trg_assign_referral_code
  BEFORE INSERT ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.assign_referral_code();

-- Referrals tracking table
CREATE TABLE IF NOT EXISTS public.referrals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  referrer_user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  referred_student_id UUID NOT NULL UNIQUE REFERENCES public.students(id) ON DELETE CASCADE,
  referral_code_used TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending_payment' CHECK (status IN ('pending_payment', 'paid', 'settled')),
  payment_amount_ngn NUMERIC(12,2) NOT NULL DEFAULT 0,
  reward_amount_ngn NUMERIC(12,2) NOT NULL DEFAULT 0,
  paid_at TIMESTAMPTZ,
  settled_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_referrals_referrer ON public.referrals(referrer_user_id, status);

ALTER TABLE public.referrals ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "referrals_select" ON public.referrals;
CREATE POLICY "referrals_select" ON public.referrals FOR SELECT TO authenticated
  USING (
    referrer_user_id = auth.uid()
    OR public.is_manager_or_admin()
  );

DROP POLICY IF EXISTS "referrals_manage" ON public.referrals;
CREATE POLICY "referrals_manage" ON public.referrals FOR ALL TO authenticated
  USING (public.is_manager_or_admin()) WITH CHECK (public.is_manager_or_admin());

GRANT SELECT, INSERT, UPDATE, DELETE ON public.referrals TO authenticated;
GRANT ALL ON public.referrals TO service_role;
