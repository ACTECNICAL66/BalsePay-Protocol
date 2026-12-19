import { parseAmount, validateAccount, validateAsset, validateMemo } from '../lib/validators';
import { NETWORKS } from '../config/networks';
import type { Network, PaymentMemo, StellarAsset } from '../types/protocol';
export type Sep7PaymentIntent = { action: 'pay' | 'transaction'; network: Network | null; destination?: string; amount?: string; asset?: StellarAsset; memo?: PaymentMemo };
export function parseSep7Intent(input: string): Sep7PaymentIntent | null {
  const trimmed = input.trim();
  if (!/^web\+stellar:/i.test(trimmed)) return null;
  const match = /^web\+stellar:(pay|tx)\?(.*)$/i.exec(trimmed);
  if (!match) throw new Error('URI SEP-7 no reconocida. Verificá el esquema y la acción antes de continuar.');
  const params = new URLSearchParams(match[2]);
  for (const key of ['destination','amount','asset_code','asset_issuer','memo','memo_type','network_passphrase']) if (params.getAll(key).length > 1) throw new Error(`URI SEP-7 inválida: parámetro ${key} duplicado.`);
  const networkPassphrase = params.get('network_passphrase');
  const network = networkPassphrase === NETWORKS.testnet.passphrase ? 'testnet' : networkPassphrase === NETWORKS.mainnet.passphrase ? 'mainnet' : null;
  if (match[1]!.toLowerCase() === 'tx') return { action: 'transaction', network };
  const destination = params.get('destination') ?? '';
  validateAccount(destination);
  const code = params.get('asset_code'), issuer = params.get('asset_issuer');
  if ((code === null) !== (issuer === null)) throw new Error('URI SEP-7 incompleta: código e emisor deben venir juntos.');
  const asset: StellarAsset = code === null && issuer === null ? { type: 'native' } : { type: 'credit', code: code ?? '', issuer: issuer ?? '' };
  validateAsset(asset);
  const amount = params.get('amount') ?? undefined; if (amount !== undefined) parseAmount(amount);
  const memoValue = params.get('memo'), memoType = params.get('memo_type');
  if ((memoValue === null) !== (memoType === null) || (memoType !== null && memoType !== 'MEMO_TEXT' && memoType !== 'MEMO_ID')) throw new Error('URI SEP-7 tiene un memo inválido.');
  const memo: PaymentMemo | undefined = memoValue === null ? undefined : { type: memoType === 'MEMO_ID' ? 'id' : 'text', value: memoValue };
  validateMemo(memo);
  return { action: 'pay', network, destination, amount, asset, memo };
}
