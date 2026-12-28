'use client';

import React, { useEffect, useState } from 'react';
import { Plus, Save } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import type { Cohort } from '@/types/database';

export default function AdminSettingsPage() {
  const [cohorts, setCohorts] = useState<Cohort[]>([]);
  const [newName, setNewName] = useState('');
  const [newType, setNewType] = useState('UTME');

  const load = async () => {
    const supabase = createClient();
    const { data } = await supabase.from('cohorts').select('*').order('created_at');
    setCohorts(data ?? []);
  };

  useEffect(() => {
    load();
  }, []);

  const createCohort = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    const supabase = createClient();
    await supabase.from('cohorts').insert({
      name: newName.trim(),
      programme_type: newType,
    });
    setNewName('');
    load();
  };

  const saveCohort = async (c: Cohort) => {
    const supabase = createClient();
    await supabase
      .from('cohorts')
      .update({
        daily_deadline_time: c.daily_deadline_time,
        grace_period_days: c.grace_period_days,
        monthly_fee_ngn: c.monthly_fee_ngn,
        leaderboard_enabled: c.leaderboard_enabled,
        require_screenshot: c.require_screenshot,
      })
      .eq('id', c.id);
    alert(`Saved settings for ${c.name}`);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">Programme &amp; Cohort Settings</h1>
        <p className="text-sm text-slate-500">
          Manage multiple cohorts, daily submission deadlines, grace periods, and fees.
        </p>
      </div>

      <form
        onSubmit={createCohort}
        className="flex flex-wrap gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
      >
        <input
          required
          placeholder="New Cohort Name (e.g. Holiday Bootcamp 2027)"
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
          className="flex-1 min-w-[220px] rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
        />
        <select
          value={newType}
          onChange={(e) => setNewType(e.target.value)}
          className="rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
        >
          <option value="UTME">UTME</option>
          <option value="WAEC">WAEC / NECO</option>
          <option value="Bootcamp">Holiday Bootcamp</option>
          <option value="Teacher Training">Teacher Training</option>
        </select>
        <button
          type="submit"
          className="inline-flex items-center gap-1.5 rounded-xl bg-blue-900 px-4 py-2 text-xs font-bold text-white"
        >
          <Plus className="h-4 w-4" /> Add Cohort
        </button>
      </form>

      <div className="space-y-4">
        {cohorts.map((c, idx) => (
          <div key={c.id} className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div>
                <h2 className="font-bold text-slate-900">{c.name}</h2>
                <span className="text-xs font-semibold text-blue-700">{c.programme_type}</span>
              </div>
              <button
                onClick={() => saveCohort(c)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-yellow-400 px-4 py-2 text-xs font-extrabold text-blue-950"
              >
                <Save className="h-3.5 w-3.5" /> Save Changes
              </button>
            </div>

            <div className="mt-4 grid gap-4 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">
                  Daily Deadline
                </label>
                <input
                  type="time"
                  value={c.daily_deadline_time.slice(0, 5)}
                  onChange={(e) => {
                    const copy = [...cohorts];
                    copy[idx] = { ...c, daily_deadline_time: e.target.value };
                    setCohorts(copy);
                  }}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">
                  Grace Period (Days)
                </label>
                <input
                  type="number"
                  min={0}
                  value={c.grace_period_days}
                  onChange={(e) => {
                    const copy = [...cohorts];
                    copy[idx] = { ...c, grace_period_days: Number(e.target.value) };
                    setCohorts(copy);
                  }}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">
                  Monthly Fee (₦)
                </label>
                <input
                  type="number"
                  value={c.monthly_fee_ngn}
                  onChange={(e) => {
                    const copy = [...cohorts];
                    copy[idx] = { ...c, monthly_fee_ngn: Number(e.target.value) };
                    setCohorts(copy);
                  }}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div className="mt-4 flex flex-wrap gap-6 text-sm">
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={c.leaderboard_enabled}
                  onChange={(e) => {
                    const copy = [...cohorts];
                    copy[idx] = { ...c, leaderboard_enabled: e.target.checked };
                    setCohorts(copy);
                  }}
                />
                <span>Enable Public Leaderboard</span>
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={c.require_screenshot}
                  onChange={(e) => {
                    const copy = [...cohorts];
                    copy[idx] = { ...c, require_screenshot: e.target.checked };
                    setCohorts(copy);
                  }}
                />
                <span>Require Result Screenshot</span>
              </label>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
