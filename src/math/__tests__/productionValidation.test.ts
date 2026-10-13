import { describe, it, expect } from 'vitest';
import {
  capmExpectedReturn,
  gordonGrowthPrice,
  discountCashFlows,
  gordonTerminalValue,
  fcfeValue,
  fcffValue,
  garchForecast,
  bollingerBands,
  kellyFraction,
  riskParityWeights,
  sharpeRatio,
  downsideDeviation,
  sortinoRatio,
  amihudIlliquidity,
  linearPriceImpact,
  nelsonSiegelYield,
  mertonDistanceToDefault,
  mertonDefaultProbability,
  black76Price,
  capletPrice,
  floorletPrice,
  cpmmPrice,
  cpmmSwapOutput,
  cpmmPriceImpact,
  crrBinomialPrice,
  optimizePortfolio,
  minVariancePortfolio,
  analyticGaussianVaR,
  analyticGaussianES,
  bsmPrice,
} from '../index';

describe('production-candidate: CAPM', () => {
  it('E[R] = rf + β(Rm − rf)', () => {
    expect(capmExpectedReturn(1.2, 0.04, 0.10)).toBeCloseTo(0.112, 9);
    expect(capmExpectedReturn(0, 0.03, 0.08)).toBeCloseTo(0.03, 9);
  });
});

describe('production-candidate: DDM (Gordon growth)', () => {
  it('P = D/(r − g)', () => {
    expect(gordonGrowthPrice(2, 0.10, 0.03)).toBeCloseTo(28.57142857, 6);
  });
  it('returns NaN when r ≤ g (no finite value)', () => {
    expect(Number.isNaN(gordonGrowthPrice(2, 0.03, 0.04))).toBe(true);
  });
});

describe('production-candidate: DCF family', () => {
  it('discountCashFlows sums PV of explicit forecast', () => {
    expect(discountCashFlows([100, 100, 100], 0.10)).toBeCloseTo(248.6851991, 6);
  });
  it('gordonTerminalValue = FCF(1+g)/(r−g)', () => {
    expect(gordonTerminalValue(100, 0.10, 0.03)).toBeCloseTo(1471.4285714, 5);
  });
  it('FCFE discounts equity cash flows at cost of equity', () => {
    expect(fcfeValue([50, 60, 70], 0.12)).toBeCloseTo(142.2991, 3);
  });
  it('FCFF uses WACC and matches DCF', () => {
    const cf = [80, 90, 100];
    const wacc = 0.11;
    const tv = gordonTerminalValue(100, wacc, 0.02);
    expect(fcffValue(cf, wacc, tv, 3)).toBeCloseTo(discountCashFlows(cf, wacc, tv, 3), 9);
  });
});

describe('production-candidate: GARCH(1,1)', () => {
  it('h1 = ω + αε² + βh₀', () => {
    expect(garchForecast(0.0001, 0.15, 0.82, 0.0004, 0.0004, 1)[0]).toBeCloseTo(0.000488, 12);
  });
  it('long-run mean reverts toward ω/(1−α−β)', () => {
    const omega = 0.0001, alpha = 0.1, beta = 0.8;
    const longRun = omega / (1 - alpha - beta);
    const path = garchForecast(omega, alpha, beta, 0.000001, 0.000001, 1000);
    expect(path[path.length - 1]).toBeCloseTo(longRun, 8);
  });
});

describe('production-candidate: Bollinger Bands', () => {
  it('last band of 1..10 with period 5, k=2', () => {
    const bands = bollingerBands([1, 2, 3, 4, 5, 6, 7, 8, 9, 10], 5, 2);
    const last = bands[bands.length - 1];
    expect(last.mid).toBeCloseTo(8, 9);
    expect(last.upper).toBeCloseTo(8 + 2 * Math.sqrt(2), 6);
    expect(last.lower).toBeCloseTo(8 - 2 * Math.sqrt(2), 6);
  });
});

describe('production-candidate: Kelly criterion', () => {
  it('f* = (pb−q)/b', () => {
    expect(kellyFraction(0.6, 1)).toBeCloseTo(0.2, 9);
    expect(kellyFraction(0.55, 2)).toBeCloseTo(0.325, 9);
  });
});

