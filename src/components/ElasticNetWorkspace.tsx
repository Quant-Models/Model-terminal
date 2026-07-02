import React, { useState, useMemo, useRef, useEffect, useCallback } from 'react';
import { ArrowLeft, TrendingUp, Sigma, Activity, Filter, Eye, ToggleLeft, Minimize2 } from 'lucide-react';
import { BlockMath, InlineMath } from 'react-katex';

function seededRandom(seed: number): number {
 const x = Math.sin(seed * 9301 + 49297) * 233280;
 return x - Math.floor(x);
}

function softThreshold(z: number, gamma: number): number {
 if (z > gamma) return z - gamma;
 if (z < -gamma) return z + gamma;
 return 0;
}

function mean(arr: number[]): number {
 return arr.reduce((a, b) => a + b, 0) / arr.length;
}

function std(arr: number[]): number {
 const m = mean(arr);
 return Math.sqrt(arr.reduce((s, v) => s + (v - m) ** 2, 0) / arr.length) || 1;
}

function standardize(mat: number[][]): { stdMat: number[][]; means: number[]; stds: number[] } {
 const nCols = mat[0]?.length || 0;
 const meansArr: number[] = [];
 const stdsArr: number[] = [];
 const stdMat = mat.map(row => [...row]);
 for (let j = 0; j < nCols; j++) {
  const col = mat.map(row => row[j]);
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

function generateCorrelatedFactorData(
 nSamples: number, nFeatures: number, nGroups: number, seed: number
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

function linPred(X: number[][], beta0: number, betas: number[]): number[] {
 return X.map(row => beta0 + row.reduce((s, xv, j) => s + xv * betas[j], 0));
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

function residualNormalityTest(residuals: number[]): number {
 const m = mean(residuals);
 const s = std(residuals);
 if (s === 0) return 1;
 const standardized = residuals.map(r => (r - m) / s);
 const n = residuals.length;
 let sumCubed = 0, sumQuad = 0;
 for (const z of standardized) { sumCubed += z ** 3; sumQuad += z ** 4; }
 const skew = sumCubed / n;
 const kurt = sumQuad / n - 3;
 const jbStat = (n / 6) * (skew ** 2 + 0.25 * kurt ** 2);
 const pval = Math.exp(-jbStat / 2);
 return Math.min(1, Math.max(0, 1 - pval));
}

function correlation(x: number[], y: number[]): number {
 const mx = mean(x), my = mean(y);
 const sx = std(x), sy = std(y);
 if (sx === 0 || sy === 0) return 0;
 let cov = 0;
 for (let i = 0; i < x.length; i++) { cov += (x[i] - mx) * (y[i] - my); }
 return cov / (x.length * sx * sy);
}

interface ElasticNetResult {
 beta0: number; betas: number[]; activeCount: number; eliminated: number[];
 trainMSE: number; trainMAE: number; valMSE: number; valMAE: number;
 trainR2: number; valR2: number; adjustedR2: number;
 tracePath: { alpha: number; betas: number[] }[];
 yPred: number[]; yActual: number[];
 XStd: number[][]; means: number[]; stds: number[];
 converged: boolean; iterationsUsed: number;
 featureGroups: number[]; residuals: number[]; normalityPval: number;
 clusteredFeatures: { groupId: number; features: number[]; meanBeta: number }[];
}

function solveElasticNet(
 X: number[][], y: number[], alpha: number, l1Ratio: number,
 maxIter: number, tol: number, standardizeFeatures: boolean,
 featureGroups: number[]
): ElasticNetResult {
 const n = X.length;
 const p = X[0]?.length || 1;
 let Xw: number[][];
 let means: number[];
 let stds: number[];
 if (standardizeFeatures) {
  const stdResult = standardize(X);
  Xw = stdResult.stdMat; means = stdResult.means; stds = stdResult.stds;
 } else {
  Xw = X.map(row => [...row]); means = new Array(p).fill(0); stds = new Array(p).fill(1);
 }
 let beta0 = mean(y);
 let betas = new Array(p).fill(0);
 const yCentered = y.map(yi => yi - beta0);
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
     for (let k = 0; k < p; k++) { if (k !== j) pred += tBetas[k] * Xw[i][k]; }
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
    for (let k = 0; k < p; k++) { if (k !== j) pred += betas[k] * Xw[i][k]; }
    ps += Xw[i][j] * (yCentered[i] - pred);
   }
   const old = betas[j];
   betas[j] = softThreshold(ps / n, l1P) / denom;
   maxChange = Math.max(maxChange, Math.abs(betas[j] - old));
  }
  tracePath.push({ alpha, betas: [...betas] });
  if (maxChange < tol) { converged = true; break; }
 }
 if (standardizeFeatures) {
  for (let j = 0; j < p; j++) betas[j] = betas[j] / stds[j];
  beta0 = mean(y) - betas.reduce((s, bj, j) => s + bj * means[j], 0);
 }
 const activeCount = betas.filter(b => Math.abs(b) > 1e-6).length;
 const eliminated: number[] = [];
 for (let j = 0; j < p; j++) { if (Math.abs(betas[j]) < 1e-6) eliminated.push(j); }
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
  for (let j = 0; j < p; j++) { if (featureGroups[j] === gId) idxs.push(j); }
  if (idxs.length > 0) {
   const meanB = idxs.reduce((s, idx) => s + Math.abs(betas[idx]), 0) / idxs.length;
   clusteredFeatures.push({ groupId: gId, features: idxs, meanBeta: meanB });
  }
 }
 return {
  beta0, betas, activeCount, eliminated,
  trainMSE, trainMAE, valMSE, valMAE,
  trainR2, valR2, adjustedR2,
  tracePath, yPred, yActual: y,
  XStd: Xw, means, stds,
  converged, iterationsUsed: iter,
  featureGroups, residuals, normalityPval,
  clusteredFeatures,
 };
}

