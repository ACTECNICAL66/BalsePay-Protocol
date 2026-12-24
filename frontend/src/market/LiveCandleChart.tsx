import { useEffect, useRef, useState } from 'react';
import { CandlestickSeries, ColorType, createChart, HistogramSeries, LineSeries, type UTCTimestamp } from 'lightweight-charts';
import { marketPairForSymbol, parseHistoricalKlines, parseKlineFrame, type MarketCandle } from './liveMarketData';
import './live-candle-chart.css';

const INTERVALS = ['1m', '5m', '15m', '1h', '4h', '1d'] as const;
type Interval = typeof INTERVALS[number];

function averageLine(data: MarketCandle[], period: number) {
  return data.flatMap((candle, index) => index < period - 1 ? [] : [{ time: candle.time as UTCTimestamp, value: data.slice(index - period + 1, index + 1).reduce((sum, item) => sum + item.close, 0) / period }]);
}

export function LiveCandleChart({ symbol = 'XLM', theme }: { symbol?: string; theme?: 'light' | 'dark' }) {
  const normalizedSymbol = symbol.toUpperCase();
  const pair = marketPairForSymbol(normalizedSymbol);
  const darkMode = theme ?? (typeof document !== 'undefined' && document.documentElement.dataset.theme === 'dark');
  const host = useRef<HTMLDivElement>(null);
  const setVolumeVisibility = useRef<((visible: boolean) => void) | null>(null);
  const setEmaVisibility = useRef<((visible: boolean) => void) | null>(null);
  const [interval, setInterval] = useState<Interval>('5m');
  const [showVolume, setShowVolume] = useState(true);
  const [showEma, setShowEma] = useState(true);
  const [status, setStatus] = useState('Conectando al mercado spot…');
  const [lastClose, setLastClose] = useState<number | null>(null);
  const [lastUpdated, setLastUpdated] = useState<number | null>(null);

  useEffect(() => {
    if (!pair) {
      setStatus(normalizedSymbol === 'USDT' ? 'USDT es la moneda de cotización; elegí otro activo para ver su par de mercado.' : 'No hay un par spot USDT disponible para este símbolo.');
      setLastClose(null);
      setLastUpdated(null);
      return;
    }
    if (!host.current) return;
    const activePair = pair;

    let live = true;
    let socket: WebSocket | undefined;
    let reconnectTimer: number | undefined;
    let history: MarketCandle[] = [];
    let reconnectAttempt = 0;
    let fallbackInFlight = false;
    let lastFrameAt = 0;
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

    const applyCandle = (item: MarketCandle) => {
      if (!live) return;
      const last = history.at(-1);
      if (last?.time === item.time) history[history.length - 1] = item;
      else if (!last || item.time > last.time) history.push(item);
      else return;
      if (history.length > 500) history = history.slice(-500);
      candles.update({ ...item, time: item.time as UTCTimestamp });
      volumes.update({ time: item.time as UTCTimestamp, value: item.volume, color: item.close >= item.open ? '#00b897aa' : '#f6465daa' });
      ema.setData(averageLine(history, 20));
      setLastClose(item.close);
      setLastUpdated(Date.now());
    };

    const reconnect = () => {
      if (!live) return;
      setStatus(`Reconectando al flujo de ${activePair}…`);
      const delay = Math.min(30_000, 1_000 * (2 ** Math.min(reconnectAttempt, 5)));
      reconnectAttempt++;
      reconnectTimer = window.setTimeout(connectSocket, delay);
    };

    function connectSocket() {
      if (!live) return;
      try {
        setStatus(`Conectando flujo en tiempo real ${activePair}…`);
        socket = new WebSocket(`wss://stream.binance.com:9443/ws/${activePair.toLowerCase()}@kline_${interval}`);
        socket.onopen = () => { if (!live) return; reconnectAttempt = 0; setStatus(`WebSocket conectado · esperando datos de ${activePair}…`); };
        socket.onmessage = event => {
          const item = parseKlineFrame(event.data);
          if (item) { lastFrameAt = Date.now(); setStatus(`En vivo · Binance Spot · ${activePair}`); applyCandle(item); }
        };
        socket.onerror = () => { if (live) setStatus(`Conexión en vivo interrumpida · intentando recuperar ${activePair}…`); socket?.close(); };
        socket.onclose = () => { if (live) reconnect(); };
      } catch { reconnect(); }
    }

    const loadHistoryAndConnect = async () => {
      setStatus(`Cargando historial ${activePair}…`);
      try {
        const response = await fetch(`https://api.binance.com/api/v3/klines?symbol=${activePair}&interval=${interval}&limit=500`, { headers: { accept: 'application/json' }, signal: AbortSignal.timeout(12_000), cache: 'no-store' });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const parsed = parseHistoricalKlines(await response.json());
        if (!live) return;
        if (parsed.length < 2) throw new Error('No hay suficientes velas');
        history = parsed.slice(-500);
        candles.setData(history.map(item => ({ ...item, time: item.time as UTCTimestamp })));
        volumes.setData(history.map(item => ({ time: item.time as UTCTimestamp, value: item.volume, color: item.close >= item.open ? '#00b897aa' : '#f6465daa' })));
        ema.setData(averageLine(history, 20));
        setLastClose(history.at(-1)?.close ?? null);
        setLastUpdated(Date.now());
        chart.timeScale().fitContent();
      } catch {
        if (live) setStatus(`Historial no disponible · intentando conexión en vivo para ${activePair}…`);
      }
      connectSocket();
    };

    // REST fallback keeps the latest candle moving if a browser/network blocks WebSockets.
    const fallbackTimer = window.setInterval(async () => {
      if (!live || fallbackInFlight) return;
      if (socket?.readyState === WebSocket.OPEN && Date.now() - lastFrameAt < 5_000) return;
      if (socket?.readyState === WebSocket.OPEN) { setStatus(`Flujo sin actualizaciones · reconectando ${activePair}…`); socket.close(); }
      fallbackInFlight = true;
      try {
        const response = await fetch(`https://api.binance.com/api/v3/klines?symbol=${activePair}&interval=${interval}&limit=2`, { headers: { accept: 'application/json' }, signal: AbortSignal.timeout(8_000), cache: 'no-store' });
        if (!response.ok) throw new Error('REST fallback unavailable');
        const rows = parseHistoricalKlines(await response.json());
        if (rows.length) { rows.forEach(applyCandle); setStatus(`Actualización REST · Binance Spot · ${activePair} · WebSocket reconectando`); }
      } catch {
        if (live) setStatus(`Sin actualización de ${activePair} · proveedor inaccesible; último dato conservado`);
      }
      finally { fallbackInFlight = false; }
    }, 3_000);

    void loadHistoryAndConnect();
    return () => {
      live = false;
      window.clearInterval(fallbackTimer);
      if (reconnectTimer !== undefined) window.clearTimeout(reconnectTimer);
      socket?.close();
      setVolumeVisibility.current = null;
      setEmaVisibility.current = null;
      chart.remove();
    };
  }, [darkMode, interval, pair, normalizedSymbol]);

  useEffect(() => { setVolumeVisibility.current?.(showVolume); }, [showVolume]);
  useEffect(() => { setEmaVisibility.current?.(showEma); }, [showEma]);

  return <section className="live-candle-card" aria-label={`Gráfico de mercado ${pair ?? normalizedSymbol}`}>
    <header><div><span className="live-chart-eyebrow">MERCADO SPOT · BINANCE</span><h3>{pair ?? normalizedSymbol} {lastClose != null && <strong>{lastClose.toPrecision(lastClose >= 1 ? 7 : 5)}</strong>}</h3></div><div className="live-intervals" role="group" aria-label="Intervalo de velas">{INTERVALS.map(value => <button key={value} type="button" aria-pressed={interval === value} className={interval === value ? 'selected' : ''} onClick={() => setInterval(value)}>{value}</button>)}</div></header>
    <div className="live-chart-tools"><button type="button" aria-pressed={showEma} className={showEma ? 'active' : ''} onClick={() => setShowEma(value => !value)}>EMA 20</button><button type="button" aria-pressed={showVolume} className={showVolume ? 'active' : ''} onClick={() => setShowVolume(value => !value)}>Volumen</button><span role="status">{status}{lastUpdated ? ` · actualizado ${new Intl.DateTimeFormat('es-AR', { hour: '2-digit', minute: '2-digit', second: '2-digit' }).format(lastUpdated)}` : ''}</span></div>
    {pair ? <div className="live-chart-host" ref={host} /> : <div className="live-chart-unavailable" role="status">{status}</div>}
    <p className="live-chart-disclaimer">Velas y volumen del par {pair ?? normalizedSymbol} · fuente Binance Spot. El gráfico recibe velas por WebSocket; si el flujo falla o queda sin datos, consulta REST cada 3 segundos mientras reconecta. El precio es una referencia de mercado, no una cotización ejecutable ni el libro SDEX de Stellar.</p>
  </section>;
}
