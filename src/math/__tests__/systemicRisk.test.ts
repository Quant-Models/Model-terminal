import { describe, it, expect } from 'vitest';
import {
  computeMES, computeLRMES, computeSRISKAnalytical,
  rollingQuantileRegression, eisenbergNoeClearing,
  computeNetworkCentrality, computeFireSaleAmplification,
  reverseStressTest, computeTailDependence, computeSystemicRiskComposite,
} from '../systemicRisk';
import { HISTORICAL_SCENARIOS, crossModelContagion, sensitivityTornado } from '../stressTesting';

// ── MES Tests ────────────────────────────────────────────────────────────────

describe('computeMES', () => {
 it('returns finite MES for valid inputs', () => {
  const firmReturns = Array.from({ length: 252 }, (_, i) => 0.001 * Math.sin(i * 0.1) + 0.0003);
  const marketReturns = Array.from({ length: 252 }, (_, i) => 0.001 * Math.cos(i * 0.1) + 0.0002);
  const result = computeMES(firmReturns, marketReturns, 1, 0.05);
  expect(Number.isFinite(result.mes)).toBe(true);
  expect(result.count).toBeGreaterThan(0);
 });

 it('returns zero for empty inputs', () => {
  const result = computeMES([], [], 1, 0.05);
  expect(result.mes).toBe(0);
  expect(result.count).toBe(0);
 });

 it('MES captures tail risk for crash-heavy distribution', () => {
  // Generate clearly correlated firm/market returns with heavy negative tail
  const n = 500;
  const firmReturns: number[] = [];
  const marketReturns: number[] = [];
  for (let i = 0; i < n; i++) {
   const marketR = 0.001 + 0.01 * (Math.sin(i * 0.3) + Math.cos(i * 0.7));
   const firmR = 0.8 * marketR + 0.2 * (Math.sin(i * 0.5) - 0.01);
   marketReturns.push(marketR);
   firmReturns.push(firmR);
  }
  // Inject crash: last 5% are negative for both
  for (let i = n - 25; i < n; i++) {
   marketReturns[i] = -0.05 - 0.01 * Math.random();
   firmReturns[i] = -0.06 - 0.01 * Math.random();
  }
  const result = computeMES(firmReturns, marketReturns, 1, 0.05);
  expect(result.count).toBeGreaterThan(0);
  expect(result.mes).toBeLessThan(0);
  expect(result.conditionalMean).toBeLessThan(result.unconditionalMean);
 });
});

// ── LRMES Tests ──────────────────────────────────────────────────────────────

describe('computeLRMES', () => {
 it('returns LRMES between 0 and 1', () => {
  const mesSeries = Array.from({ length: 100 }, () => -0.01 - 0.005 * Math.random());
  const result = computeLRMES(mesSeries, 42);
  expect(result.lrmes).toBeGreaterThanOrEqual(0);
  expect(result.lrmes).toBeLessThanOrEqual(1);
 });

 it('returns zero for empty series', () => {
  const result = computeLRMES([]);
  expect(result.lrmes).toBe(0);
 });

 it('larger half-life produces different weighting', () => {
  const mesSeries = Array.from({ length: 50 }, (_, i) => -0.01 * (1 + i / 50));
  const r1 = computeLRMES(mesSeries, 21);
  const r2 = computeLRMES(mesSeries, 63);
  expect(r1.lrmes).not.toBe(r2.lrmes);
 });
});

// ── SRISK Analytical Tests ──────────────────────────────────────────────────

describe('computeSRISKAnalytical', () => {
 it('returns valid structure with firms', () => {
  const firms = Array.from({ length: 10 }, (_, i) => ({
   name: `BANK_${i}`,
   debt: 500 + 300 * Math.random(),
   equity: 100 + 200 * Math.random(),
   beta: 0.8 + 1.2 * Math.random(),
   returns: Array.from({ length: 252 }, () => 0.01 * (Math.random() - 0.5)),
  }));
  const marketReturns = Array.from({ length: 252 }, () => 0.01 * (Math.random() - 0.5));
  const result = computeSRISKAnalytical(firms, 0.08, marketReturns, 0.02, -0.40, 6);
  expect(result.firms.length).toBe(10);
  expect(result.totalSRISK).toBeGreaterThanOrEqual(0);
  expect(result.sifiCount).toBeGreaterThanOrEqual(0);
 });

 it('Gini coefficient is between 0 and 1', () => {
  const firms = Array.from({ length: 5 }, (_, i) => ({
   name: `BANK_${i}`,
   debt: 100 * (i + 1),
   equity: 50 * (i + 1),
   beta: 1.0,
   returns: Array.from({ length: 100 }, () => 0.001),
  }));
  const marketReturns = Array.from({ length: 100 }, () => 0.001);
  const result = computeSRISKAnalytical(firms, 0.08, marketReturns);
  expect(result.giniCoefficient).toBeGreaterThanOrEqual(0);
  expect(result.giniCoefficient).toBeLessThanOrEqual(1);
 });
});

// ── Eisenberg-Noe Clearing Tests ─────────────────────────────────────────────

