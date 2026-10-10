// ============================================================================
// Portfolio & risk runners: MVO, BLACK_LITTERMAN, RISK_PARITY, VAR, CVAR,
// KELLY, SHARPE_RATIO, SORTINO_RATIO, MONTE_CARLO_PORTFOLIO
//
// Real computation backed by the exact mean-variance / Black-Litterman / VaR
// routines in src/math. Monte-Carlo style runners are seeded and deterministic.
// ============================================================================

import { generateBLUniverse, blackLitterman } from '../../math/blackLitterman';
import { generateAssetUniverse, minVariancePortfolio, optimizePortfolio } from '../../math/markowitz';
import { simulateVaR, analyticGaussianVaR, analyticGaussianES } from '../../math/risk';
import {
  downsideDeviation,
  kellyFraction,
  riskParityWeights,
  sharpeRatio,
  sortinoRatio,
} from '../../math/valuation';
import { ValidationBuilder } from '../validation';
import type { ModelParams, ModelRunResult, ModelRunner } from '../types';
import { mulberry32, seededGaussian, r2, r4 } from './helpers';

function covFromUniverse(sigma: number[][], i: number, j: number): number {
  return sigma[i][j];
}

function equalWeightStats(mu: number[], sigma: number[][]): { ret: number; vol: number } {
  const w = 1 / mu.length;
  const ret = mu.reduce((s, v) => s + v, 0) * w;
  let variance = 0;
  for (let i = 0; i < mu.length; i++) {
    for (let j = 0; j < mu.length; j++) {
      variance += w * w * covFromUniverse(sigma, i, j);
    }
  }
  return { ret, vol: Math.sqrt(Math.max(variance, 0)) };
}

function weightsForCharts(weights: number[]): { assets: string[]; weights: number[] } {
  return {
    assets: weights.map((_, i) => `Asset ${String.fromCharCode(65 + i)}`),
    weights: weights.map((w) => r2(w)),
  };
}

// ---------------------------------------------------------------------------
// MVO
// ---------------------------------------------------------------------------

const mvoRunner: ModelRunner = {
  modelId: 'MVO',
  name: 'Mean-Variance Optimization',
  validate(params) {
    const vb = new ValidationBuilder();
    vb.optionalNumber(params, 'nAssets', 5, 'Number of assets', { integer: true, clamp: true, min: 2, max: 10 });
    vb.optionalNumber(params, 'riskAversion', 2.5, 'Risk aversion lambda', { clamp: true, min: 0.1, max: 20 });
    vb.optionalNumber(params, 'targetReturn', 0.08, 'Target return', { clamp: true, min: 0.001, max: 0.5 });
    return vb.toStatus();
  },
  run(params) {
    const vb = new ValidationBuilder();
    const nAssets = vb.optionalNumber(params, 'nAssets', 5, 'Number of assets', { integer: true, clamp: true, min: 2, max: 10 });
    const lambda = vb.optionalNumber(params, 'riskAversion', 2.5, 'Risk aversion lambda', { clamp: true, min: 0.1, max: 20 });
    const targetReturn = vb.optionalNumber(params, 'targetReturn', 0.08, 'Target return', { clamp: true, min: 0.001, max: 0.5 });

    const { mu, sigma } = generateAssetUniverse(nAssets);
    const { weights, portfolioReturn, portfolioVol, feasible } = optimizePortfolio(mu, sigma, lambda, targetReturn);
    const mv = minVariancePortfolio(mu, sigma);

    return {
      metrics: {
        primary: r4(portfolioVol),
        label: 'Portfolio Volatility',
        unit: 'Annualized vol',
        portfolio_return: r4(portfolioReturn),
        feasible,
        min_variance_return: r4(mv.portfolioReturn),
        min_variance_vol: r4(mv.portfolioVol),
        allocations: weightsForCharts(weights).weights,
        asset_labels: weightsForCharts(weights).assets,
      },
      visualization_data: {
        modelType: 'pie',
        weights,
        assets: weights.map((_, i) => `Asset ${String.fromCharCode(65 + i)}`),
      },
    };
  },
};

// ---------------------------------------------------------------------------
// Black-Litterman
// ---------------------------------------------------------------------------

