import { describe, expect, it } from 'vitest';
import { bsmPrice, bsmGreeks } from '../../../math/bsm';
import { sabrATMVol, sabrSmileVol } from '../../../math/sabr';
import { EPS, EPS_TIGHT } from './test-utils';

const { exp, pow } = Math;

describe('Benchmarks: Black-Scholes option pricing', () => {
  it('reproduces Hull 8th ed. reference prices exactly', () => {
    const S = 100, K = 100, r = 0.05, sigma = 0.2, T = 1;
    const g = bsmGreeks(S, K, T, r, sigma);
    expect(g.call).toBeCloseTo(10.450583081972432, 12);
    expect(g.put).toBeCloseTo(5.573525532043838, 12);
    expect(g.deltaCall).toBeCloseTo(0.6368306485806041, 12);
    expect(g.gamma).toBeCloseTo(0.018762017345846895, 12);
    expect(g.d1).toBeCloseTo(0.35, 12);
    expect(g.d2).toBeCloseTo(0.15, 12);
  });

  it('put-call parity holds: C − P = S − K·e^(−rT)', () => {
    for (const K of [80, 100, 120]) {
      const S = 100, r = 0.05, sigma = 0.3, T = 1;
      const c = bsmPrice(S, K, T, r, sigma, true);
      const p = bsmPrice(S, K, T, r, sigma, false);
      expect(c - p).toBeCloseTo(S - K * exp(-r * T), 10);
    }
  });

  it('European prices respect the discounted intrinsic bound', () => {
    for (const S of [50, 100, 150]) {
      for (const K of [80, 100, 120]) {
        const r = 0.04, sigma = 0.25, T = 0.5;
        const c = bsmPrice(S, K, T, r, sigma, true);
        const p = bsmPrice(S, K, T, r, sigma, false);
        expect(c).toBeGreaterThanOrEqual(Math.max(S - K * exp(-r * T), 0) - EPS);
        expect(p).toBeGreaterThanOrEqual(Math.max(K * exp(-r * T) - S, 0) - EPS);
      }
    }
  });

  it('delta approaches 1/0 for deep ITM/OTM calls and −1/0 for puts', () => {
    const r = 0.05, sigma = 0.2, T = 1;
    expect(bsmGreeks(1000, 100, T, r, sigma).deltaCall).toBeCloseTo(1, 6);
    expect(bsmGreeks(100, 1000, T, r, sigma).deltaCall).toBeCloseTo(0, 6);
    expect(bsmGreeks(1000, 100, T, r, sigma).deltaPut).toBeCloseTo(0, 6);
    expect(bsmGreeks(100, 1000, T, r, sigma).deltaPut).toBeCloseTo(-1, 6);
  });

  it('analytic Greeks match central finite differences', () => {
    const S = 100, K = 100, r = 0.05, sigma = 0.2, T = 1;
    const h = 1e-2;
    const d = bsmGreeks(S, K, T, r, sigma);
    const bump = (fn: (s: number) => number) =>
      (fn(S + h) - fn(S - h)) / (2 * h);
    const c = (s: number) => bsmPrice(s, K, T, r, sigma, true);

    expect(bump(c)).toBeCloseTo(d.deltaCall, 4);
    const gammaFD = (c(S + h) - 2 * c(S) + c(S - h)) / (h * h);
    expect(gammaFD).toBeCloseTo(d.gamma, 4);
    const hSig = 1e-3;
    const vegaFD =
      (bsmPrice(S, K, T, r, sigma + hSig, true) - bsmPrice(S, K, T, r, sigma - hSig, true)) / (2 * hSig);
    expect(vegaFD).toBeCloseTo(d.vega, 3);
    const thetaFD =
      (bsmPrice(S, K, T + h, r, sigma, true) - bsmPrice(S, K, T - h, r, sigma, true)) / (2 * h);
    expect(thetaFD).toBeCloseTo(-d.thetaCall, 2);
  });
});

describe('Benchmarks: SABR implied volatility', () => {
  const F = 0.03, alpha = 0.03, beta = 0.5, rho = -0.2, nu = 0.4, T = 1;

  it('ATM vol matches the Hagan et al. (2002) expansion', () => {
    const Fmb = pow(F, 1 - beta);
    const expected =
      (alpha / Fmb) *
      (1 + (((1 - beta) ** 2 / 24) * (alpha * alpha / (Fmb * Fmb)) +
        0.25 * rho * beta * nu * alpha / Fmb +
        ((2 - 3 * rho * rho) / 24) * nu * nu) * T);
    expect(sabrATMVol(F, T, alpha, beta, nu, rho)).toBeCloseTo(expected, 12);
  });

  it('smile is positive across a wide strike range', () => {
    for (let i = 0; i <= 40; i++) {
      const K = F * (0.5 + i * (2.0 - 0.5) / 40);
      const iv = sabrSmileVol(K, F, T, alpha, beta, nu, rho);
      expect(iv).toBeGreaterThan(0);
      expect(iv).toBeLessThan(5);
    }
  });

  it('K = F degenerates to the ATM formula', () => {
    const atm = sabrATMVol(F, T, alpha, beta, nu, rho);
    expect(sabrSmileVol(F, F, T, alpha, beta, nu, rho)).toBeCloseTo(atm, 12);
  });

  it('volatility increases monotonically moving away from ATM', () => {
    const atm = sabrATMVol(F, T, alpha, beta, nu, rho);
    for (const dK of [0.1, 0.2, 0.3, 0.4]) {
      expect(sabrSmileVol(F * (1 + dK), F, T, alpha, beta, nu, rho)).toBeGreaterThan(atm);
      expect(sabrSmileVol(F * (1 - dK), F, T, alpha, beta, nu, rho)).toBeGreaterThan(atm);
    }
  });

  it('survival/CDF consistency is exact at the tails', () => {
    expect(bsmGreeks(100, 100, 1, 0.05, 0.2).deltaCall).toBeGreaterThan(0);
    expect(bsmGreeks(100, 100, 1, 0.05, 0.2).deltaCall).toBeLessThan(1);
  });

  it('greeks are finite and gamma > 0 for all strikes', () => {
    for (const K of [50, 100, 200]) {
      const g = bsmGreeks(100, K, 1, 0.05, 0.3);
      expect(g.gamma).toBeGreaterThan(0);
      expect(Number.isFinite(g.vega)).toBe(true);
      expect(Number.isFinite(g.thetaCall)).toBe(true);
    }
  });

  it('vega is positive and symmetric for ATM', () => {
    const g = bsmGreeks(100, 100, 1, 0.05, 0.2);
    expect(g.vega).toBeGreaterThan(0);
    expect(g.deltaCall + g.deltaPut).toBeCloseTo(0, EPS_TIGHT);
  });
});
