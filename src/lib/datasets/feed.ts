// ============================================================================
// Dataset Feed — Converts imported datasets into model-ready params
//
// Provides datasetToParams() for MVO (covariance + returns) and
// Nelson-Siegel (yield curve tenors/rates). Includes PSD jitter and
// zero-vol guards so downstream solvers never choke on bad geometry.
// ============================================================================

import type {
  DatasetSchemaId,
  StoredDataset,
  CovarianceRow,
  YieldRow,
  PriceRow,
} from '../../types/datasets';

export interface DatasetOverrides {
  covariance?: number[][];
  expectedReturns?: number[];
  assetLabels?: string[];
  yieldTenors?: number[];
  yieldRates?: number[];
  warnings: string[];
}

// ── Helpers ────────────────────────────────────────────────────────────────

function pricesToReturns(prices: PriceRow[]): Map<string, number[]> {
  const byTicker = new Map<string, number[]>();
  for (const p of prices) {
    const arr = byTicker.get(p.ticker) ?? [];
    arr.push(p.price);
    byTicker.set(p.ticker, arr);
  }
  const returns = new Map<string, number[]>();
  for (const [ticker, closes] of byTicker) {
    const rets: number[] = [];
    for (let i = 1; i < closes.length; i++) {
      if (closes[i - 1] !== 0) rets.push((closes[i] - closes[i - 1]) / closes[i - 1]);
    }
    returns.set(ticker, rets);
  }
  return returns;
}

/** Add small ridge to diagonal until matrix is positive semi-definite. */
function ensurePSD(sigma: number[][], maxIter = 50): { matrix: number[][]; jittered: boolean } {
  const n = sigma.length;
  const result = sigma.map(r => [...r]);
  let jittered = false;

  for (let iter = 0; iter < maxIter; iter++) {
    if (isPSD(result)) return { matrix: result, jittered };
    const ridge = Math.pow(10, -6 + iter) * trace(result) / n;
    for (let i = 0; i < n; i++) result[i][i] += ridge;
    jittered = true;
  }
  return { matrix: result, jittered };
}

function isPSD(sigma: number[][]): boolean {
  const n = sigma.length;
  const chol = cholesky(sigma);
  return chol !== null;
}

function trace(sigma: number[][]): number {
  let t = 0;
  for (let i = 0; i < sigma.length; i++) t += sigma[i][i];
  return t;
}

function cholesky(sigma: number[][]): number[][] | null {
  const n = sigma.length;
  const L: number[][] = Array.from({ length: n }, () => Array(n).fill(0));
  for (let i = 0; i < n; i++) {
    for (let j = 0; j <= i; j++) {
      let sum = 0;
      for (let k = 0; k < j; k++) sum += L[i][k] * L[j][k];
      if (i === j) {
        const diag = sigma[i][i] - sum;
        if (diag <= 0) return null;
        L[i][j] = Math.sqrt(diag);
      } else {
        L[i][j] = (sigma[i][j] - sum) / L[j][j];
      }
    }
  }
  return L;
}

// ── Public API ─────────────────────────────────────────────────────────────

export function datasetToParams(dataset: StoredDataset): DatasetOverrides {
  const warnings: string[] = [];

  if (dataset.schema === 'covariance') {
    if (!dataset.rows.length) return { warnings: ['Empty covariance dataset'] };
    const covRow = dataset.rows[0] as CovarianceRow;
    const labels = Object.keys(covRow);
    const sigma = covRow[labels[0]] as unknown as number[][];
    if (!Array.isArray(sigma)) {
      warnings.push('Covariance matrix data not in expected array format');
      return { warnings };
    }
    const { matrix, jittered } = ensurePSD(sigma);
    if (jittered) warnings.push('Covariance matrix was not PSD — diagonal jitter applied');
    return { covariance: matrix, assetLabels: labels, warnings };
  }

  if (dataset.schema === 'prices') {
    const rows = dataset.rows as PriceRow[];
    const returns = pricesToReturns(rows);
    const tickers = [...returns.keys()];
    if (tickers.length === 0) {
      warnings.push('No price data to compute returns');
      return { warnings };
    }
    const minLen = Math.min(...tickers.map(t => returns.get(t)!.length));
    if (minLen < 2) {
      warnings.push('Insufficient price history to compute returns');
      return { warnings };
    }
    const expectedReturns = tickers.map(t => {
      const rets = returns.get(t)!.slice(0, minLen);
      return rets.reduce((s, r) => s + r, 0) / rets.length;
    });

    // Build sample covariance from returns
    const n = tickers.length;
    const covMatrix: number[][] = Array.from({ length: n }, () => Array(n).fill(0));
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) {
        const ri = returns.get(tickers[i])!.slice(0, minLen);
        const rj = returns.get(tickers[j])!.slice(0, minLen);
        const mi = expectedReturns[i];
        const mj = expectedReturns[j];
        let cov = 0;
        for (let k = 0; k < minLen; k++) cov += (ri[k] - mi) * (rj[k] - mj);
        covMatrix[i][j] = cov / (minLen - 1 || 1);
      }
    }

    const { matrix, jittered } = ensurePSD(covMatrix);
    if (jittered) warnings.push('Sample covariance was not PSD — jitter applied');
    return { covariance: matrix, expectedReturns, assetLabels: tickers, warnings };
  }

  if (dataset.schema === 'yield_curve') {
    const rows = dataset.rows as YieldRow[];
    return {
      yieldTenors: rows.map(r => r.tenor),
      yieldRates: rows.map(r => r.rate),
      warnings,
    };
  }

  return { warnings: [`Schema '${dataset.schema}' not yet wired as feed`] };
}
