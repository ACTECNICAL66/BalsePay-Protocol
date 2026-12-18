import { useCallback, useEffect, useState } from 'react';
import { ArrowDownRight, ArrowUpRight, RefreshCw, Star } from 'lucide-react';
import './market-prices.css';

type Quote = { usd: number; usd_24h_change: number };
type Quotes = Record<string, Quote>;
const ASSETS = [
  { id: 'stellar', symbol: 'XLM', name: 'Stellar', featured: true },
  { id: 'bitcoin', symbol: 'BTC', name: 'Bitcoin', featured: false },
  { id: 'ethereum', symbol: 'ETH', name: 'Ethereum', featured: false },
  { id: 'solana', symbol: 'SOL', name: 'Solana', featured: false },
] as const;
const PRICE_URL = 'https://api.coingecko.com/api/v3/simple/price?ids=stellar,bitcoin,ethereum,solana&vs_currencies=usd&include_24hr_change=true';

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
      const data = await response.json() as Quotes;
      if (!ASSETS.every(({ id }) => Number.isFinite(data[id]?.usd) && Number.isFinite(data[id]?.usd_24h_change))) throw new Error('Incomplete market data');
      setQuotes(data);
      setUpdatedAt(Date.now());
      setError(false);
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

  const copy = language === 'en' ? { eyebrow: 'CRYPTO MARKET', title: <>Prices at a glance.<br/><em>Stellar in focus.</em></>, currency: 'LIVE USD PRICES', refresh: 'Refresh', updated: 'Updated', unavailable: 'Unavailable', loading: 'Loading…', change: '24 h change', source: 'CoinGecko data · Informational USD reference; prices may be delayed and are not an offer to buy or sell.', unavailableMessage: 'Could not load prices. Try refreshing.', checking: 'Checking market…' } : { eyebrow: 'MERCADO CRIPTO', title: <>Precios de un vistazo.<br/><em>Stellar al frente.</em></>, currency: 'COTIZACIÓN EN USD', refresh: 'Actualizar', updated: 'Actualizado', unavailable: 'No disponible', loading: 'Cargando…', change: 'Variación 24 h', source: 'Datos de CoinGecko · Referencia informativa en USD; pueden tener demora y no son una oferta de compra o venta.', unavailableMessage: 'No se pudo cargar la cotización. Probá actualizar.', checking: 'Consultando mercado…' };

  return <section className="cp-market cp-wrap" id="precios" aria-labelledby="cp-market-title">
    <div className="cp-market-heading"><div><div className="cp-eyebrow"><span/> {copy.eyebrow}</div><h2 id="cp-market-title">{copy.title}</h2></div><div className="cp-market-meta"><span className="cp-market-live"><i/> {copy.currency}</span><button type="button" className="cp-market-refresh" onClick={() => void refresh()} disabled={loading} aria-label={copy.refresh}><RefreshCw size={15} className={loading ? 'is-spinning' : ''}/><span>{copy.refresh}</span></button></div></div>
    <div className="cp-market-grid" aria-live="polite">{ASSETS.map(asset => {
      const quote = quotes[asset.id];
      const change = quote?.usd_24h_change;
      return <article key={asset.id} className={`cp-market-card${asset.featured ? ' is-featured' : ''}`}>
        <div className="cp-market-asset"><span className={`cp-market-coin coin-${asset.symbol.toLowerCase()}`}>{asset.featured ? <Star size={17} fill="currentColor"/> : asset.symbol.slice(0, 1)}</span><div><b>{asset.name}</b><small>{asset.symbol}</small></div>{asset.featured && <span className="cp-market-featured">STELLAR</span>}</div>
        <strong className="cp-market-price">{quote ? money(quote.usd) : error ? copy.unavailable : copy.loading}</strong>
        <span className={`cp-market-change ${change == null ? '' : change >= 0 ? 'positive' : 'negative'}`}>{change == null ? `${copy.change} —` : <>{change >= 0 ? <ArrowUpRight size={14}/> : <ArrowDownRight size={14}/>} {change > 0 ? '+' : ''}{change.toFixed(2)}% <small>24 h</small></>}</span>
      </article>;
    })}</div>
    <p className="cp-market-foot">{updatedAt ? `${copy.updated} ${new Intl.DateTimeFormat(language === 'en' ? 'en-US' : 'es-AR', { hour: '2-digit', minute: '2-digit', second: '2-digit' }).format(updatedAt)}` : error ? copy.unavailableMessage : copy.checking} · {copy.source}</p>
  </section>;
}
