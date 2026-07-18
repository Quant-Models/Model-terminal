import { describe, it, expect } from 'vitest';
import { simulateGBM, simulateGBMPaths, simulateOU, simulateOUPaths } from '../sde';

describe('simulateGBM', () => {
 it('starts at S0', () => {
  const path = simulateGBM(100, 0.05, 0.2, 1, 252);
  expect(path[0]).toBe(100);
 });
 it('returns steps+1 values', () => {
  const path = simulateGBM(100, 0.05, 0.2, 1, 252);
  expect(path.length).toBe(253);
 });
 it('all values are positive (GBM property)', () => {
  for (let run = 0; run < 10; run++) {
   const path = simulateGBM(100, 0.05, 0.2, 1, 252);
   for (const s of path) {
    expect(s).toBeGreaterThan(0);
   }
  }
 });
 it('mean terminal value roughly E[S_T] = S0*exp(mu*T)', () => {
  const expected = 100 * Math.exp(0.05 * 1);
  const terminals = Array.from({ length: 200 }, () => {
   const p = simulateGBM(100, 0.05, 0.2, 1, 252);
   return p[p.length - 1];
  });
  const mean = terminals.reduce((a, b) => a + b, 0) / terminals.length;
  expect(mean).toBeGreaterThan(expected * 0.7);
  expect(mean).toBeLessThan(expected * 1.3);
 });
});

describe('simulateGBMPaths', () => {
 it('returns correct number of paths', () => {
  const paths = simulateGBMPaths(100, 0.05, 0.2, 1, 100, 5);
  expect(paths.length).toBe(5);
 });
 it('each path starts at S0', () => {
  const paths = simulateGBMPaths(100, 0.05, 0.2, 1, 100, 10);
  for (const p of paths) expect(p[0]).toBe(100);
 });
});

describe('simulateOU', () => {
 it('starts at X0', () => {
  const path = simulateOU(0.05, 0.3, 0.04, 0.02, 1, 252);
  expect(path[0]).toBe(0.05);
 });
 it('returns steps+1 values', () => {
  const path = simulateOU(0.05, 0.3, 0.04, 0.02, 1, 252);
  expect(path.length).toBe(253);
 });
 it('values are finite', () => {
  const path = simulateOU(0.05, 0.3, 0.04, 0.02, 1, 252);
  for (const x of path) expect(Number.isFinite(x)).toBe(true);
 });
 it('mean reverts toward mu', () => {
  const mu = 0.04;
  const path = simulateOU(0.10, 1.0, mu, 0.01, 5, 1000);
  const terminal = path[path.length - 1];
  // Should be closer to mu than to X0=0.10
  expect(Math.abs(terminal - mu)).toBeLessThan(Math.abs(0.10 - mu));
 });
});

describe('simulateOUPaths', () => {
 it('returns correct number of paths', () => {
  const paths = simulateOUPaths(0.05, 0.3, 0.04, 0.02, 1, 100, 5);
  expect(paths.length).toBe(5);
 });
 it('each path starts at X0', () => {
  const paths = simulateOUPaths(0.05, 0.3, 0.04, 0.02, 1, 100, 10);
  for (const p of paths) expect(p[0]).toBe(0.05);
 });
});
