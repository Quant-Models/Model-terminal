// ============================================================================
// Crypto Routes — Binance & Bybit public market data proxy
// ============================================================================

import { Router, type Request, type Response, type NextFunction } from 'express';
import { z, ZodError } from 'zod';

import {
  fetchBinancePremiumIndex,
  BinanceError,
} from '../services/binanceClient.js';

import {
  fetchBybitTicker,
  BybitError,
} from '../services/bybitClient.js';

const router = Router();


// ── Schemas ────────────────────────────────────────────────────────────

const tickerSchema = z.object({
  symbol: z.string().min(1),
  exchange: z.enum(['binance', 'bybit']).optional(),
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
