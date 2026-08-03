// ============================================================================
// Option pricing runners: BLACK_SCHOLES, BINOMIAL, SABR, HESTON, HESTON_NANDI
//
// Every runner performs real computation backed by the closed-form math in
// src/math. There are no mock paths. Validation is strict: non-finite or
// out-of-domain parameters produce hard errors that block execution.
// ============================================================================

import { bsmGreeks, bsmPrice } from '../../math/bsm';
import { cAdd, cSub, cMul, cDiv, cExp, cLog, cSqrt, cFromReal, type Complex } from '../../math/complex';
import { computeSmileData, sabrATMVol } from '../../math/sabr';
import { hnOptionPrice } from '../../math/hestonNandi';
import { crrBinomialPrice, mcSimulate } from '../../math/numerical';
import { ValidationBuilder } from '../validation';
import type { ModelParams, ModelRunResult, ModelRunner } from '../types';

const r2 = (n: number): number => Math.round(n * 10000) / 10000;
const r4 = (n: number): number => Math.round(n * 1000000) / 1000000;

// ---------------------------------------------------------------------------
// Black-Scholes
// ---------------------------------------------------------------------------

const blackScholesRunner: ModelRunner = {
  modelId: 'BLACK_SCHOLES',
  name: 'Black-Scholes Closed Form',
  validate(params) {
    const vb = new ValidationBuilder();
    vb.requireNumber(params, 'S0', 'Spot', { min: 1e-6 });
    vb.requireNumber(params, 'K', 'Strike', { min: 1e-6 });
    vb.requireNumber(params, 'T', 'Time to expiry', { min: 1e-6 });
    vb.requireNumber(params, 'sigma', 'Volatility', { min: 1e-6, max: 5 });
    vb.optionalNumber(params, 'r', 0.04, 'Risk-free rate', { clamp: true, min: -0.5, max: 0.5 });
    return vb.toStatus();
  },
  run(params) {
    const vb = new ValidationBuilder();
    const S0 = vb.requireNumber(params, 'S0', 'Spot', { min: 1e-6 });
    const K = vb.requireNumber(params, 'K', 'Strike', { min: 1e-6 });
    const T = vb.requireNumber(params, 'T', 'Time to expiry', { min: 1e-6 });
    const sigma = vb.requireNumber(params, 'sigma', 'Volatility', { min: 1e-6, max: 5 });
    const r = vb.optionalNumber(params, 'r', 0.04, 'Risk-free rate', { clamp: true, min: -0.5, max: 0.5 });

    const greeks = bsmGreeks(S0, K, T, r, sigma);

    const strikes = Array.from({ length: 11 }, (_, i) => S0 * (0.7 + i * 0.06));
    const calls = strikes.map((s) => bsmPrice(s, K, T, r, sigma, true));
    const puts = strikes.map((s) => bsmPrice(s, K, T, r, sigma, false));

    const metrics: Record<string, unknown> = {
      primary: r4(greeks.call),
      label: 'Black-Scholes Call Price',
      unit: 'USD',
      call: r4(greeks.call),
      put: r4(greeks.put),
      delta_call: r2(greeks.deltaCall),
      delta_put: r2(greeks.deltaPut),
      gamma: r4(greeks.gamma),
      vega: r2(greeks.vega),
      theta_call: r2(greeks.thetaCall),
      theta_put: r2(greeks.thetaPut),
      rho_call: r2(greeks.rhoCall),
      rho_put: r2(greeks.rhoPut),
      d1: r2(greeks.d1),
      d2: r2(greeks.d2),
    };

    const result: ModelRunResult = {
      metrics,
      visualization_data: {
        modelType: 'line',
        strikes: strikes.map((s) => Math.round(s * 100) / 100),
        call_prices: calls.map(r4),
        put_prices: puts.map(r4),
      },
    };
    return result;
  },
};

// ---------------------------------------------------------------------------
// Binomial tree
// ---------------------------------------------------------------------------

