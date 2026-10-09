import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import {
  zeroShockVector,
  SCENARIO_PRESETS,
  getScenarioPreset,
  getStressMapping,
  applyShockToParams,
  assessLiquidityStatus,
  LIQUIDITY_STATUS_COLORS,
  loadCustomScenarios,
  saveCustomScenario,
  deleteCustomScenario,
  type ScenarioId,
  type ScenarioPreset,
} from '../engine/stressEngine';

function stubLocalStorage(initial?: Record<string, string>): void {
  const store = new Map<string, string>(Object.entries(initial ?? {}));
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k),
    clear: () => store.clear(),
  });
}

function makePreset(id: string): ScenarioPreset {
  return {
    id: id as ScenarioId,
    name: 'Custom ' + id,
    shortLabel: id.toUpperCase(),
    assetClassFocus: 'Test',
    description: 'fixture',
    shock: zeroShockVector(),
    color: '#ffffff',
  };
}

describe('stressEngine: shock vectors', () => {
  it('zeroShockVector is all zeros with no custom metadata', () => {
    const z = zeroShockVector();
    expect(z).toEqual({
      spotShockPct: 0,
      volatilityRelativePct: 0,
      rateBumpBps: 0,
      creditSpreadBumpBps: 0,
      liquidityHaircutPct: 0,
      cryptoFundingAprDelta: 0,
    });
    expect(z).not.toHaveProperty('customMetadata');
  });

  it('every preset carries a complete shock vector', () => {
    for (const p of SCENARIO_PRESETS) {
      for (const key of Object.keys(zeroShockVector())) {
        expect(Number.isFinite(p.shock[key as keyof typeof p.shock]), `${p.id}.${key}`).toBe(true);
      }
      expect(typeof p.color).toBe('string');
      expect(p.description.length).toBeGreaterThan(0);
    }
  });
});

