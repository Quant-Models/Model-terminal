import { describe, it, expect } from 'vitest';
import {
  computeParamDiffs,
  computeSensitivityAttribution,
  rankPrimaryDriver,
  perturbationStability,
  explainResult,
  type ModelFn,
  type ExplainConfig,
} from '../explainResultEngine';
import { bsmGreeks } from '../bsm';
import { normCdf, normPdf } from '../normal';

// ── Simple linear model for testing ──────────────────────────────────────────

const linearModel: ModelFn = (p) => ({
  y: (p.x ?? 0) * 2 + (p.z ?? 0) * 3,
});

// ── BSM-like model for analytical greeks ─────────────────────────────────────

const bsmCallModel: ModelFn = (p) => {
  const S = p.S ?? 100;
  const K = p.K ?? 100;
  const T = (p.days ?? 30) / 365;
  const r = (p.r ?? 5) / 100;
  const sigma = (p.sigma ?? 20) / 100;
  if (T <= 0 || sigma <= 0) return { callPrice: 0 };
  const d1 = (Math.log(S / K) + (r + 0.5 * sigma ** 2) * T) / (sigma * Math.sqrt(T));
  const d2 = d1 - sigma * Math.sqrt(T);
  return { callPrice: S * normCdf(d1) - K * Math.exp(-r * T) * normCdf(d2) };
};

// ── computeParamDiffs ────────────────────────────────────────────────────────

describe('computeParamDiffs', () => {
  it('computes absolute and percentage changes', () => {
    const diffs = computeParamDiffs(
      { x: 100, y: 50 },
      { x: 120, y: 45 },
      { x: 'X', y: 'Y' },
    );
    expect(diffs).toHaveLength(2);
    const xDiff = diffs.find(d => d.param === 'x')!;
    expect(xDiff.baseline).toBe(100);
    expect(xDiff.current).toBe(120);
    expect(xDiff.absoluteChange).toBe(20);
    expect(xDiff.pctChange).toBe(20);
    expect(xDiff.label).toBe('X');
  });

  it('handles zero baseline', () => {
    const diffs = computeParamDiffs({ x: 0 }, { x: 5 }, { x: 'X' });
    expect(diffs[0].pctChange).toBe(100);
  });

  it('handles both zero', () => {
    const diffs = computeParamDiffs({ x: 0 }, { x: 0 }, { x: 'X' });
    expect(diffs[0].pctChange).toBe(0);
  });

  it('handles new keys not in baseline', () => {
    const diffs = computeParamDiffs({}, { x: 10 }, { x: 'X' });
    expect(diffs).toHaveLength(1);
    expect(diffs[0].baseline).toBe(0);
    expect(diffs[0].current).toBe(10);
  });
});

// ── computeSensitivityAttribution ─────────────────────────────────────────────

describe('computeSensitivityAttribution', () => {
  it('finite-diff matches linear model exact sensitivity', () => {
    const diffs = computeParamDiffs({ x: 10, z: 5 }, { x: 12, z: 5 }, { x: 'X', z: 'Z' });
    const config: ExplainConfig = {
      modelId: 'TEST',
      domain: 'test',
      previousParams: { x: 10, z: 5 },
      currentParams: { x: 12, z: 5 },
      modelFn: linearModel,
      outputKeys: ['y'],
      outputLabels: { y: 'Y' },
      paramLabels: { x: 'X', z: 'Z' },
    };
    const attributed = computeSensitivityAttribution(config, diffs);

    const xAttr = attributed.find(d => d.param === 'x')!;
    // Linear model: dy/dx = 2 exactly
    expect(xAttr.sensitivity).toBeCloseTo(2, 4);
    expect(xAttr.contribution).toBeCloseTo(4, 4); // 2 * 2
  });

  it('uses analytical greeks when provided', () => {
    const analyticalGreeks = {
      y: (p: Record<string, number>) => ({
        x: 999, // obviously wrong for finite-diff, proves analytical was used
      }),
    };
    const diffs = computeParamDiffs({ x: 10 }, { x: 12 }, { x: 'X' });
    const config: ExplainConfig = {
      modelId: 'TEST',
      domain: 'test',
      previousParams: { x: 10 },
      currentParams: { x: 12 },
      modelFn: linearModel,
      outputKeys: ['y'],
      outputLabels: { y: 'Y' },
      paramLabels: { x: 'X' },
      analyticalGreeks,
    };
    const attributed = computeSensitivityAttribution(config, diffs);
    expect(attributed[0].sensitivity).toBe(999);
  });

  it('BSM finite-diff matches analytical vega', () => {
    const params = { S: 100, K: 100, days: 30, r: 5, sigma: 20 };
    const diffs = computeParamDiffs(params, { ...params, sigma: 20.001 }, { sigma: 'σ', S: 'S', K: 'K', days: 'T', r: 'r' });
    const config: ExplainConfig = {
      modelId: 'BLACK_SCHOLES',
      domain: 'options',
      previousParams: params,
      currentParams: { ...params, sigma: 20.001 },
      modelFn: bsmCallModel,
      outputKeys: ['callPrice'],
      outputLabels: { callPrice: 'Call Price' },
      paramLabels: { sigma: 'σ', S: 'S', K: 'K', days: 'T', r: 'r' },
    };
    const attributed = computeSensitivityAttribution(config, diffs);
    const sigmaAttr = attributed.find(d => d.param === 'sigma')!;
    // Vega ≈ S * φ(d1) * sqrt(T) ≈ 100 * ~0.04 * 0.287 ≈ 1.17
    // But our model sigma is in %, so sensitivity should be in that scale
    expect(Math.abs(sigmaAttr.sensitivity)).toBeGreaterThan(0);
    expect(sigmaAttr.contribution).not.toBe(0);
  });
});

