import { describe, it, expect } from 'vitest';
import { hwYield } from '../fixedIncome';

const r0 = 0.05, a = 0.3, sigma = 0.02, T = 10;
const tenors = [1, 2, 5, 10];

describe('hwYield', () => {
 it('returns one yield per tenor', () => {
  const yields = hwYield(r0, a, sigma, T, tenors);
  expect(yields.length).toBe(tenors.length);
 });
 it('all yields are finite', () => {
  for (const y of hwYield(r0, a, sigma, T, tenors)) {
   expect(Number.isFinite(y)).toBe(true);
  }
 });
 it('short-term yield ≈ r0', () => {
  const yields = hwYield(r0, a, sigma, T, [0.001]);
  expect(yields[0]).toBeCloseTo(r0, 0);
 });
});
