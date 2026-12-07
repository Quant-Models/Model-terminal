import express from 'express';
import cors from 'cors';
import { createServer } from 'http';

import { env } from './config.js';
import { initSchema } from './schema.js';
import { authMiddleware } from './middleware/auth.js';
import { rateLimiter } from './middleware/rateLimiter.js';
import { errorHandler } from './middleware/errorHandler.js';

import healthRoutes from './routes/health.js';
import lseRoutes from './routes/lse.js';
import authRoutes from './routes/auth.js';
import modelRoutes from './routes/models.js';
import cryptoRoutes from './routes/crypto.js';
import instrumentRoutes from './routes/instruments.js';
import stockRoutes from './routes/stocks.js';
import portfolioRoutes from './routes/portfolio.js';

const app = express();
let schemaReady: Promise<void> | undefined;

function ensureSchema(): Promise<void> {
  schemaReady ??= initSchema().catch((error: unknown) => {
    schemaReady = undefined;
    throw error;
  });
  return schemaReady;
}

// Deployed directly behind Render's proxy (render.yaml) — 1 hop, so req.ip is
// the real client. Never more hops than this or rate-limit keys get spoofable.
app.set('trust proxy', 1);

// Global middleware
app.use(cors({ origin: env.CORS_ORIGIN.split(','), credentials: true }));
app.use(express.json());
app.use(rateLimiter);
app.use(authMiddleware);
app.use((_req, _res, next) => {
  void ensureSchema().then(() => next(), next);
});

// Routes
app.use('/', healthRoutes);
app.use('/lse', lseRoutes);
app.use('/auth', authRoutes);
app.use('/models', modelRoutes);
app.use('/crypto', cryptoRoutes);
app.use('/instruments', instrumentRoutes);
app.use('/stocks', stockRoutes);
app.use('/portfolios', portfolioRoutes);

// 404
app.use((_req, res) => {
  res.status(404).json({ ok: false, error: 'Not found', status: 404 });
});

// Error handler (must be last)
app.use(errorHandler);

// Initialize DB and start server
async function start() {
  await ensureSchema();
  const httpServer = createServer(app);

  httpServer.listen(env.PORT, () => {
    console.log(`[Model Terminal Server] Running on http://localhost:${env.PORT}`);
    console.log(`[Model Terminal Server] Environment: ${env.NODE_ENV}`);
    console.log(`[Model Terminal Server] CORS origin: ${env.CORS_ORIGIN}`);
  });

  // Graceful shutdown
  const shutdown = async () => {
    console.log('\n[Model Terminal Server] Shutting down...');
    httpServer.close();
    const { db } = await import('./db.js');
    await db.close();
    process.exit(0);
  };

  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
}

if (process.env.VERCEL !== '1') {
  start().catch((err) => {
    console.error('[Model Terminal Server] Fatal:', err);
    process.exit(1);
  });
}

export default app;
