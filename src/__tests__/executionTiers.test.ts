import { describe, it, expect } from 'vitest';
import {
  modelRegistry,
  runModel,
  runModelSync,
  getModelExecutionTier,
  getModelExecutionAvailability,
  EXECUTION_TIER_META,
} from '../modelRunner';
import { MODEL_GRADES } from '../shared/grading';

const REGISTERED = modelRegistry.list();
const GRADED = Object.keys(MODEL_GRADES);

describe('execution tiers: classification', () => {
  it('resolves every registered runner to REAL (registration takes precedence)', () => {
    for (const id of REGISTERED) {
      expect(getModelExecutionTier(id), `${id} should be REAL (runner registered)`).toBe('REAL');
    }
  });

  it('registers a runner for every production_candidate grade', () => {
    const missing = GRADED.filter(
      (id) => MODEL_GRADES[id] === 'production_candidate' && !modelRegistry.has(id),
    );
    expect(missing, `production_candidate without runner: ${missing.join(', ')}`).toEqual([]);
  });

  it('resolves graded non-registered simulator/educational models to DEMO_SIMULATION', () => {
    const demos = GRADED.filter((id) => !modelRegistry.has(id) && (MODEL_GRADES[id] === 'simulator' || MODEL_GRADES[id] === 'educational'));
    expect(demos.length).toBeGreaterThan(0);
    for (const id of demos) {
      expect(getModelExecutionTier(id), `${id} should be DEMO_SIMULATION`).toBe('DEMO_SIMULATION');
    }
  });

  it('resolves graded non-registered research models to DOCUMENTATION_ONLY', () => {
    const docs = GRADED.filter((id) => !modelRegistry.has(id) && MODEL_GRADES[id] === 'research');
    expect(docs.length).toBeGreaterThan(0);
    for (const id of docs) {
      expect(getModelExecutionTier(id), `${id} should be DOCUMENTATION_ONLY`).toBe('DOCUMENTATION_ONLY');
    }
  });

  it('falls back to DOCUMENTATION_ONLY for ungraded / unknown models', () => {
    expect(getModelExecutionTier('NO_SUCH_MODEL')).toBe('DOCUMENTATION_ONLY');
    expect(getModelExecutionTier('')).toBe('DOCUMENTATION_ONLY');
  });

  it('gives MONTE_CARLO_PORTFOLIO a REAL tier despite its simulator grade', () => {
    expect(MODEL_GRADES.MONTE_CARLO_PORTFOLIO).toBe('simulator');
    expect(getModelExecutionTier('MONTE_CARLO_PORTFOLIO')).toBe('REAL');
  });

  it('returns a consistent availability snapshot', () => {
    const real = getModelExecutionAvailability('BLACK_SCHOLES');
    expect(real).toMatchObject({ modelId: 'BLACK_SCHOLES', tier: 'REAL', hasRunner: true, grade: 'production_candidate' });
    expect(EXECUTION_TIER_META[real.tier]).toBeTruthy();

    const demo = getModelExecutionAvailability('GRADIENT_BOOSTED_TREES');
    expect(demo).toMatchObject({ modelId: 'GRADIENT_BOOSTED_TREES', tier: 'DEMO_SIMULATION', hasRunner: false, grade: 'educational' });
    expect(EXECUTION_TIER_META[demo.tier]).toBeTruthy();

    const docs = getModelExecutionAvailability('FF3');
    expect(docs).toMatchObject({ modelId: 'FF3', tier: 'DOCUMENTATION_ONLY', hasRunner: false, grade: 'research' });
    expect(EXECUTION_TIER_META[docs.tier]).toBeTruthy();
  });
});

describe('execution tiers: integrity across registries', () => {
  it('labels every tier with distinct metadata (label, color)', () => {
    const labels = new Set(Object.values(EXECUTION_TIER_META).map((m) => m.label));
    expect(labels.size).toBe(3);
    const colors = new Set(Object.values(EXECUTION_TIER_META).map((m) => m.color));
    expect(colors.size).toBe(3);
  });

  it('marks the audit/outcome tier for a real execution as REAL', async () => {
    const outcome = await runModel('CAPM', { risk_free_rate: 0.04, beta: 1.2, market_return: 0.09 }, { emitAudit: false });
    expect(outcome.status).toBe('SUCCESS');
    expect(outcome.tier).toBe('REAL');
    expect(outcome.audit.tier).toBe('REAL');
  });
});

