import { describe, it, expect } from 'vitest';
import { mcSimulate } from '../numerical';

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
