-- Migration 007: Automation delivery logs & Make webhook diagnostics
-- Stores every Make webhook attempt so the portal can surface delivery failures
-- (e.g. HTTP 410 when a Make scenario is turned off) instead of silently dropping them.

CREATE TABLE IF NOT EXISTS public.automation_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'sent',
  http_status INTEGER,
  recipient_count INTEGER NOT NULL DEFAULT 0,
  error_message TEXT,
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_automation_logs_created_at
  ON public.automation_logs(created_at DESC);

CREATE INDEX IF NOT EXISTS idx_automation_logs_event
  ON public.automation_logs(event);

ALTER TABLE public.automation_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "automation_logs_select_staff" ON public.automation_logs;
CREATE POLICY "automation_logs_select_staff" ON public.automation_logs
  FOR SELECT TO authenticated
  USING (public.is_staff() OR public.get_my_role() = 'admin');

GRANT SELECT ON public.automation_logs TO authenticated;
GRANT ALL ON public.automation_logs TO service_role;
