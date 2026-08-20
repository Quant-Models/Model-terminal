// ============================================================================
// Global Scenario & Stress Testing Engine
//
// Unified factor shock vector architecture for projecting multi-factor macro
// and market shocks across all active models simultaneously. Transforms
// high-level factor vectors into individual model input adjustments.
// ============================================================================

// ── Global Shock Vector ──────────────────────────────────────────────────────

export interface GlobalShockVector {
  spotShockPct: number;
  volatilityRelativePct: number;
  rateBumpBps: number;
  creditSpreadBumpBps: number;
  liquidityHaircutPct: number;
  cryptoFundingAprDelta: number;
  customMetadata?: Record<string, unknown>;
}

export function zeroShockVector(): GlobalShockVector {
  return {
    spotShockPct: 0,
    volatilityRelativePct: 0,
    rateBumpBps: 0,
    creditSpreadBumpBps: 0,
    liquidityHaircutPct: 0,
    cryptoFundingAprDelta: 0,
  };
}

// ── Scenario Presets ─────────────────────────────────────────────────────────

export type ScenarioId =
  | 'crisis_2008'
  | 'covid_crash'
  | 'volatility_spike'
  | 'rate_shock'
  | 'liquidity_freeze'
  | 'credit_spread_widening'
  | 'crypto_funding_dislocation'
  | 'climate_transition';

export interface ScenarioPreset {
  id: ScenarioId;
  name: string;
  shortLabel: string;
  assetClassFocus: string;
  description: string;
  shock: GlobalShockVector;
  color: string;
}

export const SCENARIO_PRESETS: ScenarioPreset[] = [
  {
    id: 'crisis_2008',
    name: '2008 Financial Crisis',
    shortLabel: 'GFC 2008',
    assetClassFocus: 'Equities, Credit, Rates',
    description: 'Systemic banking collapse. Equity spot crashes, volatility explodes, yield curve flattens, credit spreads blow out.',
    shock: {
      spotShockPct: -0.45,
      volatilityRelativePct: 2.80,
      rateBumpBps: -200,
      creditSpreadBumpBps: 450,
      liquidityHaircutPct: 0.20,
      cryptoFundingAprDelta: 0,
    },
    color: '#ef4444',
  },
  {
    id: 'covid_crash',
    name: 'COVID-19 Flash Crash',
    shortLabel: 'COVID',
    assetClassFocus: 'Equities, Commodities',
    description: 'Rapid vol-of-vol increase, bid-ask spread expansion, short-term skew steepening. Fastest 30% decline in history.',
    shock: {
      spotShockPct: -0.30,
      volatilityRelativePct: 3.50,
      rateBumpBps: 0,
      creditSpreadBumpBps: 200,
      liquidityHaircutPct: 0.25,
      cryptoFundingAprDelta: 0,
    },
    color: '#f97316',
  },
  {
    id: 'volatility_spike',
    name: 'Volatility Spike (Volmageddon)',
    shortLabel: 'VOL SPIKE',
    assetClassFocus: 'Derivatives, Vol Surfaces',
    description: 'Direct bump to implicit vol surface. Heston v0 jump, SABR alpha doubling, deep OTM put pricing surge.',
    shock: {
      spotShockPct: -0.10,
      volatilityRelativePct: 4.00,
      rateBumpBps: 0,
      creditSpreadBumpBps: 50,
      liquidityHaircutPct: 0.10,
      cryptoFundingAprDelta: 0,
    },
    color: '#a855f7',
  },
  {
    id: 'rate_shock',
    name: 'Central Bank Rate Shock',
    shortLabel: 'RATE +300',
    assetClassFocus: 'Fixed Income, Rates, FX',
    description: 'Parallel rate shift +300bps with curve inversion. Hull-White short rate shift, bond duration loss.',
    shock: {
      spotShockPct: -0.05,
      volatilityRelativePct: 0.50,
      rateBumpBps: 300,
      creditSpreadBumpBps: 75,
      liquidityHaircutPct: 0.05,
      cryptoFundingAprDelta: 0,
    },
    color: '#3b82f6',
  },
  {
    id: 'liquidity_freeze',
    name: 'Liquidity Freeze',
    shortLabel: 'LIQ FREEZE',
    assetClassFocus: 'All Asset Classes',
    description: 'Bid-ask spread overlay, execution slippage penalty. 40% liquidity haircut applied to final model PV.',
    shock: {
      spotShockPct: -0.08,
      volatilityRelativePct: 1.00,
      rateBumpBps: 50,
      creditSpreadBumpBps: 150,
      liquidityHaircutPct: 0.40,
      cryptoFundingAprDelta: 0,
    },
    color: '#eab308',
  },
  {
    id: 'credit_spread_widening',
    name: 'Credit Spread Widening',
    shortLabel: 'CREDIT +350',
    assetClassFocus: 'High-Yield, Corporate Debt',
    description: 'Credit spread blowout +350bps, recovery rate drop. Merton model asset value threshold shift.',
    shock: {
      spotShockPct: -0.12,
      volatilityRelativePct: 0.80,
      rateBumpBps: 25,
      creditSpreadBumpBps: 350,
      liquidityHaircutPct: 0.15,
      cryptoFundingAprDelta: 0,
    },
    color: '#dc2626',
  },
  {
    id: 'crypto_funding_dislocation',
    name: 'Crypto Funding Dislocation',
    shortLabel: 'CRYPTO -150%',
    assetClassFocus: 'Crypto Derivatives, Perps',
    description: 'Perpetual futures funding rate flip to -150% APR, basis trade unwind loss, forced liquidation cascade.',
    shock: {
      spotShockPct: -0.25,
      volatilityRelativePct: 2.00,
      rateBumpBps: 0,
      creditSpreadBumpBps: 0,
      liquidityHaircutPct: 0.30,
      cryptoFundingAprDelta: -1.50,
    },
    color: '#f59e0b',
  },
  {
    id: 'climate_transition',
    name: 'Climate Transition Shock',
    shortLabel: 'CLIMATE',
    assetClassFocus: 'Energy, ESG, Commodities',
    description: 'Structural cash flow penalty -25%, volatility increase +60%. Long-term variance rate shift in jump-diffusion models.',
    shock: {
      spotShockPct: -0.25,
      volatilityRelativePct: 0.60,
      rateBumpBps: 50,
      creditSpreadBumpBps: 100,
      liquidityHaircutPct: 0.10,
      cryptoFundingAprDelta: 0,
    },
    color: '#22c55e',
  },
];

