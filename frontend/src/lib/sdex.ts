import { Asset, BASE_FEE, Horizon, Memo, Operation, Transaction, TransactionBuilder } from '@stellar/stellar-sdk';
import { NETWORKS, transactionUrl } from '../config/networks';
import { validateAccount, validateMemo } from './validators';
import { signXdr } from './wallet';
import type { Network, PaymentMemo, TxReceipt } from '../types/protocol';

export type SdexOffer = { id: string; seller: string; amount: string; price: string; selling: Asset; buying: Asset; lastModifiedLedger: number };
export type SdexBook = { bids: Array<{ price: string; amount: string }>; asks: Array<{ price: string; amount: string }> };
export type SdexTrade = { id: string; price: string; baseAmount: string; counterAmount: string; timestamp: string; baseIsBuyer: boolean };
export type SpotBalance = { asset: string; issuer?: string; balance: string; sellingLiabilities: string; available: string };
const serverFor = (network: Network) => new Horizon.Server(NETWORKS[network].horizon);
const toAsset = (row: { asset_type: string; asset_code?: string; asset_issuer?: string }) => row.asset_type === 'native' ? Asset.native() : new Asset(row.asset_code!, row.asset_issuer!);
function amountUnits(value: string): bigint { const [whole, fraction = ''] = value.split('.'); return BigInt(whole) * 10_000_000n + BigInt(fraction.padEnd(7, '0')); }
const safeAmount = (amount: string, label: string) => {
  if (!/^\d+(\.\d{1,7})?$/.test(amount)) throw new Error(`${label} debe ser mayor que cero y tener hasta 7 decimales.`);
  const units = amountUnits(amount);
  if (units <= 0n) throw new Error(`${label} debe ser mayor que cero y tener hasta 7 decimales.`);
  if (units > (1n << 63n) - 1n) throw new Error(`${label} supera el límite de importe de Stellar.`);
};
function fromAmountUnits(value: bigint): string { const whole = value / 10_000_000n; const fraction = String(value % 10_000_000n).padStart(7, '0').replace(/0+$/, ''); return fraction ? `${whole}.${fraction}` : String(whole); }
function hasTrustline(balances: Array<{ asset_type: string; asset_code?: string; asset_issuer?: string }>, asset: Asset) { return asset.isNative() || balances.some(row => row.asset_type !== 'native' && row.asset_code === asset.getCode() && row.asset_issuer === asset.getIssuer()); }

