// ============================================================================
// Ridge Regression — pure numerical core
//
// Analytical closed-form solver (Cholesky / SVD / SAG) for the L2-penalized
// (ridge) problem. Pure, side-effect-free math extracted from the workspace
// component so it can be unit tested independently of React rendering state.
// ============================================================================

export function seededRandom(seed: number): number {
  const x = Math.sin(seed * 9301 + 49297) * 233280;
  return x - Math.floor(x);
}

export function mean(arr: number[]): number {
  return arr.reduce((a, b) => a + b, 0) / arr.length;
}

export function std(arr: number[]): number {
  const m = mean(arr);
  return Math.sqrt(arr.reduce((s, v) => s + (v - m) ** 2, 0) / arr.length) || 1;
}

export function matTranspose(A: number[][]): number[][] {
  return A[0].map((_, j) => A.map((row) => row[j]));
}

export function matMul(A: number[][], B: number[][]): number[][] {
  const m = A.length;
  const n = B[0].length;
  const p = A[0].length;
  const C: number[][] = Array.from({ length: m }, () => new Array(n).fill(0));
  for (let i = 0; i < m; i++)
    for (let k = 0; k < p; k++)
      for (let j = 0; j < n; j++) C[i][j] += A[i][k] * B[k][j];
  return C;
}

export function matAdd(A: number[][], B: number[][]): number[][] {
  return A.map((row, i) => row.map((v, j) => v + B[i][j]));
}

export function matScale(A: number[][], s: number): number[][] {
  return A.map((row) => row.map((v) => v * s));
}

export function matVecMul(A: number[][], v: number[]): number[] {
  return A.map((row) => row.reduce((s, a, j) => s + a * v[j], 0));
}

export function matIdentity(n: number): number[][] {
  return Array.from({ length: n }, (_, i) =>
    Array.from({ length: n }, (_, j) => (i === j ? 1 : 0)),
  );
}

export function choleskyDecompose(A: number[][]): number[][] {
  const n = A.length;
  const L = Array.from({ length: n }, () => new Array(n).fill(0));
  for (let i = 0; i < n; i++) {
    for (let j = 0; j <= i; j++) {
      let sum = 0;
      for (let k = 0; k < j; k++) sum += L[i][k] * L[j][k];
      if (i === j) L[i][j] = Math.sqrt(A[i][i] - sum);
      else L[i][j] = (A[i][j] - sum) / L[j][j];
    }
  }
  return L;
}

export function choleskySolve(L: number[][], b: number[]): number[] {
  const n = L.length;
  const y = new Array(n).fill(0);
  for (let i = 0; i < n; i++) {
    let sum = 0;
    for (let k = 0; k < i; k++) sum += L[i][k] * y[k];
    y[i] = (b[i] - sum) / L[i][i];
  }
  const x = new Array(n).fill(0);
  for (let i = n - 1; i >= 0; i--) {
    let sum = 0;
    for (let k = i + 1; k < n; k++) sum += L[k][i] * x[k];
    x[i] = (y[i] - sum) / L[i][i];
  }
  return x;
}

export function standardizeMatrix(
  X: number[][],
): { stdMat: number[][]; means: number[]; stds: number[] } {
  const nCols = X[0]?.length || 0;
  const meansArr: number[] = [];
  const stdsArr: number[] = [];
  const stdMat = X.map((row) => [...row]);
  for (let j = 0; j < nCols; j++) {
    const col = X.map((row) => row[j]);
    const m = mean(col);
    const s = std(col);
    meansArr.push(m);
    stdsArr.push(s || 1);
    for (let i = 0; i < stdMat.length; i++) {
      stdMat[i][j] = (X[i][j] - m) / (s || 1);
    }
  }
  return { stdMat, means: meansArr, stds: stdsArr };
}

export function generateCorrelatedData(
  nSamples: number,
  nFeatures: number,
  seed: number,
): { X: number[][]; y: number[]; trueBetas: number[] } {
  const X: number[][] = [];
  const y: number[] = [];
  const trueBetas: number[] = [];

  for (let j = 0; j < nFeatures; j++) {
    trueBetas.push((seededRandom(seed + j * 7) - 0.5) * 4);
  }

  const baseTrend: number[] = [];
  for (let i = 0; i < nSamples; i++) {
    baseTrend.push((seededRandom(seed + i * 11) - 0.5) * 0.5);
  }

  for (let i = 0; i < nSamples; i++) {
    const row: number[] = [];
    let yVal = 0;
    for (let j = 0; j < nFeatures; j++) {
      const correlatedNoise =
        baseTrend[i] * 3 + (seededRandom(seed + i * 13 + j * 17) - 0.5) * 0.5;
      row.push(correlatedNoise);
      yVal += trueBetas[j] * correlatedNoise;
    }
    const noise = (seededRandom(seed + i * 31) - 0.5) * 0.4;
    y.push(yVal + noise);
    X.push(row);
  }

  return { X, y, trueBetas };
}

