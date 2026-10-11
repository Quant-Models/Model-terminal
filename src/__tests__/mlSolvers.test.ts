import { describe, it, expect } from 'vitest';
import { modelRegistry, runModel } from '../modelRunner';
import type { ValidationStatus } from '../modelRunner';

const CORPUS = [
  'strong earnings beat and raised guidance',
  'regulatory probe threatens revenue',
  'muted guidance amid weak demand',
];

async function run(id: string, params: Record<string, unknown>): Promise<any> {
  const outcome = await runModel<any>(id, params);
  expect(outcome.status, `${id}: ${JSON.stringify(outcome.errors)}`).toBe('SUCCESS');
  return outcome.result;
}

function validate(id: string, params: Record<string, unknown>): ValidationStatus {
  const runner = modelRegistry.get(id)!;
  expect(runner, `runner "${id}" not registered`).toBeTruthy();
  return runner.validate(params as any);
}

const LASSO_PARAMS = { nSamples: 100, nFeatures: 8, seed: 42, alpha: 0.1, maxIter: 500, tol: 1e-4, standardize: true };
const ELASTIC_PARAMS = { nSamples: 100, nFeatures: 8, nGroups: 4, seed: 42, alpha: 0.1, l1Ratio: 0.5, maxIter: 500, tol: 1e-4, standardize: true };
const FINBERT_PARAMS = { corpus: CORPUS, threshold: 0.5, maxSeqLen: 64, temperature: 1.0, corpusSeed: 7 };
const LEXICON_PARAMS = { corpus: CORPUS, lexiconType: 'vader', boosterScale: 1.0, negationWindow: 3, neutralityEnvelope: 0.5, seed: 7 };

describe('ml solvers: seeded determinism', () => {
  it('lasso-regression: same seed produces identical results twice', async () => {
    const a = await run('lasso-regression', LASSO_PARAMS);
    const b = await run('lasso-regression', LASSO_PARAMS);
    expect(b).toEqual(a);
  });

  it('lasso-regression: a different seed changes the fit', async () => {
    const a = await run('lasso-regression', LASSO_PARAMS);
    const b = await run('lasso-regression', { ...LASSO_PARAMS, seed: 7 });
    expect(b).not.toEqual(a);
  });

  it('elastic-net: same seed produces identical results twice', async () => {
    const a = await run('elastic-net', ELASTIC_PARAMS);
    const b = await run('elastic-net', ELASTIC_PARAMS);
    expect(b).toEqual(a);
  });

  it('finbert: same corpus + seed produces identical scores twice', async () => {
    const a = await run('finbert', FINBERT_PARAMS);
    const b = await run('finbert', FINBERT_PARAMS);
    expect(b).toEqual(a);
    expect(Array.isArray(a)).toBe(true);
    expect(a).toHaveLength(CORPUS.length);
  });

  it.each(['loughran-mcdonald', 'vader', 'general-inquirer'] as const)(
    'lexicon-sentiment (%s): same seed produces identical results twice',
    async (lexiconType) => {
      const params = { ...LEXICON_PARAMS, lexiconType };
      const a = await run('lexicon-sentiment', params);
      const b = await run('lexicon-sentiment', params);
      expect(b).toEqual(a);
    },
  );
});

describe('ml solvers: validation', () => {
  it('lasso-regression rejects undersized samples', () => {
    const errs = validate('lasso-regression', { ...LASSO_PARAMS, nSamples: 5 }).structuredErrors ?? [];
    expect(errs.some((e) => e.field === 'nSamples')).toBe(true);
  });

  it('elastic-net rejects invalid l1Ratio', () => {
    const errs = validate('elastic-net', { ...ELASTIC_PARAMS, l1Ratio: 1.5 }).structuredErrors ?? [];
    expect(errs.some((e) => e.field === 'l1Ratio' && e.code === 'OUT_OF_BOUNDS')).toBe(true);
  });

  it('finbert rejects an out-of-range threshold', () => {
    const errs = validate('finbert', { ...FINBERT_PARAMS, threshold: 1.2 }).structuredErrors ?? [];
    expect(errs.some((e) => e.field === 'threshold' && e.code === 'OUT_OF_BOUNDS')).toBe(true);
  });

  it('lexicon-sentiment rejects an unknown lexicon type', () => {
    const errs = validate('lexicon-sentiment', { ...LEXICON_PARAMS, lexiconType: 'nope' }).structuredErrors ?? [];
    expect(errs.some((e) => e.field === 'lexiconType')).toBe(true);
  });

  it('valid params produce no validation errors', () => {
    expect(validate('lasso-regression', LASSO_PARAMS).valid).toBe(true);
    expect(validate('elastic-net', ELASTIC_PARAMS).valid).toBe(true);
    expect(validate('finbert', FINBERT_PARAMS).valid).toBe(true);
    expect(validate('lexicon-sentiment', LEXICON_PARAMS).valid).toBe(true);
  });
});
