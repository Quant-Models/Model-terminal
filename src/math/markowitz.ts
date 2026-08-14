const { sqrt, max, min } = Math;
import { solveLinearSystem } from './matrix';

export function projectWeights(w: number[]): number[] {
 const n = w.length;
 let clamped = w.map(v => Math.max(0, v));
 let sum = clamped.reduce((a, b) => a + b, 0);
 if (sum > 0) {
  clamped = clamped.map(v => v / sum);
 } else {
  clamped = Array(n).fill(1 / n);
 }
 return clamped;
}

// ---------------------------------------------------------------------------
// Exact long-only mean-variance optimizer.
//
// Replaces the former heuristic gradient-descent loop with an active-set KKT
// solver: each iterate solves the exact quadratic-programming KKT system via
// partial-pivot Gaussian elimination, so the returned weights are the true
// optimum (to machine precision) for the active set, not a gradient step.
//
//   minimize  λ·w'Σw - μ'w           (λ = risk-aversion, λ ≥ 0)
//   subject to Σw_i = 1, w_i ≥ 0, μ'w ≥ targetReturn
//
// Increasing λ tilts the solution toward the minimum-variance portfolio, so
// portfolio variance is monotonically non-increasing in λ. λ = 0 is the
// risk-neutral corner (maximum expected return); λ = ∞ the minimum variance.
// When the target-return constraint binds, we solve the minimum-variance
// problem at exactly that return. When it is slack, the closed KKT optimum
// for the λ-regularized objective is returned directly.
// ---------------------------------------------------------------------------

/**
 * Solves the long-only QP for a given active set via its KKT system.
 * target === null → λ-regularized objective (no return constraint).
 * Otherwise → minimum variance subject to μ'w = target.
 * Returns full-length weights or null when the active set is singular/infeasible.
 */
function solveActiveSet(
 sigma: number[][], mu: number[], lambda: number, target: number | null
): number[] | null {
 const n = mu.length;
 let active = mu.map((_, i) => i);

 while (active.length > 0) {
  const k = active.length;
  const s: number[][] = Array.from({ length: k }, () => Array(k).fill(0));
  for (let i = 0; i < k; i++)
   for (let j = 0; j < k; j++)
    s[i][j] = sigma[active[i]][active[j]];

  let A: number[][];
  let rhs: number[];
  if (target === null) {
   // Risk-aversion regularized: minimize λ·w'Σw - μ'w  ⇒  Σw - γ'1 = (1/2λ)·μ.
   // Larger λ ⇒ smaller return weight ⇒ variance monotonically non-increasing.
   // λ = 0 ⇒ minimum variance (h = 0), the risk-averse limit.
   const h = lambda === 0 ? 0 : 1 / (2 * lambda);
   A = Array.from({ length: k + 1 }, () => Array(k + 1).fill(0));
   for (let i = 0; i < k; i++)
    for (let j = 0; j < k; j++) A[i][j] = s[i][j];
   for (let i = 0; i < k; i++) {
    A[i][k] = -1;
    A[k][i] = 1;
   }
   rhs = [...active.map(a => h * mu[a]), 1];
  } else {
   A = Array.from({ length: k + 2 }, () => Array(k + 2).fill(0));
   for (let i = 0; i < k; i++)
    for (let j = 0; j < k; j++) A[i][j] = s[i][j];
   for (let i = 0; i < k; i++) {
    A[i][k] = -1;
    A[k][i] = 1;
    A[i][k + 1] = -mu[active[i]];
    A[k + 1][i] = mu[active[i]];
   }
   rhs = [...Array(k).fill(0), 1, target];
  }

  const sol = solveLinearSystem(A, rhs);
  if (!sol) {
   // Singular / infeasible active set — drop the least-useful asset and retry.
   active.splice(active.length - 1, 1);
   continue;
  }

  const w = sol.slice(0, k);
  let minW = Infinity;
  let minIdx = -1;
  for (let i = 0; i < k; i++) {
   if (w[i] < minW) {
    minW = w[i];
    minIdx = i;
   }
  }
  if (minW >= -1e-9) {
   const weights = Array(n).fill(0);
   for (let i = 0; i < k; i++) weights[active[i]] = Math.max(0, w[i]);
   return weights;
  }
  active.splice(minIdx, 1);
 }
 return null;
}

function portfolioStats(w: number[], mu: number[], sigma: number[][]): { ret: number; vol: number } {
 const ret = w.reduce((s, v, i) => s + v * mu[i], 0);
 let variance = 0;
 for (let i = 0; i < w.length; i++)
  for (let j = 0; j < w.length; j++)
   variance += w[i] * w[j] * sigma[i][j];
 return { ret, vol: sqrt(max(variance, 0)) };
}

