import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Request, Response } from 'express';
import { rateLimiter, sweepStale } from '../src/middleware/rateLimiter.js';

function mockRes() {
  const res = {
    headers: {} as Record<string, string>,
    statusCode: 0,
    body: undefined as unknown,
    setHeader(k: string, v: string) {
      this.headers[k] = v;
      return this;
    },
    status(code: number) {
      this.statusCode = code;
      return this;
    },
    json(payload: unknown) {
      this.body = payload;
      return this;
    },
  };
  return res as typeof res & Response;
}

function mockReq(ip: string, headers: Record<string, string> = {}) {
  return { ip, headers } as Request;
}

describe('rateLimiter', () => {
  const savedNodeEnv = process.env.NODE_ENV;

  beforeAll(() => {
    // The middleware self-skips under NODE_ENV=test (Playwright opt-out).
    delete process.env.NODE_ENV;
  });

  afterAll(() => {
    process.env.NODE_ENV = savedNodeEnv;
  });

  it('429s the 51st request within the window from one IP', () => {
    let passed = 0;
    for (let i = 0; i < 50; i++) {
      const r = mockRes();
      rateLimiter(mockReq('10.0.0.1'), r, () => passed++);
      expect(r.statusCode).toBe(0);
    }
    expect(passed).toBe(50);

    const blocked = mockRes();
    let nextCalled = false;
    rateLimiter(mockReq('10.0.0.1'), blocked, () => {
      nextCalled = true;
    });
    expect(nextCalled).toBe(false);
    expect(blocked.statusCode).toBe(429);
    expect(blocked.headers['Retry-After']).toBeDefined();
    expect(blocked.body).toMatchObject({ ok: false, status: 429 });
  });

  it('keys on req.ip — a spoofed x-forwarded-for header gets no separate bucket', () => {
    const r = mockRes();
    let passed = false;
    // Same spoofed header as the blocked IP above, different req.ip.
    rateLimiter(
      mockReq('10.0.0.2', { 'x-forwarded-for': '10.0.0.1' }),
      r,
      () => {
        passed = true;
      },
    );
    expect(passed).toBe(true);
    expect(r.statusCode).toBe(0);
  });

  it('sweepStale removes expired buckets and keeps fresh ones', () => {
    const now = Date.now();
    const hits = new Map<string, number[]>([
      ['stale', [now - 120_000]],
      ['fresh', [now - 30_000]],
      ['empty', []],
    ]);
    sweepStale(hits, now);
    expect(hits.has('stale')).toBe(false);
    expect(hits.has('empty')).toBe(false);
    expect(hits.has('fresh')).toBe(true);
  });
});
