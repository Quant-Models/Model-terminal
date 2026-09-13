// ============================================================================
// Yahoo Finance v8 API Client — Free stock/index/ETF/commodity data
// No API key required. Rate-limited cache (60s quotes, 5m catalog).
// ============================================================================

const CHART_BASE = 'https://query1.finance.yahoo.com/v8/finance/chart';
const QUOTE_BASE = 'https://query1.finance.yahoo.com/v6/finance/quote';
const SEARCH_BASE = 'https://query1.finance.yahoo.com/v1/finance/search';
const AUTO_BASE = 'https://query2.finance.yahoo.com/v1/finance/search';

export class YahooError extends Error {
  constructor(public status: number, message: string) {
    super(message);
    this.name = 'YahooError';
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

export interface YahooQuote {
  symbol: string;
  shortName: string;
  longName: string;
  quoteType: string;
  exchange: string;
  currency: string;
  regularMarketPrice: number;
  regularMarketChange: number;
  regularMarketChangePercent: number;
  regularMarketVolume: number;
  regularMarketDayHigh: number;
  regularMarketDayLow: number;
  regularMarketOpen: number;
  regularMarketPreviousClose: number;
  fiftyTwoWeekHigh: number;
  fiftyTwoWeekLow: number;
  marketCap: number;
  trailingPE: number;
  dividendYield: number;
}

export interface YahooChartResult {
  symbol: string;
  currency: string;
  timestamps: number[];
  opens: number[];
  highs: number[];
  lows: number[];
  closes: number[];
  volumes: number[];
}

export interface YahooSearchResult {
  symbol: string;
  name: string;
  quoteType: string;
  exchange: string;
  sector?: string;
  industry?: string;
}

// ── Helpers ───────────────────────────────────────────────────────────────

function mapQuoteType(yahooType: string): string {
  switch (yahooType) {
    case 'EQUITY': return 'stock';
    case 'ETF': return 'etf';
    case 'INDEX': return 'index';
    case 'CURRENCY': return 'bond';
    case 'FUTURE': return 'commodity';
    case 'CRYPTOCURRENCY': return 'crypto';
    default: return 'stock';
  }
}

// ── Public API ────────────────────────────────────────────────────────────

export async function fetchYahooQuotes(
  symbols: string[],
): Promise<YahooQuote[]> {
  if (symbols.length === 0) return [];

  const cacheKey = `quotes:${symbols.sort().join(',')}`;
  const cached = cacheGet<YahooQuote[]>(cacheKey);
  if (cached) return cached;

  const url = new URL(QUOTE_BASE);
  url.searchParams.set('symbols', symbols.join(','));

  const res = await fetch(url.toString(), {
    headers: {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
    },
  });

  if (!res.ok) {
    throw new YahooError(res.status, `Yahoo Finance quote error ${res.status}`);
  }

  const json = (await res.json()) as {
    quoteResponse?: { result: Array<Record<string, unknown>> };
  };

  const results: YahooQuote[] = (json.quoteResponse?.result ?? []).map((q) => ({
    symbol: String(q.symbol ?? ''),
    shortName: String(q.shortName ?? q.symbol ?? ''),
    longName: String(q.longName ?? q.shortName ?? q.symbol ?? ''),
    quoteType: String(q.quoteType ?? 'EQUITY'),
    exchange: String(q.exchange ?? ''),
    currency: String(q.currency ?? 'USD'),
    regularMarketPrice: Number(q.regularMarketPrice ?? 0),
    regularMarketChange: Number(q.regularMarketChange ?? 0),
    regularMarketChangePercent: Number(q.regularMarketChangePercent ?? 0),
    regularMarketVolume: Number(q.regularMarketVolume ?? 0),
    regularMarketDayHigh: Number(q.regularMarketDayHigh ?? 0),
    regularMarketDayLow: Number(q.regularMarketDayLow ?? 0),
    regularMarketOpen: Number(q.regularMarketOpen ?? 0),
    regularMarketPreviousClose: Number(q.regularMarketPreviousClose ?? 0),
    fiftyTwoWeekHigh: Number(q.fiftyTwoWeekHigh ?? 0),
    fiftyTwoWeekLow: Number(q.fiftyTwoWeekLow ?? 0),
    marketCap: Number(q.marketCap ?? 0),
    trailingPE: Number(q.trailingPE ?? 0),
    dividendYield: Number(q.dividendYield ?? 0),
  }));

  cacheSet(cacheKey, results);
  return results;
}

export async function fetchYahooChart(
  symbol: string,
  range: string = '1mo',
  interval: string = '1d',
): Promise<YahooChartResult> {
  const cacheKey = `chart:${symbol}:${range}:${interval}`;
  const cached = cacheGet<YahooChartResult>(cacheKey);
  if (cached) return cached;

  const url = new URL(`${CHART_BASE}/${encodeURIComponent(symbol)}`);
  url.searchParams.set('range', range);
  url.searchParams.set('interval', interval);

  const res = await fetch(url.toString(), {
    headers: {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
    },
  });

  if (!res.ok) {
    throw new YahooError(res.status, `Yahoo Finance chart error ${res.status}`);
  }

  const json = (await res.json()) as {
    chart?: { result?: Array<{
      timestamp?: number[];
      indicators?: {
        quote?: Array<{
          open?: number[];
          high?: number[];
          low?: number[];
          close?: number[];
          volume?: number[];
        }>;
        adjclose?: Array<{ adjclose?: number[] }>;
      };
      meta?: { currency?: string; symbol?: string };
    }> };
  };

  const result = json.chart?.result?.[0];
  if (!result) {
    throw new YahooError(404, `No chart data for ${symbol}`);
  }

  const quote = result.indicators?.quote?.[0];
  const timestamps = result.timestamp ?? [];

  const chartResult: YahooChartResult = {
    symbol: result.meta?.symbol ?? symbol,
    currency: result.meta?.currency ?? 'USD',
    timestamps,
    opens: quote?.open ?? [],
    highs: quote?.high ?? [],
    lows: quote?.low ?? [],
    closes: quote?.close ?? [],
    volumes: quote?.volume ?? [],
  };

  cacheSet(cacheKey, chartResult);
  return chartResult;
}

export async function fetchYahooSearch(
  query: string,
  limit: number = 20,
): Promise<YahooSearchResult[]> {
  const cacheKey = `search:${query}:${limit}`;
  const cached = cacheGet<YahooSearchResult[]>(cacheKey, 30_000);
  if (cached) return cached;

  let res: Response;
  try {
    const url = new URL(SEARCH_BASE);
    url.searchParams.set('q', query);
    url.searchParams.set('quotesCount', String(limit));
    url.searchParams.set('newsCount', '0');
    url.searchParams.set('listsCount', '0');
    res = await fetch(url.toString(), {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
      },
    });
  } catch {
    const url2 = new URL(AUTO_BASE);
    url2.searchParams.set('q', query);
    url2.searchParams.set('quotesCount', String(limit));
    url2.searchParams.set('newsCount', '0');
    url2.searchParams.set('listsCount', '0');
    res = await fetch(url2.toString(), {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
      },
    });
  }

  if (!res.ok) {
    throw new YahooError(res.status, `Yahoo Finance search error ${res.status}`);
  }

  const json = (await res.json()) as {
    quotes?: Array<{
      symbol?: string;
      shortname?: string;
      longname?: string;
      quoteType?: string;
      exchange?: string;
      sector?: string;
      industry?: string;
    }>;
  };

  const results: YahooSearchResult[] = (json.quotes ?? [])
    .filter((q) => q.symbol && q.quoteType !== 'MUTUALFUND' && q.quoteType !== 'OPTION')
    .map((q) => ({
      symbol: String(q.symbol ?? ''),
      name: String(q.longname ?? q.shortname ?? q.symbol ?? ''),
      quoteType: String(q.quoteType ?? 'EQUITY'),
      exchange: String(q.exchange ?? ''),
      sector: q.sector ? String(q.sector) : undefined,
      industry: q.industry ? String(q.industry) : undefined,
    }));

  cacheSet(cacheKey, results);
  return results;
}

export { mapQuoteType };
