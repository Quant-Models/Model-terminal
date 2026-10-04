// ============================================================================
// Portfolio Routes — CRUD + metrics for multi-asset portfolios
// ============================================================================

import { Router, type Request, type Response, type NextFunction } from 'express';
import { z } from 'zod';
import { db } from '../db.js';
import { computePortfolioMetrics } from '../services/portfolioCalc.js';
import { fetchYahooQuotes, fetchYahooChart } from '../services/yahooClient.js';

const router = Router();

function asyncHandler(fn: (req: Request, res: Response) => Promise<void>) {
  return (req: Request, res: Response, next: NextFunction) => {
    fn(req, res).catch(next);
  };
}

/** Ownership gate for every portfolio-scoped read/write (prevents IDOR). */
async function ownsPortfolio(userId: string, portfolioId: string): Promise<boolean> {
  const result = await db.execute({
    sql: 'SELECT id FROM portfolios WHERE id = ? AND user_id = ?',
    args: [portfolioId, userId],
  });
  return result.rows.length > 0;
}

function portfolioNotFound(res: Response): void {
  // 404 (not 403) so non-owners cannot enumerate ids.
  res.status(404).json({ ok: false, error: 'Portfolio not found', status: 404 });
}

/** 1y daily closes per unique symbol; symbols that fail simply drop out. */
async function fetchPortfolioPriceHistory(
  holdings: Array<{ symbol: string }>,
): Promise<Record<string, number[]>> {
  const symbols = [...new Set(holdings.map((h) => h.symbol))];
  const priceHistory: Record<string, number[]> = {};
  await Promise.all(
    symbols.map(async (symbol) => {
      try {
        const chart = await fetchYahooChart(symbol, '1y', '1d');
        const closes = chart.closes.filter((c): c is number => typeof c === 'number' && c > 0);
        if (closes.length > 2) priceHistory[symbol] = closes;
      } catch {
        // no history → history-dependent metrics stay null
      }
    }),
  );
  return priceHistory;
}

// ── GET /portfolios — list all portfolios ─────────────────────────────────

router.get('/', asyncHandler(async (req, res) => {
  const result = await db.execute({
    sql: 'SELECT * FROM portfolios WHERE user_id = ? ORDER BY updated_at DESC',
    args: [req.user!.id],
  });

  const portfolios = [];
  for (const row of result.rows) {
    const holdingsResult = await db.execute({
      sql: 'SELECT * FROM portfolio_holdings WHERE portfolio_id = ?',
      args: [row.id as string],
    });
    portfolios.push({
      ...row,
      holdings: holdingsResult.rows,
    });
  }

  res.json({ ok: true, data: portfolios });
}));

// ── POST /portfolios — create portfolio ───────────────────────────────────

const createSchema = z.object({
  name: z.string().min(1).max(100),
  description: z.string().optional(),
});

router.post('/', asyncHandler(async (req, res) => {
  const { name, description } = createSchema.parse(req.body);
  const id = crypto.randomUUID().slice(0, 8);
  const now = new Date().toISOString();

  await db.execute({
    sql: `INSERT INTO portfolios (id, user_id, name, description, created_at, updated_at)
          VALUES (?, ?, ?, ?, ?, ?)`,
    args: [id, req.user!.id, name, description ?? '', now, now],
  });

  const result = await db.execute({ sql: 'SELECT * FROM portfolios WHERE id = ?', args: [id] });
  res.status(201).json({ ok: true, data: { ...result.rows[0], holdings: [] } });
}));

// ── GET /portfolios/:id — get portfolio with holdings ─────────────────────

router.get('/:id', asyncHandler(async (req, res) => {
  const id = String(req.params.id);
  const result = await db.execute({
    sql: 'SELECT * FROM portfolios WHERE id = ? AND user_id = ?',
    args: [id, req.user!.id],
  });

  if (result.rows.length === 0) {
    res.status(404).json({ ok: false, error: 'Portfolio not found', status: 404 });
    return;
  }

  const holdings = await db.execute({
    sql: 'SELECT * FROM portfolio_holdings WHERE portfolio_id = ?',
    args: [id],
  });

  res.json({ ok: true, data: { ...result.rows[0], holdings: holdings.rows } });
}));

// ── PUT /portfolios/:id — update portfolio ────────────────────────────────

const updateSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  description: z.string().optional(),
});

router.put('/:id', asyncHandler(async (req, res) => {
  const id = String(req.params.id);
  const patch = updateSchema.parse(req.body);
  const now = new Date().toISOString();

  const updates: string[] = ['updated_at = ?'];
  const args: (string | number)[] = [now];

  if (patch.name !== undefined) { updates.push('name = ?'); args.push(patch.name); }
  if (patch.description !== undefined) { updates.push('description = ?'); args.push(patch.description); }

  args.push(id, req.user!.id);

  await db.execute({
    sql: `UPDATE portfolios SET ${updates.join(', ')} WHERE id = ? AND user_id = ?`,
    args,
  });

  const result = await db.execute({
    sql: 'SELECT * FROM portfolios WHERE id = ? AND user_id = ?',
    args: [id, req.user!.id],
  });
  if (result.rows.length === 0) {
    portfolioNotFound(res);
    return;
  }
  res.json({ ok: true, data: result.rows[0] });
}));

// ── DELETE /portfolios/:id — delete portfolio ─────────────────────────────

router.delete('/:id', asyncHandler(async (req, res) => {
  const id = String(req.params.id);
  // Ownership check FIRST — cascading the holdings wipe for a non-owned id
  // would destroy another user's data before the scoped DELETE rejects.
  if (!(await ownsPortfolio(req.user!.id, id))) {
    portfolioNotFound(res);
    return;
  }
  await db.execute({
    sql: 'DELETE FROM portfolio_holdings WHERE portfolio_id = ?',
    args: [id],
  });
  await db.execute({
    sql: 'DELETE FROM portfolios WHERE id = ? AND user_id = ?',
    args: [id, req.user!.id],
  });
  res.json({ ok: true });
}));

