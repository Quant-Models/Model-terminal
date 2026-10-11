import { describe, it, expect, vi } from 'vitest';
import { modelRegistry, runModel, type ModelExecutionOutcome } from '../modelRunner';
import { MODEL_DEFAULT_PARAMS } from '../registries/models';
import { MODEL_GRADES } from '../shared/grading';
import { bsmPrice, bsmGreeks } from '../math/bsm';
import { useAuditStore } from '../compliance/auditStore';
import type { ModelRunResult } from '../modelRunner';

const PRODUCTION_CANDIDATES = Object.entries(MODEL_GRADES)
  .filter(([, grade]) => grade === 'production_candidate')
  .map(([id]) => id);

describe('modelRunner: registry', () => {
  it('registers a runner for every production_candidate model', () => {
    const missing = PRODUCTION_CANDIDATES.filter((id) => !modelRegistry.has(id));
    expect(missing, `no runner registered for: ${missing.join(', ')}`).toEqual([]);
  });

  it('registers the default GenericEngine model HESTON', () => {
    expect(modelRegistry.has('HESTON')).toBe(true);
  });

  it('refuses to register a runner without a model id', () => {
    expect(() => modelRegistry.register({ modelId: '', validate: () => ({ valid: true, warnings: [], errors: [] }), run: () => ({ metrics: {}, visualization_data: {} }) })).toThrow();
  });
});

describe('modelRunner: unsupported model', () => {
  it('resolves to a structured UNSUPPORTED_MODEL outcome (never a mock)', async () => {
    const outcome = await runModel('NO_SUCH_MODEL', { a: 1 }, { emitAudit: false });
    expect(outcome.status).toBe('UNSUPPORTED_MODEL');
    expect(outcome.result).toBeNull();
    expect(outcome.errors.length).toBeGreaterThan(0);
    expect(outcome.errors[0]).toContain('NO_SUCH_MODEL');
  });

  it('records the unsupported model in the audit entry', async () => {
    const outcome = await runModel('GHOST_MODEL', {}, { emitAudit: false });
    expect(outcome.audit.status).toBe('UNSUPPORTED_MODEL');
    expect(outcome.audit.modelId).toBe('GHOST_MODEL');
    expect(outcome.audit.timestamp).toBeGreaterThan(0);
    expect(outcome.audit.durationMs).toBeGreaterThanOrEqual(0);
  });
});

describe('modelRunner: validation routing', () => {
  it('blocks execution with VALIDATION_FAILED for non-finite parameters', async () => {
    const outcome = await runModel('BLACK_SCHOLES', { S0: 100, K: 100, T: 0.25, r: 0.04, sigma: 'NaN' }, { emitAudit: false });
    expect(outcome.status).toBe('VALIDATION_FAILED');
    expect(outcome.result).toBeNull();
    expect(outcome.audit.status).toBe('VALIDATION_FAILED');
    expect(outcome.errors.length).toBeGreaterThan(0);
  });

  it('blocks execution with VALIDATION_FAILED for out-of-domain parameters', async () => {
    const outcome = await runModel('BLACK_SCHOLES', { S0: 100, K: 100, T: 0.25, r: 0.04, sigma: -0.2 }, { emitAudit: false });
    expect(outcome.status).toBe('VALIDATION_FAILED');
    expect(outcome.errors.some((e) => e.includes('sigma'))).toBe(true);
  });

  it('passes through advisory warnings on SUCCESS without blocking', async () => {
    const outcome = await runModel('BLACK_SCHOLES', { S0: 100, K: 100, T: 0.25, r: 2, sigma: 0.22 }, { emitAudit: false });
    expect(outcome.status).toBe('SUCCESS');
    expect(outcome.warnings.length).toBeGreaterThan(0);
    expect(outcome.warnings.some((w) => w.includes('clamped'))).toBe(true);
  });

  it('reports GARCH non-stationarity as a validation error', async () => {
    const outcome = await runModel('GARCH', { omega: 0.0001, alpha: 0.7, beta: 0.7, nDays: 30 }, { emitAudit: false });
    expect(outcome.status).toBe('VALIDATION_FAILED');
    expect(outcome.errors.some((e) => e.toLowerCase().includes('persistence'))).toBe(true);
  });
});

