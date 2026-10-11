// ============================================================================
// Server cross-check (issue #4)
//
// Runs a model on the canonical client runner and on the Express /models/execute
// executors, then compares the same scalar across implementations. Models whose
// math also exists in FastAPI are checked against that leg too, so a divergence
// between the TypeScript and Python ports surfaces instead of hiding.
//
// The result is a parity signal, not a source of truth: `modelRunner` stays the
// canonical path and the server legs never feed a workspace's output.
//
// Only two of the six Express executors are cross-checkable. The others would
// compare different quantities and report false deviations, so they are left
// out deliberately:
//   HESTON_NANDI   registered as `mode: 'demo'` and re-runs plain Heston with
//                  v0/kappa/theta/sigma_v/rho; the client takes the actual
//                  GARCH params omega/alpha/beta/gamma. Different model.
//   NELSON_SIEGEL  `tau` means max maturity on the client and the decay factor
//                  on the server; client `lambda` is the decay. Same key,
//                  different meaning. Results are arrays vs a scalar level.
//   BLACK_CAP_FLOOR  the client prices a tenor-scaled caplet; the server prices
//                  a plain Black-76 option on the forward. Not the same value.
//   MERTON_CREDIT  the workspace computes inline and never routes through the
//                  client runner, so there is nothing to compare against.
// ============================================================================

import { runModelSync } from '../modelRunner';
import {
  executeServerModel,
  executeFastApiBlackScholes,
  executeFastApiHeston,
} from './api';

export type CrossCheckStatus = 'MATCH' | 'DEVIATION' | 'UNAVAILABLE';

export interface CrossCheckLeg {
  /** Comparable scalar, or null when the leg did not produce one. */
  value: number | null;
  /** Why the leg produced no value (network failure, unsuccessful run, ...). */
  reason?: string;
}

export interface CrossCheckReport {
  modelId: string;
  status: CrossCheckStatus;
  /** Comparable scalar from the canonical client runner. */
  client: number;
  /** Express `POST /models/execute` leg. */
  server: CrossCheckLeg;
  /** FastAPI `/api/*` leg; `reason` explains its absence when not applicable. */
  fastApi: CrossCheckLeg;
  /** Largest relative deviation between the client and any leg that answered. */
  maxRelDiff: number | null;
  /** How many legs produced a value (out of server + fastApi). */
  answered: number;
}

interface CrossCheckSpec {
  /** Id the Express executor is registered under. */
  expressId: string;
  /** Client-runner params -> Express executor params. */
  toServerParams: (p: Record<string, number>) => Record<string, unknown>;
  /** Client-runner params -> a FastAPI call returning its call price. */
  toFastApi?: (p: Record<string, number>) => Promise<{ C: number }>;
  /** Which client metric is comparable against the other legs. */
  clientValue: (metrics: Record<string, unknown>) => number;
  /** Which field of the Express executor's data payload is comparable. */
  serverValue: (data: Record<string, unknown>) => number;
  /** Client metrics are rounded to 4dp, so a match also allows this floor. */
  absTol: number;
  /** Relative tolerance. Heston uses different Fourier grids per port. */
  relTol: number;
}

const SPECS: Record<string, CrossCheckSpec> = {
  BLACK_SCHOLES: {
    expressId: 'BLACK_SCHOLES',
    // The Express bsm executor reads `S`; the client runner reads `S0`.
    toServerParams: (p) => ({ S: p.S0, K: p.K, T: p.T, r: p.r, sigma: p.sigma }),
    toFastApi: (p) =>
      executeFastApiBlackScholes({ S0: p.S0, K: p.K, T: p.T, r: p.r, sig: p.sigma }),
    clientValue: (m) => Number(m.call),
    serverValue: (d) => Number(d.call),
    absTol: 1e-4,
    relTol: 1e-6,
  },
  HESTON: {
    expressId: 'HESTON',
    // Client and Express Heston share parameter names.
    toServerParams: (p) => ({ ...p }),
    toFastApi: (p) =>
      executeFastApiHeston({
        S0: p.S0,
        K: p.K,
        T: p.T,
        r: p.r,
        v0: p.v0,
        kappa: p.kappa,
        theta: p.theta,
        sigv: p.sigma_v,
        rho: p.rho,
      }),
    // The Heston runner reports the call price under `primary`.
    clientValue: (m) => Number(m.primary),
    serverValue: (d) => Number(d.call),
    // Both sides are Carr-Madan invocations on independent grids.
    absTol: 1e-3,
    relTol: 1e-4,
  },
};

/** Models with a verified cross-check mapping (param names, metric field, tolerance). */
export function isCrossCheckable(modelId: string): boolean {
  return Object.hasOwn(SPECS, modelId);
}

async function runLeg(fn: () => Promise<number>): Promise<CrossCheckLeg> {
  try {
    const value = await fn();
    return Number.isFinite(value)
      ? { value }
      : { value: null, reason: 'non-finite result' };
  } catch (err) {
    return { value: null, reason: err instanceof Error ? err.message : String(err) };
  }
}

function deviation(client: number, other: number): number {
  return Math.abs(client - other) / Math.max(Math.abs(client), 1e-12);
}

/** Matches when |client - other| stays within either the absolute or relative bound. */
function exceedsTolerance(
  client: number,
  other: number,
  absTol: number,
  relTol: number,
): boolean {
  const absDiff = Math.abs(client - other);
  return absDiff > absTol && deviation(client, other) > relTol;
}

/**
 * Runs `clientParams` through the client runner and the server legs, returning
 * the parity verdict. Throws only when the canonical client run itself fails -
 * server legs degrade to `{ value: null }` and never surface as an exception.
 *
 * Returns null for models with no cross-check mapping.
 */
export async function crossCheckModel(
  modelId: string,
  clientParams: Record<string, number>,
): Promise<CrossCheckReport | null> {
  const spec = SPECS[modelId];
  if (!spec) return null;

  const outcome = runModelSync(modelId, clientParams);
  if (outcome.status !== 'SUCCESS' || !outcome.result) {
    throw new Error(
      `Client run failed: ${outcome.errors.join('; ') || outcome.status}`,
    );
  }
  const client = spec.clientValue(outcome.result.metrics);
  if (!Number.isFinite(client)) {
    throw new Error('Client run produced a non-finite comparable value');
  }

  const server = await runLeg(async () => {
    const res = await executeServerModel(
      spec.expressId,
      spec.toServerParams(clientParams),
    );
    if (!res.success) {
      throw new Error(res.errors.map((e) => e.message).join('; ') || 'unsuccessful');
    }
    if (res.data === null || typeof res.data !== 'object') {
      throw new Error('server returned no result payload');
    }
    return spec.serverValue(res.data as Record<string, unknown>);
  });

  const fastApi = spec.toFastApi
    ? await runLeg(async () => (await spec.toFastApi!(clientParams)).C)
    : { value: null, reason: 'no FastAPI twin for this model' };

  const legs: CrossCheckLeg[] = [server, fastApi];

  let status: CrossCheckStatus;
  const answered = legs.filter((leg) => leg.value !== null);
  if (answered.length === 0) {
    status = 'UNAVAILABLE';
  } else if (
    answered.some((leg) =>
      exceedsTolerance(client, leg.value!, spec.absTol, spec.relTol),
    )
  ) {
    status = 'DEVIATION';
  } else {
    status = 'MATCH';
  }

  const diffs = answered.map((leg) => deviation(client, leg.value!));

  return {
    modelId,
    status,
    client,
    server,
    fastApi,
    maxRelDiff: diffs.length ? Math.max(...diffs) : null,
    answered: answered.length,
  };
}
