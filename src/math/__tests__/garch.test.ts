import { describe, it, expect } from 'vitest';
import { garchOmega, garchPersistence, garchUnconditionalVol, garchVarianceRecursion } from '../garch';

describe('garchOmega', () => {
 it('GARCH: omega = sigma^2 * (1 - alpha - beta)', () => {
  const sigma = 0.02, alpha = 0.05, beta = 0.90;
  const omega = garchOmega(sigma, alpha, beta, 0, 'GARCH');
  expect(omega).toBeCloseTo(sigma * sigma * (1 - alpha - beta), 10);
 });
 it('TGARCH: omega includes gamma/2', () => {
  const sigma = 0.02, alpha = 0.05, beta = 0.85, gamma = 0.10;
  const omega = garchOmega(sigma, alpha, beta, gamma, 'TGARCH');
  expect(omega).toBeCloseTo(sigma * sigma * (1 - alpha - beta - gamma / 2), 10);
 });
});

describe('garchPersistence', () => {
 it('GARCH: persistence = alpha + beta', () => {
  expect(garchPersistence(0.05, 0.90, 0, 'GARCH')).toBeCloseTo(0.95, 10);
 });
 it('TGARCH: persistence includes gamma/2', () => {
  expect(garchPersistence(0.05, 0.85, 0.10, 'TGARCH')).toBeCloseTo(0.05 + 0.85 + 0.10 / 2, 10);
 });
});

describe('garchUnconditionalVol', () => {
 it('sqrt(omega / (1 - persistence))', () => {
  const omega = 0.00001, persistence = 0.95;
  const expected = Math.sqrt(omega / (1 - persistence));
  expect(garchUnconditionalVol(omega, persistence)).toBeCloseTo(expected, 6);
 });
 it('returns Infinity for persistence >= 1', () => {
  expect(garchUnconditionalVol(0.0001, 1.0)).toBe(Infinity);
  expect(garchUnconditionalVol(0.0001, 1.5)).toBe(Infinity);
 });
});

describe('garchVarianceRecursion', () => {
 it('returns T variances', () => {
  const shocks = [0.01, -0.02, 0.015, -0.005, 0.008];
  const omega = 0.00001, alpha = 0.05, beta = 0.90;
  const v = garchVarianceRecursion(shocks, omega, alpha, beta, 0, 'GARCH');
  expect(v.length).toBe(shocks.length);
 });
 it('all variances are positive', () => {
  const shocks = [0.01, -0.02, 0.015, -0.005, 0.008];
  const v = garchVarianceRecursion(shocks, 0.00001, 0.05, 0.90, 0, 'GARCH');
  for (const vi of v) {
   expect(vi).toBeGreaterThan(0);
  }
 });
 it('TGARCH: negative shock increases variance more', () => {
  const posShocks = [0.05, 0.05, 0.05];
  const negShocks = [-0.05, -0.05, -0.05];
  const omega = 0.00001, alpha = 0.05, beta = 0.90, gamma = 0.10;
  const vPos = garchVarianceRecursion(posShocks, omega, alpha, beta, gamma, 'TGARCH');
  const vNeg = garchVarianceRecursion(negShocks, omega, alpha, beta, gamma, 'TGARCH');
  expect(vNeg[2]).toBeGreaterThan(vPos[2]);
 });
 it('EGARCH returns positive variances', () => {
  const shocks = [0.01, -0.02, 0.015];
  const v = garchVarianceRecursion(shocks, -10, 0.05, 0.90, 0.05, 'EGARCH');
  for (const vi of v) {
   expect(vi).toBeGreaterThan(0);
  }
 });
});
