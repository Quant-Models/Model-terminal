import { describe, it, expect } from 'vitest';
import { vasicekYield, cirYield, hwYield } from '../fixedIncome';

const r0 = 0.05, b = 0.04, a = 0.3, sigma = 0.02, T = 10;
const tenors = [1, 2, 5, 10];

describe('vasicekYield', () => {
 it('returns one yield per tenor', () => {
  const yields = vasicekYield(r0, b, a, sigma, T, tenors);
  expect(yields.length).toBe(tenors.length);
 });
 it('all yields are finite', () => {
  for (const y of vasicekYield(r0, b, a, sigma, T, tenors)) {
   expect(Number.isFinite(y)).toBe(true);
  }
 });
 it('long-term yield approaches b as tenor increases', () => {
  const longYields = vasicekYield(r0, b, a, sigma, T, [50, 100]);
  expect(longYields[1]).toBeCloseTo(b, 0);
 });
 it('short-term yield near r0', () => {
  const yields = vasicekYield(r0, b, a, sigma, T, [0.01]);
  expect(yields[0]).toBeCloseTo(r0, 1);
 });
});

describe('cirYield', () => {
 it('returns one yield per tenor', () => {
  const yields = cirYield(r0, b, a, sigma, T, tenors);
  expect(yields.length).toBe(tenors.length);
 });
 it('all yields are finite and positive', () => {
  for (const y of cirYield(r0, b, a, sigma, T, tenors)) {
   expect(Number.isFinite(y)).toBe(true);
   expect(y).toBeGreaterThan(0);
  }
 });
});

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
