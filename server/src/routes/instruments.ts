// ============================================================================
// Unified Instrument Catalog & Snapshot API
//
// Merges Yahoo Finance (stocks, indices, ETFs, commodities, bonds) with
// Binance/Bybit crypto perpetuals and CoinGecko spot into a single
// searchable instrument list.
// ============================================================================

import { Router, type Request, type Response, type NextFunction } from 'express';
import { z } from 'zod';
import { fetchYahooSearch, fetchYahooQuotes, mapQuoteType, YahooError } from '../services/yahooClient.js';
import { fetchBinancePremiumIndex, fetchBinanceTicker24h, BinanceError } from '../services/binanceClient.js';
import { fetchTopCoins, CoinGeckoError } from '../services/coingeckoClient.js';

const router = Router();

function asyncHandler(fn: (req: Request, res: Response) => Promise<void>) {
  return (req: Request, res: Response, next: NextFunction) => {
    fn(req, res).catch(next);
  };
}

// ── Types ────────────────────────────────────────────────────────────────

export type AssetClass = 'stock' | 'index' | 'etf' | 'crypto' | 'commodity' | 'bond';

export interface InstrumentEntry {
  symbol: string;
  name: string;
  assetClass: AssetClass;
  exchange: string;
  currency: string;
  lastPrice: number;
}

export interface InstrumentSnapshot {
  symbol: string;
  name: string;
  assetClass: AssetClass;
  exchange: string;
  price: number;
  volatility20d: number | null;
  volume24h: number | null;
  change24h: number | null;
  change24hPct: number | null;
  fundingRate: number | null;
}

// ── Static catalog: well-known indices + commodities + bonds ──────────────

const STATIC_INSTRUMENTS: InstrumentEntry[] = [
  // Major indices
  { symbol: 'SPY', name: 'S&P 500 ETF', assetClass: 'index', exchange: 'NYSE', currency: 'USD', lastPrice: 0 },
  { symbol: 'QQQ', name: 'Nasdaq 100 ETF', assetClass: 'index', exchange: 'NASDAQ', currency: 'USD', lastPrice: 0 },
  { symbol: 'IWM', name: 'Russell 2000 ETF', assetClass: 'index', exchange: 'NYSE', currency: 'USD', lastPrice: 0 },
  { symbol: 'DIA', name: 'Dow Jones Industrial ETF', assetClass: 'index', exchange: 'NYSE', currency: 'USD', lastPrice: 0 },
  { symbol: 'VIX', name: 'CBOE Volatility Index', assetClass: 'index', exchange: 'CBOE', currency: 'USD', lastPrice: 0 },
  // Major bonds
  { symbol: 'TLT', name: 'iShares 20+ Year Treasury', assetClass: 'bond', exchange: 'NASDAQ', currency: 'USD', lastPrice: 0 },
  { symbol: 'IEF', name: 'iShares 7-10 Year Treasury', assetClass: 'bond', exchange: 'NASDAQ', currency: 'USD', lastPrice: 0 },
  { symbol: 'SHY', name: 'iShares 1-3 Year Treasury', assetClass: 'bond', exchange: 'NASDAQ', currency: 'USD', lastPrice: 0 },
  // Major commodities
  { symbol: 'GLD', name: 'SPDR Gold Shares', assetClass: 'commodity', exchange: 'NYSE', currency: 'USD', lastPrice: 0 },
  { symbol: 'SLV', name: 'iShares Silver Trust', assetClass: 'commodity', exchange: 'NYSE', currency: 'USD', lastPrice: 0 },
  { symbol: 'USO', name: 'United States Oil Fund', assetClass: 'commodity', exchange: 'NYSE', currency: 'USD', lastPrice: 0 },
  { symbol: 'UNG', name: 'United States Natural Gas Fund', assetClass: 'commodity', exchange: 'NYSE', currency: 'USD', lastPrice: 0 },
  // Sector ETFs
  { symbol: 'XLF', name: 'Financial Select Sector SPDR', assetClass: 'etf', exchange: 'NYSE', currency: 'USD', lastPrice: 0 },
  { symbol: 'XLE', name: 'Energy Select Sector SPDR', assetClass: 'etf', exchange: 'NYSE', currency: 'USD', lastPrice: 0 },
  { symbol: 'XLK', name: 'Technology Select Sector SPDR', assetClass: 'etf', exchange: 'NYSE', currency: 'USD', lastPrice: 0 },
  { symbol: 'XLV', name: 'Health Care Select Sector SPDR', assetClass: 'etf', exchange: 'NYSE', currency: 'USD', lastPrice: 0 },
];

