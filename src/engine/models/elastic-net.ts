// ============================================================================
// Elastic Net Regression — pure numerical core
//
// Coordinate-descent solver for the elastic-net penalty (L1 + L2 mix). Pure,
// side-effect-free math extracted from the workspace component so it can be
// unit tested independently of React rendering state.
// ============================================================================

export function seededRandom(seed: number): number {
  const x = Math.sin(seed * 9301 + 49297) * 233280;
  return x - Math.floor(x);
}

export function softThreshold(z: number, gamma: number): number {
  if (z > gamma) return z - gamma;
  if (z < -gamma) return z + gamma;
  return 0;
}

export function mean(arr: number[]): number {
  return arr.reduce((a, b) => a + b, 0) / arr.length;
}

export function std(arr: number[]): number {
  const m = mean(arr);
  return Math.sqrt(arr.reduce((s, v) => s + (v - m) ** 2, 0) / arr.length) || 1;
}

export function standardize(mat: number[][]): { stdMat: number[][]; means: number[]; stds: number[] } {
  const nCols = mat[0]?.length || 0;
  const meansArr: number[] = [];
  const stdsArr: number[] = [];
  const stdMat = mat.map((row) => [...row]);
  for (let j = 0; j < nCols; j++) {
    const col = mat.map((row) => row[j]);
    const m = mean(col);
    const s = std(col);
    meansArr.push(m);
    stdsArr.push(s || 1);
    for (let i = 0; i < stdMat.length; i++) {
      stdMat[i][j] = (mat[i][j] - m) / (s || 1);
    }
  }
  return { stdMat, means: meansArr, stds: stdsArr };
}

export function generateCorrelatedFactorData(
  nSamples: number,
  nFeatures: number,
  nGroups: number,
  seed: number,
): { X: number[][]; y: number[]; trueBetas: number[]; featureGroups: number[] } {
  const X: number[][] = [];
  const y: number[] = [];
  const trueBetas: number[] = [];
  const featureGroups: number[] = [];
  const groupSize = Math.max(2, Math.floor(nFeatures / (nGroups + 1)));
  let gIdx = 0;
  for (let j = 0; j < nFeatures; j++) {
    if (j > 0 && j % groupSize === 0 && gIdx < nGroups) gIdx++;
    featureGroups.push(Math.min(gIdx, nGroups));
    const baseMag = (seededRandom(seed + j * 7 + gIdx * 13) - 0.5) * 4;
    trueBetas.push(baseMag > 0 ? Math.max(0.3, baseMag) : 0);
  }
  for (let i = 0; i < nSamples; i++) {
    const row: number[] = [];
    let yVal = 0;
    for (let j = 0; j < nFeatures; j++) {
      let xVal: number;
      const grp = featureGroups[j];
      if (j > 0 && grp === featureGroups[j - 1] && grp < nGroups) {
        const commonBase = (seededRandom(seed + i * 13 + grp * 997) - 0.5) * 1.5;
        const indNoise = (seededRandom(seed + i * 17 + j * 19) - 0.5) * 0.4;
        xVal = commonBase + indNoise;
      } else {
        xVal = (seededRandom(seed + i * 13 + j * 17) - 0.5) * 2;
      }
      row.push(xVal);
      yVal += trueBetas[j] * xVal;
    }
    const noise = (seededRandom(seed + i * 31) - 0.5) * 0.3;
    X.push(row);
    y.push(yVal + noise);
  }
  return { X, y, trueBetas, featureGroups };
}

