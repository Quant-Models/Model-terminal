import { describe, it, expect } from 'vitest';
import {
 matMul, matVecMul, vecMul, matScale, matAdd, matSub,
 matTranspose, matInv, matIdentity, matDiag,
 solveLinearSystem, cholesky,
} from '../matrix';

const eqM = (a: number[][], b: number[][]) => {
 expect(a.length).toBe(b.length);
 for (let i = 0; i < a.length; i++) {
  expect(a[i].length).toBe(b[i].length);
  for (let j = 0; j < a[i].length; j++) {
   expect(a[i][j]).toBeCloseTo(b[i][j], 6);
  }
 }
};

describe('matMul', () => {
 it('I * A = A', () => {
  const A = [[1, 2], [3, 4]];
  eqM(matMul(matIdentity(2), A), A);
 });
 it('2x2 multiplication', () => {
  const A = [[1, 2], [3, 4]];
  const B = [[5, 6], [7, 8]];
  eqM(matMul(A, B), [[19, 22], [43, 50]]);
 });
});

describe('matVecMul', () => {
 it('I * [1,2] = [1,2]', () => {
  const r = matVecMul(matIdentity(2), [1, 2]);
  expect(r[0]).toBeCloseTo(1, 6);
  expect(r[1]).toBeCloseTo(2, 6);
 });
 it('[[2,0],[0,3]] * [1,1] = [2,3]', () => {
  const r = matVecMul([[2, 0], [0, 3]], [1, 1]);
  expect(r[0]).toBeCloseTo(2, 6);
  expect(r[1]).toBeCloseTo(3, 6);
 });
});

describe('vecMul', () => {
 it('dot product [1,2]·[3,4] = 11', () => {
  expect(vecMul([1, 2], [3, 4])).toBe(11);
 });
});

describe('matScale', () => {
 it('scale by 2', () => {
  eqM(matScale([[1, 2], [3, 4]], 2), [[2, 4], [6, 8]]);
 });
 it('scale by 0 = zeros', () => {
  eqM(matScale([[1, 2], [3, 4]], 0), [[0, 0], [0, 0]]);
 });
});

describe('matAdd/matSub', () => {
 it('addition', () => {
  eqM(matAdd([[1, 2], [3, 4]], [[5, 6], [7, 8]]), [[6, 8], [10, 12]]);
 });
 it('subtraction', () => {
  eqM(matSub([[5, 6], [7, 8]], [[1, 2], [3, 4]]), [[4, 4], [4, 4]]);
 });
 it('A + 0 = A', () => {
  const A = [[1, 2], [3, 4]];
  eqM(matAdd(A, [[0, 0], [0, 0]]), A);
 });
});

describe('matTranspose', () => {
 it('transpose of 2x3', () => {
  eqM(matTranspose([[1, 2, 3], [4, 5, 6]]), [[1, 4], [2, 5], [3, 6]]);
 });
 it('transpose of square is symmetric if symmetric', () => {
  const A = [[1, 2], [2, 1]];
  eqM(matTranspose(A), A);
 });
});

describe('matInv', () => {
 it('I^-1 = I', () => {
  eqM(matInv(2, matIdentity(2)), matIdentity(2));
 });
 it('A * A^-1 ≈ I', () => {
  const A = [[2, 1], [5, 3]];
  const Ainv = matInv(2, A);
  const prod = matMul(A, Ainv);
  eqM(prod, matIdentity(2));
 });
 it('3x3 inverse', () => {
  const A = [[1, 2, 3], [0, 1, 4], [5, 6, 0]];
  const Ainv = matInv(3, A);
  const prod = matMul(A, Ainv);
  eqM(prod, matIdentity(3));
 });
});

describe('matDiag', () => {
 it('creates diagonal matrix', () => {
  eqM(matDiag([1, 2, 3]), [[1, 0, 0], [0, 2, 0], [0, 0, 3]]);
 });
});

describe('solveLinearSystem', () => {
 it('solves a 2x2 system', () => {
  const x = solveLinearSystem([[2, 1], [1, 3]], [5, 5]);
  expect(x).not.toBeNull();
  expect(x![0]).toBeCloseTo(2, 9);
  expect(x![1]).toBeCloseTo(1, 9);
 });
 it('solves a 3x3 system', () => {
  const x = solveLinearSystem(
   [[3, 2, -1], [2, -2, 4], [-1, 0.5, -1]],
   [1, -2, 0]
  );
  expect(x).not.toBeNull();
  expect(x![0]).toBeCloseTo(1, 6);
  expect(x![1]).toBeCloseTo(-2, 6);
  expect(x![2]).toBeCloseTo(-2, 6);
 });
 it('returns null for singular systems', () => {
  expect(solveLinearSystem([[1, 2], [2, 4]], [3, 6])).toBeNull();
 });
 it('A·x = b residual is ~0', () => {
  const A = [[4, 1, 0], [1, 3, 1], [0, 1, 2]];
  const b = [1, 2, 3];
  const x = solveLinearSystem(A, b)!;
  const r = matVecMul(A, x).map((v, i) => v - b[i]);
  for (const v of r) expect(Math.abs(v)).toBeLessThan(1e-9);
 });
});

describe('cholesky', () => {
 it('L·Lᵀ = A for a SPD matrix', () => {
  const A = [[4, 2, 0], [2, 5, 1], [0, 1, 3]];
  const L = cholesky(A);
  expect(L).not.toBeNull();
  const LLt = matMul(L!, matTranspose(L!));
  eqM(LLt, A);
 });
 it('returns null for a non-SPD matrix', () => {
  expect(cholesky([[1, 2], [2, 1]])).toBeNull();
 });
 it('diagonal is the sqrt of the diagonal for diagonal input', () => {
  const L = cholesky([[4, 0, 0], [0, 9, 0], [0, 0, 16]])!;
  expect(L[0][0]).toBeCloseTo(2, 9);
  expect(L[1][1]).toBeCloseTo(3, 9);
  expect(L[2][2]).toBeCloseTo(4, 9);
 });
});
