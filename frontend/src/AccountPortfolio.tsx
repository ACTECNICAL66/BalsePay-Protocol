import { useEffect, useMemo, useState } from 'react';
import { ArrowLeftRight, ExternalLink, RefreshCw, Send, Wallet } from 'lucide-react';
import type { AssetBalance, Network } from './types/protocol';
import type { MarketAsset } from './lib/balseAgent';
import { NETWORKS } from './config/networks';
import { BALANCE_SNAPSHOTS_VERSION, parseBalanceObservations, recordBalanceObservation, type BalanceObservation } from './lib/balanceSnapshots';
import { ParticleField } from './lib/ParticleField';
import './account-portfolio.css';

const money = (value: number) => new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'USD', maximumFractionDigits: 4 }).format(value);
const amount = (value: string) => Number.isFinite(Number(value)) ? new Intl.NumberFormat('es-AR', { maximumFractionDigits: 7 }).format(Number(value)) : value;

export function AccountPortfolio({ address, network, balances, marketAssets, busy = false, refreshedAt = null, onRefresh, onSend, onExchange }: {
  address: string; network: Network; balances: AssetBalance[]; marketAssets: MarketAsset[]; busy?: boolean; refreshedAt?: Date | null;
  onRefresh: () => void; onSend: (asset: AssetBalance['asset']) => void; onExchange: () => void;
}) {
  const [assetQuery, setAssetQuery] = useState('');
  const [assetSort, setAssetSort] = useState<'code' | 'balance'>('code');
  const xlmPrice = marketAssets.find(asset => asset.symbol.toUpperCase() === 'XLM')?.price;
  const native = balances.find(item => item.asset.type === 'native');
  const total = useMemo(() => xlmPrice !== undefined && native ? Number(native.balance) * xlmPrice : null, [native, xlmPrice]);
  const [observations, setObservations] = useState<BalanceObservation[]>([]);
  const snapshotKey = `${BALANCE_SNAPSHOTS_VERSION}:${network}:${address}`;
  useEffect(() => {
    if (!address) { setObservations([]); return; }
    let stored: BalanceObservation[] = [];
    try { stored = parseBalanceObservations(localStorage.getItem(snapshotKey)); } catch { /* Keep history unavailable when storage is disabled. */ }
    const next = refreshedAt && native ? recordBalanceObservation(stored, native.balance, refreshedAt.getTime()) : stored;
    setObservations(next);
    if (next !== stored) try { localStorage.setItem(snapshotKey, JSON.stringify(next)); } catch { /* Chart remains available for this view. */ }
  }, [address, snapshotKey, refreshedAt, native]);
  const visibleBalances = useMemo(() => [...balances]
    .filter(item => {
      const haystack = item.asset.type === 'native' ? 'xlm stellar lumens native' : `${item.asset.code} ${item.asset.issuer}`;
      return haystack.toLowerCase().includes(assetQuery.trim().toLowerCase());
    })
    .sort((a, b) => assetSort === 'balance'
      ? Number(b.balance) - Number(a.balance)
      : (a.asset.type === 'native' ? 'XLM' : a.asset.code).localeCompare(b.asset.type === 'native' ? 'XLM' : b.asset.code)),
  [balances, assetQuery, assetSort]);
  const chartValues = observations.map(item => Number(item.xlmBalance)).filter(Number.isFinite);
  const chartMin = chartValues.length ? Math.min(...chartValues) : 0;
  const chartMax = chartValues.length ? Math.max(...chartValues) : 0;
  const chartSpan = chartMax - chartMin || 1;
  const chartPoints = observations.map((item, index) => `${observations.length === 1 ? 50 : 8 + index * 84 / (observations.length - 1)},${56 - ((Number(item.xlmBalance) - chartMin) / chartSpan) * 42}`).join(' ');

  return <section className="account-portfolio" aria-labelledby="portfolio-title">
    <header className="portfolio-hero">
      <ParticleField className="particle-field--account" density={32}/>
      <div className="portfolio-hero-copy">
        <span className="portfolio-kicker"><Wallet size={15}/> CUENTA · {network === 'testnet' ? 'STELLAR TESTNET' : 'STELLAR MAINNET'}</span>
        <h1 id="portfolio-title">Tus activos, en un solo lugar</h1>
        <p>Saldo leído desde la red seleccionada. BalsePay no custodia tus fondos.</p>
        <small className="portfolio-particle-hint">✦ Mové el cursor por la tarjeta para descubrir la constelación</small>
      </div>
      <div className="portfolio-refresh-wrap"><button type="button" className="portfolio-refresh" onClick={onRefresh} disabled={!address || busy}><RefreshCw size={16}/> {busy ? 'Actualizando…' : 'Actualizar saldo'}</button>{refreshedAt && <small>Actualizado {refreshedAt.toLocaleString('es-AR')}</small>}{address && <a href={`${NETWORKS[network].explorer}/account/${encodeURIComponent(address)}`} target="_blank" rel="noreferrer">Abrir cuenta en Stellar Expert <ExternalLink size={13}/></a>}</div>
    </header>
    {!address ? <div className="portfolio-empty"><Wallet size={28}/><h2>Conectá tu wallet para ver tus activos</h2><p>La lectura es pública; cada operación requiere tu revisión y firma en Freighter.</p></div> : <>
      <div className="portfolio-summary">
        <div><span>Cuenta conectada</span><strong title={address}>{address.slice(0, 8)}…{address.slice(-8)}</strong></div>
        <div><span>Activos con saldo</span><strong>{balances.length}</strong></div>
        <div><span>Valor estimado de XLM</span><strong>{total === null ? 'Cotización no disponible' : money(total)}</strong><small>{total !== null ? `${amount(native?.balance ?? '0')} XLM × ${money(xlmPrice!)}` : 'Solo se muestra con precio de mercado cargado'}</small></div>
      </div>
      <section className="portfolio-observations" aria-labelledby="portfolio-observations-title"><div><h2 id="portfolio-observations-title">Pulso de tu cuenta</h2><p>Solo observaciones de balance XLM guardadas en este navegador; no es un historial continuo del ledger.</p></div>{observations.length >= 2 && chartPoints ? <><svg viewBox="0 0 100 64" role="img" aria-label={`Gráfico de ${observations.length} observaciones locales de balance XLM`} preserveAspectRatio="none"><title>Observaciones guardadas de balance XLM</title><line x1="8" y1="56" x2="92" y2="56"/><polyline points={chartPoints}/>{observations.map((item, index) => <circle key={`${item.observedAt}:${index}`} cx={observations.length === 1 ? 50 : 8 + index * 84 / (observations.length - 1)} cy={56 - ((Number(item.xlmBalance) - chartMin) / chartSpan) * 42} r="1.5"><title>{amount(item.xlmBalance)} XLM · {new Date(item.observedAt).toLocaleString('es-AR')}</title></circle>)}</svg><div className="portfolio-observation-range"><span>{new Date(observations[0]!.observedAt).toLocaleDateString('es-AR')}</span><strong>{observations.length} lecturas</strong><span>{new Date(observations.at(-1)!.observedAt).toLocaleDateString('es-AR')}</span></div></> : <p className="portfolio-observation-empty">El gráfico aparece al guardar al menos dos lecturas distintas o separadas por una hora. Actualizá tu saldo para registrar una observación.</p>}</section>
      <div className="portfolio-heading"><div><h2>Mis activos</h2><p>Los precios son referenciales. Tokens distintos con el mismo símbolo no se consideran equivalentes.</p></div><button type="button" onClick={onExchange}><ArrowLeftRight size={16}/> Ver intercambio SDEX</button></div>
      {balances.length === 0 ? <div className="portfolio-empty"><p>No se encontraron balances para esta cuenta en {network === 'testnet' ? 'Testnet' : 'Mainnet'}.</p></div> : <>
        <div className="portfolio-filters">
          <label><span>Buscar activo o emisor</span><input type="search" value={assetQuery} onChange={event => setAssetQuery(event.target.value)} placeholder="Ej.: USDC o G…" aria-label="Buscar activo o emisor"/></label>
          <label><span>Ordenar</span><select value={assetSort} onChange={event => setAssetSort(event.target.value as typeof assetSort)} aria-label="Ordenar activos"><option value="code">Símbolo A–Z</option><option value="balance">Mayor balance</option></select></label>
          <small>{visibleBalances.length} de {balances.length} activos</small>
        </div>
        {visibleBalances.length === 0 ? <div className="portfolio-empty"><p>No hay activos que coincidan con “{assetQuery}”.</p><button type="button" onClick={() => setAssetQuery('')}>Limpiar búsqueda</button></div> : <div className="portfolio-table-wrap">
          <table className="portfolio-table"><thead><tr><th>Activo</th><th>Emisor</th><th>Balance</th><th>Precio / referencia</th><th>Red</th><th>Acciones</th></tr></thead>
            <tbody>{visibleBalances.map((item, index) => {
              const isNative = item.asset.type === 'native';
              const code = item.asset.type === 'native' ? 'XLM' : item.asset.code;
              const quote = isNative ? marketAssets.find(asset => asset.symbol.toUpperCase() === 'XLM')?.price : undefined;
              return <tr key={`${code}:${item.asset.type === 'native' ? 'native' : item.asset.issuer}:${index}`}>
                <td><strong>{code}</strong><small>{isNative ? 'Stellar Lumens' : 'Activo clásico Stellar'}</small></td>
                <td>{isNative ? 'Nativo' : <code title={item.asset.type === 'credit' ? item.asset.issuer : ''}>{item.asset.type === 'credit' ? `${item.asset.issuer.slice(0, 6)}…${item.asset.issuer.slice(-5)}` : ''}</code>}</td>
                <td className="portfolio-amount">{amount(item.balance)} <small>{code}</small></td>
                <td>{quote !== undefined ? <>{money(quote)} <small>· cotización indicativa por unidad</small></> : <span className="portfolio-unpriced">Sin precio fiable disponible</span>}</td>
                <td><span className={`portfolio-network ${network}`}>{network === 'testnet' ? 'Testnet · sin valor' : 'Mainnet'}</span></td>
                <td><button type="button" onClick={() => onSend(item.asset)} aria-label={`Preparar envío de ${code}`}><Send size={15}/> Enviar</button></td>
              </tr>;
            })}</tbody>
          </table>
        </div>}
      </>}
      <p className="portfolio-note"><ExternalLink size={14}/> Cotizaciones de mercado no implican liquidez ni valor de canje del activo. Testnet es una red de pruebas; sus activos no representan dinero real.</p>
    </>}
  </section>;
}
