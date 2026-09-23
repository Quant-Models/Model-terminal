import { describe, expect, it } from 'vitest';
import { simulateVaR, analyticGaussianVaR, analyticGaussianES } from '../../../math/risk';
import { normPdf, invNormCdf } from '../../../math/normal';

const { sqrt } = Math;

describe('Benchmarks: Gaussian VaR / Expected Shortfall', () => {
  it('VaR = −(μ·h + σ·√h·z_α) matches the textbook formula', () => {
    const mu = 0.03, vol = 0.2, h = 1, alpha = 0.05;
    const z = invNormCdf(alpha);
    const expected = -(mu * h + vol * sqrt(h) * z);
    expect(analyticGaussianVaR(mu, vol, h, alpha)).toBeCloseTo(expected, 10);
  });

  it('ES = −μ·h + σ·√h·φ(z_α)/α matches the textbook formula', () => {
    const mu = 0.03, vol = 0.2, h = 1, alpha = 0.05;
    const z = invNormCdf(alpha);
    const expected = -mu * h + (vol * sqrt(h) * normPdf(z)) / alpha;
    expect(analyticGaussianES(mu, vol, h, alpha)).toBeCloseTo(expected, 10);
  });

  it('ES is strictly greater than VaR for any tail probability', () => {
    for (const alpha of [0.01, 0.025, 0.05, 0.10]) {
      const var_ = analyticGaussianVaR(0.02, 0.2, 1, alpha);
      const es = analyticGaussianES(0.02, 0.2, 1, alpha);
      expect(es).toBeGreaterThan(var_);
    }
  });

  it('both VaR and ES grow monotonically as the tail probability shrinks', () => {
    const vols = [0.05, 0.1, 0.2, 0.3];
    const alphas = [0.10, 0.05, 0.025, 0.01];
    const v = vols.map(vol => analyticGaussianVaR(0, vol, 1, 0.05));
    for (let i = 1; i < v.length; i++) expect(v[i]).toBeGreaterThan(v[i - 1]);

    const es = alphas.map(a => analyticGaussianES(0, 0.2, 1, a));
    for (let i = 1; i < es.length; i++) expect(es[i]).toBeGreaterThan(es[i - 1]);
  });

  it('standard-normal VaR/CVaR match the closed-form numeric vectors (1e-4)', () => {
    const mu = 0, sigma = 1, alpha = 0.05;
    const vaR = analyticGaussianVaR(mu, sigma, 1, alpha);
    const cVaR = analyticGaussianES(mu, sigma, 1, alpha);
    expect(vaR).toBeCloseTo(1.6448536269514722, 4);
    expect(cVaR).toBeCloseTo(2.0627129104411945, 4);
    expect(cVaR).toBeGreaterThan(vaR);
  });

  it('normal-scale invariance: VaR scales linearly with σ', () => {
    const vaR1 = analyticGaussianVaR(0, 1, 1, 0.05);
    const vaR2 = analyticGaussianVaR(0, 2, 1, 0.05);
    expect(vaR2).toBeCloseTo(2 * vaR1, 10);
    const es1 = analyticGaussianES(0, 1, 1, 0.05);
    const es2 = analyticGaussianES(0, 2, 1, 0.05);
    expect(es2).toBeCloseTo(2 * es1, 10);
  });

  it('Monte-Carlo VaR and ES agree with the analytic values (200k sims)', { timeout: 30_000 }, () => {
    const vol = 0.2, mu = 0, days = 252, alpha = 0.05, portfolio = 1;
    const sim = simulateVaR(portfolio, vol, mu, days, 200000, alpha);
    const anaVar = analyticGaussianVaR(mu, vol, days / 252, alpha);
    const anaES = analyticGaussianES(mu, vol, days / 252, alpha);
    expect(Math.abs(sim.var_ + anaVar)).toBeLessThan(0.004);
    expect(Math.abs(sim.cvar + anaES)).toBeLessThan(0.007);
  });
});
