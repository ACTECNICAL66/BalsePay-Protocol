import { createServer } from 'node:http';
import { createHash, createHmac, timingSafeEqual, randomBytes, randomUUID } from 'node:crypto';
import { Keypair } from '@stellar/stellar-sdk';
import { canonicalPaymentProposal, signedProposalMessage } from './paymentProposal.js';
import { prepareAgentBatch } from './agentBatch.js';
import { checkoutData, newPayment } from './payment.js';
import { verifyTestnetPayment, normalizeHash, VerificationMismatch, HorizonUnavailable } from './horizon.js';
import { assistantLimited, createAssistantReply } from './assistant.js';
const digest = value => createHash('sha256').update(value).digest();
const BODY_LIMIT = 4096;
const COMMUNITY_BODY_LIMIT = 32_768;
function json(res, status, body, headers = {}) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', ...headers });
  res.end(JSON.stringify(body));
}
async function readJson(req, limit = BODY_LIMIT) {
  const chunks = []; let size = 0;
  for await (const chunk of req) { size += chunk.length; if (size > limit) throw new Error('Request too large.'); chunks.push(chunk); }
  return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(Buffer.concat(chunks)));
}
export function makeServer({ store, apiKey, horizonFetch = fetch, detectorEnabled = false, idempotencySecret = null, assistantOptions = {}, communityOrigin = null, clock = () => Date.now() }) {
  if (communityOrigin !== null) { let origin; try { origin = new URL(communityOrigin).origin; } catch { throw new Error('BALSEPAY_COMMUNITY_ORIGIN must be an HTTP(S) origin.'); } if (!/^https?:$/.test(new URL(communityOrigin).protocol) || origin !== communityOrigin) throw new Error('BALSEPAY_COMMUNITY_ORIGIN must be an HTTP(S) origin without a path.'); }
  if (idempotencySecret !== null && (typeof idempotencySecret !== 'string' || !/^[0-9a-f]{64}$/.test(idempotencySecret))) throw new Error('BALSEPAY_IDEMPOTENCY_SECRET must be 32 random bytes encoded as lowercase hex.');
  if (typeof apiKey !== 'string' || Buffer.byteLength(apiKey) < 32 || /\s/.test(apiKey)) throw new Error('BALSEPAY_API_KEY must be a random secret of at least 32 bytes without whitespace.');
  const expected = digest(apiKey);
  const chatChallenges = new Map();
  const chatRates = new Map();
  let lastChatPrune = 0;
  const nicknamePattern = /^[A-Za-z0-9]{3,20}$/;
  const validPublicKey = value => { try { return typeof value === 'string' && Keypair.fromPublicKey(value).publicKey() === value; } catch { return false; } };
  function issueChatChallenge(address, action) {
    const now = clock();
    if (now - lastChatPrune > 10_000) {
      for (const [key, value] of chatChallenges) if (value.expiresAt <= now) chatChallenges.delete(key);
      for (const [key, entries] of chatRates) { const fresh = entries.filter(time => time > now - 60_000); if (fresh.length) chatRates.set(key, fresh); else chatRates.delete(key); }
      lastChatPrune = now;
    }
    if (chatChallenges.size >= 10_000) chatChallenges.delete(chatChallenges.keys().next().value);
    if (chatRates.size >= 10_000) chatRates.delete(chatRates.keys().next().value);
    const nonce = randomBytes(24).toString('base64url');
    chatChallenges.set(nonce, { address, action, expiresAt: now + 120_000 });
    return nonce;
  }
  function verifyChatSignature(body, action, payload, proposal = null) {
    if (!body || !validPublicKey(body.address) || typeof body.nonce !== 'string' || typeof body.signature !== 'string' || !/^[A-Za-z0-9+/]+={0,2}$/.test(body.signature)) return false;
    const challenge = chatChallenges.get(body.nonce);
    if (!challenge || challenge.expiresAt <= clock() || challenge.address !== body.address || challenge.action !== action) return false;
    const message = proposal ? signedProposalMessage(body.nonce, body.address, payload, proposal) : `BalsePay Community v1\n${body.nonce}\n${body.address}\n${action}\n${payload}`;
    try {
      const signature = Buffer.from(body.signature, 'base64');
      if (signature.length !== 64 || !Keypair.fromPublicKey(body.address).verifyMessage(message, signature)) return false;
      chatChallenges.delete(body.nonce);
      const prior = chatRates.get(body.address) ?? [];
      const recent = prior.filter(time => time > Date.now() - 60_000);
      if (recent.length >= 6) { chatRates.set(body.address, recent); return 'limited'; }
      recent.push(Date.now()); chatRates.set(body.address, recent);
      return true;
    } catch { return false; }
  }
  const authorize = req => {
    const key = req.headers.authorization?.match(/^Bearer ([^\s]+)$/)?.[1] ?? '';
    if (timingSafeEqual(expected, digest(key))) return { admin: true, merchantId: null };
    if (!/^bpt_[A-Za-z0-9_-]{43}$/.test(key)) return null;
    const merchantId = store.authenticateMerchant(key);
    return merchantId ? { admin: false, merchantId } : null;
  };
  const unauthorized = res => json(res, 401, { error: 'Unauthorized' }, { 'WWW-Authenticate': 'Bearer' });
  const server = createServer(async (req, res) => {
    // API responses never need ambient browser capabilities or cross-site embedding.
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('Content-Security-Policy', "default-src 'none'; frame-ancestors 'none'");
    res.setHeader('Cache-Control', 'no-store');
    try {
      const url = new URL(req.url, 'http://local');
      if (req.method === 'GET' && url.pathname === '/health/live' && !url.search) return json(res, 200, { status: 'live' });
      if (req.method === 'GET' && url.pathname === '/health/ready' && !url.search) {
        try { return store.health() ? json(res, 200, { status: 'ready' }) : json(res, 503, { status: 'not_ready' }); }
        catch { return json(res, 503, { status: 'not_ready' }); }
      }
      const communityPath = ['/api/chat', '/api/chat/challenge', '/api/profile'].includes(url.pathname);
      if (communityPath && req.headers.origin && communityOrigin) {
        if (req.headers.origin !== communityOrigin) return json(res, 403, { error: 'Origin not allowed.' });
        res.setHeader('Access-Control-Allow-Origin', communityOrigin); res.setHeader('Vary', 'Origin');
      }
      if (communityPath && req.method === 'OPTIONS') {
        if (!communityOrigin || req.headers.origin !== communityOrigin) return json(res, 403, { error: 'Origin not allowed.' });
        res.writeHead(204, { 'Access-Control-Allow-Origin': communityOrigin, 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Max-Age': '600', 'Cache-Control': 'no-store', Vary: 'Origin' }); return res.end();
      }
      if (req.method === 'GET' && url.pathname === '/api/chat/challenge') {
        const address = url.searchParams.get('address'), action = url.searchParams.get('action');
        if ([...url.searchParams.keys()].some(key => !['address', 'action'].includes(key)) || !validPublicKey(address) || !['profile', 'message'].includes(action)) return json(res, 400, { error: 'Invalid challenge request.' });
        return json(res, 200, { nonce: issueChatChallenge(address, action), expiresIn: 120 });
      }
      if (req.method === 'GET' && url.pathname === '/api/profile' && url.searchParams.size === 1) {
        const address = url.searchParams.get('address');
        if (!validPublicKey(address)) return json(res, 400, { error: 'Invalid public key.' });
        const profile = store.getProfile(address);
        return profile ? json(res, 200, { address, nickname: profile.nickname, updatedAt: profile.updatedAt }) : json(res, 404, { error: 'Profile not found.' });
      }
      if (req.method === 'GET' && url.pathname === '/api/chat' && !url.search) return json(res, 200, { messages: store.listCommunityMessages() });
      if (req.method === 'POST' && (url.pathname === '/api/profile' || url.pathname === '/api/chat') && !url.search) {
        if (!/^application\/json(?:\s*;|$)/i.test(req.headers['content-type'] ?? '')) return json(res, 415, { error: 'Expected application/json.' });
        let body; try { body = await readJson(req, url.pathname === '/api/chat' ? COMMUNITY_BODY_LIMIT : BODY_LIMIT); } catch { return json(res, 400, { error: 'Invalid request.' }); }
        if (!body || typeof body !== 'object' || Array.isArray(body)) return json(res, 400, { error: 'Invalid request.' });
        if (url.pathname === '/api/profile') {
          const nickname = typeof body.nickname === 'string' ? body.nickname.trim() : '';
          if (!nicknamePattern.test(nickname) || Object.keys(body).some(key => !['address', 'nonce', 'signature', 'nickname'].includes(key))) return json(res, 400, { error: 'Nickname must be 3–20 ASCII letters or digits.' });
          const profileAuth = verifyChatSignature(body, 'profile', nickname);
          if (profileAuth === 'limited') return json(res, 429, { error: 'Community write limit reached; retry in one minute.' });
          if (!profileAuth) return json(res, 401, { error: 'Invalid, expired, or replayed wallet signature.' });
          try { store.setProfile(body.address, nickname, new Date().toISOString()); return json(res, 200, { address: body.address, nickname }); }
          catch { return json(res, 409, { error: 'Nickname is already in use.' }); }
        }
        const content = typeof body.content === 'string' ? body.content.trim().replace(/[\u0000-\u001f\u007f]/g, '') : '';
        if (!content || [...content].length > 280 || Object.keys(body).some(key => !['address', 'nonce', 'signature', 'content', 'paymentProposal'].includes(key))) return json(res, 400, { error: 'Message must contain 1–280 characters.' });
        let paymentProposal;
        if (Object.hasOwn(body, 'paymentProposal')) {
          try { paymentProposal = canonicalPaymentProposal(body.paymentProposal); }
          catch (error) { return json(res, 400, { error: error instanceof Error ? error.message : 'Invalid payment proposal.' }); }
        }
        const messageAuth = verifyChatSignature(body, 'message', content, paymentProposal);
        if (messageAuth === 'limited') return json(res, 429, { error: 'Community write limit reached; retry in one minute.' });
        if (!messageAuth) return json(res, 401, { error: 'Invalid, expired, or replayed wallet signature.' });
        const message = { id: randomUUID(), senderPublicKey: body.address, content, paymentProposal: paymentProposal ?? null, createdAt: new Date().toISOString() };
        store.addCommunityMessage(message); return json(res, 201, { ...message, nickname: store.getProfile(body.address)?.nickname ?? `${body.address.slice(0, 5)}…${body.address.slice(-4)}` });
      }
      if (req.method === 'GET' && url.pathname === '/api/v1/auth-context' && !url.search) {
        const actor = authorize(req); if (!actor) return unauthorized(res);
        return json(res, 200, { scope: actor.admin ? 'admin' : actor.merchantId });
      }
      if ((req.method === 'POST' || req.method === 'GET') && url.pathname === '/api/v1/merchants' && !url.search) {
        const actor = authorize(req); if (!actor) return unauthorized(res);
        if (!actor.admin) return json(res, 403, { error: 'Administrator required.' });
        if (req.method === 'GET') return json(res, 200, { merchants: store.listMerchants() });
        if (!/^application\/json(?:\s*;|$)/i.test(req.headers['content-type'] ?? '')) return json(res, 415, { error: 'Expected application/json.' });
        let body;
        try { body = await readJson(req); } catch { return json(res, 400, { error: 'Invalid request.' }); }
        if (!body || typeof body !== 'object' || Array.isArray(body) || Object.keys(body).length !== 1 || typeof body.name !== 'string' || body.name !== body.name.trim() || body.name.length < 1 || body.name.length > 80 || /[\u0000-\u001f\u007f]/.test(body.name)) return json(res, 400, { error: 'Expected a name of 1 to 80 characters.' });
        const merchant = { id: randomUUID(), name: body.name, createdAt: new Date().toISOString() };
        store.createMerchant(merchant); return json(res, 201, merchant);
      }
      const keyRoute = /^\/api\/v1\/merchants\/([0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12})\/keys(?:\/([0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}))?$/.exec(url.pathname);
      if (keyRoute && !url.search && ((!keyRoute[2] && ['GET', 'POST'].includes(req.method)) || (keyRoute[2] && req.method === 'DELETE'))) {
        const actor = authorize(req); if (!actor) return unauthorized(res);
        if (!actor.admin) return json(res, 403, { error: 'Administrator required.' });
        const merchantId = keyRoute[1]; if (!store.getMerchant(merchantId)) return json(res, 404, { error: 'Not found.' });
        if (req.method === 'GET') return json(res, 200, { keys: store.listMerchantKeys(merchantId) });
        if (Number(req.headers['content-length'] ?? 0) > 0 || req.headers['transfer-encoding']) return json(res, 400, { error: 'Expected an empty request.' });
        if (req.method === 'DELETE') return store.revokeMerchantKey(merchantId, keyRoute[2], new Date().toISOString()) ? json(res, 200, { status: 'revoked' }) : json(res, 404, { error: 'Not found.' });
        const id = randomUUID(), key = `bpt_${randomBytes(32).toString('base64url')}`, createdAt = new Date().toISOString();
        store.createMerchantKey(merchantId, id, key, createdAt);
        return json(res, 201, { id, key, createdAt });
      }
      if (req.method === 'POST' && url.pathname === '/api/v1/payment-intents' && !url.search) {
        const actor = authorize(req); if (!actor) return unauthorized(res);
        if (!/^application\/json(?:\s*;|$)/i.test(req.headers['content-type'] ?? '')) return json(res, 415, { error: 'Expected application/json.' });
        let payment;
        try { payment = newPayment(await readJson(req)); } catch { return json(res, 400, { error: 'Invalid request. Check destination, amount and description.' }); }
        const idem = req.headers['idempotency-key'];
        if (idem === undefined) {
          store.insert(payment, actor.merchantId);
          return json(res, 201, { checkoutPath: `/?checkout=${payment.token}`, checkout: checkoutData(payment) });
        }
        if (typeof idem !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(idem)) return json(res, 400, { error:'Idempotency-Key must be a UUIDv4.' });
        if (!idempotencySecret) return json(res, 503, { error:'Idempotent creation is not configured.' });
        const scope = actor.admin ? 'admin' : actor.merchantId;
        const keyHash = digest(idem).toString('hex');
        const requestHash = digest(JSON.stringify([payment.destination, payment.amount, payment.description])).toString('hex');
        payment.token = createHmac('sha256', Buffer.from(idempotencySecret, 'hex')).update(JSON.stringify(['balsepay-testnet-idempotency-v1', scope, idem])).digest('base64url');
        const outcome = store.createIdempotent(payment, actor.merchantId, scope, keyHash, requestHash);
        if (outcome === 'conflict') return json(res, 409, { error:'Idempotency key already used with different payment data.' });
        if (outcome === 'unavailable') return json(res, 503, { error:'Idempotent checkout cannot be recovered with the current configuration.' });
        const saved = store.get(payment.token, actor.merchantId);
        return json(res, outcome === 'created' ? 201 : 200, { checkoutPath: `/?checkout=${payment.token}`, checkout: checkoutData(saved) }, { 'Idempotency-Replayed': outcome === 'replayed' ? 'true' : 'false' });
      }
      if (req.method === 'POST' && url.pathname === '/api/agent/batch-intent' && !url.search) {
        if (!/^application\/json(?:\s*;|$)/i.test(req.headers['content-type'] ?? '')) return json(res, 415, { error: 'Expected application/json.' });
        let body; try { body = await readJson(req, COMMUNITY_BODY_LIMIT); } catch { return json(res, 400, { error: 'Invalid request.' }); }
        try {
          const result = await prepareAgentBatch(body, horizonFetch);
          return json(res, result.status, result.body, result.status === 402 ? { 'WWW-Authenticate': 'Stellar-XDR' } : {});
        } catch (error) {
          const status = Number.isInteger(error?.status) ? error.status : 400;
          return json(res, status, { error: status >= 500 ? 'Could not safely prepare or verify the batch.' : error.message });
        }
      }
      if (req.method === 'POST' && url.pathname === '/api/assistant' && !url.search) {
        if (!/^application\/json(?:\s*;|$)/i.test(req.headers['content-type'] ?? '')) return json(res, 415, { error: 'Expected application/json.' });
        if (assistantLimited(req.socket?.remoteAddress ?? 'unknown')) return json(res, 429, { error: 'Alcanzaste el límite temporal del asistente. Probá en un minuto.' });
        let body;
        try { body = await readJson(req); } catch { return json(res, 400, { error: 'Solicitud inválida.' }); }
        try { return json(res, 200, await createAssistantReply(body, assistantOptions)); }
        catch (error) { const status = error && typeof error === 'object' && 'status' in error && typeof error.status === 'number' ? error.status : 502; return json(res, status, { error: error instanceof Error ? error.message : 'No se pudo consultar al asistente.' }); }
      }
      if (req.method === 'GET' && url.pathname === '/api/v1/detector' && !url.search) {
        const actor = authorize(req); if (!actor) return unauthorized(res);
        return json(res, 200, { enabled: detectorEnabled, ...store.detectorStats(actor.merchantId) });
      }
      if (req.method === 'GET' && url.pathname === '/api/v1/review-required') {
        const actor = authorize(req); if (!actor) return unauthorized(res);
        const keys = [...url.searchParams.keys()]; const before = url.searchParams.get('before');
        if (keys.some(k => k !== 'before') || keys.length > 1 || (before !== null && (!/^[1-9][0-9]{0,15}$/.test(before) || !Number.isSafeInteger(Number(before))))) return json(res, 400, { error: 'Invalid cursor.' });
        return json(res, 200, store.listReviewRequired(before === null ? undefined : Number(before), actor.merchantId));
      }
      if (req.method === 'GET' && url.pathname === '/api/v1/webhook-events') {
        const actor = authorize(req); if (!actor) return unauthorized(res);
        const keys = [...url.searchParams.keys()]; const before = url.searchParams.get('before');
        if (keys.some(k => k !== 'before') || keys.length > 1 || (before !== null && (!/^[1-9][0-9]{0,15}$/.test(before) || !Number.isSafeInteger(Number(before))))) return json(res, 400, { error: 'Invalid cursor.' });
        return json(res, 200, store.listWebhooks(before === null ? undefined : Number(before), actor.merchantId));
      }
      const eventPath = /^\/api\/v1\/webhook-events\/([0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12})(\/retry)?$/.exec(url.pathname);
      if (eventPath && !url.search && ((req.method === 'GET' && !eventPath[2]) || (req.method === 'POST' && eventPath[2]))) {
        const actor = authorize(req); if (!actor) return unauthorized(res);
        if (req.method === 'GET') { const event = store.getWebhook(eventPath[1], actor.merchantId); return event ? json(res, 200, event) : json(res, 404, { error: 'Not found.' }); }
        // The retry request has no body and does not accept a destination or secret.
        if (Number(req.headers['content-length'] ?? 0) > 0 || req.headers['transfer-encoding']) return json(res, 400, { error: 'Expected an empty request.' });
        const result = store.retryWebhook(eventPath[1], new Date().toISOString(), actor.merchantId);
        return result === 'scheduled' ? json(res, 202, { status: result }) : result === 'busy' ? json(res, 409, { error: 'Delivery already in progress.' }) : json(res, 404, { error: 'Not found.' });
      }
      const verify = /^\/api\/v1\/checkouts\/([A-Za-z0-9_-]{43})\/verify$/.exec(url.pathname);
      if (req.method === 'POST' && verify && !url.search) {
        const actor = authorize(req); if (!actor) return unauthorized(res);
        if (!/^application\/json(?:\s*;|$)/i.test(req.headers['content-type'] ?? '')) return json(res, 415, {error:'Expected application/json.'});
        let transactionHash;
        try {
          const body = await readJson(req);
          if (!body || typeof body !== 'object' || Array.isArray(body) || Object.keys(body).length !== 1 || !Object.hasOwn(body,'transactionHash')) throw new Error('Invalid body');
          transactionHash = normalizeHash(body.transactionHash);
        } catch { return json(res, 400, {error:'Expected one 64-character hexadecimal transactionHash.'}); }
        const payment = store.get(verify[1], actor.merchantId);
        if (!payment) return json(res, 404, {error:'Not found.'});
        if (payment.transactionHash) return payment.transactionHash === transactionHash ? json(res, 200, checkoutData(payment)) : json(res, 409, {error:'Checkout already verified with another transaction.'});
        let evidence;
        try { evidence = await verifyTestnetPayment(payment, transactionHash, horizonFetch); }
        catch (e) {
          if (e instanceof VerificationMismatch) return json(res, 422, {error:'Transaction evidence does not satisfy the request; it was not marked as paid.', code:e.code});
          if (e instanceof HorizonUnavailable) return json(res, 503, {error:'Could not safely verify through Horizon Testnet.'});
          throw e;
        }
        const outcome = store.markVerified(verify[1], evidence, new Date().toISOString());
        if (outcome === 'conflict') return json(res, 409, {error:'Transaction or operation already used, or checkout already verified.'});
        return json(res, 200, checkoutData(store.get(verify[1], actor.merchantId)));
      }
      const match = /^\/api\/v1\/checkouts\/([A-Za-z0-9_-]{43})$/.exec(url.pathname);
      if (req.method === 'GET' && match && !url.search) {
        const payment = store.get(match[1]);
        return payment ? json(res, 200, checkoutData(payment)) : json(res, 404, { error: 'Not found.' });
      }
      return json(res, 404, { error: 'Not found.' });
    } catch { return json(res, 500, { error: 'Internal error.' }); }
  });
  // Bound slow request headers/bodies so one client cannot hold a socket indefinitely.
  server.headersTimeout = 10_000;
  server.requestTimeout = 30_000;
  server.keepAliveTimeout = 5_000;
  server.maxHeadersCount = 100;
  return server;
}
