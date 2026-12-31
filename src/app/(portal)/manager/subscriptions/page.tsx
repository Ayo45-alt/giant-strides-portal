'use client';

import React, { useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { SubscriptionBadge } from '@/components/BrandUI';
import { formatNaira } from '@/lib/accountability';
import type { Subscription, SubscriptionStatus } from '@/types/database';

interface SubRow extends Subscription {
  student?: {
    student_id_number: string;
    profile?: { full_name: string; email: string };
  };
}

export default function ManagerSubscriptionsPage() {
  const [subs, setSubs] = useState<SubRow[]>([]);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    const supabase = createClient();
    const { data } = await supabase
      .from('subscriptions')
      .select('*, student:students(student_id_number, profile:profiles(full_name, email))')
      .order('created_at', { ascending: false });
    setSubs((data as unknown as SubRow[]) ?? []);
    setLoading(false);
  };

  useEffect(() => {
    load();
  }, []);

  const updateStatus = async (id: string, status: SubscriptionStatus) => {
    const supabase = createClient();
    const today = new Date();
    const expiry = new Date(today);
    expiry.setDate(expiry.getDate() + 30);

    await supabase
      .from('subscriptions')
      .update({
        status,
        ...(status === 'active'
          ? {
              start_date: today.toISOString().split('T')[0],
              expiry_date: expiry.toISOString().split('T')[0],
              next_renewal_date: expiry.toISOString().split('T')[0],
            }
          : {}),
      })
      .eq('id', id);

    // If manually activated, award 10% referral commission if applicable
    if (status === 'active') {
      const subRow = subs.find((s) => s.id === id);
      if (subRow) {
        const { data: pendingRef } = await supabase
          .from('referrals')
          .select('id')
          .eq('referred_student_id', subRow.student_id)
          .eq('status', 'pending_payment')
          .maybeSingle();

        if (pendingRef) {
          const rewardNgn = Math.round(Number(subRow.amount_ngn || 20000) * 0.1 * 100) / 100;
          await supabase
            .from('referrals')
            .update({
              status: 'paid',
              payment_amount_ngn: subRow.amount_ngn || 20000,
              reward_amount_ngn: rewardNgn,
              paid_at: new Date().toISOString(),
            })
            .eq('id', pendingRef.id);
        }
      }
    }

    load();
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">Subscription Management</h1>
        <p className="text-sm text-slate-500">
          Monitor student plans (₦20,000/month), grace periods, and manual overrides.
        </p>
      </div>

      {loading ? (
        <div className="h-48 animate-pulse rounded-2xl bg-slate-200" />
      ) : (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs font-bold uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Student</th>
                  <th className="px-4 py-3">Plan</th>
                  <th className="px-4 py-3">Amount</th>
                  <th className="px-4 py-3">Expiry</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Set Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {subs.map((s) => (
                  <tr key={s.id}>
                    <td className="px-4 py-3">
                      <div className="font-bold text-slate-900">
                        {s.student?.profile?.full_name || 'Student'}
                      </div>
                      <div className="text-xs text-slate-500">
                        {s.student?.student_id_number}
                      </div>
                    </td>
                    <td className="px-4 py-3 capitalize">{s.plan_type}</td>
                    <td className="px-4 py-3 font-bold">{formatNaira(s.amount_ngn)}</td>
                    <td className="px-4 py-3 text-xs text-slate-600">{s.expiry_date || '—'}</td>
                    <td className="px-4 py-3">
                      <SubscriptionBadge status={s.status} />
                    </td>
                    <td className="px-4 py-3">
                      <select
                        value={s.status}
                        onChange={(e) => updateStatus(s.id, e.target.value as SubscriptionStatus)}
                        className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold"
                      >
                        <option value="pending_payment">Pending Payment</option>
                        <option value="active">Active</option>
                        <option value="payment_due">Payment Due</option>
                        <option value="grace_period">Grace Period</option>
                        <option value="suspended">Suspended</option>
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
