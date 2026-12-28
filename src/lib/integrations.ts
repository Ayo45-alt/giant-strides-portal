import { createClient } from '@/lib/supabase/client';

export async function logAuditAction(params: {
  actorId: string;
  action: string;
  targetTable: string;
  targetId?: string;
  details?: Record<string, unknown>;
}) {
  try {
    const supabase = createClient();
    await supabase.from('audit_logs').insert({
      actor_id: params.actorId,
      action: params.action,
      target_table: params.targetTable,
      target_id: params.targetId ?? null,
      details: params.details ?? {},
    });
  } catch (err) {
    console.warn('Audit log skipped:', err);
  }
}

export async function triggerNotificationWebhook(payload: {
  event: string;
  recipientEmail?: string;
  recipientPhone?: string;
  studentName?: string;
  cohortId?: string;
  data?: Record<string, unknown>;
}) {
  try {
    await fetch('/api/notifications/dispatch', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
  } catch (err) {
    console.warn('Notification dispatch skipped:', err);
  }
}
