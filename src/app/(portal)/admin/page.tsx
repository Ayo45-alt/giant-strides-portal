'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ShieldCheck, Users, Settings, ClipboardList, ArrowRight } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { formatNaira } from '@/lib/accountability';

export default function AdminOverviewPage() {
  const [stats, setStats] = useState({
    students: 0,
    staff: 0,
    cohorts: 0,
    revenue: 0,
  });

  useEffect(() => {
    const supabase = createClient();
    Promise.all([
      supabase.from('students').select('id', { count: 'exact', head: true }),
      supabase
        .from('profiles')
        .select('id', { count: 'exact', head: true })
        .in('role', ['programme_manager', 'tutor', 'super_admin']),
      supabase.from('cohorts').select('id', { count: 'exact', head: true }),
      supabase.from('payments').select('amount_ngn').eq('status', 'success'),
    ]).then(([st, sf, ch, pay]) => {
      const totalRev = (pay.data ?? []).reduce((a, b) => a + Number(b.amount_ngn || 0), 0);
      setStats({
        students: st.count ?? 0,
        staff: sf.count ?? 0,
        cohorts: ch.count ?? 0,
        revenue: totalRev,
      });
    });
  }, []);

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-7">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-500">
          <ShieldCheck className="h-4 w-4 text-[#002CFF]" /> Founder / Super Administrator
        </div>
        <h1 className="mt-2 text-2xl font-extrabold text-slate-900 sm:text-3xl">
          Giant Strides Executive Control
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Full oversight of cohorts, staff permissions, programme rules, revenue, and audit logs.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="text-xs font-bold uppercase text-slate-500">Total Students</div>
          <div className="mt-2 text-2xl font-extrabold text-slate-900">{stats.students}</div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="text-xs font-bold uppercase text-slate-500">Staff Accounts</div>
          <div className="mt-2 text-2xl font-extrabold text-slate-900">{stats.staff}</div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="text-xs font-bold uppercase text-slate-500">Active Cohorts</div>
          <div className="mt-2 text-2xl font-extrabold text-slate-900">{stats.cohorts}</div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="text-xs font-bold uppercase text-slate-500">Verified Revenue</div>
          <div className="mt-2 text-2xl font-extrabold text-emerald-700">
            {formatNaira(stats.revenue)}
          </div>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        {[
          {
            title: 'Users & Role Permissions',
            desc: 'Assign Programme Managers, Tutors, and Super Admins.',
            href: '/admin/users',
            icon: <Users className="h-5 w-5 text-blue-800" />,
          },
          {
            title: 'Programme & Cohort Settings',
            desc: 'Configure deadlines, reminder times, fees, and cohorts.',
            href: '/admin/settings',
            icon: <Settings className="h-5 w-5 text-blue-800" />,
          },
          {
            title: 'System Audit Logs',
            desc: 'Inspect score corrections, approvals, and security events.',
            href: '/admin/audit-logs',
            icon: <ClipboardList className="h-5 w-5 text-blue-800" />,
          },
        ].map((card) => (
          <Link
            key={card.href}
            href={card.href}
            className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs hover:border-blue-300"
          >
            <div>
              <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50">
                {card.icon}
              </div>
              <h2 className="font-bold text-slate-900">{card.title}</h2>
              <p className="mt-1 text-xs text-slate-500">{card.desc}</p>
            </div>
            <div className="mt-4 inline-flex items-center gap-1 text-xs font-bold text-blue-800">
              Open <ArrowRight className="h-3.5 w-3.5" />
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
