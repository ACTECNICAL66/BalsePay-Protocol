export type MarketCandle = { time: number; open: number; high: number; low: number; close: number; volume: number };

function validCandle(candle: MarketCandle): boolean {
  return Number.isFinite(candle.time) && candle.time > 0
    && [candle.open, candle.high, candle.low, candle.close, candle.volume].every(Number.isFinite)
    && candle.open > 0 && candle.close > 0 && candle.low > 0
    && candle.high >= Math.max(candle.open, candle.close, candle.low)
    && candle.low <= Math.min(candle.open, candle.close, candle.high)
    && candle.volume >= 0;
}

export function parseHistoricalKlines(value: unknown): MarketCandle[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((row): MarketCandle[] => {
    if (!Array.isArray(row) || row.length < 6) return [];
    const [timestamp, open, high, low, close, volume] = row.slice(0, 6).map(Number);
    const candle = { time: Math.floor(timestamp / 1000), open, high, low, close, volume };
    return validCandle(candle) ? [candle] : [];
  });
}

/** Parse a Binance spot kline websocket frame; malformed or incomplete frames are ignored. */
export function parseKlineFrame(raw: unknown): MarketCandle | null {
  try {
    const frame = typeof raw === 'string' ? JSON.parse(raw) as { k?: Record<string, unknown> } : raw as { k?: Record<string, unknown> };
    const k = frame?.k;
    if (!k) return null;
    const time = Number(k.t);
    const candle = { time: Math.floor(time / 1000), open: Number(k.o), high: Number(k.h), low: Number(k.l), close: Number(k.c), volume: Number(k.v) };
    return validCandle(candle) ? candle : null;
  } catch { return null; }
}

const STABLE_PAIRS: Record<string, string> = {
  USDC: 'USDCUSDT', DAI: 'DAIUSDT', FDUSD: 'FDUSDUSDT', TUSD: 'TUSDUSDT',
};

const PAIR_OVERRIDES: Record<string, string> = {
  XLM: 'XLMUSDT', BTC: 'BTCUSDT', ETH: 'ETHUSDT', BNB: 'BNBUSDT', SOL: 'SOLUSDT', XRP: 'XRPUSDT',
  ADA: 'ADAUSDT', DOGE: 'DOGEUSDT', TRX: 'TRXUSDT', TON: 'TONUSDT', LINK: 'LINKUSDT', AVAX: 'AVAXUSDT',
  SHIB: 'SHIBUSDT', DOT: 'DOTUSDT', LTC: 'LTCUSDT', BCH: 'BCHUSDT', UNI: 'UNIUSDT', ATOM: 'ATOMUSDT',
  NEAR: 'NEARUSDT', XMR: 'XMRUSDT', ETC: 'ETCUSDT', APT: 'APTUSDT', ICP: 'ICPUSDT', FIL: 'FILUSDT',
  ARB: 'ARBUSDT', OP: 'OPUSDT', HBAR: 'HBARUSDT', VET: 'VETUSDT', MATIC: 'POLUSDT', POL: 'POLUSDT',
  SUI: 'SUIUSDT', TAO: 'TAOUSDT', HYPE: 'HYPEUSDT', PEPE: 'PEPEUSDT', WIF: 'WIFUSDT', RENDER: 'RENDERUSDT',
};

/** Binance spot symbol used for the reference market chart; USDT itself has no meaningful USDT pair. */
export function marketPairForSymbol(symbol: string): string | undefined {
  const normalized = symbol.trim().toUpperCase();
  if (normalized === 'USDT' || !/^[A-Z0-9]{2,12}$/.test(normalized)) return undefined;
  return PAIR_OVERRIDES[normalized] ?? STABLE_PAIRS[normalized];
}