const blackLittermanRunner: ModelRunner = {
  modelId: 'BLACK_LITTERMAN',
  name: 'Black-Litterman',
  validate(params) {
    const vb = new ValidationBuilder();
    vb.optionalNumber(params, 'lambda', 2.5, 'Risk aversion', { clamp: true, min: 0.1, max: 20 });
    vb.optionalNumber(params, 'tau', 0.05, 'tau', { clamp: true, min: 1e-6, max: 1 });
    vb.optionalNumber(params, 'delta', 0.1, 'View strength delta', { clamp: true, min: 0.01, max: 1 });
    vb.optionalNumber(params, 'views', 3, 'Number of views', { integer: true, clamp: true, min: 1, max: 8 });
    return vb.toStatus();
  },
  run(params) {
    const vb = new ValidationBuilder();
    const lambda = vb.optionalNumber(params, 'lambda', 2.5, 'Risk aversion', { clamp: true, min: 0.1, max: 20 });
    const tau = vb.optionalNumber(params, 'tau', 0.05, 'tau', { clamp: true, min: 1e-6, max: 1 });
    const delta = vb.optionalNumber(params, 'delta', 0.1, 'View strength delta', { clamp: true, min: 0.01, max: 1 });
    const views = vb.optionalNumber(params, 'views', 3, 'Number of views', { integer: true, clamp: true, min: 1, max: 8 });

    const { wMkt, sigma } = generateBLUniverse(views);
    const n = wMkt.length;
    const P = [Array.from({ length: n }, (_, i) => (i < views ? 1 / views : 0))];
    const Q = [delta];
    const { posteriorMu, posteriorSigma } = blackLitterman(sigma, wMkt, lambda, P, Q, tau);

    const posteriorVol = Math.sqrt(Math.max(posteriorSigma[0][0], 0));
    const sh = sharpeRatio(posteriorMu[0], 0.04, posteriorVol);

    return {
      metrics: {
        primary: r4(posteriorMu[0]),
        label: 'Posterior Expected Return (Asset 0)',
        unit: 'Return (decimal)',
        posterior_vol_asset_0: r4(posteriorVol),
        sharpe_asset_0: r2(sh),
        views,
        lambda,
        tau,
        posterior_returns: posteriorMu.map(r4),
      },
      visualization_data: {
        modelType: 'bar',
        assets: Array.from({ length: n }, (_, i) => `Asset ${String.fromCharCode(65 + i)}`),
        market_weights: wMkt.map((w) => r2(w)),
        posterior_returns: posteriorMu.map(r4),
      },
    };
  },
};

// ---------------------------------------------------------------------------
// Risk parity
// ---------------------------------------------------------------------------

const riskParityRunner: ModelRunner = {
  modelId: 'RISK_PARITY',
  name: 'Risk Parity',
  validate(params) {
    const vb = new ValidationBuilder();
    vb.optionalNumber(params, 'nAssets', 5, 'Number of assets', { integer: true, clamp: true, min: 2, max: 10 });
    vb.optionalNumber(params, 'riskTarget', 0.05, 'Risk target', { clamp: true, min: 0.005, max: 1 });
    return vb.toStatus();
  },
  run(params) {
    const vb = new ValidationBuilder();
    const nAssets = vb.optionalNumber(params, 'nAssets', 5, 'Number of assets', { integer: true, clamp: true, min: 2, max: 10 });
    const riskTarget = vb.optionalNumber(params, 'riskTarget', 0.05, 'Risk target', { clamp: true, min: 0.005, max: 1 });

    const { mu, sigma } = generateAssetUniverse(nAssets);
    const vols = mu.map((_, i) => Math.sqrt(Math.max(sigma[i][i], 0)));
    const weights = riskParityWeights(vols);
    const { ret, vol } = equalWeightStats(mu, sigma);
    const pvol = weights.reduce((acc, w, i) => acc + w * vols[i], 0);

    return {
      metrics: {
        primary: r4(pvol),
        label: 'Portfolio Volatility',
        unit: 'Annualized vol',
        expected_return: r4(ret),
        risk_target: riskTarget,
        weights: weightsForCharts(weights).weights,
        asset_labels: weightsForCharts(weights).assets,
      },
      visualization_data: {
        modelType: 'pie',
        weights,
        assets: weights.map((_, i) => `Asset ${String.fromCharCode(65 + i)}`),
      },
    };
  },
};

