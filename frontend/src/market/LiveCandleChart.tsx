import { useEffect, useRef, useState } from 'react';
import { CandlestickSeries, ColorType, createChart, HistogramSeries, LineSeries, type UTCTimestamp } from 'lightweight-charts';
import './live-candle-chart.css';

type Kline = { time: UTCTimestamp; open: number; high: number; low: number; close: number; volume: number };
const INTERVALS = ['1m', '5m', '15m', '1h', '4h', '1d'] as const;
type Interval = typeof INTERVALS[number];

function averageLine(data: Kline[], period: number) {
  return data.flatMap((candle, index) => index < period - 1 ? [] : [{ time: candle.time, value: data.slice(index - period + 1, index + 1).reduce((sum, item) => sum + item.close, 0) / period }]);
}

const PAIR_OVERRIDES: Record<string, string> = { XLM: 'XLMUSDT', BTC: 'BTCUSDT', ETH: 'ETHUSDT', BNB: 'BNBUSDT', SOL: 'SOLUSDT', XRP: 'XRPUSDT', ADA: 'ADAUSDT', DOGE: 'DOGEUSDT', TRX: 'TRXUSDT', TON: 'TONUSDT', LINK: 'LINKUSDT', AVAX: 'AVAXUSDT', SHIB: 'SHIBUSDT', DOT: 'DOTUSDT', LTC: 'LTCUSDT', BCH: 'BCHUSDT', UNI: 'UNIUSDT', ATOM: 'ATOMUSDT', NEAR: 'NEARUSDT', XMR: 'XMRUSDT', ETC: 'ETCUSDT', APT: 'APTUSDT', ICP: 'ICPUSDT', FIL: 'FILUSDT', ARB: 'ARBUSDT', OP: 'OPUSDT', HBAR: 'HBARUSDT', VET: 'VETUSDT', MATIC: 'POLUSDT' };

