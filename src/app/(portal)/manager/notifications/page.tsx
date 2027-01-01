'use client';

import React, { useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Bell,
  CheckCircle2,
  RefreshCw,
  Send,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { triggerNotificationWebhook } from '@/lib/integrations';
import type { Cohort, PortalNotification } from '@/types/database';

interface AutomationLogRow {
  id: string;
  event: string;
  status: string;
  http_status: number | null;
  recipient_count: number;
  error_message: string | null;
  created_at: string;
}

interface AutomationStatus {
  make: { configured: boolean; validUrl: boolean; host: string | null };
  env: {
    resendConfigured: boolean;
    paystackConfigured: boolean;
    serviceRoleConfigured: boolean;
    cronSecretConfigured: boolean;
  };
  logs: AutomationLogRow[];
  logsWarning: string | null;
}

function HealthPill({ ok, label }: { ok: boolean; label: string }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold ${
        ok ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'
      }`}
    >
      {ok ? <CheckCircle2 className="h-3.5 w-3.5" /> : <AlertTriangle className="h-3.5 w-3.5" />}
      {label}
    </span>
  );
}

export default function ManagerNotificationsPage() {
  const [cohorts, setCohorts] = useState<Cohort[]>([]);
  const [logs, setLogs] = useState<PortalNotification[]>([]);
  const [cohortId, setCohortId] = useState('');
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [broadcastNotice, setBroadcastNotice] = useState<string | null>(null);

  const [automation, setAutomation] = useState<AutomationStatus | null>(null);
  const [automationLoading, setAutomationLoading] = useState(true);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; message: string } | null>(null);

  const load = async () => {
    const supabase = createClient();
    const [cRes, nRes] = await Promise.all([
      supabase.from('cohorts').select('*').eq('is_active', true),
      supabase
        .from('notifications')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(30),
    ]);
    const cList = cRes.data ?? [];
    setCohorts(cList);
    if (cList.length > 0 && !cohortId) setCohortId(cList[0].id);
    setLogs(nRes.data ?? []);
  };

  const loadAutomationStatus = async () => {
    setAutomationLoading(true);
    try {
      const res = await fetch('/api/automation/status', { cache: 'no-store' });
      const data = await res.json();
      if (res.ok) setAutomation(data as AutomationStatus);
    } catch {
      // Status panel is informational only.
    } finally {
      setAutomationLoading(false);
    }
  };

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
    loadAutomationStatus();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleTestAutomation = async () => {
    setTesting(true);
    setTestResult(null);
    try {
      const res = await fetch('/api/automation/test', { method: 'POST' });
      const data = await res.json();
      if (res.ok && data.ok) {
        setTestResult({
          ok: true,
          message: `Test event accepted by Make (HTTP ${data.status}). Check your Make scenario run history.`,
        });
      } else {
        setTestResult({
          ok: false,
          message: data.error || `Make rejected the test event (HTTP ${res.status}).`,
        });
      }
    } catch (err) {
      setTestResult({
        ok: false,
        message: err instanceof Error ? err.message : 'Could not reach the automation endpoint.',
      });
    } finally {
      setTesting(false);
      await loadAutomationStatus();
    }
  };

  const handleBroadcast = async (e: React.FormEvent) => {
    e.preventDefault();
    setSending(true);
    setBroadcastNotice(null);
    const supabase = createClient();

    await supabase.from('notifications').insert({
      cohort_id: cohortId || null,
      title,
      message,
      notification_type: 'announcement',
      channel: 'in_app',
      delivery_status: 'sent',
    });

    const result = await triggerNotificationWebhook({
      event: 'cohort_announcement',
      cohortId,
      data: { title, message },
    });

    setBroadcastNotice(
      result.ok
        ? 'Announcement posted and sent to Make.'
        : `Announcement posted in-app, but Make delivery failed: ${result.error}`
    );

    setTitle('');
    setMessage('');
    setSending(false);
    load();
    loadAutomationStatus();
  };

  const lastLog = automation?.logs?.[0] ?? null;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">Reminders &amp; Announcements</h1>
        <p className="text-sm text-slate-500">
          Broadcast announcements to cohorts, monitor Make automation delivery, and inspect
          notification logs.
        </p>
      </div>

      {/* Automation Health */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="flex items-center gap-2 font-bold text-slate-900">
            <Activity className="h-4 w-4 text-blue-800" /> Automation / Make Health
          </h2>
          <button
            type="button"
            onClick={loadAutomationStatus}
            disabled={automationLoading}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${automationLoading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>

        {automationLoading && !automation ? (
          <div className="mt-4 h-20 animate-pulse rounded-xl bg-slate-100" />
        ) : automation ? (
          <>
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <HealthPill
                ok={automation.make.configured && automation.make.validUrl}
                label={
                  automation.make.configured
                    ? `Make URL configured (${automation.make.host || 'invalid host'})`
                    : 'MAKE_WEBHOOK_URL missing'
                }
              />
              <HealthPill
                ok={automation.env.serviceRoleConfigured}
                label="Service role key"
              />
              <HealthPill ok={automation.env.cronSecretConfigured} label="Cron secret" />
              <HealthPill ok={automation.env.paystackConfigured} label="Paystack" />
              <HealthPill ok={automation.env.resendConfigured} label="Resend" />
            </div>

            {lastLog ? (
              <div
                className={`mt-4 rounded-xl border px-4 py-3 text-xs ${
                  lastLog.status === 'sent'
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                    : 'border-rose-200 bg-rose-50 text-rose-900'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-bold">
                    Last delivery: {lastLog.event} — {lastLog.status}
                    {lastLog.http_status ? ` (HTTP ${lastLog.http_status})` : ''}
                  </span>
                  <span className="text-[11px] opacity-80">
                    {new Date(lastLog.created_at).toLocaleString()} •{' '}
                    {lastLog.recipient_count} recipient(s)
                  </span>
                </div>
                {lastLog.error_message && (
                  <p className="mt-1.5 leading-relaxed">{lastLog.error_message}</p>
                )}
              </div>
            ) : (
              <p className="mt-4 text-xs text-slate-500">
                No automation delivery attempts logged yet.
              </p>
            )}

            {automation.logsWarning && (
              <p className="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-900">
                {automation.logsWarning}
              </p>
            )}

            <div className="mt-4 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={handleTestAutomation}
                disabled={testing}
                className="inline-flex items-center gap-1.5 rounded-xl bg-blue-900 px-4 py-2 text-xs font-bold text-white hover:bg-blue-800 disabled:opacity-50"
              >
                <Send className="h-3.5 w-3.5" />
                {testing ? 'Testing Make...' : 'Send Test Event'}
              </button>
              <span className="text-[11px] text-slate-500">
                Sends an <code className="font-mono">automation_test</code> event and records the
                HTTP result.
              </span>
            </div>

            {testResult && (
              <p
                className={`mt-3 rounded-xl px-3 py-2 text-xs font-medium ${
                  testResult.ok
                    ? 'bg-emerald-50 text-emerald-900'
                    : 'bg-rose-50 text-rose-900'
                }`}
              >
                {testResult.message}
              </p>
            )}

            {automation.logs.length > 0 && (
              <div className="mt-4 overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="text-[10px] font-bold uppercase text-slate-400">
                    <tr>
                      <th className="py-2 pr-3">Event</th>
                      <th className="py-2 pr-3">Status</th>
                      <th className="py-2 pr-3">HTTP</th>
                      <th className="py-2 pr-3">Recipients</th>
                      <th className="py-2">When</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {automation.logs.slice(0, 8).map((log) => (
                      <tr key={log.id}>
                        <td className="py-2 pr-3 font-mono text-[11px] text-slate-700">
                          {log.event}
                        </td>
                        <td className="py-2 pr-3">
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                              log.status === 'sent'
                                ? 'bg-emerald-100 text-emerald-800'
                                : log.status === 'skipped'
                                  ? 'bg-amber-100 text-amber-800'
                                  : 'bg-rose-100 text-rose-800'
                            }`}
                          >
                            {log.status}
                          </span>
                        </td>
                        <td className="py-2 pr-3 text-slate-600">{log.http_status ?? '—'}</td>
                        <td className="py-2 pr-3 text-slate-600">{log.recipient_count}</td>
                        <td className="py-2 text-slate-500">
                          {new Date(log.created_at).toLocaleString()}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        ) : (
          <p className="mt-4 text-xs text-rose-700">
            Could not load automation status. Make sure you are signed in as staff.
          </p>
        )}
      </div>

      <form
        onSubmit={handleBroadcast}
        className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs space-y-4"
      >
        <h2 className="flex items-center gap-2 font-bold text-slate-900">
          <Send className="h-4 w-4 text-blue-800" /> Send Cohort Announcement
        </h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <select
            value={cohortId}
            onChange={(e) => setCohortId(e.target.value)}
            className="rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
          >
            {cohorts.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <input
            required
            placeholder="Announcement Title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
          />
          <textarea
            required
            rows={3}
            placeholder="Write message for students & parents..."
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            className="rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm sm:col-span-2"
          />
        </div>
        {broadcastNotice && (
          <p className="text-xs font-medium text-slate-700">{broadcastNotice}</p>
        )}
        <button
          type="submit"
          disabled={sending}
          className="rounded-xl bg-blue-900 px-5 py-2.5 text-xs font-bold text-white hover:bg-blue-800"
        >
          {sending ? 'Sending...' : 'Broadcast Announcement'}
        </button>
      </form>

      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
        <h2 className="mb-4 flex items-center gap-2 font-bold text-slate-900">
          <Bell className="h-4 w-4 text-blue-800" /> Notification Delivery History
        </h2>
        <div className="divide-y divide-slate-100">
          {logs.map((l) => (
            <div key={l.id} className="flex items-center justify-between py-3 text-sm">
              <div>
                <div className="font-bold text-slate-900">{l.title}</div>
                <div className="text-xs text-slate-500">{l.message}</div>
              </div>
              <div className="text-right text-xs">
                <span className="rounded-full bg-emerald-100 px-2 py-0.5 font-semibold text-emerald-800">
                  {l.delivery_status}
                </span>
                <div className="mt-1 text-[11px] text-slate-400">
                  {new Date(l.created_at).toLocaleDateString()}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