const binomialRunner: ModelRunner = {
  modelId: 'BINOMIAL',
  name: 'Cox-Ross-Rubinstein Binomial Tree',
  validate(params) {
    const vb = new ValidationBuilder();
    vb.requireNumber(params, 'S0', 'Spot', { min: 1e-6 });
    vb.requireNumber(params, 'K', 'Strike', { min: 1e-6 });
    vb.requireNumber(params, 'T', 'Time to expiry', { min: 1e-6 });
    vb.requireNumber(params, 'sigma', 'Volatility', { min: 1e-6, max: 5 });
    vb.optionalNumber(params, 'r', 0.04, 'Risk-free rate', { clamp: true, min: -0.5, max: 0.5 });
    vb.optionalNumber(params, 'steps', 500, 'Tree steps', { integer: true, clamp: true, min: 10, max: 3000 });
    return vb.toStatus();
  },
  run(params) {
    const vb = new ValidationBuilder();
    const S0 = vb.requireNumber(params, 'S0', 'Spot', { min: 1e-6 });
    const K = vb.requireNumber(params, 'K', 'Strike', { min: 1e-6 });
    const T = vb.requireNumber(params, 'T', 'Time to expiry', { min: 1e-6 });
    const sigma = vb.requireNumber(params, 'sigma', 'Volatility', { min: 1e-6, max: 5 });
    const r = vb.optionalNumber(params, 'r', 0.04, 'Risk-free rate', { clamp: true, min: -0.5, max: 0.5 });
    const steps = vb.optionalNumber(params, 'steps', 500, 'Tree steps', { integer: true, clamp: true, min: 10, max: 3000 });

    const call = crrBinomialPrice(S0, K, T, r, sigma, steps).price;
    const put = call - S0 + K * Math.exp(-r * T);

    const mc = mcSimulate(S0, K, T, r, sigma, 5000);

    return {
      metrics: {
        primary: r4(call),
        label: 'Binomial Call Price',
        unit: 'USD',
        put: r4(put),
        mc_reference_call: r4(mc.price),
        tree_steps: steps,
      },
      visualization_data: {
        modelType: 'line',
        strikes: Array.from({ length: 11 }, (_, i) => Math.round((S0 * (0.7 + i * 0.06)) * 100) / 100),
        terminal_distribution: mc.distribution,
      },
    };
  },
};

// ---------------------------------------------------------------------------
// SABR
// ---------------------------------------------------------------------------

const sabrRunner: ModelRunner = {
  modelId: 'SABR',
  name: 'SABR Stochastic Volatility',
  validate(params) {
    const vb = new ValidationBuilder();
    vb.requireNumber(params, 'F', 'Forward', { min: 1e-6 });
    vb.requireNumber(params, 'T', 'Time to expiry', { min: 1e-6 });
    vb.requireNumber(params, 'alpha', 'Vol-of-vol alpha', { min: 1e-6, max: 2 });
    vb.requireNumber(params, 'nu', 'Vol-vol nu', { min: 1e-6, max: 2 });
    vb.optionalNumber(params, 'beta', 0.5, 'Beta', { clamp: true, min: 0.01, max: 1 });
    vb.optionalNumber(params, 'rho', -0.3, 'Correlation rho', { clamp: true, min: -0.99, max: 0.99 });
    return vb.toStatus();
  },
  run(params) {
    const vb = new ValidationBuilder();
    const F = vb.requireNumber(params, 'F', 'Forward', { min: 1e-6 });
    const T = vb.requireNumber(params, 'T', 'Time to expiry', { min: 1e-6 });
    const alpha = vb.requireNumber(params, 'alpha', 'Vol-of-vol alpha', { min: 1e-6, max: 2 });
    const nu = vb.requireNumber(params, 'nu', 'Vol-vol nu', { min: 1e-6, max: 2 });
    const beta = vb.optionalNumber(params, 'beta', 0.5, 'Beta', { clamp: true, min: 0.01, max: 1 });
    const rho = vb.optionalNumber(params, 'rho', -0.3, 'Correlation rho', { clamp: true, min: -0.99, max: 0.99 });

    const atm = sabrATMVol(F, T, alpha, beta, nu, rho);
    const smile = computeSmileData(F, T, alpha, beta, nu, rho);

    return {
      metrics: {
        primary: r4(atm),
        label: 'SABR ATM Implied Volatility',
        unit: 'Vol (decimal)',
        atm_vol_pct: r2(atm * 100),
        alpha,
        beta,
        nu,
        rho,
      },
      visualization_data: {
        modelType: 'line',
        strikes: smile.map((p) => p.strike),
        implied_vol_pct: smile.map((p) => p.iv),
        atm_vol_pct: smile.map((p) => p.atm),
      },
    };
  },
};

