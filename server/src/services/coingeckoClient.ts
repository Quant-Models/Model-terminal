// ============================================================================
// CoinGecko Free API Client — Spot crypto market data
// No API key required. Rate-limited cache (60s TTL).
// ============================================================================

const BASE = 'https://api.coingecko.com/api/v3';

export class CoinGeckoError extends Error {
  constructor(public status: number, message: string) {
    super(message);
    this.name = 'CoinGeckoError';
  }
}

// ── Simple TTL cache ──────────────────────────────────────────────────────

interface CacheEntry<T> { data: T; ts: number; }
const cache = new Map<string, CacheEntry<unknown>>();
const DEFAULT_TTL_MS = 60_000;

function cacheGet<T>(key: string, ttlMs = DEFAULT_TTL_MS): T | null {
  const entry = cache.get(key) as CacheEntry<T> | undefined;
  if (entry && Date.now() - entry.ts < ttlMs) return entry.data;
  return null;
}

function cacheSet<T>(key: string, data: T): void {
  cache.set(key, { data, ts: Date.now() });
}

// ── Types ─────────────────────────────────────────────────────────────────

export interface CoinGeckoMarket {
  id: string;
  symbol: string;
  name: string;
  image: string;
  currentPrice: number;
  marketCap: number;
  marketCapRank: number | null;
  totalVolume: number;
  high24h: number;
  low24h: number;
  priceChange24h: number;
  priceChangePercentage24h: number;
  circulatingSupply: number;
  totalSupply: number | null;
  ath: number;
  athChangePercentage: number;
}

export interface CoinGeckoPrice {
  usd: number;
  btc?: number;
  eth?: number;
}

// ── Helpers ───────────────────────────────────────────────────────────────

async function geckoFetch<T>(path: string, params: Record<string, string> = {}): Promise<T> {
  const cacheKey = `gecko:${path}:${JSON.stringify(params)}`;
  const cached = cacheGet<T>(cacheKey);
  if (cached) return cached;

  const url = new URL(`${BASE}${path}`);
  for (const [k, v] of Object.entries(params)) {
    url.searchParams.set(k, v);
  }

  const res = await fetch(url.toString(), {
    headers: { 'Accept': 'application/json' },
  });

  if (res.status === 429) {
    throw new CoinGeckoError(429, 'CoinGecko rate limit exceeded');
  }
  if (!res.ok) {
    throw new CoinGeckoError(res.status, `CoinGecko API error ${res.status}`);
  }

  const data = (await res.json()) as T;
  cacheSet(cacheKey, data);
  return data;
}

// ── Public API ────────────────────────────────────────────────────────────

export async function fetchTopCoins(limit: number = 100): Promise<CoinGeckoMarket[]> {
  const raw = await geckoFetch<Array<{
    id: string;
    symbol: string;
    name: string;
    image: string;
    current_price: number;
    market_cap: number;
    market_cap_rank: number | null;
    total_volume: number;
    high_24h: number;
    low_24h: number;
    price_change_24h: number;
    price_change_percentage_24h: number;
    circulating_supply: number;
    total_supply: number | null;
    ath: number;
    ath_change_percentage: number;
  }>>('/coins/markets', {
    vs_currency: 'usd',
    order: 'market_cap_desc',
    per_page: String(Math.min(limit, 250)),
    page: '1',
    sparkline: 'false',
    price_change_percentage: '24h',
  });

  return raw.map((c) => ({
    id: c.id,
    symbol: c.symbol.toUpperCase(),
    name: c.name,
    image: c.image,
    currentPrice: c.current_price,
    marketCap: c.market_cap,
    marketCapRank: c.market_cap_rank,
    totalVolume: c.total_volume,
    high24h: c.high_24h,
    low24h: c.low_24h,
    priceChange24h: c.price_change_24h,
    priceChangePercentage24h: c.price_change_percentage_24h,
    circulatingSupply: c.circulating_supply,
    totalSupply: c.total_supply,
    ath: c.ath,
    athChangePercentage: c.ath_change_percentage,
  }));
}

export async function fetchCoinPrices(
  ids: string[],
): Promise<Record<string, CoinGeckoPrice>> {
  if (ids.length === 0) return {};

  const cacheKey = `prices:${ids.sort().join(',')}`;
  const cached = cacheGet<Record<string, CoinGeckoPrice>>(cacheKey);
  if (cached) return cached;

  const raw = await geckoFetch<Record<string, CoinGeckoPrice>>(
    '/simple/price',
    {
      ids: ids.join(','),
      vs_currencies: 'usd',
    },
  );

  cacheSet(cacheKey, raw);
  return raw;
}

export async function searchCoins(query: string, limit: number = 10): Promise<Array<{
  id: string;
  name: string;
  symbol: string;
  marketCapRank: number | null;
}>> {
  const raw = await geckoFetch<{
    coins: Array<{
      id: string;
      name: string;
      symbol: string;
      market_cap_rank: number | null;
    }>;
  }>('/search', { query });

  return raw.coins.slice(0, limit).map((c) => ({
    id: c.id,
    name: c.name,
    symbol: c.symbol.toUpperCase(),
    marketCapRank: c.market_cap_rank,
  }));
}