describe('modelRunner: execution', () => {
  it('returns a structured SUCCESS outcome with real metrics', async () => {
    const outcome: ModelExecutionOutcome<ModelRunResult> = await runModel(
      'BLACK_SCHOLES',
      { S0: 100, K: 100, T: 0.25, r: 0.04, sigma: 0.22 },
      { emitAudit: false },
    );
    expect(outcome.status).toBe('SUCCESS');
    expect(outcome.errors).toEqual([]);
    expect(outcome.result).not.toBeNull();
    expect(outcome.result!.metrics.primary).toBeTypeOf('number');
    expect(outcome.audit.status).toBe('SUCCESS');
  });

  it('matches the closed-form Black-Scholes price and put-call parity', async () => {
    const S0 = 100;
    const K = 100;
    const T = 0.25;
    const r = 0.04;
    const sigma = 0.22;
    const expected = bsmPrice(S0, K, T, r, sigma, true);
    const outcome = await runModel('BLACK_SCHOLES', { S0, K, T, r, sigma }, { emitAudit: false });
    const metrics = outcome.result!.metrics as Record<string, number>;
    expect(metrics.primary).toBeCloseTo(expected, 4);
    expect(metrics.put).toBeCloseTo(bsmGreeks(S0, K, T, r, sigma).put, 4);
    expect(metrics.call - metrics.put).toBeCloseTo(S0 - K * Math.exp(-r * T), 2);
  });

  it('converges Heston to Black-Scholes as vol-of-vol -> 0', async () => {
    const params = { S0: 100, K: 100, T: 1, r: 0.05, v0: 0.04, kappa: 2, theta: 0.04, sigma_v: 0.01, rho: 0 };
    const outcome = await runModel('HESTON', params, { emitAudit: false });
    expect(outcome.status).toBe('SUCCESS');
    const call = outcome.result!.metrics.primary as number;
    const bsm = bsmPrice(100, 100, 1, 0.05, Math.sqrt(0.04), true);
    expect(call).toBeCloseTo(bsm, 1);
  });

  it('surfaces thrown compute errors as EXECUTION_ERROR', async () => {
    const outcome = await runModel('DCF', { fcff: 100, growthRate: 0.05, wacc: 0.01, terminalGrowth: 0.02, nYears: 10 }, { emitAudit: false });
    expect(outcome.status).toBe('EXECUTION_ERROR');
    expect(outcome.result).toBeNull();
    expect(outcome.audit.status).toBe('EXECUTION_ERROR');
    expect(outcome.errors.length).toBeGreaterThan(0);
  });
});

describe('modelRunner: telemetry', () => {
  it('emits a structured audit entry through the compliance store', async () => {
    const storage = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => (storage.has(k) ? storage.get(k)! : null),
      setItem: (k: string, v: string) => void storage.set(k, String(v)),
      removeItem: (k: string) => void storage.delete(k),
    });

    const store = useAuditStore.getState();
    store.setAuditEnabled(true);
    store.clearAuditLog();

    const outcome = await runModel('CAPM', { risk_free_rate: 0.04, beta: 1.2, market_return: 0.09 }, { emitAudit: true });

    expect(outcome.status).toBe('SUCCESS');
    const entries = useAuditStore.getState().entries;
    const entry = entries.find((e) => e.modelId === 'CAPM' && e.action === 'MODEL_EXECUTE');
    expect(entry).toBeTruthy();
    expect(entry!.severity).toBe('INFO');
    expect(entry!.metadata).toMatchObject({
      executionStatus: 'SUCCESS',
      durationMs: expect.any(Number),
      warnings: [],
    });

    vi.unstubAllGlobals();
  });
});