// ---------------------------------------------------------------------------
// Heston — closed-form characteristic function + Simpson integration
// ---------------------------------------------------------------------------

const ONE: Complex = [1, 0];

/**
 * Logarithm of the Heston characteristic function E[e^{z·ln S_T}], computed in
 * log space to avoid intermediate exp overflow during Fourier inversion.
 * Convention (Heston 1993 / Rouah): with `z` the complex frequency,
 *   d² = (κ − ρσ·z)² + σ²·(z − z²), and the drift term is r·T·z.
 * This reduces exactly to the Black-Scholes characteristic function as the
 * vol-of-vol tends to zero (v0 = θ).
 */
export function hestonLogPhi(
  z: Complex,
  S0: number, r: number, T: number,
  v0: number, kappa: number, theta: number, sigmaV: number, rho: number,
): Complex {
  const zz = cMul(z, z);

  const kappaTerm = cSub(cFromReal(kappa), cMul(cFromReal(rho * sigmaV), z));
  const dSq = cSub(
    cMul(kappaTerm, kappaTerm),
    cMul(cFromReal(sigmaV * sigmaV), cSub(zz, z)),
  );
  const d = cSqrt(dSq);

  const g = cDiv(cSub(kappaTerm, d), cAdd(kappaTerm, d));
  const eDT = cExp(cMul(d, cFromReal(-T)));
  const gTerm = cSub(ONE, cMul(g, eDT));

  const C = cAdd(
    cMul(cFromReal(r * T), z),
    cMul(
      cFromReal((kappa * theta) / (sigmaV * sigmaV)),
      cSub(cMul(cSub(kappaTerm, d), cFromReal(T)), cMul(cFromReal(2), cLog(cDiv(gTerm, cSub(ONE, g))))),
    ),
  );

  const D = cMul(
    cDiv(cSub(kappaTerm, d), cFromReal(sigmaV * sigmaV)),
    cDiv(cSub(ONE, eDT), gTerm),
  );

  const sPow = cMul(z, cFromReal(Math.log(S0)));
  return cAdd(sPow, cAdd(C, cMul(D, cFromReal(v0))));
}

/** Heston price under the characteristic-function convention C = S·P1 − K·e^{−rT}·P2. */
export function hestonPrice(
  S0: number, K: number, T: number, r: number,
  v0: number, kappa: number, theta: number, sigmaV: number, rho: number,
): { call: number; put: number; p1: number; p2: number } {
  const PANELS = 2048;
  const U_MAX = 60;
  const h = U_MAX / PANELS;

  const integrate = (numeraire: 1 | 2): number => {
    const logPhi1 = hestonLogPhi(ONE, S0, r, T, v0, kappa, theta, sigmaV, rho);
    let sum = 0;
    const integrand = (u: number): number => {
      if (u === 0) return 0;
      const iu: Complex = [0, u];
      const expBase =
        numeraire === 2
          ? hestonLogPhi(iu, S0, r, T, v0, kappa, theta, sigmaV, rho)
          : cSub(
              hestonLogPhi(cAdd(iu, ONE), S0, r, T, v0, kappa, theta, sigmaV, rho),
              logPhi1,
            );
      const logTerm = cSub(cSub(expBase, cMul(iu, cFromReal(Math.log(K)))), cLog(iu));
      return cExp(logTerm)[0];
    };

    for (let i = 0; i < PANELS; i += 2) {
      sum += (integrand(i * h) + 4 * integrand((i + 1) * h) + integrand((i + 2) * h)) * (h / 3);
    }
    return sum / Math.PI;
  };

  const p1 = 0.5 + integrate(1);
  const p2 = 0.5 + integrate(2);
  const call = Math.max(0, S0 * p1 - K * Math.exp(-r * T) * p2);
  const put = Math.max(0, call - S0 + K * Math.exp(-r * T));
  return { call, put, p1, p2 };
}