export type RidgeSolver = 'cholesky' | 'svd' | 'sag';

export interface RidgeResult {
  beta0: number;
  betas: number[];
  trainR2: number;
  valR2: number;
  adjustedR2: number;
  trainMSE: number;
  trainMAE: number;
  valMSE: number;
  valMAE: number;
  effectiveDoF: number;
  conditionNumber: number;
  yPred: number[];
  yActual: number[];
  tracePath: { alpha: number; betas: number[] }[];
}

export function solveRidge(
  X: number[][],
  y: number[],
  alpha: number,
  solver: RidgeSolver,
  standardize: boolean,
): RidgeResult {
  const n = X.length;
  const p = X[0]?.length || 1;

  let Xw: number[][];
  let means: number[];
  let stds: number[];

  if (standardize) {
    const res = standardizeMatrix(X);
    Xw = res.stdMat;
    means = res.means;
    stds = res.stds;
  } else {
    Xw = X.map((r) => [...r]);
    means = new Array(p).fill(0);
    stds = new Array(p).fill(1);
  }

  const yMean = mean(y);
  const yCentered = y.map((yi) => yi - yMean);

  const Xt = matTranspose(Xw);
  const XtX = matMul(Xt, Xw);
  const Xty = matVecMul(Xt, yCentered);

  const XtX_ridge = XtX.map((row, i) => row.map((v, j) => v + (i === j ? alpha * n : 0)));

  let betas: number[];
  switch (solver) {
    case 'svd': {
      const { U, S, Vt } = svdDecompose(Xw);
      const S_inv = S.map((s) => (s > 1e-10 ? s / (s * s + alpha) : 0));
      const Ut_y = matVecMul(matTranspose(U), yCentered);
      const S_inv_Ut_y = S_inv.map((s, i) => s * Ut_y[i]);
      betas = matVecMul(matTranspose(Vt), S_inv_Ut_y);
      break;
    }
    case 'sag': {
      betas = sagSolver(Xw, yCentered, alpha, 200);
      break;
    }
    default: {
      const L = choleskyDecompose(XtX_ridge);
      betas = choleskySolve(L, Xty);
    }
  }

  if (standardize) {
    for (let j = 0; j < p; j++) {
      betas[j] = betas[j] / stds[j];
    }
  }
  const beta0 = yMean - betas.reduce((s, bj, j) => s + bj * means[j], 0);

  const yPred = X.map((row) => {
    let s = beta0;
    for (let j = 0; j < p; j++) s += row[j] * betas[j];
    return s;
  });

  const splitIdx = Math.floor(n * 0.8);
  const yTrain = y.slice(0, splitIdx);
  const yVal = y.slice(splitIdx);
  const predTrain = yPred.slice(0, splitIdx);
  const predVal = yPred.slice(splitIdx);

  const trainMSE = mse(yTrain, predTrain);
  const trainMAE = mae(yTrain, predTrain);
  const valMSE = mse(yVal, predVal);
  const valMAE = mae(yVal, predVal);
  const trainR2 = rSquared(yTrain, predTrain);
  const valR2 = rSquared(yVal, predVal);
  const adjustedR2 = 1 - ((1 - valR2) * (n - 1)) / (n - Math.min(p, n - 1) - 1);

  const HXt = matMul(Xw, matMul(matInv(XtX_ridge), Xt));
  const effectiveDoF = trace(HXt);

  const singularValues = computeSingularValues(XtX_ridge);
  const conditionNumber =
    singularValues.length > 0
      ? singularValues[0] / (singularValues[singularValues.length - 1] || 1)
      : 0;

  const alphaPath = [0.0001, 0.001, 0.005, 0.01, 0.05, 0.1, 0.5, 1.0, 2.0, 5.0, 10.0].filter(
    (a) => a <= alpha * 1.5 || a === 0.0001,
  );
  const tracePath: { alpha: number; betas: number[] }[] = [];
  for (const a of alphaPath) {
    const ridgeA = XtX.map((row, i) => row.map((v, j) => v + (i === j ? a * n : 0)));
    const LA = choleskyDecompose(ridgeA);
    const bA = choleskySolve(LA, Xty);
    tracePath.push({ alpha: a, betas: [...bA] });
  }
  tracePath.push({
    alpha,
    betas: [...betas.map((b) => b * (standardize ? 1 / stds[0] || 1 : 1))],
  });

  return {
    beta0,
    betas,
    trainR2,
    valR2,
    adjustedR2,
    trainMSE,
    trainMAE,
    valMSE,
    valMAE,
    effectiveDoF,
    conditionNumber,
    yPred,
    yActual: y,
    tracePath,
  };
}

export function mse(yTrue: number[], yPred: number[]): number {
  if (yTrue.length === 0) return 0;
  return yTrue.reduce((s, y, i) => s + (y - yPred[i]) ** 2, 0) / yTrue.length;
}

