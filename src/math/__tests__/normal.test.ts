import { describe, it, expect } from 'vitest';
import { normCdf, normPdf, erf, erfc, normSf, invNormCdf } from '../normal';

describe('normCdf', () => {
 it('returns 0.5 at x=0', () => {
  expect(normCdf(0)).toBeCloseTo(0.5, 8);
 });
 it('returns ~0.8413 at x=1', () => {
  expect(normCdf(1)).toBeCloseTo(0.84134, 4);
 });
 it('returns ~0.1587 at x=-1', () => {
  expect(normCdf(-1)).toBeCloseTo(0.15866, 4);
 });
 it('returns ~0.9772 at x=2', () => {
  expect(normCdf(2)).toBeCloseTo(0.97725, 4);
 });
 it('returns ~1 at large positive x', () => {
  expect(normCdf(6)).toBeCloseTo(1, 6);
 });
 it('returns ~0 at large negative x', () => {
  expect(normCdf(-6)).toBeCloseTo(0, 6);
 });
 it('is symmetric: normCdf(-x) + normCdf(x) ≈ 1', () => {
  for (const x of [0.5, 1, 1.5, 2, 3]) {
   expect(normCdf(x) + normCdf(-x)).toBeCloseTo(1, 10);
  }
 });
});

describe('normPdf', () => {
 it('peaks at x=0 with value ~0.3989', () => {
  expect(normPdf(0)).toBeCloseTo(1 / Math.sqrt(2 * Math.PI), 6);
 });
 it('is symmetric: normPdf(x) === normPdf(-x)', () => {
  expect(normPdf(1.5)).toBeCloseTo(normPdf(-1.5), 10);
 });
 it('approaches 0 for large |x|', () => {
  expect(normPdf(5)).toBeLessThan(1e-5);
 });
});

describe('erf', () => {
 it('erf(0) = 0', () => {
  expect(erf(0)).toBeCloseTo(0, 8);
 });
 it('erf(1) ≈ 0.8427', () => {
  expect(erf(1)).toBeCloseTo(0.8427, 3);
 });
 it('erf is odd: erf(-x) = -erf(x)', () => {
  expect(erf(2)).toBeCloseTo(-erf(-2), 10);
 });
});

describe('invNormCdf', () => {
 it('round-trips with normCdf', () => {
  for (const p of [0.01, 0.05, 0.1, 0.25, 0.5, 0.75, 0.9, 0.95, 0.99]) {
   expect(normCdf(invNormCdf(p))).toBeCloseTo(p, 4);
  }
 });
 it('invNormCdf(0.5) = 0', () => {
  expect(invNormCdf(0.5)).toBe(0);
 });
 it('invNormCdf(0) = -Infinity', () => {
  expect(invNormCdf(0)).toBe(-Infinity);
 });
 it('invNormCdf(1) = Infinity', () => {
  expect(invNormCdf(1)).toBe(Infinity);
 });
 it('invNormCdf(0.975) ≈ 1.96', () => {
  expect(invNormCdf(0.975)).toBeCloseTo(1.96, 2);
 });
});

describe('erfc', () => {
 it('erfc(0) = 1', () => {
  expect(erfc(0)).toBe(1);
 });
 it('erfc(x) + erfc(−x) = 2', () => {
  for (const x of [0.5, 1, 2, 3, 4]) {
   expect(erfc(x) + erfc(-x)).toBeCloseTo(2, 9);
  }
 });
 it('matches the complementary identity with normCdf', () => {
  for (const x of [-3, -1, 0.5, 2]) {
   expect(normCdf(x)).toBeCloseTo(0.5 * erfc(-x / Math.sqrt(2)), 9);
  }
 });
});

describe('normSf', () => {
 it('normSf(x) = 1 − normCdf(x)', () => {
  for (const x of [-2, -0.5, 0.25, 1.5]) {
   expect(normSf(x)).toBeCloseTo(1 - normCdf(x), 9);
  }
 });
 it('tail value is small but positive', () => {
  expect(normSf(5)).toBeGreaterThan(0);
  expect(normSf(5)).toBeLessThan(1e-6);
 });
});