// ── GET /instruments — Unified catalog ────────────────────────────────────

const catalogSchema = z.object({
  class: z.string().optional(),
  search: z.string().optional(),
  limit: z.coerce.number().min(1).max(500).default(200),
});

router.get('/', asyncHandler(async (req, res) => {
  const params = catalogSchema.parse(req.query);

  const results: InstrumentEntry[] = [];

  // ── Crypto: Binance perpetuals (fast, always available) ─────────────
  try {
    const url = new URL('https://fapi.binance.com/fapi/v1/ticker/24hr');
    const fetchRes = await fetch(url.toString());
    if (fetchRes.ok) {
      const tickers = (await fetchRes.json()) as Array<{
        symbol: string;
        lastPrice: string;
        priceChangePercent: string;
        volume: string;
        quoteVolume: string;
      }>;
      for (const t of tickers) {
        if (!t.symbol || !t.symbol.endsWith('USDT')) continue;
        const base = t.symbol.replace('USDT', '');
        // Only include top liquid pairs
        const topBases = ['BTC', 'ETH', 'SOL', 'BNB', 'XRP', 'DOGE', 'ADA', 'AVAX', 'DOT', 'LINK', 'MATIC', 'UNI', 'ATOM', 'LTC', 'FIL', 'APT', 'ARB', 'OP', 'NEAR', 'INJ', 'SUI', 'SEI', 'TIA', 'PEPE', 'WIF', 'BONK'];
        if (!topBases.includes(base) && parseFloat(t.quoteVolume) < 10_000_000) continue;
        results.push({
          symbol: t.symbol,
          name: `${base}/USDT Perpetual`,
          assetClass: 'crypto',
          exchange: 'Binance',
          currency: 'USDT',
          lastPrice: parseFloat(t.lastPrice) || 0,
        });
      }
    }
  } catch (err) {
    console.warn('[Instruments] Binance ticker fetch failed:', (err as Error).message);
  }

  // ── Crypto: CoinGecko spot (top coins) ─────────────────────────────
  try {
    const coins = await fetchTopCoins(50);
    for (const c of coins) {
      // Skip if already have Binance perp version
      if (results.some((r) => r.symbol === `${c.symbol}USDT`)) continue;
      results.push({
        symbol: `${c.symbol}USD`,
        name: `${c.name} (Spot)`,
        assetClass: 'crypto',
        exchange: 'CoinGecko',
        currency: 'USD',
        lastPrice: c.currentPrice,
      });
    }
  } catch (err) {
    console.warn('[Instruments] CoinGecko fetch failed:', (err as Error).message);
  }

  // ── Equities/Indices/ETFs: Yahoo Finance search ────────────────────
  if (params.search) {
    try {
      const searchResults = await fetchYahooSearch(params.search, 50);
      for (const r of searchResults) {
        const assetClass = mapQuoteType(r.quoteType) as AssetClass;
        if (assetClass === 'crypto') continue; // already have crypto
        results.push({
          symbol: r.symbol,
          name: r.name,
          assetClass,
          exchange: r.exchange || 'Yahoo',
          currency: 'USD',
          lastPrice: 0,
        });
      }
    } catch (err) {
      console.warn('[Instruments] Yahoo search failed:', (err as Error).message);
    }
  }

  // ── Static instruments (always available) ──────────────────────────
  for (const inst of STATIC_INSTRUMENTS) {
    if (!results.some((r) => r.symbol === inst.symbol)) {
      results.push({ ...inst });
    }
  }

  // ── Enrich static instruments with live Yahoo quotes (batch) ───────
  const needsEnrichment = results
    .filter((r) => r.lastPrice === 0 && r.assetClass !== 'crypto')
    .slice(0, 20)
    .map((r) => r.symbol);
  if (needsEnrichment.length > 0) {
    try {
      const quotes = await fetchYahooQuotes(needsEnrichment);
      for (const q of quotes) {
        const match = results.find((r) => r.symbol === q.symbol);
        if (match && q.regularMarketPrice > 0) {
          match.lastPrice = q.regularMarketPrice;
        }
      }
    } catch { /* best effort */ }
  }

  // ── Filter ─────────────────────────────────────────────────────────
  let filtered = results;

  if (params.class) {
    const cls = params.class.toLowerCase() as AssetClass;
    filtered = filtered.filter((i) => i.assetClass === cls);
  }

  if (params.search && !results.some((r) => r.assetClass !== 'crypto')) {
    // If Yahoo search returned nothing, also match by symbol/name in existing results
    const q = params.search.toUpperCase();
    filtered = results.filter(
      (i) => i.symbol.toUpperCase().includes(q) || i.name.toUpperCase().includes(q),
    );
  }

  // Sort: crypto first by volume proxy, equities by symbol
  filtered.sort((a, b) => a.symbol.localeCompare(b.symbol));

  res.json({ ok: true, data: filtered.slice(0, params.limit) });
}));

