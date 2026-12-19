import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowDownRight, ArrowUpRight, ArrowUpRight as OpenArrow, RefreshCw, Search, Star } from 'lucide-react';
import { normalizeMarketPriceCoins, type MarketPriceCoin } from './marketPricesData';
import './market-prices.css';

type FallbackAsset = Pick<MarketPriceCoin, 'id' | 'symbol' | 'name'>;
const FALLBACK_ASSETS: FallbackAsset[] = [
  { id: 'stellar', symbol: 'XLM', name: 'Stellar' }, { id: 'bitcoin', symbol: 'BTC', name: 'Bitcoin' }, { id: 'ethereum', symbol: 'ETH', name: 'Ethereum' },
  { id: 'solana', symbol: 'SOL', name: 'Solana' }, { id: 'ripple', symbol: 'XRP', name: 'XRP' }, { id: 'binancecoin', symbol: 'BNB', name: 'BNB' },
  { id: 'dogecoin', symbol: 'DOGE', name: 'Dogecoin' }, { id: 'cardano', symbol: 'ADA', name: 'Cardano' }, { id: 'avalanche-2', symbol: 'AVAX', name: 'Avalanche' },
  { id: 'polkadot', symbol: 'DOT', name: 'Polkadot' }, { id: 'chainlink', symbol: 'LINK', name: 'Chainlink' }, { id: 'usd-coin', symbol: 'USDC', name: 'USDC' },
  { id: 'tether', symbol: 'USDT', name: 'Tether' }, { id: 'tron', symbol: 'TRX', name: 'TRON' }, { id: 'the-open-network', symbol: 'TON', name: 'Toncoin' },
  { id: 'litecoin', symbol: 'LTC', name: 'Litecoin' }, { id: 'hedera-hashgraph', symbol: 'HBAR', name: 'Hedera' },
];
const MARKET_URL = 'https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&order=market_cap_desc&per_page=100&page=1&price_change_percentage=24h&sparkline=true';
const FALLBACK_MARKET_URL = 'https://api.coincap.io/v2/assets?limit=100';
const logoFor = (symbol: string) => `https://assets.coincap.io/assets/icons/${symbol.toLowerCase()}@2x.png`;
async function loadMarketCoins(): Promise<MarketPriceCoin[]> {
  try {
    const response = await fetch(MARKET_URL, { headers: { accept: 'application/json' }, signal: AbortSignal.timeout(9000) });
    if (!response.ok) throw new Error('CoinGecko unavailable');
    return normalizeMarketPriceCoins(await response.json());
  } catch {
    const response = await fetch(FALLBACK_MARKET_URL, { headers: { accept: 'application/json' }, signal: AbortSignal.timeout(9000) });
    if (!response.ok) throw new Error('Market data unavailable');
    const payload: unknown = await response.json();
    if (!payload || typeof payload !== 'object' || !('data' in payload) || !Array.isArray(payload.data)) throw new Error('Invalid market data');
    const fallbackRows = payload.data.map((row: unknown) => {
      if (!row || typeof row !== 'object') return null;
      const asset = row as Record<string, unknown>;
      const rank = Number(asset.rank);
      const price = Number(asset.priceUsd);
      const change = Number(asset.changePercent24Hr);
      return { id: String(asset.id ?? ''), symbol: asset.symbol, name: asset.name, image: typeof asset.symbol === 'string' ? logoFor(asset.symbol) : '', current_price: price, price_change_percentage_24h: Number.isFinite(change) ? change : null, market_cap_rank: Number.isSafeInteger(rank) && rank > 0 ? rank : null, sparkline_in_7d: { price: [] } };
    });
    return normalizeMarketPriceCoins(fallbackRows);
  }
}
const money = (value: number) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: value < 1 ? 5 : 2 }).format(value);
const copy = {
  en: { eyebrow: 'CRYPTO MARKET', title: <>Prices at a glance.<br/><em>Stellar in focus.</em></>, currency: 'LIVE USD PRICES', refresh: 'Refresh', updated: 'Updated', unavailable: 'Unavailable', loading: 'Loading…', change: '24 h change', source: 'CoinGecko market data · Informational USD reference; prices may be delayed and are not an offer to buy or sell.', unavailableMessage: 'Could not load prices. Try refreshing.', partial: 'Some asset quotes are currently unavailable.', checking: 'Checking market…', search: 'Search coins by name or ticker', more: 'Show all available coins', less: 'Show fewer coins', open: 'Open full market terminal', count: 'coins loaded' },
  es: { eyebrow: 'MERCADO CRIPTO', title: <>Precios de un vistazo.<br/><em>Stellar al frente.</em></>, currency: 'COTIZACIÓN EN USD', refresh: 'Actualizar', updated: 'Actualizado', unavailable: 'No disponible', loading: 'Cargando…', change: 'Variación 24 h', source: 'Datos de mercado de CoinGecko · Referencia informativa en USD; pueden tener demora y no son una oferta de compra o venta.', unavailableMessage: 'No se pudo cargar la cotización. Probá actualizar.', partial: 'Algunas cotizaciones no están disponibles ahora.', checking: 'Consultando mercado…', search: 'Buscar monedas por nombre o ticker', more: 'Ver todas las monedas disponibles', less: 'Mostrar menos monedas', open: 'Abrir terminal de mercado', count: 'monedas cargadas' },
} as const;