export async function getSpotBalances(network: Network, account: string): Promise<SpotBalance[]> {
  validateAccount(account);
  const loaded = await serverFor(network).loadAccount(account);
  return loaded.balances.map(row => {
    const item = row as unknown as { asset_type: string; asset_code?: string; asset_issuer?: string; balance: string; selling_liabilities?: string };
    const balance = amountUnits(item.balance); const sellingLiabilities = amountUnits(item.selling_liabilities ?? '0');
    return { asset: item.asset_type === 'native' ? 'XLM' : item.asset_code ?? item.asset_type, issuer: item.asset_issuer, balance: item.balance, sellingLiabilities: fromAmountUnits(sellingLiabilities), available: fromAmountUnits(balance > sellingLiabilities ? balance - sellingLiabilities : 0n) };
  });
}
export async function getOpenOffers(network: Network, account: string): Promise<SdexOffer[]> {
  validateAccount(account);
  const page = await serverFor(network).offers().forAccount(account).limit(200).call();
  return page.records.map(row => ({ id: String(row.id), seller: row.seller, amount: row.amount, price: row.price, selling: toAsset(row.selling), buying: toAsset(row.buying), lastModifiedLedger: row.last_modified_ledger }));
}
export async function getOrderbook(network: Network, selling: Asset, buying: Asset): Promise<SdexBook> {
  const row = await serverFor(network).orderbook(selling, buying).limit(20).call();
  return { bids: row.bids.map(item => ({ price: item.price, amount: item.amount })), asks: row.asks.map(item => ({ price: item.price, amount: item.amount })) };
}
export async function getAccountTrades(network: Network, account: string): Promise<SdexTrade[]> {
  validateAccount(account);
  const page = await serverFor(network).trades().forAccount(account).order('desc').limit(50).call();
  return page.records.map(row => ({ id: row.id, price: row.price ? String(Number(row.price.n) / Number(row.price.d)) : '0', baseAmount: row.base_amount, counterAmount: row.counter_amount, timestamp: row.ledger_close_time, baseIsBuyer: row.base_is_seller === false }));
}
async function submitOperation(network: Network, account: string, operation: ReturnType<typeof Operation.manageSellOffer>, type: 'sdex_market' | 'sdex_limit' | 'sdex_cancel' | 'trustline_create', summary: string, onReceipt?: (receipt: TxReceipt) => void, memo?: PaymentMemo): Promise<TxReceipt> {
  validateAccount(account);
  const server = serverFor(network);
  const source = await server.loadAccount(account);
  const builder = new TransactionBuilder(source, { fee: BASE_FEE, networkPassphrase: NETWORKS[network].passphrase }).addOperation(operation);
  if (memo) { validateMemo(memo); builder.addMemo(memo.type === 'text' ? Memo.text(memo.value) : Memo.id(memo.value)); }
  const tx = builder.setTimeout(180).build();
  const hash = Array.from(tx.hash(), byte => byte.toString(16).padStart(2, '0')).join('');
  const signed = new Transaction(await signXdr(tx.toXDR(), network, account), NETWORKS[network].passphrase);
  if (Array.from(signed.hash()).join(',') !== Array.from(tx.hash()).join(',')) throw new Error('La transacción firmada no coincide con la operación revisada.');
  const pending: TxReceipt = { hash, network, type, timestamp: Date.now(), summary, status: 'pending', explorerUrl: transactionUrl(network, hash) };
  onReceipt?.(pending);
  try {
    const result = await server.submitTransaction(signed);
    const done = { ...pending, status: 'success' as const, ledger: result.ledger };
    onReceipt?.(done); return done;
  } catch (submitError) {
    const httpStatus = typeof submitError === 'object' && submitError !== null && 'response' in submitError && typeof (submitError as { response?: { status?: unknown } }).response?.status === 'number' ? (submitError as { response: { status: number } }).response.status : undefined;
    if (httpStatus !== undefined && httpStatus >= 400 && httpStatus < 500) {
      const rejected = { ...pending, status: 'failed' as const };
      onReceipt?.(rejected);
      throw new Error(`Horizon rechazó la transacción (HTTP ${httpStatus}); no se confirmó en ledger. Revisá balance, trustlines, reserva y red.`);
    }
    try {
      const result = await server.transactions().transaction(hash).call();
      const done = { ...pending, status: result.successful ? 'success' as const : 'failed' as const, ledger: result.ledger_attr };
      onReceipt?.(done); return done;
    } catch { onReceipt?.(pending); throw new Error(`No se pudo confirmar el resultado. Verificá el hash ${hash} antes de reintentar.`); }
  }
}
export async function executeMarketSwap(network: Network, account: string, assetIn: Asset, assetOut: Asset, amountIn: string, minAmountOut: string, onReceipt?: (receipt: TxReceipt) => void): Promise<TxReceipt> {
  validateAccount(account); safeAmount(amountIn, 'El importe de entrada'); safeAmount(minAmountOut, 'El mínimo de salida');
  if (assetIn.equals(assetOut)) throw new Error('Seleccioná dos activos distintos.');
  const server = serverFor(network);
  const accountState = await server.loadAccount(account);
  if (!hasTrustline(accountState.balances, assetIn)) throw new Error(`La cuenta de origen no tiene trustline para ${assetIn.getCode()} · ${assetIn.getIssuer()}.`);
  if (!hasTrustline(accountState.balances, assetOut)) throw new Error(`La cuenta de destino no tiene trustline para ${assetOut.getCode()} · ${assetOut.getIssuer()}.`);
  const paths = await server.strictSendPaths(assetIn, amountIn, [assetOut]).call();
  const candidate = paths.records.filter(row => row.destination_asset_type === (assetOut.isNative() ? 'native' : assetOut.getAssetType()) && (assetOut.isNative() || (row.destination_asset_code === assetOut.getCode() && row.destination_asset_issuer === assetOut.getIssuer()))).sort((a, b) => { const left = amountUnits(a.destination_amount); const right = amountUnits(b.destination_amount); return left === right ? 0 : left > right ? -1 : 1; })[0];
  if (!candidate) throw new Error('Horizon no encontró ruta de mercado para este par y cantidad.');
  if (amountUnits(candidate.destination_amount) < amountUnits(minAmountOut)) throw new Error(`La mejor ruta estima ${candidate.destination_amount} de salida, por debajo de tu mínimo. Ajustá el límite y revisá el precio.`);
  const path = candidate.path.map(row => toAsset(row));
  const op = Operation.pathPaymentStrictSend({ sendAsset: assetIn, sendAmount: amountIn, destination: account, destAsset: assetOut, destMin: minAmountOut, path });
  return submitOperation(network, account, op, 'sdex_market', `Intercambio de mercado ${amountIn} ${assetIn.isNative() ? 'XLM' : assetIn.getCode()} → ${assetOut.isNative() ? 'XLM' : assetOut.getCode()}`, onReceipt);
}
export async function payWithAutoConvert(network: Network, source: string, destination: string, sourceAsset: Asset, destinationAsset: Asset, destinationAmount: string, maxSourceAmount?: string, onReceipt?: (receipt: TxReceipt) => void, memo?: PaymentMemo): Promise<TxReceipt> {
  validateAccount(source); validateAccount(destination); safeAmount(destinationAmount, 'El monto de destino');
  if (memo) validateMemo(memo);
  if (maxSourceAmount !== undefined) safeAmount(maxSourceAmount, 'El máximo de origen');
  if (source === destination) throw new Error('La cuenta pagadora y la cuenta receptora deben ser distintas.');
  if (sourceAsset.equals(destinationAsset)) throw new Error('Para pago con conversión, los activos de origen y destino deben ser distintos.');
  const server = serverFor(network);
  const [sourceAccount, destinationAccount] = await Promise.all([server.loadAccount(source), server.loadAccount(destination)]);
  if (!hasTrustline(sourceAccount.balances, sourceAsset)) throw new Error(`La cuenta pagadora no tiene trustline para ${sourceAsset.getCode()} · ${sourceAsset.getIssuer()}.`);
  if (!hasTrustline(destinationAccount.balances, destinationAsset)) throw new Error(`La cuenta receptora no tiene trustline para ${destinationAsset.getCode()} · ${destinationAsset.getIssuer()}.`);
  const paths = await server.strictReceivePaths([sourceAsset], destinationAsset, destinationAmount).call();
  const path = paths.records.filter(row => row.source_asset_type === (sourceAsset.isNative() ? 'native' : sourceAsset.getAssetType()) && (sourceAsset.isNative() || (row.source_asset_code === sourceAsset.getCode() && row.source_asset_issuer === sourceAsset.getIssuer()))).sort((a,b) => { const left = amountUnits(a.source_amount); const right = amountUnits(b.source_amount); return left === right ? 0 : left < right ? -1 : 1; })[0];
  if (!path) throw new Error('Horizon no encontró una ruta que cumpla el importe exacto del comercio.');
  const effectiveMax = maxSourceAmount ?? path.source_amount;
  if (amountUnits(path.source_amount) > amountUnits(effectiveMax)) throw new Error(`La mejor ruta requiere ${path.source_amount} de origen; excede tu máximo configurado.`);
  const route = path.path.map(row => toAsset(row));
  const op = Operation.pathPaymentStrictReceive({ sendAsset: sourceAsset, sendMax: effectiveMax, destination, destAsset: destinationAsset, destAmount: destinationAmount, path: route });
  return submitOperation(network, source, op, 'sdex_market', `Pago convertido: ${destinationAmount} ${destinationAsset.isNative() ? 'XLM' : destinationAsset.getCode()}`, onReceipt, memo);
}

