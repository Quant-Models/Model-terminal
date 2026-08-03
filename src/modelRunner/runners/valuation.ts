// ============================================================================
// Valuation & factor runners: CAPM, DDM, DCF, FCFE, FCFF
//
// Backed by the closed-form valuation routines in src/math/valuation.ts.
// Structural guards (e.g. discount rate must exceed growth rate) fail fast in
// validation rather than surfacing NaN in results.
// ============================================================================

import {
  capmExpectedReturn,
  dcfValue,
  discountCashFlows,
  fcfeValue,
  fcffValue,
  gordonGrowthPrice,
  gordonTerminalValue,
} from '../../math/valuation';
import { ValidationBuilder } from '../validation';
import type { ModelParams, ModelRunResult, ModelRunner } from '../types';
import { r2, r4 } from './helpers';

// ---------------------------------------------------------------------------
// CAPM
// ---------------------------------------------------------------------------

const capmRunner: ModelRunner = {
  modelId: 'CAPM',
  name: 'Capital Asset Pricing Model',
  validate(params) {
    const vb = new ValidationBuilder();
    vb.optionalNumber(params, 'risk_free_rate', 0.04, 'Risk-free rate', { clamp: true, min: -0.05, max: 0.5 });
    vb.requireNumber(params, 'beta', 'Beta', { min: -5, max: 5 });
    vb.requireNumber(params, 'market_return', 'Market return', { min: -0.5, max: 1 });
    return vb.toStatus();
  },
  run(params) {
    const vb = new ValidationBuilder();
    const rf = vb.optionalNumber(params, 'risk_free_rate', 0.04, 'Risk-free rate', { clamp: true, min: -0.05, max: 0.5 });
    const beta = vb.requireNumber(params, 'beta', 'Beta', { min: -5, max: 5 });
    const marketReturn = vb.requireNumber(params, 'market_return', 'Market return', { min: -0.5, max: 1 });

    const expected = capmExpectedReturn(beta, rf, marketReturn);
    const mrp = marketReturn - rf;

    const smlBetas = Array.from({ length: 21 }, (_, i) => -0.5 + i * 0.15);
    const smlReturns = smlBetas.map((b) => capmExpectedReturn(b, rf, marketReturn));

    return {
      metrics: {
        primary: r4(expected),
        label: 'Expected Return',
        unit: 'Return (decimal)',
        expected_return_pct: r2(expected * 100),
        market_risk_premium: r4(mrp),
        risk_free_rate: rf,
        beta,
      },
      visualization_data: {
        modelType: 'line',
        betas: smlBetas.map(r2),
        sml_returns: smlReturns.map(r4),
      },
    };
  },
};

// ---------------------------------------------------------------------------
// DDM — two-stage dividend discount model
// ---------------------------------------------------------------------------

