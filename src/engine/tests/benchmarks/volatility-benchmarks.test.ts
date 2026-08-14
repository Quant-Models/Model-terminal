import { describe, expect, it } from 'vitest';
import {
  garchOmega,
  garchPersistence,
  garchUnconditionalVol,
  garchVarianceRecursion,
} from '../../../math/garch';

const { sqrt } = Math;

describe('Benchmarks: GARCH volatility dynamics', () => {
  it('stationarity: persistence α+β < 1 (GARCH and TGARCH)', () => {
    expect(garchPersistence(0.05, 0.9, 0, 'GARCH')).toBeLessThan(1);
    expect(garchPersistence(0.1, 0.85, 0, 'GARCH')).toBeLessThan(1);
    expect(garchPersistence(0.05, 0.8, 0.1, 'TGARCH')).toBeLessThan(1);
    expect(garchPersistence(0.05, 0.9, 0, 'GARCH')).toBeCloseTo(0.95, 12);
    expect(garchPersistence(0.05, 0.8, 0.1, 'TGARCH')).toBeCloseTo(0.9, 12);
  });

  it('unconditional variance σ²∞ = ω/(1 − persistence) is consistent', () => {
    const sigma = 0.2, alpha = 0.05, beta = 0.9;
    const omega = garchOmega(sigma, alpha, beta, 0, 'GARCH');
    const persistence = garchPersistence(alpha, beta, 0, 'GARCH');
    expect(omega).toBeCloseTo(sigma * sigma * (1 - alpha - beta), 12);
    const uncond = garchUnconditionalVol(omega, persistence);
    expect(uncond).toBeCloseTo(sigma, 10);
    expect(omega / (1 - persistence)).toBeCloseTo(sigma * sigma, 10);
  });

  it('long-horizon variance recursion converges to σ²∞', () => {
    const alpha = 0.05, beta = 0.9;
    const omega = garchOmega(0.2, alpha, beta, 0, 'GARCH');
    const persistence = garchPersistence(alpha, beta, 0, 'GARCH');
    const targetVar = omega / (1 - persistence);

    // Deterministic forecast path h_{t+k} = ω + (α+β)·h_{t+k-1} with unit shocks.
    let h = omega / (1 - alpha - beta) * 2; // start inflated above the limit
    const shock = sqrt(h);
    const variances = garchVarianceRecursion([shock], omega, alpha, beta, 0, 'GARCH');
    let last = variances[variances.length - 1];
    for (let k = 0; k < 2000; k++) {
      const next = garchVarianceRecursion([sqrt(last)], omega, alpha, beta, 0, 'GARCH');
      last = next[next.length - 1];
      if (Math.abs(last - targetVar) < 1e-10) break;
    }
    expect(last).toBeCloseTo(targetVar, 6);
  });

  it('variance recursion is bounded below by zero and finite', () => {
    const omega = garchOmega(0.15, 0.05, 0.9, 0, 'GARCH');
    const shocks = Array.from({ length: 200 }, (_, i) => (i % 2 === 0 ? 0.02 : -0.02));
    const variances = garchVarianceRecursion(shocks, omega, 0.05, 0.9, 0, 'GARCH');
    for (const v of variances) {
      expect(v).toBeGreaterThan(0);
      expect(Number.isFinite(v)).toBe(true);
    }
  });

  it('a larger shock raises conditional variance more (GARCH)', () => {
    const omega = garchOmega(0.2, 0.05, 0.9, 0, 'GARCH');
    const small = garchVarianceRecursion([0.001], omega, 0.05, 0.9, 0, 'GARCH');
    const large = garchVarianceRecursion([0.05], omega, 0.05, 0.9, 0, 'GARCH');
    expect(large[0]).toBeGreaterThan(small[0]);
  });

  it('asymmetric leverage: TGARCH reacts harder to negative shocks', () => {
    const omega = garchOmega(0.2, 0.05, 0.8, 0.1, 'TGARCH');
    const pos = garchVarianceRecursion([0.03], omega, 0.05, 0.8, 0.1, 'TGARCH');
    const neg = garchVarianceRecursion([-0.03], omega, 0.05, 0.8, 0.1, 'TGARCH');
    expect(neg[0]).toBeGreaterThan(pos[0]);
  });

  it('mean reversion: variance pulled back toward σ²∞ after a shock', () => {
    const alpha = 0.05, beta = 0.9;
    const omega = garchOmega(0.2, alpha, beta, 0, 'GARCH');
    const targetVar = omega / (1 - alpha - beta);
    // Large enough shock to lift variance above the stationary level.
    const shock = 0.5;
    const var1 = garchVarianceRecursion([shock], omega, alpha, beta, 0, 'GARCH')[0];
    expect(var1).toBeGreaterThan(targetVar);
    const var2 = garchVarianceRecursion([shock, 0, 0], omega, alpha, beta, 0, 'GARCH');
    expect(var2[1]).toBeLessThan(var1);
    expect(var2[2]).toBeLessThan(var2[1]);
    expect(var2[2]).toBeGreaterThan(0);
  });
});
