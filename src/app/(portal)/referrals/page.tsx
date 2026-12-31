'use client';

import React, { useEffect, useState } from 'react';
import { Copy, Check, Shield, Users, Wallet, Sparkles, Lock } from 'lucide-react';
import { useAuth } from '@/components/AuthProvider';
import { createClient } from '@/lib/supabase/client';
import { formatNaira } from '@/lib/accountability';
import { ARMY_REFERRAL_BADGES, getArmyReferralRank } from '@/lib/referrals';
import type { ReferralRecord } from '@/types/database';

export default function ReferralsPage() {
  const { user, profile } = useAuth();
  const [referrals, setReferrals] = useState<ReferralRecord[]>([]);
  const [copied, setCopied] = useState(false);
  const [origin, setOrigin] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setOrigin(window.location.origin);
    if (!user) {
      setLoading(false);
      return;
    }

    const supabase = createClient();
    supabase
      .from('referrals')
      .select('*, referred_student:students(student_id_number, approval_status, profile:profiles(full_name))')
      .eq('referrer_user_id', user.id)
      .order('created_at', { ascending: false })
      .then(({ data }) => {
        setReferrals((data as unknown as ReferralRecord[]) ?? []);
        setLoading(false);
      });
  }, [user]);

  const refCode =
    profile?.referral_code ||
    (user ? `GS-${user.id.replace(/-/g, '').slice(0, 6).toUpperCase()}` : 'GS-REF');
  const refLink = `${origin}/register?ref=${refCode}`;

  const copyLink = () => {
    navigator.clipboard.writeText(refLink);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const paidRefs = referrals.filter((r) => r.status === 'paid' || r.status === 'settled');
  const pendingRefs = referrals.filter((r) => r.status === 'pending_payment');
  const totalReward = paidRefs.reduce((sum, r) => sum + Number(r.reward_amount_ngn || 0), 0);
  const rank = getArmyReferralRank(paidRefs.length);

  return (
    <div className="space-y-6">
      {/* Army Rank Hero Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#060D1F] via-blue-950 to-slate-900 p-6 text-white shadow-lg sm:p-8">
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
          <div className="flex items-center gap-5">
            <div
              className={`relative flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-gradient-to-br ${
                rank.current?.gradient || 'from-slate-700 to-slate-800'
              } text-3xl font-extrabold text-amber-300 animate-rank-pulse`}
            >
              <div className="pointer-events-none absolute inset-0 w-1/2 bg-gradient-to-r from-transparent via-white/30 to-transparent animate-medal-shine" />
              <span className="relative z-10">{rank.current?.insignia || '☆'}</span>
            </div>

            <div>
              <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest text-amber-300">
                <Shield className="h-3.5 w-3.5" />
                {rank.current ? rank.current.rankTitle : 'Unranked Civilian'}
              </div>
              <h1 className="mt-1 text-2xl font-extrabold sm:text-3xl">
                {rank.current ? rank.current.name : 'Refer & Earn 10% Commission'}
              </h1>
              <p className="mt-1 text-xs text-slate-300">
                {rank.next
                  ? `${rank.next.threshold - paidRefs.length} more paid referee(s) to unlock ${rank.next.name} (${rank.next.rankTitle})`
                  : 'Maximum Army Command Rank Achieved!'}
              </p>
            </div>
          </div>

          {/* Referral Link Box */}
          <div className="rounded-2xl border border-white/15 bg-white/10 p-4 backdrop-blur">
            <div className="text-[11px] font-bold uppercase tracking-wider text-amber-300">
              Your Referral Code: {refCode}
            </div>
            <div className="mt-2 flex items-center gap-2">
              <input
                readOnly
                value={refLink}
                className="w-56 truncate rounded-xl bg-slate-950/70 px-3 py-2 text-xs text-slate-200 focus:outline-none sm:w-64"
              />
              <button
                onClick={copyLink}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-amber-400 px-3.5 py-2 text-xs font-extrabold text-slate-950 hover:bg-amber-300"
              >
                {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                {copied ? 'Copied!' : 'Copy'}
              </button>
            </div>
          </div>
        </div>

        {/* Animated Rank Progress Bar */}
        {rank.next && (
          <div className="mt-6">
            <div className="mb-1.5 flex justify-between text-xs font-semibold text-slate-300">
              <span>
                Progress to {rank.next.name} ({rank.next.rankTitle})
              </span>
              <span>
                {paidRefs.length} / {rank.next.threshold} Paid Referees ({rank.progressPct}%)
              </span>
            </div>
            <div className="h-2.5 overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full rounded-full bg-gradient-to-r from-amber-300 via-yellow-400 to-emerald-400 transition-all duration-700"
                style={{ width: `${rank.progressPct}%` }}
              />
            </div>
          </div>
        )}
      </div>

      {/* KPI Strip */}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between text-xs font-bold uppercase text-slate-500">
            <span>Paid &amp; Active Referees</span>
            <Users className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="mt-2 text-2xl font-extrabold text-slate-900">{paidRefs.length}</div>
          <p className="mt-1 text-xs text-slate-500">{pendingRefs.length} awaiting payment</p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between text-xs font-bold uppercase text-slate-500">
            <span>Total 10% Rewards Earned</span>
            <Wallet className="h-4 w-4 text-blue-800" />
          </div>
          <div className="mt-2 text-2xl font-extrabold text-emerald-700">
            {formatNaira(totalReward)}
          </div>
          <p className="mt-1 text-xs text-slate-500">10% on every paid student referral</p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between text-xs font-bold uppercase text-slate-500">
            <span>Badges Unlocked</span>
            <Sparkles className="h-4 w-4 text-amber-500" />
          </div>
          <div className="mt-2 text-2xl font-extrabold text-blue-900">
            {rank.unlocked.length} / {ARMY_REFERRAL_BADGES.length}
          </div>
          <p className="mt-1 text-xs text-slate-500">Army Hierarchy Progression</p>
        </div>
      </div>

      {/* Army Hierarchy Badge Showcase */}
      <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs">
        <h2 className="mb-4 text-base font-extrabold text-slate-900">
          Army Hierarchy Referral Badges
        </h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {ARMY_REFERRAL_BADGES.map((badge) => {
            const isUnlocked = paidRefs.length >= badge.threshold;
            return (
              <div
                key={badge.id}
                className={`relative overflow-hidden rounded-2xl border p-5 transition duration-300 ${
                  isUnlocked
                    ? `border-amber-300 bg-gradient-to-br ${badge.gradient} text-white shadow-lg ${badge.glow} hover:-translate-y-0.5`
                    : 'border-slate-200 bg-slate-50 text-slate-500'
                }`}
              >
                {isUnlocked && (
                  <div className="pointer-events-none absolute inset-0 w-1/2 bg-gradient-to-r from-transparent via-white/20 to-transparent animate-medal-shine" />
                )}
                <div className="relative z-10 flex items-start justify-between gap-3">
                  <div
                    className={`flex h-12 w-12 items-center justify-center rounded-xl text-xl font-extrabold ${
                      isUnlocked ? 'bg-white/15 text-amber-300' : 'bg-slate-200 text-slate-400'
                    }`}
                  >
                    {isUnlocked ? badge.insignia : <Lock className="h-5 w-5" />}
                  </div>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                      isUnlocked ? 'bg-amber-400 text-slate-950' : 'bg-slate-200 text-slate-600'
                    }`}
                  >
                    {badge.threshold}+ Paid
                  </span>
                </div>
                <div className="relative z-10 mt-4">
                  <div className="text-[11px] font-bold uppercase tracking-wider opacity-80">
                    {badge.rankTitle}
                  </div>
                  <div className="text-base font-extrabold">{badge.name}</div>
                  <p className="mt-1 text-xs opacity-85">{badge.description}</p>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Referred Students List */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
        <h2 className="mb-4 text-base font-bold text-slate-900">Your Referred Students</h2>
        {loading ? (
          <div className="h-24 animate-pulse rounded-xl bg-slate-100" />
        ) : referrals.length === 0 ? (
          <p className="text-sm text-slate-500">
            No referrals yet. Share your link above to start earning 10% on every paid student!
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs font-bold uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-2.5">Student</th>
                  <th className="px-4 py-2.5">Date</th>
                  <th className="px-4 py-2.5">Status</th>
                  <th className="px-4 py-2.5">10% Reward</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {referrals.map((r) => (
                  <tr key={r.id}>
                    <td className="px-4 py-3 font-bold text-slate-900">
                      {r.referred_student?.profile?.full_name ||
                        r.referred_student?.student_id_number ||
                        'Student'}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500">
                      {r.created_at.slice(0, 10)}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-bold capitalize ${
                          r.status === 'settled'
                            ? 'bg-emerald-100 text-emerald-800'
                            : r.status === 'paid'
                              ? 'bg-blue-100 text-blue-800'
                              : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {r.status.replace('_', ' ')}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-extrabold text-emerald-700">
                      {r.reward_amount_ngn > 0 ? formatNaira(r.reward_amount_ngn) : 'Pending'}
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
