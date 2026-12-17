import { StrKey } from '@stellar/stellar-sdk';
import { NETWORKS } from '../config/networks';
import { assetConfig } from '../config/assets';
import type { PaymentIntent } from '../types/developer';
import type { Network, PaymentMemo, StellarAsset } from '../types/protocol';
import { parseAmount, validateMemo } from './validators';

export function validateDestination(address: string): void {
  if (!StrKey.isValidEd25519PublicKey(address) && !StrKey.isValidMed25519PublicKey(address)) throw new Error('Ingresá una dirección Stellar G o M válida.');
}

/** Creates an unsigned, local draft; id is not an on-chain reference or SEP-7 parameter. */
export function createIntent(input: Omit<PaymentIntent, 'id'>): PaymentIntent {
  validateDestination(input.destination);
  assetConfig(input.network, input.asset);
  if (input.amount !== undefined) parseAmount(input.amount);
  validateMemo(input.memo);
  if (input.message !== undefined && (input.message.length > 300 || !input.message.trim())) throw new Error('El mensaje debe tener entre 1 y 300 caracteres.');
  // Snapshot nested data so later form or caller mutations cannot silently alter a draft.
  return { ...input, asset: { ...input.asset }, memo: input.memo ? { ...input.memo } : undefined, id: crypto.randomUUID() };
}

/** SEP-7 pay, unsigned; no callback, origin or signature claims. */
export function buildSep7(intent: PaymentIntent): string {
  validateDestination(intent.destination); assetConfig(intent.network, intent.asset);
  if (intent.amount !== undefined) parseAmount(intent.amount);
  validateMemo(intent.memo);
  if (intent.message !== undefined && (intent.message.length > 300 || !intent.message.trim())) throw new Error('Mensaje inválido.');
  const params = new URLSearchParams({ destination: intent.destination });
  if (intent.amount) params.set('amount', intent.amount);
  if (intent.asset.type === 'credit') { params.set('asset_code', intent.asset.code); params.set('asset_issuer', intent.asset.issuer); }
  if (intent.memo) { params.set('memo', intent.memo.value); params.set('memo_type', intent.memo.type === 'text' ? 'MEMO_TEXT' : 'MEMO_ID'); }
  if (intent.message) params.set('msg', intent.message);
  if (intent.network === 'testnet') params.set('network_passphrase', NETWORKS.testnet.passphrase);
  return `web+stellar:pay?${params.toString().replaceAll('+', '%20')}`;
}

/** Strict supported subset. Reject callbacks/signatures rather than misrepresent trust. */
export function parseSep7(uri: string): PaymentIntent {
  if (uri.length > 4000 || !uri.startsWith('web+stellar:pay?') || uri.includes('#') || /[\u0000-\u0020\u007f]/.test(uri)) throw new Error('URI SEP-7 pay inválida.');
  const query = uri.slice('web+stellar:pay?'.length);
  // URLSearchParams silently replaces malformed UTF-8; reject it before parsing.
  try { for (const part of query.split(/[&=]/)) decodeURIComponent(part.replaceAll('+', ' ')); }
  catch { throw new Error('Codificación de URI SEP-7 inválida.'); }
  const params = new URLSearchParams(query);
  const supported = new Set(['destination', 'amount', 'asset_code', 'asset_issuer', 'memo', 'memo_type', 'msg', 'network_passphrase']);
  for (const key of params.keys()) if (!supported.has(key) || params.getAll(key).length !== 1) throw new Error('Parámetro no compatible o duplicado. No se verifica la firma ni se admiten callbacks.');
  const destination = params.get('destination') ?? '';
  const passphrase = params.get('network_passphrase');
  let network: Network;
  if (passphrase === null || passphrase === NETWORKS.mainnet.passphrase) network = 'mainnet';
  else if (passphrase === NETWORKS.testnet.passphrase) network = 'testnet';
  else throw new Error('Red SEP-7 no compatible.');
  const code = params.get('asset_code'); const issuer = params.get('asset_issuer');
  if ((code === null) !== (issuer === null)) throw new Error('El activo necesita código y emisor.');
  const asset: StellarAsset = code === null ? { type: 'native' } : { type: 'credit', code, issuer: issuer! };
  const memo = params.get('memo'); const memoType = params.get('memo_type');
  if ((memo === null) !== (memoType === null) || (memoType !== null && memoType !== 'MEMO_TEXT' && memoType !== 'MEMO_ID')) throw new Error('Memo SEP-7 no compatible.');
  const paymentMemo: PaymentMemo | undefined = memoType === 'MEMO_TEXT' ? { type: 'text', value: memo! } : memoType === 'MEMO_ID' ? { type: 'id', value: memo! } : undefined;
  return createIntent({ destination, network, asset, amount: params.get('amount') ?? undefined, memo: paymentMemo, message: params.get('msg') ?? undefined });
}