// ---------------------------------------------------------------------------
// Value-at-Risk (Monte-Carlo)
// ---------------------------------------------------------------------------

const varRunner: ModelRunner = {
  modelId: 'VAR',
  name: 'Value-at-Risk (Monte-Carlo)',
  validate(params) {
    const vb = new ValidationBuilder();
    vb.requireNumber(params, 'portfolio_value', 'Portfolio value', { min: 1e-6 });
    vb.optionalNumber(params, 'volatility', 0.015, 'Daily volatility', { clamp: true, min: 1e-6, max: 1 });
    vb.optionalNumber(params, 'horizon', 10, 'Horizon (days)', { integer: true, clamp: true, min: 1, max: 250 });
    vb.optionalNumber(params, 'nSims', 5000, 'Simulations', { integer: true, clamp: true, min: 1000, max: 100000 });
    vb.optionalNumber(params, 'mu', 0.0005, 'Daily drift', { clamp: true, min: -0.1, max: 0.1 });
    vb.optionalNumber(params, 'alpha', 0.95, 'Confidence level', { clamp: true, min: 0.5, max: 0.995 });
    return vb.toStatus();
  },
  run(params) {
    const vb = new ValidationBuilder();
    const portfolio = vb.requireNumber(params, 'portfolio_value', 'Portfolio value', { min: 1e-6 });
    const vol = vb.optionalNumber(params, 'volatility', 0.015, 'Daily volatility', { clamp: true, min: 1e-6, max: 1 });
    const horizon = vb.optionalNumber(params, 'horizon', 10, 'Horizon (days)', { integer: true, clamp: true, min: 1, max: 250 });
    const nSims = vb.optionalNumber(params, 'nSims', 5000, 'Simulations', { integer: true, clamp: true, min: 1000, max: 100000 });
    const mu = vb.optionalNumber(params, 'mu', 0.0005, 'Daily drift', { clamp: true, min: -0.1, max: 0.1 });
    const confidence = vb.optionalNumber(params, 'alpha', 0.95, 'Confidence level', { clamp: true, min: 0.5, max: 0.995 });
    const seed = vb.optionalNumber(params, 'seed', 42, 'Seed', { integer: true, clamp: true, min: 0, max: 2147483646 });
    // math/risk.ts takes the *tail probability* and annualized vol/mu (see
    // risk-benchmarks.test.ts); params are a confidence level and daily units.
    const tail = 1 - confidence;
    const volAnnual = vol * Math.sqrt(252);
    const muAnnual = mu * 252;

    const { var_, cvar, distribution, labels } = simulateVaR(
      portfolio, volAnnual, muAnnual, horizon, nSims, tail, mulberry32(seed),
    );
    const gaussVar = analyticGaussianVaR(muAnnual, volAnnual, horizon / 252, tail) * portfolio;
    const gaussES = analyticGaussianES(muAnnual, volAnnual, horizon / 252, tail) * portfolio;

    return {
      metrics: {
        primary: r2(-var_),
        label: `VaR (${Math.round(confidence * 100)}%)`,
        unit: 'USD',
        cvar: r2(-cvar),
        analytic_gaussian_var: r2(gaussVar),
        analytic_gaussian_cvar: r2(gaussES),
        horizon,
        n_sims: nSims,
        confidence,
      },
      visualization_data: {
        modelType: 'bar',
        bins: labels,
        distribution,
      },
    };
  },
};

// ---------------------------------------------------------------------------
// Conditional VaR
// ---------------------------------------------------------------------------

