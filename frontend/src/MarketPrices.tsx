import { useCallback, useEffect, useState } from 'react';
import { ArrowDownRight, ArrowUpRight, RefreshCw, Star } from 'lucide-react';
import './market-prices.css';

type Quote = { current_price: number; price_change_percentage_24h: number | null; sparkline_in_7d?: { price?: number[] } };
type Quotes = Record<string, Quote>;
const ASSETS = [
  { id: 'stellar', symbol: 'XLM', name: 'Stellar', featured: true },
  { id: 'bitcoin', symbol: 'BTC', name: 'Bitcoin' },
  { id: 'ethereum', symbol: 'ETH', name: 'Ethereum' },
  { id: 'solana', symbol: 'SOL', name: 'Solana' },
  { id: 'ripple', symbol: 'XRP', name: 'XRP' },
  { id: 'binancecoin', symbol: 'BNB', name: 'BNB' },
  { id: 'dogecoin', symbol: 'DOGE', name: 'Dogecoin' },
  { id: 'cardano', symbol: 'ADA', name: 'Cardano' },
  { id: 'avalanche-2', symbol: 'AVAX', name: 'Avalanche' },
  { id: 'polkadot', symbol: 'DOT', name: 'Polkadot' },
  { id: 'chainlink', symbol: 'LINK', name: 'Chainlink' },
  { id: 'usd-coin', symbol: 'USDC', name: 'USDC' },
  { id: 'tether', symbol: 'USDT', name: 'Tether' },
  { id: 'tron', symbol: 'TRX', name: 'TRON' },
  { id: 'the-open-network', symbol: 'TON', name: 'Toncoin' },
  { id: 'litecoin', symbol: 'LTC', name: 'Litecoin' },
  { id: 'hedera-hashgraph', symbol: 'HBAR', name: 'Hedera' },
] as const;
const ASSET_IDS = ASSETS.map(asset => asset.id).join(',');
const PRICE_URL = `https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&ids=${ASSET_IDS}&price_change_percentage=24h&sparkline=true`;

function money(value: number) {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: value < 1 ? 5 : 2 }).format(value);
}

export function MarketPrices({ language = 'es' }: { language?: 'es' | 'en' }) {
  const [quotes, setQuotes] = useState<Quotes>({});
  const [updatedAt, setUpdatedAt] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch(PRICE_URL, { headers: { accept: 'application/json' }, signal: AbortSignal.timeout(10000) });
      if (!response.ok) throw new Error('Market data unavailable');
      const rows = await response.json() as Array<{ id: string; current_price: number; price_change_percentage_24h: number | null; sparkline_in_7d?: { price?: number[] } }>;
      if (!Array.isArray(rows)) throw new Error('Malformed market data');
      const allowed = new Set<string>(ASSETS.map(asset => asset.id));
      const data = Object.fromEntries(rows.filter(row => allowed.has(row.id) && Number.isFinite(row.current_price) && row.current_price > 0).map(row => [row.id, { current_price: row.current_price, price_change_percentage_24h: Number.isFinite(row.price_change_percentage_24h) ? row.price_change_percentage_24h : null, sparkline_in_7d: row.sparkline_in_7d }])) as Quotes;
      if (Object.keys(data).length === 0) throw new Error('No market quotes returned');
      setQuotes(data);
      setUpdatedAt(Date.now());
      setError(ASSETS.some(({ id }) => !data[id]));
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

  const copy = language === 'en' ? { eyebrow: 'CRYPTO MARKET', title: <>Prices at a glance.<br/><em>Stellar in focus.</em></>, currency: 'LIVE USD PRICES', refresh: 'Refresh', updated: 'Updated', unavailable: 'Unavailable', loading: 'Loading…', change: '24 h change', source: 'CoinGecko data · Informational USD reference; prices may be delayed and are not an offer to buy or sell.', unavailableMessage: 'Could not load prices. Try refreshing.', partial: 'Some asset quotes are currently unavailable.', checking: 'Checking market…' } : { eyebrow: 'MERCADO CRIPTO', title: <>Precios de un vistazo.<br/><em>Stellar al frente.</em></>, currency: 'COTIZACIÓN EN USD', refresh: 'Actualizar', updated: 'Actualizado', unavailable: 'No disponible', loading: 'Cargando…', change: 'Variación 24 h', source: 'Datos de CoinGecko · Referencia informativa en USD; pueden tener demora y no son una oferta de compra o venta.', unavailableMessage: 'No se pudo cargar la cotización. Probá actualizar.', partial: 'Algunas cotizaciones no están disponibles ahora.', checking: 'Consultando mercado…' };

  return <section className="cp-market cp-wrap" id="precios" aria-labelledby="cp-market-title">
    <div className="cp-market-heading"><div><div className="cp-eyebrow"><span/> {copy.eyebrow}</div><h2 id="cp-market-title">{copy.title}</h2></div><div className="cp-market-meta"><span className="cp-market-live"><i/> {copy.currency}</span><button type="button" className="cp-market-refresh" onClick={() => void refresh()} disabled={loading} aria-label={copy.refresh}><RefreshCw size={15} className={loading ? 'is-spinning' : ''}/><span>{copy.refresh}</span></button></div></div>
    <div className="cp-market-grid" aria-live="polite">{ASSETS.map(asset => {
      const quote = quotes[asset.id];
      const change = quote?.price_change_percentage_24h;
      const points = (quote?.sparkline_in_7d?.price ?? []).filter(Number.isFinite);
      const min = Math.min(...points);
      const max = Math.max(...points);
      const line = points.length > 1 ? points.map((value, index) => `${(index / (points.length - 1)) * 100},${26 - ((value - min) / (max - min || 1)) * 22}`).join(' ') : '';
      const isFeatured = asset.id === 'stellar';
      return <article key={asset.id} className={`cp-market-card${isFeatured ? ' is-featured' : ''}`}>
        <div className="cp-market-asset"><span className={`cp-market-coin coin-${asset.symbol.toLowerCase()}`}>{isFeatured ? <Star size={17} fill="currentColor"/> : asset.symbol.slice(0, 1)}</span><div><b>{asset.name}</b><small>{asset.symbol}</small></div>{isFeatured && <span className="cp-market-featured">STELLAR</span>}</div>
        <strong className="cp-market-price">{quote ? money(quote.current_price) : error ? copy.unavailable : copy.loading}</strong>
        {line && <svg className={`cp-market-sparkline ${change != null && change < 0 ? 'negative' : 'positive'}`} viewBox="0 0 100 28" preserveAspectRatio="none" role="img" aria-label={`${asset.name} price trend over seven days`}><polyline points={line}/></svg>}
        <span className={`cp-market-change ${change == null ? '' : change >= 0 ? 'positive' : 'negative'}`}>{change == null ? `${copy.change} —` : <>{change >= 0 ? <ArrowUpRight size={14}/> : <ArrowDownRight size={14}/>} {change > 0 ? '+' : ''}{change.toFixed(2)}% <small>24 h</small></>}</span>
      </article>;
    })}</div>
    <p className="cp-market-foot">{updatedAt ? `${copy.updated} ${new Intl.DateTimeFormat(language === 'en' ? 'en-US' : 'es-AR', { hour: '2-digit', minute: '2-digit', second: '2-digit' }).format(updatedAt)}${error ? ` · ${copy.partial}` : ''}` : error ? copy.unavailableMessage : copy.checking} · {copy.source}</p>
  </section>;
}
