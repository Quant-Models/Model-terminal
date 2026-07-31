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

// ---------------------------------------------------------------------------
// Linear algebra solvers (partial-pivot Gaussian elimination).
// ---------------------------------------------------------------------------

/**
 * Solves A x = b via Gaussian elimination with partial pivoting.
 * Returns null when A is numerically singular.
 */
export function solveLinearSystem(A: number[][], b: number[]): number[] | null {
 const n = A.length;
 if (n === 0) return null;
 const aug: number[][] = A.map((row, i) => [...row, b[i]]);
 for (let col = 0; col < n; col++) {
  let pivot = col;
  let best = Math.abs(aug[col][col]);
  for (let r = col + 1; r < n; r++) {
   const v = Math.abs(aug[r][col]);
   if (v > best) {
    best = v;
    pivot = r;
   }
  }
  if (best < 1e-12) return null;
  if (pivot !== col) [aug[col], aug[pivot]] = [aug[pivot], aug[col]];
  const div = aug[col][col];
  for (let j = col; j <= n; j++) aug[col][j] /= div;
  for (let r = col + 1; r < n; r++) {
   const factor = aug[r][col];
   if (factor !== 0) {
    for (let j = col; j <= n; j++) aug[r][j] -= factor * aug[col][j];
   }
  }
 }
 const x: number[] = Array(n).fill(0);
 for (let i = n - 1; i >= 0; i--) {
  let s = aug[i][n];
  for (let j = i + 1; j < n; j++) s -= aug[i][j] * x[j];
  x[i] = s / aug[i][i];
 }
 return x;
}

/**
 * Cholesky decomposition of a symmetric positive-definite matrix.
 * Returns lower-triangular L with A = L·Lᵀ, or null if A is not positive definite.
 */
export function cholesky(A: number[][]): number[][] | null {
 const n = A.length;
 const L: number[][] = Array.from({ length: n }, () => Array(n).fill(0));
 for (let i = 0; i < n; i++) {
  for (let j = 0; j <= i; j++) {
   let s = A[i][j];
   for (let k = 0; k < j; k++) s -= L[i][k] * L[j][k];
   if (i === j) {
    if (s <= 1e-12) return null;
    L[i][j] = Math.sqrt(s);
   } else {
    L[i][j] = s / L[j][j];
   }
  }
 }
 return L;
}
