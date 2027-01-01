import { createServerSupabaseClient } from '@/lib/supabase/server';

export type StaffRole = 'super_admin' | 'programme_manager' | 'admin';

export async function requireStaffOrCron(
  req: Request,
  allowedRoles: StaffRole[] = ['super_admin', 'programme_manager', 'admin']
): Promise<
  | { ok: true; via: 'cron' }
  | { ok: true; via: 'user'; userId: string; role: string; email: string | null }
  | { ok: false }
> {
  const cronSecret = process.env.CRON_SECRET;
  const authHeader = req.headers.get('authorization');
  if (cronSecret && authHeader === `Bearer ${cronSecret}`) {
    return { ok: true, via: 'cron' };
  }

  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false };

  const { data: profile } = await supabase
    .from('profiles')
    .select('id, role, email')
    .eq('id', user.id)
    .single();

  if (!profile || !allowedRoles.includes(profile.role as StaffRole)) {
    return { ok: false };
  }

  return {
    ok: true,
    via: 'user',
    userId: profile.id,
    role: profile.role,
    email: profile.email ?? user.email ?? null,
  };
}
