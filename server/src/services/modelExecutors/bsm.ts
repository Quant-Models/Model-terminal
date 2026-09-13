// ============================================================================
// Black-Scholes-Merton — Closed-form European option pricing + Greeks
// ============================================================================

function normCdf(x: number): number {
  const a1 = 0.254829592;
  const a2 = -0.284496736;
  const a3 = 1.421413741;
  const a4 = -1.453152027;
  const a5 = 1.061405429;
  const p = 0.3275911;
  const sign = x < 0 ? -1 : 1;
  const absX = Math.abs(x) / Math.sqrt(2);
  const t = 1.0 / (1.0 + p * absX);
  const y = 1.0 - (((((a5 * t + a4) * t) + a3) * t + a2) * t + a1) * t * Math.exp(-absX * absX);
  return 0.5 * (1.0 + sign * y);
}

function normPdf(x: number): number {
  return Math.exp(-0.5 * x * x) / Math.sqrt(2 * Math.PI);
}

export interface BSMParams {
  S: number;   // spot price
  K: number;   // strike price
  T: number;   // time to maturity (years)
  r: number;   // risk-free rate (decimal)
  sigma: number; // volatility (decimal)
}

export interface BSMResult {
  call: number;
  put: number;
  deltaCall: number;
  deltaPut: number;
  gamma: number;
  vega: number;
  thetaCall: number;
  thetaPut: number;
  rhoCall: number;
  rhoPut: number;
  d1: number;
  d2: number;
  intrinsicCall: number;
  intrinsicPut: number;
}

export function blackScholes(params: BSMParams): BSMResult {
  const { S, K, T, r, sigma } = params;

  if (T <= 0 || sigma <= 0 || S <= 0 || K <= 0) {
    return {
      call: Math.max(0, S - K), put: Math.max(0, K - S),
      deltaCall: S > K ? 1 : 0, deltaPut: S > K ? -1 : 0,
      gamma: 0, vega: 0, thetaCall: 0, thetaPut: 0,
      rhoCall: 0, rhoPut: 0, d1: 0, d2: 0,
      intrinsicCall: Math.max(0, S - K), intrinsicPut: Math.max(0, K - S),
    };
  }

  const sqrtT = Math.sqrt(T);
  const d1 = (Math.log(S / K) + (r + 0.5 * sigma * sigma) * T) / (sigma * sqrtT);
  const d2 = d1 - sigma * sqrtT;

  const Nd1 = normCdf(d1);
  const Nd2 = normCdf(d2);
  const Nnd1 = normCdf(-d1);
  const Nnd2 = normCdf(-d2);
  const nd1 = normPdf(d1);

  const expRT = Math.exp(-r * T);

  const call = S * Nd1 - K * expRT * Nd2;
  const put = K * expRT * Nnd2 - S * Nnd1;

  const deltaCall = Nd1;
  const deltaPut = Nd1 - 1;
  const gamma = nd1 / (S * sigma * sqrtT);
  const vega = S * nd1 * sqrtT / 100; // per 1% vol change
  const thetaCall = (-(S * nd1 * sigma) / (2 * sqrtT) - r * K * expRT * Nd2) / 365;
  const thetaPut = (-(S * nd1 * sigma) / (2 * sqrtT) + r * K * expRT * Nnd2) / 365;
  const rhoCall = K * T * expRT * Nd2 / 100; // per 1% rate change
  const rhoPut = -K * T * expRT * Nnd2 / 100;

  return {
    call, put, deltaCall, deltaPut, gamma, vega,
    thetaCall, thetaPut, rhoCall, rhoPut, d1, d2,
    intrinsicCall: Math.max(0, S - K), intrinsicPut: Math.max(0, K - S),
  };
}

export function validateBSMParams(params: Record<string, unknown>): string[] {
  const errors: string[] = [];
  const S = Number(params.S);
  const K = Number(params.K);
  const T = Number(params.T);
  const r = Number(params.r);
  const sigma = Number(params.sigma);

  if (!S || S <= 0) errors.push('S (spot) must be > 0');
  if (!K || K <= 0) errors.push('K (strike) must be > 0');
  if (!T || T <= 0) errors.push('T (time to maturity) must be > 0');
  if (r === undefined || isNaN(r)) errors.push('r (risk-free rate) is required');
  if (!sigma || sigma <= 0) errors.push('sigma (volatility) must be > 0');

  return errors;
}