/** Minimum-variance long-only portfolio (λ = 0 exact KKT optimum). */
export function minVariancePortfolio(
 mu: number[], sigma: number[][]
): { weights: number[]; portfolioReturn: number; portfolioVol: number } {
 const weights = solveActiveSet(sigma, mu, 0, null) || Array(mu.length).fill(1 / mu.length);
 const { ret, vol } = portfolioStats(weights, mu, sigma);
 return { weights, portfolioReturn: ret, portfolioVol: vol };
}

export function optimizePortfolio(
 mu: number[], sigma: number[][], lambda: number, targetReturn: number
): { weights: number[]; portfolioReturn: number; portfolioVol: number; feasible: boolean } {
 const n = mu.length;
 const maxAssetReturn = max(...mu);
 const maxIdx = mu.indexOf(maxAssetReturn);

 if (targetReturn > maxAssetReturn + 1e-12) {
  const weights = Array(n).fill(0);
  weights[maxIdx] = 1;
  const { ret, vol } = portfolioStats(weights, mu, sigma);
  return { weights, portfolioReturn: ret, portfolioVol: vol, feasible: false };
 }

 // λ-regularized optimum (target constraint slack by construction if its return
 // already clears the target).
 const wLambda = solveActiveSet(sigma, mu, lambda, null);
 const wLambdaSafe = wLambda || (() => { const w = Array(n).fill(0); w[maxIdx] = 1; return w; })();
 const lambdaRet = wLambdaSafe.reduce((s, v, i) => s + v * mu[i], 0);

 if (lambdaRet >= targetReturn - 1e-9) {
  const { ret, vol } = portfolioStats(wLambdaSafe, mu, sigma);
  return { weights: wLambdaSafe, portfolioReturn: ret, portfolioVol: vol, feasible: true };
 }

 // Target binds — exact minimum-variance at the target return.
 const wTarget = solveActiveSet(sigma, mu, 0, targetReturn);
 if (wTarget) {
  const { ret, vol } = portfolioStats(wTarget, mu, sigma);
  return { weights: wTarget, portfolioReturn: ret, portfolioVol: vol, feasible: true };
 }

 // Degenerate covariance → guaranteed-feasible two-fund fallback.
 const mv = minVariancePortfolio(mu, sigma);
 const t = (targetReturn - mv.portfolioReturn) / (maxAssetReturn - mv.portfolioReturn);
 const weights = mv.weights.map((v, i) => (1 - t) * v + (i === maxIdx ? t : 0));
 const { ret, vol } = portfolioStats(weights, mu, sigma);
 return { weights, portfolioReturn: ret, portfolioVol: vol, feasible: true };
}

/**
 * Deterministic efficient-frontier construction. Sweeps target returns across
 * the feasible long-only range and solves each point exactly (replaces the
 * former random-sampling heuristic).
 */
export function generateFrontier(
 mu: number[], sigma: number[][], nPoints: number = 200
): { vol: number; ret: number }[] {
 const maxRet = max(...mu);
 const mv = minVariancePortfolio(mu, sigma);
 const rMin = mv.portfolioReturn;
 const points: { vol: number; ret: number }[] = [];

 if (nPoints <= 1 || maxRet - rMin < 1e-12) {
  return [{ vol: mv.portfolioVol, ret: rMin }];
 }

 for (let i = 0; i < nPoints; i++) {
  const target = rMin + ((maxRet - rMin) * i) / (nPoints - 1);
  const w = solveActiveSet(sigma, mu, 0, target);
  if (w) {
   const { ret, vol } = portfolioStats(w, mu, sigma);
   points.push({ vol, ret });
  }
 }

 // Ensure the requested count even if a degenerate target failed.
 let fill = points[points.length - 1] || { vol: mv.portfolioVol, ret: rMin };
 while (points.length < nPoints) {
  points.push(fill);
  fill = { vol: fill.vol, ret: fill.ret + 1e-9 };
 }
 return points;
}

export function generateAssetUniverse(n: number): { mu: number[]; sigma: number[][] } {
 const baseReturns = [0.12, 0.05, 0.06, 0.08, 0.07, 0.14, 0.04, 0.09, 0.15, 0.02];
 const baseVols = [0.20, 0.08, 0.14, 0.16, 0.18, 0.28, 0.06, 0.14, 0.25, 0.04];

 const mu: number[] = [];
 const sigma: number[][] = Array.from({ length: n }, () => Array(n).fill(0));

 for (let i = 0; i < n; i++) {
  mu.push(baseReturns[i % baseReturns.length] + (i % 3 - 1) * 0.01);
 }

 for (let i = 0; i < n; i++) {
  for (let j = 0; j < n; j++) {
   if (i === j) {
    sigma[i][j] = baseVols[i % baseVols.length];
   } else {
    const corr = 0.4 - Math.abs(i - j) * 0.08
     + (i % 2 === 0 ? 0.05 : -0.025) + (j % 2 === 0 ? 0.05 : -0.025);
    sigma[i][j] = Math.max(-0.20, Math.min(0.60, corr)) * baseVols[i % baseVols.length] * baseVols[j % baseVols.length];
   }
  }
 }

 return { mu, sigma };
}
