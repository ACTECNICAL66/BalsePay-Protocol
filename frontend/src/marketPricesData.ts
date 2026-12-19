export type MarketPriceCoin = {
  id: string;
  symbol: string;
  name: string;
  image: string;
  current_price: number;
  price_change_percentage_24h: number | null;
  market_cap_rank: number | null;
  sparkline_in_7d: { price: number[] };
};

export function normalizeMarketPriceCoins(payload: unknown): MarketPriceCoin[] {
  if (!Array.isArray(payload)) throw new Error('Respuesta de mercado inválida.');
  const seen = new Set<string>();
  const parsed: MarketPriceCoin[] = [];
  for (const item of payload) {
    if (!item || typeof item !== 'object') continue;
    const coin = item as Record<string, unknown>;
    if (typeof coin.id !== 'string' || !/^[a-z0-9-]{1,80}$/i.test(coin.id) || seen.has(coin.id)) continue;
    if (typeof coin.symbol !== 'string' || !/^[a-z0-9]{1,15}$/i.test(coin.symbol) || typeof coin.name !== 'string' || !coin.name.trim() || coin.name.length > 80) continue;
    if (typeof coin.current_price !== 'number' || !Number.isFinite(coin.current_price) || coin.current_price <= 0) continue;
    const image = typeof coin.image === 'string' && /^https:\/\//i.test(coin.image) ? coin.image : '';
    const percent = typeof coin.price_change_percentage_24h === 'number' && Number.isFinite(coin.price_change_percentage_24h) ? coin.price_change_percentage_24h : null;
    const rank = typeof coin.market_cap_rank === 'number' && Number.isSafeInteger(coin.market_cap_rank) && coin.market_cap_rank > 0 ? coin.market_cap_rank : null;
    const spark = coin.sparkline_in_7d && typeof coin.sparkline_in_7d === 'object' && 'price' in coin.sparkline_in_7d && Array.isArray(coin.sparkline_in_7d.price)
      ? coin.sparkline_in_7d.price.filter((value): value is number => typeof value === 'number' && Number.isFinite(value) && value >= 0)
      : [];
    parsed.push({ id: coin.id, symbol: coin.symbol.toUpperCase(), name: coin.name.trim(), image, current_price: coin.current_price, price_change_percentage_24h: percent, market_cap_rank: rank, sparkline_in_7d: { price: spark } });
    seen.add(coin.id);
  }
  if (!parsed.length) throw new Error('La respuesta no contiene cotizaciones verificables.');
  parsed.sort((a, b) => (a.market_cap_rank ?? Number.MAX_SAFE_INTEGER) - (b.market_cap_rank ?? Number.MAX_SAFE_INTEGER));
  const stellarIndex = parsed.findIndex(coin => coin.id === 'stellar');
  if (stellarIndex > 0) parsed.unshift(parsed.splice(stellarIndex, 1)[0]!);
  return parsed;
}
