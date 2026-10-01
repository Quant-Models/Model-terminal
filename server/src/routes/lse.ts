import { Router, type Request, type Response, type NextFunction } from 'express';
import { z, ZodError } from 'zod';
import {
  getCatalog,
  getMeta,
  getCandles,
  getSeries,
  getOptionsChain,
  getOptionsFlow,
  getUsage,
  getReference,
  LSEError,
} from '../services/lseClient.js';

const router = Router();

function asyncHandler(fn: (req: Request, res: Response) => Promise<void>) {
  return (req: Request, res: Response, next: NextFunction) => {
    fn(req, res).catch(next);
  };
}

const catalogSchema = z.object({
  class: z.string().optional(),
  exchange: z.string().optional(),
  currency: z.string().optional(),
});

router.get('/catalog', asyncHandler(async (req, res) => {
  const params = catalogSchema.parse(req.query);
  const data = await getCatalog(params as Record<string, string>);
  res.json({ ok: true, data });
}));

router.get('/meta', asyncHandler(async (_req, res) => {
  const data = await getMeta();
  res.json({ ok: true, data });
}));

const candlesSchema = z.object({
  symbol: z.string().min(1),
  timeframe: z.string().optional(),
  start: z.string().optional(),
  end: z.string().optional(),
});

router.get('/candles', asyncHandler(async (req, res) => {
  const params = candlesSchema.parse(req.query);
  const data = await getCandles(params);
  res.json({ ok: true, data });
}));

const seriesSchema = z.object({
  symbol: z.string().min(1),
  start: z.string().optional(),
  end: z.string().optional(),
});

router.get('/series', asyncHandler(async (req, res) => {
  const params = seriesSchema.parse(req.query);
  const data = await getSeries(params);
  res.json({ ok: true, data });
}));

const optionsChainSchema = z.object({
  underlying: z.string().min(1),
  type: z.enum(['call', 'put']).optional(),
  expiry: z.string().optional(),
});

router.get('/options/chain', asyncHandler(async (req, res) => {
  const params = optionsChainSchema.parse(req.query);
  const data = await getOptionsChain(params);
  res.json({ ok: true, data });
}));

const optionsFlowSchema = z.object({
  underlying: z.string().optional(),
  min_premium: z.string().optional(),
  limit: z.string().optional(),
});

router.get('/options/flow', asyncHandler(async (req, res) => {
  const params = optionsFlowSchema.parse(req.query);
  const data = await getOptionsFlow(params);
  res.json({ ok: true, data });
}));

router.get('/usage', asyncHandler(async (_req, res) => {
  const data = await getUsage();
  res.json({ ok: true, data });
}));

router.get('/reference/:dataset', asyncHandler(async (req, res) => {
  const dataset = req.params.dataset as string;
  const query: Record<string, string> = {};
  for (const [k, v] of Object.entries(req.query)) {
    if (typeof v === 'string') query[k] = v;
  }
  const data = await getReference(dataset, query);
  res.json({ ok: true, data });
}));

// Error middleware registered AFTER all routes: Express resolves next(err)
// forward from the failing layer, so a handler placed above the routes
// would never fire (Zod 400s would surface as default-500s).
router.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
  if (err instanceof ZodError) {
    res.status(400).json({ ok: false, error: 'Invalid query parameters', status: 400 });
    return;
  }
  if (err instanceof LSEError) {
    res.status(err.status).json({ ok: false, error: err.message, status: err.status });
    return;
  }
  console.error('[LSE]', err);
  res.status(502).json({ ok: false, error: 'LSE proxy error', status: 502 });
});

export default router;
