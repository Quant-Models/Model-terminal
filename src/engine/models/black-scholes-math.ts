// ============================================================================
// Black-Scholes — Pure Math (engine model)
//
// Side-effect-free analytical pricing routines, intentionally separated from
// React rendering logic so they are trivially unit-testable. The numeric core
// lives in src/math/bsm.ts (the single source of truth, validated against
// published benchmarks); this module is the typed engine-facing boundary.
// ============================================================================

import { bsmGreeks, bsmPrice } from '../../math/bsm';

export interface BSParams {
  /** Spot price of the underlying. */
  S: number;
  /** Strike price. */
  K: number;
  /** Continuously compounded risk-free rate. */
  r: number;
  /** Annualized volatility (decimal). */
  sigma: number;
  /** Time to expiration in years. */
  T: number;
}

export interface BSGreeks {
  deltaCall: number;
  deltaPut: number;
  gamma: number;
  thetaCall: number;
  thetaPut: number;
  vega: number;
  rhoCall: number;
  rhoPut: number;
  d1: number;
  d2: number;
}

export interface BSResult {
  call: number;
  put: number;
  greeks: BSGreeks;
}

/**
 * Analytical Black-Scholes valuation (call + put + Greeks) for a single
 * parameter set. Assumes S, K, sigma > 0 and T >= 0; the caller (runner
 * validation) is responsible for rejecting out-of-domain inputs.
 */
export function calculateBlackScholes(params: BSParams): BSResult {
  const { S, K, r, sigma, T } = params;
  const greeks = bsmGreeks(S, K, T, r, sigma);
  return {
    call: greeks.call,
    put: greeks.put,
    greeks,
  };
}

/**
 * Convenience pricing over a spot grid (used for the visualization series).
 * Returns call/put curves across strikes relative to the reference spot.
 */
export function blackScholesSmile(
  S: number,
  K: number,
  r: number,
  sigma: number,
  T: number,
  points = 11,
): { strikes: number[]; callPrices: number[]; putPrices: number[] } {
  const strikes: number[] = [];
  const callPrices: number[] = [];
  const putPrices: number[] = [];
  for (let i = 0; i < points; i++) {
    const s = S * (0.7 + i * (0.6 / (points - 1)));
    strikes.push(Math.round(s * 100) / 100);
    callPrices.push(bsmPrice(s, K, T, r, sigma, true));
    putPrices.push(bsmPrice(s, K, T, r, sigma, false));
  }
  return { strikes, callPrices, putPrices };
}
