'use client';

import React, { useEffect, useState } from 'react';
import { Send, Bell } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { triggerNotificationWebhook } from '@/lib/integrations';
import type { Cohort, PortalNotification } from '@/types/database';

export default function ManagerNotificationsPage() {
  const [cohorts, setCohorts] = useState<Cohort[]>([]);
  const [logs, setLogs] = useState<PortalNotification[]>([]);
  const [cohortId, setCohortId] = useState('');
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);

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

  useEffect(() => {
    load();
  }, []);

  const handleBroadcast = async (e: React.FormEvent) => {
    e.preventDefault();
    setSending(true);
    const supabase = createClient();

    await supabase.from('notifications').insert({
      cohort_id: cohortId || null,
      title,
      message,
      notification_type: 'announcement',
      channel: 'in_app',
      delivery_status: 'sent',
    });

    await triggerNotificationWebhook({
      event: 'cohort_announcement',
      cohortId,
      data: { title, message },
    });

    setTitle('');
    setMessage('');
    setSending(false);
    load();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">Reminders &amp; Announcements</h1>
        <p className="text-sm text-slate-500">
          Broadcast announcements to cohorts and inspect automated notification delivery logs.
        </p>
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