export function linPred(X: number[][], beta0: number, betas: number[]): number[] {
  return X.map((row) => beta0 + row.reduce((s, xv, j) => s + xv * betas[j], 0));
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

export function residualNormalityTest(residuals: number[]): number {
  const m = mean(residuals);
  const s = std(residuals);
  if (s === 0) return 1;
  const standardized = residuals.map((r) => (r - m) / s);
  const n = residuals.length;
  let sumCubed = 0;
  let sumQuad = 0;
  for (const z of standardized) {
    sumCubed += z ** 3;
    sumQuad += z ** 4;
  }
  const skew = sumCubed / n;
  const kurt = sumQuad / n - 3;
  const jbStat = (n / 6) * (skew ** 2 + 0.25 * kurt ** 2);
  const pval = Math.exp(-jbStat / 2);
  return Math.min(1, Math.max(0, 1 - pval));
}

export function correlation(x: number[], y: number[]): number {
  const mx = mean(x);
  const my = mean(y);
  const sx = std(x);
  const sy = std(y);
  if (sx === 0 || sy === 0) return 0;
  let cov = 0;
  for (let i = 0; i < x.length; i++) {
    cov += (x[i] - mx) * (y[i] - my);
  }
  return cov / (x.length * sx * sy);
}

export interface ElasticNetResult {
  beta0: number;
  betas: number[];
  activeCount: number;
  eliminated: number[];
  trainMSE: number;
  trainMAE: number;
  valMSE: number;
  valMAE: number;
  trainR2: number;
  valR2: number;
  adjustedR2: number;
  tracePath: { alpha: number; betas: number[] }[];
  yPred: number[];
  yActual: number[];
  XStd: number[][];
  means: number[];
  stds: number[];
  converged: boolean;
  iterationsUsed: number;
  featureGroups: number[];
  residuals: number[];
  normalityPval: number;
  clusteredFeatures: { groupId: number; features: number[]; meanBeta: number }[];
}

export function solveElasticNet(
  X: number[][],
  y: number[],
  alpha: number,
  l1Ratio: number,
  maxIter: number,
  tol: number,
  standardizeFeatures: boolean,
  featureGroups: number[],
): ElasticNetResult {
  const n = X.length;
  const p = X[0]?.length || 1;
  let Xw: number[][];
  let means: number[];
  let stds: number[];
  if (standardizeFeatures) {
    const stdResult = standardize(X);
    Xw = stdResult.stdMat;
    means = stdResult.means;
    stds = stdResult.stds;
  } else {
    Xw = X.map((row) => [...row]);
    means = new Array(p).fill(0);
    stds = new Array(p).fill(1);
  }
  let beta0 = mean(y);
  let betas = new Array(p).fill(0);
  const yCentered = y.map((yi) => yi - beta0);
  let converged = false;
  let iter = 0;
  const alphaPath = [0.001, 0.005, 0.01, 0.05, 0.1, 0.5, 1.0, 2.0, 5.0, 10.0];
  const tracePath: { alpha: number; betas: number[] }[] = [];
  for (const a of alphaPath) {
    if (a > alpha) break;
    const tBetas = [...betas];
    const l1P = a * l1Ratio;
    const denom = 1 + a * (1 - l1Ratio);
    for (let it = 0; it < 50; it++) {
      for (let j = 0; j < p; j++) {
        let ps = 0;
        for (let i = 0; i < n; i++) {
          let pred = 0;
          for (let k = 0; k < p; k++) {
            if (k !== j) pred += tBetas[k] * Xw[i][k];
          }
          ps += Xw[i][j] * (yCentered[i] - pred);
        }
        tBetas[j] = softThreshold(ps / n, l1P) / denom;
      }
    }
    tracePath.push({ alpha: a, betas: [...tBetas] });
  }
  for (iter = 0; iter < maxIter; iter++) {
    let maxChange = 0;
    const l1P = alpha * l1Ratio;
    const denom = 1 + alpha * (1 - l1Ratio);
    for (let j = 0; j < p; j++) {
      let ps = 0;
      for (let i = 0; i < n; i++) {
        let pred = 0;
        for (let k = 0; k < p; k++) {
          if (k !== j) pred += betas[k] * Xw[i][k];
        }
        ps += Xw[i][j] * (yCentered[i] - pred);
      }
      const old = betas[j];
      betas[j] = softThreshold(ps / n, l1P) / denom;
      maxChange = Math.max(maxChange, Math.abs(betas[j] - old));
    }
    tracePath.push({ alpha, betas: [...betas] });
    if (maxChange < tol) {
      converged = true;
      break;
    }
  }
  if (standardizeFeatures) {
    for (let j = 0; j < p; j++) betas[j] = betas[j] / stds[j];
    beta0 = mean(y) - betas.reduce((s, bj, j) => s + bj * means[j], 0);
  }
  const activeCount = betas.filter((b) => Math.abs(b) > 1e-6).length;
  const eliminated: number[] = [];
  for (let j = 0; j < p; j++) {
    if (Math.abs(betas[j]) < 1e-6) eliminated.push(j);
  }
  const yPred = linPred(X, beta0, betas);
  const residuals = y.map((yi, i) => yi - yPred[i]);
  const normalityPval = residualNormalityTest(residuals);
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
  const k = activeCount;
  const adjustedR2 = 1 - ((1 - valR2) * (n - 1)) / (n - k - 1);
  const uniqueGroups = [...new Set(featureGroups)];
  const clusteredFeatures: { groupId: number; features: number[]; meanBeta: number }[] = [];
  for (const gId of uniqueGroups) {
    const idxs: number[] = [];
    for (let j = 0; j < p; j++) {
      if (featureGroups[j] === gId) idxs.push(j);
    }
    if (idxs.length > 0) {
      const meanB = idxs.reduce((s, idx) => s + Math.abs(betas[idx]), 0) / idxs.length;
      clusteredFeatures.push({ groupId: gId, features: idxs, meanBeta: meanB });
    }
  }
  return {
    beta0,
    betas,
    activeCount,
    eliminated,
    trainMSE,
    trainMAE,
    valMSE,
    valMAE,
    trainR2,
    valR2,
    adjustedR2,
    tracePath,
    yPred,
    yActual: y,
    XStd: Xw,
    means,
    stds,
    converged,
    iterationsUsed: iter,
    featureGroups,
    residuals,
    normalityPval,
    clusteredFeatures,
  };
}
