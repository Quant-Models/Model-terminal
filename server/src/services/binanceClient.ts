// ============================================================================
// Binance Futures (USDM) Public API Client
// Zero authentication required for all endpoints
// ============================================================================

import { cryptoCacheGet, cryptoCacheSet, cryptoCacheKey } from './cryptoCache.js';
import type { NormalizedPerpTicker } from '../types/crypto.js';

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
