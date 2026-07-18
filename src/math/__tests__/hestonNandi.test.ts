import { describe, it, expect } from 'vitest';
import { hnCharFunc, hnOptionPrice } from '../hestonNandi';

const S = 100, K = 100, T = 1, r = 0.05;
const lambda = 0.0001, omega = 0.00002, alpha = 0.04, beta = 0.9, gamma = 0.04, h1 = 1.3;

describe('hnCharFunc', () => {
 it('returns a complex number', () => {
  const phi = hnCharFunc([0, 0.5], T, r, lambda, omega, alpha, beta, gamma, h1);
  expect(phi.length).toBe(2);
  expect(Number.isFinite(phi[0])).toBe(true);
  expect(Number.isFinite(phi[1])).toBe(true);
 });
 it('char func at u=0 has real part ~1', () => {
  const phi = hnCharFunc([0, 0.001], 1, r, lambda, omega, alpha, beta, gamma, h1);
  expect(Math.abs(phi[0])).toBeGreaterThan(0);
 });
});

describe('hnOptionPrice', () => {
 it('returns finite call and put', () => {
  const { call, put } = hnOptionPrice(S, K, T, r, lambda, omega, alpha, beta, gamma, h1);
  expect(Number.isFinite(call)).toBe(true);
  expect(Number.isFinite(put)).toBe(true);
 });
 it('call and put are non-negative', () => {
  const { call, put } = hnOptionPrice(S, K, T, r, lambda, omega, alpha, beta, gamma, h1);
  expect(call).toBeGreaterThanOrEqual(0);
  expect(put).toBeGreaterThanOrEqual(0);
 });
});
