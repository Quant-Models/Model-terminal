// ============================================================================
// Merton Structural Credit Model — Distance to default + credit spread
// ============================================================================

import { normCdf } from './gauss.js';

export interface MertonParams {
  V0: number;        // current asset value
  D: number;         // debt face value
  T: number;         // time to maturity (years)
  r: number;         // risk-free rate (decimal)
  sigma_V: number;   // asset volatility (decimal)
  recoveryRate: number; // recovery rate (decimal)
}

export interface MertonResult {
  distanceToDefault: number;
  defaultProbability: number;
  creditSpread: number;
  debtValue: number;
  equityValue: number;
  assetValue: number;
  expectedLoss: number;
}

export function mertonModel(params: MertonParams): MertonResult {
  const { V0, D, T, r, sigma_V, recoveryRate } = params;

  if (T <= 0 || V0 <= 0 || D <= 0 || sigma_V <= 0) {
    return {
      distanceToDefault: 0, defaultProbability: 0, creditSpread: 0,
      debtValue: D, equityValue: Math.max(0, V0 - D), assetValue: V0,
      expectedLoss: 0,
    };
  }

  const sqrtT = Math.sqrt(T);
  const d1 = (Math.log(V0 / D) + (r + 0.5 * sigma_V * sigma_V) * T) / (sigma_V * sqrtT);
  const d2 = d1 - sigma_V * sqrtT;

  const Nd1 = normCdf(d1);
  const Nd2 = normCdf(d2);
  const Nnd2 = normCdf(-d2);

  const equityValue = V0 * Nd1 - D * Math.exp(-r * T) * Nd2;
  const debtValue = V0 - equityValue;
  const defaultProbability = Nnd2;
  const expectedLoss = defaultProbability * D * (1 - recoveryRate);

  // Credit spread from risk-neutral default probability
  const survivalProb = 1 - defaultProbability;
  const creditSpread = survivalProb > 0
    ? -Math.log(survivalProb) / T
    : 1; // 100% spread if certain default

  return {
    distanceToDefault: d2,
    defaultProbability,
    creditSpread,
    debtValue,
    equityValue,
    assetValue: V0,
    expectedLoss,
  };
}

export function validateMertonParams(params: Record<string, unknown>): string[] {
  const errors: string[] = [];
  const V0 = Number(params.V0);
  const D = Number(params.D);
  const T = Number(params.T);
  const sigma_V = Number(params.sigma_V);

  if (!V0 || V0 <= 0) errors.push('V0 (asset value) must be > 0');
  if (!D || D <= 0) errors.push('D (debt face value) must be > 0');
  if (!T || T <= 0) errors.push('T (time to maturity) must be > 0');
  if (!sigma_V || sigma_V <= 0) errors.push('sigma_V (asset volatility) must be > 0');

  return errors;
}