const cvarRunner: ModelRunner = {
  modelId: 'CVAR',
  name: 'Conditional Value-at-Risk',
  validate(params) {
    const vb = new ValidationBuilder();
    vb.requireNumber(params, 'portfolio_value', 'Portfolio value', { min: 1e-6 });
    vb.optionalNumber(params, 'alpha', 0.95, 'Confidence level', { clamp: true, min: 0.5, max: 0.995 });
    vb.optionalNumber(params, 'nSims', 5000, 'Simulations', { integer: true, clamp: true, min: 1000, max: 100000 });
    vb.optionalNumber(params, 'horizon', 10, 'Horizon (days)', { integer: true, clamp: true, min: 1, max: 250 });
    vb.optionalNumber(params, 'volatility', 0.015, 'Daily volatility', { clamp: true, min: 1e-6, max: 1 });
    vb.optionalNumber(params, 'mu', 0.0005, 'Daily drift', { clamp: true, min: -0.1, max: 0.1 });
    return vb.toStatus();
  },
  run(params) {
    const vb = new ValidationBuilder();
    const portfolio = vb.requireNumber(params, 'portfolio_value', 'Portfolio value', { min: 1e-6 });
    const confidence = vb.optionalNumber(params, 'alpha', 0.95, 'Confidence level', { clamp: true, min: 0.5, max: 0.995 });
    const nSims = vb.optionalNumber(params, 'nSims', 5000, 'Simulations', { integer: true, clamp: true, min: 1000, max: 100000 });
    const horizon = vb.optionalNumber(params, 'horizon', 10, 'Horizon (days)', { integer: true, clamp: true, min: 1, max: 250 });
    const vol = vb.optionalNumber(params, 'volatility', 0.015, 'Daily volatility', { clamp: true, min: 1e-6, max: 1 });
    const mu = vb.optionalNumber(params, 'mu', 0.0005, 'Daily drift', { clamp: true, min: -0.1, max: 0.1 });
    const seed = vb.optionalNumber(params, 'seed', 42, 'Seed', { integer: true, clamp: true, min: 0, max: 2147483646 });
    // Tail probability + annualized units, same convention as the VAR runner.
    const tail = 1 - confidence;
    const { var_, cvar, distribution, labels } = simulateVaR(
      portfolio, vol * Math.sqrt(252), mu * 252, horizon, nSims, tail, mulberry32(seed),
    );

    return {
      metrics: {
        primary: r2(-cvar),
        label: `CVaR (${Math.round(confidence * 100)}%)`,
        unit: 'USD',
        var: r2(-var_),
        horizon,
        n_sims: nSims,
        confidence,
      },
      visualization_data: {
        modelType: 'bar',
        bins: labels,
        distribution,
      },
    };
  },
};

// ---------------------------------------------------------------------------
// Kelly criterion
// ---------------------------------------------------------------------------

const kellyRunner: ModelRunner = {
  modelId: 'KELLY',
  name: 'Kelly Criterion',
  validate(params) {
    const vb = new ValidationBuilder();
    vb.requireNumber(params, 'p', 'Win probability', { min: 0.01, max: 0.99 });
    vb.requireNumber(params, 'b', 'Net odds (b-to-1)', { min: 0.01, max: 100 });
    vb.optionalNumber(params, 'capital', 100000, 'Capital', { clamp: true, min: 0, max: 1e12 });
    return vb.toStatus();
  },
  run(params) {
    const vb = new ValidationBuilder();
    const p = vb.requireNumber(params, 'p', 'Win probability', { min: 0.01, max: 0.99 });
    const b = vb.requireNumber(params, 'b', 'Net odds (b-to-1)', { min: 0.01, max: 100 });
    const capital = vb.optionalNumber(params, 'capital', 100000, 'Capital', { clamp: true, min: 0, max: 1e12 });

    const fraction = kellyFraction(p, b);
    const ev = p * (1 + b) - 1;

    return {
      metrics: {
        primary: r4(fraction),
        label: 'Kelly Fraction',
        unit: 'Fraction of bankroll',
        kelly_fraction_pct: r2(fraction * 100),
        optimal_bet: r2(fraction * capital),
        expected_value_per_unit: r2(ev),
        capital,
      },
      visualization_data: {
        modelType: 'bar',
        bins: ['Kelly fraction', 'Expected value'],
        values: [r2(fraction * 100), r2(ev * 100)],
      },
    };
  },
};

// ---------------------------------------------------------------------------
// Sharpe ratio
// ---------------------------------------------------------------------------

