import type { Request, Response, NextFunction } from 'express';

const hits = new Map<string, number[]>();
const WINDOW_MS = 60_000;
const LIMIT = 50;

export function rateLimiter(req: Request, res: Response, next: NextFunction) {
  // Playwright runs share one IP and would exhaust the limit in seconds;
  // the suite opts in via NODE_ENV=test on the webServer.
  if (process.env.NODE_ENV === 'test') return next();

  const ip = (req.headers['x-forwarded-for'] as string) || req.headers['x-real-ip'] as string || 'unknown';
  const now = Date.now();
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
