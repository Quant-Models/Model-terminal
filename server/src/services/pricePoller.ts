// ============================================================================
// Price Poller — Multi-source polling for equities + crypto
// Yahoo Finance: 5s interval, Binance REST: 2s, CoinGecko: 30s
// Emits typed price ticks to the client hub.
// ============================================================================

import { fetchYahooQuotes } from './yahooClient.js';
import { fetchBinancePremiumIndex } from './binanceClient.js';
import { fetchCoinPrices } from './coingeckoClient.js';

export interface PriceTick {
  source: 'yahoo' | 'binance' | 'coingecko';
  symbol: string;
  name: string;
  assetClass: string;
  price: number;
  change24h: number;
  change24hPct: number;
  volume24h: number;
  timestamp: number;
}

type TickCallback = (tick: PriceTick) => void;

let onTick: TickCallback | null = null;
let pollTimers: ReturnType<typeof setInterval>[] = [];
const subscribedEquities = new Set<string>();
const subscribedCrypto = new Set<string>();
let equitiesTimer: ReturnType<typeof setInterval> | null = null;
let cryptoTimer: ReturnType<typeof setInterval> | null = null;

// ── Equities polling (Yahoo Finance, 5s) ─────────────────────────────────

async function pollEquities() {
  if (subscribedEquities.size === 0) return;
  try {
    const symbols = [...subscribedEquities];
    const quotes = await fetchYahooQuotes(symbols);
    for (const q of quotes) {
      if (!onTick || q.regularMarketPrice <= 0) continue;
      onTick({
        source: 'yahoo',
        symbol: q.symbol,
        name: q.longName || q.shortName,
        assetClass: q.quoteType === 'ETF' ? 'etf' : q.quoteType === 'INDEX' ? 'index' : 'stock',
        price: q.regularMarketPrice,
        change24h: q.regularMarketChange,
        change24hPct: q.regularMarketChangePercent,
        volume24h: q.regularMarketVolume,
        timestamp: Date.now(),
      });
    }
  } catch (err) {
    console.warn('[PricePoller] Yahoo poll failed:', (err as Error).message);
  }
}

// ── Crypto polling (Binance, 2s) ─────────────────────────────────────────

async function pollCrypto() {
  if (subscribedCrypto.size === 0) return;
  for (const symbol of subscribedCrypto) {
    try {
      const ticker = await fetchBinancePremiumIndex(symbol);
      if (!onTick) continue;
      onTick({
        source: 'binance',
        symbol: ticker.symbol,
        name: ticker.symbol.replace('USDT', '') + '/USDT',
        assetClass: 'crypto',
        price: ticker.markPrice,
        change24h: 0,
        change24hPct: ticker.fundingRatePercentage,
        volume24h: 0,
        timestamp: Date.now(),
      });
    } catch {
      // skip failed symbols
    }
  }
}

// ── CoinGecko polling (30s) ──────────────────────────────────────────────

async function pollCoinGecko() {
  if (subscribedCrypto.size === 0) return;
  try {
    const ids = [...subscribedCrypto]
      .map((s) => s.replace('USDT', '').toLowerCase());
    const prices = await fetchCoinPrices(ids);
    for (const [id, priceData] of Object.entries(prices)) {
      if (!onTick || !priceData.usd) continue;
      onTick({
        source: 'coingecko',
        symbol: id.toUpperCase(),
        name: id,
        assetClass: 'crypto',
        price: priceData.usd,
        change24h: 0,
        change24hPct: 0,
        volume24h: 0,
        timestamp: Date.now(),
      });
    }
  } catch (err) {
    console.warn('[PricePoller] CoinGecko poll failed:', (err as Error).message);
  }
}

// ── Public API ────────────────────────────────────────────────────────────

export function startEquityPolling(symbols: string[]) {
  for (const s of symbols) subscribedEquities.add(s);
  if (!equitiesTimer) {
    equitiesTimer = setInterval(pollEquities, 5_000);
    pollEquities(); // immediate first poll
  }
}

export function stopEquityPolling(symbols?: string[]) {
  if (symbols) {
    for (const s of symbols) subscribedEquities.delete(s);
  } else {
    subscribedEquities.clear();
  }
  if (subscribedEquities.size === 0 && equitiesTimer) {
    clearInterval(equitiesTimer);
    equitiesTimer = null;
  }
}

export function startCryptoPolling(symbols: string[]) {
  for (const s of symbols) subscribedCrypto.add(s);
  if (!cryptoTimer) {
    cryptoTimer = setInterval(pollCrypto, 2_000);
    pollCrypto();
  }
}

export function stopCryptoPolling(symbols?: string[]) {
  if (symbols) {
    for (const s of symbols) subscribedCrypto.delete(s);
  } else {
    subscribedCrypto.clear();
  }
  if (subscribedCrypto.size === 0 && cryptoTimer) {
    clearInterval(cryptoTimer);
    cryptoTimer = null;
  }
}

export function setTickCallback(cb: TickCallback | null) {
  onTick = cb;
}

export function getPolledEquities(): string[] {
  return [...subscribedEquities];
}

export function getPolledCrypto(): string[] {
  return [...subscribedCrypto];
}

export function stopAllPolling() {
  if (equitiesTimer) { clearInterval(equitiesTimer); equitiesTimer = null; }
  if (cryptoTimer) { clearInterval(cryptoTimer); cryptoTimer = null; }
  subscribedEquities.clear();
  subscribedCrypto.clear();
}
