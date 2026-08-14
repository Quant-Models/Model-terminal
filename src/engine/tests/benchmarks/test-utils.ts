/**
 * Shared constants and matchers for the quant & financial validation
 * benchmarks. All benchmarks assert mathematically exact (textbook) values
 * against the production `src/math` implementations.
 */
export const EPS = 1e-6;
export const EPS_LOOSE = 1e-4;
export const EPS_TIGHT = 1e-9;

/** Largest absolute element-wise difference between two matrices. */
export function matMaxAbsDiff(a: number[][], b: number[][]): number {
  if (a.length !== b.length) return Infinity;
  let worst = 0;
  for (let i = 0; i < a.length; i++) {
    if (a[i].length !== b[i].length) return Infinity;
    for (let j = 0; j < a[i].length; j++) {
      worst = Math.max(worst, Math.abs(a[i][j] - b[i][j]));
    }
  }
  return worst;
}

/** Largest absolute entry of a matrix. */
export function matMaxAbs(a: number[][]): number {
  let worst = 0;
  for (const row of a) for (const v of row) worst = Math.max(worst, Math.abs(v));
  return worst;
}

/** Portfolio variance w'Σw. */
export function portfolioVariance(w: number[], sigma: number[][]): number {
  let v = 0;
  for (let i = 0; i < w.length; i++)
    for (let j = 0; j < w.length; j++) v += w[i] * w[j] * sigma[i][j];
  return v;
}