const sharpeRunner: ModelRunner = {
  modelId: 'SHARPE_RATIO',
  name: 'Sharpe Ratio',
  validate(params) {
    const vb = new ValidationBuilder();
    vb.optionalNumber(params, 'nDays', 252, 'History window', { integer: true, clamp: true, min: 10, max: 2520 });
    vb.optionalNumber(params, 'risk_free_rate', 0.04, 'Risk-free rate', { clamp: true, min: 0, max: 0.5 });
    vb.optionalNumber(params, 'nAssets', 5, 'Number of assets', { integer: true, clamp: true, min: 2, max: 10 });
    return vb.toStatus();
  },
  run(params) {
    const vb = new ValidationBuilder();
    const nAssets = vb.optionalNumber(params, 'nAssets', 5, 'Number of assets', { integer: true, clamp: true, min: 2, max: 10 });
    const rf = vb.optionalNumber(params, 'risk_free_rate', 0.04, 'Risk-free rate', { clamp: true, min: 0, max: 0.5 });
    const nDays = vb.optionalNumber(params, 'nDays', 252, 'History window', { integer: true, clamp: true, min: 10, max: 2520 });
    const seed = vb.optionalNumber(params, 'seed', 42, 'Seed', { integer: true, clamp: true, min: 0, max: 2147483646 });

    const { mu, sigma } = generateAssetUniverse(nAssets);
    const { ret, vol } = equalWeightStats(mu, sigma);
    const sh = sharpeRatio(ret, rf, vol);

    // Seeded return series consistent with the same universe stats — real
    // model output for the chart (the ratio itself stays closed-form).
    const rand = mulberry32(seed + nDays * 31 + nAssets);
    const dailyMu = ret / 252;
    const dailySigma = vol / Math.sqrt(252);
    const returns = Array.from({ length: nDays }, () => dailyMu + dailySigma * seededGaussian(rand));

    return {
      metrics: {
        primary: r2(sh),
        label: 'Sharpe Ratio (equal-weight)',
        unit: 'Risk-adjusted return',
        portfolio_return: r4(ret),
        portfolio_vol: r4(vol),
        risk_free_rate: rf,
        history_days: nDays,
      },
      visualization_data: {
        modelType: 'line',
        bins: Array.from({ length: 24 }, (_, i) => `t${i + 1}`),
        values: returns.slice(0, 24).map(r4),
      },
    };
  },
};

// ---------------------------------------------------------------------------
// Sortino ratio
// ---------------------------------------------------------------------------

const sortinoRunner: ModelRunner = {
  modelId: 'SORTINO_RATIO',
  name: 'Sortino Ratio',
  validate(params) {
    const vb = new ValidationBuilder();
    vb.optionalNumber(params, 'nDays', 252, 'History window', { integer: true, clamp: true, min: 10, max: 2520 });
    vb.optionalNumber(params, 'mar', 0.02, 'Minimum acceptable return', { clamp: true, min: -0.5, max: 0.5 });
    vb.optionalNumber(params, 'nAssets', 5, 'Number of assets', { integer: true, clamp: true, min: 2, max: 10 });
    vb.optionalNumber(params, 'risk_free_rate', 0.04, 'Risk-free rate', { clamp: true, min: 0, max: 0.5 });
    return vb.toStatus();
  },
  run(params) {
    const vb = new ValidationBuilder();
    const nDays = vb.optionalNumber(params, 'nDays', 252, 'History window', { integer: true, clamp: true, min: 10, max: 2520 });
    const mar = vb.optionalNumber(params, 'mar', 0.02, 'Minimum acceptable return', { clamp: true, min: -0.5, max: 0.5 });
    const nAssets = vb.optionalNumber(params, 'nAssets', 5, 'Number of assets', { integer: true, clamp: true, min: 2, max: 10 });
    const rf = vb.optionalNumber(params, 'risk_free_rate', 0.04, 'Risk-free rate', { clamp: true, min: 0, max: 0.5 });

    const { mu, sigma } = generateAssetUniverse(nAssets);
    const { ret, vol } = equalWeightStats(mu, sigma);
    const rand = mulberry32(nDays * 31 + nAssets);
    const dailyMu = ret / 252;
    const dailySigma = vol / Math.sqrt(252);
    const returns = Array.from({ length: nDays }, () => dailyMu + dailySigma * seededGaussian(rand));
    const sortino = sortinoRatio(ret, rf, returns, mar);
    const dd = downsideDeviation(returns, mar);

    return {
      metrics: {
        primary: r2(sortino),
        label: 'Sortino Ratio',
        unit: 'Downside-risk-adjusted return',
        downside_deviation: r4(dd),
        portfolio_return: r4(ret),
        minimum_acceptable_return: mar,
        risk_free_rate: rf,
      },
      visualization_data: {
        modelType: 'line',
        bins: Array.from({ length: 24 }, (_, i) => `t${i + 1}`),
        values: returns.slice(0, 24).map(r4),
      },
    };
  },
};