const ddmRunner: ModelRunner = {
  modelId: 'DDM',
  name: 'Dividend Discount Model',
  validate(params) {
    const vb = new ValidationBuilder();
    vb.requireNumber(params, 'eps', 'Dividend (EPS)', { min: 1e-9 });
    vb.requireNumber(params, 'growthRate', 'High-growth rate', { min: -0.5, max: 1 });
    vb.requireNumber(params, 'discountRate', 'Discount rate', { min: 0, max: 1 });
    vb.optionalNumber(params, 'terminalGrowth', 0.02, 'Terminal growth', { clamp: true, min: -0.1, max: 0.2 });
    vb.optionalNumber(params, 'highGrowthYears', 5, 'High-growth years', { integer: true, clamp: true, min: 1, max: 30 });
    return vb.toStatus();
  },
  run(params) {
    const vb = new ValidationBuilder();
    const eps = vb.requireNumber(params, 'eps', 'Dividend (EPS)', { min: 1e-9 });
    const g = vb.requireNumber(params, 'growthRate', 'High-growth rate', { min: -0.5, max: 1 });
    const r = vb.requireNumber(params, 'discountRate', 'Discount rate', { min: 0, max: 1 });
    const terminalGrowth = vb.optionalNumber(params, 'terminalGrowth', 0.02, 'Terminal growth', { clamp: true, min: -0.1, max: 0.2 });
    const years = vb.optionalNumber(params, 'highGrowthYears', 5, 'High-growth years', { integer: true, clamp: true, min: 1, max: 30 });

    if (r <= terminalGrowth) {
      throw new Error('Discount rate must exceed terminal growth rate for a finite DDM value.');
    }

    const d0 = eps;
    const dividends = Array.from({ length: years }, (_, i) => d0 * Math.pow(1 + g, i + 1));
    const terminalValue = gordonTerminalValue(dividends[dividends.length - 1], r, terminalGrowth);
    const fairValue = discountCashFlows(dividends, r, terminalValue, years);

    const singleStage = gordonGrowthPrice(d0 * (1 + g), r, g);

    return {
      metrics: {
        primary: r4(fairValue),
        label: 'Fair Value',
        unit: 'USD / share',
        single_stage_gordon: r2(singleStage),
        terminal_value: r2(terminalValue),
        dividend_yield: r4(d0 / fairValue),
        high_growth_years: years,
        terminal_growth: terminalGrowth,
      },
      visualization_data: {
        modelType: 'line',
        years: Array.from({ length: years }, (_, i) => `t${i + 1}`),
        dividends: dividends.map(r2),
      },
    };
  },
};

// ---------------------------------------------------------------------------
// DCF — FCFF discounted cash flow
// ---------------------------------------------------------------------------

const dcfRunner: ModelRunner = {
  modelId: 'DCF',
  name: 'Discounted Cash Flow',
  validate(params) {
    const vb = new ValidationBuilder();
    vb.requireNumber(params, 'fcff', 'Initial FCFF', { min: -1e12, max: 1e12 });
    vb.requireNumber(params, 'growthRate', 'Growth rate', { min: -0.5, max: 1 });
    vb.requireNumber(params, 'wacc', 'WACC', { min: 0, max: 1 });
    vb.optionalNumber(params, 'terminalGrowth', 0.02, 'Terminal growth', { clamp: true, min: -0.1, max: 0.2 });
    vb.optionalNumber(params, 'nYears', 10, 'Forecast years', { integer: true, clamp: true, min: 1, max: 50 });
    return vb.toStatus();
  },
  run(params) {
    const vb = new ValidationBuilder();
    const fcff = vb.requireNumber(params, 'fcff', 'Initial FCFF', { min: -1e12, max: 1e12 });
    const g = vb.requireNumber(params, 'growthRate', 'Growth rate', { min: -0.5, max: 1 });
    const wacc = vb.requireNumber(params, 'wacc', 'WACC', { min: 0, max: 1 });
    const terminalGrowth = vb.optionalNumber(params, 'terminalGrowth', 0.02, 'Terminal growth', { clamp: true, min: -0.1, max: 0.2 });
    const nYears = vb.optionalNumber(params, 'nYears', 10, 'Forecast years', { integer: true, clamp: true, min: 1, max: 50 });

    if (wacc <= terminalGrowth) {
      throw new Error('WACC must exceed terminal growth rate for a finite DCF value.');
    }

    const fcffs = Array.from({ length: nYears }, (_, i) => fcff * Math.pow(1 + g, i + 1));
    const terminalValue = gordonTerminalValue(fcffs[fcffs.length - 1], wacc, terminalGrowth);
    const ev = dcfValue(fcffs, wacc, terminalValue, nYears);

    return {
      metrics: {
        primary: r4(ev),
        label: 'Enterprise Value',
        unit: 'USD',
        terminal_value: r2(terminalValue),
        terminal_value_pct: r4(terminalValue / ev),
        wacc,
        forecast_years: nYears,
        terminal_growth: terminalGrowth,
      },
      visualization_data: {
        modelType: 'line',
        years: Array.from({ length: nYears }, (_, i) => `t${i + 1}`),
        fcff_forecast: fcffs.map(r2),
      },
    };
  },
};

