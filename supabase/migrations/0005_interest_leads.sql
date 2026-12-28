-- 0005_interest_leads.sql
-- Simple ad/interest leads for the /register updates form.

create table if not exists public.interest_leads (
  id uuid primary key default gen_random_uuid(),
  cohort text not null default 'utme-2027',
  full_name text not null check (char_length(btrim(full_name)) between 2 and 120),
  email text not null check (char_length(email) between 5 and 254),
  phone text not null check (phone ~ '^\+234[789][0-9]{9}$'),
  location text not null check (char_length(btrim(location)) between 2 and 160),
  last_school text not null check (char_length(btrim(last_school)) between 2 and 200),
  payment_option text not null check (payment_option in ('monthly_15000', 'full_40000', 'enquire')),
  ready_january text not null check (ready_january in ('yes', 'need_information', 'still_considering')),
  completed_by text not null check (completed_by in ('Student', 'Parent', 'Guardian')),
  consent_updates boolean not null default false,
  consented_at timestamptz not null default now(),
  whatsapp_joined_at timestamptz,
  utm_source text check (utm_source is null or char_length(utm_source) <= 200),
  utm_campaign text check (utm_campaign is null or char_length(utm_campaign) <= 200),
  source_page text not null default 'register',
  created_at timestamptz not null default now(),
  constraint interest_consent_required check (consent_updates)
);

create unique index if not exists interest_leads_dedupe_idx
  on public.interest_leads (cohort, phone);

create index if not exists interest_leads_created_idx
  on public.interest_leads (created_at desc);

alter table public.interest_leads enable row level security;
revoke all on public.interest_leads from anon, authenticated;
grant select, insert, update, delete on public.interest_leads to service_role;
