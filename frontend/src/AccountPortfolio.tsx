import { useMemo } from 'react';
import { ArrowLeftRight, ExternalLink, RefreshCw, Send, Wallet } from 'lucide-react';
import type { AssetBalance, Network } from './types/protocol';
import type { MarketAsset } from './lib/balseAgent';
import './account-portfolio.css';
import { ParticleField } from './lib/ParticleField';

const money = (value: number) => new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'USD', maximumFractionDigits: 4 }).format(value);
const amount = (value: string) => Number.isFinite(Number(value)) ? new Intl.NumberFormat('es-AR', { maximumFractionDigits: 7 }).format(Number(value)) : value;

export function AccountPortfolio({ address, network, balances, marketAssets, busy = false, onRefresh, onSend, onExchange }: {
  address: string; network: Network; balances: AssetBalance[]; marketAssets: MarketAsset[]; busy?: boolean;
  onRefresh: () => void; onSend: (asset: AssetBalance['asset']) => void; onExchange: () => void;
}) {
  const xlmPrice = marketAssets.find(asset => asset.symbol.toUpperCase() === 'XLM')?.price;
  const native = balances.find(item => item.asset.type === 'native');
  const total = useMemo(() => xlmPrice !== undefined && native ? Number(native.balance) * xlmPrice : null, [native, xlmPrice]);
  return <section className="account-portfolio" aria-labelledby="portfolio-title">
    <header className="portfolio-hero"><ParticleField className="particle-field--account" density={32}/><div className="portfolio-hero-copy"><span className="portfolio-kicker"><Wallet size={15}/> CUENTA · {network === 'testnet' ? 'STELLAR TESTNET' : 'STELLAR MAINNET'}</span><h1 id="portfolio-title">Tus activos, en un solo lugar</h1><p>Saldo leído desde la red seleccionada. BalsePay no custodia tus fondos.</p></div><button type="button" className="portfolio-refresh" onClick={onRefresh} disabled={!address || busy}><RefreshCw size={16}/> {busy ? 'Actualizando…' : 'Actualizar saldo'}</button></header>
    {!address ? <div className="portfolio-empty"><Wallet size={28}/><h2>Conectá tu wallet para ver tus activos</h2><p>La lectura es pública; cada operación requiere tu revisión y firma en Freighter.</p></div> : <>
      <div className="portfolio-summary"><div><span>Cuenta conectada</span><strong title={address}>{address.slice(0, 8)}…{address.slice(-8)}</strong></div><div><span>Activos con saldo</span><strong>{balances.length}</strong></div><div><span>Valor estimado de XLM</span><strong>{total === null ? 'Cotización no disponible' : money(total)}</strong><small>{total !== null ? `${amount(native?.balance ?? '0')} XLM × ${money(xlmPrice!)}` : 'Solo se muestra con precio de mercado cargado'}</small></div></div>
      <div className="portfolio-heading"><div><h2>Mis activos</h2><p>Los precios son referenciales. Tokens distintos con el mismo símbolo no se consideran equivalentes.</p></div><button type="button" onClick={onExchange}><ArrowLeftRight size={16}/> Ver intercambio SDEX</button></div>
      {balances.length === 0 ? <div className="portfolio-empty"><p>No se encontraron balances para esta cuenta en {network === 'testnet' ? 'Testnet' : 'Mainnet'}.</p></div> : <div className="portfolio-table-wrap"><table className="portfolio-table"><thead><tr><th>Activo</th><th>Emisor</th><th>Balance</th><th>Precio / referencia</th><th>Red</th><th>Acciones</th></tr></thead><tbody>{balances.map((item, index) => {const isNative = item.asset.type === 'native';const code = item.asset.type === 'native' ? 'XLM' : item.asset.code;const quote = item.asset.type === 'native' ? marketAssets.find(asset => asset.symbol.toUpperCase() === 'XLM')?.price : undefined;return <tr key={`${code}:${item.asset.type === 'native' ? 'native' : item.asset.issuer}:${index}`}><td><strong>{code}</strong><small>{isNative ? 'Stellar Lumens' : 'Activo clásico Stellar'}</small></td><td>{item.asset.type === 'native' ? 'Nativo' : <code title={item.asset.issuer}>{item.asset.issuer.slice(0, 6)}…{item.asset.issuer.slice(-5)}</code>}</td><td className="portfolio-amount">{amount(item.balance)} <small>{code}</small></td><td>{quote !== undefined ? <>{money(quote)} <small>· cotización indicativa por unidad</small></> : <span className="portfolio-unpriced">Sin precio fiable disponible</span>}</td><td><span className={`portfolio-network ${network}`}>{network === 'testnet' ? 'Testnet · sin valor' : 'Mainnet'}</span></td><td><button type="button" onClick={() => onSend(item.asset)} aria-label={`Preparar envío de ${code}`}><Send size={15}/> Enviar</button></td></tr>;})}</tbody></table></div>}
      <p className="portfolio-note"><ExternalLink size={14}/> Cotizaciones de mercado no implican liquidez ni valor de canje del activo. Testnet es una red de pruebas; sus activos no representan dinero real.</p>
    </>}
  </section>;
}
