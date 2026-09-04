// ============================================================================
// Finnhub API Client — Company news, sentiment, social data
// ============================================================================

const BASE = 'https://finnhub.io/api/v1';
const KEY = import.meta.env.VITE_FINNHUB_KEY || '';

export class FinnhubError extends Error {
  constructor(public status: number, message: string) {
    super(message);
    this.name = 'FinnhubError';
  }
}

async function finnhubFetch<T>(path: string, params: Record<string, string> = {}): Promise<T> {
  const url = new URL(`${BASE}${path}`);
  for (const [k, v] of Object.entries(params)) {
    url.searchParams.set(k, v);
  }
  url.searchParams.set('token', KEY);

  const res = await fetch(url.toString());
  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new FinnhubError(res.status, `Finnhub API error ${res.status}: ${body}`);
  }
  return res.json() as Promise<T>;
}

// ── Raw response types ──────────────────────────────────────────────────

interface FinnhubNews {
  category: string;
  datetime: number;
  headline: string;
  id: number;
  image: string;
  related: string;
  source: string;
  summary: string;
  url: string;
}

interface FinnhubNewsSentiment {
  buzz: { articlesInLastWeek: number; buzzHigh: number; buzzLow: number; buzzAverage: number };
  companyNewsScore: number;
  sentiment: { bullishPercent: number; bearishPercent: number };
  sectorAverageNewsScore: number;
  symbol: string;
}

// ── Public API ──────────────────────────────────────────────────────────

export async function fetchCompanyNews(
  symbol: string,
  from: string,
  to: string,
): Promise<FinnhubNews[]> {
  return finnhubFetch<FinnhubNews[]>('/company-news', { symbol, from, to });
}

export async function fetchNewsSentiment(
  symbol: string,
): Promise<FinnhubNewsSentiment> {
  return finnhubFetch<FinnhubNewsSentiment>('/news-sentiment', { symbol });
}

export async function fetchGeneralNews(
  category: string = 'general',
): Promise<FinnhubNews[]> {
  return finnhubFetch<FinnhubNews[]>('/news', { category });
}
