// ============================================================================
// Binance Futures (USDM) Public API Client
// Zero authentication required for all endpoints
// ============================================================================

import { cryptoCacheGet, cryptoCacheSet, cryptoCacheKey } from './cryptoCache.js';
import type { NormalizedPerpTicker, NormalizedFundingHistory, NormalizedOrderBook } from '../types/crypto.js';

const BASE = 'https://fapi.binance.com';

export class BinanceError extends Error {
  constructor(public status: number, message: string) {
    super(message);
    this.name = 'BinanceError';
  }
}

async function binanceFetch<T>(path: string, params: Record<string, string> = {}): Promise<T> {
  const key = cryptoCacheKey('binance', path, JSON.stringify(params));
  const cached = cryptoCacheGet<T>(key);
  if (cached !== null) return cached;

  const url = new URL(`${BASE}${path}`);
  for (const [k, v] of Object.entries(params)) {
    url.searchParams.set(k, v);
  }

  const res = await fetch(url.toString());
  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new BinanceError(res.status, `Binance API error ${res.status}: ${body}`);
  }

  const data = (await res.json()) as T;
  cryptoCacheSet(key, data);
  return data;
}

// ── Raw response types ──────────────────────────────────────────────────

interface BinancePremiumIndex {
  symbol: string;
  markPrice: string;
  indexPrice: string;
  lastFundingRate: string;
  nextFundingTime: number;
  interestRate: string;
  time: number;
}

interface BinanceFundingRate {
  symbol: string;
  fundingRate: string;
  fundingTime: number;
}

interface BinanceDepth {
  lastUpdateId: number;
  bids: [string, string][];
  asks: [string, string][];
}

interface BinanceTicker24h {
  symbol: string;
  lastPrice: string;
  priceChangePercent: string;
  volume: string;
  quoteVolume: string;
}

// ── Public API ──────────────────────────────────────────────────────────

export async function fetchBinancePremiumIndex(symbol: string): Promise<NormalizedPerpTicker> {
  const raw = await binanceFetch<BinancePremiumIndex>('/fapi/v1/premiumIndex', { symbol });
  const now = Date.now();
  return {
    exchange: 'binance',
    symbol: raw.symbol,
    markPrice: parseFloat(raw.markPrice),
    indexPrice: parseFloat(raw.indexPrice),
    lastFundingRate: parseFloat(raw.lastFundingRate),
    fundingRatePercentage: parseFloat(raw.lastFundingRate) * 100,
    nextFundingTime: raw.nextFundingTime,
    timeToNextFundingMs: Math.max(0, raw.nextFundingTime - now),
  };
}

export async function fetchBinanceFundingRate(
  symbol: string,
  limit: number = 100,
): Promise<NormalizedFundingHistory[]> {
  const raw = await binanceFetch<BinanceFundingRate[]>('/fapi/v1/fundingRate', {
    symbol,
    limit: String(Math.min(limit, 1000)),
  });
  return raw.map((r) => ({
    exchange: 'binance' as const,
    symbol: r.symbol,
    fundingRate: parseFloat(r.fundingRate),
    fundingTime: r.fundingTime,
  }));
}

export async function fetchBinanceOrderBook(
  symbol: string,
  limit: number = 20,
): Promise<NormalizedOrderBook> {
  const raw = await binanceFetch<BinanceDepth>('/fapi/v1/depth', {
    symbol,
    limit: String(Math.min(limit, 1000)),
  });
  return {
    exchange: 'binance',
    symbol,
    timestamp: Date.now(),
    bids: raw.bids.map(([p, q]) => [parseFloat(p), parseFloat(q)]),
    asks: raw.asks.map(([p, q]) => [parseFloat(p), parseFloat(q)]),
  };
}

export async function fetchBinanceTicker24h(symbol: string): Promise<BinanceTicker24h> {
  const raw = await binanceFetch<BinanceTicker24h>('/fapi/v1/ticker', { symbol });
  return {
    symbol: raw.symbol,
    lastPrice: raw.lastPrice,
    priceChangePercent: raw.priceChangePercent,
    volume: raw.volume,
    quoteVolume: raw.quoteVolume,
  };
}
