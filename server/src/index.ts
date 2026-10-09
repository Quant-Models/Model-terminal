import express from 'express';
import cors from 'cors';
import { createServer } from 'http';
import { Server as SocketIOServer } from 'socket.io';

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

import { initClientHub } from './ws/clientHub.js';

const app = express();
const httpServer = createServer(app);

// Deployed directly behind Render's proxy (render.yaml) — 1 hop, so req.ip is
// the real client. Never more hops than this or rate-limit keys get spoofable.
app.set('trust proxy', 1);

// Global middleware
app.use(cors({ origin: env.CORS_ORIGIN.split(','), credentials: true }));
app.use(express.json());
app.use(rateLimiter);
app.use(authMiddleware);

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
  await initSchema();

  const io = new SocketIOServer(httpServer, {
    cors: { origin: env.CORS_ORIGIN.split(','), credentials: true },
  });

  initClientHub(io);

  httpServer.listen(env.PORT, () => {
    console.log(`[Model Terminal Server] Running on http://localhost:${env.PORT}`);
    console.log(`[Model Terminal Server] Environment: ${env.NODE_ENV}`);
    console.log(`[Model Terminal Server] CORS origin: ${env.CORS_ORIGIN}`);
    console.log(`[Model Terminal Server] WebSocket ready`);
  });

  // Graceful shutdown
  const shutdown = async () => {
    console.log('\n[Model Terminal Server] Shutting down...');
    io.close();
    httpServer.close();
    const { db } = await import('./db.js');
    await db.close();
    process.exit(0);
  };

  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
}

start().catch((err) => {
  console.error('[Model Terminal Server] Fatal:', err);
  process.exit(1);
});