export async function placeLimitOrder(network: Network, account: string, selling: Asset, buying: Asset, amount: string, price: string, onReceipt?: (receipt: TxReceipt) => void): Promise<TxReceipt> {
  safeAmount(amount, 'La cantidad'); safeAmount(price, 'El precio');
  if (selling.equals(buying)) throw new Error('Seleccioná dos activos distintos.');
  const balances = (await serverFor(network).loadAccount(account)).balances;
  if (!hasTrustline(balances, selling)) throw new Error(`Tu cuenta no tiene trustline del activo vendido ${selling.getCode()}.`);
  if (!hasTrustline(balances, buying)) throw new Error(`Tu cuenta no tiene trustline del activo comprado ${buying.getCode()}.`);
  const op = Operation.manageSellOffer({ selling, buying, amount, price, offerId: '0' });
  return submitOperation(network, account, op, 'sdex_limit', `Orden límite: vender ${amount} ${selling.isNative() ? 'XLM' : selling.getCode()} a ${price} ${buying.isNative() ? 'XLM' : buying.getCode()}`, onReceipt);
}
export async function placeLimitBuyOrder(network: Network, account: string, quoteAsset: Asset, baseAsset: Asset, baseAmount: string, quotePerBase: string, onReceipt?: (receipt: TxReceipt) => void): Promise<TxReceipt> {
  safeAmount(baseAmount, 'La cantidad a comprar'); safeAmount(quotePerBase, 'El precio');
  if (quoteAsset.equals(baseAsset)) throw new Error('Seleccioná dos activos distintos.');
  const balances = (await serverFor(network).loadAccount(account)).balances;
  if (!hasTrustline(balances, quoteAsset)) throw new Error(`Tu cuenta no tiene trustline del activo de cotización ${quoteAsset.getCode()}.`);
  if (!hasTrustline(balances, baseAsset)) throw new Error(`Tu cuenta no tiene trustline del activo base ${baseAsset.getCode()}.`);
  const op = Operation.manageBuyOffer({ selling: quoteAsset, buying: baseAsset, buyAmount: baseAmount, price: quotePerBase, offerId: '0' });
  return submitOperation(network, account, op, 'sdex_limit', `Orden límite de compra: ${baseAmount} ${baseAsset.isNative() ? 'XLM' : baseAsset.getCode()} a ${quotePerBase} ${quoteAsset.isNative() ? 'XLM' : quoteAsset.getCode()}`, onReceipt);
}
export async function cancelLimitOrder(network: Network, account: string, offer: SdexOffer, onReceipt?: (receipt: TxReceipt) => void): Promise<TxReceipt> {
  if (offer.seller !== account) throw new Error('La oferta no pertenece a la cuenta conectada.');
  const op = Operation.manageSellOffer({ selling: offer.selling, buying: offer.buying, amount: '0', price: offer.price, offerId: offer.id });
  return submitOperation(network, account, op, 'sdex_cancel', `Cancelar orden ${offer.id}`, onReceipt);
}
export async function ensureAssetTrustline(network: Network, account: string, asset: Asset, onReceipt?: (receipt: TxReceipt) => void): Promise<TxReceipt | null> {
  if (asset.isNative()) return null;
  validateAccount(account);
  const server = serverFor(network);
  const loaded = await server.loadAccount(account);
  if (loaded.balances.some(row => row.asset_type !== 'native' && 'asset_code' in row && row.asset_code === asset.getCode() && 'asset_issuer' in row && row.asset_issuer === asset.getIssuer())) return null;
  const op = Operation.changeTrust({ asset });
  return submitOperation(network, account, op, 'trustline_create', `Habilitar ${asset.getCode()} · trustline`, onReceipt);
}
