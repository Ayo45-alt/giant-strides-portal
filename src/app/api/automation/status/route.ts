import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { requireStaffOrCron } from '@/lib/server-auth';
import { getMakeWebhookConfig } from '@/lib/server-webhook';

export async function GET(req: Request) {
  const actor = await requireStaffOrCron(req);
  if (!actor.ok) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const make = getMakeWebhookConfig();
  const resendConfigured = Boolean(
    process.env.RESEND_API_KEY &&
      !process.env.RESEND_API_KEY.includes('your_resend') &&
      process.env.RESEND_API_KEY.includes('re_')
  );
  const paystackConfigured = Boolean(
    process.env.PAYSTACK_SECRET_KEY && !process.env.PAYSTACK_SECRET_KEY.includes('your_paystack')
  );
  const serviceRoleConfigured = Boolean(
    process.env.SUPABASE_SERVICE_ROLE_KEY &&
      !process.env.SUPABASE_SERVICE_ROLE_KEY.includes('your-supabase')
  );

  let logs: Array<{
    id: string;
    event: string;
    status: string;
    http_status: number | null;
    recipient_count: number;
    error_message: string | null;
    created_at: string;
  }> = [];
  let logsWarning: string | null = null;

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (supabaseUrl && serviceKey && serviceRoleConfigured) {
    const adminClient = createClient(supabaseUrl, serviceKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const { data, error } = await adminClient
      .from('automation_logs')
      .select('id, event, status, http_status, recipient_count, error_message, created_at')
      .order('created_at', { ascending: false })
      .limit(20);

    if (error) {
      logsWarning =
        error.code === '42P01' || error.code === 'PGRST205'
          ? 'Table automation_logs is missing. Run supabase/migrations/007_automation_logs.sql.'
          : error.message;
    } else {
      logs = data ?? [];
    }
  } else {
    logsWarning = 'SUPABASE_SERVICE_ROLE_KEY is missing, so delivery logs cannot be read.';
  }

  return NextResponse.json({
    make,
    env: {
      resendConfigured,
      paystackConfigured,
      serviceRoleConfigured,
      cronSecretConfigured: Boolean(process.env.CRON_SECRET),
    },
    logs,
    logsWarning,
  });
}
