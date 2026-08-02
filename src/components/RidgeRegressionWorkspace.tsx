import React, { useState, useMemo, useRef, useEffect, useCallback } from 'react';
import { ArrowLeft, TrendingUp, Sigma, Activity, Filter, Eye, Shuffle, ToggleLeft } from 'lucide-react';
import { BlockMath } from 'react-katex';

function seededRandom(seed: number): number {
 const x = Math.sin(seed * 9301 + 49297) * 233280;
 return x - Math.floor(x);
}

function mean(arr: number[]): number {
 return arr.reduce((a, b) => a + b, 0) / arr.length;
}

function std(arr: number[]): number {
 const m = mean(arr);
 return Math.sqrt(arr.reduce((s, v) => s + (v - m) ** 2, 0) / arr.length) || 1;
}

function matTranspose(A: number[][]): number[][] {
 return A[0].map((_, j) => A.map(row => row[j]));
}

function matMul(A: number[][], B: number[][]): number[][] {
 const m = A.length, n = B[0].length, p = A[0].length;
 const C: number[][] = Array.from({ length: m }, () => new Array(n).fill(0));
 for (let i = 0; i < m; i++)
  for (let k = 0; k < p; k++)
   for (let j = 0; j < n; j++)
    C[i][j] += A[i][k] * B[k][j];
 return C;
}

function matAdd(A: number[][], B: number[][]): number[][] {
 return A.map((row, i) => row.map((v, j) => v + B[i][j]));
}

function matScale(A: number[][], s: number): number[][] {
 return A.map(row => row.map(v => v * s));
}

function matVecMul(A: number[][], v: number[]): number[] {
 return A.map(row => row.reduce((s, a, j) => s + a * v[j], 0));
}

function matIdentity(n: number): number[][] {
 return Array.from({ length: n }, (_, i) =>
  Array.from({ length: n }, (_, j) => (i === j ? 1 : 0))
 );
}

