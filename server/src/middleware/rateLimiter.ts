import type { Request, Response, NextFunction } from 'express';

const hits = new Map<string, number[]>();
const WINDOW_MS = 60_000;
const LIMIT = 50;
let lastSweep = 0;

// Drop buckets whose most recent hit has aged out, so the Map can't grow
// without bound as client IPs churn. Exported for tests.
export function sweepStale(hits: Map<string, number[]>, now: number) {
  for (const [key, timestamps] of hits) {
    if (!timestamps.length || now - timestamps[timestamps.length - 1] >= WINDOW_MS) {
      hits.delete(key);
    }
  }
}

export function rateLimiter(req: Request, res: Response, next: NextFunction) {
  // Playwright runs share one IP and would exhaust the limit in seconds;
  // the suite opts in via NODE_ENV=test on the webServer.
  if (process.env.NODE_ENV === 'test') return next();

  // req.ip is derived from the socket + trusted proxy hops (see
  // app.set('trust proxy', 1) in index.ts) — never a client-spoofable header.
  const ip = req.ip || 'unknown';
  const now = Date.now();
  if (now - lastSweep >= WINDOW_MS) {
    lastSweep = now;
    sweepStale(hits, now);
  }
  const timestamps = hits.get(ip) || [];

  const recent = timestamps.filter((t) => now - t < WINDOW_MS);

  if (recent.length >= LIMIT) {
    res.setHeader('Retry-After', String(Math.ceil((recent[0] + WINDOW_MS - now) / 1000)));
    res.status(429).json({ ok: false, error: 'Rate limit exceeded', status: 429 });
    return;
  }

  recent.push(now);
  hits.set(ip, recent);

  next();
}