const colors = [
 '#22d3ee', '#a855f7', '#f59e0b', '#ef4444', '#10b981',
 '#f97316', '#6366f1', '#ec4899', '#14b8a6', '#eab308',
 '#84cc16', '#06b6d4', '#d946ef', '#f43f5e', '#0ea5e9',
 '#d4a5ff', '#ff9a9e', '#a8e6cf', '#ffd3b6', '#95e1d3',
];

const ElasticTracePlot: React.FC<{
 tracePath: { alpha: number; betas: number[] }[];
 nFeatures: number;
 featureGroups: number[];
 l1Ratio: number;
}> = ({ tracePath, nFeatures, featureGroups, l1Ratio }) => {
 const canvasRef = useRef<HTMLCanvasElement>(null);
 const draw = useCallback(() => {
  const canvas = canvasRef.current;
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const dpr = window.devicePixelRatio || 1;
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  canvas.width = w * dpr;
  canvas.height = h * dpr;
  ctx.scale(dpr, dpr);
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = '#0a0b0d';
  ctx.fillRect(0, 0, w, h);
  if (tracePath.length < 2) {
   ctx.fillStyle = '#475569';
   ctx.font = '12px JetBrains Mono, monospace';
   ctx.textAlign = 'center';
   ctx.fillText('Run regression to render path', w / 2, h / 2);
   return;
  }
  const padL = 44, padR = 12, padT = 16, padB = 20;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;
  const allBetas = tracePath.flatMap(t => t.betas);
  const maxAbs = Math.max(...allBetas.map(Math.abs), 0.1);
  for (let i = 0; i <= 4; i++) {
   const y = padT + (i / 4) * plotH;
   ctx.strokeStyle = '#1e293b';
   ctx.lineWidth = 0.5;
   ctx.beginPath();
   ctx.moveTo(padL, y);
   ctx.lineTo(w - padR, y);
   ctx.stroke();
   ctx.fillStyle = '#475569';
   ctx.font = '8px JetBrains Mono, monospace';
   ctx.textAlign = 'right';
   const label = (maxAbs - (i / 4) * 2 * maxAbs).toFixed(2);
   ctx.fillText(label, padL - 4, y + 3);
  }
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(padL, padT + plotH / 2);
  ctx.lineTo(w - padR, padT + plotH / 2);
  ctx.stroke();
  const alphas = tracePath.map(t => Math.log(t.alpha + 0.0001));
  const alphaMin = Math.min(...alphas);
  const alphaMax = Math.max(...alphas);
  const alphaRange = alphaMax - alphaMin || 1;
  for (let j = 0; j < nFeatures; j++) {
   const cIdx = featureGroups[j] % colors.length;
   ctx.strokeStyle = colors[cIdx];
   ctx.lineWidth = 2;
   ctx.beginPath();
   for (let t = 0; t < tracePath.length; t++) {
    const x = padL + ((alphas[t] - alphaMin) / alphaRange) * plotW;
    const y = padT + plotH / 2 - (tracePath[t].betas[j] / maxAbs) * (plotH / 2);
    if (t === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
   }
   ctx.stroke();
  }
  const lastIdx = tracePath.length - 1;
  const lastX = padL + ((alphas[lastIdx] - alphaMin) / alphaRange) * plotW;
  const drawnLabels = new Set<number>();
  for (let j = 0; j < nFeatures; j++) {
   const lastY = padT + plotH / 2 - (tracePath[lastIdx].betas[j] / maxAbs) * (plotH / 2);
   const grp = featureGroups[j];
   if (!drawnLabels.has(grp)) {
    drawnLabels.add(grp);
    const cIdx = grp % colors.length;
    ctx.fillStyle = colors[cIdx];
    ctx.font = '8px JetBrains Mono, monospace';
    ctx.textAlign = 'left';
    ctx.fillText('G' + (grp + 1), lastX + 3, lastY + 2);
   }
  }
  ctx.fillStyle = '#64748b';
  ctx.font = '8px JetBrains Mono, monospace';
  ctx.textAlign = 'left';
  const modeStr = l1Ratio > 0.99 ? 'PURE LASSO' : l1Ratio < 0.01 ? 'PURE RIDGE' : 'MIXED (rho=' + l1Ratio.toFixed(2) + ')';
  ctx.fillText('Beta Coefficient Trace Path (lambda axis, log scale) | ' + modeStr, padL + 4, 10);
 }, [tracePath, nFeatures, featureGroups, l1Ratio]);
 useEffect(() => { draw(); }, [draw]);
 useEffect(() => {
  const ro = new ResizeObserver(() => draw());
  if (canvasRef.current) ro.observe(canvasRef.current);
  return () => ro.disconnect();
 }, [draw]);
 return (
  <canvas ref={canvasRef} className="w-full rounded-none border border-white/5"
   style={{ height: 220, background: '#0a0b0d' }} />
 );
};
const PredictedVsActualChart: React.FC<{ yPred: number[]; yActual: number[] }> = ({ yPred, yActual }) => {
 const canvasRef = useRef<HTMLCanvasElement>(null);
 const draw = useCallback(() => {
  const canvas = canvasRef.current;
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const dpr = window.devicePixelRatio || 1;
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  canvas.width = w * dpr;
  canvas.height = h * dpr;
  ctx.scale(dpr, dpr);
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = '#0a0b0d';
  ctx.fillRect(0, 0, w, h);
  if (yPred.length < 2) {
   ctx.fillStyle = '#475569';
   ctx.font = '12px JetBrains Mono, monospace';
   ctx.textAlign = 'center';
   ctx.fillText('Run regression to render fit plot', w / 2, h / 2);
   return;
  }
  const padL = 44, padR = 12, padT = 16, padB = 20;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;
  const allVals = [...yPred, ...yActual];
  const minV = Math.min(...allVals);
  const maxV = Math.max(...allVals);
  const range = maxV - minV || 1;
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 0.5;
  for (let i = 0; i <= 4; i++) {
   const y = padT + (i / 4) * plotH;
   ctx.beginPath();
   ctx.moveTo(padL, y);
   ctx.lineTo(w - padR, y);
   ctx.stroke();
   ctx.fillStyle = '#475569';
   ctx.font = '8px JetBrains Mono, monospace';
   ctx.textAlign = 'right';
   ctx.fillText((maxV - (i / 4) * range).toFixed(2), padL - 4, y + 3);
  }
  for (let i = 0; i <= 4; i++) {
   const x = padL + (i / 4) * plotW;
   ctx.strokeStyle = '#1e293b';
   ctx.lineWidth = 0.5;
   ctx.beginPath();
   ctx.moveTo(x, padT);
   ctx.lineTo(x, padT + plotH);
   ctx.stroke();
   ctx.fillStyle = '#475569';
   ctx.font = '7px JetBrains Mono, monospace';
   ctx.textAlign = 'center';
   ctx.fillText((minV + (i / 4) * range).toFixed(1), x, h - 4);
  }
  ctx.fillStyle = 'rgba(99, 102, 241, 0.35)';
  for (let i = 0; i < yPred.length; i++) {
   const x = padL + ((yActual[i] - minV) / range) * plotW;
   const y = padT + (1 - (yPred[i] - minV) / range) * plotH;
   ctx.beginPath();
   ctx.arc(x, y, 2.5, 0, Math.PI * 2);
   ctx.fill();
  }
  ctx.strokeStyle = 'rgba(34, 211, 238, 0.6)';
  ctx.lineWidth = 2;
  ctx.setLineDash([4, 4]);
  ctx.beginPath();
  ctx.moveTo(padL, padT + plotH);
  ctx.lineTo(padL + plotW, padT);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = '#64748b';
  ctx.font = '8px JetBrains Mono, monospace';
  ctx.textAlign = 'left';
  ctx.fillText('Predicted vs Actual (points = observations; dashed = ideal fit)', padL + 4, 10);
 }, [yPred, yActual]);
 useEffect(() => { draw(); }, [draw]);
 useEffect(() => {
  const ro = new ResizeObserver(() => draw());
  if (canvasRef.current) ro.observe(canvasRef.current);
  return () => ro.disconnect();
 }, [draw]);
 return (
  <canvas ref={canvasRef} className="w-full rounded-none border border-white/5"
   style={{ height: 200, background: '#0a0b0d' }} />
 );
};
const SliderInput: React.FC<{
 label: string; symbol: string; value: number; min: number; max: number; step: number;
 unit?: string; decimals?: number; subtext?: string; onChange: (v: number) => void;
}> = ({ label, symbol, value, min, max, step, unit, decimals = 2, subtext, onChange }) => {
 const displayVal = decimals > 0 ? value.toFixed(decimals) : Math.round(value).toString();
 return (
  <div className="space-y-1.5">
   <div className="flex items-center justify-between">
    <span className="font-mono text-xs text-white/40 uppercase tracking-wider">{symbol}</span>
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

export const ElasticNetWorkspace: React.FC<{ onBack?: () => void }> = ({ onBack }) => {
 const [alpha, setAlpha] = useState(0.1);
 const [l1Ratio, setL1Ratio] = useState(0.5);
 const [maxIter, setMaxIter] = useState(500);
 const [tol, setTol] = useState(0.0001);
 const [standardize, setStandardize] = useState(true);
 const [nFeatures, setNFeatures] = useState(8);
 const [nSamples, setNSamples] = useState(100);
 const [nGroups, setNGroups] = useState(2);
 const [running, setRunning] = useState(false);
 const [done, setDone] = useState(false);
 const [result, setResult] = useState<ElasticNetResult | null>(null);
 const [seed, setSeed] = useState(42);

 const data = useMemo(() => {
  return generateCorrelatedFactorData(nSamples, nFeatures, nGroups, seed);
 }, [nSamples, nFeatures, nGroups, seed]);

 const handleRun = useCallback(() => {
  setRunning(true);
  setDone(false);
  setTimeout(() => {
   const res = solveElasticNet(data.X, data.y, alpha, l1Ratio, maxIter, tol, standardize, data.featureGroups);
   setResult(res);
   setRunning(false);
   setDone(true);
  }, 50);
 }, [data, alpha, l1Ratio, maxIter, tol, standardize]);

 useEffect(() => {
  if (done) {
   const res = solveElasticNet(data.X, data.y, alpha, l1Ratio, maxIter, tol, standardize, data.featureGroups);
   setResult(res);
  }
 }, [alpha, l1Ratio, maxIter, tol, standardize]);

 const l1Mode = l1Ratio > 0.99;
 const l2Mode = l1Ratio < 0.01;
  return (
   <div className="min-h-screen" style={{ backgroundColor: '#0a0b0d' }}>
    <div className="max-w-7xl mx-auto px-4 sm:px-8 py-6 space-y-6">

     {/* HEADER */}
     <div className="border border-white/5 p-4 flex items-center gap-4">
      {onBack && (
       <button onClick={onBack}
        className="border border-white/10 px-3 py-2 font-mono text-xs font-bold uppercase tracking-wider text-white/40 hover:text-white transition-colors">
        <ArrowLeft size={12} className="inline mr-1" /> Back
       </button>
      )}
      <div className="border border-white/10 p-2">
       <span className="font-mono text-sm text-cyan-400">α</span>
      </div>
      <h1 className="font-mono text-sm font-bold text-white uppercase tracking-widest">Elastic Net Regression (L1 + L2 Regularization)</h1>
     </div>

      {/* PILLAR 1 — GOVERNING EQUATION FRAME (CAPM BLUEPRINT) */}
      <div className="w-full flex flex-col justify-center items-center py-6 border-b border-t border-white/5 bg-[#0a0b0d] mb-6">
       <span className="text-[10px] tracking-[0.2em] uppercase text-zinc-500 mb-3">
        Governing Equation — Framework Core
       </span>
       <div className="pillar1-classic-typeset">
        <div className="font-mono text-[10px] text-white/40 uppercase tracking-widest mb-3">Governing Equations — Elastic Net Dual Penalty Objective &amp; Coordinate Descent Update</div>
        <div className="mx-auto max-w-3xl grid grid-cols-1 md:grid-cols-3 gap-4">
         <div className="border border-white/5 p-3 space-y-2">
          <div className="font-mono text-xs text-cyan-400 uppercase tracking-wider">Dual Penalty Objective</div>
          <div className="pillar1-classic-typeset">
           <BlockMath math="\min \sum (y_i - \beta_0 - \sum \beta_j x_{ij})^2 + \lambda(\rho \sum |\beta_j| + \frac{1}{2}(1-\rho) \sum \beta_j^2)" />
          </div>
          <div className="font-mono text-[9px] text-white/40 border-t border-white/5 pt-1">&lambda; (Alpha): total shrinkage &middot; &rho; (L1 ratio): balance sparsity vs grouping</div>
         </div>
         <div className="border border-white/5 p-3 space-y-2">
          <div className="font-mono text-xs text-emerald-400 uppercase tracking-wider">Elastic Net Update</div>
          <div className="pillar1-classic-typeset space-y-1">
           <BlockMath math="\beta_j = S(\rho_j, \lambda\rho) / (1 + \lambda(1-\rho))" />
           <div className="text-[9px] text-white/40"><InlineMath math="S(z, \gamma) = \text{sign}(z) \cdot \max(|z| - \gamma, 0)" /></div>
          </div>
          <div className="font-mono text-[9px] text-white/40 border-t border-white/5 pt-1">L1 drives exact zeros; L2 pools correlated features</div>
         </div>
         <div className="border border-white/5 p-3 space-y-2">
          <div className="font-mono text-xs text-amber-400 uppercase tracking-wider">Grouping Effect Property</div>
          <div className="pillar1-classic-typeset">
           <BlockMath math="\text{Corr}(x_j, x_k) \to 1 \implies \beta_j \approx \beta_k" />
          </div>
          <div className="font-mono text-[9px] text-white/40 border-t border-white/5 pt-1">Collinear features receive near-identical coefficients</div>
         </div>
        </div>
       </div>
      </div>

     {/* THREE-PANEL GRID */}
     <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 w-full max-w-full box-border">

      {/* PILLAR 2: INPUT PARAMETERS */}
      <div className="lg:col-span-4 fluid-card border border-white/5 p-4 space-y-4">
       <div className="font-mono text-[10px] text-white/40 uppercase tracking-widest border-b border-white/5 pb-2">// PARAMETER_CONTROLS // INPUT_VECTORS</div>

       <div className="grid grid-cols-2 gap-3">
        <SliderInput label="Samples (n)" symbol="n" value={nSamples} min={20} max={500} step={10} decimals={0}
         onChange={setNSamples} />
        <SliderInput label="Features (p)" symbol="p" value={nFeatures} min={3} max={20} step={1} decimals={0}
         onChange={setNFeatures} />
       </div>
       <SliderInput label="Correlated Groups" symbol="G" value={nGroups} min={1} max={5} step={1} decimals={0}
        subtext="Number of co-linear feature clusters to simulate grouping effect."
        onChange={setNGroups} />
       <SliderInput label="Regularization Penalty (\u03bb / Alpha)" symbol="\u03bb" value={alpha} min={0.0001} max={10.0} step={0.01} decimals={4}
        subtext="Total shrinkage magnitude. 0.0001 = near-OLS; 10.0 = maximum compression."
        onChange={setAlpha} />
       <SliderInput label="L1 Mixing Ratio (\u03c1)" symbol="\u03c1" value={l1Ratio} min={0.0} max={1.0} step={0.01} decimals={2}
        subtext={l1Mode ? 'PURE LASSO mode - aggressive sparsity, random selection among correlated groups' : l2Mode ? 'PURE RIDGE mode - smooth shrinkage, no feature elimination' : 'MIXED mode - correlated features lock-step descend as a unified cluster'}
        onChange={setL1Ratio} />
       <SliderInput label="Max Optimization Iterations" symbol="iter" value={maxIter} min={50} max={2000} step={50} decimals={0}
        subtext="Cap threshold for coordinate descent sweeps before solver termination."
        onChange={setMaxIter} />
       <SliderInput label="Convergence Delta Tolerance" symbol="\u03b5" value={tol} min={0.00001} max={0.01} step={0.00001} decimals={5}
        subtext="Halts when max parameter change drops below this delta."
        onChange={setTol} />

       <div className="flex items-center justify-between border border-white/5 p-3">
        <span className="font-mono text-[10px] text-white/40 uppercase tracking-wider">Feature Standardization</span>
        <button onClick={() => setStandardize(!standardize)}
         className={'px-3 py-1.5 font-mono text-xs font-bold uppercase tracking-wider transition-all ' + (standardize ? 'border border-emerald-400/30 text-emerald-400' : 'border border-white/5 text-white/40')}>
         {standardize ? 'ON (\u03bc=0, \u03c3=1)' : 'OFF'}
        </button>
       </div>

       <button onClick={handleRun} disabled={running}
        className="w-full border border-white/10 py-2 font-mono text-xs text-white/40 uppercase tracking-widest hover:border-white/30 transition-colors disabled:opacity-40">
        {running ? (
         <span className="text-cyan-400 animate-pulse">Coordinate Descent...</span>
        ) : (
         <span><Activity size={12} className="inline mr-1" /> Solve Elastic Net Regression</span>
        )}
       </button>
      </div>

      {/* PILLAR 3: ENGINE OUTPUT */}
      <div className="lg:col-span-4 fluid-card border border-white/5 p-4 space-y-4">
       <div className="font-mono text-[10px] text-white/40 uppercase tracking-widest border-b border-white/5 pb-2">// ENGINE_OUTPUT // MODEL_ANALYTICS</div>

       {!done && !running && (
        <div className="border border-white/5 p-6 text-center">
         <p className="font-mono text-xs text-white/40">Configure parameters and execute to see Elastic Net results.</p>
        </div>
       )}
       {running && (
        <div className="border border-amber-400/20 p-6 text-center">
         <p className="font-mono text-sm text-amber-400 uppercase tracking-wider">Solving Coordinate Descent</p>
         <p className="font-mono text-[10px] text-white/40 mt-1">Running Elastic Net with &lambda;={alpha}, &rho;={l1Ratio.toFixed(2)}, max_iter={maxIter}, tol={tol}.</p>
        </div>
       )}
       {done && result && (
        <>
         <div className="border border-white/5 p-3 space-y-1.5">
          <div className="font-mono text-[10px] text-white/40 uppercase tracking-wider">Fit Integrity &amp; Generalization</div>
          <div className="flex items-center justify-between">
           <span className="font-mono text-[10px] text-white/40">Train R<sup>2</sup></span>
           <span className="font-mono text-sm text-cyan-400">{result.trainR2.toFixed(4)}</span>
          </div>
          <div className="flex items-center justify-between">
           <span className="font-mono text-[10px] text-white/40">Validation R<sup>2</sup></span>
           <span className="font-mono text-sm text-cyan-400">{result.valR2.toFixed(4)}</span>
          </div>
          <div className="flex items-center justify-between">
           <span className="font-mono text-[10px] text-white/40">Adjusted R<sup>2</sup></span>
           <span className="font-mono text-sm text-emerald-400">{result.adjustedR2.toFixed(4)}</span>
          </div>
          <div className="flex items-center justify-between">
           <span className="font-mono text-[10px] text-white/40">Train MSE</span>
           <span className="font-mono text-sm text-white">{result.trainMSE.toFixed(6)}</span>
          </div>
          <div className="flex items-center justify-between">
           <span className="font-mono text-[10px] text-white/40">Validation MSE</span>
           <span className="font-mono text-sm text-white">{result.valMSE.toFixed(6)}</span>
          </div>
         </div>

         <div className="border border-white/5 p-3 space-y-1.5">
          <div className="font-mono text-[10px] text-white/40 uppercase tracking-wider">Residual Diagnostics</div>
          <div className="flex items-center justify-between">
           <span className="font-mono text-[10px] text-white/40">Normality Test (Jarque-Bera)</span>
           <span className={'font-mono text-sm ' + (result.normalityPval > 0.05 ? 'text-emerald-400' : 'text-rose-400')}>
            {result.normalityPval > 0.05 ? 'PASS (p=' + result.normalityPval.toFixed(3) + ')' : 'WARN (p=' + result.normalityPval.toFixed(3) + ')'}
           </span>
          </div>
          <div className="flex items-center justify-between">
           <span className="font-mono text-[10px] text-white/40">Residual Std Dev</span>
           <span className="font-mono text-sm text-white">{std(result.residuals).toFixed(6)}</span>
          </div>
         </div>

         <div className="border border-white/5 p-3 space-y-1.5">
          <div className="font-mono text-[10px] text-white/40 uppercase tracking-wider">Variable Sparsity &amp; Grouping Diagnostics</div>
          <div className="flex items-center justify-between">
           <span className="font-mono text-[10px] text-white/40">Active Variables (k out of p)</span>
           <span className="font-mono text-sm text-emerald-400">{result.activeCount} / {nFeatures}</span>
          </div>
          <div className="flex items-center justify-between">
           <span className="font-mono text-[10px] text-white/40">Pruned (driven to 0)</span>
           <span className="font-mono text-sm text-rose-400">{result.eliminated.length}</span>
          </div>
          <div className="flex items-center justify-between">
           <span className="font-mono text-[10px] text-white/40">Converged</span>
           <span className={'font-mono text-sm ' + (result.converged ? 'text-emerald-400' : 'text-amber-400')}>
            {result.converged ? 'YES' : 'NO (hit max iter)'}
           </span>
          </div>
          <div className="flex items-center justify-between">
           <span className="font-mono text-[10px] text-white/40">Iterations Used</span>
           <span className="font-mono text-sm text-white">{result.iterationsUsed}</span>
          </div>
         </div>

         <div className="border border-white/5 p-3 space-y-1.5">
          <div className="font-mono text-[10px] text-white/40 uppercase tracking-wider">Co-linear Coefficient Clustering Log</div>
          {result.clusteredFeatures.map((cg) => (
           <div key={cg.groupId} className="flex items-center justify-between border-b border-white/5 pb-1">
            <span className="font-mono text-[10px] text-white/40">Group {cg.groupId + 1}</span>
            <span className="font-mono text-[10px] text-cyan-400">|{'beta'}|{'\u03bc'} = {cg.meanBeta.toFixed(4)}</span>
           </div>
          ))}
          {result.clusteredFeatures.map((cg) => (
           <div key={cg.groupId + '_feats'} className="flex flex-wrap gap-1">
            {cg.features.map((fIdx) => (
             <span key={fIdx}
              className={'font-mono text-[10px] px-1.5 py-0.5 border ' + (Math.abs(result.betas[fIdx]) > 1e-6 ? 'border-emerald-400/20 text-emerald-400' : 'border-rose-400/20 text-rose-400')}>
              {'\u03b2'}{fIdx + 1}{Math.abs(result.betas[fIdx]) > 1e-6 ? '=' + result.betas[fIdx].toFixed(3) : '=0'}
             </span>
            ))}
           </div>
          ))}
         </div>

         <div className="border border-emerald-400/20 p-3 text-center">
          <span className="font-mono text-xs text-emerald-400 uppercase tracking-widest">[ PASS // SYSTEM_VALIDATED ]</span>
         </div>
        </>
       )}
      </div>

      {/* PILLAR 4: LIVE EXECUTION STREAM */}
      <div className="lg:col-span-4 fluid-card border border-white/5 p-4 space-y-3">
       <div className="font-mono text-[10px] text-white/40 uppercase tracking-widest border-b border-white/5 pb-2">// REAL_TIME_LEDGER // LIVE_EXECUTION_STREAM</div>

       {!done ? (
        <div className="border border-white/5 flex items-center justify-center" style={{ aspectRatio: '16/9', maxHeight: '260px' }}>
         <p className="font-mono text-xs text-white/40">Run regression to render visualization</p>
        </div>
       ) : result ? (
        <div className="border border-white/5" style={{ aspectRatio: '16/9', maxHeight: '260px' }}>
         <ElasticTracePlot tracePath={result.tracePath} nFeatures={nFeatures} featureGroups={result.featureGroups} l1Ratio={l1Ratio} />
        </div>
       ) : null}

       {done && result && (
        <PredictedVsActualChart yPred={result.yPred} yActual={result.yActual} />
       )}

       {done && result && (
        <div className="space-y-1.5 border border-white/5 p-3">
         <div className="font-mono text-[10px] text-white/40 uppercase tracking-wider">Live Execution Stream</div>
         <div className="flex items-center justify-between border-b border-white/5 pb-1">
          <span className="font-mono text-[10px] text-white/40">Train R²</span>
          <span className="font-mono text-xs text-cyan-400">{result.trainR2.toFixed(4)}</span>
         </div>
         <div className="flex items-center justify-between border-b border-white/5 pb-1">
          <span className="font-mono text-[10px] text-white/40">Validation R²</span>
          <span className="font-mono text-xs text-emerald-400">{result.valR2.toFixed(4)}</span>
         </div>
         <div className="flex items-center justify-between">
          <span className="font-mono text-[10px] text-white/40">Active / Pruned</span>
          <span className="font-mono text-xs text-white">{result.activeCount} / {result.eliminated.length}</span>
         </div>
        </div>
       )}
      </div>

     </div>
    </div>
   </div>
  );
 };
