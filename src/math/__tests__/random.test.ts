import { describe, it, expect } from 'vitest';
import { seededRandom, seededRandomSingle, boxMuller, boxMullerPolar, randn, randnArray } from '../random';

describe('seededRandom', () => {
 it('returns values in [0,1]', () => {
  const rng = seededRandom(42);
  for (let i = 0; i < 100; i++) {
   const v = rng();
   expect(v).toBeGreaterThanOrEqual(0);
   expect(v).toBeLessThanOrEqual(1);
  }
 });
 it('same seed produces same sequence', () => {
  const rng1 = seededRandom(42);
  const rng2 = seededRandom(42);
  for (let i = 0; i < 50; i++) {
   expect(rng1()).toBe(rng2());
  }
 });
 it('different seeds produce different sequences', () => {
  const rng1 = seededRandom(42);
  const rng2 = seededRandom(123);
  let same = 0;
  for (let i = 0; i < 100; i++) {
   if (rng1() === rng2()) same++;
  }
  expect(same).toBeLessThan(10);
 });
});

describe('seededRandomSingle', () => {
 it('returns value in [0,1]', () => {
  const v = seededRandomSingle(42);
  expect(v).toBeGreaterThanOrEqual(0);
  expect(v).toBeLessThan(1);
 });
 it('same seed gives same value', () => {
  expect(seededRandomSingle(7)).toBe(seededRandomSingle(7));
 });
});

describe('boxMuller', () => {
 it('returns a number (not NaN)', () => {
  const v = boxMuller(() => 0.5);
  expect(Number.isFinite(v)).toBe(true);
 });
 it('produces roughly normal output with seeded rng', () => {
  const rng = seededRandom(42);
  const samples = Array.from({ length: 10000 }, () => boxMuller(rng));
  const mean = samples.reduce((a, b) => a + b, 0) / samples.length;
  const variance = samples.reduce((a, b) => a + (b - mean) ** 2, 0) / samples.length;
  expect(mean).toBeCloseTo(0, 1);
  expect(variance).toBeCloseTo(1, 0);
 });
});

describe('randn', () => {
 it('returns a finite number', () => {
  expect(Number.isFinite(randn())).toBe(true);
 });
});

describe('boxMullerPolar', () => {
 it('produces roughly normal output with seeded rng', () => {
  const rng = seededRandom(7);
  const samples = Array.from({ length: 20000 }, () => boxMullerPolar(rng));
  const mean = samples.reduce((a, b) => a + b, 0) / samples.length;
  const variance = samples.reduce((a, b) => a + (b - mean) ** 2, 0) / samples.length;
  expect(mean).toBeCloseTo(0, 1);
  expect(variance).toBeCloseTo(1, 0);
 });
 it('returns a finite number', () => {
  expect(Number.isFinite(boxMullerPolar(seededRandom(1)))).toBe(true);
 });
});

describe('randnArray', () => {
 it('returns the requested count of finite draws', () => {
  const draws = randnArray(500, seededRandom(99));
  expect(draws.length).toBe(500);
  for (const d of draws) expect(Number.isFinite(d)).toBe(true);
 });
});