const hestonRunner: ModelRunner = {
  modelId: 'HESTON',
  name: 'Heston Stochastic Volatility',
  validate(params) {
    const vb = new ValidationBuilder();
    vb.requireNumber(params, 'S0', 'Spot', { min: 1e-6 });
    vb.requireNumber(params, 'K', 'Strike', { min: 1e-6 });
    vb.requireNumber(params, 'T', 'Time to expiry', { min: 1e-6 });
    vb.requireNumber(params, 'v0', 'Initial variance', { min: 1e-6, max: 1 });
    vb.requireNumber(params, 'kappa', 'Mean reversion speed', { min: 1e-6, max: 20 });
    vb.requireNumber(params, 'theta', 'Long-run variance', { min: 1e-6, max: 1 });
    vb.requireNumber(params, 'sigma_v', 'Vol-of-vol', { min: 1e-6, max: 2 });
    vb.requireNumber(params, 'rho', 'Correlation', { min: -0.99, max: 0.99 });
    vb.optionalNumber(params, 'r', 0.05, 'Risk-free rate', { clamp: true, min: -0.5, max: 0.5 });
    return vb.toStatus();
  },
  run(params) {
    const vb = new ValidationBuilder();
    const S0 = vb.requireNumber(params, 'S0', 'Spot', { min: 1e-6 });
    const K = vb.requireNumber(params, 'K', 'Strike', { min: 1e-6 });
    const T = vb.requireNumber(params, 'T', 'Time to expiry', { min: 1e-6 });
    const v0 = vb.requireNumber(params, 'v0', 'Initial variance', { min: 1e-6, max: 1 });
    const kappa = vb.requireNumber(params, 'kappa', 'Mean reversion speed', { min: 1e-6, max: 20 });
    const theta = vb.requireNumber(params, 'theta', 'Long-run variance', { min: 1e-6, max: 1 });
    const sigmaV = vb.requireNumber(params, 'sigma_v', 'Vol-of-vol', { min: 1e-6, max: 2 });
    const rho = vb.requireNumber(params, 'rho', 'Correlation', { min: -0.99, max: 0.99 });
    const r = vb.optionalNumber(params, 'r', 0.05, 'Risk-free rate', { clamp: true, min: -0.5, max: 0.5 });

    const { call, put } = hestonPrice(S0, K, T, r, v0, kappa, theta, sigmaV, rho);
    const bsmRef = bsmPrice(S0, K, T, r, Math.sqrt(theta), true);

    const strikes = Array.from({ length: 9 }, (_, i) => S0 * (0.7 + i * 0.075));
    const calls = strikes.map((s) => hestonPrice(S0, s, T, r, v0, kappa, theta, sigmaV, rho).call);
    const puts = strikes.map((s) => hestonPrice(S0, s, T, r, v0, kappa, theta, sigmaV, rho).put);

    return {
      metrics: {
        primary: r4(call),
        label: 'Heston Call Price',
        unit: 'USD',
        put: r4(put),
        bsm_long_run_vol_reference: r4(bsmRef),
        v0,
        kappa,
        theta,
        sigma_v: sigmaV,
        rho,
      },
      visualization_data: {
        modelType: 'line',
        strikes: strikes.map((s) => Math.round(s * 100) / 100),
        call_prices: calls.map(r4),
        put_prices: puts.map(r4),
      },
    };
  },
};

