// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { crossCheckModel, isCrossCheckable } from '../lib/serverCrossCheck';
import { runModelSync } from '../modelRunner';
import { ServerCrossCheckBadge } from '../components/ServerCrossCheckBadge';

const BSM_PARAMS = { S0: 100, K: 100, T: 1, r: 0.05, sigma: 0.2 };
const HESTON_PARAMS = {
  S0: 100, K: 100, T: 1, r: 0.05, v0: 0.04, kappa: 2,
  theta: 0.04, sigma_v: 0.3, rho: -0.7,
};

/** Minimal Response stand-in - these paths only read `ok` and `json()`. */
function json(body: unknown, ok = true, status = 200): Response {
  return { ok, status, json: async () => body } as unknown as Response;
}

/** What the canonical client runner reports, so a parity stub can echo it. */
function clientBSMCall(): number {
  const outcome = runModelSync('BLACK_SCHOLES', BSM_PARAMS);
  if (outcome.status !== 'SUCCESS' || !outcome.result) {
    throw new Error(`client runner failed: ${outcome.errors.join('; ')}`);
  }
  return Number(outcome.result.metrics.call);
}

function expressEnvelope(data: Record<string, unknown>): Response {
  return json({
    ok: true,
    data: { success: true, mode: 'real', data, errors: [], warnings: [] },
  });
}

interface Stubs {
  express?: () => Response | Promise<Response>;
  fastapi?: () => Response | Promise<Response>;
}

function stubFetch(stubs: Stubs = {}) {
  const mock = vi.fn(async (input: unknown) => {
    const url = String(input);
    if (url.includes('/models/execute')) {
      return stubs.express ? stubs.express() : expressEnvelope({ call: clientBSMCall() });
    }
    if (url.includes('/api/bs') || url.includes('/api/heston')) {
      return stubs.fastapi ? stubs.fastapi() : json({ C: clientBSMCall(), P: 0 });
    }
    return json({ ok: false, error: `unexpected url ${url}` }, false, 404);
  });
  vi.stubGlobal('fetch', mock);
  return mock;
}

const callBody = (mock: ReturnType<typeof stubFetch>, needle: string): Record<string, unknown> | null => {
  const call = mock.mock.calls.find((c) => String(c[0]).includes(needle));
  if (!call) return null;
  const init = (call as unknown as [unknown, RequestInit | undefined])[1];
  return JSON.parse(String(init?.body)) as Record<string, unknown>;
};

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('crossCheckModel (#4)', () => {
  it('posts to the Express executor with server-shaped params and reports MATCH', async () => {
    const mock = stubFetch();

    const report = await crossCheckModel('BLACK_SCHOLES', BSM_PARAMS);

    expect(report).not.toBeNull();
    expect(report!.status).toBe('MATCH');
    expect(report!.server.value).toBe(report!.client);
    expect(report!.fastApi.value).toBe(report!.client);
    expect(report!.answered).toBe(2);

    const exec = callBody(mock, '/models/execute');
    expect(exec).toMatchObject({ modelId: 'BLACK_SCHOLES' });
    // The Express bsm executor reads `S`, not the client runner's `S0`.
    expect(exec!.params).toEqual({ S: 100, K: 100, T: 1, r: 0.05, sigma: 0.2 });
  });

  it('calls a FastAPI data endpoint with the Python port param names', async () => {
    const mock = stubFetch();

    await crossCheckModel('HESTON', HESTON_PARAMS);

    expect(callBody(mock, '/api/bs')).toBeNull();

    const body = callBody(mock, '/api/heston');
    expect(body).toMatchObject({ S0: 100, K: 100, sigv: 0.3, opt: 'call' });
    expect(body!.sigma_v).toBeUndefined();
  });

  it('flags DEVIATION when the server leg disagrees with the client', async () => {
    stubFetch({
      express: () => expressEnvelope({ call: clientBSMCall() + 5 }),
      fastapi: () => json({ C: clientBSMCall(), P: 0 }),
    });

    const report = await crossCheckModel('BLACK_SCHOLES', BSM_PARAMS);

    expect(report!.status).toBe('DEVIATION');
    expect(report!.maxRelDiff).toBeGreaterThan(0);
  });

  it('degrades to UNAVAILABLE rather than throwing when every server leg fails', async () => {
    stubFetch({
      express: () => Promise.reject(new TypeError('fetch failed')),
      fastapi: () => Promise.reject(new TypeError('fetch failed')),
    });

    const report = await crossCheckModel('BLACK_SCHOLES', BSM_PARAMS);

    expect(report!.status).toBe('UNAVAILABLE');
    expect(report!.answered).toBe(0);
    expect(report!.server.reason).toContain('fetch failed');
    expect(report!.client).toBe(clientBSMCall());
  });

  it('returns null instead of faking a verdict for models without a mapping', async () => {
    stubFetch();
    expect(isCrossCheckable('KALMAN_FILTER')).toBe(false);
    await expect(crossCheckModel('KALMAN_FILTER', {})).resolves.toBeNull();
  });

  it('throws only when the canonical client run fails', async () => {
    stubFetch();
    await expect(
      crossCheckModel('BLACK_SCHOLES', { ...BSM_PARAMS, S0: -1 }),
    ).rejects.toThrow(/Client run failed/);
  });
});

describe('ServerCrossCheckBadge (caller-side wiring, #4)', () => {
  it('invokes server execution and surfaces the verdict in the workspace', async () => {
    const mock = stubFetch();

    render(<ServerCrossCheckBadge modelId="BLACK_SCHOLES" params={BSM_PARAMS} />);

    // Debounced cross-check must actually reach both backends.
    await waitFor(
      () => expect(screen.getByText('SERVER PARITY')).toBeTruthy(),
      { timeout: 4000 },
    );

    expect(callBody(mock, '/models/execute')).toBeTruthy();
    expect(callBody(mock, '/api/bs')).toBeTruthy();
  });

  it('shows a deviation state instead of hiding a server/client disagreement', async () => {
    stubFetch({
      express: () => expressEnvelope({ call: clientBSMCall() + 5 }),
      fastapi: () => json({ C: clientBSMCall() + 5, P: 0 }),
    });

    render(<ServerCrossCheckBadge modelId="BLACK_SCHOLES" params={BSM_PARAMS} />);

    await waitFor(
      () => expect(screen.getByText('SERVER DEVIATION')).toBeTruthy(),
      { timeout: 4000 },
    );
  });
});