// ── GET /instruments/:symbol/snapshot — Real-time price + vol ─────────────

router.get('/:symbol/snapshot', asyncHandler(async (req, res) => {
  const symbol = String(req.params.symbol).toUpperCase();

  // Determine asset class from symbol pattern
  let assetClass: AssetClass = 'stock';
  let exchange = 'Yahoo';
  let name = symbol;

  // ── Crypto perpetual (Binance) ─────────────────────────────────────
  if (symbol.endsWith('USDT')) {
    assetClass = 'crypto';
    exchange = 'Binance';
    name = symbol.replace('USDT', '') + '/USDT';

    try {
      const ticker = await fetchBinancePremiumIndex(symbol);
      const price = ticker.indexPrice || ticker.markPrice;

      let volatility20d: number | null = null;
      let change24h: number | null = null;
      let change24hPct: number | null = null;
      let volume24h: number | null = null;

      try {
        const candlesRes = await fetch(
          `https://fapi.binance.com/fapi/v1/klines?symbol=${symbol}&interval=1d&limit=21`,
        );
        if (candlesRes.ok) {
          const klines = (await candlesRes.json()) as Array<[number, string, string, string, string, string, number, ...unknown[]]>;
          if (klines.length >= 2) {
            const closes = klines.map((k) => parseFloat(k[4]));
            const returns: number[] = [];
            for (let i = 1; i < closes.length; i++) {
              if (closes[i - 1] > 0) {
                returns.push(Math.log(closes[i] / closes[i - 1]));
              }
            }
            if (returns.length >= 2) {
              const mean = returns.reduce((s, r) => s + r, 0) / returns.length;
              const variance = returns.reduce((s, r) => s + (r - mean) ** 2, 0) / (returns.length - 1);
              volatility20d = Math.sqrt(variance) * Math.sqrt(365) * 100;
            }
            const prevClose = closes[closes.length - 2];
            const currentClose = closes[closes.length - 1];
            if (prevClose > 0) {
              change24h = currentClose - prevClose;
              change24hPct = ((currentClose - prevClose) / prevClose) * 100;
            }
            const lastKline = klines[klines.length - 1];
            volume24h = parseFloat(String(lastKline[7])) || null;
          }
        }
      } catch { /* best effort */ }

      res.json({
        ok: true,
        data: {
          symbol, name, assetClass, exchange, price,
          volatility20d, volume24h, change24h, change24hPct,
          fundingRate: ticker.lastFundingRate * 100,
        } satisfies InstrumentSnapshot,
      });
      return;
    } catch {
      res.status(404).json({ ok: false, error: `Crypto symbol not found: ${symbol}`, status: 404 });
      return;
    }
  }

  // ── Crypto spot (CoinGecko) ───────────────────────────────────────
  if (symbol.endsWith('USD') && !symbol.endsWith('USDT')) {
    assetClass = 'crypto';
    exchange = 'CoinGecko';
    const coinId = symbol.replace('USD', '').toLowerCase();

    try {
      const { fetchCoinPrices } = await import('../services/coingeckoClient.js');
      const prices = await fetchCoinPrices([coinId]);
      const priceData = prices[coinId];
      if (priceData && priceData.usd > 0) {
        res.json({
          ok: true,
          data: {
            symbol, name: coinId.toUpperCase(), assetClass, exchange,
            price: priceData.usd,
            volatility20d: null, volume24h: null,
            change24h: null, change24hPct: null, fundingRate: null,
          } satisfies InstrumentSnapshot,
        });
        return;
      }
    } catch { /* fall through */ }
  }

  // ── Equities / ETFs / Indices — Yahoo Finance ──────────────────────
  try {
    const quotes = await fetchYahooQuotes([symbol]);
    const q = quotes[0];
    if (q && q.regularMarketPrice > 0) {
      assetClass = mapQuoteType(q.quoteType) as AssetClass;
      exchange = q.exchange || 'Yahoo';
      name = q.longName || q.shortName;

      // Fetch chart for vol calculation
      let volatility20d: number | null = null;
      try {
        const { fetchYahooChart } = await import('../services/yahooClient.js');
        const chart = await fetchYahooChart(symbol, '1mo', '1d');
        const closes = chart.closes.filter((c) => c > 0);
        if (closes.length >= 5) {
          const returns: number[] = [];
          for (let i = 1; i < closes.length; i++) {
            if (closes[i - 1] > 0) returns.push(Math.log(closes[i] / closes[i - 1]));
          }
          if (returns.length >= 2) {
            const mean = returns.reduce((s, r) => s + r, 0) / returns.length;
            const variance = returns.reduce((s, r) => s + (r - mean) ** 2, 0) / (returns.length - 1);
            volatility20d = Math.sqrt(variance) * Math.sqrt(252) * 100;
          }
        }
      } catch { /* best effort */ }

      res.json({
        ok: true,
        data: {
          symbol, name, assetClass, exchange,
          price: q.regularMarketPrice,
          volatility20d,
          volume24h: q.regularMarketVolume || null,
          change24h: q.regularMarketChange || null,
          change24hPct: q.regularMarketChangePercent || null,
          fundingRate: null,
        } satisfies InstrumentSnapshot,
      });
      return;
    }
  } catch { /* fall through */ }

  res.status(404).json({ ok: false, error: `Symbol not found: ${symbol}`, status: 404 });
}));

// Error middleware registered AFTER all routes: Express resolves next(err)
// forward from the failing layer, so a handler placed above the routes
// would never fire (Zod 400s would surface as default-500s).
router.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
  if (err instanceof z.ZodError) {
    res.status(400).json({ ok: false, error: 'Invalid query parameters', status: 400 });
    return;
  }
  if (err instanceof YahooError || err instanceof BinanceError || err instanceof CoinGeckoError) {
    res.status(err.status).json({ ok: false, error: err.message, status: err.status });
    return;
  }
  console.error('[Instruments]', err);
  res.status(500).json({ ok: false, error: 'Internal error', status: 500 });
});

export default router;
