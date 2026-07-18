import { describe, it, expect } from 'vitest';
import { bsmPrice, bsmGreeks } from '../bsm';

// BSM analytical reference values
const S = 100, K = 100, T = 1, r = 0.05, sigma = 0.2;

describe('bsmPrice', () => {
 it('call > 0 for ITM/atm', () => {
  expect(bsmPrice(S, K, T, r, sigma, true)).toBeGreaterThan(0);
 });
 it('put > 0 for ITM/atm', () => {
  expect(bsmPrice(S, K, T, r, sigma, false)).toBeGreaterThan(0);
 });
 it('call ≈ 10.45 for ATM 1yr', () => {
  const call = bsmPrice(S, K, T, r, sigma, true);
  expect(call).toBeCloseTo(10.45, 0);
 });
 it('put-call parity: C - P = S - K*exp(-rT)', () => {
  const call = bsmPrice(S, K, T, r, sigma, true);
  const put = bsmPrice(S, K, T, r, sigma, false);
  const lhs = call - put;
  const rhs = S - K * Math.exp(-r * T);
  expect(lhs).toBeCloseTo(rhs, 4);
 });
 it('returns 0 when T <= 0', () => {
  expect(bsmPrice(S, K, 0, r, sigma, true)).toBe(0);
 });
 it('returns 0 when sigma <= 0', () => {
  expect(bsmPrice(S, K, T, r, 0, true)).toBe(0);
 });
 it('deep ITM call ≈ S - K*exp(-rT)', () => {
  const call = bsmPrice(200, 100, T, r, sigma, true);
  const intrinsic = 200 - 100 * Math.exp(-r * T);
  expect(call).toBeCloseTo(intrinsic, 0);
 });
 it('OTM call price < ITM call price', () => {
  expect(bsmPrice(100, 120, T, r, sigma, true)).toBeLessThan(
   bsmPrice(100, 80, T, r, sigma, true)
  );
 });
});

describe('bsmGreeks', () => {
 it('delta call between 0 and 1', () => {
  const g = bsmGreeks(S, K, T, r, sigma);
  expect(g.deltaCall).toBeGreaterThan(0);
  expect(g.deltaCall).toBeLessThan(1);
 });
 it('delta put between -1 and 0', () => {
  const g = bsmGreeks(S, K, T, r, sigma);
  expect(g.deltaPut).toBeGreaterThan(-1);
  expect(g.deltaPut).toBeLessThan(0);
 });
 it('gamma > 0', () => {
  const g = bsmGreeks(S, K, T, r, sigma);
  expect(g.gamma).toBeGreaterThan(0);
 });
 it('vega > 0', () => {
  const g = bsmGreeks(S, K, T, r, sigma);
  expect(g.vega).toBeGreaterThan(0);
 });
 it('put-call delta relationship: deltaPut = deltaCall - 1', () => {
  const g = bsmGreeks(S, K, T, r, sigma);
  expect(g.deltaPut).toBeCloseTo(g.deltaCall - 1, 10);
 });
 it('d1 and d2 relationship: d2 = d1 - sigma*sqrt(T)', () => {
  const g = bsmGreeks(S, K, T, r, sigma);
  expect(g.d2).toBeCloseTo(g.d1 - sigma * Math.sqrt(T), 10);
 });
 it('returns zero object when T <= 0', () => {
  const g = bsmGreeks(S, K, 0, r, sigma);
  expect(g.call).toBe(0);
  expect(g.put).toBe(0);
  expect(g.deltaCall).toBe(0);
 });
});
