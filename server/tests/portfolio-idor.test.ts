import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import express from 'express';
import type { Server } from 'node:http';

// Regression for #25 (IDOR): every portfolio-scoped read/write must be gated
// on user_id. Non-owners get 404, and cross-user deletes must not touch data.
const dir = mkdtempSync(join(tmpdir(), 'mt-idor-'));
process.env.TURSO_DATABASE_URL = `file:${join(dir, 'test.db').replace(/\\/g, '/')}`;

describe('portfolio ownership (IDOR)', () => {
  let server: Server;
  let base: string;

  const asUser = (id: string) => (path: string, init?: RequestInit) =>
    fetch(`${base}${path}`, {
      ...init,
      headers: {
        'content-type': 'application/json',
        'x-test-user': id,
        ...(init?.headers ?? {}),
      },
    });

  beforeAll(async () => {
    const { initSchema } = await import('../src/schema.js');
    const { db } = await import('../src/db.js');
    const portfolioRouter = (await import('../src/routes/portfolio.js')).default;
    await initSchema();

    for (const [id, email] of [['userA', 'a@test'], ['userB', 'b@test']] as const) {
      await db.execute({
        sql: 'INSERT INTO users (id, email, password_hash, name, created_at) VALUES (?, ?, ?, ?, ?)',
        args: [id, email, 'x', id, '2026-01-01'],
      });
    }
    await db.execute({
      sql: `INSERT INTO portfolios (id, user_id, name, description, created_at, updated_at)
            VALUES ('ownA', 'userA', 'A portfolio', '', '2026-01-01', '2026-01-01')`,
      args: [],
    });
    await db.execute({
      sql: `INSERT INTO portfolio_holdings (id, portfolio_id, symbol, name, asset_class, quantity, avg_cost_basis, current_price, created_at, updated_at)
            VALUES ('holdA', 'ownA', 'AAPL', 'Apple', 'stock', 10, 100, 100, '2026-01-01', '2026-01-01')`,
      args: [],
    });

    const app = express();
    app.use(express.json());
    // Stand-in for authMiddleware: tests pick the acting user via a header.
    app.use((req, _res, next) => {
      req.user = { id: String(req.headers['x-test-user'] ?? 'anon'), email: 'x@test' };
      next();
    });
    app.use('/portfolios', portfolioRouter);
    await new Promise<void>((resolve) => {
      server = app.listen(0, resolve);
    });
    const address = server.address();
    if (typeof address === 'object' && address) base = `http://127.0.0.1:${address.port}`;
  });

  afterAll(async () => {
    if (server) await new Promise<void>((resolve) => server.close(() => resolve()));
    // libsql may still hold the file on Windows — temp dir, best-effort cleanup.
    try { rmSync(dir, { recursive: true, force: true }); } catch { /* ignore */ }
  });

  it('owner can read their own metrics', async () => {
    const res = await asUser('userA')('/portfolios/ownA/metrics');
    expect(res.status).toBe(200);
  });

  it('non-owner gets 404 on metrics', async () => {
    const res = await asUser('userB')('/portfolios/ownA/metrics');
    expect(res.status).toBe(404);
  });

  it('non-owner delete is rejected and leaves holdings intact', async () => {
    const res = await asUser('userB')('/portfolios/ownA', { method: 'DELETE' });
    expect(res.status).toBe(404);

    const { db } = await import('../src/db.js');
    const rows = await db.execute({ sql: 'SELECT id FROM portfolio_holdings WHERE portfolio_id = ?', args: ['ownA'] });
    expect(rows.rows).toHaveLength(1);
    const pf = await db.execute({ sql: 'SELECT id FROM portfolios WHERE id = ?', args: ['ownA'] });
    expect(pf.rows).toHaveLength(1);
  });

  it('non-owner cannot add or delete holdings', async () => {
    const add = await asUser('userB')('/portfolios/ownA/holdings', {
      method: 'POST',
      body: JSON.stringify({ symbol: 'MSFT', name: 'Microsoft', quantity: 1, avgCostBasis: 100 }),
    });
    expect(add.status).toBe(404);

    const del = await asUser('userB')('/portfolios/ownA/holdings/holdA', { method: 'DELETE' });
    expect(del.status).toBe(404);

    const { db } = await import('../src/db.js');
    const rows = await db.execute({ sql: 'SELECT id FROM portfolio_holdings WHERE id = ?', args: ['holdA'] });
    expect(rows.rows).toHaveLength(1);
  });

  it('owner can still delete their own portfolio', async () => {
    const res = await asUser('userA')('/portfolios/ownA', { method: 'DELETE' });
    expect(res.status).toBe(200);
    const { db } = await import('../src/db.js');
    const rows = await db.execute({ sql: 'SELECT id FROM portfolios WHERE id = ?', args: ['ownA'] });
    expect(rows.rows).toHaveLength(0);
  });
});
