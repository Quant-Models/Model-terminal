import { describe, it, expect, vi, afterEach } from 'vitest';
import { checkBackendHealth } from '../lib/api';

const EXPRESS = 'http://localhost:3001/health';
const FASTAPI = 'http://localhost:8000/api/health';

/** Minimal Response stand-in — the probe only reads `ok` and `json()`. */
function json(body: unknown, ok = true, status = 200): Response {
  return { ok, status, json: async () => body } as unknown as Response;
}

/** Routes fetch by URL: handlers keyed on '/health' vs '/api/health'. */
function stubFetch(handlers: {
  express: () => Promise<Response> | Response;
  fastapi: () => Promise<Response> | Response;
}) {
  const mock = vi.fn(async (input: unknown) => {
    const url = String(input);
    return url.includes('/api/health') ? handlers.fastapi() : handlers.express();
  });
  vi.stubGlobal('fetch', mock);
  return mock;
}

describe('checkBackendHealth', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it('is ok when both backends are healthy', async () => {
    stubFetch({
      express: () => json({ ok: true, status: 'healthy' }),
      fastapi: () => json({ status: 'ok' }),
    });
    await expect(checkBackendHealth(4000, { requireFastApi: true })).resolves.toEqual({ ok: true, failed: [] });
  });

  it('skips the FastAPI probe when it is not configured (#28)', async () => {
    const mock = stubFetch({
      express: () => json({ ok: true }),
      fastapi: () => json({ status: 'error' }),
    });
    const res = await checkBackendHealth();
    expect(res).toEqual({ ok: true, failed: [] });
    const fastApiCalls = mock.mock.calls.filter((c) => String(c[0]).includes('/api/health'));
    expect(fastApiCalls).toHaveLength(0);
  });

  it('reports the Express backend when it is unreachable', async () => {
    stubFetch({
      express: () => Promise.reject(new TypeError('fetch failed')),
      fastapi: () => json({ status: 'ok' }),
    });
    const res = await checkBackendHealth();
    expect(res.ok).toBe(false);
    expect(res.failed).toEqual([`${EXPRESS} → unreachable`]);
  });

  it('reports the FastAPI backend when its payload is unhealthy', async () => {
    stubFetch({
      express: () => json({ ok: true }),
      fastapi: () => json({ status: 'error' }),
    });
    const res = await checkBackendHealth(4000, { requireFastApi: true });
    expect(res.ok).toBe(false);
    expect(res.failed).toEqual([`${FASTAPI} → unhealthy response`]);
  });

  it('reports non-2xx responses with their HTTP status', async () => {
    stubFetch({
      express: () => json({}, false, 503),
      fastapi: () => json({ status: 'ok' }),
    });
    const res = await checkBackendHealth();
    expect(res.ok).toBe(false);
    expect(res.failed).toEqual([`${EXPRESS} → HTTP 503`]);
  });

  it('times out a hung backend via AbortController', async () => {
    vi.useFakeTimers();
    const hang = (_url: unknown, opts?: { signal?: AbortSignal }) =>
      new Promise<Response>((_resolve, reject) => {
        opts?.signal?.addEventListener('abort', () =>
          reject(new DOMException('Aborted', 'AbortError')),
        );
      });
    const mock = vi.fn((input: unknown, opts: { signal?: AbortSignal }) =>
      String(input).includes('/api/health')
        ? Promise.resolve(json({ status: 'ok' }))
        : hang(input, opts),
    );
    vi.stubGlobal('fetch', mock);

    const pending = checkBackendHealth(4000);
    await vi.advanceTimersByTimeAsync(4000);
    const res = await pending;
    expect(res.ok).toBe(false);
    expect(res.failed).toEqual([`${EXPRESS} → unreachable`]);
  });

  it('reports both backends when both are down', async () => {
    stubFetch({
      express: () => Promise.reject(new TypeError('fetch failed')),
      fastapi: () => Promise.reject(new TypeError('fetch failed')),
    });
    const res = await checkBackendHealth(4000, { requireFastApi: true });
    expect(res.ok).toBe(false);
    expect(res.failed).toHaveLength(2);
  });
});
