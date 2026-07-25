// ============================================================================
// Stress Testing Engine — Historical Scenarios, Cross-Model Contagion,
// Sensitivity Analysis, Reverse Stress Testing Framework
// ============================================================================

// ── Historical Crisis Scenarios ──────────────────────────────────────────────

export interface CrisisScenario {
  id: string;
  name: string;
  date: string;
  equityShock: number;
  volatilityMultiplier: number;
  correlationShock: number;
  creditSpreadBps: number;
  rateShockBps: number;
  gdpImpact: number;
  duration: number;
  description: string;
  affectedSectors: string[];
}

export const HISTORICAL_SCENARIOS: CrisisScenario[] = [
  {
    id: 'LEHMAN_2008',
    name: 'Lehman Brothers / GFC',
    date: 'September 2008',
    equityShock: -0.45,
    volatilityMultiplier: 3.2,
    correlationShock: 0.85,
    creditSpreadBps: 450,
    rateShockBps: -500,
    gdpImpact: -0.043,
    duration: 18,
    description: 'Systemic banking collapse triggered by Lehman Brothers bankruptcy. Interbank markets froze, credit spreads exploded, and global equity markets lost ~45%.',
    affectedSectors: ['Financials', 'Real Estate', 'Consumer Discretionary', 'Industrials'],
  },
  {
    id: 'COVID_2020',
    name: 'COVID-19 Pandemic Crash',
    date: 'March 2020',
    equityShock: -0.34,
    volatilityMultiplier: 4.5,
    correlationShock: 0.90,
    creditSpreadBps: 350,
    rateShockBps: -150,
    gdpImpact: -0.085,
    duration: 3,
    description: 'Fastest 30% decline in history. VIX reached 82.69. Global supply chain disruption with unprecedented simultaneous demand and supply shock.',
    affectedSectors: ['Airlines', 'Hospitality', 'Energy', 'Retail', 'Healthcare'],
  },
  {
    id: 'LTCM_1998',
    name: 'LTCM / Russian Default',
    date: 'August 1998',
    equityShock: -0.20,
    volatilityMultiplier: 2.8,
    correlationShock: 0.75,
    creditSpreadBps: 300,
    rateShockBps: -100,
    gdpImpact: -0.012,
    duration: 6,
    description: 'Russian sovereign default triggered global liquidity crisis. LTCM collapse demonstrated extreme leverage and correlation risk in fixed-income arbitrage.',
    affectedSectors: ['Fixed Income', 'Emerging Markets', 'Hedge Funds', 'Banking'],
  },
  {
    id: 'SVB_2023',
    name: 'SVB / Regional Banking Crisis',
    date: 'March 2023',
    equityShock: -0.35,
    volatilityMultiplier: 2.5,
    correlationShock: 0.65,
    creditSpreadBps: 200,
    rateShockBps: 450,
    gdpImpact: -0.008,
    duration: 4,
    description: 'Rapid rate hikes caused unrealized losses on bank securities portfolios. SVB and Signature Bank failed. Deposit flight to large banks.',
    affectedSectors: ['Regional Banks', 'Technology', 'Real Estate', 'Crypto'],
  },
  {
    id: 'EUROCRISIS_2011',
    name: 'European Sovereign Debt Crisis',
    date: 'August 2011',
    equityShock: -0.30,
    volatilityMultiplier: 2.4,
    correlationShock: 0.70,
    creditSpreadBps: 600,
    rateShockBps: -50,
    gdpImpact: -0.018,
    duration: 24,
    description: 'Sovereign debt concerns in Greece, Ireland, Portugal, Spain, and Italy threatened Eurozone breakup. Banking contagion through sovereign-bank doom loop.',
    affectedSectors: ['European Banks', 'Sovereign Bonds', 'Insurance', 'Utilities'],
  },
  {
    id: 'DOTCOM_2000',
    name: 'Dot-com Bubble Collapse',
    date: 'March 2000',
    equityShock: -0.40,
    volatilityMultiplier: 2.0,
    correlationShock: 0.55,
    creditSpreadBps: 150,
    rateShockBps: 100,
    gdpImpact: -0.005,
    duration: 30,
    description: ' NASDAQ lost 78% over 30 months. Technology sector valuations collapsed from extreme overpricing. Mild broader economic impact.',
    affectedSectors: ['Technology', 'Telecommunications', 'Media', 'Venture Capital'],
  },
];

// ── Scenario Application ─────────────────────────────────────────────────────

export interface StressedParams {
  equityShock: number;
  volatilityMultiplier: number;
  correlationMultiplier: number;
  creditSpreadAdd: number;
  rateShock: number;
  scenarioName: string;
}

export function applyScenario(
  baseParams: {
    equity: number[];
    volatility: number;
    correlation: number;
    creditSpread: number;
    rate: number;
  },
  scenario: CrisisScenario,
): StressedParams & typeof baseParams {
  return {
    equity: baseParams.equity.map(e => e * (1 + scenario.equityShock)),
    volatility: baseParams.volatility * scenario.volatilityMultiplier,
    correlation: Math.min(0.99, baseParams.correlation * scenario.correlationShock),
    creditSpread: baseParams.creditSpread + scenario.creditSpreadBps / 10000,
    rate: Math.max(0, baseParams.rate + scenario.rateShockBps / 10000),
    equityShock: scenario.equityShock,
    volatilityMultiplier: scenario.volatilityMultiplier,
    correlationMultiplier: scenario.correlationShock,
    creditSpreadAdd: scenario.creditSpreadBps / 10000,
    rateShock: scenario.rateShockBps / 10000,
    scenarioName: scenario.id,
  };
}

