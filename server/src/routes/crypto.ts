// ============================================================================
// Crypto Routes — Binance & Bybit public market data proxy
// ============================================================================

import { Router, type Request, type Response, type NextFunction } from 'express';
import { z, ZodError } from 'zod';

import {
  fetchBinancePremiumIndex,
  fetchBinanceFundingRate,
  fetchBinanceOrderBook,
  BinanceError,
} from '../services/binanceClient.js';

import {
  fetchBybitTicker,
  fetchBybitFundingHistory,
  fetchBybitOrderBook,
  BybitError,
} from '../services/bybitClient.js';

import { cryptoCacheGet, cryptoCacheSet, cryptoCacheKey } from '../services/cryptoCache.js';

const router = Router();


// ── Schemas ────────────────────────────────────────────────────────────

const tickerSchema = z.object({
  symbol: z.string().min(1),
  exchange: z.enum(['binance', 'bybit']).optional(),
});

const fundingSchema = z.object({
  symbol: z.string().min(1),
  exchange: z.enum(['binance', 'bybit']).optional(),
  limit: z.coerce.number().int().min(1).max(1000).default(100),
});

const orderbookSchema = z.object({
  symbol: z.string().min(1),
  exchange: z.enum(['binance', 'bybit']).optional(),
  limit: z.coerce.number().int().min(1).max(500).default(20),
});

const compareSchema = z.object({
  symbol: z.string().min(1),
});

// ── Helper ─────────────────────────────────────────────────────────────

function asyncHandler(fn: (req: Request, res: Response) => Promise<void>) {
  return (req: Request, res: Response, next: NextFunction) => {
    fn(req, res).catch(next);
  };
}

// ── GET /crypto/ticker ────────────────────────────────────────────────

router.get(
  '/ticker',
  asyncHandler(async (req, res) => {
    const { symbol, exchange } = tickerSchema.parse(req.query);

    if (exchange === 'binance') {
      const data = await fetchBinancePremiumIndex(symbol);
      res.json({ ok: true, data });
      return;
    }
    if (exchange === 'bybit') {
      const data = await fetchBybitTicker(symbol);
      res.json({ ok: true, data });
      return;
    }

    // Both exchanges — try both, return whichever succeeds
    const errors: string[] = [];
    try {
      const data = await fetchBinancePremiumIndex(symbol);
      res.json({ ok: true, data });
      return;
    } catch (e) {
      errors.push(`binance: ${e instanceof Error ? e.message : String(e)}`);
    }
    try {
      const data = await fetchBybitTicker(symbol);
      res.json({ ok: true, data });
      return;
    } catch (e) {
      errors.push(`bybit: ${e instanceof Error ? e.message : String(e)}`);
    }
    res.status(502).json({ ok: false, error: errors.join('; '), status: 502 });
  }),
);

// ── GET /crypto/ticker/all ────────────────────────────────────────────

router.get(
  '/ticker/all',
  asyncHandler(async (req, res) => {
    const exchange = req.query.exchange as string | undefined;

    // Fetch all premium index from Binance (returns all symbols in one call)
    if (exchange === 'bybit') {
      // Bybit doesn't have a single-call-all-tickers for perps without category filter
      // Return error for now — frontend can call /ticker per symbol
      res.status(501).json({
        ok: false,
        error: 'Bybit bulk ticker not yet implemented. Use /crypto/ticker?symbol=X&exchange=bybit per symbol.',
        status: 501,
      });
      return;
    }

    try {
      const key = cryptoCacheKey('binance', 'all-tickers');
      const cached = cryptoCacheGet(key);
      if (cached) {
        res.json({ ok: true, data: cached });
        return;
      }

      const now = Date.now();
      const url = new URL('https://fapi.binance.com/fapi/v1/premiumIndex');
      const res2 = await fetch(url.toString());
      if (!res2.ok) throw new Error(`Binance ${res2.status}`);

      const raw = (await res2.json()) as Array<{
        symbol: string;
        markPrice: string;
        indexPrice: string;
        lastFundingRate: string;
        nextFundingTime: number;
        time: number;
      }>;

      const data = raw.map((r) => ({
        exchange: 'binance' as const,
        symbol: r.symbol,
        markPrice: parseFloat(r.markPrice),
        indexPrice: parseFloat(r.indexPrice),
        lastFundingRate: parseFloat(r.lastFundingRate),
        fundingRatePercentage: parseFloat(r.lastFundingRate) * 100,
        nextFundingTime: r.nextFundingTime,
        timeToNextFundingMs: Math.max(0, r.nextFundingTime - now),
      }));

      cryptoCacheSet(key, data);
      res.json({ ok: true, data });
    } catch (e) {
      res.status(502).json({
        ok: false,
        error: e instanceof Error ? e.message : String(e),
        status: 502,
      });
    }
  }),
);

