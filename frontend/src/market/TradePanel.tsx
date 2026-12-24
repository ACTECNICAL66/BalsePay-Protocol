import { useCallback, useEffect, useState } from 'react';
import { Asset } from '@stellar/stellar-sdk';
import { ExternalLink, RefreshCw, ShieldCheck, Wallet } from 'lucide-react';
import type { Network, TxReceipt } from '../types/protocol';
import { TESTNET_USDC } from '../config/assets';
import { NETWORKS, transactionUrl } from '../config/networks';
import { checkWallet, connectWallet, getBalances } from '../lib/wallet';
import { cancelLimitOrder, ensureAssetTrustline, executeMarketSwap, getAccountTrades, getOpenOffers, getOrderbook, placeLimitOrder, type SdexOffer, type SdexTrade, type SpotBalance, placeLimitBuyOrder, getSpotBalances } from '../lib/sdex';
import './trade-panel.css';

const XLM = Asset.native();
const USDC = new Asset(TESTNET_USDC.code, TESTNET_USDC.issuer);
type Mode = 'market' | 'limit';
type Tab = 'open' | 'history' | 'vault' | 'dca';
const fmt = (value: string | number) => Number(value).toLocaleString('en-US', { maximumFractionDigits: 7 });

export function TradePanel({ network, onVault, onReceipt }: { network: Network; onVault?: () => void; onReceipt?: (receipt: TxReceipt) => void }) {
  const [address, setAddress] = useState('');
  const [mode, setMode] = useState<Mode>('market');
  const [side, setSide] = useState<'buy' | 'sell'>('buy');
  const [tab, setTab] = useState<Tab>('open');
  const [amount, setAmount] = useState('');
  const [minOut, setMinOut] = useState('');
  const [limitPrice, setLimitPrice] = useState('');
  const [offers, setOffers] = useState<SdexOffer[]>([]);
  const [spotBalances, setSpotBalances] = useState<SpotBalance[]>([]);
  const [trades, setTrades] = useState<SdexTrade[]>([]);
  const [book, setBook] = useState<{ bids: Array<{ price: string; amount: string }>; asks: Array<{ price: string; amount: string }> } | null>(null);
  const [bookError, setBookError] = useState(false);
  const [usdcTrust, setUsdcTrust] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [receipt, setReceipt] = useState<TxReceipt | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const handleReceipt = (next: TxReceipt) => { setReceipt(next); onReceipt?.(next); };

  const refreshBook = useCallback(async () => {
    if (network !== 'testnet') { setBook(null); return; }
    try { setBook(await getOrderbook(network, XLM, USDC)); setBookError(false); }
    catch { setBookError(true); }
  }, [network]);
  useEffect(() => { void refreshBook(); const timer = window.setInterval(() => void refreshBook(), 10_000); return () => window.clearInterval(timer); }, [refreshBook]);

  const refreshAccount = useCallback(async () => {
    if (!address || network !== 'testnet') return;
    setRefreshing(true);
    try {
      await checkWallet(network, address);
      const [balances, nextOffers, nextTrades, nextSpotBalances] = await Promise.all([
        getBalances(network, address), getOpenOffers(network, address), getAccountTrades(network, address), getSpotBalances(network, address),
      ]);
      setUsdcTrust(balances.some(item => item.asset.type === 'credit' && item.asset.code === TESTNET_USDC.code && item.asset.issuer === TESTNET_USDC.issuer));
      setOffers(nextOffers); setTrades(nextTrades); setSpotBalances(nextSpotBalances); setMessage('');
    } catch (error) { setMessage(error instanceof Error ? error.message : 'No se pudieron actualizar los datos Horizon.'); }
    finally { setRefreshing(false); }
  }, [address, network]);
  useEffect(() => { void refreshAccount(); }, [refreshAccount]);

  async function connect() {
    try { const account = await connectWallet(); await checkWallet(network, account); setAddress(account); }
    catch (error) { setMessage(error instanceof Error ? error.message : 'No se pudo conectar Freighter.'); }
  }
  async function enableUsdc() {
    if (!address || network !== 'testnet' || busy) return;
    if (!window.confirm('Vas a solicitar en Freighter una trustline para USDC clásico de Stellar Testnet. Puede aumentar la reserva mínima de XLM. Revisá la operación antes de firmar.')) return;
    setBusy(true); setMessage('');
    try { const tx = await ensureAssetTrustline(network, address, USDC, handleReceipt); setReceipt(tx); await refreshAccount(); }
    catch (error) { setMessage(error instanceof Error ? error.message : 'No se pudo crear la trustline.'); }
    finally { setBusy(false); }
  }
  async function submit() {
    if (!address || network !== 'testnet' || busy) return;
    const input = Number(amount); const limit = Number(limitPrice);
    if (!Number.isFinite(input) || input <= 0) { setMessage('Ingresá una cantidad válida.'); return; }
    if (mode === 'market' && (!Number.isFinite(Number(minOut)) || Number(minOut) <= 0)) { setMessage('Ingresá el mínimo de salida que aceptás.'); return; }
    if (mode === 'limit' && (!Number.isFinite(limit) || limit <= 0)) { setMessage('Ingresá un precio límite válido.'); return; }
    const from = side === 'buy' ? 'USDC' : 'XLM'; const to = side === 'buy' ? 'XLM' : 'USDC';
    const confirmed = window.confirm(mode === 'market' ? `Intercambio SDEX ${from} → ${to}. Entrada: ${amount} ${from}; salida mínima: ${minOut} ${to}. Revisá los detalles en Freighter.` : `Orden límite SDEX: ${side === 'buy' ? 'comprar' : 'vender'} ${amount} XLM a ${limit} USDC/XLM. La orden puede permanecer abierta y bloquear saldo hasta ejecutarse o cancelarse. Revisá en Freighter.`);
    if (!confirmed) return;
    setBusy(true); setMessage(''); setReceipt(null);
    try {
      if (!usdcTrust) throw new Error('Primero habilitá la trustline USDC Testnet desde el botón de la sección.');
      const result = mode === 'market'
        ? await executeMarketSwap(network, address, side === 'buy' ? USDC : XLM, side === 'buy' ? XLM : USDC, amount, minOut, handleReceipt)
        : side === 'buy' ? await placeLimitBuyOrder(network, address, USDC, XLM, amount, limitPrice, handleReceipt) : await placeLimitOrder(network, address, XLM, USDC, amount, limitPrice, handleReceipt);
      setReceipt(result); await refreshAccount();
    } catch (error) { setMessage(error instanceof Error ? error.message : 'La operación SDEX no se pudo completar. Revisá el hash antes de reintentar.'); }
    finally { setBusy(false); }
  }
  async function cancel(offer: SdexOffer) {
    if (!address || !window.confirm(`¿Cancelar la orden ${offer.id}? Freighter solicitará la firma de la transacción.`)) return;
    setBusy(true); setMessage('');
    try { const result = await cancelLimitOrder(network, address, offer, handleReceipt); setReceipt(result); await refreshAccount(); }
    catch (error) { setMessage(error instanceof Error ? error.message : 'No se pudo cancelar la orden.'); }
    finally { setBusy(false); }
  }
  const bestAsk = book?.asks[0]?.price;
  const bestBid = book?.bids[0]?.price;
  const validAmount = Number.isFinite(Number(amount)) && Number(amount) > 0;
  const validMarketMinimum = mode !== 'market' || Number.isFinite(Number(minOut)) && Number(minOut) > 0;
  const validLimitPrice = mode !== 'limit' || Number.isFinite(Number(limitPrice)) && Number(limitPrice) > 0;
  const marketDisabled = !address || network !== 'testnet' || busy || !usdcTrust || !validAmount || !validMarketMinimum || !validLimitPrice;
  const formHint = network !== 'testnet' ? 'El intercambio solo está habilitado en Testnet.' : !address ? 'Conectá Freighter para revisar el intercambio.' : !usdcTrust ? 'Habilitá primero la trustline USDC Testnet.' : !validAmount ? 'Ingresá una cantidad mayor que cero.' : !validMarketMinimum ? 'Definí el mínimo de salida que aceptarías.' : !validLimitPrice ? 'Ingresá el precio límite que aceptarías.' : 'Los detalles finales se revisan y firman en Freighter.';

  return <section className="sdex-panel" aria-labelledby="sdex-title"><header className="sdex-header"><div><span className="sdex-kicker">STELLAR DEX · TESTNET</span><h2 id="sdex-title">Spot XLM / USDC</h2><p>Órdenes nativas Stellar firmadas en Freighter · no custodial</p></div><div className="sdex-connect">{address ? <><span><i/> {address.slice(0, 5)}…{address.slice(-4)}</span><button type="button" onClick={() => void refreshAccount()} disabled={refreshing} aria-label="Actualizar SDEX"><RefreshCw size={15}/></button></> : <button type="button" onClick={() => void connect()}><Wallet size={15}/> Conectar Freighter</button>}</div></header>
    {network !== 'testnet' && <div className="sdex-warning">Trading SDEX de BalsePay está habilitado solo en Testnet. No se habilitó USDC Mainnet sin verificar el issuer.</div>}
    <div className="sdex-grid"><div className="sdex-ticket"><div className="sdex-pair"><span>XLM / USDC</span><small>Par clásico · Stellar SDEX</small><b>{bestBid && bestAsk ? `${fmt(bestBid)} — ${fmt(bestAsk)} USDC` : '—'}</b></div><div className="sdex-side-tabs"><button type="button" className={side === 'buy' ? 'buy selected' : 'buy'} onClick={() => setSide('buy')}>Comprar XLM</button><button type="button" className={side === 'sell' ? 'sell selected' : 'sell'} onClick={() => setSide('sell')}>Vender XLM</button></div><div className="sdex-mode-tabs"><button type="button" className={mode === 'market' ? 'selected' : ''} onClick={() => setMode('market')}>Market · instantáneo</button><button type="button" className={mode === 'limit' ? 'selected' : ''} onClick={() => setMode('limit')}>Limit · libro Stellar</button></div>{mode === 'limit' && <label>Precio límite <span>USDC por XLM</span><input inputMode="decimal" value={limitPrice} onChange={event => setLimitPrice(event.target.value)} placeholder="p. ej. 0.12"/></label>}<label>{mode === 'market' ? `Cantidad de entrada · ${side === 'buy' ? 'USDC' : 'XLM'}` : `Cantidad de XLM`}<input inputMode="decimal" value={amount} onChange={event => setAmount(event.target.value)} placeholder="0.00"/></label>{mode === 'market' && <label>Mínimo de salida · {side === 'buy' ? 'XLM' : 'USDC'}<input inputMode="decimal" value={minOut} onChange={event => setMinOut(event.target.value)} placeholder="Protección contra deslizamiento"/></label>}{mode === 'limit' && <p className="sdex-limit-note">La cantidad en compra se calcula al precio límite. El saldo puede quedar reservado mientras la oferta permanezca abierta.</p>}
      <div className="sdex-trustline">{usdcTrust ? <span className="ok"><ShieldCheck size={14}/> Trustline USDC activa</span> : <><span>Hace falta una trustline para recibir/enviar USDC.</span><button type="button" disabled={!address || network !== 'testnet' || busy} onClick={() => void enableUsdc()}>{busy ? 'Esperando Freighter…' : 'Habilitar USDC (trustline)'}</button></>}</div><button className={`sdex-submit ${side}`} type="button" disabled={marketDisabled} onClick={() => void submit()}>{busy ? 'Revisá Freighter…' : `${side === 'buy' ? 'Comprar' : 'Vender'} XLM · ${mode === 'market' ? 'Market' : 'Limit'}`}</button><small className="sdex-form-hint" role="status">{formHint}</small><small className="sdex-network-note">Solo Testnet. Comprueba par, importe y slippage; todas las transacciones requieren firma explícita en Freighter.</small></div>
      <div className="sdex-book"><div className="sdex-book-title"><strong>Libro de órdenes SDEX</strong><span>Horizon · XLM/USDC</span></div><div className="sdex-book-cols"><span>Precio (USDC)</span><span>Cantidad</span></div><div className="sdex-book-levels asks">{(book?.asks ?? []).slice(0, 7).reverse().map((row,index)=><div key={`${row.price}:${index}`}><b>{fmt(row.price)}</b><span>{fmt(row.amount)}</span></div>)}</div><div className="sdex-book-mid">{bestBid && bestAsk ? `${fmt((Number(bestBid)+Number(bestAsk))/2)} USDC` : bookError ? 'Libro SDEX no disponible' : network !== 'testnet' ? 'Solo Testnet' : 'Cargando libro…'}</div><div className="sdex-book-levels bids">{(book?.bids ?? []).slice(0, 7).map((row,index)=><div key={`${row.price}:${index}`}><b>{fmt(row.price)}</b><span>{fmt(row.amount)}</span></div>)}</div><button className="sdex-book-refresh" type="button" onClick={() => { void refreshBook(); if (address) void refreshAccount(); }} disabled={refreshing}><RefreshCw size={12}/> {refreshing ? 'Actualizando…' : 'Actualizar libro y cuenta'}</button></div></div>
    {address && <section className="sdex-portfolio" aria-label="Balances disponibles y reservados"><div><strong>Billetera Spot · Testnet</strong><small>Balance en Horizon menos pasivos de ofertas abiertas. Sin valoración USD fiable para activos de prueba.</small></div><div className="sdex-portfolio-list">{spotBalances.map((balance,index)=><article key={`${balance.asset}:${balance.issuer ?? 'native'}:${index}`}><b>{balance.asset}</b><span>Disponible {fmt(balance.available)}</span><span>Bloqueado en ofertas {fmt(balance.sellingLiabilities)}</span></article>)}</div></section>}
    <nav className="sdex-activity-tabs" aria-label="Actividad de trading"><button className={tab==='open'?'selected':''} onClick={()=>setTab('open')}>Órdenes abiertas ({offers.length})</button><button className={tab==='history'?'selected':''} onClick={()=>setTab('history')}>Historial de trades</button><button className={tab==='vault'?'selected':''} onClick={()=>setTab('vault')}>Pagos protegidos · Vault</button><button className={tab==='dca'?'selected':''} onClick={()=>setTab('dca')}>DCA · Próximamente</button></nav>
    <div className="sdex-activity">{tab==='open' ? !address ? <p>Conectá Freighter para consultar tus ofertas en Horizon.</p> : offers.length===0 ? <p>No hay ofertas abiertas para esta cuenta en Testnet.</p> : offers.map(offer=><article key={offer.id}><span>#{offer.id}</span><b>{offer.amount}</b><span>{offer.selling.isNative()?'XLM':offer.selling.getCode()} → {offer.buying.isNative()?'XLM':offer.buying.getCode()}</span><span>{offer.price}</span><button type="button" disabled={busy} onClick={()=>void cancel(offer)}>Cancelar</button></article>) : tab==='history' ? !address ? <p>Conectá Freighter para consultar tu historial de operaciones.</p> : trades.length===0 ? <p>Horizon no devuelve trades recientes de esta cuenta.</p> : trades.map(trade=><article key={trade.id}><span>{new Date(trade.timestamp).toLocaleString()}</span><b>{trade.baseIsBuyer?'Compra':'Venta'}</b><span>{fmt(trade.baseAmount)} XLM</span><span>{fmt(trade.price)} USDC/XLM</span><a href={`${NETWORKS.testnet.explorer}/trades/${trade.id}`} target="_blank" rel="noreferrer" aria-label="Ver trade"><ExternalLink size={13}/></a></article>) : tab==='vault' ? <div className="sdex-vault-info"><p>Escrow Soroban de Testnet: el contrato y el token SAC son distintos del SDEX clásico. El Vault no arbitra disputas ni garantiza entregas.</p><button type="button" onClick={onVault}>Abrir Vault</button></div> : <div className="sdex-vault-info"><p>La compra recurrente (DCA) requiere un contrato Soroban revisado, reglas claras de custodia temporal y un keeper fiable. No está desplegada ni habilitada: BalsePay no programará transacciones automáticas ni bloqueará fondos en esta versión.</p><button type="button" disabled>DCA no disponible</button></div>}</div>
    {receipt && <div className="sdex-receipt" role="status">{receipt.status==='success'?'Confirmada en Horizon':receipt.status==='failed'?'Fallida en Horizon':'Pendiente de confirmación'} · <a href={transactionUrl(receipt.network,receipt.hash)} target="_blank" rel="noreferrer">{receipt.hash.slice(0,12)}…{receipt.hash.slice(-8)}</a> · revisá la operación antes de repetir.</div>}{message && <p className="sdex-error" role="alert">{message}</p>}<p className="sdex-risk">SDEX no custodia tus claves. Las órdenes límite son ofertas públicas on-chain: pueden ejecutarse parcialmente, no ejecutarse, quedar abiertas o bloquear saldo/reserva de XLM. Los swaps de mercado pueden fallar o recibir el mínimo indicado, no garantizan precio. Solo fondos de prueba en Testnet.</p></section>;
}
