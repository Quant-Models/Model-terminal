// ============================================================================
// Black-76 — European futures/options pricing model
// ============================================================================

import { normCdf, normPdf } from './gauss.js';

export interface Black76Params {
  F: number;     // forward/futures price
  K: number;     // strike price
  T: number;     // time to maturity (years)
  r: number;     // risk-free rate (decimal)
  sigma: number; // volatility (decimal)
}

export interface Black76Result {
  call: number;
  put: number;
  deltaCall: number;
  deltaPut: number;
  gamma: number;
  vega: number;
  thetaCall: number;
  thetaPut: number;
  d1: number;
  d2: number;
}

export function black76(params: Black76Params): Black76Result {
  const { F, K, T, r, sigma } = params;

  if (T <= 0 || sigma <= 0 || F <= 0 || K <= 0) {
    return {
      call: Math.max(0, F - K), put: Math.max(0, K - F),
      deltaCall: 0, deltaPut: 0, gamma: 0, vega: 0,
      thetaCall: 0, thetaPut: 0, d1: 0, d2: 0,
    };
  }

  const sqrtT = Math.sqrt(T);
  const expRT = Math.exp(-r * T);
  const d1 = (Math.log(F / K) + 0.5 * sigma * sigma * T) / (sigma * sqrtT);
  const d2 = d1 - sigma * sqrtT;

  const Nd1 = normCdf(d1);
  const Nd2 = normCdf(d2);
  const Nnd1 = normCdf(-d1);
  const Nnd2 = normCdf(-d2);
  const nd1 = normPdf(d1);

  const call = expRT * (F * Nd1 - K * Nd2);
  const put = expRT * (K * Nnd2 - F * Nnd1);

  const deltaCall = expRT * Nd1;
  const deltaPut = expRT * (Nd1 - 1);
  const gamma = expRT * nd1 / (F * sigma * sqrtT);
  const vega = expRT * F * nd1 * sqrtT / 100;
  const thetaCall = (expRT * (-F * nd1 * sigma / (2 * sqrtT) - r * F * Nd1 + r * K * Nd2)) / 365;
  const thetaPut = (expRT * (-F * nd1 * sigma / (2 * sqrtT) + r * F * Nnd1 - r * K * Nnd2)) / 365;

  return { call, put, deltaCall, deltaPut, gamma, vega, thetaCall, thetaPut, d1, d2 };
}

export function validateBlack76Params(params: Record<string, unknown>): string[] {
  const errors: string[] = [];
  const F = Number(params.F);
  const K = Number(params.K);
  const T = Number(params.T);
  const sigma = Number(params.sigma);

  if (!F || F <= 0) errors.push('F (forward price) must be > 0');
  if (!K || K <= 0) errors.push('K (strike) must be > 0');
  if (!T || T <= 0) errors.push('T (time to maturity) must be > 0');
  if (!sigma || sigma <= 0) errors.push('sigma (volatility) must be > 0');

  return errors;
}
