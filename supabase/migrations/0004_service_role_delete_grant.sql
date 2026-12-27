-- Allow the authenticated Worker to remove test or duplicate registrations
-- through the confirmed admin details-page action.
grant delete on table public.registrations to service_role;
