import { describe, expect, it } from 'vitest';
import { normCdf, normPdf } from '../src/services/modelExecutors/gauss.js';

// The executors used to paste an Abramowitz-Stegun erf approximation 4x, which
// drifts ~7e-8 from the frontend's Numerical Recipes erfc. gauss.ts exists to
// pin the NR copy, so a revert to the AS constants has to fail here.
describe('gauss (shared Express normCdf/normPdf)', () => {
  it('matches the frontend NR erfc values', () => {
    expect(normCdf(0)).toBe(0.5);
    expect(normCdf(1.96)).toBeCloseTo(0.9750021070359539, 10);
    expect(normCdf(0.5)).toBeCloseTo(0.6914624830813982, 10);
  });

  it('is symmetric', () => {
    for (const x of [0.1, 1, 2.5, 6]) {
      expect(normCdf(x) + normCdf(-x)).toBeCloseTo(1, 12);
    }
  });

  it('has a standard-normal pdf peak', () => {
    expect(normPdf(0)).toBeCloseTo(0.3989422804014327, 12);
    expect(normPdf(-2)).toBeCloseTo(normPdf(2), 15);
  });
});
