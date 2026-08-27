import { describe, it, expect } from 'vitest';
import {
  explainBSM,
  explainMarkowitz,
  explainNelsonSiegel,
  explainVaR,
  genericExplanation,
  getModelExplanation,
  BSM_CONFIG,
  MARKOWITZ_CONFIG,
  NELSON_SIEGEL_CONFIG,
  VAR_CONFIG,
} from '../modelExplanations';
import type { ParamDiff, OutputDiff } from '../explainResultEngine';

function makeParamDiff(overrides: Partial<ParamDiff>): ParamDiff {
  return {
    param: 'x', label: 'X', baseline: 0, current: 0, absoluteChange: 0,
    pctChange: 0, sensitivity: 0, contribution: 0, contributionPct: 50,
    ...overrides,
  };
}

function makeOutputDiff(overrides: Partial<OutputDiff>): OutputDiff {
  return {
    key: 'y', label: 'Y', baseline: 100, current: 110, delta: 10, pctChange: 10,
    ...overrides,
  };
}

// ── explainBSM ───────────────────────────────────────────────────────────────

describe('explainBSM', () => {
  it('generates narrative mentioning vega and vol change', () => {
    const paramDiffs = [
      makeParamDiff({ param: 'sigma', label: 'Implied Volatility', baseline: 20, current: 25, absoluteChange: 5, contribution: 2.45, contributionPct: 78 }),
      makeParamDiff({ param: 'S', label: 'Spot Price', baseline: 100, current: 101, absoluteChange: 1, contribution: 0.3, contributionPct: 10 }),
      makeParamDiff({ param: 'days', label: 'Days to Expiration', baseline: 30, current: 29, absoluteChange: -1, contribution: -0.2, contributionPct: 8 }),
      makeParamDiff({ param: 'r', label: 'Risk-Free Rate', baseline: 5, current: 5, absoluteChange: 0, contribution: 0, contributionPct: 4 }),
    ];
    const outputDiffs = [
      makeOutputDiff({ key: 'callPrice', label: 'Call Price', baseline: 5.2, current: 7.65, delta: 2.45, pctChange: 47.1 }),
    ];
    const narrative = explainBSM(paramDiffs, outputDiffs);
    expect(narrative).toContain('Implied Volatility');
    expect(narrative).toContain('Vega');
    expect(narrative).toContain('78%');
    expect(narrative.length).toBeGreaterThan(20);
  });

  it('returns empty string for empty inputs', () => {
    expect(explainBSM([], [])).toBe('');
  });
});

// ── explainMarkowitz ─────────────────────────────────────────────────────────

describe('explainMarkowitz', () => {
  it('generates narrative about sharpe ratio', () => {
    const paramDiffs = [
      makeParamDiff({ param: 'riskAversion', label: 'Risk Aversion (λ)', baseline: 2.5, current: 4, absoluteChange: 1.5, contribution: -0.33, contributionPct: 65 }),
    ];
    const outputDiffs = [
      makeOutputDiff({ key: 'sharpeRatio', label: 'Sharpe Ratio', baseline: 1.45, current: 1.12, delta: -0.33, pctChange: -22.8 }),
    ];
    const narrative = explainMarkowitz(paramDiffs, outputDiffs);
    expect(narrative).toContain('Sharpe ratio');
    expect(narrative).toContain('decreased');
    expect(narrative).toContain('Risk Aversion');
  });
});

// ── explainNelsonSiegel ──────────────────────────────────────────────────────

describe('explainNelsonSiegel', () => {
  it('generates narrative about calibration', () => {
    const paramDiffs = [
      makeParamDiff({ param: 'lambda', label: 'Decay Rate (λ)', baseline: 0.8, current: 1.2, absoluteChange: 0.4, contribution: 0.005, contributionPct: 70 }),
    ];
    const outputDiffs = [
      makeOutputDiff({ key: 'rmse', label: 'RMSE', baseline: 0.015, current: 0.02, delta: 0.005, pctChange: 33.3 }),
    ];
    const narrative = explainNelsonSiegel(paramDiffs, outputDiffs);
    expect(narrative).toContain('RMSE');
    expect(narrative).toContain('Decay Rate');
  });
});

