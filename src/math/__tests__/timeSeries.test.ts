import { describe, it, expect } from 'vitest';
import { generateARIMA, hurstExponent } from '../timeSeries';

describe('generateARIMA', () => {
 it('returns array of correct length', () => {
  const series = generateARIMA([0.5], [0.3], 100, 1);
  expect(series.length).toBe(100);
 });
 it('all values are finite', () => {
  const series = generateARIMA([0.3, 0.2], [0.1], 200, 2);
  for (const v of series) {
   expect(Number.isFinite(v)).toBe(true);
  }
 });
 it('AR(1) with phi=0.9 shows autocorrelation', () => {
  const series = generateARIMA([0.9], [], 500, 0.1);
  // Compute lag-1 autocorrelation
  const n = series.length;
  let sumXY = 0, sumX2 = 0;
  for (let i = 1; i < n; i++) {
   sumXY += series[i] * series[i - 1];
   sumX2 += series[i - 1] * series[i - 1];
  }
  const autocorr = sumXY / sumX2;
  expect(autocorr).toBeGreaterThan(0.5);
 });
 it('zero AR and MA params → pure noise', () => {
  const series = generateARIMA([], [], 1000, 1);
  const mean = series.reduce((a, b) => a + b, 0) / series.length;
  expect(Math.abs(mean)).toBeLessThan(0.3);
 });
});

describe('hurstExponent', () => {
 it('returns 0.5 for short series', () => {
  expect(hurstExponent([1, 2, 3])).toBe(0.5);
 });
 it('returns a finite number', () => {
  const series = Array.from({ length: 100 }, (_, i) => Math.sin(i * 0.1));
  expect(Number.isFinite(hurstExponent(series))).toBe(true);
 });
 it('returns approximately 0.5 for white noise', () => {
  const series = Array.from({ length: 200 }, () => Math.random() * 2 - 1);
  const h = hurstExponent(series);
  expect(h).toBeGreaterThan(0.3);
  expect(h).toBeLessThan(0.7);
 });
});
