import { describe, it, expect } from 'vitest';
import { sabrATMVol, sabrSmileVol, computeSmileData } from '../sabr';

const F = 100, T = 1, alpha = 0.3, beta = 0.5, nu = 0.4, rho = -0.3;

describe('sabrATMVol', () => {
 it('ATM vol > 0', () => {
  expect(sabrATMVol(F, T, alpha, beta, nu, rho)).toBeGreaterThan(0);
 });
 it('returns 0 when F <= 0', () => {
  expect(sabrATMVol(0, T, alpha, beta, nu, rho)).toBe(0);
 });
 it('returns 0 when alpha <= 0', () => {
  expect(sabrATMVol(F, T, 0, beta, nu, rho)).toBe(0);
 });
 it('ATM vol is roughly alpha/F^(1-beta) for small T', () => {
  const atm = sabrATMVol(F, 0.001, alpha, beta, nu, rho);
  const approx = alpha / Math.pow(F, 1 - beta);
  expect(atm).toBeCloseTo(approx, 2);
 });
});

describe('sabrSmileVol', () => {
 it('ATM strike matches ATM vol', () => {
  const smile = sabrSmileVol(F, F, T, alpha, beta, nu, rho);
  const atm = sabrATMVol(F, T, alpha, beta, nu, rho);
  expect(smile).toBeCloseTo(atm, 6);
 });
 it('smile is positive for all strikes', () => {
  for (const K of [80, 90, 100, 110, 120]) {
   expect(sabrSmileVol(K, F, T, alpha, beta, nu, rho)).toBeGreaterThan(0);
  }
 });
 it('returns 0 for K <= 0', () => {
  expect(sabrSmileVol(0, F, T, alpha, beta, nu, rho)).toBe(0);
 });
 it('returns 0 for T <= 0', () => {
  expect(sabrSmileVol(100, F, 0, alpha, beta, nu, rho)).toBe(0);
 });
 it('smile shows higher vol for OTM puts with negative rho', () => {
  // Negative rho typically creates skew: lower strikes get higher vol
  const volLow = sabrSmileVol(85, F, T, alpha, beta, nu, -0.7);
  const volHigh = sabrSmileVol(115, F, T, alpha, beta, nu, -0.7);
  expect(volLow).toBeGreaterThan(volHigh);
 });
});

describe('computeSmileData', () => {
 it('returns 51 data points', () => {
  const data = computeSmileData(F, T, alpha, beta, nu, rho);
  expect(data.length).toBe(51);
 });
 it('all strikes between 0.5F and 1.5F', () => {
  const data = computeSmileData(F, T, alpha, beta, nu, rho);
  for (const d of data) {
   expect(d.strike).toBeGreaterThanOrEqual(F * 0.5 - 1);
   expect(d.strike).toBeLessThanOrEqual(F * 1.5 + 1);
  }
 });
 it('all iv values are non-negative', () => {
  const data = computeSmileData(F, T, alpha, beta, nu, rho);
  for (const d of data) {
   expect(d.iv).toBeGreaterThanOrEqual(0);
  }
 });
});
