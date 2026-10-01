// ============================================================================
// Stock Routes — Yahoo Finance proxy for equities, indices, ETFs, bonds
// ============================================================================

import { Router, type Request, type Response, type NextFunction } from 'express';
import { z } from 'zod';
import { fetchYahooQuotes, fetchYahooChart, fetchYahooSearch, YahooError } from '../services/yahooClient.js';

const router = Router();

function asyncHandler(fn: (req: Request, res: Response) => Promise<void>) {
  return (req: Request, res: Response, next: NextFunction) => {
    fn(req, res).catch(next);
  };
}

// ── GET /stocks/quote ─────────────────────────────────────────────────────

const quoteSchema = z.object({
  symbols: z.string().min(1),
});

router.get('/quote', asyncHandler(async (req, res) => {
  const { symbols: raw } = quoteSchema.parse(req.query);
  const symbols = raw.split(',').map((s) => s.trim().toUpperCase()).filter(Boolean).slice(0, 20);
  const quotes = await fetchYahooQuotes(symbols);
  res.json({ ok: true, data: quotes });
}));

// ── GET /stocks/chart/:symbol ─────────────────────────────────────────────

const chartSchema = z.object({
  range: z.enum(['1d', '5d', '1mo', '3mo', '6mo', '1y', '2y', '5y', '10y', 'ytd', 'max']).default('1mo'),
  interval: z.enum(['1m', '5m', '15m', '30m', '1h', '1d', '1wk', '1mo']).default('1d'),
});

router.get('/chart/:symbol', asyncHandler(async (req, res) => {
  const params = chartSchema.parse(req.query);
  const symbol = String(req.params.symbol).toUpperCase();
  const chart = await fetchYahooChart(symbol, params.range, params.interval);
  res.json({ ok: true, data: chart });
}));

// ── GET /stocks/search ────────────────────────────────────────────────────

const searchSchema = z.object({
  q: z.string().min(1),
  limit: z.coerce.number().min(1).max(50).default(20),
});

router.get('/search', asyncHandler(async (req, res) => {
  const { q, limit } = searchSchema.parse(req.query);
  const results = await fetchYahooSearch(q, limit);
  res.json({ ok: true, data: results });
}));

// Error middleware registered AFTER all routes: Express resolves next(err)
// forward from the failing layer, so a handler placed above the routes
// would never fire (Zod 400s would surface as default-500s).
router.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
  if (err instanceof z.ZodError) {
    res.status(400).json({ ok: false, error: 'Invalid query parameters', status: 400 });
    return;
  }
  if (err instanceof YahooError) {
    res.status(err.status).json({ ok: false, error: err.message, status: err.status });
    return;
  }
  console.error('[Stocks]', err);
  res.status(500).json({ ok: false, error: 'Internal error', status: 500 });
});

export default router;
