import { describe, it, expect } from 'vitest';
import { mcSimulate, fdmPrice } from '../numerical';

const S0 = 100, K = 100, T = 1, r = 0.05, sigma = 0.2;

describe('mcSimulate', () => {
 it('returns positive price', () => {
  const { price } = mcSimulate(S0, K, T, r, sigma, 1000);
  expect(price).toBeGreaterThan(0);
 });
 it('price is in reasonable range', () => {
  const { price } = mcSimulate(S0, K, T, r, sigma, 5000);
  // ATM call should be roughly 5-20
  expect(price).toBeGreaterThan(2);
  expect(price).toBeLessThan(30);
 });
 it('returns paths array', () => {
  const { paths } = mcSimulate(S0, K, T, r, sigma, 100);
  expect(paths.length).toBeGreaterThan(0);
  expect(paths[0].length).toBe(253); // 252 steps + initial
 });
 it('distribution has 30 bins', () => {
  const { distribution } = mcSimulate(S0, K, T, r, sigma, 1000);
  expect(distribution.length).toBe(30);
 });
});

describe('fdmPrice', () => {
 it('returns a finite price', () => {
  const { price } = fdmPrice(S0, K, T, r, sigma, 30, 200);
  expect(Number.isFinite(price)).toBe(true);
 });
 it('surface has correct dimensions', () => {
  const M = 30, N = 200;
  const { surface } = fdmPrice(S0, K, T, r, sigma, M, N);
  expect(surface.length).toBe(M + 1);
  for (const row of surface) {
   expect(row.length).toBe(N + 1);
  }
 });
 it('terminal column equals payoff max(S-K,0)', () => {
  const M = 30, N = 200;
  const ds = S0 * 3 / M;
  const { surface } = fdmPrice(S0, K, T, r, sigma, M, N);
  for (let i = 0; i <= M; i++) {
   const expectedPayoff = Math.max(i * ds - K, 0);
   expect(surface[i][N]).toBeCloseTo(expectedPayoff, 6);
  }
 });
});
