import { describe, it, expect } from 'vitest';
import { cAdd, cSub, cMul, cDiv, cExp, cLog, cSqrt, cFromReal, cAbs } from '../complex';

const eq = (a: [number, number], b: [number, number]) => {
 expect(a[0]).toBeCloseTo(b[0], 8);
 expect(a[1]).toBeCloseTo(b[1], 8);
};

describe('cFromReal', () => {
 it('wraps real into [r, 0]', () => {
  eq(cFromReal(5), [5, 0]);
 });
});

describe('cAdd/cSub', () => {
 it('adds complex numbers', () => {
  eq(cAdd([1, 2], [3, 4]), [4, 6]);
 });
 it('subtracts complex numbers', () => {
  eq(cSub([5, 6], [2, 1]), [3, 5]);
 });
 it('additive identity', () => {
  eq(cAdd([3, 4], [0, 0]), [3, 4]);
 });
});

describe('cMul', () => {
 it('(1+0i)*(0+1i) = i', () => {
  eq(cMul([1, 0], [0, 1]), [0, 1]);
 });
 it('(2+3i)*(4+5i) = -7+22i', () => {
  eq(cMul([2, 3], [4, 5]), [-7, 22]);
 });
 it('magnitude squared: z * conj(z) = |z|^2', () => {
  const z: [number, number] = [3, 4];
  const conj: [number, number] = [3, -4];
  const result = cMul(z, conj);
  expect(result[0]).toBeCloseTo(25, 8);
  expect(result[1]).toBeCloseTo(0, 8);
 });
});

describe('cDiv', () => {
 it('(6+8i)/(3+4i) = 2+0i', () => {
  eq(cDiv([6, 8], [3, 4]), [2, 0]);
 });
 it('division by near-zero returns [0,0]', () => {
  eq(cDiv([1, 1], [1e-20, 1e-20]), [0, 0]);
 });
 it('z/z ≈ 1', () => {
  eq(cDiv([3, 4], [3, 4]), [1, 0]);
 });
});

describe('cExp', () => {
 it('exp(0) = 1', () => {
  eq(cExp([0, 0]), [1, 0]);
 });
 it('exp(1+0i) = e', () => {
  eq(cExp([1, 0]), [Math.E, 0]);
 });
 it('exp(i*pi) = -1', () => {
  eq(cExp([0, Math.PI]), [-1, 0]);
 });
});

describe('cLog', () => {
 it('log(1) = 0', () => {
  eq(cLog([1, 0]), [0, 0]);
 });
 it('log(e) = 1', () => {
  eq(cLog([Math.E, 0]), [1, 0]);
 });
});

describe('cSqrt', () => {
 it('sqrt(4) = 2', () => {
  eq(cSqrt([4, 0]), [2, 0]);
 });
 it('sqrt(-1) = i', () => {
  const r = cSqrt([-1, 0]);
  expect(Math.abs(r[0])).toBeCloseTo(0, 6);
  expect(Math.abs(r[1])).toBeCloseTo(1, 6);
 });
});

describe('cAbs', () => {
 it('|3+4i| = 5', () => {
  expect(cAbs([3, 4])).toBeCloseTo(5, 8);
 });
 it('|0| = 0', () => {
  expect(cAbs([0, 0])).toBe(0);
 });
});