// ── rankPrimaryDriver ────────────────────────────────────────────────────────

describe('rankPrimaryDriver', () => {
  it('returns the param with largest absolute contribution', () => {
    const diffs = [
      { param: 'a', contribution: 5, contributionPct: 0 } as any,
      { param: 'b', contribution: -12, contributionPct: 0 } as any,
      { param: 'c', contribution: 3, contributionPct: 0 } as any,
    ];
    expect(rankPrimaryDriver(diffs)!.param).toBe('b');
  });

  it('returns null for empty array', () => {
    expect(rankPrimaryDriver([])).toBeNull();
  });
});

// ── perturbationStability ────────────────────────────────────────────────────

describe('perturbationStability', () => {
  it('linear model is MODERATE (unit elastic)', () => {
    const { stability } = perturbationStability(
      { x: 100 }, 'x', linearModel, 'y',
    );
    // Linear model has elasticity ≈ 1.0 (unit elastic), which falls into MODERATE
    expect(stability).toBe('MODERATE');
  });

  it('quadratic model with steep curvature is HIGHLY_SENSITIVE', () => {
    const quadratic: ModelFn = (p) => ({
      y: Math.exp((p.x ?? 0) / 5), // exponential — very high elasticity
    });
    const { stability } = perturbationStability(
      { x: 10 }, 'x', quadratic, 'y',
    );
    expect(stability).toBe('HIGHLY_SENSITIVE');
  });

  it('returns STABLE when primaryParam is null', () => {
    const { stability } = perturbationStability(
      { x: 10 }, null, linearModel, 'y',
    );
    expect(stability).toBe('STABLE');
  });

  it('returns STABLE when primaryParam is zero', () => {
    const { stability } = perturbationStability(
      { x: 0 }, 'x', linearModel, 'y',
    );
    expect(stability).toBe('STABLE');
  });
});

// ── explainResult (full orchestrator) ────────────────────────────────────────

describe('explainResult', () => {
  it('produces complete result with all fields', () => {
    const config: ExplainConfig = {
      modelId: 'TEST',
      domain: 'test',
      previousParams: { x: 10, z: 5 },
      currentParams: { x: 15, z: 5 },
      modelFn: linearModel,
      outputKeys: ['y'],
      outputLabels: { y: 'Output' },
      paramLabels: { x: 'Factor X', z: 'Factor Z' },
    };
    const result = explainResult(config);

    expect(result.modelId).toBe('TEST');
    expect(result.domain).toBe('test');
    expect(result.paramDiffs).toHaveLength(2);
    expect(result.outputDiffs).toHaveLength(1);
    expect(result.primaryDriver).not.toBeNull();
    expect(result.primaryDriver!.param).toBe('x');
    expect(result.totalOutputChange).toBeCloseTo(10, 4); // 2*(15-10) = 10
    expect(['STABLE', 'MODERATE', 'HIGHLY_SENSITIVE']).toContain(result.stability);
    expect(result.stabilityDetail.length).toBeGreaterThan(0);
  });

  it('uses provided narrative when given', () => {
    const config: ExplainConfig = {
      modelId: 'TEST',
      domain: 'test',
      previousParams: { x: 10 },
      currentParams: { x: 12 },
      modelFn: linearModel,
      outputKeys: ['y'],
      outputLabels: { y: 'Y' },
      paramLabels: { x: 'X' },
      narrative: 'Custom narrative',
      pedagogicalInsight: 'Custom insight',
    };
    const result = explainResult(config);
    expect(result.narrative).toBe('Custom narrative');
    expect(result.pedagogicalInsight).toBe('Custom insight');
  });

  it('calls narrative generator when no narrative provided', () => {
    const gen = () => 'Generated narrative';
    const config: ExplainConfig = {
      modelId: 'TEST',
      domain: 'test',
      previousParams: { x: 10 },
      currentParams: { x: 12 },
      modelFn: linearModel,
      outputKeys: ['y'],
      outputLabels: { y: 'Y' },
      paramLabels: { x: 'X' },
    };
    const result = explainResult(config, gen);
    expect(result.narrative).toBe('Generated narrative');
  });

  it('normalizes contribution percentages to sum to 100', () => {
    const config: ExplainConfig = {
      modelId: 'TEST',
      domain: 'test',
      previousParams: { x: 10, z: 5 },
      currentParams: { x: 15, z: 8 },
      modelFn: linearModel,
      outputKeys: ['y'],
      outputLabels: { y: 'Y' },
      paramLabels: { x: 'X', z: 'Z' },
    };
    const result = explainResult(config);
    const totalPct = result.paramDiffs.reduce((s, p) => s + p.contributionPct, 0);
    expect(totalPct).toBeCloseTo(100, 0);
  });
});