// ---------------------------------------------------------------------------
// FCFE
// ---------------------------------------------------------------------------

const fcfeRunner: ModelRunner = {
  modelId: 'FCFE',
  name: 'Free Cash Flow to Equity',
  validate(params) {
    const vb = new ValidationBuilder();
    vb.requireNumber(params, 'netIncome', 'Net income', { min: -1e12, max: 1e12 });
    vb.optionalNumber(params, 'capex', 20, 'Capex', { min: -1e12, max: 1e12 });
    vb.optionalNumber(params, 'depreciation', 15, 'Depreciation', { min: 0, max: 1e12 });
    vb.optionalNumber(params, 'debtChange', 5, 'Net debt change', { min: -1e12, max: 1e12 });
    vb.optionalNumber(params, 'growthRate', 0.05, 'Growth rate', { clamp: true, min: -0.5, max: 1 });
    vb.optionalNumber(params, 'nYears', 10, 'Forecast years', { integer: true, clamp: true, min: 1, max: 50 });
    vb.optionalNumber(params, 'costOfEquity', 0.1, 'Cost of equity', { clamp: true, min: 0, max: 1 });
    vb.optionalNumber(params, 'terminalGrowth', 0.02, 'Terminal growth', { clamp: true, min: -0.1, max: 0.2 });
    return vb.toStatus();
  },
  run(params) {
    const vb = new ValidationBuilder();
    const netIncome = vb.requireNumber(params, 'netIncome', 'Net income', { min: -1e12, max: 1e12 });
    const capex = vb.optionalNumber(params, 'capex', 20, 'Capex', { min: -1e12, max: 1e12 });
    const depreciation = vb.optionalNumber(params, 'depreciation', 15, 'Depreciation', { min: 0, max: 1e12 });
    const debtChange = vb.optionalNumber(params, 'debtChange', 5, 'Net debt change', { min: -1e12, max: 1e12 });
    const g = vb.optionalNumber(params, 'growthRate', 0.05, 'Growth rate', { clamp: true, min: -0.5, max: 1 });
    const nYears = vb.optionalNumber(params, 'nYears', 10, 'Forecast years', { integer: true, clamp: true, min: 1, max: 50 });
    const costOfEquity = vb.optionalNumber(params, 'costOfEquity', 0.1, 'Cost of equity', { clamp: true, min: 0, max: 1 });
    const terminalGrowth = vb.optionalNumber(params, 'terminalGrowth', 0.02, 'Terminal growth', { clamp: true, min: -0.1, max: 0.2 });

    if (costOfEquity <= terminalGrowth) {
      throw new Error('Cost of equity must exceed terminal growth rate for a finite FCFE value.');
    }

    const baseFcfe = netIncome + depreciation - capex + debtChange;
    const fcfes = Array.from({ length: nYears }, (_, i) => baseFcfe * Math.pow(1 + g, i + 1));
    const terminalValue = gordonTerminalValue(fcfes[fcfes.length - 1], costOfEquity, terminalGrowth);
    const equityValue = fcfeValue(fcfes, costOfEquity, terminalValue, nYears);

    return {
      metrics: {
        primary: r4(equityValue),
        label: 'Equity Value',
        unit: 'USD',
        base_fcfe: r2(baseFcfe),
        terminal_value: r2(terminalValue),
        cost_of_equity: costOfEquity,
        forecast_years: nYears,
      },
      visualization_data: {
        modelType: 'line',
        years: Array.from({ length: nYears }, (_, i) => `t${i + 1}`),
        fcfe_forecast: fcfes.map(r2),
      },
    };
  },
};

// ---------------------------------------------------------------------------
// FCFF
// ---------------------------------------------------------------------------