export function mae(yTrue: number[], yPred: number[]): number {
  if (yTrue.length === 0) return 0;
  return yTrue.reduce((s, y, i) => s + Math.abs(y - yPred[i]), 0) / yTrue.length;
}

export function rSquared(yTrue: number[], yPred: number[]): number {
  const m = mean(yTrue);
  const ssRes = yTrue.reduce((s, y, i) => s + (y - yPred[i]) ** 2, 0);
  const ssTot = yTrue.reduce((s, y) => s + (y - m) ** 2, 0);
  return ssTot > 0 ? 1 - ssRes / ssTot : 0;
}

export function trace(M: number[][]): number {
  let s = 0;
  for (let i = 0; i < M.length; i++) s += M[i][i] || 0;
  return s;
}

export function matInv(A: number[][]): number[][] {
  const n = A.length;
  const augmented = A.map((row, i) => [
    ...row,
    ...Array.from({ length: n }, (_, j) => (i === j ? 1 : 0)),
  ]);
  for (let col = 0; col < n; col++) {
    let maxRow = col;
    for (let row = col + 1; row < n; row++) {
      if (Math.abs(augmented[row][col]) > Math.abs(augmented[maxRow][col])) maxRow = row;
    }
    [augmented[col], augmented[maxRow]] = [augmented[maxRow], augmented[col]];
    const pivot = augmented[col][col];
    for (let j = 0; j < 2 * n; j++) augmented[col][j] /= pivot;
    for (let row = 0; row < n; row++) {
      if (row !== col) {
        const factor = augmented[row][col];
        for (let j = 0; j < 2 * n; j++) augmented[row][j] -= factor * augmented[col][j];
      }
    }
  }
  return augmented.map((row) => row.slice(n));
}

export function computeSingularValues(A: number[][]): number[] {
  const n = A.length;
  const vals: number[] = [];
  const B = A.map((r) => [...r]);
  for (let iter = 0; iter < 50; iter++) {
    let maxOff = 0;
    let p = 0;
    let q = 0;
    for (let i = 0; i < n; i++) {
      for (let j = i + 1; j < n; j++) {
        if (Math.abs(B[i][j]) > maxOff) {
          maxOff = Math.abs(B[i][j]);
          p = i;
          q = j;
        }
      }
    }
    if (maxOff < 1e-10) break;
    const beta = (B[q][q] - B[p][p]) / (2 * B[p][q]);
    const t = Math.sign(beta) / (Math.abs(beta) + Math.sqrt(beta * beta + 1));
    const c = 1 / Math.sqrt(1 + t * t);
    const s = t * c;
    for (let i = 0; i < n; i++) {
      const ip = B[i][p];
      const iq = B[i][q];
      B[i][p] = c * ip - s * iq;
      B[i][q] = s * ip + c * iq;
    }
    for (let j = 0; j < n; j++) {
      const pj = B[p][j];
      const qj = B[q][j];
      B[p][j] = c * pj - s * qj;
      B[q][j] = s * pj + c * qj;
    }
  }
  for (let i = 0; i < n; i++) {
    const v = Math.abs(B[i][i]);
    if (v > 1e-10) vals.push(v);
  }
  return vals.sort((a, b) => b - a);
}

export function svdDecompose(X: number[][]): { U: number[][]; S: number[]; Vt: number[][] } {
  const n = X.length;
  const p = X[0].length;
  const XtX = matMul(matTranspose(X), X);
  const S = computeSingularValues(XtX).map((s) => Math.sqrt(s));
  const Vt = matTranspose(matIdentity(p));
  const U = X.map((row) => row.map(() => 0));
  for (let j = 0; j < Math.min(n, p); j++) {
    if (S[j] > 1e-10) {
      const v = Vt[j];
      const Xv = matVecMul(X, v);
      const sInv = 1 / S[j];
      for (let i = 0; i < n; i++) U[i][j] = Xv[i] * sInv;
    }
  }
  return { U, S, Vt };
}

export function sagSolver(X: number[][], y: number[], alpha: number, maxIter: number): number[] {
  const n = X.length;
  const p = X[0].length;
  const betas = new Array(p).fill(0);
  const gradients: number[][] = Array.from({ length: n }, () => new Array(p).fill(0));
  const avgGrad = new Array(p).fill(0);
  const L =
    X.reduce((max, row) => Math.max(max, row.reduce((s, x) => s + x * x, 0)), 0) / n + alpha;
  const step = 1 / L;

  for (let iter = 0; iter < maxIter; iter++) {
    const idx = Math.floor(Math.random() * n);
    const pred = betas.reduce((s, b, j) => s + b * X[idx][j], 0);
    const residual = pred - y[idx];
    const newGrad = X[idx].map((x) => x * residual);
    for (let j = 0; j < p; j++) {
      avgGrad[j] += (newGrad[j] - gradients[idx][j]) / n;
      gradients[idx][j] = newGrad[j];
    }
    for (let j = 0; j < p; j++) {
      betas[j] -= step * (avgGrad[j] + alpha * betas[j]);
    }
  }
  return betas;
}