export function getScenarioPreset(id: ScenarioId): ScenarioPreset | undefined {
  return SCENARIO_PRESETS.find((p) => p.id === id);
}

// ── Model Parameter Stress Mapping ───────────────────────────────────────────

export interface StressMapping {
  /** Parameter key patterns that receive spot shock (multiplied by 1 + spotShockPct) */
  spotParams: string[];
  /** Parameter key patterns that receive volatility multiplier */
  volParams: string[];
  /** Parameter key patterns that receive rate bump (divided by 10000 and added) */
  rateParams: string[];
  /** Parameter key patterns that receive credit spread bump */
  creditParams: string[];
  /** Parameter key patterns that receive liquidity haircut */
  liquidityParams: string[];
  /** Parameter key patterns for crypto funding */
  cryptoParams: string[];
}

/** Default mapping for generic financial models */
const GENERIC_MAPPING: StressMapping = {
  spotParams: ['S', 'S0', 'spot', 'price', 'P0', 'V0', 'assetValue', 'stockPrice'],
  volParams: ['sigma', 'vol', 'volatility', 'v0', 'theta_v', 'alpha', 'nu'],
  rateParams: ['r', 'r0', 'rate', 'yield', 'shortRate', 'meanReversion'],
  creditParams: ['creditSpread', 'recoveryRate', 'lgd', 'pd'],
  liquidityParams: ['spread', 'bidAsk'],
  cryptoParams: ['fundingRate', 'basis', 'perpPremium'],
};