// ── Cross-Model Contagion Chain ──────────────────────────────────────────────

export interface CrossModelResult {
  sriskSpike: number;
  covarAmplification: number;
  cascadeAmplification: number;
  climateSpillover: number;
  totalSystemicAmplification: number;
  chainLinks: {
    from: string;
    to: string;
    amplificationFactor: number;
    mechanism: string;
  }[];
}

export function crossModelContagion(
  sriskAggregate: number,
  sriskThreshold: number,
  avgDeltaCoVaR: number,
  baselineCascadePct: number,
  climateCVaR: number,
): CrossModelResult {
  // SRISK spike → amplifies CoVaR
  const sriskSpike = sriskThreshold > 0 ? sriskAggregate / sriskThreshold : 0;
  const covarAmplification = 1 + 0.3 * Math.log(1 + sriskSpike);

  // CoVaR amplification → increases cascade probability
  const cascadeAmplification = 1 + 0.5 * Math.abs(avgDeltaCoVaR) * covarAmplification;

  // Climate CVaR → additional stress on all models
  const climateSpillover = 1 + 0.2 * climateCVaR;

  const totalSystemicAmplification = covarAmplification * cascadeAmplification * climateSpillover;

  const chainLinks = [
    {
      from: 'SRISK',
      to: 'CoVaR',
      amplificationFactor: covarAmplification,
      mechanism: 'Capital shortfall increases tail interdependence',
    },
    {
      from: 'CoVaR',
      to: 'Network Contagion',
      amplificationFactor: cascadeAmplification,
      mechanism: 'Higher ΔCoVaR increases default cascade probability',
    },
    {
      from: 'CVaR-Climate',
      to: 'SRISK + CoVaR',
      amplificationFactor: climateSpillover,
      mechanism: 'Climate transition shocks amplify all systemic risk channels',
    },
  ];

  return {
    sriskSpike,
    covarAmplification,
    cascadeAmplification,
    climateSpillover,
    totalSystemicAmplification,
    chainLinks,
  };
}

// ── Sensitivity Tornado ──────────────────────────────────────────────────────

export interface TornadoResult {
  parameter: string;
  lowValue: number;
  highValue: number;
  baseValue: number;
  lowOutput: number;
  highOutput: number;
  swing: number;
}

export function sensitivityTornado(
  baseParams: Record<string, number>,
  paramRanges: Record<string, { low: number; high: number; base: number }>,
  modelFn: (params: Record<string, number>) => number,
): TornadoResult[] {
  const baseOutput = modelFn(baseParams);
  const results: TornadoResult[] = [];

  for (const [param, range] of Object.entries(paramRanges)) {
    const lowParams = { ...baseParams, [param]: range.low };
    const highParams = { ...baseParams, [param]: range.high };

    const lowOutput = modelFn(lowParams);
    const highOutput = modelFn(highParams);
    const swing = Math.abs(highOutput - lowOutput);

    results.push({
      parameter: param,
      lowValue: range.low,
      highValue: range.high,
      baseValue: range.base,
      lowOutput,
      highOutput,
      swing,
    });
  }

  results.sort((a, b) => b.swing - a.swing);
  return results;
}

// ── Stress Test Report ───────────────────────────────────────────────────────

export interface StressTestReport {
  scenario: CrisisScenario;
  preStress: {
    sriskTotal: number;
    avgDeltaCoVaR: number;
    cascadePct: number;
    climateVaR: number;
  };
  postStress: {
    sriskTotal: number;
    avgDeltaCoVaR: number;
    cascadePct: number;
    climateVaR: number;
  };
  deltas: {
    sriskChange: number;
    covarChange: number;
    cascadeChange: number;
    climateChange: number;
  };
  severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'EXTREME';
}

export function generateStressReport(
  scenario: CrisisScenario,
  preStress: StressTestReport['preStress'],
  postStress: StressTestReport['postStress'],
): StressTestReport {
  const deltas = {
    sriskChange: preStress.sriskTotal > 0 ? (postStress.sriskTotal - preStress.sriskTotal) / preStress.sriskTotal : 0,
    covarChange: preStress.avgDeltaCoVaR !== 0 ? (postStress.avgDeltaCoVaR - preStress.avgDeltaCoVaR) / Math.abs(preStress.avgDeltaCoVaR) : 0,
    cascadeChange: preStress.cascadePct > 0 ? (postStress.cascadePct - preStress.cascadePct) / preStress.cascadePct : 0,
    climateChange: preStress.climateVaR > 0 ? (postStress.climateVaR - preStress.climateVaR) / preStress.climateVaR : 0,
  };

  const maxChange = Math.max(
    Math.abs(deltas.sriskChange),
    Math.abs(deltas.covarChange),
    Math.abs(deltas.cascadeChange),
  );

  let severity: StressTestReport['severity'] = 'LOW';
  if (maxChange > 2.0) severity = 'EXTREME';
  else if (maxChange > 1.0) severity = 'HIGH';
  else if (maxChange > 0.3) severity = 'MEDIUM';

  return {
    scenario,
    preStress,
    postStress,
    deltas,
    severity,
  };
}
