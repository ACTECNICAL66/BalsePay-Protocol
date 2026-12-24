import { describe, expect, it } from 'vitest';
import { marketPairForSymbol, parseHistoricalKlines, parseKlineFrame } from './liveMarketData';

describe('market pair mapping', () => {
  it('maps the selected asset to its spot quote pair', () => {
    expect(marketPairForSymbol('xlm')).toBe('XLMUSDT');
    expect(marketPairForSymbol('USDC')).toBe('USDCUSDT');
    expect(marketPairForSymbol('USDT')).toBeUndefined();
    expect(marketPairForSymbol('SUI')).toBe('SUIUSDT');
    expect(marketPairForSymbol('unknown token')).toBeUndefined();
  });
});

describe('market candle parsing', () => {
  it('converts valid REST klines from milliseconds to chart seconds', () => {
    expect(parseHistoricalKlines([[1_700_000_000_000, '1', '2', '0.5', '1.5', '40']]))
      .toEqual([{ time: 1_700_000_000, open: 1, high: 2, low: 0.5, close: 1.5, volume: 40 }]);
  });

  it('drops malformed OHLCV rows', () => {
    expect(parseHistoricalKlines([[1_700_000_000_000, '1', '0.8', '0.5', '1.5', '40'], ['bad']])).toEqual([]);
  });

  it('parses valid websocket updates and ignores corrupt or impossible frames', () => {
    const frame = JSON.stringify({ k: { t: 1_700_000_000_000, o: '1', h: '2', l: '0.5', c: '1.5', v: '4' } });
    expect(parseKlineFrame(frame)).toEqual({ time: 1_700_000_000, open: 1, high: 2, low: 0.5, close: 1.5, volume: 4 });
    expect(parseKlineFrame('{broken')).toBeNull();
    expect(parseKlineFrame({ k: { t: 1, o: '2', h: '1', l: '0.5', c: '1.5', v: '4' } })).toBeNull();
  });
});
