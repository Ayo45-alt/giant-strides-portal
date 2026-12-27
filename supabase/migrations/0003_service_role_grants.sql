-- Ensure the Worker's service role can access the protected application tables.
-- RLS remains enabled; anon and authenticated remain denied.
grant usage on schema public to service_role;
grant select, insert, update on table public.registrations to service_role;
grant select, insert on table public.audit_log to service_role;
grant usage, select on all sequences in schema public to service_role;
