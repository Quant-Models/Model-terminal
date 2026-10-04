import { describe, it, expect } from 'vitest';
import { hurstExponent } from '../timeSeries';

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
