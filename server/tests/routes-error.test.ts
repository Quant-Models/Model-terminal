import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import express from 'express';
import type { Server } from 'node:http';
import modelsRouter from '../src/routes/models.js';
import stocksRouter from '../src/routes/stocks.js';

// Regression for #26: error middleware registered BEFORE routes never fires
// (Express resolves next(err) forward from the failing layer), so Zod errors
// escaped as default-500 HTML. These must now return the JSON 400 envelope.
describe('route error middleware ordering', () => {
  let server: Server;
  let base: string;

  beforeAll(async () => {
    const app = express();
    app.use(express.json());
    app.use('/models', modelsRouter);
    app.use('/stocks', stocksRouter);
    await new Promise<void>((resolve) => {
      server = app.listen(0, resolve);
    });
    const address = server.address();
    if (typeof address === 'object' && address) base = `http://127.0.0.1:${address.port}`;
  });

  afterAll(() => new Promise<void>((resolve) => server?.close(() => resolve())));

  it('POST /models/execute with an invalid body returns 400 JSON, not 500', async () => {
    const res = await fetch(`${base}/models/execute`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ params: {} }),
    });
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.ok).toBe(false);
    expect(body.status).toBe(400);
  });

  it('GET /stocks/quote without required params returns 400 JSON, not 500', async () => {
    const res = await fetch(`${base}/stocks/quote`);
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.ok).toBe(false);
    expect(body.status).toBe(400);
  });

  it('valid requests still succeed past the error middleware', async () => {
    const res = await fetch(`${base}/models/executors`);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.ok).toBe(true);
  });
});