// ---------------------------------------------------------------------------
// Monte-Carlo portfolio
// ---------------------------------------------------------------------------

const monteCarloRunner: ModelRunner = {
  modelId: 'MONTE_CARLO_PORTFOLIO',
  name: 'Monte-Carlo Portfolio Simulation',
  validate(params) {
    const vb = new ValidationBuilder();
    vb.optionalNumber(params, 'nAssets', 5, 'Number of assets', { integer: true, clamp: true, min: 2, max: 10 });
    vb.optionalNumber(params, 'nDays', 252, 'Horizon (days)', { integer: true, clamp: true, min: 10, max: 2520 });
    vb.optionalNumber(params, 'nSims', 10000, 'Simulations', { integer: true, clamp: true, min: 1000, max: 100000 });
    return vb.toStatus();
  },
  run(params) {
    const vb = new ValidationBuilder();
    const nAssets = vb.optionalNumber(params, 'nAssets', 5, 'Number of assets', { integer: true, clamp: true, min: 2, max: 10 });
    const nDays = vb.optionalNumber(params, 'nDays', 252, 'Horizon (days)', { integer: true, clamp: true, min: 10, max: 2520 });
    const nSims = vb.optionalNumber(params, 'nSims', 10000, 'Simulations', { integer: true, clamp: true, min: 1000, max: 100000 });

    const { mu, sigma } = generateAssetUniverse(nAssets);
    const { ret, vol } = equalWeightStats(mu, sigma);
    const rand = mulberry32(nAssets * 104729 + nDays);

    const dt = 1 / 252;
    const finals: number[] = [];
    let sum = 0;
    for (let s = 0; s < nSims; s++) {
      let wealth = 1;
      for (let d = 0; d < nDays; d++) {
        wealth *= 1 + (ret * dt + vol * Math.sqrt(dt) * seededGaussian(rand));
      }
      finals.push(wealth);
      sum += wealth;
    }
    finals.sort((a, b) => a - b);
    const mean = sum / nSims;
    const p5 = finals[Math.floor(0.05 * nSims)];
    const p95 = finals[Math.floor(0.95 * nSims)];

    const bins = 20;
    const minF = finals[0];
    const maxF = finals[finals.length - 1];
    const binW = (maxF - minF) / bins || 1;
    const distribution = Array.from({ length: bins }, (_, i) =>
      finals.filter((f) => f >= minF + i * binW && f < minF + (i + 1) * binW).length,
    );

    return {
      metrics: {
        primary: r4(mean),
        label: 'Expected Terminal Wealth',
        unit: 'Per $1 invested',
        p5_terminal_wealth: r4(p5),
        p95_terminal_wealth: r4(p95),
        prob_loss: r2(finals.filter((f) => f < 1).length / nSims),
        simulations: nSims,
      },
      visualization_data: {
        modelType: 'bar',
        bins: Array.from({ length: bins }, (_, i) => `${(minF + i * binW).toFixed(1)}x`),
        distribution,
      },
    };
  },
};

export const portfolioRunners: ModelRunner[] = [
  mvoRunner,
  blackLittermanRunner,
  riskParityRunner,
  varRunner,
  cvarRunner,
  kellyRunner,
  sharpeRunner,
  sortinoRunner,
  monteCarloRunner,
];