describe('modelRunner: every registered runner executes with defaults', () => {
  const ids = modelRegistry.list();

  // The six ML solver runners use workspace-owned kebab-case ids that are not
  // part of the ALL_MODELS catalog, so they have no MODEL_DEFAULT_PARAMS entry.
  const ML_DEFAULT_PARAMS: Record<string, Record<string, unknown>> = {
    'elastic-net': { nSamples: 100, nFeatures: 8, nGroups: 4, seed: 42, alpha: 0.1, l1Ratio: 0.5, maxIter: 500, tol: 1e-4, standardize: true },
    'lasso-regression': { nSamples: 100, nFeatures: 8, seed: 42, alpha: 0.1, maxIter: 500, tol: 1e-4, standardize: true },
    'ridge-regression': { nSamples: 100, nFeatures: 8, seed: 42, alpha: 0.1, solver: 'cholesky', standardize: true },
    // Kept tiny: this runner's training loop is O(seriesLength x epochs) and
    // must stay fast under coverage instrumentation.
    'lstm-gru': { seriesLength: 60, seed: 42, lookback: 5, hiddenDim: 4, learningRate: 0.01, dropout: 0, epochs: 2, modelType: 'LSTM' },
    finbert: {
      corpus: ['strong earnings beat and raised guidance', 'regulatory probe threatens revenue'],
      threshold: 0.5, maxSeqLen: 64, temperature: 1.0, corpusSeed: 7,
    },
    'lexicon-sentiment': {
      corpus: ['strong earnings beat and raised guidance', 'regulatory probe threatens revenue'],
      lexiconType: 'vader', boosterScale: 1.0, negationWindow: 3, neutralityEnvelope: 0.5, seed: 7,
    },
  };

  it.each(ids)('%s produces a real SUCCESS outcome from default params', async (id) => {
    const defaults = MODEL_DEFAULT_PARAMS[id] ?? ML_DEFAULT_PARAMS[id];
    expect(defaults, `${id} has no default params`).toBeTruthy();

    const params: Record<string, unknown> = { ...(defaults as Record<string, unknown>) };
    if (id === 'MONTE_CARLO_PORTFOLIO') params.nSims = 1000;

    const outcome = await runModel(id, params, { emitAudit: false });
    expect(outcome.status, `${id} failed: ${outcome.errors.join(' | ')}`).toBe('SUCCESS');
    expect(outcome.result).not.toBeNull();

    // Analytics runners return the {metrics, visualization_data} envelope; the
    // ML solvers return their own rich result objects (see ModelRunner docs).
    const result = outcome.result as Record<string, any>;
    if (result.metrics) {
      expect(typeof result.metrics.primary).toBe('number');
      expect(Number.isFinite(result.metrics.primary)).toBe(true);
    } else {
      expect(Object.keys(result).length).toBeGreaterThan(0);
    }
  });
});

