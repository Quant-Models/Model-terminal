import { describe, it, expect } from 'vitest';
import {
  MODEL_METADATA,
  MODEL_METADATA_IDS,
  getModelMetadata,
  getMetadataParam,
  hasRegisteredMetadata,
} from '../shared/modelMetadata';
import { ALL_MODELS } from '../shared/types/newModels';

const allModelIds = ALL_MODELS.map((m) => m.id);
const uniqueModelIds = [...new Set(allModelIds)];

describe('model metadata registry', () => {
  it('provides a complete metadata block for every ALL_MODELS id', () => {
    const missing = uniqueModelIds.filter((id) => !hasRegisteredMetadata(id));
    expect(missing, `no metadata block for: ${missing.join(', ')}`).toEqual([]);
  });

  it('only adds FAMA_FRENCH as a non-ALL_MODELS metadata entry (dashboard alias)', () => {
    const orphans = MODEL_METADATA_IDS.filter((id) => !uniqueModelIds.includes(id));
    expect(orphans, `orphan metadata ids: ${orphans.join(', ')}`).toEqual(['FAMA_FRENCH']);
  });

  it('keys every metadata block by its own id and populates all required fields', () => {
    for (const [id, meta] of Object.entries(MODEL_METADATA)) {
      expect(meta.id, `${id}: id mismatch`).toBe(id);
      expect(meta.displayName, `${id}: displayName`).toBeTruthy();
      expect(meta.computationGoal, `${id}: computationGoal`).toBeTruthy();
      expect(['analytical', 'numerical', 'simulation', 'educational'], `${id}: paradigm`).toContain(meta.paradigm);
      expect(['educational', 'research', 'production'], `${id}: suitability`).toContain(meta.suitability);
      expect(meta.parameters.length, `${id}: parameters`).toBeGreaterThan(0);
      expect(meta.keyAssumptions.length, `${id}: keyAssumptions`).toBeGreaterThan(0);
      expect(meta.knownLimitations.length, `${id}: knownLimitations`).toBeGreaterThan(0);
      for (const p of meta.parameters) {
        expect(p.name, `${id}: param name`).toBeTruthy();
        expect(p.symbol, `${id}: param symbol`).toBeTruthy();
        expect(p.validRange, `${id}: ${p.symbol} validRange`).toBeTruthy();
        expect(p.description, `${id}: ${p.symbol} description`).toBeTruthy();
        expect(p.recommendedDefault, `${id}: ${p.symbol} default`).not.toBeUndefined();
      }
    }
  });

  it('resolves every parameter by symbol and by name via getMetadataParam', () => {
    for (const [id, meta] of Object.entries(MODEL_METADATA)) {
      for (const p of meta.parameters) {
        expect(getMetadataParam(id, p.symbol), `${id}.${p.symbol} by symbol`).toBeDefined();
        expect(getMetadataParam(id, p.name), `${id}.${p.name} by name`).toBeDefined();
      }
    }
  });

  it('exposes the canonical Black-Scholes metadata contract from the spec', () => {
    const bs = getModelMetadata('BLACK_SCHOLES');
    expect(bs?.displayName).toBe('Black-Scholes European Option Pricer');
    expect(bs?.paradigm).toBe('analytical');
    expect(bs?.suitability).toBe('production');
    const sigma = getMetadataParam('BLACK_SCHOLES', 'σ');
    expect(sigma?.validRange).toBe('(0, ∞)');
    expect(sigma?.recommendedDefault).toBe(0.2);
    expect(bs?.keyAssumptions).toContain('Lognormal distribution of underlying asset returns');
    expect(bs?.knownLimitations.some((l) => l.includes('volatility smile'))).toBe(true);
  });

  it('declares the spec-named models (Black-Scholes, SABR, VaR, CoVaR) with full metadata', () => {
    for (const id of ['BLACK_SCHOLES', 'SABR', 'VAR', 'COVAR', 'CVAR']) {
      const meta = getModelMetadata(id);
      expect(meta, `${id}: metadata missing`).toBeDefined();
      expect(meta.parameters.length, `${id}: no parameters`).toBeGreaterThan(0);
      expect(meta.keyAssumptions.length, `${id}: no assumptions`).toBeGreaterThan(0);
      expect(meta.knownLimitations.length, `${id}: no limitations`).toBeGreaterThan(0);
    }
  });
});
