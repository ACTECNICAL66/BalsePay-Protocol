import { createHmac } from 'node:crypto';

// Only the trusted operator configures destinations, never an API request parameter.
export function webhookConfig(url, secret) {
  if (!url && !secret) return null;
  if (!url || !secret || Buffer.byteLength(secret) < 32 || /\s/.test(secret)) throw new Error('Set both BALSEPAY_WEBHOOK_URL and a webhook secret of at least 32 bytes without whitespace.');
  let target;
  try { target = new URL(url); } catch { throw new Error('Invalid webhook URL.'); }
  if (target.protocol !== 'https:' || !target.hostname || target.username || target.password || target.hash) throw new Error('Webhook URL must be HTTPS without credentials or fragment.');
  return { url: target.href, secret };
}

// Legacy events and each merchant have an explicit, independent destination.
// No fallback to the legacy receiver for merchant events, including old pending events.
export function webhookRoutes(legacy, raw) {
  let entries = [];
  if (raw) {
    try { entries = JSON.parse(raw); } catch { throw new Error('BALSEPAY_MERCHANT_WEBHOOKS must be a JSON array.'); }
    if (!Array.isArray(entries) || entries.length > 1000) throw new Error('BALSEPAY_MERCHANT_WEBHOOKS must be a JSON array of at most 1000 entries.');
  }
  const merchants = new Map();
  for (const entry of entries) {
    if (!entry || typeof entry !== 'object' || Array.isArray(entry) ||
        Object.keys(entry).sort().join(',') !== 'merchantId,secret,url' ||
        typeof entry.merchantId !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(entry.merchantId) ||
        typeof entry.url !== 'string' || typeof entry.secret !== 'string' || merchants.has(entry.merchantId)) {
      throw new Error('Invalid or duplicate merchant webhook configuration.');
    }
    const route = webhookConfig(entry.url, entry.secret);
    if (!route) throw new Error('Each merchant webhook requires a URL and secret.');
    merchants.set(entry.merchantId, route);
  }
  return { legacy, merchants };
}

export async function dispatchWebhook(store, config, { transport = fetch, now = () => new Date() } = {}) {
  // The old single-route shape is retained for direct callers, but applies only to legacy events.
  const routes = config.merchants ? config : { legacy: config, merchants: new Map() };
  const started = now();
  const event = store.claimWebhook(started.toISOString(), new Date(started.getTime() + 60_000).toISOString(),
    { legacy: Boolean(routes.legacy), merchantIds: [...routes.merchants.keys()] });
  if (!event) return false;
  const route = event.merchantId === null ? routes.legacy : routes.merchants.get(event.merchantId);
  const timestamp = String(Math.floor(started.getTime() / 1000));
  const signature = createHmac('sha256', route.secret).update(`${timestamp}.${event.payload}`).digest('hex');
  let status = null, delivered = false;
  try {
    const response = await transport(route.url, { method: 'POST', redirect: 'error', signal: AbortSignal.timeout(10_000),
      headers: { 'Content-Type': 'application/json', 'X-BalsePay-Event-Id': event.id,
        'X-BalsePay-Timestamp': timestamp, 'X-BalsePay-Signature': `v1=${signature}` }, body: event.payload });
    status = response.status; delivered = status >= 200 && status < 300;
    // No response content is needed; do not persist or log an untrusted receiver body.
    if (response.body) await response.body.cancel().catch(() => {});
  } catch { /* keep the event for retry; do not log secrets or remote errors */ }
  const completed = now();
  const delay = Math.min(3_600_000, 5_000 * 2 ** Math.min(event.attempts - 1, 10));
  store.finishWebhook(event, delivered ? completed.toISOString() : null,
    new Date(completed.getTime() + (delivered ? 0 : delay)).toISOString(), status);
  return true;
}

export function startWebhookWorker(store, config) {
  let stopped = false, timer, running = Promise.resolve();
  const tick = () => {
    if (stopped) return;
    running = dispatchWebhook(store, config).catch(() => { console.error('Webhook worker failed; will retry.'); })
      .finally(() => { if (!stopped) timer = setTimeout(tick, 5000); });
  };
  tick();
  return async () => { stopped = true; clearTimeout(timer); await running; };
}