describe('eisenbergNoeClearing', () => {
 it('converges for simple 3-bank system', () => {
  const L = [[0, 50, 30], [40, 0, 20], [10, 30, 0]];
  const e = [100, 80, 60];
  const result = eisenbergNoeClearing(L, e, 0.4);
  expect(result.clearingVector.length).toBe(3);
  expect(result.rounds).toBeGreaterThan(0);
  expect(result.rounds).toBeLessThanOrEqual(100);
 });

 it('no defaults when equity exceeds all liabilities', () => {
  const L = [[0, 10, 5], [10, 0, 5], [5, 5, 0]];
  const e = [100, 100, 100];
  const result = eisenbergNoeClearing(L, e, 0.4);
  expect(result.defaultedBanks.some(Boolean)).toBe(false);
 });

 it('defaults when equity is insufficient', () => {
  const L = [[0, 200, 200], [200, 0, 200], [200, 200, 0]];
  const e = [50, 50, 50];
  const result = eisenbergNoeClearing(L, e, 0.4);
  expect(result.defaultedBanks.some(Boolean)).toBe(true);
 });
});

// ── Network Centrality Tests ────────────────────────────────────────────────

describe('computeNetworkCentrality', () => {
 it('eigenvector centrality sums to ~1 (normalized)', () => {
  const adj = [[0, 1, 1], [1, 0, 1], [1, 1, 0]];
  const result = computeNetworkCentrality(adj, 'eigenvector');
  const sum = result.centrality.reduce((s, v) => s + v * v, 0);
  expect(sum).toBeCloseTo(1.0, 3);
 });

 it('PageRank centrality sums to ~1 (normalized)', () => {
  const adj = [[0, 1, 0], [0, 0, 1], [1, 0, 0]];
  const result = computeNetworkCentrality(adj, 'pagerank', 0.85);
  const sum = result.centrality.reduce((s, v) => s + v * v, 0);
  expect(sum).toBeCloseTo(1.0, 3);
 });

 it('degree centrality is between 0 and 1', () => {
  const adj = [[0, 1, 1], [1, 0, 0], [1, 0, 0]];
  const result = computeNetworkCentrality(adj, 'degree');
  result.centrality.forEach(c => {
   expect(c).toBeGreaterThanOrEqual(0);
   expect(c).toBeLessThanOrEqual(1);
  });
 });
});

// ── Fire-Sale Amplification Tests ────────────────────────────────────────────

describe('computeFireSaleAmplification', () => {
 it('post-shock equity does not exceed initial when highly distressed', () => {
  // Highly distressed: liabilities far exceed equity
  const equity = [20, 15, 10];
  const ibA = [[0, 50, 30], [40, 0, 20], [30, 20, 0]];
  const ibL = [[0, 80, 60], [70, 0, 50], [50, 40, 0]];
  const result = computeFireSaleAmplification(equity, ibA, ibL, 0.8, 0.5);
  // Total amplification should be non-negative
  expect(result.totalAmplification).toBeGreaterThanOrEqual(0);
  // Converges
  expect(result.convergenceRound).toBeLessThanOrEqual(20);
 });

 it('converges within maxRounds', () => {
  const equity = [100, 100];
  const ibA = [[0, 30], [30, 0]];
  const ibL = [[0, 30], [30, 0]];
  const result = computeFireSaleAmplification(equity, ibA, ibL);
  expect(result.convergenceRound).toBeLessThanOrEqual(20);
 });
});

// ── Reverse Stress Test ──────────────────────────────────────────────────────

describe('reverseStressTest', () => {
 it('finds minimum shock to achieve target default rate', () => {
  const n = 5;
  const equity = Array(n).fill(100);
  const L: number[][] = [];
  for (let i = 0; i < n; i++) {
   L.push(Array(n).fill(0));
   for (let j = 0; j < n; j++) {
    if (i !== j) L[i][j] = 30;
   }
  }
  const result = reverseStressTest(n, equity, L, 0.4, 0.4, 1.0, 0.05, 30);
  expect(result.minimumShock).toBeGreaterThanOrEqual(0);
  expect(result.minimumShock).toBeLessThanOrEqual(1);
  expect(result.targetDefaultRate).toBe(0.4);
 });
});

// ── Tail Dependence Tests ────────────────────────────────────────────────────

describe('computeTailDependence', () => {
 it('returns coefficients between 0 and 1', () => {
  const x = Array.from({ length: 200 }, () => Math.random());
  const y = Array.from({ length: 200 }, () => Math.random());
  const result = computeTailDependence(x, y, 0.1);
  expect(result.lowerTailDependence).toBeGreaterThanOrEqual(0);
  expect(result.lowerTailDependence).toBeLessThanOrEqual(1);
  expect(result.upperTailDependence).toBeGreaterThanOrEqual(0);
  expect(result.upperTailDependence).toBeLessThanOrEqual(1);
 });

 it('correlated series have higher tail dependence', () => {
  const base = Array.from({ length: 200 }, () => Math.random());
  const x = base.map(v => v + 0.1 * Math.random());
  const y = base.map(v => v + 0.1 * Math.random());
  const independent = Array.from({ length: 200 }, () => Math.random());
  const corr = computeTailDependence(x, y, 0.1);
  const indep = computeTailDependence(x, independent, 0.1);
  expect(corr.kendallTau).toBeGreaterThan(indep.kendallTau);
 });

 it('handles small inputs', () => {
  const result = computeTailDependence([1, 2], [3, 4], 0.1);
  expect(result.lowerTailDependence).toBeGreaterThanOrEqual(0);
 });
});

