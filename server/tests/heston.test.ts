import { describe, expect, it } from 'vitest';
import { hestonPricing } from '../src/services/modelExecutors/heston.js';

// Regression for the Simpson off-by-one flagged in #16: the quadrature loop
// started at u = 0.01 and weighted the terminal node 2 instead of 1, so the
// endpoint error could swamp the sum and clamp the price to 0.
describe('hestonPricing (Express copy)', () => {
  const atm = { S0: 100, K: 100, T: 1, r: 0.05, v0: 0.04, kappa: 2, theta: 0.04, sigma_v: 0.951, rho: 0.97 };

  it('returns finite, positive ATM prices', () => {
    const r = hestonPricing(atm);
    expect(Number.isFinite(r.call)).toBe(true);
    expect(Number.isFinite(r.put)).toBe(true);
    expect(r.call).toBeGreaterThan(0);
    expect(r.put).toBeGreaterThanOrEqual(0);
    expect(Number.isFinite(r.deltaCall)).toBe(true);
    expect(Number.isFinite(r.vega)).toBe(true);
  });

  it('price increases with spot', () => {
    expect(hestonPricing({ ...atm, S0: 110 }).call).toBeGreaterThan(hestonPricing(atm).call);
  });

  it('falls back to intrinsic value at zero maturity', () => {
    const r = hestonPricing({ ...atm, T: 0 });
    expect(r.call).toBe(0);
    expect(r.put).toBe(0);
    expect(r.deltaCall).toBe(0);
    expect(r.vega).toBe(0);
  });
});