// ---------------------------------------------------------------------------
// Heston-Nandi (GARCH option pricing)
// ---------------------------------------------------------------------------

const hestonNandiRunner: ModelRunner = {
  modelId: 'HESTON_NANDI',
  name: 'Heston-Nandi GARCH Option Pricing',
  validate(params) {
    const vb = new ValidationBuilder();
    vb.requireNumber(params, 'S0', 'Spot', { min: 1e-6 });
    vb.requireNumber(params, 'K', 'Strike', { min: 1e-6 });
    vb.requireNumber(params, 'T', 'Time to expiry', { min: 1e-6 });
    vb.requireNumber(params, 'omega', 'omega', { min: 1e-12, max: 1 });
    vb.requireNumber(params, 'alpha', 'alpha', { min: 0, max: 1 });
    vb.requireNumber(params, 'beta', 'beta', { min: 0, max: 1 });
    vb.requireNumber(params, 'gamma', 'gamma', { min: -1, max: 1 });
    vb.optionalNumber(params, 'r', 0.05, 'Risk-free rate', { clamp: true, min: -0.5, max: 0.5 });
    vb.optionalNumber(params, 'lambda', 0.01, 'lambda', { clamp: true, min: -1, max: 1 });
    vb.optionalNumber(params, 'v0', 0.04, 'Initial variance h1', { clamp: true, min: 1e-6, max: 1 });
    return vb.toStatus();
  },
  run(params) {
    const vb = new ValidationBuilder();
    const S0 = vb.requireNumber(params, 'S0', 'Spot', { min: 1e-6 });
    const K = vb.requireNumber(params, 'K', 'Strike', { min: 1e-6 });
    const T = vb.requireNumber(params, 'T', 'Time to expiry', { min: 1e-6 });
    const omega = vb.requireNumber(params, 'omega', 'omega', { min: 1e-12, max: 1 });
    const alpha = vb.requireNumber(params, 'alpha', 'alpha', { min: 0, max: 1 });
    const beta = vb.requireNumber(params, 'beta', 'beta', { min: 0, max: 1 });
    const gamma = vb.requireNumber(params, 'gamma', 'gamma', { min: -1, max: 1 });
    const r = vb.optionalNumber(params, 'r', 0.05, 'Risk-free rate', { clamp: true, min: -0.5, max: 0.5 });
    const lambda = vb.optionalNumber(params, 'lambda', 0.01, 'lambda', { clamp: true, min: -1, max: 1 });
    const h1 = vb.optionalNumber(params, 'v0', 0.04, 'Initial variance h1', { clamp: true, min: 1e-6, max: 1 });

    const { call, put } = hnOptionPrice(S0, K, Math.round(T), r, lambda, omega, alpha, beta, gamma, h1);

    return {
      metrics: {
        primary: r4(call),
        label: 'Heston-Nandi Call Price',
        unit: 'USD',
        put: r4(put),
        omega,
        alpha,
        beta,
        gamma,
        lambda,
      },
      visualization_data: {
        modelType: 'line',
        strikes: Array.from({ length: 9 }, (_, i) => Math.round(S0 * (0.7 + i * 0.075) * 100) / 100),
        call_prices: Array.from({ length: 9 }, (_, i) =>
          r4(hnOptionPrice(S0, S0 * (0.7 + i * 0.075), Math.round(T), r, lambda, omega, alpha, beta, gamma, h1).call),
        ),
      },
    };
  },
};

export const optionRunners: ModelRunner[] = [
  blackScholesRunner,
  binomialRunner,
  sabrRunner,
  hestonRunner,
  hestonNandiRunner,
];
