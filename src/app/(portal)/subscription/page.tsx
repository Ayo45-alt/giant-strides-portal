'use client';

import React, { useEffect, useState } from 'react';
import { CreditCard, CheckCircle2, ShieldCheck, AlertCircle } from 'lucide-react';
import { useAuth } from '@/components/AuthProvider';
import { createClient } from '@/lib/supabase/client';
import { SubscriptionBadge } from '@/components/BrandUI';
import { SUBSCRIPTION_PLANS, formatNaira } from '@/lib/accountability';
import type { Payment, SubscriptionPlan } from '@/types/database';

export default function SubscriptionPage() {
  const { student, profile, subscription, refreshSession } = useAuth();
  const [selectedPlan, setSelectedPlan] = useState<SubscriptionPlan>('monthly');
  const [payments, setPayments] = useState<Payment[]>([]);
  const [processing, setProcessing] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!student) return;
    const supabase = createClient();
    supabase
      .from('payments')
      .select('*')
      .eq('student_id', student.id)
      .order('created_at', { ascending: false })
      .then(({ data }) => {
        setPayments(data ?? []);
      });
  }, [student]);

  const handlePaystackPayment = async () => {
    if (!student || !profile) return;
    setProcessing(true);
    setError(null);
    setMessage(null);

    try {
      const plan = SUBSCRIPTION_PLANS[selectedPlan];
      const res = await fetch('/api/paystack/initialize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          studentId: student.id,
          email: profile.email,
          planType: selectedPlan,
          amountNgn: plan.amountNgn,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not initialize payment');

      if (data.authorization_url) {
        window.location.href = data.authorization_url;
      } else {
        setMessage(
          data.message ||
            'Paystack is in test/preview mode. Add PAYSTACK_SECRET_KEY in .env.local for live checkout.'
        );
        await refreshSession();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Payment initialization failed');
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">Subscription &amp; Payments</h1>
        <p className="text-sm text-slate-500">
          Manage your Giant Strides learning access plan. Historical academic records are always preserved.
        </p>
      </div>

      {/* Current Subscription Summary */}
      <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Current Subscription Status
            </div>
            <div className="mt-2 flex items-center gap-3">
              <SubscriptionBadge status={subscription?.status} />
              <span className="text-sm font-semibold text-slate-700">
                {subscription?.plan_type
                  ? SUBSCRIPTION_PLANS[subscription.plan_type]?.label
                  : 'Monthly Plan (₦20,000)'}
              </span>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4 text-sm sm:text-right">
            <div>
              <div className="text-xs text-slate-500">Start Date</div>
              <div className="font-bold text-slate-900">{subscription?.start_date || '—'}</div>
            </div>
            <div>
              <div className="text-xs text-slate-500">Expiry Date</div>
              <div className="font-bold text-slate-900">{subscription?.expiry_date || '—'}</div>
            </div>
          </div>
        </div>
      </div>

      {error && (
        <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-sm text-rose-800">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
          <span>{error}</span>
        </div>
      )}

      {message && (
        <div className="flex items-start gap-2 rounded-xl border border-blue-200 bg-blue-50 p-3.5 text-sm text-blue-900">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-blue-700" />
          <span>{message}</span>
        </div>
      )}

      {/* Plan Selection */}
      <div>
        <h2 className="mb-3 text-base font-bold text-slate-900">Choose a Renewal Plan</h2>
        <div className="grid gap-4 md:grid-cols-3">
          {(Object.keys(SUBSCRIPTION_PLANS) as SubscriptionPlan[]).map((key) => {
            const plan = SUBSCRIPTION_PLANS[key];
            const active = selectedPlan === key;
            return (
              <button
                type="button"
                key={key}
                onClick={() => setSelectedPlan(key)}
                className={`flex flex-col justify-between rounded-2xl border p-5 text-left transition ${
                  active
                    ? 'border-blue-800 bg-blue-50/70 ring-2 ring-blue-700/20'
                    : 'border-slate-200 bg-white hover:border-blue-300'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-bold text-slate-900">{plan.label}</span>
                    {active && <CheckCircle2 className="h-5 w-5 text-blue-800" />}
                  </div>
                  <div className="mt-2 text-2xl font-extrabold text-blue-950">
                    {formatNaira(plan.amountNgn)}
                  </div>
                  <p className="mt-2 text-xs text-slate-600">{plan.description}</p>
                </div>
              </button>
            );
          })}
        </div>

        <div className="mt-5 flex flex-col items-start justify-between gap-4 rounded-2xl bg-gradient-to-r from-[#0033E0] to-[#001BB4] p-5 text-white sm:flex-row sm:items-center">
          <div className="flex items-center gap-3">
            <ShieldCheck className="h-7 w-7 text-yellow-400 shrink-0" />
            <div>
              <div className="font-bold">
                Pay {formatNaira(SUBSCRIPTION_PLANS[selectedPlan].amountNgn)} via Paystack
              </div>
              <div className="text-xs text-blue-200">
                Instant webhook verification &amp; automatic account activation
              </div>
            </div>
          </div>
          <button
            onClick={handlePaystackPayment}
            disabled={processing}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-yellow-400 px-6 py-3 text-sm font-extrabold text-blue-950 hover:bg-yellow-300 disabled:opacity-60 sm:w-auto"
          >
            <CreditCard className="h-4 w-4" />
            {processing ? 'Connecting to Paystack...' : 'Pay Now with Paystack'}
          </button>
        </div>
      </div>

      {/* Payment History */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
        <h2 className="mb-4 text-base font-bold text-slate-900">Payment History</h2>
        {payments.length === 0 ? (
          <p className="text-sm text-slate-500">No payments recorded yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs font-bold uppercase text-slate-500">
                <tr>
                  <th className="px-3 py-2.5">Date</th>
                  <th className="px-3 py-2.5">Amount</th>
                  <th className="px-3 py-2.5">Reference</th>
                  <th className="px-3 py-2.5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {payments.map((p) => (
                  <tr key={p.id}>
                    <td className="px-3 py-2.5 text-slate-700">
                      {(p.paid_at || p.created_at).slice(0, 10)}
                    </td>
                    <td className="px-3 py-2.5 font-bold text-slate-900">
                      {formatNaira(p.amount_ngn)}
                    </td>
                    <td className="px-3 py-2.5 font-mono text-xs text-slate-500">
                      {p.paystack_reference || '—'}
                    </td>
                    <td className="px-3 py-2.5">
                      <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-semibold capitalize text-emerald-800">
                        {p.status}
                      </span>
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