export function LiveCandleChart({ symbol = 'XLM', theme }: { symbol?: string; theme?: 'light' | 'dark' }) {
  const normalizedSymbol = symbol.toUpperCase();
  const pair = ['USDT', 'USDC', 'DAI', 'FDUSD', 'TUSD'].includes(normalizedSymbol) ? undefined : PAIR_OVERRIDES[normalizedSymbol] ?? (/^[A-Z0-9]{2,10}$/.test(normalizedSymbol) ? `${normalizedSymbol}USDT` : undefined);
  const darkMode = theme ?? (typeof document !== 'undefined' && document.documentElement.dataset.theme === 'dark');
  const host = useRef<HTMLDivElement>(null);
  const setVolumeVisibility = useRef<((visible: boolean) => void) | null>(null);
  const setEmaVisibility = useRef<((visible: boolean) => void) | null>(null);
  const [interval, setInterval] = useState<Interval>('5m');
  const [showVolume, setShowVolume] = useState(true);
  const [showEma, setShowEma] = useState(true);
  const [status, setStatus] = useState('Conectando al mercado spot de Binance…');
  const [lastClose, setLastClose] = useState<number | null>(null);

  useEffect(() => {
    if (!pair) { setStatus(['USDT', 'USDC', 'DAI', 'FDUSD'].includes(symbol.toUpperCase()) ? 'Stablecoin: no hay gráfico XLM/USDT equivalente; precio de referencia cercano a $1.' : 'No hay un par spot USDT habilitado en el gráfico para este activo.'); return; }
    if (!host.current) return;
    let live = true;
    let socket: WebSocket | undefined;
    const element = host.current;
    const chart = createChart(element, {
      autoSize: true,
      layout: { background: { type: ColorType.Solid, color: darkMode ? '#0b0e11' : 'transparent' }, textColor: darkMode ? '#d3ddd7' : '#607268', fontSize: 12, attributionLogo: false },
      grid: { vertLines: { color: darkMode ? '#ffffff0d' : '#dfe9e244' }, horzLines: { color: darkMode ? '#ffffff0d' : '#dfe9e244' } },
      rightPriceScale: { borderColor: darkMode ? '#ffffff20' : '#dfe9e2' }, timeScale: { borderColor: darkMode ? '#ffffff20' : '#dfe9e2', timeVisible: true, secondsVisible: false },
      crosshair: { vertLine: { labelBackgroundColor: darkMode ? '#008f77' : '#36734b' }, horzLine: { labelBackgroundColor: darkMode ? '#008f77' : '#36734b' } },
    });
    const candles = chart.addSeries(CandlestickSeries, { upColor: '#00b897', downColor: '#f6465d', borderUpColor: '#00b897', borderDownColor: '#f6465d', wickUpColor: '#00b897', wickDownColor: '#f6465d' });
    const volumes = chart.addSeries(HistogramSeries, { priceFormat: { type: 'volume' }, priceScaleId: '', visible: showVolume });
    volumes.priceScale().applyOptions({ scaleMargins: { top: 0.82, bottom: 0 } });
    const ema = chart.addSeries(LineSeries, { color: '#e6a43b', lineWidth: 2, crosshairMarkerVisible: false, priceLineVisible: false, lastValueVisible: false, visible: showEma });
    setVolumeVisibility.current = visible => volumes.applyOptions({ visible });
    setEmaVisibility.current = visible => ema.applyOptions({ visible });

    const connect = async () => {
      setStatus(`Cargando velas ${pair}…`);
      try {
        const response = await fetch(`https://api.binance.com/api/v3/klines?symbol=${pair}&interval=${interval}&limit=500`);
        if (!response.ok) throw new Error('No se pudieron consultar las velas');
        const rows = await response.json() as (string | number)[][];
        if (!live) return;
        if (!Array.isArray(rows)) throw new Error('Respuesta de velas inválida');
        const data: Kline[] = rows.flatMap(row => {
          if (!Array.isArray(row) || row.length < 6) return [];
          const [timestamp, open, high, low, close, volume] = row.slice(0, 6).map(Number);
          if (![timestamp, open, high, low, close, volume].every(Number.isFinite) || timestamp <= 0 || open <= 0 || high <= 0 || low <= 0 || close <= 0 || volume < 0 || high < Math.max(open, close, low) || low > Math.min(open, close, high)) return [];
          return [{ time: Math.floor(timestamp / 1000) as UTCTimestamp, open, high, low, close, volume }];
        });
        if (data.length < 2) throw new Error('No hay suficientes velas válidas');
        candles.setData(data);
        volumes.setData(data.map(item => ({ time: item.time, value: item.volume, color: item.close >= item.open ? '#00b897aa' : '#f6465daa' })));
        ema.setData(averageLine(data, 20));
        setLastClose(data.at(-1)?.close ?? null);
        chart.timeScale().fitContent();
        setStatus(`En vivo · ${pair} · Binance spot`);
        socket = new WebSocket(`wss://stream.binance.com:9443/ws/${pair.toLowerCase()}@kline_${interval}`);
        socket.onmessage = event => {
          if (!live) return;
          try {
            const payload = JSON.parse(event.data) as { k: { t: number; o: string; h: string; l: string; c: string; v: string; x: boolean } };
            const k = payload.k;
            const item: Kline = { time: Math.floor(k.t / 1000) as UTCTimestamp, open: Number(k.o), high: Number(k.h), low: Number(k.l), close: Number(k.c), volume: Number(k.v) };
            if (!Number.isFinite(k.t) || k.t <= 0 || ![item.open, item.high, item.low, item.close, item.volume].every(Number.isFinite) || item.open <= 0 || item.high < Math.max(item.open, item.close, item.low) || item.low > Math.min(item.open, item.close, item.high) || item.volume < 0) return;
            candles.update(item);
            volumes.update({ time: item.time, value: item.volume, color: item.close >= item.open ? '#00b897aa' : '#f6465daa' });
            setLastClose(item.close);
          } catch { /* Ignore malformed stream frames. */ }
        };
        socket.onerror = () => setStatus('Conexión en tiempo real interrumpida; reintentá cambiando el intervalo.');
        socket.onclose = () => { if (live) setStatus('Conexión cerrada · los datos históricos siguen visibles'); };
      } catch {
        if (live) setStatus('No se pudo conectar con Binance. Revisá la conexión o probá otro intervalo.');
      }
    };
    void connect();
    return () => { live = false; socket?.close(); setVolumeVisibility.current = null; setEmaVisibility.current = null; chart.remove(); };
  }, [darkMode, interval, pair, symbol]);

  useEffect(() => { setVolumeVisibility.current?.(showVolume); }, [showVolume]);
  useEffect(() => { setEmaVisibility.current?.(showEma); }, [showEma]);

  return <section className="live-candle-card" aria-label={`Gráfico profesional de ${pair ?? symbol}`}>
    <header><div><span className="live-chart-eyebrow">ANÁLISIS TÉCNICO · BINANCE SPOT</span><h3>Velas {pair ?? symbol} {lastClose != null && <strong>{lastClose.toFixed(5)}</strong>}</h3></div><div className="live-intervals" role="group" aria-label="Intervalo de velas">{INTERVALS.map(value => <button key={value} type="button" aria-pressed={interval === value} className={interval === value ? 'selected' : ''} onClick={() => setInterval(value)}>{value}</button>)}</div></header>
    <div className="live-chart-tools"><button type="button" aria-pressed={showEma} className={showEma ? 'active' : ''} onClick={() => setShowEma(value => !value)}>EMA 20</button><button type="button" aria-pressed={showVolume} className={showVolume ? 'active' : ''} onClick={() => setShowVolume(value => !value)}>Volumen</button><span>{status}</span></div>
    {pair ? <div className="live-chart-host" ref={host} /> : <div className="live-chart-unavailable" role="status">{status}</div>}
    <p className="live-chart-disclaimer">Velas y volumen de {pair ?? symbol} · fuente independiente Binance. Datos en vivo sujetos a disponibilidad; no son una cotización ejecutable de Stellar/USD.</p>
  </section>;
}
