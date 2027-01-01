import { createClient } from '@supabase/supabase-js';

export interface MakeRecipient {
  email: string;
  phone: string | null;
  fullName: string | null;
  parentEmail: string | null;
  parentPhone: string | null;
}

export interface MakeDeliveryResult {
  ok: boolean;
  skipped?: boolean;
  status?: number;
  error?: string;
}

export interface MakeWebhookConfig {
  configured: boolean;
  validUrl: boolean;
  host: string | null;
}

function asString(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function asRecordArray(value: unknown): Record<string, unknown>[] {
  if (!Array.isArray(value)) return [];
  return value.filter(
    (item): item is Record<string, unknown> =>
      typeof item === 'object' && item !== null && !Array.isArray(item)
  );
}

export function getMakeWebhookConfig(): MakeWebhookConfig {
  const url = process.env.MAKE_WEBHOOK_URL?.trim();
  const configured = Boolean(url && !url.includes('your-webhook-id'));
  let host: string | null = null;
  if (url) {
    try {
      host = new URL(url).host;
    } catch {
      host = null;
    }
  }
  return { configured, validUrl: Boolean(configured && host), host };
}

/**
 * Normalises every event to the same recipient shape so a single Make scenario
 * can map `recipientEmail`, `recipientEmails` and `recipients` consistently,
 * regardless of whether the event is for one student or a whole cohort.
 */
export function normalizeMakePayload(payload: Record<string, unknown>) {
  const recipientObjects: MakeRecipient[] = [];
  const byEmail = new Map<string, MakeRecipient>();

  const addRecipient = (entry: MakeRecipient) => {
    const key = entry.email.toLowerCase();
    const existing = byEmail.get(key);
    if (existing) {
      existing.phone = existing.phone ?? entry.phone;
      existing.fullName = existing.fullName ?? entry.fullName;
      existing.parentEmail = existing.parentEmail ?? entry.parentEmail;
      existing.parentPhone = existing.parentPhone ?? entry.parentPhone;
      return;
    }
    byEmail.set(key, entry);
    recipientObjects.push(entry);
  };

  asRecordArray(payload.recipients).forEach((raw) => {
    const email = asString(raw.email);
    if (!email) return;
    addRecipient({
      email,
      phone: asString(raw.phone),
      fullName: asString(raw.fullName) ?? asString(raw.name),
      parentEmail: asString(raw.parentEmail),
      parentPhone: asString(raw.parentPhone),
    });
  });

  const listEmails = Array.isArray(payload.recipientEmails)
    ? payload.recipientEmails.map(asString).filter((v): v is string => Boolean(v))
    : [];

  listEmails.forEach((email) => {
    addRecipient({
      email,
      phone: null,
      fullName: null,
      parentEmail: null,
      parentPhone: null,
    });
  });

  const singleEmail = asString(payload.recipientEmail);
  if (singleEmail) {
    const existing = byEmail.get(singleEmail.toLowerCase());
    addRecipient({
      email: singleEmail,
      phone: asString(payload.recipientPhone),
      fullName: asString(payload.studentName),
      parentEmail: asString(payload.parentEmail),
      parentPhone: asString(payload.parentPhone),
    });
    if (existing) {
      existing.phone = existing.phone ?? asString(payload.recipientPhone);
      existing.fullName = existing.fullName ?? asString(payload.studentName);
    }
  }

  const recipientEmails = recipientObjects.map((r) => r.email);
  const data =
    typeof payload.data === 'object' && payload.data !== null
      ? (payload.data as Record<string, unknown>)
      : {};
  const parentEmail =
    asString(payload.parentEmail) ?? asString(data.parentEmail) ?? recipientObjects[0]?.parentEmail ?? null;
  const parentPhone =
    asString(payload.parentPhone) ?? asString(data.parentPhone) ?? recipientObjects[0]?.parentPhone ?? null;
  const studentName =
    asString(payload.studentName) ?? recipientObjects[0]?.fullName ?? null;

  return {
    ...payload,
    recipientEmail: recipientEmails[0] ?? null,
    recipientEmails,
    recipients: recipientObjects,
    studentName,
    parentEmail,
    parentPhone,
    timestamp: new Date().toISOString(),
    source: 'giant-strides-portal',
  };
}

async function logAutomation(entry: {
  event: string;
  status: 'sent' | 'failed' | 'skipped';
  httpStatus?: number | null;
  recipientCount: number;
  errorMessage?: string | null;
  payload: Record<string, unknown>;
}): Promise<void> {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !serviceKey || serviceKey.includes('your-supabase')) return;

  try {
    const adminClient = createClient(supabaseUrl, serviceKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const { error } = await adminClient.from('automation_logs').insert({
      event: entry.event,
      status: entry.status,
      http_status: entry.httpStatus ?? null,
      recipient_count: entry.recipientCount,
      error_message: entry.errorMessage ?? null,
      payload: entry.payload,
    });
    // Table may not exist until migration 007 is applied.
    if (error && error.code !== '42P01' && error.code !== 'PGRST205') {
      console.warn('Automation log insert failed:', error.message);
    }
  } catch (err) {
    console.warn('Automation log skipped:', err);
  }
}

export async function postMakeWebhook(
  payload: Record<string, unknown>
): Promise<MakeDeliveryResult> {
  const event = String(payload.event ?? 'unknown');
  const normalized = normalizeMakePayload(payload);
  const recipientCount = normalized.recipientEmails.length;
  const config = getMakeWebhookConfig();

  if (!config.configured || !config.validUrl) {
    const error = 'MAKE_WEBHOOK_URL is missing or invalid on the server.';
    await logAutomation({
      event,
      status: 'skipped',
      recipientCount,
      errorMessage: error,
      payload: normalized,
    });
    return { ok: false, skipped: true, error };
  }

  try {
    const res = await fetch(process.env.MAKE_WEBHOOK_URL!.trim(), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(normalized),
      signal: AbortSignal.timeout(10000),
      cache: 'no-store',
    });

    const responseText = await res.text().catch(() => '');

    if (!res.ok) {
      const hint =
        res.status === 410
          ? 'Make rejected the webhook (410 Gone). In Make, open the scenario, turn it ON, and copy the active webhook URL into MAKE_WEBHOOK_URL, then redeploy.'
          : `Make webhook returned HTTP ${res.status}.`;
      const detail = responseText.trim().slice(0, 300);
      const error = detail ? `${hint} Response: ${detail}` : hint;
      console.warn(`Make webhook failed for ${event}: ${error}`);
      await logAutomation({
        event,
        status: 'failed',
        httpStatus: res.status,
        recipientCount,
        errorMessage: error,
        payload: normalized,
      });
      return { ok: false, status: res.status, error };
    }

    await logAutomation({
      event,
      status: 'sent',
      httpStatus: res.status,
      recipientCount,
      payload: normalized,
    });
    return { ok: true, status: res.status };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown Make webhook error';
    const error = `Could not reach Make webhook: ${message}`;
    console.warn(`Make webhook failed for ${event}: ${error}`);
    await logAutomation({
      event,
      status: 'failed',
      recipientCount,
      errorMessage: error,
      payload: normalized,
    });
    return { ok: false, error };
  }
}
