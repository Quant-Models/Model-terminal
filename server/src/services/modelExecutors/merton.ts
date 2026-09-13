// ============================================================================
// Merton Structural Credit Model — Distance to default + credit spread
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

function normInv(p: number): number {
  // Rational approximation for inverse normal CDF
  if (p <= 0) return -Infinity;
  if (p >= 1) return Infinity;
  if (p === 0.5) return 0;

  const a = [-3.969683028665376e+01, 2.209460984245205e+02, -2.759285104469687e+02,
    1.383577518672690e+02, -3.066479806614716e+01, 2.506628277459239e+00];
  const b = [-5.447609879822406e+01, 1.615858368580409e+02, -1.556989798598866e+02,
    6.680131188771972e+01, -1.328068155288572e+01];
  const c = [-7.784894002430293e-03, -3.223964580411365e-01, -2.400758277161838e+00,
    -2.549732539343734e+00, 4.374664141464968e+00, 2.938163982698783e+00];
  const d = [7.784695709041462e-03, 3.224671290700398e-01, 2.445134137142996e+00, 3.754408661907416e+00];

  const pLow = 0.02425;
  const pHigh = 1 - pLow;
  let q: number;
  let r2: number;

  if (p < pLow) {
    q = Math.sqrt(-2 * Math.log(p));
    return (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) /
      ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1);
  } else if (p <= pHigh) {
    q = p - 0.5;
    r2 = q * q;
    return (((((a[0] * r2 + a[1]) * r2 + a[2]) * r2 + a[3]) * r2 + a[4]) * r2 + a[5]) * q /
      (((((b[0] * r2 + b[1]) * r2 + b[2]) * r2 + b[3]) * r2 + b[4]) * r2 + 1);
  } else {
    q = Math.sqrt(-2 * Math.log(1 - p));
    return -(((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) /
      ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1);
  }
}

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