describe('production-candidate: risk parity', () => {
  it('inverse-vol weights sum to 1', () => {
    const w = riskParityWeights([0.2, 0.3, 0.6]);
    expect(w[0]).toBeCloseTo(0.5, 9);
    expect(w[1]).toBeCloseTo(1 / 3, 9);
    expect(w[2]).toBeCloseTo(1 / 6, 9);
    expect(w.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 9);
  });
});

describe('production-candidate: Sharpe / Sortino', () => {
  it('Sharpe = (rp−rf)/σ', () => {
    expect(sharpeRatio(0.12, 0.04, 0.2)).toBeCloseTo(0.4, 9);
  });
  it('downside deviation uses only negative deviations from target', () => {
    const dd = downsideDeviation([0.05, 0.08, -0.02, 0.01], 0.03);
    expect(dd).toBeCloseTo(Math.sqrt(0.0029 / 4), 9);
  });
  it('Sortino = (rp−rf)/downside', () => {
    const rets = [0.05, 0.08, -0.02, 0.01, 0.06];
    const ratio = sortinoRatio(0.10, 0.04, rets, 0.05);
    const dd = downsideDeviation(rets, 0.05);
    expect(ratio).toBeCloseTo(0.06 / dd, 9);
  });
});

describe('production-candidate: Amihud & price impact', () => {
  it('illiquidity = mean(|r|/dollarVol)', () => {
    expect(amihudIlliquidity([0.01, 0.02], [1000, 2000])).toBeCloseTo(1e-5, 12);
  });
  it('linear impact = k·q/ADV', () => {
    expect(linearPriceImpact(1000, 100000, 0.1)).toBeCloseTo(0.001, 12);
  });
});

describe('production-candidate: Nelson-Siegel', () => {
  it('y(t) matches the factor-loading expression', () => {
    expect(nelsonSiegelYield(0.03, -0.01, 0.02, 1, 5)).toBeCloseTo(0.0318517652, 7);
  });
  it('factor-2 loading is exactly (1−e^{−λt})/(λt)', () => {
    const beta2 = 0;
    expect(nelsonSiegelYield(0.02, -0.01, beta2, 1, 5)).toBeCloseTo(0.02 - 0.01 * (1 - Math.exp(-5)) / 5, 9);
  });
});

describe('production-candidate: Merton credit risk', () => {
  it('distance-to-default closed form', () => {
    const dd = mertonDistanceToDefault(100, 80, 0.25, 0.03, 1);
    expect(dd).toBeCloseTo(0.8875742, 6);
  });
  it('PD = Φ(−DD)', () => {
    expect(mertonDefaultProbability(100, 80, 0.25, 0.03, 1)).toBeCloseTo(0.1874, 3);
  });
});

describe('production-candidate: Black-76', () => {
  it('ATM call = F·N(d1) − K·N(d2)', () => {
    expect(black76Price(100, 100, 0.25, 0, 0.2, true)).toBeCloseTo(3.9877612, 4);
  });
  it('put-call parity: C − P = e^{−rT}(F−K)', () => {
    const F = 100, K = 105, T = 0.5, r = 0.05, vol = 0.2;
    const c = black76Price(F, K, T, r, vol, true);
    const p = black76Price(F, K, T, r, vol, false);
    expect(c - p).toBeCloseTo(Math.exp(-r * T) * (F - K), 8);
  });
  it('caplet = Δt·df·Black76(F,K,t)', () => {
    const caplet = capletPrice(0.05, 0.04, 0.25, 0.97, 0.5, 0.2);
    const expected = 0.25 * 0.97 * black76Price(0.05, 0.04, 0.5, 0, 0.2, true);
    expect(caplet).toBeCloseTo(expected, 9);
  });
  it('floorlet = Δt·df·Black76 put', () => {
    const floorlet = floorletPrice(0.05, 0.04, 0.25, 0.97, 0.5, 0.2);
    const expected = 0.25 * 0.97 * black76Price(0.05, 0.04, 0.5, 0, 0.2, false);
    expect(floorlet).toBeCloseTo(expected, 9);
  });
});