/** Model-specific overrides for fine-grained control */
const MODEL_OVERRIDES: Partial<Record<string, Partial<StressMapping>>> = {
  BLACK_SCHOLES: {
    spotParams: ['S', 'K'],
    volParams: ['sigma'],
    rateParams: ['r'],
  },
  HESTON: {
    spotParams: ['S0', 'K'],
    volParams: ['v0', 'theta', 'sigma_v', 'xi'],
    rateParams: ['r'],
  },
  HESTON_NANDI: {
    spotParams: ['S', 'K'],
    volParams: ['alpha', 'beta', 'gamma', 'omega'],
    rateParams: ['r'],
  },
  SABR: {
    spotParams: ['F', 'K'],
    volParams: ['alpha', 'nu', 'beta'],
    rateParams: [],
  },
  HULL_WHITE: {
    spotParams: [],
    volParams: ['sigma'],
    rateParams: ['r0', 'a', 'theta'],
  },
  HULL_WHITE_1F: {
    spotParams: [],
    volParams: ['sigma'],
    rateParams: ['r0', 'a', 'theta'],
  },
  BLACK_KARASINSKI: {
    spotParams: [],
    volParams: ['sigma'],
    rateParams: ['r0', 'a', 'b'],
  },
  LMM: {
    spotParams: [],
    volParams: ['sigma'],
    rateParams: ['r0'],
  },
  MERTON_CREDIT: {
    spotParams: ['V0', 'D'],
    volParams: ['sigma_V', 'sigma'],
    rateParams: ['r'],
    creditParams: ['recoveryRate'],
  },
  PERPETUAL_FUNDING: {
    spotParams: ['spotPrice'],
    volParams: ['volatility'],
    rateParams: ['riskFreeRate'],
    cryptoParams: ['fundingRate', 'basis'],
  },
  CPMM: {
    spotParams: ['priceA', 'priceB', 'reserveA', 'reserveB'],
    volParams: [],
    rateParams: ['feeRate'],
  },
  GARCH: {
    spotParams: [],
    volParams: ['omega', 'alpha', 'beta'],
    rateParams: [],
  },
  CAPM: {
    spotParams: ['marketReturn', 'riskFreeRate'],
    volParams: ['beta'],
    rateParams: ['riskFreeRate'],
  },
  NELSON_SIEGEL: {
    spotParams: [],
    volParams: [],
    rateParams: ['beta0', 'beta1', 'beta2', 'tau'],
  },
  BLACK_CAP_FLOOR: {
    spotParams: [],
    volParams: ['volatility', 'sigma'],
    rateParams: ['forwardRate', 'strike'],
  },
  CRACK_SPREAD: {
    spotParams: ['crudePrice', 'gasolinePrice', 'heatingOilPrice'],
    volParams: ['volatility'],
    rateParams: ['riskFreeRate'],
  },
  SPARK_SPREAD: {
    spotParams: ['gasPrice', 'electricityPrice'],
    volParams: ['volatility'],
    rateParams: ['riskFreeRate'],
  },
  GIBSON_SCHWARTZ: {
    spotParams: ['S', 'E'],
    volParams: ['sigma_S', 'sigma_E', 'kappa'],
    rateParams: ['r'],
  },
  OU_PROCESS: {
    spotParams: ['x0'],
    volParams: ['sigma', 'theta'],
    rateParams: ['kappa', 'mu'],
  },
  OU_JUMP: {
    spotParams: ['x0'],
    volParams: ['sigma', 'jumpIntensity', 'jumpMean', 'jumpStd'],
    rateParams: ['kappa', 'mu'],
  },
};

export function getStressMapping(modelId: string): StressMapping {
  const overrides = MODEL_OVERRIDES[modelId] ?? {};
  return {
    spotParams: overrides.spotParams ?? GENERIC_MAPPING.spotParams,
    volParams: overrides.volParams ?? GENERIC_MAPPING.volParams,
    rateParams: overrides.rateParams ?? GENERIC_MAPPING.rateParams,
    creditParams: overrides.creditParams ?? GENERIC_MAPPING.creditParams,
    liquidityParams: overrides.liquidityParams ?? GENERIC_MAPPING.liquidityParams,
    cryptoParams: overrides.cryptoParams ?? GENERIC_MAPPING.cryptoParams,
  };
}

