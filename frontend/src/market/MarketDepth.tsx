import { useEffect, useMemo, useState } from 'react';
import './market-depth.css';

type Level = [string, string];
type Book = { bids: Level[]; asks: Level[]; updated: number };
const PAIRS: Record<string, string> = { XLM: 'XLMUSDT', BTC: 'BTCUSDT', ETH: 'ETHUSDT', BNB: 'BNBUSDT', SOL: 'SOLUSDT', XRP: 'XRPUSDT', ADA: 'ADAUSDT', DOGE: 'DOGEUSDT', TRX: 'TRXUSDT', TON: 'TONUSDT', LINK: 'LINKUSDT', AVAX: 'AVAXUSDT', DOT: 'DOTUSDT', LTC: 'LTCUSDT', HBAR: 'HBARUSDT' };
const price = (value: string) => Number(value) < 1 ? Number(value).toFixed(5) : Number(value).toLocaleString('en-US', { maximumFractionDigits: 2 });
const size = (value: string) => Number(value).toLocaleString('en-US', { maximumFractionDigits: 2 });

export function MarketDepth({ symbol }: { symbol: string }) {
  const pair = PAIRS[symbol.toUpperCase()];
  const [book, setBook] = useState<Book | null>(null);
  const [error, setError] = useState(false);
  useEffect(() => {
    setBook(null); setError(false);
    if (!pair) return;
    let live = true;
    const load = async () => {
      try {
        const response = await fetch(`https://api.binance.com/api/v3/depth?symbol=${pair}&limit=12`, { signal: AbortSignal.timeout(8000) });
        if (!response.ok) throw new Error('Order book unavailable');
        const data = await response.json() as { bids: Level[]; asks: Level[] };
        if (!Array.isArray(data.bids) || !Array.isArray(data.asks) || !live) return;
        setBook({ bids: data.bids.slice(0, 8), asks: data.asks.slice(0, 8).reverse(), updated: Date.now() }); setError(false);
      } catch { if (live) setError(true); }
    };
    void load(); const timer = window.setInterval(() => void load(), 5000);
    return () => { live = false; window.clearInterval(timer); };
  }, [pair]);
  const totals = useMemo(() => ({ bids: book?.bids.reduce((sum, row) => sum + Number(row[1]), 0) ?? 0, asks: book?.asks.reduce((sum, row) => sum + Number(row[1]), 0) ?? 0 }), [book]);
  const max = Math.max(totals.bids, totals.asks, 1);
  if (!pair) return <section className="md-card"><header><div><span className="md-eyebrow">PROFUNDIDAD</span><h3>{symbol}/USDT</h3></div></header><p className="md-empty">No hay un libro de órdenes disponible para este activo.</p></section>;
  return <section className="md-card" aria-label={`Libro público de órdenes ${pair}`}><header><div><span className="md-eyebrow">LIBRO DE ÓRDENES · SPOT</span><h3>{pair}</h3></div><span className="md-live"><i/>{book ? 'Snapshot público' : error ? 'Sin conexión' : 'Conectando'}</span></header><div className="md-columns"><span>Precio (USDT)</span><span>Cantidad</span></div>{book ? <><div className="md-levels md-asks">{book.asks.map(([p, q], i) => <div className="md-level" key={`${p}:${i}`}><i style={{ width: `${Math.max(2, Number(q) / max * 100)}%` }}/><b>{price(p)}</b><span>{size(q)}</span></div>)}</div><div className="md-spread"><strong>{price(book.bids.at(-1)?.[0] ?? '0')}</strong><small>Precio de compra visible · actualización {new Date(book.updated).toLocaleTimeString()}</small></div><div className="md-levels md-bids">{book.bids.map(([p, q], i) => <div className="md-level" key={`${p}:${i}`}><i style={{ width: `${Math.max(2, Number(q) / max * 100)}%` }}/><b>{price(p)}</b><span>{size(q)}</span></div>)}</div><div className="md-ratio"><span>Volumen mostrado</span><div><i style={{ width: `${totals.bids / (totals.bids + totals.asks || 1) * 100}%` }}/></div><b>{(totals.bids / (totals.bids + totals.asks || 1) * 100).toFixed(0)}% compra</b></div></> : <p className="md-empty">{error ? 'No se pudo consultar el libro ahora. Reintentando…' : 'Cargando niveles de compra y venta…'}</p>}<p className="md-disclaimer">Datos públicos indicativos de Binance; no son una orden ni una cotización ejecutable en BalsePay.</p></section>;
}
