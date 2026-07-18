export function matMul(A: number[][], B: number[][]): number[][] {
 const m = A.length, n = A[0].length, p = B[0].length;
 const C: number[][] = Array.from({ length: m }, () => Array(p).fill(0));
 for (let i = 0; i < m; i++)
  for (let j = 0; j < p; j++)
   for (let k = 0; k < n; k++)
    C[i][j] += A[i][k] * B[k][j];
 return C;
}

export function matVecMul(A: number[][], v: number[]): number[] {
 return A.map(row => row.reduce((s, a, j) => s + a * v[j], 0));
}

export function vecMul(a: number[], b: number[]): number {
 return a.reduce((s, v, i) => s + v * b[i], 0);
}

export function matScale(A: number[][], s: number): number[][] {
 return A.map(row => row.map(v => v * s));
}

export function matAdd(A: number[][], B: number[][]): number[][] {
 return A.map((row, i) => row.map((v, j) => v + B[i][j]));
}

export function matSub(A: number[][], B: number[][]): number[][] {
 return A.map((row, i) => row.map((v, j) => v - B[i][j]));
}

export function matTranspose(A: number[][]): number[][] {
 const m = A.length, n = A[0].length;
 const T: number[][] = Array.from({ length: n }, () => Array(m).fill(0));
 for (let i = 0; i < m; i++)
  for (let j = 0; j < n; j++)
   T[j][i] = A[i][j];
 return T;
}

export function matInv(n: number, A: number[][]): number[][] {
 const aug: number[][] = A.map((row, i) => [
  ...row,
  ...Array.from({ length: n }, (_, j) => (i === j ? 1 : 0)),
 ]);
 for (let col = 0; col < n; col++) {
  let pivot = col;
  while (pivot < n && Math.abs(aug[pivot][col]) < 1e-12) pivot++;
  if (pivot === n) continue;
  [aug[col], aug[pivot]] = [aug[pivot], aug[col]];
  const div = aug[col][col];
  for (let j = 0; j < 2 * n; j++) aug[col][j] /= div;
  for (let row = 0; row < n; row++) {
   if (row !== col) {
    const factor = aug[row][col];
    for (let j = 0; j < 2 * n; j++) aug[row][j] -= factor * aug[col][j];
   }
  }
 }
 return aug.map(row => row.slice(n));
}

export function matIdentity(n: number): number[][] {
 return Array.from({ length: n }, (_, i) =>
  Array.from({ length: n }, (_, j) => (i === j ? 1 : 0))
 );
}

export function matDiag(v: number[]): number[][] {
 const n = v.length;
 return Array.from({ length: n }, (_, i) =>
  Array.from({ length: n }, (_, j) => (i === j ? v[i] : 0))
 );
}