export function MarketPrices({ language = 'es', onOpenMarket }: { language?: 'es' | 'en'; onOpenMarket?: () => void }) {
  const [coins, setCoins] = useState<MarketPriceCoin[]>([]);
  const [updatedAt, setUpdatedAt] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [query, setQuery] = useState('');
  const text = copy[language];

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const parsed = await loadMarketCoins();
      setCoins(parsed);
      setUpdatedAt(Date.now());
      setError(parsed.length < 100);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
    const timer = window.setInterval(() => void refresh(), 60_000);
    return () => window.clearInterval(timer);
  }, [refresh]);

  const assets = useMemo(() => {
    const source = coins.length ? coins : FALLBACK_ASSETS.map((asset, index) => ({ ...asset, image: logoFor(asset.symbol), current_price: 0, price_change_percentage_24h: null, market_cap_rank: index + 1, sparkline_in_7d: { price: [] } }));
    const normalized = query.trim().toLocaleLowerCase(language === 'en' ? 'en-US' : 'es-AR');
    const filtered = source.filter(asset => !normalized || asset.name.toLocaleLowerCase(language === 'en' ? 'en-US' : 'es-AR').includes(normalized) || asset.symbol.toLowerCase().includes(normalized));
    const preview = coins.length && !expanded && !normalized ? filtered.slice(0, 12) : filtered;
    const ordered = [...preview];
    const stellarAt = ordered.findIndex(asset => asset.id === 'stellar');
    if (stellarAt > 0) ordered.unshift(ordered.splice(stellarAt, 1)[0]!);
    return ordered;
  }, [coins, expanded, language, query]);

  const visibleCount = coins.length || FALLBACK_ASSETS.length;
  const canShowMore = coins.length > 12 && (!expanded && !query);
  const canShowLess = expanded && !query && coins.length > 12;

  return <section className="cp-market cp-wrap" id="precios" aria-labelledby="cp-market-title">
    <div className="cp-market-heading"><div><div className="cp-eyebrow"><span/> {text.eyebrow}</div><h2 id="cp-market-title">{text.title}</h2><p className="cp-market-description">{language === 'en' ? 'Compare the top 100 market-listed assets; Stellar stays highlighted.' : 'Explorá hasta 100 activos por capitalización, con Stellar siempre destacado.'}</p></div><div className="cp-market-meta"><span className="cp-market-live"><i/> {text.currency}</span><button type="button" className="cp-market-refresh" onClick={() => void refresh()} disabled={loading} aria-label={text.refresh}><RefreshCw size={15} className={loading ? 'is-spinning' : ''}/><span>{text.refresh}</span></button></div></div>
    <div className="cp-market-toolbar"><label className="cp-market-search"><Search size={16}/><input type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder={text.search} aria-label={text.search}/></label><span>{visibleCount} {text.count}</span></div>
    <div className="cp-market-grid" aria-live="polite">{assets.map(asset => {
      const quote = asset.current_price > 0 ? asset.current_price : undefined;
      const change = asset.price_change_percentage_24h;
      const points = asset.sparkline_in_7d.price.filter(Number.isFinite);
      const min = points.length ? Math.min(...points) : 0;
      const max = points.length ? Math.max(...points) : 0;
      const line = points.length > 1 ? points.map((value, index) => `${(index / (points.length - 1)) * 100},${26 - ((value - min) / (max - min || 1)) * 22}`).join(' ') : '';
      const isFeatured = asset.id === 'stellar';
      return <article key={asset.id} className={`cp-market-card${isFeatured ? ' is-featured' : ''}`}>
        <div className="cp-market-asset"><span className={`cp-market-coin coin-${asset.symbol.toLowerCase()}`}><span aria-hidden="true">{asset.symbol.slice(0, 1)}</span>{asset.image && <img src={asset.image} alt="" loading="lazy" onError={event => { event.currentTarget.style.display = 'none'; }}/>}</span><div><b>{asset.name}</b><small>{asset.symbol}</small></div>{isFeatured && <span className="cp-market-featured">STELLAR</span>}</div>
        <strong className="cp-market-price">{quote ? money(quote) : error ? text.unavailable : text.loading}</strong>
        {line && <svg className={`cp-market-sparkline ${change != null && change < 0 ? 'negative' : 'positive'}`} viewBox="0 0 100 28" preserveAspectRatio="none" role="img" aria-label={`${asset.name} price trend over seven days`}><polyline points={line}/></svg>}
        <span className={`cp-market-change ${change == null ? '' : change >= 0 ? 'positive' : 'negative'}`}>{change == null ? `${text.change} —` : <>{change >= 0 ? <ArrowUpRight size={14}/> : <ArrowDownRight size={14}/>} {change > 0 ? '+' : ''}{change.toFixed(2)}% <small>24 h</small></>}</span>
      </article>;
    })}{assets.length === 0 && <p className="cp-market-empty" role="status">{language === 'en' ? `No coins match “${query}”.` : `No encontramos monedas para “${query}”.`}</p>}</div>
    <div className="cp-market-actions">{canShowMore && <button type="button" className="cp-market-more" onClick={() => setExpanded(true)}>{text.more} <span>+{Math.max(0, coins.length - assets.length)}</span><OpenArrow size={15}/></button>}{canShowLess && <button type="button" className="cp-market-more" onClick={() => setExpanded(false)}>{text.less}</button>}{onOpenMarket && <button type="button" className="cp-market-full" onClick={onOpenMarket}>{text.open} <OpenArrow size={15}/></button>}</div>
    <p className="cp-market-foot">{updatedAt ? `${text.updated} ${new Intl.DateTimeFormat(language === 'en' ? 'en-US' : 'es-AR', { hour: '2-digit', minute: '2-digit', second: '2-digit' }).format(updatedAt)}${error ? ` · ${text.partial}` : ''}` : error ? text.unavailableMessage : text.checking} · {text.source}</p>
  </section>;
}