// ── POST /portfolios/:id/holdings — add holding ───────────────────────────

const addHoldingSchema = z.object({
  symbol: z.string().min(1),
  name: z.string().min(1),
  assetClass: z.string().default('stock'),
  quantity: z.number().positive(),
  avgCostBasis: z.number().positive(),
});

router.post('/:id/holdings', asyncHandler(async (req, res) => {
  const portfolioId = String(req.params.id);
  const { symbol, name, assetClass, quantity, avgCostBasis } = addHoldingSchema.parse(req.body);

  if (!(await ownsPortfolio(req.user!.id, portfolioId))) {
    portfolioNotFound(res);
    return;
  }

  // Fetch current price
  let currentPrice = avgCostBasis;
  try {
    const quotes = await fetchYahooQuotes([symbol]);
    if (quotes[0]?.regularMarketPrice > 0) {
      currentPrice = quotes[0].regularMarketPrice;
    }
  } catch { /* use cost basis as fallback */ }

  const holdingId = crypto.randomUUID().slice(0, 8);
  const now = new Date().toISOString();
  const marketValue = quantity * currentPrice;
  const costBasis = quantity * avgCostBasis;

  await db.execute({
    sql: `INSERT INTO portfolio_holdings (id, portfolio_id, symbol, name, asset_class, quantity, avg_cost_basis, current_price, created_at, updated_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    args: [holdingId, portfolioId, symbol.toUpperCase(), name, assetClass, quantity, avgCostBasis, currentPrice, now, now],
  });

  // Update portfolio totals
  const allHoldings = await db.execute({
    sql: 'SELECT * FROM portfolio_holdings WHERE portfolio_id = ?',
    args: [portfolioId],
  });
  const totalValue = allHoldings.rows.reduce((s, h) => s + Number(h.quantity) * Number(h.current_price), 0);
  const totalCostBasis = allHoldings.rows.reduce((s, h) => s + Number(h.quantity) * Number(h.avg_cost_basis), 0);

  await db.execute({
    sql: 'UPDATE portfolios SET updated_at = ? WHERE id = ? AND user_id = ?',
    args: [now, portfolioId, req.user!.id],
  });

  res.status(201).json({
    ok: true,
    data: {
      id: holdingId, portfolioId, symbol: symbol.toUpperCase(), name, assetClass,
      quantity, avgCostBasis, currentPrice, marketValue,
      unrealizedPnl: marketValue - costBasis,
      unrealizedPnlPct: costBasis > 0 ? (marketValue - costBasis) / costBasis * 100 : 0,
      weight: totalValue > 0 ? marketValue / totalValue : 0,
      addedAt: now, updatedAt: now,
    },
  });
}));

// ── DELETE /portfolios/:portfolioId/holdings/:holdingId ────────────────────

router.delete('/:portfolioId/holdings/:holdingId', asyncHandler(async (req, res) => {
  const portfolioId = String(req.params.portfolioId);
  if (!(await ownsPortfolio(req.user!.id, portfolioId))) {
    portfolioNotFound(res);
    return;
  }
  await db.execute({
    sql: 'DELETE FROM portfolio_holdings WHERE id = ? AND portfolio_id = ?',
    args: [String(req.params.holdingId), portfolioId],
  });
  res.json({ ok: true });
}));

// ── GET /portfolios/:id/metrics — compute portfolio metrics ───────────────

router.get('/:id/metrics', asyncHandler(async (req, res) => {
  const id = String(req.params.id);
  if (!(await ownsPortfolio(req.user!.id, id))) {
    portfolioNotFound(res);
    return;
  }
  const holdingsResult = await db.execute({
    sql: 'SELECT * FROM portfolio_holdings WHERE portfolio_id = ?',
    args: [id],
  });

  const holdings = holdingsResult.rows.map((h) => ({
    id: h.id as string,
    portfolioId: h.portfolio_id as string,
    symbol: h.symbol as string,
    name: h.name as string,
    assetClass: h.asset_class as string,
    quantity: Number(h.quantity),
    avgCostBasis: Number(h.avg_cost_basis),
    currentPrice: Number(h.current_price),
    marketValue: Number(h.quantity) * Number(h.current_price),
    unrealizedPnl: Number(h.quantity) * Number(h.current_price) - Number(h.quantity) * Number(h.avg_cost_basis),
    unrealizedPnlPct: Number(h.avg_cost_basis) > 0
      ? (Number(h.current_price) - Number(h.avg_cost_basis)) / Number(h.avg_cost_basis) * 100
      : 0,
    weight: 0,
    addedAt: h.created_at as string,
    updatedAt: h.updated_at as string,
  }));

  // Compute weights
  const totalValue = holdings.reduce((s, h) => s + h.marketValue, 0);
  for (const h of holdings) {
    h.weight = totalValue > 0 ? h.marketValue / totalValue : 0;
  }

  const metrics = computePortfolioMetrics(holdings, await fetchPortfolioPriceHistory(holdings));
  metrics.portfolioId = id;

  res.json({ ok: true, data: metrics });
}));

// Error middleware registered AFTER all routes: Express resolves next(err)
// forward from the failing layer, so a handler placed above the routes
// would never fire (Zod 400s would surface as default-500s).
router.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
  if (err instanceof z.ZodError) {
    res.status(400).json({ ok: false, error: 'Invalid request body', status: 400 });
    return;
  }
  console.error('[Portfolios]', err);
  res.status(500).json({ ok: false, error: 'Internal error', status: 500 });
});

export default router;
