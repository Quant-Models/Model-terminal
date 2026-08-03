// ============================================================================
// Fixed-income runners: NELSON_SIEGEL, HULL_WHITE_1F, MERTON_CREDIT,
// BLACK_CAP_FLOOR
//
// Backed by the closed-form term-structure / credit / rate-option routines in
// src/math.
// ============================================================================

import { nelsonSiegelCurve, mertonDistanceToDefault, mertonDefaultProbability, capletPrice, floorletPrice } from '../../math/valuation';
import { hwYield } from '../../math/fixedIncome';
import { ValidationBuilder } from '../validation';
import type { ModelParams, ModelRunResult, ModelRunner } from '../types';
import { r2, r4 } from './helpers';

function tenorsTo(tau: number): number[] {
  const out: number[] = [];
  for (let t = 0.25; t <= tau + 1e-9; t += 0.25) out.push(t);
  return out;
}

// ---------------------------------------------------------------------------
// Nelson-Siegel
// ---------------------------------------------------------------------------

const nelsonSiegelRunner: ModelRunner = {
  modelId: 'NELSON_SIEGEL',
  name: 'Nelson-Siegel Term Structure',
  validate(params) {
    const vb = new ValidationBuilder();
    vb.requireNumber(params, 'beta0', 'Long-term rate beta0', { min: -50, max: 50 });
    vb.requireNumber(params, 'beta1', 'Short-term factor beta1', { min: -50, max: 50 });
    vb.requireNumber(params, 'beta2', 'Curvature factor beta2', { min: -50, max: 50 });
    vb.requireNumber(params, 'lambda', 'Decay lambda', { min: 1e-6, max: 20 });
    vb.optionalNumber(params, 'tau', 10, 'Max maturity', { clamp: true, min: 0.25, max: 60 });
    return vb.toStatus();
  },
  run(params) {
    const vb = new ValidationBuilder();
    const beta0 = vb.requireNumber(params, 'beta0', 'Long-term rate beta0', { min: -50, max: 50 });
    const beta1 = vb.requireNumber(params, 'beta1', 'Short-term factor beta1', { min: -50, max: 50 });
    const beta2 = vb.requireNumber(params, 'beta2', 'Curvature factor beta2', { min: -50, max: 50 });
    const lambda = vb.requireNumber(params, 'lambda', 'Decay lambda', { min: 1e-6, max: 20 });
    const tau = vb.optionalNumber(params, 'tau', 10, 'Max maturity', { clamp: true, min: 0.25, max: 60 });

    const tenors = tenorsTo(tau);
    const curve = nelsonSiegelCurve(beta0, beta1, beta2, lambda, tenors);
    const level = curve[curve.length - 1];
    const short = curve[0];

    return {
      metrics: {
        primary: r2(level),
        label: `Yield at ${tau}y`,
        unit: '%',
        short_end_yield: r2(short),
        long_end_yield: r2(level),
        curve_slope: r2(level - short),
        beta0,
        beta1,
        beta2,
        lambda,
      },
      visualization_data: {
        modelType: 'line',
        bins: tenors.map((t) => `${t}y`),
        yields: curve.map(r2),
      },
    };
  },
};

// ---------------------------------------------------------------------------
// Hull-White 1F
// ---------------------------------------------------------------------------

const hullWhiteRunner: ModelRunner = {
  modelId: 'HULL_WHITE_1F',
  name: 'Hull-White One-Factor',
  validate(params) {
    const vb = new ValidationBuilder();
    vb.requireNumber(params, 'a', 'Mean reversion a', { min: 0, max: 10 });
    vb.requireNumber(params, 'sigma', 'Volatility', { min: 1e-6, max: 1 });
    vb.requireNumber(params, 'r0', 'Initial rate', { min: -0.5, max: 1 });
    vb.requireNumber(params, 'T', 'Maturity (years)', { min: 0.1, max: 60 });
    return vb.toStatus();
  },
  run(params) {
    const vb = new ValidationBuilder();
    const a = vb.requireNumber(params, 'a', 'Mean reversion a', { min: 0, max: 10 });
    const sigma = vb.requireNumber(params, 'sigma', 'Volatility', { min: 1e-6, max: 1 });
    const r0 = vb.requireNumber(params, 'r0', 'Initial rate', { min: -0.5, max: 1 });
    const T = vb.requireNumber(params, 'T', 'Maturity (years)', { min: 0.1, max: 60 });

    const tenors = tenorsTo(T);
    const yields = hwYield(r0, a, sigma, T, tenors).map((y) => y * 100);
    const terminal = yields[yields.length - 1];

    return {
      metrics: {
        primary: r2(terminal),
        label: `HW Yield at ${T}y`,
        unit: '%',
        initial_rate: r2(r0 * 100),
        mean_reversion_a: a,
        vol_sigma: r4(sigma),
      },
      visualization_data: {
        modelType: 'line',
        bins: tenors.map((t) => `${t}y`),
        yields: yields.map(r2),
      },
    };
  },
};

// ---------------------------------------------------------------------------
// Merton credit risk
// ---------------------------------------------------------------------------

