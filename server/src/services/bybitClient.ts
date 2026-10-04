// ============================================================================
// Bybit V5 Public API Client
// Zero authentication required for all endpoints
// ============================================================================

import { cryptoCacheGet, cryptoCacheSet, cryptoCacheKey } from './cryptoCache.js';
import type { NormalizedPerpTicker } from '../types/crypto.js';

const BASE = 'https://api.bybit.com';

export class BybitError extends Error {
  constructor(public status: number, message: string) {
    super(message);
    this.name = 'BybitError';
  }
}

async function bybitFetch<T>(path: string, params: Record<string, string> = {}): Promise<T> {
  const key = cryptoCacheKey('bybit', path, JSON.stringify(params));
  const cached = cryptoCacheGet<T>(key);
  if (cached !== null) return cached;

  const url = new URL(`${BASE}${path}`);
  for (const [k, v] of Object.entries(params)) {
    url.searchParams.set(k, v);
  }

  const res = await fetch(url.toString());
  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new BybitError(res.status, `Bybit API error ${res.status}: ${body}`);
  }

  const json = (await res.json()) as { retCode: number; retMsg: string; result: T };
  if (json.retCode !== 0) {
    throw new BybitError(json.retCode, `Bybit error ${json.retCode}: ${json.retMsg}`);
  }

  const data = json.result;
  cryptoCacheSet(key, data);
  return data;
}

// ── Raw response types ──────────────────────────────────────────────────

interface BybitTickerResult {
  category: string;
  list: Array<{
    symbol: string;
    lastPrice: string;
    indexPrice: string;
    markPrice: string;
    nextFundingTime: string;
    fundingRate: string;
    volume24h: string;
    turnover24h: string;
    price24hPcnt: string;
  }>;
}

// ── Public API ──────────────────────────────────────────────────────────

export async function fetchBybitTicker(symbol: string): Promise<NormalizedPerpTicker> {
  const raw = await bybitFetch<BybitTickerResult>('/v5/market/tickers', {
    category: 'linear',
    symbol,
  });
  const t = raw.list[0];
  if (!t) throw new BybitError(404, `No ticker data for ${symbol}`);

  const now = Date.now();
  const nextFunding = parseInt(t.nextFundingTime, 10);
  return {
    exchange: 'bybit',
    symbol: t.symbol,
    markPrice: parseFloat(t.markPrice),
    indexPrice: parseFloat(t.indexPrice),
    lastFundingRate: parseFloat(t.fundingRate),
    fundingRatePercentage: parseFloat(t.fundingRate) * 100,
    nextFundingTime: nextFunding,
    timeToNextFundingMs: Math.max(0, nextFunding - now),
  };
}