describe('stressEngine: scenario presets', () => {
  it('has 8 presets with unique ids', () => {
    expect(SCENARIO_PRESETS).toHaveLength(8);
    const ids = SCENARIO_PRESETS.map((p) => p.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('getScenarioPreset returns the preset for a known id', () => {
    const p = getScenarioPreset('crisis_2008');
    expect(p?.name).toBe('2008 Financial Crisis');
    expect(p?.shock.spotShockPct).toBeLessThan(0);
  });

  it('getScenarioPreset returns undefined for an unknown id', () => {
    expect(getScenarioPreset('nope' as ScenarioId)).toBeUndefined();
  });
});

describe('stressEngine: stress mappings', () => {
  it('falls back to the generic mapping for unknown models', () => {
    const m = getStressMapping('TOTALLY_UNKNOWN');
    expect(m).toEqual(getStressMapping('ANOTHER_UNKNOWN'));
    expect(m.spotParams).toContain('S0');
    expect(m.volParams).toContain('volatility');
    expect(m.rateParams).toContain('r');
    expect(m.creditParams).toContain('creditSpread');
    expect(m.liquidityParams).toContain('spread');
    expect(m.cryptoParams).toContain('fundingRate');
  });

  it('applies full overrides for BLACK_SCHOLES', () => {
    const m = getStressMapping('BLACK_SCHOLES');
    expect(m.spotParams).toEqual(['S', 'K']);
    expect(m.volParams).toEqual(['sigma']);
    expect(m.rateParams).toEqual(['r']);
  });

  it('partial overrides keep generic arrays for the untouched axes', () => {
    const m = getStressMapping('MERTON_CREDIT');
    expect(m.creditParams).toEqual(['recoveryRate']);
    expect(m.liquidityParams).toEqual(getStressMapping('X').liquidityParams);
  });

  it('explicit empty overrides are preserved (not replaced by generic)', () => {
    const m = getStressMapping('HULL_WHITE');
    expect(m.spotParams).toEqual([]);
    expect(m.rateParams).toEqual(['r0', 'a', 'theta']);
  });
});

describe('stressEngine: applyShockToParams', () => {
  const shock = {
    spotShockPct: -0.3,
    volatilityRelativePct: 2.8,
    rateBumpBps: 300,
    creditSpreadBumpBps: 350,
    liquidityHaircutPct: 0.4,
    cryptoFundingAprDelta: -1.5,
  };

  it('multiplies spot params by (1 + spotShockPct)', () => {
    const out = applyShockToParams({ S: 100 }, shock, 'BLACK_SCHOLES');
    expect(out.S).toBeCloseTo(70, 10);
  });

  it('multiplies vol params by (1 + volatilityRelativePct)', () => {
    const out = applyShockToParams({ sigma: 0.2 }, shock, 'BLACK_SCHOLES');
    expect(out.sigma).toBeCloseTo(0.2 * 3.8, 10);
  });

  it('adds rate bump in decimal units', () => {
    const out = applyShockToParams({ r: 0.05 }, shock, 'BLACK_SCHOLES');
    expect(out.r).toBeCloseTo(0.05 + 0.03, 10);
  });

  it('adds credit spread bump in decimal units', () => {
    const out = applyShockToParams({ creditSpread: 0.02 }, shock, 'GENERIC_MODEL');
    expect(out.creditSpread).toBeCloseTo(0.02 + 0.035, 10);
  });

  it('applies the liquidity haircut as a multiplier', () => {
    const out = applyShockToParams({ spread: 0.01 }, shock, 'GENERIC_MODEL');
    expect(out.spread).toBeCloseTo(0.014, 10);
  });

  it('adds the crypto funding APR delta', () => {
    const out = applyShockToParams({ fundingRate: -0.1 }, shock, 'GENERIC_MODEL');
    expect(out.fundingRate).toBeCloseTo(-1.6, 10);
  });

  it('leaves unmapped keys untouched', () => {
    const out = applyShockToParams({ unrelated: 42 }, shock, 'BLACK_SCHOLES');
    expect(out).toEqual({ unrelated: 42 });
  });

  it('skips non-finite values instead of producing NaN', () => {
    const out = applyShockToParams({ S: NaN, sigma: Infinity, r: 0.05 }, shock, 'BLACK_SCHOLES');
    expect(out.S).toBeNaN();
    expect(out.sigma).toBe(Infinity);
    expect(out.r).toBeCloseTo(0.08, 10);
  });

  it('first matching axis wins (spot beats rate for CAPM riskFreeRate)', () => {
    const out = applyShockToParams({ riskFreeRate: 0.04 }, shock, 'CAPM');
    expect(out.riskFreeRate).toBeCloseTo(0.04 * 0.7, 10);
  });

  it('does not mutate the input params', () => {
    const input = { S0: 100, sigma: 0.2 };
    applyShockToParams(input, shock, 'BLACK_SCHOLES');
    expect(input).toEqual({ S0: 100, sigma: 0.2 });
  });
});

describe('stressEngine: liquidity status', () => {
  it('maps haircut thresholds to statuses', () => {
    expect(assessLiquidityStatus(0)).toBe('PASS');
    expect(assessLiquidityStatus(0.149)).toBe('PASS');
    expect(assessLiquidityStatus(0.15)).toBe('MARGIN_WARNING');
    expect(assessLiquidityStatus(0.349)).toBe('MARGIN_WARNING');
    expect(assessLiquidityStatus(0.35)).toBe('LIQUIDATION_RISK');
    expect(assessLiquidityStatus(1)).toBe('LIQUIDATION_RISK');
  });

  it('has a color for every status', () => {
    expect(Object.keys(LIQUIDITY_STATUS_COLORS).sort()).toEqual([
      'LIQUIDATION_RISK',
      'MARGIN_WARNING',
      'PASS',
    ]);
    for (const c of Object.values(LIQUIDITY_STATUS_COLORS)) {
      expect(c).toMatch(/^#[0-9a-f]{6}$/);
    }
  });
});

describe('stressEngine: custom scenario storage', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('returns [] when storage is empty', () => {
    stubLocalStorage();
    expect(loadCustomScenarios()).toEqual([]);
  });

  it('saves and loads a custom scenario', () => {
    stubLocalStorage();
    saveCustomScenario(makePreset('my_scenario'));
    const loaded = loadCustomScenarios();
    expect(loaded).toHaveLength(1);
    expect(loaded[0].id).toBe('my_scenario');
  });

  it('updates in place when saving a duplicate id', () => {
    stubLocalStorage();
    saveCustomScenario(makePreset('dup'));
    saveCustomScenario({ ...makePreset('dup'), name: 'renamed' });
    const loaded = loadCustomScenarios();
    expect(loaded).toHaveLength(1);
    expect(loaded[0].name).toBe('renamed');
  });

  it('deletes by id', () => {
    stubLocalStorage();
    saveCustomScenario(makePreset('a'));
    saveCustomScenario(makePreset('b'));
    deleteCustomScenario('a');
    expect(loadCustomScenarios().map((s) => s.id)).toEqual(['b']);
  });

  it('returns [] on corrupted JSON', () => {
    stubLocalStorage({ qnt_custom_stress_scenarios: 'not-json{' });
    expect(loadCustomScenarios()).toEqual([]);
  });
});
