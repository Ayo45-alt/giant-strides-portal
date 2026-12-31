export async function postMakeWebhook(payload: Record<string, unknown>) {
  const makeWebhookUrl = process.env.MAKE_WEBHOOK_URL;
  if (!makeWebhookUrl || makeWebhookUrl.includes('your-webhook-id')) return;

  try {
    await fetch(makeWebhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...payload,
        timestamp: new Date().toISOString(),
        source: 'giant-strides-portal',
      }),
    });
  } catch (err) {
    console.warn('Server Make webhook failed:', err);
  }
}
