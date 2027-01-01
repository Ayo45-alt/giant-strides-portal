import { NextResponse } from 'next/server';
import { requireStaffOrCron } from '@/lib/server-auth';
import { getMakeWebhookConfig, postMakeWebhook } from '@/lib/server-webhook';

export async function POST(req: Request) {
  const actor = await requireStaffOrCron(req);
  if (!actor.ok) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  let body: { recipientEmail?: string } = {};
  try {
    body = (await req.json()) as { recipientEmail?: string };
  } catch {
    // Empty body is fine.
  }

  const recipientEmail =
    body.recipientEmail?.trim() ||
    (actor.via === 'user' ? actor.email ?? undefined : undefined) ||
    process.env.AUTOMATION_TEST_EMAIL ||
    'test@example.com';

  const result = await postMakeWebhook({
    event: 'automation_test',
    recipientEmail,
    studentName: 'Portal Test',
    data: {
      message: 'This is a test event from the Giant Strides portal automation health check.',
      triggeredBy: actor.via,
    },
  });

  return NextResponse.json(
    {
      ok: result.ok,
      status: result.status ?? null,
      skipped: result.skipped ?? false,
      error: result.error ?? null,
      recipientEmail,
      make: getMakeWebhookConfig(),
    },
    { status: result.ok ? 200 : 502 }
  );
}
