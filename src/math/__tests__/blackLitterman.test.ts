import { describe, it, expect } from 'vitest';
import { generateBLUniverse, blackLitterman } from '../blackLitterman';

describe('generateBLUniverse', () => {
 it('weights sum to 1', () => {
  const { wMkt } = generateBLUniverse(8);
  expect(wMkt.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 6);
 });
 it('returns n weights', () => {
  expect(generateBLUniverse(5).wMkt.length).toBe(5);
 });
 it('sigma is n×n', () => {
  const { sigma } = generateBLUniverse(4);
  expect(sigma.length).toBe(4);
  for (const row of sigma) expect(row.length).toBe(4);
 });
 it('sigma diagonal is positive', () => {
  const { sigma } = generateBLUniverse(4);
  for (let i = 0; i < 4; i++) {
   expect(sigma[i][i]).toBeGreaterThan(0);
  }
 });
});

describe('blackLitterman', () => {
 it('posterior mu has correct length', () => {
  const { wMkt, sigma } = generateBLUniverse(4);
  const P = [[1, -1, 0, 0]];
  const Q = [0.05];
  const { posteriorMu } = blackLitterman(sigma, wMkt, 2.5, P, Q, 0.05);
  expect(posteriorMu.length).toBe(4);
 });
 it('posterior sigma is 4×4', () => {
  const { wMkt, sigma } = generateBLUniverse(4);
  const P = [[1, -1, 0, 0]];
  const Q = [0.05];
  const { posteriorSigma } = blackLitterman(sigma, wMkt, 2.5, P, Q, 0.05);
  expect(posteriorSigma.length).toBe(4);
  for (const row of posteriorSigma) expect(row.length).toBe(4);
 });
 it('posterior mu values are finite', () => {
  const { wMkt, sigma } = generateBLUniverse(4);
  const P = [[1, -1, 0, 0]];
  const Q = [0.05];
  const { posteriorMu } = blackLitterman(sigma, wMkt, 2.5, P, Q, 0.05);
  for (const v of posteriorMu) expect(Number.isFinite(v)).toBe(true);
 });
});
