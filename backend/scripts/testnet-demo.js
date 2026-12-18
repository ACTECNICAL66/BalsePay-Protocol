import { randomBytes } from 'node:crypto';
import { Account, Asset, Keypair, Memo, Networks, Operation, TransactionBuilder } from '@stellar/stellar-sdk';
import { makeServer } from '../src/server.js';
import { openStore } from '../src/store.js';
import { TESTNET_HORIZON } from '../src/horizon.js';

// External requests are fixed to Testnet; inputs cannot select another network or destination.
async function json(fetchImpl, url, options = {}) {
  const res = await fetchImpl(url, { ...options, redirect: 'error', signal: AbortSignal.timeout(15000) });
  if (!res.ok || !res.body) throw new Error('Servicio Testnet no disponible o respuesta rechazada.');
  const reader = res.body.getReader(); const chunks = []; let size = 0;
  for (;;) {
    const { done, value } = await reader.read(); if (done) break;
    size += value.length;
    if (size > 2 * 1024 * 1024) { await reader.cancel(); throw new Error('Respuesta demasiado grande.'); }
    chunks.push(value);
  }
  return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(Buffer.concat(chunks)));
}

/** Creates two ephemeral Testnet-only accounts, submits exactly one payment and verifies through the API.
 * No private key, API key, signed envelope or checkout token is returned or logged.
 */
export async function runTestnetDemo({ remoteFetch = fetch, report = () => {} } = {}) {
  const network = await json(remoteFetch, `${TESTNET_HORIZON}/`);
  if (network?.network_passphrase !== Networks.TESTNET) throw new Error('La red no es Stellar Testnet. No se envió nada.');
  const sender = Keypair.random(), receiver = Keypair.random();
  for (const account of [sender, receiver]) {
    const query = new URLSearchParams({ addr: account.publicKey() });
    await json(remoteFetch, `https://friendbot.stellar.org/?${query}`);
  }
  const senderAccount = await json(remoteFetch, `${TESTNET_HORIZON}/accounts/${sender.publicKey()}`);
  if (senderAccount?.account_id !== sender.publicKey() || typeof senderAccount.sequence !== 'string' || !/^[0-9]+$/.test(senderAccount.sequence)) throw new Error('Cuenta Testnet inválida. No se envió ningún pago.');

  const key = randomBytes(32).toString('hex'), store = openStore(':memory:');
  const server = makeServer({ store, apiKey: key, horizonFetch: remoteFetch });
  try {
    await new Promise((resolve, reject) => { server.once('error', reject); server.listen(0, '127.0.0.1', resolve); });
    const base = `http://127.0.0.1:${server.address().port}`;
    const headers = { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' };
    const createdResponse = await fetch(`${base}/api/v1/payment-intents`, { method:'POST', headers, body:JSON.stringify({ destination:receiver.publicKey(), amount:'1', description:'Demo Testnet efímera' }) });
    if (createdResponse.status !== 201) throw new Error('No se pudo crear el checkout local.');
    const created = await createdResponse.json();
    const token = new URL(created.checkoutPath, base).searchParams.get('checkout');
    if (!token || created.checkout?.network !== 'testnet' || created.checkout.destination !== receiver.publicKey() || created.checkout.amount !== '1.0000000' || !/^bp[A-Za-z0-9_-]{16}$/.test(created.checkout.memo)) throw new Error('Checkout local inválido.');
    const tx = new TransactionBuilder(new Account(sender.publicKey(), senderAccount.sequence), { fee:'1000', networkPassphrase:Networks.TESTNET })
      .addOperation(Operation.payment({ destination:receiver.publicKey(), asset:Asset.native(), amount:'1' }))
      .addMemo(Memo.text(created.checkout.memo)).setTimeout(180).build();
    tx.sign(sender);
    const hash = Buffer.from(tx.hash()).toString('hex');
    report({ phase:'before_submission', transactionHash:hash, destination:receiver.publicKey(), amount:'1.0000000', memo:created.checkout.memo, network:'testnet' });
    let submitted;
    try {
      submitted = await json(remoteFetch, `${TESTNET_HORIZON}/transactions`, { method:'POST', headers:{'Content-Type':'application/x-www-form-urlencoded'}, body:new URLSearchParams({tx:tx.toXDR()}).toString() });
    } catch {
      throw new Error(`Estado del envío desconocido; no reintentar automáticamente. Consultá el hash ${hash} en Horizon Testnet.`);
    }
    if (submitted?.hash !== hash || submitted.successful !== true) throw new Error(`Respuesta de envío inesperada. Consultá el hash ${hash} en Horizon Testnet.`);
    const verified = await fetch(`${base}/api/v1/checkouts/${token}/verify`, { method:'POST', headers, body:JSON.stringify({transactionHash:hash}) });
    if (!verified.ok) throw new Error(`El pago se envió, pero la API no pudo verificarlo; consultá el hash ${hash} en Horizon Testnet.`);
    const checkout = await verified.json();
    if (checkout.status !== 'verified' || checkout.verification?.transactionHash !== hash) throw new Error(`La respuesta de verificación es inválida; consultá el hash ${hash}.`);
    const result = { phase:'verified', network:'testnet', transactionHash:hash, destination:receiver.publicKey(), amount:checkout.amount, memo:checkout.memo, operationId:checkout.verification.operationId, ledger:checkout.verification.ledger };
    report(result);
    return result;
  } finally {
    if (server.listening) await new Promise(resolve => server.close(resolve));
    store.close();
  }
}