// Regression: confidence level (0.95) must be converted to tail probability
// before reaching math/risk.ts, which expects alpha = P(loss beyond VaR).
describe('modelRunner: VaR/CVaR confidence-level convention', () => {
  const base = { portfolio_value: 1_000_000, volatility: 0.015, horizon: 10, nSims: 20000, mu: 0.0005 };

  it('VAR reports a positive dollar loss at 95% confidence', async () => {
    const outcome = await runModel('VAR', { ...base, alpha: 0.95 }, { emitAudit: false });
    expect(outcome.status).toBe('SUCCESS');
    const m = outcome.result!.metrics as Record<string, number>;
    expect(m.primary).toBeGreaterThan(0);
    expect(m.cvar).toBeGreaterThanOrEqual(m.primary);
    expect(m.analytic_gaussian_var).toBeGreaterThan(0);
    expect(m.analytic_gaussian_cvar).toBeGreaterThanOrEqual(m.analytic_gaussian_var);
    expect(m.confidence).toBe(0.95);
  });

  it('Monte-Carlo VaR agrees with the analytic Gaussian value', async () => {
    const outcome = await runModel('VAR', { ...base, alpha: 0.95 }, { emitAudit: false });
    const m = outcome.result!.metrics as Record<string, number>;
    expect(Math.abs(m.primary - m.analytic_gaussian_var) / m.analytic_gaussian_var).toBeLessThan(0.15);
    expect(Math.abs(m.cvar - m.analytic_gaussian_cvar) / m.analytic_gaussian_cvar).toBeLessThan(0.15);
  });

  it('VaR grows as confidence rises (99% > 95%)', async () => {
    const r95 = await runModel('VAR', { ...base, alpha: 0.95 }, { emitAudit: false });
    const r99 = await runModel('VAR', { ...base, alpha: 0.99 }, { emitAudit: false });
    const v95 = r95.result!.metrics.primary as number;
    const v99 = r99.result!.metrics.primary as number;
    expect(v95).toBeGreaterThan(0);
    expect(v99).toBeGreaterThan(v95);
  });

  it('CVAR reports positive loss, ES >= VaR, and a non-empty tail histogram', async () => {
    const outcome = await runModel('CVAR', { ...base, alpha: 0.95 }, { emitAudit: false });
    expect(outcome.status).toBe('SUCCESS');
    const m = outcome.result!.metrics as Record<string, number>;
    expect(m.primary).toBeGreaterThan(0);
    expect(m.var).toBeGreaterThan(0);
    expect(m.primary).toBeGreaterThanOrEqual(m.var);
    const dist = outcome.result!.visualization_data.distribution as number[];
    expect(dist).toHaveLength(20);
    expect(dist.reduce((s, v) => s + v, 0)).toBeGreaterThan(0);
  });
});

// Issue #10: MC-style runners must be reproducible given the same params+seed.
describe('modelRunner: seeded determinism', () => {
  const cases: Array<[string, Record<string, unknown>]> = [
    ['VAR', { portfolio_value: 1_000_000, volatility: 0.015, horizon: 10, nSims: 2000, mu: 0.0005, alpha: 0.95, seed: 7 }],
    ['CVAR', { portfolio_value: 1_000_000, alpha: 0.95, nSims: 2000, horizon: 10, volatility: 0.015, mu: 0.0005, seed: 7 }],
    ['BINOMIAL', { S0: 100, K: 100, T: 1, sigma: 0.2, r: 0.04, steps: 100, seed: 7 }],
    ['SHARPE_RATIO', { nAssets: 5, nDays: 60, risk_free_rate: 0.04, seed: 7 }],
    ['KELLY', { p: 0.55, b: 1.2, capital: 100000 }],
    ['MONTE_CARLO_PORTFOLIO', { nAssets: 4, nDays: 50, nSims: 1000 }],
  ];

  it.each(cases)('%s: same params+seed produces identical output twice', async (id, params) => {
    const first = await runModel(id, { ...params }, { emitAudit: false });
    const second = await runModel(id, { ...params }, { emitAudit: false });
    expect(first.status, `${id} first run failed: ${first.errors.join(' | ')}`).toBe('SUCCESS');
    expect(second.status).toBe('SUCCESS');
    expect(second.result!.metrics).toEqual(first.result!.metrics);
    expect(second.result!.visualization_data).toEqual(first.result!.visualization_data);
  });

  it('VAR: a different seed changes the simulated distribution', async () => {
    const a = await runModel('VAR', { portfolio_value: 1_000_000, nSims: 2000, seed: 7 }, { emitAudit: false });
    const b = await runModel('VAR', { portfolio_value: 1_000_000, nSims: 2000, seed: 8 }, { emitAudit: false });
    expect(a.result!.visualization_data.distribution).not.toEqual(b.result!.visualization_data.distribution);
  });
});
