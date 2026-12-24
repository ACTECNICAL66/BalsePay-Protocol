import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowDown, ArrowDownRight, ArrowLeft, ArrowUp, ArrowUpRight, RefreshCw, Search, Star } from 'lucide-react';
import './market-prices.css';
import { LiveCandleChart } from './market/LiveCandleChart';
import { MarketDepth } from './market/MarketDepth';
import { TradePanel } from './market/TradePanel';
import './market/market-payment-actions.css';
import { TESTNET_USDC } from './config/assets';
import type { StellarAsset } from './types/protocol';

type Coin = { id: string; symbol: string; name: string; image: string; current_price: number; market_cap: number; market_cap_rank: number | null; total_volume: number; ath?: number; fully_diluted_valuation?: number | null; circulating_supply?: number | null; max_supply?: number | null; price_change_percentage_1h_in_currency?: number | null; price_change_percentage_24h: number | null; price_change_percentage_7d_in_currency?: number | null; sparkline_in_7d?: { price: number[] } };
type MarketOverview = { marketCap: number; volume: number; btcDominance: number; usdtDominance: number; change24h: number };
type Sentiment = { value: number; label: string };
type SortKey = 'rank' | 'price' | 'change1h' | 'change24h' | 'change7d' | 'cap' | 'volume';

const MARKETS_URL = 'https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&order=market_cap_desc&per_page=10&page=1&sparkline=true&price_change_percentage=1h,24h,7d';
const STELLAR_URL = 'https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&ids=stellar&sparkline=true&price_change_percentage=1h,24h,7d';
const GLOBAL_URL = 'https://api.coingecko.com/api/v3/global';
const usd = (amount: number, digits = 4) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: amount < 1 ? digits : 2 }).format(amount);
const compactUsd = (amount: number) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', notation: 'compact', maximumFractionDigits: 2 }).format(amount);
const compactAmount = (amount: number) => new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 2 }).format(amount);
const change1h = (coin: Coin) => coin.price_change_percentage_1h_in_currency ?? null;
const change7d = (coin: Coin) => coin.price_change_percentage_7d_in_currency ?? null;
function sparkPath(values: number[]) {
  if (values.length < 2) return '';
  const min = Math.min(...values); const range = Math.max(...values) - min || 1;
  return values.map((value, i) => `${i ? 'L' : 'M'} ${(i / (values.length - 1) * 100).toFixed(1)} ${(29 - ((value - min) / range) * 26).toFixed(1)}`).join(' ');
}

