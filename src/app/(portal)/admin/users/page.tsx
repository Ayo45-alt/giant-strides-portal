'use client';

import React, { useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { useAuth } from '@/components/AuthProvider';
import { logAuditAction } from '@/lib/integrations';
import type { Profile, UserRole } from '@/types/database';

export default function AdminUsersPage() {
  const { user } = useAuth();
  const [profiles, setProfiles] = useState<Profile[]>([]);

  const load = async () => {
    const supabase = createClient();
    const { data } = await supabase
      .from('profiles')
      .select('*')
      .order('created_at', { ascending: false });
    setProfiles(data ?? []);
  };

  useEffect(() => {
    load();
  }, []);

  const updateRole = async (id: string, role: UserRole) => {
    const supabase = createClient();
    await supabase.from('profiles').update({ role }).eq('id', id);
    if (user) {
      await logAuditAction({
        actorId: user.id,
        action: `change_role_to_${role}`,
        targetTable: 'profiles',
        targetId: id,
      });
    }
    load();
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">Users &amp; Role Management</h1>
        <p className="text-sm text-slate-500">
          Promote staff accounts to Tutor, Programme Manager, or Super Administrator.
        </p>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs font-bold uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Name</th>
                <th className="px-4 py-3">Email</th>
                <th className="px-4 py-3">Role</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {profiles.map((p) => (
                <tr key={p.id}>
                  <td className="px-4 py-3 font-bold text-slate-900">{p.full_name}</td>
                  <td className="px-4 py-3 text-slate-600">{p.email}</td>
                  <td className="px-4 py-3">
                    <select
                      value={p.role}
                      onChange={(e) => updateRole(p.id, e.target.value as UserRole)}
                      className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold"
                    >
                      <option value="student">Student</option>
                      <option value="referral_partner">Referral Partner</option>
                      <option value="tutor">Tutor</option>
                      <option value="admin">Admin (Read-Only Students, Full Tutors)</option>
                      <option value="programme_manager">Programme Manager</option>
                      <option value="super_admin">Super Administrator</option>
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
