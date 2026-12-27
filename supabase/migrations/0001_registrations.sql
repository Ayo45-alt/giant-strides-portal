-- 0001_registrations.sql
-- Stage 1: public bootcamp registrations + minimal audit log for manager changes.
-- RLS is enabled on every table with NO public policies. Only the Worker's
-- service role key (bypasses RLS) may read or write these tables.

create table if not exists public.registrations (
  id uuid primary key default gen_random_uuid(),
  cohort text not null default 'utme-2027',
  status text not null default 'new' check (status in ('new', 'contacted', 'paid')),

  -- 1. Student information
  student_full_name text not null check (char_length(btrim(student_full_name)) between 2 and 120),
  student_phone text not null check (student_phone ~ '^\+234[789][0-9]{9}$'),
  student_email text not null check (char_length(student_email) between 5 and 254),
  date_of_birth date not null,
  gender text check (gender in ('Male', 'Female')),
  state_of_residence text not null,
  secondary_school text not null check (char_length(btrim(secondary_school)) between 2 and 200),
  educational_status text not null check (educational_status in ('SS3 Student', 'Recently Graduated', 'Awaiting Results', 'Other')),

  -- 2. Parent/guardian
  guardian_full_name text not null check (char_length(btrim(guardian_full_name)) between 2 and 120),
  guardian_phone text not null check (guardian_phone ~ '^\+234[789][0-9]{9}$'),
  guardian_email text check (guardian_email is null or char_length(guardian_email) between 5 and 254),
  guardian_relationship text not null check (guardian_relationship in ('Father', 'Mother', 'Guardian', 'Other')),

  -- 3. UTME preparation
  first_time_utme boolean not null,
  intended_course text not null check (char_length(btrim(intended_course)) between 2 and 200),
  preferred_institution text not null check (char_length(btrim(preferred_institution)) between 2 and 200),
  utme_subject_1 text not null,
  utme_subject_2 text not null,
  utme_subject_3 text not null,
  utme_subject_4 text not null,
  challenging_subjects text[] not null check (cardinality(challenging_subjects) >= 1),
  target_score integer not null check (target_score between 0 and 400),
  biggest_challenge text not null check (char_length(btrim(biggest_challenge)) between 5 and 2000),
  cbt_practice text not null check (cbt_practice in ('Yes regularly', 'Occasionally', 'No')),

  -- 4. Programme and payment
  payment_option text not null check (payment_option in ('monthly', 'full', 'enquiry')),
  hear_about_us text not null check (hear_about_us in ('Facebook', 'Instagram', 'WhatsApp', 'LinkedIn', 'Referral', 'Other')),
  devices text[] not null check (cardinality(devices) >= 1),
  reliable_internet text not null check (reliable_internet in ('Yes', 'Sometimes', 'No')),

  -- 5. Consent (all four required)
  consent_programme boolean not null default false,
  consent_no_auto_enrolment boolean not null default false,
  consent_updates boolean not null default false,
  consent_minor boolean not null default false,
  consented_at timestamptz not null default now(),
  constraint all_consents_required check (
    consent_programme and consent_no_auto_enrolment and consent_updates and consent_minor
  ),

  -- Ads attribution
  utm_source text check (utm_source is null or char_length(utm_source) <= 200),
  utm_campaign text check (utm_campaign is null or char_length(utm_campaign) <= 200),
  created_at timestamptz not null default now()
);

-- One registration per cohort + student phone + lowercased name.
create unique index if not exists registrations_dedupe_idx
  on public.registrations (cohort, student_phone, lower(btrim(student_full_name)));

create index if not exists registrations_status_created_idx
  on public.registrations (status, created_at desc);

create table if not exists public.audit_log (
  id bigint generated always as identity primary key,
  actor_email text not null,
  action text not null,
  table_name text not null,
  record_id text not null,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists audit_log_created_idx on public.audit_log (created_at desc);

alter table public.registrations enable row level security;
alter table public.audit_log enable row level security;

-- No policies are created. The anon and authenticated roles have zero access.
revoke all on public.registrations from anon, authenticated;
revoke all on public.audit_log from anon, authenticated;
