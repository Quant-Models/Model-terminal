import { Router } from 'express';

const router = Router();

router.post('/execute', async (req, res) => {
  const { modelId } = req.body;

  res.status(501).json({
    ok: false,
    error: `Server-side execution for ${modelId} not yet implemented. Use client-side mode.`,
    status: 501,
  });
});

export default router;
