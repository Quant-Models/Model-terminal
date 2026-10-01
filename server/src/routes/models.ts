// ============================================================================
// Model Routes — Server-side model execution + metadata
// ============================================================================

import { Router, type Request, type Response, type NextFunction } from 'express';
import { z } from 'zod';
import { executeModel, hasExecutor, listExecutors } from '../services/modelRunner.js';

const router = Router();

function asyncHandler(fn: (req: Request, res: Response) => Promise<void>) {
  return (req: Request, res: Response, next: NextFunction) => {
    fn(req, res).catch(next);
  };
}

// ── POST /models/execute ──────────────────────────────────────────────────

const executeSchema = z.object({
  modelId: z.string().min(1),
  params: z.record(z.unknown()),
});

router.post('/execute', asyncHandler(async (req, res) => {
  const { modelId, params } = executeSchema.parse(req.body);
  const result = executeModel(modelId, params);
  res.json({ ok: result.success, data: result });
}));

// ── GET /models/executors — list available server-side executors ──────────

router.get('/executors', (_req, res) => {
  const executors = listExecutors();
  res.json({
    ok: true,
    data: executors.map((id) => ({
      modelId: id,
      hasExecutor: true,
    })),
  });
});

// ── GET /models/:modelId/check — check if server executor exists ──────────

router.get('/:modelId/check', (req, res) => {
  const modelId = req.params.modelId;
  res.json({
    ok: true,
    data: { modelId, hasExecutor: hasExecutor(modelId) },
  });
});

// Error middleware registered AFTER all routes: Express resolves next(err)
// forward from the failing layer, so a handler placed above the routes
// would never fire (Zod 400s would surface as default-500s).
router.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
  if (err instanceof z.ZodError) {
    res.status(400).json({ ok: false, error: 'Invalid request body', status: 400 });
    return;
  }
  console.error('[Models]', err);
  res.status(500).json({ ok: false, error: 'Internal error', status: 500 });
});

export default router;
