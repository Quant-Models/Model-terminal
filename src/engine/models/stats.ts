// ============================================================================
// Shared stats helpers — single source of truth for the ML model cores
//
// Deduped from engine/models/{lasso-regression,ridge-regression,elastic-net}
// and the DQN / DeepHedging / Mamba / PPO workspaces (#16). Bodies moved
// verbatim; `std` keeps its `|| 1` zero-variance fallback.
// ============================================================================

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
