const { sqrt } = Math;
import { boxMuller } from './random';
import { invNormCdf, normPdf } from './normal';

/**
 * Monte-Carlo Value-at-Risk under geometric/daily normal returns.
 *
 * Daily log-returns are drawn with a true Gaussian sampler (Marsaglia/Box-Muller)
 * rather than the historical uniform-noise approximation, and the analytic
 * Gaussian VaR/CVaR are provided alongside for cross-checking.
 */
export function simulateVaR(
 portfolio: number, vol: number, mu: number, horizon: number, nSims: number, alpha: number,
 rng?: () => number
): { var_: number; cvar: number; distribution: number[]; labels: string[] } {
 const returns: number[] = [];
 const sigmaDaily = vol / sqrt(252);
 const muDaily = mu / 252;
 for (let i = 0; i < nSims; i++) {
  let r = 0;
  for (let d = 0; d < horizon; d++) r += muDaily + sigmaDaily * boxMuller(rng);
  returns.push(r);
 }
 returns.sort((a, b) => a - b);
 const idx = Math.floor(alpha * nSims);
 const var_ = returns[idx] * portfolio;
 const tail = returns.slice(0, idx + 1);
 const cvar = (tail.reduce((s, v) => s + v, 0) / tail.length) * portfolio;
 const bins = 20;
 const minR = returns[0];
 const maxR = returns[returns.length - 1];
 const binW = (maxR - minR) / bins || 1;
 const distribution = Array.from({ length: bins }, (_, i) =>
  returns.filter(r => r >= minR + i * binW && r < minR + (i + 1) * binW).length
 );
 const labels = Array.from({ length: bins }, (_, i) =>
  ((minR + i * binW) * 100).toFixed(1) + '%'
 );
 return { var_, cvar, distribution, labels };
}

/** Analytic normal VaR (positive loss amount) over a horizon, in return units. */
export function analyticGaussianVaR(
 mu: number, vol: number, horizon: number, alpha: number
): number {
 const z = invNormCdf(alpha);
 return -(mu * horizon + vol * sqrt(horizon) * z);
}

/**
 * Analytic normal expected shortfall (positive loss amount) in return units.
 *
 * ES_α = -μ·h + σ·√h·φ(z_α)/α, with α the lower-tail probability and
 * z_α = Φ⁻¹(α). This is the textbook tail-mean beyond VaR; it does not
 * add the VaR quantile again.
 */
export function analyticGaussianES(
 mu: number, vol: number, horizon: number, alpha: number
): number {
 const z = invNormCdf(alpha);
 return -mu * horizon + (vol * sqrt(horizon) * normPdf(z)) / alpha;
}