describe('execution tiers: runModelSync parity', () => {
  it('BLACK_SCHOLES sync outcome matches the async run', async () => {
    const params = { S0: 95000, K: 95000, T: 30 / 365, r: 0.045, sigma: 0.65 };
    const sync = runModelSync('BLACK_SCHOLES', params, { emitAudit: false });
    const asyncOutcome = await runModel('BLACK_SCHOLES', params, { emitAudit: false });

    expect(sync.status).toBe('SUCCESS');
    expect(asyncOutcome.status).toBe('SUCCESS');
    expect(sync.result!.metrics.primary).toBe(asyncOutcome.result!.metrics.primary);
    expect(sync.result!.metrics.put).toBe(asyncOutcome.result!.metrics.put);
    expect(sync.result!.metrics.delta_call).toBe(asyncOutcome.result!.metrics.delta_call);
  });

  it('CAPM sync outcome matches the async run', async () => {
    const params = { risk_free_rate: 0.045, beta: 1.1, market_return: 0.1 };
    const sync = runModelSync('CAPM', params, { emitAudit: false });
    const asyncOutcome = await runModel('CAPM', params, { emitAudit: false });

    expect(sync.status).toBe('SUCCESS');
    expect(asyncOutcome.status).toBe('SUCCESS');
    expect(sync.result!.metrics.expected_return_pct).toBe(asyncOutcome.result!.metrics.expected_return_pct);
    const syncBetas = sync.result!.visualization_data!.betas as number[];
    const asyncBetas = asyncOutcome.result!.visualization_data!.betas as number[];
    expect(syncBetas.length).toBe(asyncBetas.length);
  });

  it('DCF sync outcome matches the async run', async () => {
    const params = { fcff: 500, growthRate: 0.08, wacc: 0.085, terminalGrowth: 0.025, nYears: 5 };
    const sync = runModelSync('DCF', params, { emitAudit: false });
    const asyncOutcome = await runModel('DCF', params, { emitAudit: false });

    expect(sync.status).toBe('SUCCESS');
    expect(asyncOutcome.status).toBe('SUCCESS');
    expect(sync.result!.metrics.primary).toBe(asyncOutcome.result!.metrics.primary);
    expect(sync.result!.metrics.terminal_value).toBe(asyncOutcome.result!.metrics.terminal_value);
  });

  it('runModelSync resolves the same structured failures as runModel', async () => {
    const syncUnsupported = runModelSync('NO_SUCH_MODEL', {}, { emitAudit: false });
    expect(syncUnsupported.status).toBe('UNSUPPORTED_MODEL');
    expect(syncUnsupported.errors[0]).toContain('NO_SUCH_MODEL');

    const asyncUnsupported = await runModel('NO_SUCH_MODEL', {}, { emitAudit: false });
    expect(asyncUnsupported.status).toBe('UNSUPPORTED_MODEL');
    expect(syncUnsupported.errors[0]).toBe(asyncUnsupported.errors[0]);

    const syncInvalid = runModelSync('BLACK_SCHOLES', { S0: 100, K: 100, T: 0.25, sigma: -0.2 }, { emitAudit: false });
    expect(syncInvalid.status).toBe('VALIDATION_FAILED');
    expect(syncInvalid.errors.some((e) => e.includes('sigma'))).toBe(true);
  });

  it('rejects asynchronous runners with a structured EXECUTION_ERROR', () => {
    modelRegistry.register({
      modelId: 'TEST_ASYNC_SYNC',
      validate: () => ({ valid: true, warnings: [], errors: [] }),
      run: () => Promise.resolve({ metrics: {}, visualization_data: {} }),
    });

    const outcome = runModelSync('TEST_ASYNC_SYNC', {}, { emitAudit: false });
    expect(outcome.status).toBe('EXECUTION_ERROR');
    expect(outcome.result).toBeNull();
    expect(outcome.errors[0]).toContain('runModelSync');
  });
});