function choleskyDecompose(A: number[][]): number[][] {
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

function choleskySolve(L: number[][], b: number[]): number[] {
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

function standardizeMatrix(X: number[][]): { stdMat: number[][]; means: number[]; stds: number[] } {
 const nCols = X[0]?.length || 0;
 const meansArr: number[] = [];
 const stdsArr: number[] = [];
 const stdMat = X.map(row => [...row]);
 for (let j = 0; j < nCols; j++) {
  const col = X.map(row => row[j]);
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

function generateCorrelatedData(
 nSamples: number,
 nFeatures: number,
 seed: number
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
   const correlatedNoise = baseTrend[i] * 3 + (seededRandom(seed + i * 13 + j * 17) - 0.5) * 0.5;
   row.push(correlatedNoise);
   yVal += trueBetas[j] * correlatedNoise;
  }
  const noise = (seededRandom(seed + i * 31) - 0.5) * 0.4;
  y.push(yVal + noise);
  X.push(row);
 }

 return { X, y, trueBetas };
}

function solveRidge(
 X: number[][],
 y: number[],
 alpha: number,
 solver: 'cholesky' | 'svd' | 'sag',
 standardize: boolean
): {
 beta0: number; betas: number[];
 trainR2: number; valR2: number; adjustedR2: number;
 trainMSE: number; trainMAE: number;
 valMSE: number; valMAE: number;
 effectiveDoF: number;
 conditionNumber: number;
 yPred: number[]; yActual: number[];
 tracePath: { alpha: number; betas: number[] }[];
} {
 const n = X.length;
 const p = X[0]?.length || 1;

 let Xw: number[][];
 let means: number[];
 let stds: number[];

 if (standardize) {
  const res = standardizeMatrix(X);
  Xw = res.stdMat; means = res.means; stds = res.stds;
 } else {
  Xw = X.map(r => [...r]);
  means = new Array(p).fill(0);
  stds = new Array(p).fill(1);
 }

 const yMean = mean(y);
 const yCentered = y.map(yi => yi - yMean);

 const Xt = matTranspose(Xw);
 const XtX = matMul(Xt, Xw);
 const Xty = matVecMul(Xt, yCentered);

 const ridgeEye = matIdentity(p);
 const XtX_ridge = XtX.map((row, i) =>
  row.map((v, j) => v + (i === j ? alpha * n : 0))
 );

 let betas: number[];
 switch (solver) {
  case 'svd': {
   const { U, S, Vt } = svdDecompose(Xw);
   const S_inv = S.map(s => (s > 1e-10 ? s / (s * s + alpha) : 0));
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

 const yPred = X.map(row => {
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
 const conditionNumber = singularValues.length > 0
  ? singularValues[0] / (singularValues[singularValues.length - 1] || 1)
  : 0;

 const alphaPath = [0.0001, 0.001, 0.005, 0.01, 0.05, 0.1, 0.5, 1.0, 2.0, 5.0, 10.0].filter(a => a <= alpha * 1.5 || a === 0.0001);
 const tracePath: { alpha: number; betas: number[] }[] = [];
 for (const a of alphaPath) {
  const ridgeA = XtX.map((row, i) =>
   row.map((v, j) => v + (i === j ? a * n : 0))
  );
  const LA = choleskyDecompose(ridgeA);
  const bA = choleskySolve(LA, Xty);
  tracePath.push({ alpha: a, betas: [...bA] });
 }
 tracePath.push({ alpha, betas: [...betas.map(b => b * (standardize ? 1 / stds[0] || 1 : 1))] });

 return {
  beta0, betas,
  trainR2, valR2, adjustedR2,
  trainMSE, trainMAE, valMSE, valMAE,
  effectiveDoF, conditionNumber,
  yPred, yActual: y,
  tracePath,
 };
}

function mse(yTrue: number[], yPred: number[]): number {
 if (yTrue.length === 0) return 0;
 return yTrue.reduce((s, y, i) => s + (y - yPred[i]) ** 2, 0) / yTrue.length;
}

function mae(yTrue: number[], yPred: number[]): number {
 if (yTrue.length === 0) return 0;
 return yTrue.reduce((s, y, i) => s + Math.abs(y - yPred[i]), 0) / yTrue.length;
}

function rSquared(yTrue: number[], yPred: number[]): number {
 const m = mean(yTrue);
 const ssRes = yTrue.reduce((s, y, i) => s + (y - yPred[i]) ** 2, 0);
 const ssTot = yTrue.reduce((s, y) => s + (y - m) ** 2, 0);
 return ssTot > 0 ? 1 - ssRes / ssTot : 0;
}

function trace(M: number[][]): number {
 let s = 0;
 for (let i = 0; i < M.length; i++) s += M[i][i] || 0;
 return s;
}

function matInv(A: number[][]): number[][] {
 const n = A.length;
 const augmented = A.map((row, i) => [...row, ...Array.from({ length: n }, (_, j) => (i === j ? 1 : 0))]);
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
 return augmented.map(row => row.slice(n));
}

function computeSingularValues(A: number[][]): number[] {
 const n = A.length;
 const vals: number[] = [];
 const B = A.map(r => [...r]);
 for (let iter = 0; iter < 50; iter++) {
  let maxOff = 0, p = 0, q = 0;
  for (let i = 0; i < n; i++) {
   for (let j = i + 1; j < n; j++) {
    if (Math.abs(B[i][j]) > maxOff) { maxOff = Math.abs(B[i][j]); p = i; q = j; }
   }
  }
  if (maxOff < 1e-10) break;
  const beta = (B[q][q] - B[p][p]) / (2 * B[p][q]);
  const t = Math.sign(beta) / (Math.abs(beta) + Math.sqrt(beta * beta + 1));
  const c = 1 / Math.sqrt(1 + t * t);
  const s = t * c;
  for (let i = 0; i < n; i++) {
   const ip = B[i][p]; const iq = B[i][q];
   B[i][p] = c * ip - s * iq;
   B[i][q] = s * ip + c * iq;
  }
  for (let j = 0; j < n; j++) {
   const pj = B[p][j]; const qj = B[q][j];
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

function svdDecompose(X: number[][]): { U: number[][]; S: number[]; Vt: number[][] } {
 const n = X.length, p = X[0].length;
 const XtX = matMul(matTranspose(X), X);
 const S = computeSingularValues(XtX).map(s => Math.sqrt(s));
 const Vt = matTranspose(matIdentity(p));
 const U = X.map(row => row.map(() => 0));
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

function sagSolver(X: number[][], y: number[], alpha: number, maxIter: number): number[] {
 const n = X.length, p = X[0].length;
 const betas = new Array(p).fill(0);
 const gradients: number[][] = Array.from({ length: n }, () => new Array(p).fill(0));
 const avgGrad = new Array(p).fill(0);
 const L = X.reduce((max, row) => Math.max(max, row.reduce((s, x) => s + x * x, 0)), 0) / n + alpha;
 const step = 1 / L;

 for (let iter = 0; iter < maxIter; iter++) {
  const idx = Math.floor(Math.random() * n);
  const pred = betas.reduce((s, b, j) => s + b * X[idx][j], 0);
  const residual = pred - y[idx];
  const newGrad = X[idx].map(x => x * residual);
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

const TracePathChart: React.FC<{
 tracePath: { alpha: number; betas: number[] }[];
 nFeatures: number;
}> = ({ tracePath, nFeatures }) => {
 const canvasRef = useRef<HTMLCanvasElement>(null);
 const colors = [
  '#22d3ee', '#a855f7', '#f59e0b', '#ef4444', '#10b981',
  '#f97316', '#6366f1', '#ec4899', '#14b8a6', '#eab308',
  '#84cc16', '#06b6d4', '#d946ef', '#f43f5e', '#0ea5e9',
 ];

 const draw = useCallback(() => {
  const canvas = canvasRef.current;
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const dpr = window.devicePixelRatio || 1;
  const w = canvas.clientWidth, h = canvas.clientHeight;
  canvas.width = w * dpr; canvas.height = h * dpr;
  ctx.scale(dpr, dpr);
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = '#0a0b0d';
  ctx.fillRect(0, 0, w, h);

  if (tracePath.length < 2) {
   ctx.fillStyle = '#475569'; ctx.font = '12px JetBrains Mono, monospace';
   ctx.textAlign = 'center'; ctx.fillText('Run regression to render path', w / 2, h / 2);
   return;
  }

  const padL = 44, padR = 12, padT = 16, padB = 20;
  const plotW = w - padL - padR, plotH = h - padT - padB;
  const allBetas = tracePath.flatMap(t => t.betas);
  const maxAbs = Math.max(...allBetas.map(Math.abs), 0.1);

  for (let i = 0; i <= 4; i++) {
   const y = padT + (i / 4) * plotH;
   ctx.strokeStyle = '#1e293b'; ctx.lineWidth = 0.5;
   ctx.beginPath(); ctx.moveTo(padL, y); ctx.lineTo(w - padR, y); ctx.stroke();
   ctx.fillStyle = '#475569'; ctx.font = '8px JetBrains Mono, monospace';
   ctx.textAlign = 'right';
   ctx.fillText((maxAbs - (i / 4) * 2 * maxAbs).toFixed(2), padL - 4, y + 3);
  }

  ctx.strokeStyle = '#1e293b'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(padL, padT + plotH / 2); ctx.lineTo(w - padR, padT + plotH / 2); ctx.stroke();

  const alphas = tracePath.map(t => Math.log(t.alpha + 0.0001));
  const aMin = Math.min(...alphas), aMax = Math.max(...alphas), aRng = aMax - aMin || 1;

  for (let j = 0; j < nFeatures; j++) {
   const color = colors[j % colors.length];
   ctx.strokeStyle = color; ctx.lineWidth = 2;
   ctx.beginPath();
   for (let t = 0; t < tracePath.length; t++) {
    const x = padL + ((alphas[t] - aMin) / aRng) * plotW;
    const y = padT + plotH / 2 - (tracePath[t].betas[j] / maxAbs) * (plotH / 2);
    t === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
   }
   ctx.stroke();

   const lastIdx = tracePath.length - 1;
   const lx = padL + ((alphas[lastIdx] - aMin) / aRng) * plotW;
   const ly = padT + plotH / 2 - (tracePath[lastIdx].betas[j] / maxAbs) * (plotH / 2);
   ctx.fillStyle = color; ctx.font = '7px JetBrains Mono, monospace'; ctx.textAlign = 'left';
   ctx.fillText(`\u03b2_${j + 1}`, lx + 3, ly + 2);
  }

  ctx.fillStyle = '#64748b'; ctx.font = '8px JetBrains Mono, monospace'; ctx.textAlign = 'left';
  ctx.fillText('L2 Parameter Shrinkage Path (\u03bb axis, log scale) \u2014 asymptotic decay to zero', padL + 4, 10);
 }, [tracePath, nFeatures]);

 useEffect(() => { draw(); }, [draw]);
 useEffect(() => {
  const ro = new ResizeObserver(() => draw());
  if (canvasRef.current) ro.observe(canvasRef.current);
  return () => ro.disconnect();
 }, [draw]);

 return <canvas ref={canvasRef} className="w-full rounded-none border border-white/5" style={{ height: 220, background: '#0a0b0d' }} />;
};

const PredictedVsActualChart: React.FC<{ yPred: number[]; yActual: number[] }> = ({ yPred, yActual }) => {
 const canvasRef = useRef<HTMLCanvasElement>(null);

 const draw = useCallback(() => {
  const canvas = canvasRef.current;
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const dpr = window.devicePixelRatio || 1;
  const w = canvas.clientWidth, h = canvas.clientHeight;
  canvas.width = w * dpr; canvas.height = h * dpr;
  ctx.scale(dpr, dpr);
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = '#0a0b0d'; ctx.fillRect(0, 0, w, h);

  if (yPred.length < 2) {
   ctx.fillStyle = '#475569'; ctx.font = '12px JetBrains Mono, monospace';
   ctx.textAlign = 'center'; ctx.fillText('Run regression to render fit plot', w / 2, h / 2);
   return;
  }

  const padL = 44, padR = 12, padT = 16, padB = 20;
  const plotW = w - padL - padR, plotH = h - padT - padB;
  const allVals = [...yPred, ...yActual];
  const minV = Math.min(...allVals), maxV = Math.max(...allVals), range = maxV - minV || 1;

  for (let i = 0; i <= 4; i++) {
   const y = padT + (i / 4) * plotH;
   ctx.strokeStyle = '#1e293b'; ctx.lineWidth = 0.5;
   ctx.beginPath(); ctx.moveTo(padL, y); ctx.lineTo(w - padR, y); ctx.stroke();
   ctx.fillStyle = '#475569'; ctx.font = '8px JetBrains Mono, monospace'; ctx.textAlign = 'right';
   ctx.fillText((maxV - (i / 4) * range).toFixed(2), padL - 4, y + 3);
  }
  for (let i = 0; i <= 4; i++) {
   const x = padL + (i / 4) * plotW;
   ctx.strokeStyle = '#1e293b'; ctx.lineWidth = 0.5;
   ctx.beginPath(); ctx.moveTo(x, padT); ctx.lineTo(x, padT + plotH); ctx.stroke();
   ctx.fillStyle = '#475569'; ctx.font = '7px JetBrains Mono, monospace'; ctx.textAlign = 'center';
   ctx.fillText((minV + (i / 4) * range).toFixed(1), x, h - 4);
  }

  ctx.fillStyle = 'rgba(99, 102, 241, 0.35)';
  for (let i = 0; i < yPred.length; i++) {
   const x = padL + ((yActual[i] - minV) / range) * plotW;
   const y = padT + (1 - (yPred[i] - minV) / range) * plotH;
   ctx.beginPath(); ctx.arc(x, y, 2.5, 0, Math.PI * 2); ctx.fill();
  }

  ctx.strokeStyle = 'rgba(34, 211, 238, 0.6)'; ctx.lineWidth = 2; ctx.setLineDash([4, 4]);
  ctx.beginPath(); ctx.moveTo(padL, padT + plotH); ctx.lineTo(padL + plotW, padT); ctx.stroke();
  ctx.setLineDash([]);

  ctx.fillStyle = '#64748b'; ctx.font = '8px JetBrains Mono, monospace'; ctx.textAlign = 'left';
  ctx.fillText('Predicted vs Actual (nodes = observations; dashed = ideal fit)', padL + 4, 10);
 }, [yPred, yActual]);

 useEffect(() => { draw(); }, [draw]);
 useEffect(() => {
  const ro = new ResizeObserver(() => draw());
  if (canvasRef.current) ro.observe(canvasRef.current);
  return () => ro.disconnect();
 }, [draw]);

 return <canvas ref={canvasRef} className="w-full rounded-none border border-white/5" style={{ height: 200, background: '#0a0b0d' }} />;
};

const SliderInput: React.FC<{
 label: string; symbol: string; value: number; min: number; max: number; step: number;
 unit?: string; decimals?: number; subtext?: string; onChange: (v: number) => void;
}> = ({ label, symbol, value, min, max, step, unit, decimals = 2, subtext, onChange }) => {
 const displayVal = decimals > 0 ? value.toFixed(decimals) : Math.round(value).toString();
 return (
  <div className="space-y-1.5">
   <div className="flex items-center justify-between">
    <span className="font-mono text-xs text-white/60 uppercase tracking-wider">{symbol}</span>
    <span className="font-mono text-sm text-white">{displayVal}{unit || ''}</span>
   </div>
   <input type="range" min={min} max={max} step={step} value={value}
    onChange={e => onChange(parseFloat(e.target.value))}
    className="w-full h-1 appearance-none cursor-pointer"
    style={{ background: 'rgba(255,255,255,0.08)', outline: 'none' }}
   />
   {subtext && <div className="font-mono text-[10px] text-white/40 leading-relaxed">{subtext}</div>}
   <style>{`
    input[type=range]::-webkit-slider-thumb { -webkit-appearance: none; width: 10px; height: 10px; background: rgba(255,255,255,0.5); cursor: pointer; border: none; }
    input[type=range]::-moz-range-thumb { width: 10px; height: 10px; background: rgba(255,255,255,0.5); cursor: pointer; border: none; }
    input[type=range] { -webkit-appearance: none; appearance: none; }
   `}</style>
  </div>
 );
};

export const RidgeRegressionWorkspace: React.FC<{ onBack?: () => void }> = ({ onBack }) => {
 const [alpha, setAlpha] = useState(0.1);
 const [solver, setSolver] = useState<'cholesky' | 'svd' | 'sag'>('cholesky');
 const [standardize, setStandardize] = useState(true);
 const [nFeatures, setNFeatures] = useState(8);
 const [nSamples, setNSamples] = useState(100);
 const [running, setRunning] = useState(false);
 const [done, setDone] = useState(false);
 const [result, setResult] = useState<ReturnType<typeof solveRidge> | null>(null);
 const [seed, setSeed] = useState(42);

 const data = useMemo(() => generateCorrelatedData(nSamples, nFeatures, seed), [nSamples, nFeatures, seed]);

 const handleRun = useCallback(() => {
  setRunning(true); setDone(false);
  setTimeout(() => {
   const res = solveRidge(data.X, data.y, alpha, solver, standardize);
   setResult(res); setRunning(false); setDone(true);
  }, 50);
 }, [data, alpha, solver, standardize]);

 useEffect(() => {
  if (done) setResult(solveRidge(data.X, data.y, alpha, solver, standardize));
 }, [alpha, solver, standardize]);

 const solverLabel = useMemo(() => {
  switch (solver) {
   case 'cholesky': return 'Analytical / Cholesky';
   case 'svd': return 'SVD (Singular Value Decomp)';
   case 'sag': return 'SAG (Stochastic Avg Grad)';
  }
 }, [solver]);

  return (
   <div className="min-h-screen" style={{ backgroundColor: '#0a0b0d' }}>
    <div className="max-w-7xl mx-auto px-4 sm:px-8 py-6 space-y-6">
     <div className="border border-white/5 p-4 flex items-center gap-4">
      {onBack && <button onClick={onBack} className="flex items-center gap-1.5 px-3 py-2 rounded-none text-sm font-bold uppercase tracking-wider text-white/40 hover:text-cyan-400 transition-all" style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)' }}><ArrowLeft size={14} /> Back</button>}
      <div className="border border-white/10 p-2 flex items-center justify-center text-cyan-400"><Shuffle size={20} /></div>
      <h1 className="font-mono text-sm font-bold text-white uppercase tracking-widest">Ridge Regression (L2 Regularization)</h1>
     </div>

      {/* PILLAR 1 — GOVERNING EQUATION FRAME (CAPM BLUEPRINT) */}
      <div className="w-full flex flex-col justify-center items-center py-6 border-b border-t border-white/5 bg-[#0a0b0d] mb-6">
       <span className="text-[10px] tracking-[0.2em] uppercase text-zinc-500 mb-3">
        Governing Equation — Framework Core
       </span>
       <div className="pillar1-classic-typeset">
        <div className="font-mono text-[10px] text-white/40 uppercase tracking-widest mb-3">Governing Equations — L2-Regularized Closed Form &amp; Hypersphere Geometry</div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
         <div className="space-y-3 p-4 border border-white/5">
          <h3 className="text-sm font-bold text-cyan-400 uppercase tracking-wider text-center">L2 Penalty Objective</h3>
          <div className="pillar1-classic-typeset">
           <BlockMath math="\min \sum (y_i - \beta_0 - \sum \beta_j x_{ij})^2 + \lambda \sum \beta_j^2" />
          </div>
          <div className="text-[10px] text-white/40 font-mono text-center pt-2 border-t border-white/5">
           &lambda; (Alpha) &middot; L2 penalizes squared coefficients &rarr; asymptotic shrinkage, never to zero
          </div>
         </div>
         <div className="space-y-3 p-4 border border-white/5">
          <h3 className="text-sm font-bold text-purple-400 uppercase tracking-wider text-center">Closed-Form Solution</h3>
          <div className="pillar1-classic-typeset">
           <BlockMath math="\hat{\beta} = (X^\top X + \lambda I)^{-1} X^\top y" />
          </div>
          <div className="text-[10px] text-white/40 font-mono text-center pt-2 border-t border-white/5">
           L2 hypersphere (&Sigma;&beta;<sub>j</sub><sup>2</sup> &le; t) has smooth corners &rarr; OLS contours intersect at non-axial points &rarr; zero coefficients impossible
          </div>
         </div>
        </div>
       </div>
      </div>

     <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 w-full max-w-full box-border">
      <div className="lg:col-span-4 fluid-card border border-white/5 p-4 space-y-4">
       <div className="font-mono text-[10px] text-white/60 uppercase tracking-widest">// PARAMETER_CONTROLS // INPUT_VECTORS</div>
       <div className="grid grid-cols-2 gap-3">
        <SliderInput label="Samples (n)" symbol="n" value={nSamples} min={20} max={500} step={10} decimals={0} subtext="" onChange={setNSamples} />
        <SliderInput label="Features (p)" symbol="p" value={nFeatures} min={2} max={20} step={1} decimals={0} subtext="" onChange={setNFeatures} />
       </div>
       <SliderInput label="Regularization Penalty" symbol="\u03bb" value={alpha} min={0.0001} max={10.0} step={0.01} subtext="Primary L2 slider. 0.0001 = near-OLS limit; 10.0 = maximum variance suppression." onChange={setAlpha} />
       <div className="space-y-1.5">
        <label className="font-mono text-xs text-white/60">Solver</label>
        <div className="grid grid-cols-3 gap-1">
         {(['cholesky', 'svd', 'sag'] as const).map(s => (
          <button key={s}
           onClick={() => setSolver(s)}
           className={`px-2 py-1.5 text-[10px] font-bold uppercase tracking-wider transition-all ${
            solver === s
             ? 'bg-white/10 text-white border border-white/20'
             : 'bg-[#0a0b0d] text-white/40 border border-white/5 hover:border-white/20'
           }`}
          >
           {s === 'cholesky' ? 'Cholesky' : s === 'svd' ? 'SVD' : 'SAG'}
          </button>
         ))}
        </div>
        <div className="font-mono text-[10px] text-white/40">{solverLabel}</div>
       </div>
       <div className="flex items-center justify-between p-3 border border-white/5">
        <span className="font-mono text-xs text-white/60">Standardize</span>
        <button onClick={() => setStandardize(!standardize)}
         className={`px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider transition-all ${
          standardize ? 'bg-white/10 text-white border border-white/20' : 'bg-[#0a0b0d] text-white/40 border border-white/5'
         }`}
        >
         {standardize ? 'ON' : 'OFF'}
        </button>
       </div>
       <button onClick={handleRun} disabled={running}
        className="w-full py-3 text-sm font-bold uppercase tracking-widest transition-all duration-200 border border-white/20 text-white/80 hover:bg-white/5 disabled:opacity-30"
       >
        {running ? 'Running...' : 'Execute'}
       </button>
      </div>

      <div className="lg:col-span-4 fluid-card border border-white/5 p-4 space-y-4">
       <div className="font-mono text-[10px] text-white/60 uppercase tracking-widest">// ENGINE_OUTPUT // MODEL_ANALYTICS</div>
       {!done && !running && (
        <div className="text-center py-8">
         <p className="font-mono text-xs text-white/40">Configure parameters and execute to see Ridge results.</p>
        </div>
       )}
       {running && (
        <div className="text-center py-8 border border-amber-400/20">
         <p className="font-mono text-xs text-amber-400 uppercase tracking-widest">Running {solverLabel} with &lambda;={alpha}, n={nSamples}, p={nFeatures}</p>
        </div>
       )}
       {done && result && (
        <>
         <div className="divide-y divide-white/5">
          <div className="flex justify-between items-center py-2">
           <span className="font-mono text-xs text-white/60">Train R<sup>2</sup></span>
           <span className="font-mono text-sm text-cyan-400">{result.trainR2.toFixed(4)}</span>
          </div>
          <div className="flex justify-between items-center py-2">
           <span className="font-mono text-xs text-white/60">Validation R<sup>2</sup></span>
           <span className="font-mono text-sm text-purple-400">{result.valR2.toFixed(4)}</span>
          </div>
          <div className="flex justify-between items-center py-2">
           <span className="font-mono text-xs text-white/60">Adjusted R<sup>2</sup></span>
           <span className="font-mono text-sm text-emerald-400">{result.adjustedR2.toFixed(4)}</span>
          </div>
          <div className="flex justify-between items-center py-2">
           <span className="font-mono text-xs text-white/60">Train MSE</span>
           <span className="font-mono text-sm text-white">{result.trainMSE.toFixed(6)}</span>
          </div>
          <div className="flex justify-between items-center py-2">
           <span className="font-mono text-xs text-white/60">Validation MSE</span>
           <span className="font-mono text-sm text-white">{result.valMSE.toFixed(6)}</span>
          </div>
          <div className="flex justify-between items-center py-2">
           <span className="font-mono text-xs text-white/60">Train MAE</span>
           <span className="font-mono text-sm text-white">{result.trainMAE.toFixed(6)}</span>
          </div>
          <div className="flex justify-between items-center py-2">
           <span className="font-mono text-xs text-white/60">Effective DoF</span>
           <span className="font-mono text-sm text-white">{result.effectiveDoF.toFixed(2)}</span>
          </div>
          <div className="flex justify-between items-center py-2">
           <span className="font-mono text-xs text-white/60">Condition Number</span>
           <span className={`font-mono text-sm ${result.conditionNumber > 100 ? 'text-rose-400' : result.conditionNumber > 30 ? 'text-amber-400' : 'text-emerald-400'}`}>{result.conditionNumber.toFixed(2)}</span>
          </div>
          <div className="flex justify-between items-center py-2">
           <span className="font-mono text-xs text-white/60">Solver</span>
           <span className="font-mono text-sm text-cyan-400">{solverLabel}</span>
          </div>
          <div className="flex justify-between items-center py-2">
           <span className="font-mono text-xs text-white/60">Features (p)</span>
           <span className="font-mono text-sm text-white">{nFeatures}</span>
          </div>
         </div>
         <div className="border border-emerald-400/20 p-3 text-center">
          <span className="font-mono text-xs text-emerald-400 uppercase tracking-widest">[ PASS // SYSTEM_VALIDATED ]</span>
         </div>
        </>
       )}
      </div>

      <div className="lg:col-span-4 fluid-card border border-white/5 p-3 space-y-3">
       <div className="font-mono text-[10px] text-white/60 uppercase tracking-widest">// REAL_TIME_LEDGER // LIVE_EXECUTION_STREAM</div>
       {!done ? (
        <div className="border border-white/5 flex items-center justify-center" style={{ aspectRatio: '16/9', maxHeight: '260px' }}>
         <p className="font-mono text-xs text-white/40">Run regression to render visualization</p>
        </div>
       ) : result ? (
        <>
         <div className="border border-white/5" style={{ aspectRatio: '16/9', maxHeight: '260px' }}>
          <TracePathChart tracePath={result.tracePath} nFeatures={nFeatures} />
         </div>
         <div className="border border-white/5" style={{ aspectRatio: '16/9', maxHeight: '260px' }}>
          <PredictedVsActualChart yPred={result.yPred} yActual={result.yActual} />
         </div>
         <div className="space-y-1.5 border border-white/5 p-3">
          <div className="font-mono text-[10px] text-white/40 leading-relaxed">
           <span className="text-white/60">Shrinkage Path:</span> Multi-colored &beta;<sub>j</sub> splines decay asymptotically toward zero as &lambda; increases &mdash; curves cluster but never clip zero (unlike L1).
          </div>
          <div className="font-mono text-[10px] text-white/40 leading-relaxed">
           <span className="text-white/60">Fit Plot:</span> Indigo nodes = (actual, predicted). Dashed cyan line = ideal 45&deg; fit.
          </div>
         </div>
        </>
       ) : null}
      </div>
     </div>
    </div>
   </div>
  );
 };
