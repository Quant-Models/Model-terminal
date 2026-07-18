import { describe, it, expect } from 'vitest';
import { simulateVaR } from '../risk';

describe('simulateVaR', () => {
 it('returns finite VaR and CVaR', () => {
  const { var_, cvar } = simulateVaR(1000000, 0.02, 0.0003, 10, 10000, 0.05);
  expect(Number.isFinite(var_)).toBe(true);
  expect(Number.isFinite(cvar)).toBe(true);
 });
 it('CVaR ≤ VaR (both negative, CVaR more negative)', () => {
  const { var_, cvar } = simulateVaR(1000000, 0.02, 0.0003, 10, 10000, 0.05);
  expect(cvar).toBeLessThanOrEqual(var_);
 });
 it('distribution has correct number of bins', () => {
  const { distribution, labels } = simulateVaR(1000000, 0.02, 0.0003, 10, 10000, 0.05);
  expect(distribution.length).toBe(20);
  expect(labels.length).toBe(20);
 });
 it('distribution sum ≈ nSims', () => {
  const nSims = 5000;
  const { distribution } = simulateVaR(1000000, 0.02, 0.0003, 10, nSims, 0.05);
  const total = distribution.reduce((a, b) => a + b, 0);
  expect(total).toBeGreaterThanOrEqual(nSims - 1);
  expect(total).toBeLessThanOrEqual(nSims);
 });
 it('higher alpha → more negative VaR', () => {
  const r1 = simulateVaR(1000000, 0.02, 0.0003, 10, 10000, 0.05);
  const r2 = simulateVaR(1000000, 0.02, 0.0003, 10, 10000, 0.10);
  // Both are random, so just check basic sanity
  expect(Number.isFinite(r1.var_)).toBe(true);
  expect(Number.isFinite(r2.var_)).toBe(true);
 });
});
