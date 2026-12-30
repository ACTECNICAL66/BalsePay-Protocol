import { DatabaseSync } from 'node:sqlite';
import { createHash, randomUUID } from 'node:crypto';
const hash = value => createHash('sha256').update(value).digest('hex');
export function openStore(filename) {
  const db = new DatabaseSync(filename);
  db.exec(`PRAGMA journal_mode = WAL; PRAGMA busy_timeout = 5000;
    CREATE TABLE IF NOT EXISTS profiles (
      public_key TEXT PRIMARY KEY, nickname TEXT NOT NULL COLLATE NOCASE UNIQUE, updated_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS messages (
      id TEXT PRIMARY KEY, sender_public_key TEXT NOT NULL, content TEXT NOT NULL, payment_proposal TEXT, created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS messages_recent ON messages(created_at DESC, id DESC);
    CREATE TABLE IF NOT EXISTS checkout_requests (
      token_hash TEXT PRIMARY KEY, destination TEXT NOT NULL, amount TEXT NOT NULL,
      description TEXT, memo TEXT NOT NULL, created_at TEXT NOT NULL
    );`);
  // Migration is additive: retain existing checkout requests from the first prototype.
  db.exec('BEGIN IMMEDIATE');
  try {
    const columns = new Set(db.prepare('PRAGMA table_info(checkout_requests)').all().map(row => row.name));
    for (const [column, type] of [['transaction_hash','TEXT'], ['operation_id','TEXT'], ['ledger','INTEGER'], ['verified_at','TEXT'], ['merchant_id','TEXT'], ['expires_at','TEXT'], ['review_required','INTEGER NOT NULL DEFAULT 0']]) {
      if (!columns.has(column)) db.exec(`ALTER TABLE checkout_requests ADD COLUMN ${column} ${type}`);
    }
    const messageColumns = new Set(db.prepare('PRAGMA table_info(messages)').all().map(row => row.name));
    if (!messageColumns.has('payment_proposal')) db.exec('ALTER TABLE messages ADD COLUMN payment_proposal TEXT');
    db.exec(`CREATE TABLE IF NOT EXISTS merchants (id TEXT PRIMARY KEY, name TEXT NOT NULL, created_at TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS merchant_keys (id TEXT PRIMARY KEY, merchant_id TEXT NOT NULL, key_hash TEXT NOT NULL UNIQUE, created_at TEXT NOT NULL, revoked_at TEXT);
      CREATE INDEX IF NOT EXISTS merchant_keys_by_merchant ON merchant_keys(merchant_id, created_at);
      CREATE INDEX IF NOT EXISTS checkouts_by_merchant ON checkout_requests(merchant_id);
      CREATE TABLE IF NOT EXISTS payment_idempotency (
        scope TEXT NOT NULL, key_hash TEXT NOT NULL, request_hash TEXT NOT NULL,
        checkout_hash TEXT NOT NULL UNIQUE, created_at TEXT NOT NULL,
        PRIMARY KEY(scope, key_hash)
      );
      CREATE TABLE IF NOT EXISTS webhook_outbox (
      id TEXT PRIMARY KEY, checkout_hash TEXT NOT NULL UNIQUE, payload TEXT NOT NULL,
      attempts INTEGER NOT NULL DEFAULT 0, next_attempt_at TEXT NOT NULL,
      lease_id TEXT, lease_until TEXT, delivered_at TEXT, last_status INTEGER
    );
      CREATE TABLE IF NOT EXISTS webhook_attempts (
        lease_id TEXT PRIMARY KEY, event_id TEXT NOT NULL, started_at TEXT NOT NULL,
        finished_at TEXT, http_status INTEGER, outcome TEXT,
        FOREIGN KEY(event_id) REFERENCES webhook_outbox(id)
      );
      CREATE INDEX IF NOT EXISTS webhook_attempt_event ON webhook_attempts(event_id, started_at DESC);
      CREATE TABLE IF NOT EXISTS detector_checkpoints (
        checkout_hash TEXT PRIMARY KEY, cursor TEXT NOT NULL DEFAULT '0', next_scan_at TEXT NOT NULL,
        lease_id TEXT, lease_until TEXT, last_scan_at TEXT, last_error TEXT
      );
      INSERT OR IGNORE INTO detector_checkpoints (checkout_hash, next_scan_at)
        SELECT token_hash, created_at FROM checkout_requests WHERE transaction_hash IS NULL;
      CREATE INDEX IF NOT EXISTS detector_due ON detector_checkpoints(next_scan_at);
      CREATE INDEX IF NOT EXISTS webhook_pending ON webhook_outbox(delivered_at, next_attempt_at);
      CREATE UNIQUE INDEX IF NOT EXISTS unique_checkout_memo ON checkout_requests(memo);
      CREATE UNIQUE INDEX IF NOT EXISTS unique_verified_transaction ON checkout_requests(transaction_hash) WHERE transaction_hash IS NOT NULL;
      CREATE UNIQUE INDEX IF NOT EXISTS unique_verified_operation ON checkout_requests(operation_id) WHERE operation_id IS NOT NULL; COMMIT;`);
  } catch (e) { db.exec('ROLLBACK'); db.close(); throw e; }
  const insertCheckpoint = db.prepare('INSERT INTO detector_checkpoints (checkout_hash, next_scan_at) VALUES (?, ?)');
  const insert = db.prepare('INSERT INTO checkout_requests (token_hash, destination, amount, description, memo, created_at, merchant_id, expires_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)');
  const get = db.prepare('SELECT destination, amount, description, memo, created_at AS createdAt, transaction_hash AS transactionHash, operation_id AS operationId, ledger, verified_at AS verifiedAt, expires_at AS expiresAt, review_required AS reviewRequired FROM checkout_requests WHERE token_hash = ?');
  const getScoped = db.prepare('SELECT destination, amount, description, memo, created_at AS createdAt, transaction_hash AS transactionHash, operation_id AS operationId, ledger, verified_at AS verifiedAt, expires_at AS expiresAt, review_required AS reviewRequired FROM checkout_requests WHERE token_hash = ? AND merchant_id = ?');
  const profileUpsert = db.prepare('INSERT INTO profiles (public_key, nickname, updated_at) VALUES (?, ?, ?) ON CONFLICT(public_key) DO UPDATE SET nickname=excluded.nickname, updated_at=excluded.updated_at');
  const profileByKey = db.prepare('SELECT nickname, updated_at AS updatedAt FROM profiles WHERE public_key = ?');
  const addCommunityMessage = db.prepare('INSERT INTO messages (id, sender_public_key, content, payment_proposal, created_at) VALUES (?, ?, ?, ?, ?)');
  const recentCommunityMessages = db.prepare(`SELECT m.id, m.sender_public_key AS senderPublicKey, m.content, m.payment_proposal AS paymentProposalJson, m.created_at AS createdAt, p.nickname
    FROM messages m LEFT JOIN profiles p ON p.public_key=m.sender_public_key ORDER BY m.created_at DESC, m.id DESC LIMIT 50`);
  const insertMerchant = db.prepare('INSERT INTO merchants (id, name, created_at) VALUES (?, ?, ?)');
  const getMerchant = db.prepare('SELECT id, name, created_at AS createdAt FROM merchants WHERE id = ?');
  const merchants = db.prepare('SELECT id, name, created_at AS createdAt FROM merchants ORDER BY rowid DESC LIMIT 100');
  const insertKey = db.prepare('INSERT INTO merchant_keys (id, merchant_id, key_hash, created_at) VALUES (?, ?, ?, ?)');
  const merchantKey = db.prepare('SELECT merchant_id AS merchantId FROM merchant_keys WHERE key_hash = ? AND revoked_at IS NULL');
  const merchantKeys = db.prepare('SELECT id, created_at AS createdAt, revoked_at AS revokedAt FROM merchant_keys WHERE merchant_id = ? ORDER BY rowid DESC LIMIT 100');
  const revokeKey = db.prepare('UPDATE merchant_keys SET revoked_at = ? WHERE merchant_id = ? AND id = ? AND revoked_at IS NULL');
  const getKey = db.prepare('SELECT id FROM merchant_keys WHERE merchant_id = ? AND id = ?');
  const getIdempotency = db.prepare('SELECT request_hash AS requestHash, checkout_hash AS checkoutHash FROM payment_idempotency WHERE scope = ? AND key_hash = ?');
  const addIdempotency = db.prepare('INSERT INTO payment_idempotency(scope, key_hash, request_hash, checkout_hash, created_at) VALUES (?, ?, ?, ?, ?)');
  const mark = db.prepare(`UPDATE OR IGNORE checkout_requests SET transaction_hash = ?, operation_id = ?, ledger = ?, verified_at = ?, review_required = CASE WHEN expires_at IS NOT NULL AND ? >= expires_at THEN 1 ELSE 0 END WHERE token_hash = ? AND transaction_hash IS NULL`);
  const addEvent = db.prepare('INSERT INTO webhook_outbox (id, checkout_hash, payload, next_attempt_at) VALUES (?, ?, ?, ?)');
  const ready = db.prepare(`SELECT w.id, w.payload, w.attempts, p.merchant_id AS merchantId
    FROM webhook_outbox w JOIN checkout_requests p ON p.token_hash = w.checkout_hash
    WHERE w.delivered_at IS NULL AND w.next_attempt_at <= ? AND (w.lease_until IS NULL OR w.lease_until <= ?)
    AND ((p.merchant_id IS NULL AND ? = 1) OR p.merchant_id IN (SELECT value FROM json_each(?)))
    ORDER BY w.next_attempt_at, w.id LIMIT 1`);
  const claim = db.prepare('UPDATE webhook_outbox SET lease_id = ?, lease_until = ?, attempts = attempts + 1 WHERE id = ?');
  const finish = db.prepare(`UPDATE webhook_outbox SET delivered_at = ?, next_attempt_at = ?, last_status = ?, lease_id = NULL, lease_until = NULL
    WHERE id = ? AND lease_id = ? AND delivered_at IS NULL`);
  const addAttempt = db.prepare('INSERT INTO webhook_attempts (lease_id, event_id, started_at) VALUES (?, ?, ?)');
  const closeAttempt = db.prepare('UPDATE webhook_attempts SET finished_at = ?, http_status = ?, outcome = ? WHERE lease_id = ?');
  const listEvents = db.prepare(`SELECT w.rowid AS cursor, w.id, w.payload, w.attempts, w.next_attempt_at AS nextAttemptAt,
    w.lease_until AS leaseUntil, w.delivered_at AS deliveredAt, w.last_status AS lastStatus
    FROM webhook_outbox w JOIN checkout_requests p ON p.token_hash = w.checkout_hash
    WHERE w.rowid < ? AND (? IS NULL OR p.merchant_id = ?) ORDER BY w.rowid DESC LIMIT 26`);
  const details = db.prepare(`SELECT w.id, w.payload, w.attempts, w.next_attempt_at AS nextAttemptAt, w.lease_until AS leaseUntil,
    w.delivered_at AS deliveredAt, w.last_status AS lastStatus FROM webhook_outbox w JOIN checkout_requests p ON p.token_hash = w.checkout_hash
    WHERE w.id = ? AND (? IS NULL OR p.merchant_id = ?)`);
  const listAttempts = db.prepare(`SELECT started_at AS startedAt, finished_at AS finishedAt, http_status AS httpStatus, outcome
    FROM webhook_attempts WHERE event_id = ? ORDER BY rowid DESC LIMIT 50`);
  const reschedule = db.prepare(`UPDATE webhook_outbox SET delivered_at = NULL, next_attempt_at = ?, lease_id = NULL, lease_until = NULL
    WHERE id = ? AND (lease_until IS NULL OR lease_until <= ?) AND (? IS NULL OR checkout_hash IN (SELECT token_hash FROM checkout_requests WHERE merchant_id = ?))`);
  const reviewList = db.prepare(`SELECT rowid AS cursor, memo, destination, amount, created_at AS createdAt,
    expires_at AS expiresAt, transaction_hash AS transactionHash, operation_id AS operationId, ledger, verified_at AS verifiedAt
    FROM checkout_requests WHERE review_required = 1 AND rowid < ? AND (? IS NULL OR merchant_id = ?)
    ORDER BY rowid DESC LIMIT 26`);
  const detectorStats = db.prepare(`SELECT COUNT(*) AS pending, COUNT(d.last_scan_at) AS scanned,
    COALESCE(SUM(CASE WHEN d.last_error IS NOT NULL THEN 1 ELSE 0 END), 0) AS errors
    FROM detector_checkpoints d JOIN checkout_requests p ON p.token_hash = d.checkout_hash WHERE p.transaction_hash IS NULL AND (? IS NULL OR p.merchant_id = ?)`);
  const detectorReady = db.prepare(`SELECT d.checkout_hash AS checkoutHash, d.cursor, p.destination, p.amount, p.memo
    FROM detector_checkpoints d JOIN checkout_requests p ON p.token_hash = d.checkout_hash
    WHERE p.transaction_hash IS NULL AND d.next_scan_at <= ? AND (d.lease_until IS NULL OR d.lease_until <= ?)
    ORDER BY d.next_scan_at, d.checkout_hash LIMIT 1`);
  const detectorClaim = db.prepare('UPDATE detector_checkpoints SET lease_id = ?, lease_until = ? WHERE checkout_hash = ?');
  const detectorComplete = db.prepare(`UPDATE detector_checkpoints SET cursor = ?, next_scan_at = ?, lease_id = NULL, lease_until = NULL,
    last_scan_at = ?, last_error = ? WHERE checkout_hash = ? AND lease_id = ? AND cursor = ?`);
  // Both the manual endpoint and detector use exactly the same transactional write and outbox.
  function markVerifiedHash(tokenHash, evidence, verifiedAt) {
      db.exec('BEGIN IMMEDIATE');
      try {
        const result = mark.run(evidence.transactionHash, evidence.operationId, evidence.ledger, verifiedAt, verifiedAt, tokenHash);
        const payment = get.get(tokenHash);
        if (result.changes === 1) {
          if (!payment.reviewRequired) {
            const id = randomUUID();
            // Never put the checkout bearer token or API key in an event.
            const payload = JSON.stringify({ id, type: 'payment.verified', createdAt: verifiedAt, network: 'testnet',
              data: { memo: payment.memo, destination: payment.destination, amount: payment.amount, asset: 'XLM',
                transactionHash: payment.transactionHash, operationId: payment.operationId, ledger: payment.ledger, verifiedAt } });
            addEvent.run(id, tokenHash, payload, verifiedAt);
          }
          db.exec('COMMIT'); return 'saved';
        }
        db.exec('COMMIT');
        return payment?.transactionHash === evidence.transactionHash ? 'already_verified' : 'conflict';
      } catch (e) { db.exec('ROLLBACK'); throw e; }
    }
  return {
    health() { return db.prepare('SELECT 1 AS ok').get()?.ok === 1; },
    insert(payment, merchantId = null) {
      db.exec('BEGIN IMMEDIATE');
      try { const tokenHash = hash(payment.token); insert.run(tokenHash, payment.destination, payment.amount, payment.description, payment.memo, payment.createdAt, merchantId, payment.expiresAt ?? null); insertCheckpoint.run(tokenHash, payment.createdAt); db.exec('COMMIT'); }
      catch (e) { db.exec('ROLLBACK'); throw e; }
    },
    createIdempotent(payment, merchantId, scope, keyHash, requestHash) {
      db.exec('BEGIN IMMEDIATE');
      try {
        const prior = getIdempotency.get(scope, keyHash), tokenHash = hash(payment.token);
        if (prior) {
          const result = prior.requestHash !== requestHash ? 'conflict' : prior.checkoutHash !== tokenHash || !get.get(tokenHash) ? 'unavailable' : 'replayed';
          db.exec('COMMIT'); return result;
        }
        insert.run(tokenHash, payment.destination, payment.amount, payment.description, payment.memo, payment.createdAt, merchantId, payment.expiresAt ?? null);
        insertCheckpoint.run(tokenHash, payment.createdAt);
        addIdempotency.run(scope, keyHash, requestHash, tokenHash, payment.createdAt);
        db.exec('COMMIT'); return 'created';
      } catch (e) { db.exec('ROLLBACK'); throw e; }
    },
    get(token, merchantId = null) { return merchantId === null ? get.get(hash(token)) : getScoped.get(hash(token), merchantId); },
    setProfile(publicKey, nickname, updatedAt) { profileUpsert.run(publicKey, nickname, updatedAt); },
    getProfile(publicKey) { return profileByKey.get(publicKey) ?? null; },
    addCommunityMessage(message) { addCommunityMessage.run(message.id, message.senderPublicKey, message.content, message.paymentProposal ? JSON.stringify(message.paymentProposal) : null, message.createdAt); },
    listCommunityMessages() { return recentCommunityMessages.all().reverse().map(({ paymentProposalJson, ...row }) => ({ ...row, paymentProposal: paymentProposalJson ? JSON.parse(paymentProposalJson) : null, nickname: row.nickname ?? `${row.senderPublicKey.slice(0, 5)}…${row.senderPublicKey.slice(-4)}` })); },
    createMerchant(merchant) { insertMerchant.run(merchant.id, merchant.name, merchant.createdAt); },
    getMerchant(id) { return getMerchant.get(id); },
    listMerchants() { return merchants.all(); },
    createMerchantKey(merchantId, keyId, key, createdAt) { insertKey.run(keyId, merchantId, hash(key), createdAt); },
    authenticateMerchant(key) { return merchantKey.get(hash(key))?.merchantId ?? null; },
    listMerchantKeys(merchantId) { return merchantKeys.all(merchantId); },
    revokeMerchantKey(merchantId, keyId, now) { revokeKey.run(now, merchantId, keyId); return Boolean(getKey.get(merchantId, keyId)); },
    markVerified(token, evidence, verifiedAt) { return markVerifiedHash(hash(token), evidence, verifiedAt); },
    markDetected(checkoutHash, evidence, verifiedAt) { return markVerifiedHash(checkoutHash, evidence, verifiedAt); },
    listReviewRequired(before = Number.MAX_SAFE_INTEGER, merchantId = null) {
      const rows = reviewList.all(before, merchantId, merchantId), page = rows.slice(0, 25);
      return { payments: page.map(({ cursor, ...row }) => row), nextCursor: rows.length > 25 ? String(page.at(-1).cursor) : null };
    },
    detectorStats(merchantId = null) { return detectorStats.get(merchantId, merchantId); },
    claimDetection(now, leaseUntil) {
      db.exec('BEGIN IMMEDIATE');
      try {
        const item = detectorReady.get(now, now);
        if (!item) { db.exec('COMMIT'); return null; }
        const leaseId = randomUUID(); detectorClaim.run(leaseId, leaseUntil, item.checkoutHash);
        db.exec('COMMIT'); return { ...item, leaseId };
      } catch (e) { db.exec('ROLLBACK'); throw e; }
    },
    finishDetection(item, cursor, nextScanAt, scannedAt, error) {
      return detectorComplete.run(cursor, nextScanAt, scannedAt, error, item.checkoutHash, item.leaseId, item.cursor).changes === 1;
    },
    // Short database lease prevents overlapping workers from claiming the same event simultaneously.
    claimWebhook(now, leaseUntil, { legacy = true, merchantIds = [] } = {}) {
      db.exec('BEGIN IMMEDIATE');
      try {
        const event = ready.get(now, now, legacy ? 1 : 0, JSON.stringify(merchantIds));
        if (!event) { db.exec('COMMIT'); return null; }
        const leaseId = randomUUID(); claim.run(leaseId, leaseUntil, event.id); addAttempt.run(leaseId, event.id, now);
        db.exec('COMMIT'); return { ...event, attempts: event.attempts + 1, leaseId };
      } catch (e) { db.exec('ROLLBACK'); throw e; }
    },
    finishWebhook(event, deliveredAt, nextAttemptAt, status) {
      db.exec('BEGIN IMMEDIATE');
      try {
        const updated = finish.run(deliveredAt, nextAttemptAt, status, event.id, event.leaseId).changes === 1;
        if (updated) closeAttempt.run(new Date().toISOString(), status, deliveredAt ? 'delivered' : status === null ? 'network_error' : 'http_error', event.leaseId);
        db.exec('COMMIT'); return updated;
      } catch (e) { db.exec('ROLLBACK'); throw e; }
    },
    listWebhooks(before = Number.MAX_SAFE_INTEGER, merchantId = null) {
      const rows = listEvents.all(before, merchantId, merchantId), page = rows.slice(0, 25);
      return { events: page.map(({ cursor, ...row }) => ({ ...row, payload: JSON.parse(row.payload) })),
        nextCursor: rows.length > 25 ? String(page.at(-1).cursor) : null };
    },
    getWebhook(id, merchantId = null) {
      const row = details.get(id, merchantId, merchantId);
      return row ? { ...row, payload: JSON.parse(row.payload), history: listAttempts.all(id) } : null;
    },
    retryWebhook(id, now, merchantId = null) {
      const changed = reschedule.run(now, id, now, merchantId, merchantId).changes === 1;
      return changed ? 'scheduled' : details.get(id, merchantId, merchantId) ? 'busy' : 'missing';
    },
    close() { db.close(); },
  };
}
