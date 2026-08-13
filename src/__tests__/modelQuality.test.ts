import { describe, it, expect } from 'vitest';
import {
  mapParadigm,
  mapRigorTier,
  toModelQualityProfile,
  resolveRigorTier,
  resolveModelRigorTier,
  getModelQualityProfile,
  isDynamicProfile,
  PARADIGM_META,
  RIGOR_TIER_META,
  PARADIGM_OVERRIDES,
} from '../types/model-quality';
import type {
  MathematicalParadigm,
  RigorTier,
} from '../types/model-quality';
import { getModelMetadata } from '../shared/modelMetadata';
import { MODEL_METADATA } from '../shared/modelMetadata';
import { ALL_MODELS } from '../shared/types/newModels';
import { DEFAULT_DYNAMIC_TIER_CONTEXT } from '../types/model-registry';
import type { DynamicTierContext } from '../types/model-registry';

const BASELINE: DynamicTierContext = DEFAULT_DYNAMIC_TIER_CONTEXT;

describe('model quality: canonical taxonomy mapping', () => {
  it('maps the legacy engine paradigms onto the canonical taxonomy', () => {
    expect(mapParadigm('analytical')).toBe('analytical');
    expect(mapParadigm('numerical')).toBe('numerical');
    expect(mapParadigm('simulation')).toBe('monte-carlo');
    expect(mapParadigm('educational')).toBe('demo-simulation');
  });

  it('maps the legacy suitability levels onto the canonical rigor tiers', () => {
    expect(mapRigorTier('production')).toBe('production-candidate');
    expect(mapRigorTier('research')).toBe('research-prototype');
    expect(mapRigorTier('educational')).toBe('educational-simulation');
  });

  it('labels every canonical paradigm and rigor tier with UI metadata', () => {
    const paradigms: MathematicalParadigm[] = ['analytical', 'numerical', 'monte-carlo', 'approximation', 'demo-simulation'];
    const tiers: RigorTier[] = ['production-candidate', 'research-prototype', 'educational-simulation'];
    for (const p of paradigms) {
      expect(PARADIGM_META[p].label, p).toBeTruthy();
      expect(PARADIGM_META[p].color, p).toMatch(/^#[0-9a-f]{6}$/i);
      expect(PARADIGM_META[p].description, p).toBeTruthy();
    }
    for (const t of tiers) {
      expect(RIGOR_TIER_META[t].label, t).toBeTruthy();
      expect(RIGOR_TIER_META[t].color, t).toMatch(/^#[0-9a-f]{6}$/i);
      expect(RIGOR_TIER_META[t].description, t).toBeTruthy();
    }
  });
});

describe('model quality: spec registry tagging', () => {
  it('tags Black-Scholes as Analytical / Production Candidate', () => {
    const profile = getModelQualityProfile('BLACK_SCHOLES');
    expect(profile).not.toBeNull();
    expect(profile!.paradigm).toBe('analytical');
    expect(profile!.defaultTier).toBe('production-candidate');
  });

  it('tags SABR as Approximation / Research Prototype (Hagan expansion override)', () => {
    expect(PARADIGM_OVERRIDES.SABR).toBe('approximation');
    const profile = getModelQualityProfile('SABR');
    expect(profile).not.toBeNull();
    expect(profile!.paradigm).toBe('approximation');
    expect(profile!.defaultTier).toBe('research-prototype');
  });

  it('tags FinBERT as Demo Simulation / Educational Simulation by default', () => {
    const profile = getModelQualityProfile('FIN_BERT');
    expect(profile).not.toBeNull();
    expect(profile!.paradigm).toBe('demo-simulation');
    expect(profile!.defaultTier).toBe('educational-simulation');
    expect(isDynamicProfile(profile!)).toBe(true);
  });

  it('tags DQN/PPO RL agents as Demo Simulation / Educational Simulation by default', () => {
    for (const id of ['DQN_AGENT', 'PPO_ALGORITHM', 'DEEP_HEDGING_RL']) {
      const profile = getModelQualityProfile(id);
      expect(profile, id).not.toBeNull();
      expect(profile!.paradigm, id).toBe('demo-simulation');
      expect(profile!.defaultTier, id).toBe('educational-simulation');
      expect(isDynamicProfile(profile!), id).toBe(true);
    }
  });
});

describe('model quality: dynamic tier switching', () => {
  it('keeps FinBERT at educational baseline until real weights load, then promotes to production', () => {
    expect(resolveModelRigorTier('FIN_BERT', BASELINE)).toBe('educational-simulation');
    expect(
      resolveModelRigorTier('FIN_BERT', { isRealModelLoaded: true, isTrained: false }),
    ).toBe('production-candidate');
  });

  it('promotes RL agents to research prototype when a trained policy is attached', () => {
    for (const id of ['DQN_AGENT', 'PPO_ALGORITHM', 'DEEP_HEDGING_RL']) {
      expect(resolveModelRigorTier(id, BASELINE), id).toBe('educational-simulation');
      expect(
        resolveModelRigorTier(id, { isRealModelLoaded: false, isTrained: true }),
        id,
      ).toBe('research-prototype');
    }
  });

  it('never promotes a model that declares no dynamic resolver', () => {
    expect(getModelQualityProfile('BLACK_SCHOLES')?.resolveDynamicTier).toBeUndefined();
    expect(resolveModelRigorTier('BLACK_SCHOLES', { isRealModelLoaded: true, isTrained: true })).toBe(
      'production-candidate',
    );
    expect(resolveModelRigorTier('SABR', { isRealModelLoaded: false, isTrained: true })).toBe(
      'research-prototype',
    );
  });

  it('resolves the static default tier for non-dynamic profiles regardless of context', () => {
    const profile = getModelQualityProfile('FF3');
    expect(profile).not.toBeNull();
    expect(resolveRigorTier(profile!, { isRealModelLoaded: true, isTrained: true })).toBe(
      profile!.defaultTier,
    );
  });
});

describe('model quality: registry integrity', () => {
  it('derives a canonical profile for every ALL_MODELS id', () => {
    for (const model of ALL_MODELS) {
      const profile = getModelQualityProfile(model.id);
      expect(profile, model.id).not.toBeNull();
      expect(profile!.modelId, model.id).toBe(model.id);
      expect(profile!.paradigm, model.id).toBeTruthy();
      expect(profile!.defaultTier, model.id).toBeTruthy();
      expect(profile!.description, model.id).toBeTruthy();
    }
  });

  it('keeps every metadata block derivable into a valid canonical profile', () => {
    for (const [id, meta] of Object.entries(MODEL_METADATA)) {
      const profile = toModelQualityProfile(meta);
      expect(profile.modelId, id).toBe(id);
      expect(
        PARADIGM_META[profile.paradigm] !== undefined,
        `${id}: unknown paradigm ${profile.paradigm}`,
      ).toBe(true);
      expect(
        RIGOR_TIER_META[profile.defaultTier] !== undefined,
        `${id}: unknown tier ${profile.defaultTier}`,
      ).toBe(true);
    }
  });

  it('adapts a metadata dynamic resolver into a RigorTier resolver', () => {
    const meta = getModelMetadata('FIN_BERT');
    const profile = toModelQualityProfile(meta!);
    expect(profile.resolveDynamicTier).toBeTypeOf('function');
    expect(profile.resolveDynamicTier!({ isRealModelLoaded: true, isTrained: false })).toBe(
      'production-candidate',
    );
  });
});
