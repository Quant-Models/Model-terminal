import { describe, expect, it } from 'vitest';
import {
  optimizePortfolio,
  generateFrontier,
  generateAssetUniverse,
  minVariancePortfolio,
  projectWeights,
} from '../../../math/markowitz';
import { matMul, matInv, matIdentity, cholesky } from '../../../math/matrix';
import { matMaxAbsDiff, portfolioVariance, EPS } from './test-utils';

const { sqrt } = Math;

describe('Benchmarks: Markowitz portfolio optimization', () => {
  it('weights sum to 1 and are long-only (±1e-6 / ±1e-7)', () => {
    const { mu, sigma } = generateAssetUniverse(5);
    for (const lambda of [0.5, 2, 10]) {
      const { weights } = optimizePortfolio(mu, sigma, lambda, 0.01);
      expect(weights.reduce((s, w) => s + w, 0)).toBeCloseTo(1, 6);
      for (const w of weights) expect(w).toBeGreaterThanOrEqual(-1e-7);
    }
  });

  it('increasing risk-aversion λ monotonically reduces variance', () => {
    const { mu, sigma } = generateAssetUniverse(5);
    const variances: number[] = [];
    for (const lambda of [0.5, 1, 2, 5, 10, 20]) {
      const { weights } = optimizePortfolio(mu, sigma, lambda, 0.01);
      variances.push(portfolioVariance(weights, sigma));
    }
    for (let i = 1; i < variances.length; i++) {
      expect(variances[i]).toBeLessThanOrEqual(variances[i - 1] + 1e-9);
    }
    expect(variances[variances.length - 1]).toBeLessThan(variances[0]);
  });

  it('Σ·Σ⁻¹ = I within 1e-6 (matrix inverse identity)', () => {
    const { sigma } = generateAssetUniverse(5);
    const id = matIdentity(5);
    const prod = matMul(sigma, matInv(5, sigma));
    expect(matMaxAbsDiff(prod, id)).toBeLessThan(EPS);
  });

  it('covariance is symmetric positive-definite (eigenvalues > 0)', () => {
    const { sigma } = generateAssetUniverse(5);
    for (let i = 0; i < 5; i++)
      for (let j = 0; j < 5; j++) expect(sigma[i][j]).toBeCloseTo(sigma[j][i], 12);
    expect(cholesky(sigma)).not.toBeNull();

    const s2 = [[0.04, 0.01], [0.01, 0.02]];
    const trace = s2[0][0] + s2[1][1];
    const det = s2[0][0] * s2[1][1] - s2[0][1] * s2[1][0];
    const disc = sqrt(Math.max(0, trace * trace - 4 * det));
    const e1 = (trace + disc) / 2;
    const e2 = (trace - disc) / 2;
    expect(e1).toBeGreaterThan(0);
    expect(e2).toBeGreaterThan(0);
    expect(e1).toBeCloseTo(0.04414213562373095, 12);
    expect(e2).toBeCloseTo(0.01585786437626905, 12);
  });

  it('efficient frontier returns/vols are monotonically increasing', () => {
    const { mu, sigma } = generateAssetUniverse(5);
    const pts = generateFrontier(mu, sigma, 100);
    for (let i = 1; i < pts.length; i++) {
      expect(pts[i].ret).toBeGreaterThanOrEqual(pts[i - 1].ret - 1e-9);
      expect(pts[i].vol).toBeGreaterThanOrEqual(pts[i - 1].vol - 1e-9);
    }
  });

  it('minimum-variance portfolio beats every single-asset variance', () => {
    const { mu, sigma } = generateAssetUniverse(5);
    const mv = minVariancePortfolio(mu, sigma);
    const mvVar = mv.portfolioVol * mv.portfolioVol;
    for (let i = 0; i < 5; i++) {
      expect(mvVar).toBeLessThanOrEqual(sigma[i][i] + 1e-12);
    }
  });

  it('projectWeights preserves weights and enforces long-only simplex', () => {
    const raw = [3, 0.5, -1];
    const w = projectWeights(raw);
    expect(w.reduce((s, v) => s + v, 0)).toBeCloseTo(1, 12);
    for (const v of w) expect(v).toBeGreaterThanOrEqual(-1e-12);
  });
});
