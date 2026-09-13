// ============================================================================
// Nelson-Siegel — Yield curve fitting model
// ============================================================================

export interface NelsonSiegelParams {
  beta0: number; // long-term rate level
  beta1: number; // slope component
  beta2: number; // curvature component
  tau: number;   // decay factor (time constant)
}

export interface NelsonSiegelResult {
  yields: Array<{ tenor: number; rate: number }>;
  fittedYields: Array<{ tenor: number; rate: number }>;
  sse: number; // sum of squared errors
}

function nsRate(tenor: number, beta0: number, beta1: number, beta2: number, tau: number): number {
  if (tau <= 0 || tenor <= 0) return beta0 + beta1;
  const x = tenor / tau;
  const expX = Math.exp(-x);
  const factor1 = (1 - expX) / x;
  const factor2 = factor1 - expX;
  return beta0 + beta1 * factor1 + beta2 * factor2;
}

export function nelsonSiegel(params: NelsonSiegelParams, marketYields?: Array<{ tenor: number; rate: number }>): NelsonSiegelResult {
  const { beta0, beta1, beta2, tau } = params;

  const tenors = [0.25, 0.5, 1, 2, 3, 5, 7, 10, 20, 30];
  const fittedYields = tenors.map((t) => ({
    tenor: t,
    rate: nsRate(t, beta0, beta1, beta2, tau),
  }));

  const yields = marketYields ?? fittedYields;
  let sse = 0;
  for (const y of yields) {
    const fitted = nsRate(y.tenor, beta0, beta1, beta2, tau);
    sse += (y.rate - fitted) ** 2;
  }

  return { yields, fittedYields, sse };
}

export function validateNelsonSiegelParams(params: Record<string, unknown>): string[] {
  const errors: string[] = [];
  const beta0 = Number(params.beta0);
  const beta1 = Number(params.beta1);
  const tau = Number(params.tau);

  if (isNaN(beta0)) errors.push('beta0 (long-term rate) is required');
  if (isNaN(beta1)) errors.push('beta1 (slope) is required');
  if (!tau || tau <= 0) errors.push('tau (decay factor) must be > 0');

  return errors;
}