// ── explainVaR ───────────────────────────────────────────────────────────────

describe('explainVaR', () => {
  it('generates narrative about risk change', () => {
    const paramDiffs = [
      makeParamDiff({ param: 'sigma', label: 'Annual Volatility', baseline: 0.18, current: 0.25, absoluteChange: 0.07, contribution: 150000, contributionPct: 72 }),
    ];
    const outputDiffs = [
      makeOutputDiff({ key: 'varFinal', label: 'Value-at-Risk', baseline: 200000, current: 350000, delta: 150000, pctChange: 75 }),
    ];
    const narrative = explainVaR(paramDiffs, outputDiffs);
    expect(narrative).toContain('Value-at-Risk');
    expect(narrative).toContain('Annual Volatility');
    expect(narrative).toContain('72%');
  });
});

// ── genericExplanation ───────────────────────────────────────────────────────

describe('genericExplanation', () => {
  it('generates a fallback narrative', () => {
    const paramDiffs = [
      makeParamDiff({ param: 'a', label: 'Alpha', baseline: 1, current: 2, absoluteChange: 1, contribution: 5, contributionPct: 80 }),
    ];
    const outputDiffs = [
      makeOutputDiff({ key: 'result', label: 'Result', baseline: 10, current: 15, delta: 5, pctChange: 50 }),
    ];
    const narrative = genericExplanation(paramDiffs, outputDiffs);
    expect(narrative).toContain('Result');
    expect(narrative).toContain('Alpha');
  });
});

// ── getModelExplanation ──────────────────────────────────────────────────────

describe('getModelExplanation', () => {
  it('returns BSM config for BLACK_SCHOLES', () => {
    const result = getModelExplanation('BLACK_SCHOLES');
    expect(result).not.toBeNull();
    expect(result!.config.modelId).toBe('BLACK_SCHOLES');
    expect(result!.config.domain).toBe('options');
    expect(typeof result!.narrate).toBe('function');
    expect(result!.insight.length).toBeGreaterThan(0);
  });

  it('returns null for unknown model', () => {
    expect(getModelExplanation('UNKNOWN_MODEL')).toBeNull();
  });

  it('has all four registered models', () => {
    expect(getModelExplanation('BLACK_SCHOLES')).not.toBeNull();
    expect(getModelExplanation('PORTFOLIO_OPTIMIZATION')).not.toBeNull();
    expect(getModelExplanation('NELSON_SIEGEL')).not.toBeNull();
    expect(getModelExplanation('VALUE_AT_RISK')).not.toBeNull();
  });
});

// ── Config completeness ──────────────────────────────────────────────────────

describe('config labels', () => {
  it('BSM_CONFIG has labels for all standard params', () => {
    expect(BSM_CONFIG.paramLabels.S).toBeDefined();
    expect(BSM_CONFIG.paramLabels.K).toBeDefined();
    expect(BSM_CONFIG.paramLabels.days).toBeDefined();
    expect(BSM_CONFIG.paramLabels.r).toBeDefined();
    expect(BSM_CONFIG.paramLabels.sigma).toBeDefined();
  });

  it('MARKOWITZ_CONFIG has labels', () => {
    expect(Object.keys(MARKOWITZ_CONFIG.paramLabels).length).toBeGreaterThan(0);
  });

  it('NELSON_SIEGEL_CONFIG has labels', () => {
    expect(Object.keys(NELSON_SIEGEL_CONFIG.paramLabels).length).toBeGreaterThan(0);
  });

  it('VAR_CONFIG has labels', () => {
    expect(Object.keys(VAR_CONFIG.paramLabels).length).toBeGreaterThan(0);
  });
});