export function MarketStats({ onBack, onVault, onReceipt, onPaymentAction, onCoinsLoaded, network = 'testnet' }: { onBack?: () => void; onVault?: () => void; onReceipt?: (receipt: import('./types/protocol').TxReceipt) => void; onPaymentAction?: (action: 'pay' | 'collect', asset: StellarAsset) => void; onCoinsLoaded?: (assets: { id: string; symbol: string; name: string; price: number; change24h: number }[]) => void; network?: import('./types/protocol').Network }) {
  const [overview, setOverview] = useState<MarketOverview | null>(null);
  const [sentiment, setSentiment] = useState<Sentiment | null>(null);
  const [coins, setCoins] = useState<Coin[]>([]);
  const [selectedId, setSelectedId] = useState(() => { if (typeof window === 'undefined') return 'stellar'; return new URLSearchParams(window.location.search).get('coin') ?? 'stellar'; });
  const [marketUpdatedAt, setMarketUpdatedAt] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<SortKey>('rank');
  const [descending, setDescending] = useState(false);
  const [favorites, setFavorites] = useState<string[]>([]);
  const [favoritesOnly, setFavoritesOnly] = useState(false);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const [marketResponse, stellarResponse] = await Promise.all([
        fetch(MARKETS_URL, { headers: { accept: 'application/json' }, signal: AbortSignal.timeout(12000) }),
        fetch(STELLAR_URL, { headers: { accept: 'application/json' }, signal: AbortSignal.timeout(12000) }),
      ]);
      if (!marketResponse.ok || !stellarResponse.ok) throw new Error('Market data unavailable');
      const [topCoins, stellarCoins] = await Promise.all([marketResponse.json() as Promise<Coin[]>, stellarResponse.json() as Promise<Coin[]>]);
      const stellar = stellarCoins.find(coin => coin.id === 'stellar');
      if (!Array.isArray(topCoins) || !stellar || !Number.isFinite(stellar.current_price)) throw new Error('Incomplete market data');
      const refreshedCoins = [...topCoins.filter(coin => coin.id !== 'stellar'), stellar].sort((a, b) => (a.market_cap_rank ?? Number.MAX_SAFE_INTEGER) - (b.market_cap_rank ?? Number.MAX_SAFE_INTEGER));
      setCoins(refreshedCoins);
      onCoinsLoaded?.(refreshedCoins.map(coin => ({ id: coin.id, symbol: coin.symbol, name: coin.name, price: coin.current_price, change24h: coin.price_change_percentage_24h ?? 0 })));
      setMarketUpdatedAt(Date.now());
      setError(false);
      try {
        const sentimentResponse = await fetch('https://api.alternative.me/fng/?limit=1', { signal: AbortSignal.timeout(8000) });
        if (sentimentResponse.ok) { const payload = await sentimentResponse.json() as { data?: { value?: string; value_classification?: string }[] }; const item = payload.data?.[0]; if (item?.value != null && item.value_classification && Number.isFinite(Number(item.value))) setSentiment({ value: Number(item.value), label: item.value_classification }); }
      } catch { /* Sentiment is optional. */ }
      try {
        const globalResponse = await fetch(GLOBAL_URL, { headers: { accept: 'application/json' }, signal: AbortSignal.timeout(12000) });
        if (globalResponse.ok) {
          const payload = await globalResponse.json() as { data?: { total_market_cap?: { usd?: number }; total_volume?: { usd?: number }; market_cap_percentage?: { btc?: number; usdt?: number }; market_cap_change_percentage_24h_usd?: number } };
          const row = payload.data;
          if (row?.total_market_cap?.usd && row.total_volume?.usd && row.market_cap_percentage?.btc != null && row.market_cap_change_percentage_24h_usd != null) setOverview({ marketCap: row.total_market_cap.usd, volume: row.total_volume.usd, btcDominance: row.market_cap_percentage.btc, usdtDominance: row.market_cap_percentage.usdt ?? 0, change24h: row.market_cap_change_percentage_24h_usd });
        }
      } catch { /* Market-wide summary is optional if the provider is rate-limited. */ }
      // Price history is now shown in the interactive candlestick view below.
    } catch { setError(true); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('balsepay.market.favorites') ?? '[]') as unknown;
      if (Array.isArray(saved)) setFavorites(saved.filter((id): id is string => typeof id === 'string').slice(0, 100));
    } catch { /* Favorites remain usable for this page view. */ }
  }, []);
  useEffect(() => {
    try { localStorage.setItem('balsepay.market.favorites', JSON.stringify(favorites)); } catch { /* Keep the current watchlist in memory. */ }
  }, [favorites]);
  useEffect(() => {
    void refresh();
    const timer = window.setInterval(() => void refresh(), 60_000);
    return () => window.clearInterval(timer);
  }, [refresh]);

  const activeAsset = coins.find(coin => coin.id === selectedId) ?? coins.find(coin => coin.id === 'stellar') ?? coins[0];
  const selectAsset = (id: string) => { setSelectedId(id); window.scrollTo({ top: 0, behavior: 'smooth' }); };
  useEffect(() => { if (!activeAsset) return; const url = new URL(window.location.href); url.searchParams.set('coin', activeAsset.id); window.history.replaceState({}, '', url); }, [activeAsset?.id]);

  const visibleCoins = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return coins.filter(coin => (!normalized || coin.name.toLowerCase().includes(normalized) || coin.symbol.toLowerCase().includes(normalized)) && (!favoritesOnly || favorites.includes(coin.id)))
      .sort((a, b) => {
        const values: Record<SortKey, [number, number]> = {
          rank: [a.market_cap_rank ?? Number.MAX_SAFE_INTEGER, b.market_cap_rank ?? Number.MAX_SAFE_INTEGER], price: [a.current_price, b.current_price],
          change1h: [change1h(a) ?? -Infinity, change1h(b) ?? -Infinity], change24h: [a.price_change_percentage_24h ?? -Infinity, b.price_change_percentage_24h ?? -Infinity],
          change7d: [change7d(a) ?? -Infinity, change7d(b) ?? -Infinity], cap: [a.market_cap, b.market_cap], volume: [a.total_volume, b.total_volume],
        };
        const [left, right] = values[sort]; return (left - right) * (descending ? -1 : 1);
      });
  }, [coins, query, sort, descending, favorites, favoritesOnly]);

  const changeSort = (key: SortKey) => { if (key === sort) setDescending(value => !value); else { setSort(key); setDescending(key !== 'rank'); } };
  const sortButton = (label: string, key: SortKey) => <button className="market-sort" onClick={() => changeSort(key)}>{label}{sort === key && (descending ? <ArrowDown size={12}/> : <ArrowUp size={12}/>)}</button>;
  const toggleFavorite = (coinId: string) => setFavorites(current => current.includes(coinId) ? current.filter(id => id !== coinId) : [...current, coinId]);

  return <section className="app-market" id="market-stats" aria-labelledby="app-market-title">
    <header className="app-market-heading"><div><button className="app-market-back" onClick={onBack}><ArrowLeft size={15}/> Volver al resumen</button><div className="app-market-title-row"><div><div className="eyebrow muted"><span/> MERCADO GLOBAL · USD</div><h2 id="app-market-title">Mercado de criptomonedas</h2><p>Precios, capitalización y análisis interactivo de los principales activos.</p></div><span className="app-market-symbol">USD <small>· SPOT</small></span></div></div><button className="app-market-refresh" onClick={() => void refresh()} disabled={loading} aria-label="Actualizar datos del mercado"><RefreshCw size={16} className={loading ? 'is-spinning' : ''}/> Actualizar</button></header>

    {overview && <div className="market-global-summary" aria-label="Indicadores globales del mercado"><article><small>CAPITALIZACIÓN GLOBAL</small><strong>{compactUsd(overview.marketCap)}</strong></article><article><small>VOLUMEN GLOBAL · 24 H</small><strong>{compactUsd(overview.volume)}</strong></article><article><small>DOMINANCIA BTC</small><strong>{overview.btcDominance.toFixed(1)}%</strong></article><article><small>DOMINANCIA USDT</small><strong>{overview.usdtDominance.toFixed(1)}%</strong></article><article><small>CAMBIO TOTAL · 24 H</small><strong className={overview.change24h >= 0 ? 'positive' : 'negative'}>{overview.change24h > 0 ? '+' : ''}{overview.change24h.toFixed(2)}%</strong></article>{sentiment && <article><small>MIEDO Y CODICIA</small><strong>{sentiment.value}/100 · {sentiment.label}</strong></article>}</div>}
    {activeAsset && <section className="market-stellar-focus market-feature-compact" aria-labelledby="stellar-focus-title"><div className="market-stellar-copy"><span className="market-stellar-kicker"><i/> ACTIVO SELECCIONADO</span><div className="market-feature-identity"><img className="market-stellar-logo" src={activeAsset.image} alt=""/><div><h3 id="stellar-focus-title">{activeAsset.name} <span>{activeAsset.symbol.toUpperCase()}</span></h3><small>Rango #{activeAsset.market_cap_rank ?? '—'}</small></div></div><strong className="market-stellar-price">{usd(activeAsset.current_price)}</strong><span className={`market-stellar-change ${(activeAsset.price_change_percentage_24h ?? 0) >= 0 ? 'positive' : 'negative'}`}>{(activeAsset.price_change_percentage_24h ?? 0) > 0 ? '+' : ''}{(activeAsset.price_change_percentage_24h ?? 0).toFixed(2)}% <small>24 h</small></span></div><div className="market-feature-summary"><label htmlFor="market-asset-select">Cambiar activo</label><select id="market-asset-select" value={activeAsset.id} onChange={event => selectAsset(event.target.value)}>{coins.map(coin => <option key={coin.id} value={coin.id}>{coin.name} ({coin.symbol.toUpperCase()})</option>)}</select><button type="button" className={`market-feature-favorite ${favorites.includes(activeAsset.id) ? 'is-favorite' : ''}`} onClick={() => toggleFavorite(activeAsset.id)} aria-pressed={favorites.includes(activeAsset.id)}><Star size={14} fill={favorites.includes(activeAsset.id) ? 'currentColor' : 'none'}/>{favorites.includes(activeAsset.id) ? 'En favoritos' : 'Añadir a favoritos'}</button>{onPaymentAction && <div className="market-payment-actions"><strong>Acción con Stellar</strong>{activeAsset.symbol.toUpperCase() === 'XLM' ? <><button type="button" onClick={() => onPaymentAction('pay', { type: 'native' })}>Pagar con XLM</button><button type="button" onClick={() => onPaymentAction('collect', { type: 'native' })}>Cobrar en XLM</button></> : activeAsset.symbol.toUpperCase() === 'USDC' && network === 'testnet' ? <><button type="button" onClick={() => onPaymentAction('pay', TESTNET_USDC)}>Pagar con USDC Testnet</button><button type="button" onClick={() => onPaymentAction('collect', TESTNET_USDC)}>Cobrar en USDC Testnet</button></> : <span>Este activo de mercado no equivale a un activo Stellar habilitado.</span>}</div>}</div><div className="market-stellar-metrics"><div><small>CAPITALIZACIÓN</small><strong>{compactUsd(activeAsset.market_cap)}</strong></div><div><small>SUMINISTRO CIRCULANTE</small><strong>{activeAsset.circulating_supply ? `${compactAmount(activeAsset.circulating_supply)} ${activeAsset.symbol.toUpperCase()}` : '—'}</strong></div><div><small>MÁXIMO HISTÓRICO</small><strong>{activeAsset.ath ? usd(activeAsset.ath) : '—'}</strong></div></div></section>}

    <section className="market-terminal" aria-label="Terminal de mercado y trading Stellar"><div className="market-terminal-overview"><div className="market-terminal-chart"><LiveCandleChart key={activeAsset?.id ?? 'stellar'} symbol={activeAsset?.symbol ?? 'XLM'} /></div><div className="market-terminal-depth"><MarketDepth key={`depth-${activeAsset?.symbol ?? 'XLM'}`} symbol={activeAsset?.symbol ?? 'XLM'}/></div></div><div className="market-terminal-trade"><TradePanel network={network} onVault={onVault} onReceipt={onReceipt}/></div></section>
    <section className="market-listing" aria-labelledby="market-listing-title"><div className="market-listing-heading"><div><div className="eyebrow muted"><span/> MERCADO GLOBAL</div><h3 id="market-listing-title">Monedas principales</h3><p>Explorá precios, liquidez y valoración de los principales activos.</p></div><label className="market-search"><Search size={16}/><input type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="Buscar activo" aria-label="Buscar moneda por nombre o ticker"/></label></div><div className="market-listing-controls"><div className="market-watch-tabs"><button className={!favoritesOnly ? 'selected' : ''} onClick={() => setFavoritesOnly(false)}>Todas</button><button className={favoritesOnly ? 'selected' : ''} onClick={() => setFavoritesOnly(true)}><Star size={13}/> Favoritos {favorites.length ? `(${favorites.length})` : ''}</button></div><span>{visibleCoins.length} activos · Precio en USD</span></div>
      <div className="market-table-wrap"><table className="market-table"><thead><tr><th aria-label="Favoritos"/><th>#</th><th>Activo</th><th>{sortButton('Precio', 'price')}</th><th>{sortButton('1 h', 'change1h')}</th><th>{sortButton('24 h', 'change24h')}</th><th>{sortButton('7 d', 'change7d')}</th><th>{sortButton('Cap. de mercado', 'cap')}</th><th>{sortButton('Volumen 24 h', 'volume')}</th><th>Tendencia 7 d</th><th>Vol./Cap.</th><th>Dist. ATH</th><th>FDV / Cap.</th></tr></thead><tbody>{visibleCoins.map(coin => <tr key={coin.id} className={`${coin.id === 'stellar' ? 'market-row-stellar' : ''} ${coin.id === activeAsset?.id ? 'market-row-selected' : ''}`} onClick={() => selectAsset(coin.id)} tabIndex={0} aria-selected={coin.id === activeAsset?.id} onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); selectAsset(coin.id); } }}><td><button className={`market-favorite ${favorites.includes(coin.id) ? 'is-favorite' : ''}`} onClick={() => toggleFavorite(coin.id)} aria-label={favorites.includes(coin.id) ? `Quitar ${coin.name} de favoritos` : `Agregar ${coin.name} a favoritos`} aria-pressed={favorites.includes(coin.id)}><Star size={15} fill={favorites.includes(coin.id) ? 'currentColor' : 'none'}/></button></td><td className="market-rank">{coin.market_cap_rank ?? '—'}</td><td><div className="market-coin-cell"><img src={coin.image} alt="" loading="lazy"/><span><b>{coin.name}</b><small>{coin.symbol.toUpperCase()}{coin.id === 'stellar' && <em>DESTACADO</em>}</small></span></div></td><td className="market-number">{usd(coin.current_price)}</td>{([change1h(coin), coin.price_change_percentage_24h, change7d(coin)] as const).map((value, index) => <td key={index} className={`market-number ${(value ?? 0) >= 0 ? 'positive' : 'negative'}`}>{value == null ? '—' : `${value > 0 ? '+' : ''}${value.toFixed(2)}%`}</td>)}<td className="market-number">{compactUsd(coin.market_cap)}</td><td className="market-number"><strong>{compactUsd(coin.total_volume)}</strong><small className="market-volume-token">≈ {compactAmount(coin.total_volume / Math.max(coin.current_price, 0.00000001))} {coin.symbol.toUpperCase()}</small></td><td><svg className={`market-sparkline ${(coin.price_change_percentage_7d_in_currency ?? 0) >= 0 ? 'positive' : 'negative'}`} viewBox="0 0 100 34" role="img" aria-label={`${coin.name}: tendencia de siete días`}>{sparkPath(coin.sparkline_in_7d?.price ?? []) && <path d={sparkPath(coin.sparkline_in_7d?.price ?? [])}/>}</svg></td><td className="market-number">{coin.market_cap ? `${(coin.total_volume / coin.market_cap * 100).toFixed(2)}%` : '—'}</td><td className={`market-number ${(coin.current_price / (coin.ath || coin.current_price) - 1) < 0 ? 'negative' : 'positive'}`}>{coin.ath ? `${((coin.current_price / coin.ath - 1) * 100).toFixed(1)}%` : '—'}</td><td className="market-number">{coin.fully_diluted_valuation && coin.market_cap && Number.isFinite(coin.fully_diluted_valuation / coin.market_cap) ? `${(coin.fully_diluted_valuation / coin.market_cap).toFixed(2)}×` : coin.max_supply && coin.circulating_supply ? `${(coin.max_supply / coin.circulating_supply).toFixed(2)}× aprox.` : '—'}</td></tr>)}</tbody></table>{coins.length > 0 && !visibleCoins.length && <div className="market-no-results">No encontramos monedas con “{query}”.</div>}{loading && <div className="market-loading"><RefreshCw size={15} className="is-spinning"/> Actualizando mercado…</div>}{error && !coins.length && <div className="market-no-results">No se pudo cargar el mercado. Revisá tu conexión e intentá actualizar.</div>}</div>
    </section>
    <p className="app-market-foot">{marketUpdatedAt ? `Última actualización ${new Intl.DateTimeFormat('es-AR', { hour: '2-digit', minute: '2-digit' }).format(marketUpdatedAt)}` : 'Datos de mercado en consulta'}{error && coins.length > 0 ? ' · No se pudo actualizar; se muestran datos anteriores.' : ''} · Fuente: CoinGecko. Cotizaciones de referencia en USD, sujetas a demora; no constituyen recomendación ni oferta de inversión.</p>
  </section>;
}
