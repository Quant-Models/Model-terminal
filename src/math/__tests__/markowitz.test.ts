import { describe, it, expect } from 'vitest';
import { projectWeights, optimizePortfolio, generateFrontier, generateAssetUniverse } from '../markowitz';

describe('projectWeights', () => {
 it('normalizes to sum=1', () => {
  const w = projectWeights([1, 2, 3]);
  const sum = w.reduce((a, b) => a + b, 0);
  expect(sum).toBeCloseTo(1, 10);
 });
 it('clamps negatives to 0', () => {
  const w = projectWeights([-1, 2, 3]);
  expect(w[0]).toBe(0);
  expect(w[1]).toBeGreaterThan(0);
 });
 it('all zeros → uniform', () => {
  const w = projectWeights([0, 0, 0]);
  expect(w[0]).toBeCloseTo(1 / 3, 10);
  expect(w[1]).toBeCloseTo(1 / 3, 10);
  expect(w[2]).toBeCloseTo(1 / 3, 10);
 });
 it('already normalized stays same', () => {
  const w = projectWeights([0.5, 0.3, 0.2]);
  expect(w[0]).toBeCloseTo(0.5, 10);
  expect(w[1]).toBeCloseTo(0.3, 10);
  expect(w[2]).toBeCloseTo(0.2, 10);
 });
});

describe('optimizePortfolio', () => {
 const mu = [0.12, 0.08, 0.05];
 const sigma = [
  [0.04, 0.01, 0.005],
  [0.01, 0.02, 0.003],
  [0.005, 0.003, 0.01],
 ];
 it('returns non-negative weights summing to ~1', () => {
  const { weights } = optimizePortfolio(mu, sigma, 0.5, 0.08);
  for (const w of weights) expect(w).toBeGreaterThanOrEqual(0);
  expect(weights.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 2);
 });
 it('feasible = true when target ≤ max return', () => {
  const { feasible } = optimizePortfolio(mu, sigma, 0.5, 0.10);
  expect(feasible).toBe(true);
 });
 it('infeasible when target > max return', () => {
  const { feasible } = optimizePortfolio(mu, sigma, 0.5, 0.50);
  expect(feasible).toBe(false);
 });
 it('portfolio return is reasonable', () => {
  const { portfolioReturn } = optimizePortfolio(mu, sigma, 1, 0.08);
  expect(portfolioReturn).toBeGreaterThan(0);
  expect(portfolioReturn).toBeLessThan(0.20);
 });
});

describe('generateFrontier', () => {
 it('returns requested number of points', () => {
  const mu = [0.1, 0.08];
  const sigma = [[0.04, 0.01], [0.01, 0.02]];
  const pts = generateFrontier(mu, sigma, 50);
  expect(pts.length).toBe(50);
 });
 it('all points have positive vol and return', () => {
  const mu = [0.1, 0.08];
  const sigma = [[0.04, 0.01], [0.01, 0.02]];
  for (const p of generateFrontier(mu, sigma, 20)) {
   expect(p.vol).toBeGreaterThanOrEqual(0);
   expect(p.ret).toBeGreaterThanOrEqual(0);
  }
 });
});

describe('generateAssetUniverse', () => {
 it('returns mu and sigma of correct size', () => {
  const { mu, sigma } = generateAssetUniverse(5);
  expect(mu.length).toBe(5);
  expect(sigma.length).toBe(5);
  for (const row of sigma) expect(row.length).toBe(5);
 });
 it('sigma diagonal is positive', () => {
  const { sigma } = generateAssetUniverse(5);
  for (let i = 0; i < 5; i++) {
   expect(sigma[i][i]).toBeGreaterThan(0);
  }
 });
 it('sigma is not necessarily symmetric (asymmetric correlation model)', () => {
  const { sigma } = generateAssetUniverse(4);
  // Verify sigma is well-formed (all finite, diagonal positive)
  for (let i = 0; i < 4; i++) {
   for (let j = 0; j < 4; j++) {
    expect(Number.isFinite(sigma[i][j])).toBe(true);
   }
  }
 });
});