// ── GET /crypto/funding ──────────────────────────────────────────────

router.get(
  '/funding',
  asyncHandler(async (req, res) => {
    const { symbol, exchange, limit } = fundingSchema.parse(req.query);

    if (exchange === 'binance') {
      const data = await fetchBinanceFundingRate(symbol, limit);
      res.json({ ok: true, data });
      return;
    }
    if (exchange === 'bybit') {
      const data = await fetchBybitFundingHistory(symbol, limit);
      res.json({ ok: true, data });
      return;
    }

    // Both — merge and sort by time descending
    const [binanceData, bybitData] = await Promise.allSettled([
      fetchBinanceFundingRate(symbol, limit),
      fetchBybitFundingHistory(symbol, limit),
    ]);

    const all = [
      ...(binanceData.status === 'fulfilled' ? binanceData.value : []),
      ...(bybitData.status === 'fulfilled' ? bybitData.value : []),
    ].sort((a, b) => b.fundingTime - a.fundingTime);

    res.json({ ok: true, data: all.slice(0, limit) });
  }),
);

// ── GET /crypto/orderbook ────────────────────────────────────────────

router.get(
  '/orderbook',
  asyncHandler(async (req, res) => {
    const { symbol, exchange, limit } = orderbookSchema.parse(req.query);

    if (exchange === 'binance') {
      const data = await fetchBinanceOrderBook(symbol, limit);
      res.json({ ok: true, data });
      return;
    }
    if (exchange === 'bybit') {
      const data = await fetchBybitOrderBook(symbol, limit);
      res.json({ ok: true, data });
      return;
    }

    // Default to Binance
    const data = await fetchBinanceOrderBook(symbol, limit);
    res.json({ ok: true, data });
  }),
);

// ── GET /crypto/compare ──────────────────────────────────────────────

router.get(
  '/compare',
  asyncHandler(async (req, res) => {
    const { symbol } = compareSchema.parse(req.query);

    const [binanceResult, bybitResult] = await Promise.allSettled([
      fetchBinancePremiumIndex(symbol),
      fetchBybitTicker(symbol),
    ]);

    const data = {
      binance: binanceResult.status === 'fulfilled' ? binanceResult.value : null,
      bybit: bybitResult.status === 'fulfilled' ? bybitResult.value : null,
      spread:
        binanceResult.status === 'fulfilled' && bybitResult.status === 'fulfilled'
          ? {
              markPriceSpread: binanceResult.value.markPrice - bybitResult.value.markPrice,
              markPriceSpreadPct:
                ((binanceResult.value.markPrice - bybitResult.value.markPrice) /
                  bybitResult.value.markPrice) *
                100,
              fundingRateSpread:
                binanceResult.value.lastFundingRate - bybitResult.value.lastFundingRate,
            }
          : null,
    };

    res.json({ ok: true, data });
  }),
);

// Error middleware registered AFTER all routes: Express resolves next(err)
// forward from the failing layer, so a handler placed above the routes
// would never fire (Zod 400s would surface as default-500s).
router.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
  if (err instanceof ZodError) {
    res.status(400).json({ ok: false, error: 'Invalid query parameters', status: 400 });
    return;
  }
  if (err instanceof BinanceError || err instanceof BybitError) {
    res.status(err.status).json({ ok: false, error: err.message, status: err.status });
    return;
  }
  console.error('[Crypto]', err);
  res.status(502).json({ ok: false, error: 'Upstream exchange error', status: 502 });
});

export default router;