describe('production-candidate: CPMM', () => {
  it('marginal price = y/x', () => {
    expect(cpmmPrice(100, 200)).toBeCloseTo(2, 9);
  });
  it('swap output follows constant product', () => {
    expect(cpmmSwapOutput(100, 200, 10, 0)).toBeCloseTo(18.1818182, 6);
  });
  it('fee reduces the received output', () => {
    expect(cpmmSwapOutput(100, 200, 10, 0.003)).toBeLessThan(cpmmSwapOutput(100, 200, 10, 0));
  });
  it('price impact is positive execution cost, not negative marginal drift', () => {
    const impact = cpmmPriceImpact(100, 10, 0.003);
    expect(impact).toBeCloseTo(0.093389, 6);
    expect(impact).toBeGreaterThan(0);
    // Marginal spot drift over the same swap goes the other way — the two must not be conflated.
    const dy = cpmmSwapOutput(100, 100, 10, 0.003);
    const drift = cpmmPrice(100 + 10, 100 - dy) / cpmmPrice(100, 100) - 1;
    expect(drift).toBeLessThan(0);
    expect(Math.abs(impact + drift)).toBeGreaterThan(0.01);
  });
  it('impact grows with trade size', () => {
    expect(cpmmPriceImpact(100, 50, 0.003)).toBeGreaterThan(cpmmPriceImpact(100, 10, 0.003));
    expect(cpmmPriceImpact(100, 0.01, 0.003)).toBeLessThan(cpmmPriceImpact(100, 10, 0.003));
  });
});

describe('production-candidate: binomial tree ↔ Black-Scholes convergence', () => {
  const S0 = 100, K = 100, T = 0.25, r = 0.04, sigma = 0.2;
  const bsmCall = bsmPrice(S0, K, T, r, sigma, true);
  it('CRR converges to the Black-Scholes value', () => {
    expect(bsmCall).toBeCloseTo(4.4852, 3);
    const coarse = crrBinomialPrice(S0, K, T, r, sigma, 200).price;
    const fine = crrBinomialPrice(S0, K, T, r, sigma, 400).price;
    expect(coarse).toBeCloseTo(bsmCall, 2);
    expect(fine).toBeCloseTo(bsmCall, 2);
  });
});

describe('production-candidate: MVO exact optimizer', () => {
  const mu = [0.1, 0.08];
  const sigma = [[0.04, 0.01], [0.01, 0.02]];
  it('min-variance weights are the analytic Σ⁻¹1 solution', () => {
    const mv = minVariancePortfolio(mu, sigma);
    expect(mv.weights[0]).toBeCloseTo(0.25, 6);
    expect(mv.weights[1]).toBeCloseTo(0.75, 6);
    expect(mv.portfolioReturn).toBeCloseTo(0.085, 9);
    expect(mv.portfolioVol).toBeCloseTo(Math.sqrt(0.0175), 9);
  });
  it('binding target-return constraint is satisfied exactly', () => {
    const { weights, portfolioReturn, feasible } = optimizePortfolio(mu, sigma, 0, 0.09);
    expect(feasible).toBe(true);
    expect(weights[0]).toBeCloseTo(0.5, 6);
    expect(weights[1]).toBeCloseTo(0.5, 6);
    expect(portfolioReturn).toBeCloseTo(0.09, 9);
  });
  it('infeasible targets report feasible=false', () => {
    const { feasible } = optimizePortfolio(mu, sigma, 0.5, 0.50);
    expect(feasible).toBe(false);
  });
});

describe('production-candidate: analytic Gaussian VaR / ES', () => {
  it('VaR = −(μT + σ√T·z_α)', () => {
    expect(analyticGaussianVaR(0, 0.2, 1, 0.05)).toBeCloseTo(0.2 * 1.64485362695, 6);
  });
  it('ES = −μT + σ√T·φ(z_α)/α (textbook tail mean, not VaR + φ-term)', () => {
    const alpha = 0.05, vol = 0.2, horizon = 1, mu = 0;
    const es = analyticGaussianES(mu, vol, horizon, alpha);
    const z = 1.64485362695;
    const phi = Math.exp(-0.5 * z * z) / Math.sqrt(2 * Math.PI);
    expect(es).toBeCloseTo(-mu * horizon + (vol * Math.sqrt(horizon) * phi) / alpha, 6);
  });
});
