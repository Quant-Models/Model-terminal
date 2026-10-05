import { describe, it, expect } from 'vitest';
import { HISTORICAL_SCENARIOS, crossModelContagion, sensitivityTornado } from '../stressTesting';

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
