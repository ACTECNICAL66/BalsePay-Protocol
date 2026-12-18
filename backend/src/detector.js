import { HorizonUnavailable, VerificationMismatch, TransactionNotFound, scanTestnetAccount, verifyTestnetPayment } from './horizon.js';

// Auto-detection is opt-in. A listing is a hint; only the full verifier can mark a payment.
export async function detectOnce(store, { transport = fetch, now = () => new Date() } = {}) {
  const started = now();
  const item = store.claimDetection(started.toISOString(), new Date(started.getTime() + 600_000).toISOString());
  if (!item) return false;
  let cursor = item.cursor, error = null, count = 0;
  try {
    const records = await scanTestnetAccount(item.destination, cursor, transport);
    count = records.length;
    for (const candidate of records) {
      if (candidate.memo_type !== 'text' || candidate.memo !== item.memo) continue;
      try {
        const evidence = await verifyTestnetPayment(item, candidate.hash, transport);
        const outcome = store.markDetected(item.checkoutHash, evidence, now().toISOString());
        // A conflict cannot credit this checkout. Another matching payment may exist on this page.
        if (outcome !== 'conflict') break;
      } catch (e) {
        if (e instanceof TransactionNotFound) throw new HorizonUnavailable('Listed transaction temporarily unavailable.');
        if (e instanceof VerificationMismatch) continue;
        throw e;
      }
    }
    cursor = records.at(-1)?.paging_token ?? cursor;
  } catch (e) {
    // Do not advance the page on a failed or incomplete verification.
    error = e instanceof HorizonUnavailable ? 'horizon_unavailable' : 'scan_failed';
  }
  const completed = now();
  const delay = error || count < 10 ? 30_000 : 5_000;
  store.finishDetection(item, cursor, new Date(completed.getTime() + delay).toISOString(), completed.toISOString(), error);
  return true;
}
export function startDetector(store) {
  let stopped = false, timer, running = Promise.resolve();
  const tick = () => {
    if (stopped) return;
    running = detectOnce(store).catch(() => { console.error('Testnet detector failed; will retry.'); })
      .finally(() => { if (!stopped) timer = setTimeout(tick, 5000); });
  };
  tick();
  return async () => { stopped = true; clearTimeout(timer); await running; };
}
