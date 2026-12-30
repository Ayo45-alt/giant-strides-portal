'use client';

import React from 'react';
import type {
  ApprovalStatus,
  PerformanceIndicator,
  SubscriptionStatus,
} from '@/types/database';

export function BrandLogo({ compact = false }: { compact?: boolean }) {
  return (
    <div className="flex items-center gap-2.5">
      <span className="inline-flex shrink-0 items-center rounded-lg bg-white p-1.5 shadow-sm">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logo.png" alt="Giant Strides Online School" className="h-8 w-auto" />
      </span>
      {!compact && (
        <div className="leading-tight">
          <div className="text-sm font-extrabold tracking-tight text-white">
            GIANT STRIDES
          </div>
          <div className="text-[11px] font-medium text-blue-200">
            Online School Portal
          </div>
        </div>
      )}
    </div>
  );
}

export function PerformanceBadge({ status }: { status: PerformanceIndicator }) {
  const styles: Record<PerformanceIndicator, { bg: string; dot: string; label: string }> = {
    green: {
      bg: 'bg-emerald-50 text-emerald-700 border-emerald-200',
      dot: 'bg-emerald-500',
      label: 'On Track',
    },
    amber: {
      bg: 'bg-amber-50 text-amber-800 border-amber-200',
      dot: 'bg-amber-500',
      label: 'Needs Attention',
    },
    red: {
      bg: 'bg-rose-50 text-rose-700 border-rose-200',
      dot: 'bg-rose-500',
      label: 'Requires Intervention',
    },
  };
  const cfg = styles[status] || styles.green;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${cfg.bg}`}
    >
      <span className={`h-2 w-2 rounded-full ${cfg.dot}`} />
      {cfg.label}
    </span>
  );
}

export function SubscriptionBadge({ status }: { status?: SubscriptionStatus | null }) {
  const map: Record<SubscriptionStatus, { cls: string; label: string }> = {
    active: { cls: 'bg-emerald-100 text-emerald-800', label: 'Active' },
    pending_payment: { cls: 'bg-amber-100 text-amber-800', label: 'Pending Payment' },
    payment_due: { cls: 'bg-blue-100 text-blue-800', label: 'Payment Due' },
    grace_period: { cls: 'bg-orange-100 text-orange-800', label: 'Grace Period' },
    suspended: { cls: 'bg-rose-100 text-rose-800', label: 'Suspended' },
  };
  const cfg = map[status || 'pending_payment'];

  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${cfg.cls}`}>
      {cfg.label}
    </span>
  );
}

export function ApprovalBadge({ status }: { status: ApprovalStatus }) {
  const map: Record<ApprovalStatus, { cls: string; label: string }> = {
    approved: { cls: 'bg-emerald-100 text-emerald-800', label: 'Approved' },
    pending: { cls: 'bg-amber-100 text-amber-800', label: 'Pending Approval' },
    suspended: { cls: 'bg-rose-100 text-rose-800', label: 'Suspended' },
    inactive: { cls: 'bg-slate-200 text-slate-700', label: 'Inactive' },
  };
  const cfg = map[status] || map.pending;

  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${cfg.cls}`}>
      {cfg.label}
    </span>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
      <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-blue-50 text-blue-700">
        {icon}
      </div>
      <h3 className="text-base font-bold text-slate-900">{title}</h3>
      <p className="mt-1 max-w-sm text-sm text-slate-500">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