const mertonRunner: ModelRunner = {
  modelId: 'MERTON_CREDIT',
  name: 'Merton Distance-to-Default',
  validate(params) {
    const vb = new ValidationBuilder();
    vb.requireNumber(params, 'assetValue', 'Asset value', { min: 1e-6 });
    vb.requireNumber(params, 'debt', 'Debt face value', { min: 1e-6 });
    vb.requireNumber(params, 'assetVol', 'Asset volatility', { min: 1e-6, max: 2 });
    vb.optionalNumber(params, 'r', 0.05, 'Risk-free rate', { clamp: true, min: -0.2, max: 0.5 });
    vb.requireNumber(params, 'T', 'Horizon (years)', { min: 1e-6, max: 60 });
    return vb.toStatus();
  },
  run(params) {
    const vb = new ValidationBuilder();
    const assetValue = vb.requireNumber(params, 'assetValue', 'Asset value', { min: 1e-6 });
    const debt = vb.requireNumber(params, 'debt', 'Debt face value', { min: 1e-6 });
    const assetVol = vb.requireNumber(params, 'assetVol', 'Asset volatility', { min: 1e-6, max: 2 });
    const r = vb.optionalNumber(params, 'r', 0.05, 'Risk-free rate', { clamp: true, min: -0.2, max: 0.5 });
    const T = vb.requireNumber(params, 'T', 'Horizon (years)', { min: 1e-6, max: 60 });

    const dd = mertonDistanceToDefault(assetValue, debt, assetVol, r, T);
    const pd = mertonDefaultProbability(assetValue, debt, assetVol, r, T);

    return {
      metrics: {
        primary: r4(pd),
        label: 'Probability of Default',
        unit: 'Probability',
        pd_pct: r4(pd * 100),
        distance_to_default: r2(dd),
        leverage_ratio: r2(debt / assetValue),
        asset_value: assetValue,
        debt,
        horizon: T,
      },
      visualization_data: {
        modelType: 'line',
        bins: Array.from({ length: 12 }, (_, i) => `y${i + 1}`),
        dd_path: Array.from({ length: 12 }, (_, i) =>
          r2(mertonDistanceToDefault(assetValue, debt, assetVol, r, 0.25 + i * 0.25)),
        ),
      },
    };
  },
};

// ---------------------------------------------------------------------------
// Black cap / floor
// ---------------------------------------------------------------------------

const blackCapFloorRunner: ModelRunner = {
  modelId: 'BLACK_CAP_FLOOR',
  name: 'Black-76 Caplet / Floorlet',
  validate(params) {
    const vb = new ValidationBuilder();
    vb.requireNumber(params, 'forwardRate', 'Forward rate', { min: -0.5, max: 1 });
    vb.requireNumber(params, 'strike', 'Strike rate', { min: -0.5, max: 1 });
    vb.requireNumber(params, 'sigma', 'Volatility', { min: 1e-6, max: 2 });
    vb.requireNumber(params, 'T', 'Time to expiry', { min: 1e-6, max: 60 });
    vb.optionalNumber(params, 'tenor', 0.5, 'Accrual tenor', { clamp: true, min: 1e-6, max: 5 });
    vb.optionalNumber(params, 'r', 0.04, 'Risk-free rate', { clamp: true, min: -0.2, max: 0.5 });
    return vb.toStatus();
  },
  run(params) {
    const vb = new ValidationBuilder();
    const forwardRate = vb.requireNumber(params, 'forwardRate', 'Forward rate', { min: -0.5, max: 1 });
    const strike = vb.requireNumber(params, 'strike', 'Strike rate', { min: -0.5, max: 1 });
    const sigma = vb.requireNumber(params, 'sigma', 'Volatility', { min: 1e-6, max: 2 });
    const T = vb.requireNumber(params, 'T', 'Time to expiry', { min: 1e-6, max: 60 });
    const tenor = vb.optionalNumber(params, 'tenor', 0.5, 'Accrual tenor', { clamp: true, min: 1e-6, max: 5 });
    const r = vb.optionalNumber(params, 'r', 0.04, 'Risk-free rate', { clamp: true, min: -0.2, max: 0.5 });

    const df = Math.exp(-r * T);
    const caplet = capletPrice(forwardRate, strike, tenor, df, T, sigma);
    const floorlet = floorletPrice(forwardRate, strike, tenor, df, T, sigma);

    return {
      metrics: {
        primary: r4(caplet),
        label: 'Caplet Price',
        unit: 'Per unit notional',
        floorlet_price: r4(floorlet),
        discount_factor: r4(df),
        forward_rate: forwardRate,
        strike,
        vol: sigma,
        expiry: T,
        tenor,
      },
      visualization_data: {
        modelType: 'line',
        bins: Array.from({ length: 11 }, (_, i) => `${(forwardRate - 0.02 + i * 0.004) * 100}%`),
        caplet_prices: Array.from({ length: 11 }, (_, i) =>
          r4(capletPrice(forwardRate, forwardRate - 0.02 + i * 0.004, tenor, df, T, sigma)),
        ),
        floorlet_prices: Array.from({ length: 11 }, (_, i) =>
          r4(floorletPrice(forwardRate, forwardRate - 0.02 + i * 0.004, tenor, df, T, sigma)),
        ),
      },
    };
  },
};

export const fixedIncomeRunners: ModelRunner[] = [
  nelsonSiegelRunner,
  hullWhiteRunner,
  mertonRunner,
  blackCapFloorRunner,
];
