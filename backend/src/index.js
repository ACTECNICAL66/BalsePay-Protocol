import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { openStore } from './store.js';
import { makeServer } from './server.js';
import { webhookConfig, webhookRoutes, startWebhookWorker } from './webhook.js';
import { startDetector } from './detector.js';

// Protect newly created database files even when the parent directory is shared.
process.umask(0o077);
const apiKey = process.env.BALSEPAY_API_KEY;
if (!apiKey || Buffer.byteLength(apiKey) < 32 || /\s/.test(apiKey)) throw new Error('Set BALSEPAY_API_KEY to a random secret of at least 32 bytes without whitespace.');
const port = Number(process.env.PORT ?? '8787');
if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('Invalid PORT.');
const path = resolve(process.env.BALSEPAY_DB_PATH ?? './data/balsepay.sqlite');
mkdirSync(dirname(path), { recursive: true, mode: 0o700 });
const detect = process.env.BALSEPAY_AUTO_DETECT ?? '0';
if (detect !== '0' && detect !== '1') throw new Error('BALSEPAY_AUTO_DETECT must be 0 or 1.');
const webhook = webhookRoutes(webhookConfig(process.env.BALSEPAY_WEBHOOK_URL, process.env.BALSEPAY_WEBHOOK_SECRET), process.env.BALSEPAY_MERCHANT_WEBHOOKS);
const store = openStore(path);
for (const id of webhook.merchants.keys()) {
  if (!store.getMerchant(id)) { store.close(); throw new Error('Webhook configuration refers to an unknown merchant.'); }
}
const stopWorker = webhook.legacy || webhook.merchants.size ? startWebhookWorker(store, webhook) : async () => {};
const stopDetector = detect === '1' ? startDetector(store) : async () => {};
const communityOrigin = process.env.BALSEPAY_COMMUNITY_ORIGIN ?? null;
const server = makeServer({ store, apiKey, detectorEnabled: detect === '1', idempotencySecret: process.env.BALSEPAY_IDEMPOTENCY_SECRET ?? null, communityOrigin });
server.listen(port, process.env.HOST ?? '127.0.0.1', () => console.log(`Testnet-only API listening on port ${port}`));
for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => server.close(async () => { await Promise.all([stopWorker(), stopDetector()]); store.close(); process.exit(0); }));