const fcffRunner: ModelRunner = {
  modelId: 'FCFF',
  name: 'Free Cash Flow to Firm',
  validate(params) {
    const vb = new ValidationBuilder();
    vb.requireNumber(params, 'ebit', 'EBIT', { min: -1e12, max: 1e12 });
    vb.optionalNumber(params, 'taxRate', 0.25, 'Tax rate', { clamp: true, min: 0, max: 1 });
    vb.optionalNumber(params, 'capex', 20, 'Capex', { min: -1e12, max: 1e12 });
    vb.optionalNumber(params, 'depreciation', 15, 'Depreciation', { min: 0, max: 1e12 });
    vb.optionalNumber(params, 'wcChange', 5, 'Working capital change', { min: -1e12, max: 1e12 });
    vb.optionalNumber(params, 'growthRate', 0.05, 'Growth rate', { clamp: true, min: -0.5, max: 1 });
    vb.optionalNumber(params, 'nYears', 10, 'Forecast years', { integer: true, clamp: true, min: 1, max: 50 });
    vb.optionalNumber(params, 'wacc', 0.08, 'WACC', { clamp: true, min: 0, max: 1 });
    vb.optionalNumber(params, 'terminalGrowth', 0.02, 'Terminal growth', { clamp: true, min: -0.1, max: 0.2 });
    return vb.toStatus();
  },
  run(params) {
    const vb = new ValidationBuilder();
    const ebit = vb.requireNumber(params, 'ebit', 'EBIT', { min: -1e12, max: 1e12 });
    const taxRate = vb.optionalNumber(params, 'taxRate', 0.25, 'Tax rate', { clamp: true, min: 0, max: 1 });
    const capex = vb.optionalNumber(params, 'capex', 20, 'Capex', { min: -1e12, max: 1e12 });
    const depreciation = vb.optionalNumber(params, 'depreciation', 15, 'Depreciation', { min: 0, max: 1e12 });
    const wcChange = vb.optionalNumber(params, 'wcChange', 5, 'Working capital change', { min: -1e12, max: 1e12 });
    const g = vb.optionalNumber(params, 'growthRate', 0.05, 'Growth rate', { clamp: true, min: -0.5, max: 1 });
    const nYears = vb.optionalNumber(params, 'nYears', 10, 'Forecast years', { integer: true, clamp: true, min: 1, max: 50 });
    const wacc = vb.optionalNumber(params, 'wacc', 0.08, 'WACC', { clamp: true, min: 0, max: 1 });
    const terminalGrowth = vb.optionalNumber(params, 'terminalGrowth', 0.02, 'Terminal growth', { clamp: true, min: -0.1, max: 0.2 });

    if (wacc <= terminalGrowth) {
      throw new Error('WACC must exceed terminal growth rate for a finite FCFF value.');
    }

    const baseFcff = ebit * (1 - taxRate) + depreciation - capex - wcChange;
    const fcffs = Array.from({ length: nYears }, (_, i) => baseFcff * Math.pow(1 + g, i + 1));
    const terminalValue = gordonTerminalValue(fcffs[fcffs.length - 1], wacc, terminalGrowth);
    const firmValue = fcffValue(fcffs, wacc, terminalValue, nYears);

    return {
      metrics: {
        primary: r4(firmValue),
        label: 'Firm Value',
        unit: 'USD',
        base_fcff: r2(baseFcff),
        nopat: r2(ebit * (1 - taxRate)),
        terminal_value: r2(terminalValue),
        wacc,
        forecast_years: nYears,
      },
      visualization_data: {
        modelType: 'line',
        years: Array.from({ length: nYears }, (_, i) => `t${i + 1}`),
        fcff_forecast: fcffs.map(r2),
      },
    };
  },
};

export const valuationRunners: ModelRunner[] = [
  capmRunner,
  ddmRunner,
  dcfRunner,
  fcfeRunner,
  fcffRunner,
];
