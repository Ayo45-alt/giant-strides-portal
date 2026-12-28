-- 0006_page_views.sql
-- Lightweight website visit counts shown in the admin panel.
-- No IP address or full user-agent is stored: country (from Cloudflare),
-- coarse device type, page, referrer host/path and UTM tags only.

create table if not exists public.page_views (
  id uuid primary key default gen_random_uuid(),
  path text not null check (path in ('/', '/register', '/register/form', '/form', '/portal', '/enrollment')),
  referrer text check (referrer is null or char_length(referrer) <= 300),
  utm_source text check (utm_source is null or char_length(utm_source) <= 200),
  utm_campaign text check (utm_campaign is null or char_length(utm_campaign) <= 200),
  country text check (country is null or country ~ '^[A-Z]{2}$'),
  device_type text not null default 'unknown' check (device_type in ('mobile', 'desktop', 'tablet', 'unknown')),
  created_at timestamptz not null default now()
);

create index if not exists page_views_created_idx
  on public.page_views (created_at desc);

create index if not exists page_views_path_created_idx
  on public.page_views (path, created_at desc);

alter table public.page_views enable row level security;
revoke all on public.page_views from anon, authenticated;
grant select, insert, update, delete on public.page_views to service_role;
