import type { InvoiceData, Network } from '../types/protocol';
import { parseAmount, validateAccount, validateAsset, validateMemo } from './validators';

export function createInvoiceLink(invoice: InvoiceData, baseUrl: string): string {
  validateAccount(invoice.destination); validateAsset(invoice.asset); validateMemo(invoice.memo);
  if (invoice.amount !== undefined) parseAmount(invoice.amount);
  const url = new URL(baseUrl);
  url.search = ''; url.hash = '';
  const p = url.searchParams;
  p.set('network', invoice.network); p.set('destination', invoice.destination);
  p.set('asset', invoice.asset.type === 'native' ? 'native' : invoice.asset.code);
  if (invoice.asset.type === 'credit') p.set('issuer', invoice.asset.issuer);
  if (invoice.amount) p.set('amount', invoice.amount);
  if (invoice.description) p.set('description', invoice.description);
  if (invoice.memo) { p.set('memoType', invoice.memo.type); p.set('memo', invoice.memo.value); }
  return url.toString();
}
export function parseInvoiceLink(link: string): InvoiceData {
  const p = new URL(link).searchParams;
  for (const key of ['network', 'destination', 'asset', 'issuer', 'amount', 'description', 'memoType', 'memo']) if (p.getAll(key).length > 1) throw new Error('El link contiene campos duplicados.');
  const network = p.get('network');
  if (network !== 'testnet' && network !== 'mainnet') throw new Error('Red del link inválida.');
  const destination = p.get('destination') ?? ''; validateAccount(destination);
  const code = p.get('asset');
  if (!code) throw new Error('Falta el activo del link.');
  // A credit asset can itself be named 'native'; its issuer disambiguates it from XLM.
  const issuer = p.get('issuer');
  const asset: InvoiceData['asset'] = code === 'native' && issuer === null ? { type: 'native' } : { type: 'credit', code, issuer: issuer ?? '' };
  validateAsset(asset);
  const amount = p.get('amount') ?? undefined; if (amount !== undefined) parseAmount(amount);
  const memoType = p.get('memoType'); const memoValue = p.get('memo');
  if ((memoType === null) !== (memoValue === null) || (memoType !== null && memoType !== 'text' && memoType !== 'id')) throw new Error('Memo del link inválido.');
  const memo: InvoiceData['memo'] = memoType === 'text' || memoType === 'id' ? { type: memoType, value: memoValue! } : undefined;
  validateMemo(memo);
  return { network: network as Network, destination, asset, amount, description: p.get('description') ?? undefined, memo };
}