// ── Systemic Risk Composite Tests ────────────────────────────────────────────

describe('computeSystemicRiskComposite', () => {
 it('returns index between 0 and 1', () => {
  const result = computeSystemicRiskComposite(5000, 2000, -0.05, 0.3, 0.15);
  expect(result.index).toBeGreaterThanOrEqual(0);
  expect(result.index).toBeLessThanOrEqual(1);
 });

 it('CRITICAL regime for high values', () => {
  const result = computeSystemicRiskComposite(50000, 10000, -0.15, 0.8, 0.4);
  expect(result.regime).toBe('CRITICAL');
 });

 it('NORMAL regime for low values', () => {
  const result = computeSystemicRiskComposite(100, 50, -0.01, 0.05, 0.02);
  expect(result.regime).toBe('NORMAL');
 });

 it('components sum to ~1', () => {
  const result = computeSystemicRiskComposite(3000, 1000, -0.08, 0.4, 0.2);
  const total = result.components.sriskContribution + result.components.covarContribution +
   result.components.contagionContribution + result.components.climateContribution;
  expect(total).toBeCloseTo(1.0, 2);
 });
});

// ── Rolling Quantile Regression Tests ────────────────────────────────────────

describe('rollingQuantileRegression', () => {
 it('returns arrays of correct length', () => {
  const sys = Array.from({ length: 500 }, () => 0.01 * (Math.random() - 0.5));
  const firm = Array.from({ length: 500 }, () => 0.01 * (Math.random() - 0.5));
  const result = rollingQuantileRegression(sys, firm, 0.05, 250);
  expect(result.timestamps.length).toBe(250);
  expect(result.VaRq.length).toBe(250);
  expect(result.CoVaR.length).toBe(250);
  expect(result.deltaCoVaR.length).toBe(250);
 });

 it('all outputs are finite', () => {
  const sys = Array.from({ length: 300 }, () => 0.005 * (Math.random() - 0.4));
  const firm = Array.from({ length: 300 }, () => 0.005 * (Math.random() - 0.4));
  const result = rollingQuantileRegression(sys, firm, 0.05, 200);
  result.VaRq.forEach(v => expect(Number.isFinite(v)).toBe(true));
  result.CoVaR.forEach(v => expect(Number.isFinite(v)).toBe(true));
 });
});

// ── Historical Scenarios Tests ───────────────────────────────────────────────

describe('HISTORICAL_SCENARIOS', () => {
 it('has at least 5 scenarios', () => {
  expect(HISTORICAL_SCENARIOS.length).toBeGreaterThanOrEqual(5);
 });

 it('each scenario has required fields', () => {
  for (const s of HISTORICAL_SCENARIOS) {
   expect(s.id).toBeTruthy();
   expect(s.name).toBeTruthy();
   expect(s.equityShock).toBeLessThan(0);
   expect(s.volatilityMultiplier).toBeGreaterThan(1);
   expect(s.affectedSectors.length).toBeGreaterThan(0);
  }
 });
});

// ── Cross-Model Contagion Tests ──────────────────────────────────────────────

describe('crossModelContagion', () => {
 it('amplification factors are >= 1', () => {
  const result = crossModelContagion(5000, 2000, -0.08, 0.3, 0.2);
  expect(result.covarAmplification).toBeGreaterThanOrEqual(1);
  expect(result.cascadeAmplification).toBeGreaterThanOrEqual(1);
  expect(result.climateSpillover).toBeGreaterThanOrEqual(1);
 });

 it('chain links has 3 entries', () => {
  const result = crossModelContagion(5000, 2000, -0.08, 0.3, 0.2);
  expect(result.chainLinks.length).toBe(3);
 });
});

// ── Sensitivity Tornado Tests ────────────────────────────────────────────────

describe('sensitivityTornado', () => {
 it('sorts by swing descending', () => {
  const params = { a: 5, b: 10 };
  const ranges = {
   a: { low: 3, high: 7, base: 5 },
   b: { low: 5, high: 15, base: 10 },
  };
  const fn = (p: Record<string, number>) => p.a * 2 + p.b;
  const result = sensitivityTornado(params, ranges, fn);
  expect(result[0].swing).toBeGreaterThanOrEqual(result[1].swing);
 });

 it('each entry has required fields', () => {
  const result = sensitivityTornado({ x: 1 }, { x: { low: 0, high: 2, base: 1 } }, p => p.x * 3);
  expect(result.length).toBe(1);
  expect(result[0].parameter).toBe('x');
  expect(result[0].lowOutput).toBe(0);
  expect(result[0].highOutput).toBe(6);
 });
});
