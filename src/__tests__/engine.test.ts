import { describe, it, expect } from 'vitest';
import {
  runnerRegistry,
  EXECUTION_MODE_META,
  calculateBlackScholes,
  blackScholesSmile,
} from '../engine';
import type { ModelExecutionResult, ValidationError } from '../engine';
import { bsmPrice, bsmGreeks } from '../math/bsm';

describe('engine: runner registry', () => {
  it('registers the first-class Black-Scholes runner', () => {
    expect(runnerRegistry.hasRunner('black-scholes')).toBe(true);
  });

  it('registers every legacy modelRunner runner via the adapter', () => {
    for (const id of ['BLACK_SCHOLES', 'HESTON', 'SABR', 'GARCH', 'CAPM', 'DCF']) {
      expect(runnerRegistry.hasRunner(id), `expected engine runner for ${id}`).toBe(true);
    }
  });

  it('exposes registered ids through listRunners', () => {
    const ids = runnerRegistry.listRunners();
    expect(ids).toContain('black-scholes');
    expect(ids).toContain('BLACK_SCHOLES');
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('refuses to register a runner without a non-empty id', () => {
    const registry = runnerRegistry;
    expect(() =>
      registry.register({
        id: '',
        name: 'bad',
        mode: 'real',
        validateParams: () => [],
        run: () => ({
          success: true,
          mode: 'real' as const,
          data: null,
          executionTimeMs: 0,
          errors: [],
          warnings: [],
          executedAt: new Date().toISOString(),
        }),
      }),
    ).toThrow();
  });
});

describe('engine: EXECUTION_MODE_META', () => {
  it('defines honest metadata for every execution mode', () => {
    expect(EXECUTION_MODE_META.real.shortLabel).toBe('REAL');
    expect(EXECUTION_MODE_META.demo.shortLabel).toBe('DEMO');
    expect(EXECUTION_MODE_META.unavailable.shortLabel).toBe('DOCS');
  });
});

describe('engine: black-scholes-math (pure functions)', () => {
  const S = 100;
  const K = 100;
  const T = 0.25;
  const r = 0.04;
  const sigma = 0.22;

  it('matches the closed-form bsm.ts price and put-call parity', () => {
    const result = calculateBlackScholes({ S, K, r, sigma, T });
    expect(result.call).toBeCloseTo(bsmPrice(S, K, T, r, sigma, true), 10);
    expect(result.put).toBeCloseTo(bsmPrice(S, K, T, r, sigma, false), 10);
    expect(result.call - result.put).toBeCloseTo(S - K * Math.exp(-r * T), 8);
  });

  it('matches bsm.ts greeks', () => {
    const result = calculateBlackScholes({ S, K, r, sigma, T });
    const expected = bsmGreeks(S, K, T, r, sigma);
    expect(result.greeks.deltaCall).toBeCloseTo(expected.deltaCall, 10);
    expect(result.greeks.deltaPut).toBeCloseTo(expected.deltaPut, 10);
    expect(result.greeks.gamma).toBeCloseTo(expected.gamma, 10);
    expect(result.greeks.vega).toBeCloseTo(expected.vega, 10);
    expect(result.greeks.rhoPut).toBeCloseTo(expected.rhoPut, 10);
  });

  it('generates a deterministic spot smile grid', () => {
    const smile = blackScholesSmile(S, K, r, sigma, T, 11);
    expect(smile.strikes).toHaveLength(11);
    expect(smile.callPrices).toHaveLength(11);
    expect(smile.putPrices).toHaveLength(11);
    expect(smile.strikes[0]).toBeLessThan(S);
    expect(smile.strikes[smile.strikes.length - 1]).toBeGreaterThan(S);
    expect(smile.callPrices.every((p) => Number.isFinite(p))).toBe(true);
  });
});

describe('engine: black-scholes runner contract', () => {
  const runner = runnerRegistry.getRunner<Record<string, number>, any>('black-scholes');
  const params = { S: 100, K: 100, r: 0.04, sigma: 0.22, T: 0.25 };

  it('is registered with mode real', () => {
    expect(runner).toBeDefined();
    expect(runner!.mode).toBe('real');
    expect(runner!.id).toBe('black-scholes');
  });

  it('accepts valid parameters', () => {
    const errors: ValidationError[] = runner!.validateParams(params as any);
    expect(errors).toEqual([]);
  });

  it('rejects out-of-domain parameters with structured field errors', () => {
    const errors = runner!.validateParams({ ...params, sigma: -1, T: -1, S: 0 } as any);
    expect(errors.length).toBeGreaterThanOrEqual(3);
    expect(errors.some((e) => e.field === 'sigma' && e.code === 'OUT_OF_BOUNDS')).toBe(true);
    expect(errors.some((e) => e.field === 'T')).toBe(true);
    expect(errors.every((e) => typeof e.message === 'string')).toBe(true);
  });

  it('returns a canonical ModelExecutionResult envelope with real data', async () => {
    const outcome: ModelExecutionResult<any> = await runner!.run(params as any);
    expect(outcome.success).toBe(true);
    expect(outcome.mode).toBe('real');
    expect(outcome.errors).toEqual([]);
    expect(outcome.warnings).toEqual([]);
    expect(outcome.executionTimeMs).toBeGreaterThanOrEqual(0);
    expect(new Date(outcome.executedAt).getTime()).not.toBeNaN();
    expect(outcome.data).not.toBeNull();
    expect(outcome.data.call).toBeCloseTo(bsmPrice(100, 100, 0.25, 0.04, 0.22, true), 4);
    expect(outcome.data.visualization.strikes).toHaveLength(11);
  });

  it('aborts before execution when the signal is already cancelled', async () => {
    const controller = new AbortController();
    controller.abort();
    expect(() => runner!.run(params as any, controller.signal)).toThrow('aborted');
  });
});

describe('engine: new decoupled runners', () => {
  const runnerIds = [
    'elastic-net',
    'lasso-regression',
    'ridge-regression',
    'lstm-gru',
    'lexicon-sentiment',
    'finbert',
  ];

  it('registers every decoupled runner in the central registry', () => {
    for (const id of runnerIds) {
      expect(runnerRegistry.hasRunner(id), `expected engine runner for ${id}`).toBe(true);
      expect(runnerRegistry.getRunner(id)!.id).toBe(id);
    }
    expect(runnerRegistry.listRunners()).toContain('elastic-net');
    expect(new Set(runnerRegistry.listRunners()).size).toBe(runnerRegistry.listRunners().length);
  });

  it('declares mode real (no simulation, no docs-only)', () => {
    for (const id of runnerIds) {
      expect(runnerRegistry.getRunner(id)!.mode).toBe('real');
    }
  });

  it('rejects invalid params with structured field errors', () => {
    const cases: Array<[string, Record<string, unknown>, string]> = [
      ['elastic-net', { nSamples: 1, nFeatures: 8, nGroups: 2, seed: 42, alpha: 0.1, l1Ratio: 2, maxIter: 500, tol: 0.0001, standardize: true }, 'nSamples'],
      ['lasso-regression', { nSamples: 100, nFeatures: 8, seed: 42, alpha: -1, maxIter: 300, tol: 0.0001, standardize: true }, 'alpha'],
      ['ridge-regression', { nSamples: 100, nFeatures: 8, seed: 42, alpha: 0.01, solver: 'nope', standardize: true }, 'solver'],
      ['lstm-gru', { seriesLength: 200, seed: 42, lookback: 12, hiddenDim: 16, learningRate: 0.01, dropout: 1.5, epochs: 30, modelType: 'LSTM' }, 'dropout'],
      ['lexicon-sentiment', { corpus: [], lexiconType: 'vader', boosterScale: 1, negationWindow: 3, neutralityEnvelope: 0.05, seed: 42 }, 'corpus'],
      ['finbert', { corpus: ['ok'], threshold: 1.5, maxSeqLen: 128, temperature: 1, corpusSeed: 42 }, 'threshold'],
    ];
    for (const [id, params, field] of cases) {
      const errors: ValidationError[] = runnerRegistry.getRunner(id)!.validateParams(params as any);
      expect(errors.length).toBeGreaterThan(0);
      expect(errors.some((e) => e.field === field)).toBe(true);
    }
  });

  it('executes real math and returns a canonical envelope', async () => {
    const executions: Array<[string, Record<string, unknown>]> = [
      ['elastic-net', { nSamples: 100, nFeatures: 8, nGroups: 2, seed: 42, alpha: 0.1, l1Ratio: 0.5, maxIter: 500, tol: 0.0001, standardize: true }],
      ['lasso-regression', { nSamples: 100, nFeatures: 8, seed: 42, alpha: 0.01, maxIter: 300, tol: 0.0001, standardize: true }],
      ['ridge-regression', { nSamples: 100, nFeatures: 8, seed: 42, alpha: 0.01, solver: 'cholesky', standardize: true }],
      ['lstm-gru', { seriesLength: 120, seed: 42, lookback: 8, hiddenDim: 8, learningRate: 0.01, dropout: 0.2, epochs: 2, modelType: 'GRU' }],
      ['lexicon-sentiment', { corpus: ['The company beat guidance.', 'Costs are rising sharply.'], lexiconType: 'vader', boosterScale: 1, negationWindow: 3, neutralityEnvelope: 0.05, seed: 42 }],
      ['finbert', { corpus: ['Strong growth ahead.'], threshold: 0.5, maxSeqLen: 64, temperature: 1, corpusSeed: 42 }],
    ];
    for (const [id, params] of executions) {
      const outcome: ModelExecutionResult<any> = await runnerRegistry.getRunner(id)!.run(params as any);
      expect(outcome.success, `${id} should succeed`).toBe(true);
      expect(outcome.mode).toBe('real');
      expect(outcome.errors).toEqual([]);
      expect(outcome.executionTimeMs).toBeGreaterThanOrEqual(0);
      expect(new Date(outcome.executedAt).getTime()).not.toBeNaN();
      expect(outcome.data).not.toBeNull();
    }
  });
});

// Issue #10: engine runners must be reproducible given the same seed.
describe('engine: seeded determinism', () => {
  it('ridge-regression (sag solver) same seed produces identical results twice', async () => {
    const runner = runnerRegistry.getRunner<any, any>('ridge-regression')!;
    const params = { nSamples: 100, nFeatures: 8, seed: 42, alpha: 0.01, solver: 'sag', standardize: true };
    const first = await runner.run(params);
    const second = await runner.run(params);
    expect(first.success).toBe(true);
    expect(second.data).toEqual(first.data);
  });

  it('lstm-gru same seed produces identical training results twice', async () => {
    const runner = runnerRegistry.getRunner<any, any>('lstm-gru')!;
    // Small enough that the wall-clock early stop never fires (default 8s),
    // so both runs complete the same epoch count.
    const params = { seriesLength: 120, seed: 42, lookback: 8, hiddenDim: 8, learningRate: 0.01, dropout: 0.2, epochs: 2, modelType: 'GRU' };
    const first = await runner.run(params);
    const second = await runner.run(params);
    expect(first.success).toBe(true);
    expect(second.data).toEqual(first.data);
  });
});

describe('engine: legacy adapter contract', () => {
  const runner = runnerRegistry.getRunner<Record<string, unknown>, any>('BLACK_SCHOLES');

  it('maps legacy validation to structured engine errors', () => {
    const errors = runner!.validateParams({ S0: 100, K: 100, T: 0.25, r: 0.04, sigma: -1 });
    expect(errors.length).toBeGreaterThan(0);
    expect(errors[0].field).toBe('sigma');
    expect(errors[0].code).toBe('OUT_OF_BOUNDS');
  });

  it('surfaces legacy ModelRunResult data in the engine envelope', async () => {
    const outcome = await runner!.run({ S0: 100, K: 100, T: 0.25, r: 0.04, sigma: 0.22 });
    expect(outcome.success).toBe(true);
    expect(outcome.mode).toBe('real');
    expect(outcome.data.metrics.primary).toBeTypeOf('number');
    expect(outcome.data.visualization_data.call_prices).toHaveLength(11);
  });

  it('converts thrown legacy compute errors into a failed envelope (never throws)', async () => {
    const dcf = runnerRegistry.getRunner<Record<string, unknown>, any>('DCF');
    const outcome = await dcf!.run({ fcff: 100, growthRate: 0.05, wacc: 0.01, terminalGrowth: 0.02, nYears: 10 });
    expect(outcome.success).toBe(false);
    expect(outcome.data).toBeNull();
    expect(outcome.errors.length).toBeGreaterThan(0);
  });
});