// ── Apply Shock to Parameters ────────────────────────────────────────────────

export function applyShockToParams(
  baseParams: Record<string, number>,
  shock: GlobalShockVector,
  modelId: string,
): Record<string, number> {
  const mapping = getStressMapping(modelId);
  const stressed: Record<string, number> = { ...baseParams };

  for (const key of Object.keys(stressed)) {
    const val = stressed[key];
    if (typeof val !== 'number' || !isFinite(val)) continue;

    if (mapping.spotParams.includes(key)) {
      stressed[key] = val * (1 + shock.spotShockPct);
    } else if (mapping.volParams.includes(key)) {
      stressed[key] = val * (1 + shock.volatilityRelativePct);
    } else if (mapping.rateParams.includes(key)) {
      stressed[key] = val + shock.rateBumpBps / 10000;
    } else if (mapping.creditParams.includes(key)) {
      stressed[key] = val + shock.creditSpreadBumpBps / 10000;
    } else if (mapping.liquidityParams.includes(key)) {
      stressed[key] = val * (1 + shock.liquidityHaircutPct);
    } else if (mapping.cryptoParams.includes(key)) {
      stressed[key] = val + shock.cryptoFundingAprDelta;
    }
  }

  return stressed;
}

// ── Stress Comparison Output ─────────────────────────────────────────────────

export interface StressComparison<TOutput = Record<string, unknown>> {
  baselineInputs: Record<string, number>;
  stressedInputs: Record<string, number>;
  baselineOutput: TOutput;
  stressedOutput: TOutput;
  deltaPnl: number;
  deltaPnlPct: number;
}

export function computeStressComparison<TOutput>(
  baselineInputs: Record<string, number>,
  baselineOutput: TOutput,
  modelId: string,
  shock: GlobalShockVector,
  extractValue: (output: TOutput) => number,
): StressComparison<TOutput> {
  const stressedInputs = applyShockToParams(baselineInputs, shock, modelId);

  return {
    baselineInputs,
    stressedInputs,
    baselineOutput,
    stressedOutput: baselineOutput,
    deltaPnl: 0,
    deltaPnlPct: 0,
  };
}

// ── Liquidity Haircut Warning ────────────────────────────────────────────────

export type LiquidityStatus = 'PASS' | 'MARGIN_WARNING' | 'LIQUIDATION_RISK';

export function assessLiquidityStatus(haircutPct: number): LiquidityStatus {
  if (haircutPct >= 0.35) return 'LIQUIDATION_RISK';
  if (haircutPct >= 0.15) return 'MARGIN_WARNING';
  return 'PASS';
}

export const LIQUIDITY_STATUS_COLORS: Record<LiquidityStatus, string> = {
  PASS: '#22c55e',
  MARGIN_WARNING: '#f59e0b',
  LIQUIDATION_RISK: '#ef4444',
};

// ── Custom Scenario Storage ──────────────────────────────────────────────────

const CUSTOM_SCENARIOS_KEY = 'qnt_custom_stress_scenarios';

export function loadCustomScenarios(): ScenarioPreset[] {
  try {
    const raw = localStorage.getItem(CUSTOM_SCENARIOS_KEY);
    if (!raw) return [];
    return JSON.parse(raw) as ScenarioPreset[];
  } catch {
    return [];
  }
}

export function saveCustomScenario(scenario: ScenarioPreset): void {
  const existing = loadCustomScenarios();
  const idx = existing.findIndex((s) => s.id === scenario.id);
  if (idx >= 0) {
    existing[idx] = scenario;
  } else {
    existing.push(scenario);
  }
  localStorage.setItem(CUSTOM_SCENARIOS_KEY, JSON.stringify(existing));
}

export function deleteCustomScenario(id: string): void {
  const existing = loadCustomScenarios().filter((s) => s.id !== id);
  localStorage.setItem(CUSTOM_SCENARIOS_KEY, JSON.stringify(existing));
}
