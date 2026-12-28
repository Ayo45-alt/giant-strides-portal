import { NextResponse } from 'next/server';

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const makeWebhookUrl = process.env.MAKE_WEBHOOK_URL;

    if (makeWebhookUrl && !makeWebhookUrl.includes('your-webhook-id')) {
      await fetch(makeWebhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...body,
          timestamp: new Date().toISOString(),
          source: 'giant-strides-portal',
        }),
      });
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : 'Dispatch error' },
      { status: 500 }
    );
  }
}
