'use client';

import React, { useEffect, useState } from 'react';
import { TrendingUp, Users, Wallet, CheckCircle2, Shield } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { formatNaira } from '@/lib/accountability';
import { getArmyReferralRank } from '@/lib/referrals';
import { triggerNotificationWebhook } from '@/lib/integrations';
import type { ReferralRecord } from '@/types/database';

export default function ManagerReferralsPage() {
  const [referrals, setReferrals] = useState<ReferralRecord[]>([]);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    const supabase = createClient();
    const { data } = await supabase
      .from('referrals')
      .select(
        '*, referrer:profiles(id, full_name, email, role, referral_code), referred_student:students(student_id_number, profile:profiles(full_name))'
      )
      .order('created_at', { ascending: false });
    setReferrals((data as unknown as ReferralRecord[]) ?? []);
    setLoading(false);
  };

  useEffect(() => {
    load();
  }, []);

  const markSettled = async (id: string) => {
    const supabase = createClient();
    await supabase
      .from('referrals')
      .update({ status: 'settled', settled_at: new Date().toISOString() })
      .eq('id', id);
    const refRow = referrals.find((r) => r.id === id);
    if (refRow?.referrer?.email) {
      await triggerNotificationWebhook({
        event: 'referral_settled',
        recipientEmail: refRow.referrer.email,
        studentName: refRow.referrer.full_name,
        data: { rewardNgn: refRow.reward_amount_ngn },
      });
    }
    load();
  };

  const paidOrSettled = referrals.filter((r) => r.status === 'paid' || r.status === 'settled');
  const totalRevenue = paidOrSettled.reduce((s, r) => s + Number(r.payment_amount_ngn || 0), 0);
  const totalCommission = paidOrSettled.reduce((s, r) => s + Number(r.reward_amount_ngn || 0), 0);
  const unpaidCommission = referrals
    .filter((r) => r.status === 'paid')
    .reduce((s, r) => s + Number(r.reward_amount_ngn || 0), 0);

  // Aggregate by referrer for growth leaderboard
  const referrerMap = new Map<
    string,
    { name: string; code: string; paidCount: number; totalCount: number; earnings: number }
  >();
  referrals.forEach((r) => {
    const key = r.referrer_user_id;
    const prev = referrerMap.get(key) || {
      name: r.referrer?.full_name || 'Referrer',
      code: r.referral_code_used,
      paidCount: 0,
      totalCount: 0,
      earnings: 0,
    };
    prev.totalCount += 1;
    if (r.status === 'paid' || r.status === 'settled') {
      prev.paidCount += 1;
      prev.earnings += Number(r.reward_amount_ngn || 0);
    }
    referrerMap.set(key, prev);
  });

  const topReferrers = Array.from(referrerMap.values()).sort((a, b) => b.paidCount - a.paidCount);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">
          Referral Growth Monitoring
        </h1>
        <p className="text-sm text-slate-500">
          Track referral conversions, 10% commission payouts, and Army Rank badge progression across all users.
        </p>
      </div>

      {/* KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between text-xs font-bold uppercase text-slate-500">
            <span>Total Referrals</span>
            <Users className="h-4 w-4 text-blue-700" />
          </div>
          <div className="mt-2 text-2xl font-extrabold text-slate-900">{referrals.length}</div>
          <p className="mt-1 text-xs text-slate-500">{paidOrSettled.length} paid &amp; active</p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between text-xs font-bold uppercase text-slate-500">
            <span>Referral Revenue</span>
            <TrendingUp className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="mt-2 text-2xl font-extrabold text-slate-900">
            {formatNaira(totalRevenue)}
          </div>
          <p className="mt-1 text-xs text-slate-500">From referred student subscriptions</p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between text-xs font-bold uppercase text-slate-500">
            <span>10% Total Commissions</span>
            <Wallet className="h-4 w-4 text-blue-800" />
          </div>
          <div className="mt-2 text-2xl font-extrabold text-blue-900">
            {formatNaira(totalCommission)}
          </div>
          <p className="mt-1 text-xs text-slate-500">Earned by platform referrers</p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between text-xs font-bold uppercase text-slate-500">
            <span>Unsettled Payouts</span>
            <Shield className="h-4 w-4 text-amber-500" />
          </div>
          <div className="mt-2 text-2xl font-extrabold text-amber-700">
            {formatNaira(unpaidCommission)}
          </div>
          <p className="mt-1 text-xs text-slate-500">Ready to settle</p>
        </div>
      </div>

      {/* Top Referrers & Army Ranks */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
        <h2 className="mb-4 text-base font-bold text-slate-900">
          Referrer Army Rank Leaderboard
        </h2>
        {topReferrers.length === 0 ? (
          <p className="text-sm text-slate-500">No referrals recorded yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs font-bold uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-2.5">Referrer</th>
                  <th className="px-4 py-2.5">Code</th>
                  <th className="px-4 py-2.5">Paid / Total</th>
                  <th className="px-4 py-2.5">Army Rank Badge</th>
                  <th className="px-4 py-2.5">10% Earnings</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {topReferrers.map((tr) => {
                  const rank = getArmyReferralRank(tr.paidCount);
                  return (
                    <tr key={tr.code}>
                      <td className="px-4 py-3 font-bold text-slate-900">{tr.name}</td>
                      <td className="px-4 py-3 font-mono text-xs text-blue-900">{tr.code}</td>
                      <td className="px-4 py-3 font-semibold">
                        {tr.paidCount} / {tr.totalCount}
                      </td>
                      <td className="px-4 py-3">
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-bold text-amber-900">
                          {rank.current ? `${rank.current.insignia} ${rank.current.name}` : 'Recruiting'}
                        </span>
                      </td>
                      <td className="px-4 py-3 font-extrabold text-emerald-700">
                        {formatNaira(tr.earnings)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* All Referral Transactions & Payout Settlement */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
        <h2 className="mb-4 text-base font-bold text-slate-900">
          Referral Commissions &amp; Payouts
        </h2>
        {loading ? (
          <div className="h-32 animate-pulse rounded-xl bg-slate-100" />
        ) : referrals.length === 0 ? (
          <p className="text-sm text-slate-500">No referral records yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs font-bold uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-2.5">Referrer</th>
                  <th className="px-4 py-2.5">Referred Student</th>
                  <th className="px-4 py-2.5">Status</th>
                  <th className="px-4 py-2.5">10% Reward</th>
                  <th className="px-4 py-2.5">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {referrals.map((r) => (
                  <tr key={r.id}>
                    <td className="px-4 py-3 font-bold text-slate-900">
                      {r.referrer?.full_name || r.referral_code_used}
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      {r.referred_student?.profile?.full_name ||
                        r.referred_student?.student_id_number}
                    </td>
                    <td className="px-4 py-3 capitalize font-semibold">{r.status.replace('_', ' ')}</td>
                    <td className="px-4 py-3 font-bold text-emerald-700">
                      {r.reward_amount_ngn > 0 ? formatNaira(r.reward_amount_ngn) : '—'}
                    </td>
                    <td className="px-4 py-3">
                      {r.status === 'paid' && (
                        <button
                          onClick={() => markSettled(r.id)}
                          className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1 text-xs font-bold text-white hover:bg-emerald-700"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" /> Mark Settled
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
