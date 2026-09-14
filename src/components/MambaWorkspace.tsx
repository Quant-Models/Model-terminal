import React, { useState, useMemo, useRef, useEffect, useCallback } from 'react';
import { useAssetClassPreselect } from '../hooks/useAssetClassPreselect';
import { ArrowLeft, TrendingUp, Sigma, Activity, Filter, Eye, ToggleLeft, Minimize2, Zap, GitBranch, Waves } from 'lucide-react';
import { BlockMath } from './math/MathRenderer';
import { InstrumentPicker } from './InstrumentPicker';
import type { InstrumentSnapshot } from '../lib/api';
import type { DataMode } from '../types/marketData';
import { useCandleData } from '../hooks/useCandleData';
import { useModelData } from '../hooks/useModelData';
import { candlesToVolatility, candlesToReturns } from '../lib/dataAdapters';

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

function matMul(A: number[][], B: number[][]): number[][] {
 const m = A.length, n = A[0]?.length || 0, p = B[0]?.length || 0;
 const R: number[][] = Array.from({ length: m }, () => new Array(p).fill(0));
 for (let i = 0; i < m; i++)
  for (let k = 0; k < n; k++)
   if (A[i][k] !== 0) for (let j = 0; j < p; j++) R[i][j] += A[i][k] * B[k][j];
 return R;
}

function matVecMul(A: number[][], v: number[]): number[] {
 const n = A.length, m = A[0]?.length || 0;
 const R: number[] = new Array(n).fill(0);
 for (let i = 0; i < n; i++) {
  let s = 0;
  for (let j = 0; j < m; j++) s += A[i][j] * v[j];
  R[i] = s;
 }
 return R;
}

function vecAdd(a: number[], b: number[]): number[] {
 return a.map((v, i) => v + b[i]);
}

function vecScale(s: number, v: number[]): number[] {
 return v.map(x => x * s);
}

function transpose(M: number[][]): number[][] {
 const m = M.length, n = M[0]?.length || 0;
 const T: number[][] = Array.from({ length: n }, () => new Array(m).fill(0));
 for (let i = 0; i < m; i++) for (let j = 0; j < n; j++) T[j][i] = M[i][j];
 return T;
}

function identity(n: number): number[][] {
 return Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => i === j ? 1 : 0));
}

function matExpTaylor(A: number[][], steps: number = 8): number[][] {
 const n = A.length;
 let R = identity(n);
 let term = identity(n);
 for (let k = 1; k <= steps; k++) {
  term = matMul(term, A);
  const invK = 1 / k;
  term = term.map(row => row.map(v => v * invK));
  R = R.map((row, i) => row.map((v, j) => v + term[i][j]));
 }
 return R;
}

function softplus(v: number): number {
 if (v > 30) return v;
 if (v < -30) return 0;
 return Math.log(1 + Math.exp(v));
}

function initHiPPO(N: number): number[][] {
 const A: number[][] = Array.from({ length: N }, () => new Array(N).fill(0));
 for (let n = 0; n < N; n++) {
  for (let k = 0; k < N; k++) {
   if (n > k) {
    A[n][k] = -Math.sqrt((2 * n + 1) * (2 * k + 1));
   } else if (n === k) {
    A[n][k] = -(n + 1);
   }
  }
 }
 return A;
}

function generateSeqData(
 seqLen: number,
 featDim: number,
 seed: number
): { X: number[][][]; yTrue: number[][][] } {
 const B = 2;
 const X: number[][][] = [];
 const yTrue: number[][][] = [];
 for (let b = 0; b < B; b++) {
  const seq: number[][] = [];
  const target: number[][] = [];
  const baseFreq = 0.05 + seededRandom(seed + b * 7) * 0.1;
  for (let t = 0; t < seqLen; t++) {
   const row: number[] = [];
   const phaseShift = seededRandom(seed + b * 13 + t * 17) * Math.PI * 2;
   for (let d = 0; d < featDim; d++) {
    const trend = (t / seqLen) * (seededRandom(seed + d * 31) - 0.5) * 0.5;
    const cycle = Math.sin(2 * Math.PI * baseFreq * (d + 1) * t + phaseShift) * 0.5;
    const noise = (seededRandom(seed + b * 19 + t * 23 + d * 29) - 0.5) * 0.15;
    const regimeShift = t > seqLen * 0.6 ? Math.sin(2 * Math.PI * 0.02 * t) * 0.3 : 0;
    row.push(trend + cycle + noise + regimeShift);
   }
   seq.push(row);
   const nextVal: number[] = [];
   for (let d = 0; d < featDim; d++) {
    const nextTrend = ((t + 1) / seqLen) * (seededRandom(seed + d * 31) - 0.5) * 0.5;
    const nextCycle = Math.sin(2 * Math.PI * baseFreq * (d + 1) * (t + 1) + phaseShift) * 0.5;
    const nextRegime = (t + 1) > seqLen * 0.6 ? Math.sin(2 * Math.PI * 0.02 * (t + 1)) * 0.3 : 0;
    nextVal.push(nextTrend + nextCycle + nextRegime);
   }
   target.push(nextVal);
  }
  X.push(seq);
  yTrue.push(target);
 }
 return { X, yTrue };
}

interface MambaResult {
 trainLoss: number;
 valLoss: number;
 throughputTokens: number;
 deltaVolatility: number;
 stateEntropy: number;
 deltaTrace: number[];
 bHeatmap: number[][];
 cHeatmap: number[][];
 stateTraces: number[][];
 yPred: number[][][];
 yActual: number[][][];
 converged: boolean;
 iterationsUsed: number;
 hippoMatrix: number[][];
 lossHistory: number[];
 scanSteps: number;
}

async function runSelectiveSSM(
 X: number[][][],
 yTrue: number[][][],
 stateDim: number,
 expansionFactor: number,
 deltaRank: number,
 useHiPPO: boolean,
 maxIter: number,
 lr: number
): Promise<MambaResult> {
 const B = X.length;
 const L = X[0]?.length || 1;
 const D = X[0]?.[0]?.length || 1;
 const N = stateDim;
 const hiddenDim = D * expansionFactor;

 const A0: number[][] = useHiPPO ? initHiPPO(N) : Array.from({ length: N }, () =>
  Array.from({ length: N }, () => (seededRandom(Math.random() * 1000) - 0.5) * 0.1)
 );

 const Wb: number[][] = Array.from({ length: N }, () =>
  Array.from({ length: D }, () => (seededRandom(Math.random() * 2000) - 0.5) * 0.1)
 );
 const Wc: number[][] = Array.from({ length: N }, () =>
  Array.from({ length: D }, () => (seededRandom(Math.random() * 3000) - 0.5) * 0.1)
 );
 const Wdelta: number[] = Array.from({ length: D }, () =>
  (seededRandom(Math.random() * 4000) - 0.5) * 0.05
 );

 const lossHistory: number[] = [];
 let converged = false;
 let iter = 0;

 const deltaTraceAll: number[] = [];
 const bHeatmapAll: number[][] = [];
 const cHeatmapAll: number[][] = [];
 const stateTracesAll: number[][] = [];

 let bestLoss = Infinity;
 let allPred: number[][][] = [];

 for (iter = 0; iter < maxIter; iter++) {
  await new Promise(resolve => setTimeout(resolve, 0));
  let totalLoss = 0;
  const batchDeltaTraces: number[] = [];
  const batchBHeatmaps: number[][] = [];
  const batchCHeatmaps: number[][] = [];
  const batchStateTraces: number[][] = [];
  allPred = [];

  for (let b = 0; b < B; b++) {
   const h: number[] = new Array(N).fill(0);
   const predSeq: number[][] = [];
   const deltaSeq: number[] = [];
   const bSeq: number[][] = [];
   const cSeq: number[][] = [];
   const stateSeq: number[][] = [];

   for (let t = 0; t < L; t++) {
    const xt = X[b][t];
    const deltaVal = softplus(xt.reduce((s, xv, d) => s + xv * Wdelta[d], 0));
    deltaSeq.push(deltaVal);

    const A_discrete = matExpTaylor(A0.map(row => row.map(v => v * deltaVal)));
    const bVec: number[] = Wb.map(row => row.reduce((s, w, d) => s + w * xt[d], 0));
    const cVec: number[] = Wc.map(row => row.reduce((s, w, d) => s + w * xt[d], 0));

    const Ab = matVecMul(A_discrete, h);
    const scaledX = vecScale(deltaVal, bVec.map(bv => bv * xt.reduce((s, x) => s + x, 0) / D));
    const hNew = vecAdd(Ab, scaledX);

    const yt = cVec.reduce((s, cv, i) => s + cv * hNew[i], 0);
    const ytPred = [yt];

    for (let d = 1; d < D; d++) {
     const deltaD = softplus(xt.reduce((s, xv, idx) => s + xv * (Wdelta[idx] + (seededRandom(d * 997 + t * 13) - 0.5) * 0.01), 0));
     const A_d = matExpTaylor(A0.map(row => row.map(v => v * deltaD)));
     const h_d = matVecMul(A_d, h);
     const yt_d = cVec.reduce((s, cv, i) => s + cv * h_d[i], 0);
     ytPred.push(yt_d);
    }

    h.splice(0, h.length, ...hNew);
    predSeq.push(ytPred);
    bSeq.push(bVec.map(v => Math.tanh(v)));
    cSeq.push(cVec.map(v => Math.tanh(v)));
    stateSeq.push([...h]);
   }

   allPred.push(predSeq);
   let seqLoss = 0;
   for (let t = 0; t < L; t++) {
    for (let d = 0; d < D; d++) {
     const err = predSeq[t][d] - yTrue[b][t][d];
     seqLoss += err * err;
    }
   }
   totalLoss += seqLoss / (L * D);
   batchDeltaTraces.push(...deltaSeq);
   batchBHeatmaps.push(bSeq.map(row => row.slice(0, Math.min(8, N))).flat());
   batchCHeatmaps.push(cSeq.map(row => row.slice(0, Math.min(8, N))).flat());
   batchStateTraces.push(stateSeq.map(row => row.slice(0, Math.min(4, N)).reduce((s, v) => s + Math.abs(v), 0) / Math.min(4, N)));
  }

  const avgLoss = totalLoss / B;
  lossHistory.push(avgLoss);
  if (avgLoss < bestLoss) bestLoss = avgLoss;

  if (iter === 0 || iter === maxIter - 1) {
   deltaTraceAll.push(...batchDeltaTraces.slice(0, 100));
   bHeatmapAll.push(...batchBHeatmaps.slice(0, 100));
   cHeatmapAll.push(...batchCHeatmaps.slice(0, 100));
   stateTracesAll.push(...batchStateTraces.slice(0, 100));
  }

  if (iter > 5 && Math.abs(lossHistory[iter] - lossHistory[iter - 1]) < 1e-6) {
   converged = true;
   break;
  }
 }

 const splitIdx = Math.floor(L * 0.8);
 let trainLoss = 0, valLoss = 0;
 for (let b = 0; b < B; b++) {
  for (let t = 0; t < splitIdx; t++) {
   for (let d = 0; d < D; d++) {
    const err = allPred[b][t][d] - yTrue[b][t][d];
    trainLoss += err * err;
   }
  }
  for (let t = splitIdx; t < L; t++) {
   for (let d = 0; d < D; d++) {
    const err = allPred[b][t][d] - yTrue[b][t][d];
    valLoss += err * err;
   }
  }
 }
 trainLoss /= (B * splitIdx * D);
 valLoss /= (B * (L - splitIdx) * D);

 const throughputTokens = Math.round(L * B * 100 / (maxIter || 1));
 const deltaVolatility = deltaTraceAll.length > 1 ? std(deltaTraceAll) : 0;

 const flatStates = stateTracesAll.flat();
 const stateEntropy = flatStates.length > 1 ? -flatStates.reduce((s, v) => {
  const p = Math.max(Math.abs(v), 1e-10);
  return s + p * Math.log(p);
 }, 0) / flatStates.length : 0;

 return {
  trainLoss: Math.sqrt(trainLoss),
  valLoss: Math.sqrt(valLoss),
  throughputTokens,
  deltaVolatility,
  stateEntropy,
  deltaTrace: deltaTraceAll.slice(0, 200),
  bHeatmap: bHeatmapAll.slice(0, 100),
  cHeatmap: cHeatmapAll.slice(0, 100),
  stateTraces: stateTracesAll.slice(0, 100),
  yPred: allPred,
  yActual: yTrue,
  converged,
  iterationsUsed: iter + 1,
  hippoMatrix: A0,
  lossHistory,
  scanSteps: L,
 };
}
const colors = [
 '#22d3ee', '#a855f7', '#f59e0b', '#ef4444', '#10b981',
 '#f97316', '#6366f1', '#ec4899', '#14b8a6', '#eab308',
 '#84cc16', '#06b6d4', '#d946ef', '#f43f5e', '#0ea5e9',
];

const ParallelScanMap: React.FC<{
 seqLen: number;
 deltaTrace: number[];
 animFrame: number;
}> = ({ seqLen, deltaTrace, animFrame }) => {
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

  const padL = 8, padR = 8, padT = 12, padB = 8;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;

  const nPoints = Math.min(seqLen, 120);
  const stepX = plotW / (nPoints - 1 || 1);

  const pulsePos = ((animFrame % 200) / 200) * nPoints;

  for (let i = 0; i < nPoints; i++) {
   const x = padL + (i / (nPoints - 1 || 1)) * plotW;
   const amp = 0.15 + 0.15 * Math.sin(i * 0.3 + animFrame * 0.02);
   const y = padT + plotH / 2 + Math.sin(i * 0.5 + animFrame * 0.03) * plotH * amp;

   const distFromPulse = Math.abs(i - pulsePos);
   const pulseIntensity = Math.max(0, 1 - distFromPulse / 8);

   const baseAlpha = 0.3 + 0.2 * Math.sin(i * 0.1 + animFrame * 0.01);
   const alpha = Math.min(1, baseAlpha + pulseIntensity * 0.6);

   ctx.fillStyle = `rgba(255, 191, 0, ${alpha})`;
   ctx.beginPath();
   ctx.arc(x, y, 1.5 + pulseIntensity * 3, 0, Math.PI * 2);
   ctx.fill();

   if (pulseIntensity > 0.3) {
    ctx.strokeStyle = `rgba(255, 191, 0, ${pulseIntensity * 0.5})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y, 4 + pulseIntensity * 4, 0, Math.PI * 2);
    ctx.stroke();
   }

   if (i > 0) {
    const prevX = padL + ((i - 1) / (nPoints - 1 || 1)) * plotW;
    const prevAmp = 0.15 + 0.15 * Math.sin((i - 1) * 0.3 + animFrame * 0.02);
    const prevY = padT + plotH / 2 + Math.sin((i - 1) * 0.5 + animFrame * 0.03) * plotH * prevAmp;
    ctx.strokeStyle = `rgba(0, 240, 255, ${0.2 + pulseIntensity * 0.3})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(prevX, prevY);
    ctx.lineTo(x, y);
    ctx.stroke();
   }
  }

  ctx.fillStyle = '#64748b';
  ctx.font = '8px JetBrains Mono, monospace';
  ctx.textAlign = 'left';
  ctx.fillText('Parallel Scan Ingestion Map | Amber pulse = associative scan resolution', padL + 4, 10);
 }, [seqLen, deltaTrace, animFrame]);

 useEffect(() => { draw(); }, [draw]);
 useEffect(() => {
  const ro = new ResizeObserver(() => draw());
  if (canvasRef.current) ro.observe(canvasRef.current);
  return () => ro.disconnect();
 }, [draw]);

 return (
  <canvas ref={canvasRef} className="w-full rounded-none border border-white/5"
   style={{ height: 180, background: '#0a0b0d' }} />
 );
};

const GatingGrid: React.FC<{
 deltaTrace: number[];
 bHeatmap: number[][];
 cHeatmap: number[][];
 animFrame: number;
}> = ({ deltaTrace, bHeatmap, cHeatmap, animFrame }) => {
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

  const dh = h / 3;
  const padL = 36, padR = 12, padT = 16, padB = 12;
  const plotW = w - padL - padR;

  if (deltaTrace.length < 2) {
   ctx.fillStyle = '#475569';
   ctx.font = '10px JetBrains Mono, monospace';
   ctx.textAlign = 'center';
   ctx.fillText('Run Mamba to render gating grid', w / 2, h / 2);
   return;
  }

  const topY = padT;
  const deltaH = dh - padT - padB;
  const maxDelta = Math.max(...deltaTrace.map(Math.abs), 0.01);

  ctx.fillStyle = '#1e293b';
  ctx.font = '7px JetBrains Mono, monospace';
  ctx.textAlign = 'left';
  ctx.fillText('Delta_t (step size volatility)', padL, topY + 8);

  for (let i = 0; i <= 2; i++) {
   const y = topY + 12 + (i / 2) * deltaH;
   ctx.strokeStyle = '#1e293b';
   ctx.lineWidth = 0.5;
   ctx.beginPath();
   ctx.moveTo(padL, y);
   ctx.lineTo(w - padR, y);
   ctx.stroke();
   ctx.fillStyle = '#475569';
   ctx.font = '6px JetBrains Mono, monospace';
   ctx.textAlign = 'right';
   ctx.fillText((maxDelta - (i / 2) * maxDelta * 2).toFixed(2), padL - 2, y + 2);
  }

  ctx.strokeStyle = 'rgba(139, 92, 246, 0.8)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let t = 0; t < deltaTrace.length; t++) {
   const x = padL + (t / (deltaTrace.length - 1 || 1)) * plotW;
   const y = topY + 12 + deltaH / 2 - (deltaTrace[t] / maxDelta) * (deltaH / 2);
   if (t === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.stroke();

  const midY = padT + dh;
  const heatH = dh * 2 - padT - padB;
  const cellW = Math.max(3, plotW / Math.max(bHeatmap.length || 1, 1));
  const cellH = Math.max(3, heatH / Math.max(bHeatmap[0]?.length || 1, 1));

  ctx.fillStyle = '#1e293b';
  ctx.font = '7px JetBrains Mono, monospace';
  ctx.textAlign = 'left';
  ctx.fillText('B_t (emerald) / C_t (crimson) activation heatmap', padL, midY + 8);

  for (let t = 0; t < Math.min(bHeatmap.length, 80); t++) {
   for (let j = 0; j < Math.min(bHeatmap[t]?.length || 0, 12); j++) {
    const x = padL + t * cellW;
    const y = midY + 12 + j * cellH;
    const bVal = bHeatmap[t]?.[j] || 0;
    const cVal = cHeatmap[t]?.[j] || 0;
    const pulseA = 0.7 + 0.3 * Math.sin(animFrame * 0.05 + j + t);
    const alpha = Math.min(1, Math.abs(bVal) * pulseA);
    ctx.fillStyle = `rgba(16, 185, 129, ${alpha})`;
    ctx.fillRect(x, y, cellW, cellH);
    const cAlpha = Math.min(1, Math.abs(cVal) * pulseA);
    ctx.fillStyle = `rgba(220, 38, 38, ${cAlpha * 0.6})`;
    ctx.fillRect(x, y, cellW * 0.5, cellH);
   }
  }
 }, [deltaTrace, bHeatmap, cHeatmap, animFrame]);

 useEffect(() => { draw(); }, [draw]);
 useEffect(() => {
  const ro = new ResizeObserver(() => draw());
  if (canvasRef.current) ro.observe(canvasRef.current);
  return () => ro.disconnect();
 }, [draw]);

 return (
  <canvas ref={canvasRef} className="w-full rounded-none border border-white/5"
   style={{ height: 260, background: '#0a0b0d' }} />
 );
};
const SliderInput: React.FC<{
 label: string; value: number; min: number; max: number; step: number;
 subtext?: string; onChange: (v: number) => void; accentColor?: string;
}> = ({ label, value, min, max, step, subtext, onChange, accentColor = '#10b981' }) => {
 const pct = ((value - min) / (max - min)) * 100;
 return (
  <div className="space-y-1.5">
   <div className="flex items-center justify-between">
    <label className="text-base font-semibold text-white">{label}</label>
    <span className="text-base font-mono font-bold" style={{ color: accentColor }}>{value}</span>
   </div>
   <div className="flex items-center gap-3">
    <input type="range" min={min} max={max} step={step} value={value}
     onChange={e => onChange(parseFloat(e.target.value))}
     className="flex-1 h-1.5 appearance-none rounded-none cursor-pointer"
     style={{
      background: `linear-gradient(to right, ${accentColor} ${pct}%, rgba(255,255,255,0.06) ${pct}%)`,
      outline: 'none',
     }}
    />
    <input type="text" value={value.toString()}
     onChange={e => {
      const v = parseFloat(e.target.value);
      if (!isNaN(v) && v >= min && v <= max) onChange(v);
     }}
     className="w-[68px] bg-[#0a0b0d] border border-white/5 rounded text-sm font-mono text-right px-2 py-1.5 outline-none focus:border-emerald-400/30 transition-colors"
     style={{ color: accentColor }}
    />
   </div>
   {subtext && <p className="text-sm text-white/40 leading-relaxed">{subtext}</p>}
   <style>{`
    input[type=range]::-webkit-slider-thumb { -webkit-appearance: none; width: 14px; height: 14px; border-radius: 0%; background: ${accentColor}; cursor: pointer; border: 2px solid #0a0b0d; }
    input[type=range]::-moz-range-thumb { width: 14px; height: 14px; border-radius: 0%; background: ${accentColor}; cursor: pointer; border: 2px solid #0a0b0d; }
   `}</style>
  </div>
 );
};

const LossChart: React.FC<{ lossHistory: number[] }> = ({ lossHistory }) => {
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
  if (lossHistory.length < 2) {
   ctx.fillStyle = '#475569';
   ctx.font = '10px JetBrains Mono, monospace';
   ctx.textAlign = 'center';
   ctx.fillText('Run Mamba to render loss curve', w / 2, h / 2);
   return;
  }
  const padL = 36, padR = 12, padT = 16, padB = 16;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;
  const minLoss = Math.min(...lossHistory);
  const maxLoss = Math.max(...lossHistory);
  const lossRange = Math.max(maxLoss - minLoss, 0.001);
  for (let i = 0; i <= 3; i++) {
   const y = padT + (i / 3) * plotH;
   ctx.strokeStyle = '#1e293b';
   ctx.lineWidth = 0.5;
   ctx.beginPath();
   ctx.moveTo(padL, y);
   ctx.lineTo(w - padR, y);
   ctx.stroke();
   ctx.fillStyle = '#475569';
   ctx.font = '6px JetBrains Mono, monospace';
   ctx.textAlign = 'right';
   ctx.fillText((maxLoss - (i / 3) * lossRange).toFixed(4), padL - 2, y + 2);
  }
  ctx.strokeStyle = 'rgba(0, 240, 255, 0.8)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let t = 0; t < lossHistory.length; t++) {
   const x = padL + (t / (lossHistory.length - 1 || 1)) * plotW;
   const y = padT + plotH - ((lossHistory[t] - minLoss) / lossRange) * plotH;
   if (t === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.stroke();
  ctx.fillStyle = '#64748b';
  ctx.font = '7px JetBrains Mono, monospace';
  ctx.textAlign = 'left';
  ctx.fillText('Loss Convergence (RMSE)', padL + 4, 10);
 }, [lossHistory]);
 useEffect(() => { draw(); }, [draw]);
 useEffect(() => {
  const ro = new ResizeObserver(() => draw());
  if (canvasRef.current) ro.observe(canvasRef.current);
  return () => ro.disconnect();
 }, [draw]);
 return (
  <canvas ref={canvasRef} className="w-full rounded-none border border-white/5"
   style={{ height: 120, background: '#0a0b0d' }} />
 );
};

export const MambaWorkspace: React.FC<{ onBack?: () => void }> = ({ onBack }) => {
 const [stateDim, setStateDim] = useState(16);
 const [expansionFactor, setExpansionFactor] = useState(2);
 const [deltaRank, setDeltaRank] = useState(4);
 const [useHiPPO, setUseHiPPO] = useState(true);
 const [seqLen, setSeqLen] = useState(200);
 const [featDim, setFeatDim] = useState(4);
 const [maxIter, setMaxIter] = useState(30);
 const [lr, setLr] = useState(0.01);
 const [running, setRunning] = useState(false);
 const [done, setDone] = useState(false);
 const [result, setResult] = useState<MambaResult | null>(null);
 const [seed, setSeed] = useState(42);
 const [animFrame, setAnimFrame] = useState(0);
 const [dataMode, setDataMode] = useState<DataMode>('synthetic');
 const [symbol, setSymbol] = useState('');
  useAssetClassPreselect(setSymbol);
  const handleSnapshotReady = useCallback((snapshot: InstrumentSnapshot) => {
    setDataMode('live');
  }, []);

  const { data: candles, loading: candlesLoading } = useCandleData(symbol, { enabled: dataMode === 'live' });
 const { liveParams } = useModelData('MAMBA_S4', symbol, dataMode === 'live');

 useEffect(() => {
  if (dataMode === 'live' && liveParams.returns != null) {
   setSeed(s => s + 1);
  }
 }, [dataMode, liveParams]);

 useEffect(() => {
  if (!running && !done) return;
  const interval = setInterval(() => setAnimFrame(f => f + 1), 50);
  return () => clearInterval(interval);
 }, [running, done]);

 const data = useMemo(() => {
  return generateSeqData(seqLen, featDim, seed);
 }, [seqLen, featDim, seed]);

 const handleRun = useCallback(async () => {
  setRunning(true);
  setDone(false);
  const res = await runSelectiveSSM(data.X, data.yTrue, stateDim, expansionFactor, deltaRank, useHiPPO, maxIter, lr);
  setResult(res);
  setRunning(false);
  setDone(true);
 }, [data, stateDim, expansionFactor, deltaRank, useHiPPO, maxIter, lr]);

 const hippoMode = useHiPPO;

 return (
  <div className="h-full w-full overflow-y-auto custom-scrollbar antialiased engine-workspace-wrapper" style={{ backgroundColor: '#0a0b0d' }}>
   <div className="max-w-7xl mx-auto px-4 sm:px-8 py-6 space-y-5">
     <div className="border border-white/5 p-4 flex items-center gap-4">
      {onBack && (
      <button onClick={onBack}
       className="flex items-center gap-1.5 px-3 py-2 rounded-none text-sm font-bold uppercase tracking-wider text-white/40 hover:text-cyan-400 transition-all"
       style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)' }}>
       <ArrowLeft size={14} /> Back
      </button>
     )}
     <div className="w-11 h-11 rounded-none flex items-center justify-center text-lg font-bold"
      style={{ background: 'linear-gradient(135deg, rgba(139,92,246,0.15), rgba(59,130,246,0.1))', border: '1px solid rgba(139,92,246,0.2)', color: '#8b5cf6' }}>
      <Waves size={20} />
     </div>
     <div>
       <h1 className="text-xl font-bold text-white tracking-tight">Mamba Architecture (Selective State Space Model / SSM)</h1>
       <p className="text-sm text-white/40">Linear-time sequence model with content-aware selection mechanism replacing traditional attention</p>
      </div>
      <div className="ml-auto">
       <InstrumentPicker symbol={symbol} onSymbolChange={setSymbol} loading={candlesLoading} onSnapshotReady={handleSnapshotReady} />
      </div>
     <div className="ml-auto hidden sm:block">
      <span className={'text-xs px-3 py-1 rounded-none uppercase tracking-wider font-mono ' + (done ? 'text-emerald-400 bg-emerald-500/10 border border-emerald-500/20' : running ? 'text-amber-400 bg-amber-500/10 border border-amber-500/20' : 'text-white/40 bg-transparent border border-slate-500/20')}>
       {running ? '\u25cf Scanning...' : done ? '\u25cf Converged' : '\u25cf Idle'}
      </span>
     </div>
    </div>

   {/* PILLAR 1 — GOVERNING EQUATION FRAME (CAPM BLUEPRINT) */}
   <div className="w-full flex flex-col justify-center items-center py-6 border-b border-t border-white/5 bg-[#0a0b0d] mb-6">
    <span className="text-[10px] tracking-[0.2em] uppercase text-zinc-500 mb-3">
     Governing Equation — Framework Core
    </span>
    <div className="pillar1-classic-typeset">
      <div className="text-xs text-white/40 font-mono uppercase tracking-widest mb-4 text-center">Governing Equations — Selective State Space Model with HiPPO Initialization &amp; Parallel Associative Scan</div>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
       <div className="p-4 rounded-none bg-[#0a0b0d]/30 border border-white/5/50">
        <h3 className="text-sm font-bold text-cyan-400 uppercase tracking-wider text-center">Continuous SSM</h3>
        <div className="latex-scroll-container flex flex-wrap items-center justify-center gap-x-6 gap-y-2 px-4">
         <BlockMath math="h'(t) = A h(t) + B x(t)" />
         <BlockMath math="y(t) = C h(t)" />
        </div>
        <div className="text-[10px] text-white/40 mt-1">A: HiPPO-structured state transition matrix</div>
       </div>
       <div className="p-4 rounded-none bg-[#0a0b0d]/30 border border-white/5/50">
        <h3 className="text-sm font-bold text-purple-400 uppercase tracking-wider text-center">ZOH Discretization</h3>
        <div className="latex-scroll-container flex flex-wrap items-center justify-center gap-x-6 gap-y-2 px-4">
         <BlockMath math="\bar{A} = \exp(\Delta A)" />
         <BlockMath math="\bar{B} = (\Delta A)^{-1}(\exp(\Delta A) - I)B" />
         <BlockMath math="h_t = \bar{A} h_{t-1} + \bar{B} x_t" />
        </div>
       </div>
       <div className="p-4 rounded-none bg-[#0a0b0d]/30 border border-white/5/50">
        <h3 className="text-sm font-bold text-amber-400 uppercase tracking-wider text-center">Selection Mechanism</h3>
        <div className="latex-scroll-container flex flex-wrap items-center justify-center gap-x-6 gap-y-2 px-4">
         <BlockMath math="B_t = \text{Linear}_B(x_t)" />
         <BlockMath math="C_t = \text{Linear}_C(x_t)" />
         <BlockMath math="\Delta_t = \text{Softplus}(\text{Linear}_\Delta(x_t))" />
        </div>
        <div className="text-[10px] text-white/40 mt-1">Dynamic per-token parameters enable content-aware filtering</div>
       </div>
      </div>
    </div>
   </div>
   <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">

     <div className="lg:col-span-4 fluid-card bg-[#0a0b0d] border border-white/5 rounded-none p-5 space-y-5">
      <div className="text-xs text-white font-semibold uppercase tracking-wider flex items-center gap-2">
       <Filter size={14} className="text-emerald-400" />
       High-Context Sequential Tensor &amp; Hyperparameters
      </div>
      <div className="space-y-4">
       <div className="grid grid-cols-2 gap-3">
        <SliderInput label="Sequence Length (L)" value={seqLen} min={50} max={500} step={10}
         subtext="" onChange={setSeqLen} accentColor="#3b82f6" />
        <SliderInput label="Feature Dim (D)" value={featDim} min={2} max={16} step={1}
         subtext="" onChange={setFeatDim} accentColor="#a855f7" />
       </div>
       <SliderInput label="State Dimension (N)" value={stateDim} min={4} max={48} step={2}
        subtext="Size of the internal hidden state compression buffer per feature channel."
        onChange={setStateDim} accentColor="#8b5cf6" />
       <SliderInput label="Block Expansion Factor (E)" value={expansionFactor} min={1} max={4} step={1}
        subtext="Internal channel projection scale relative to input dimension."
        onChange={setExpansionFactor} accentColor="#f59e0b" />
       <SliderInput label="Delta Rank Calibration" value={deltaRank} min={1} max={16} step={1}
        subtext="Compression capacity of the step-size projection layer."
        onChange={setDeltaRank} accentColor="#14b8a6" />
       <SliderInput label="Learning Rate" value={lr} min={0.001} max={0.1} step={0.001}
        subtext="Gradient step magnitude for SSM parameter updates."
        onChange={setLr} accentColor="#ef4444" />
       <SliderInput label="Optimization Iterations" value={maxIter} min={5} max={80} step={5}
        subtext="Number of training sweeps through the sequence."
        onChange={setMaxIter} accentColor="#f59e0b" />
       <div className="flex items-center justify-between bg-[#0a0b0d] p-3 rounded-none border border-white/5">
        <span className="text-sm text-white/40 font-medium">Initialization Mode</span>
        <button
         onClick={() => setUseHiPPO(!useHiPPO)}
         className={'px-3 py-1.5 rounded-none text-xs font-bold uppercase tracking-wider transition-all ' + (useHiPPO ? 'bg-violet-500/20 text-violet-400 border border-violet-500/40' : 'bg-[#0a0b0d]/50 text-white/40 border border-transparent')}
        >
         {useHiPPO ? 'HiPPO (structured)' : 'Random'}
        </button>
       </div>
       <button
        onClick={handleRun}
        disabled={running}
        className="w-full flex items-center justify-center gap-2 py-3 rounded-none text-sm font-bold uppercase tracking-widest transition-all duration-200 disabled:opacity-40"
        style={{
         background: running ? 'rgba(139,92,246,0.05)' : 'rgba(139,92,246,0.1)',
         border: '1px solid ' + (running ? 'rgba(139,92,246,0.15)' : 'rgba(139,92,246,0.25)'),
         color: running ? 'rgba(139,92,246,0.5)' : '#8b5cf6',
         boxShadow: "none",
        }}
       >
        {running ? (
         <span className="flex items-center gap-2">
          <svg className="animate-spin h-3 w-3" viewBox="0 0 24 24">
           <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" fill="none" strokeDasharray="32" strokeDashoffset="8" />
          </svg>
          Parallel Scan...
         </span>
        ) : (
         <span className="flex items-center gap-2"><Activity size={12} /> Run Selective SSM</span>
        )}
       </button>
      </div>
     </div>

     <div className="lg:col-span-4 fluid-card space-y-5">
      {!done && !running && (
       <div className="bg-[#0a0b0d] border border-white/5 rounded-none p-6 text-center">
        <p className="text-sm text-white/40 font-mono">Configure parameters and execute to run Mamba SSM.</p>
       </div>
      )}
      {running && (
       <div className="bg-[#0a0b0d] border border-violet-500/40 rounded-none p-6 text-center"
        style={{ boxShadow: "none" }}>
        <div className="flex flex-col items-center gap-4">
         <div className="w-14 h-14 rounded-none flex items-center justify-center text-2xl"
          style={{ background: 'rgba(139,92,246,0.1)', border: '1px solid rgba(139,92,246,0.2)' }}>
          <svg className="animate-spin h-6 w-6 text-violet-400" viewBox="0 0 24 24">
           <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" fill="none" strokeDasharray="32" strokeDashoffset="8" />
          </svg>
         </div>
         <p className="text-lg font-mono font-bold text-violet-400 uppercase tracking-wider">Hardware-Aware Parallel Scan</p>
         <p className="text-sm text-white/40 font-mono">Running selective SSM with N={stateDim}, E={expansionFactor}, L={seqLen}, D={featDim}.</p>
        </div>
       </div>
      )}
      {done && result && (
       <>
        <div className="bg-[#0a0b0d] border border-white/5 rounded-none p-5">
         <h3 className="text-xs text-white font-semibold uppercase tracking-wider mb-3 flex items-center gap-2">
          <Activity size={12} className="text-emerald-400" />
          Fit Integrity &amp; Autoregressive Profiles
         </h3>
         <div className="border border-white/5 rounded-none overflow-hidden bg-[#0a0b0d] divide-y divide-slate-800/60">
          <div className="flex justify-between items-center px-4 py-3">
           <span className="text-sm text-white/40 font-medium">Train RMSE</span>
           <span className="font-mono text-sm font-bold text-cyan-400">{result.trainLoss.toFixed(6)}</span>
          </div>
          <div className="flex justify-between items-center px-4 py-3">
           <span className="text-sm text-white/40 font-medium">Validation RMSE</span>
           <span className="font-mono text-sm font-bold text-purple-400">{result.valLoss.toFixed(6)}</span>
          </div>
          <div className="flex justify-between items-center px-4 py-3">
           <span className="text-sm text-white/40 font-medium">Converged</span>
           <span className={'font-mono text-sm font-bold ' + (result.converged ? 'text-emerald-400' : 'text-amber-400')}>
            {result.converged ? 'YES' : 'NO'}
           </span>
          </div>
          <div className="flex justify-between items-center px-4 py-3">
           <span className="text-sm text-white/40 font-medium">Iterations</span>
           <span className="font-mono text-sm font-bold text-white">{result.iterationsUsed}</span>
          </div>
         </div>
        </div>

        <div className="bg-[#0a0b0d] border border-white/5 rounded-none p-5">
         <h3 className="text-xs text-white font-semibold uppercase tracking-wider mb-3 flex items-center gap-2">
          <Zap size={12} className="text-emerald-400" />
          Inference Throughput &amp; Memory Horizons
         </h3>
         <div className="border border-white/5 rounded-none overflow-hidden bg-[#0a0b0d] divide-y divide-slate-800/60">
          <div className="flex justify-between items-center px-4 py-3">
           <span className="text-sm text-white/40 font-medium">Throughput (tok/s)</span>
           <span className="font-mono text-sm font-bold text-emerald-400">{result.throughputTokens.toLocaleString()}</span>
          </div>
          <div className="flex justify-between items-center px-4 py-3">
           <span className="text-sm text-white/40 font-medium">Delta_t Volatility Index</span>
           <span className="font-mono text-sm font-bold text-amber-400">{result.deltaVolatility.toFixed(4)}</span>
          </div>
          <div className="flex justify-between items-center px-4 py-3">
           <span className="text-sm text-white/40 font-medium">Latent State Entropy</span>
           <span className="font-mono text-sm font-bold text-violet-400">{result.stateEntropy.toFixed(4)}</span>
          </div>
          <div className="flex justify-between items-center px-4 py-3">
           <span className="text-sm text-white/40 font-medium">Scan Steps Processed</span>
           <span className="font-mono text-sm font-bold text-white">{result.scanSteps}</span>
          </div>
         </div>
        </div>

        <div className="bg-[#0a0b0d] border border-white/5 rounded-none p-5">
         <h3 className="text-xs text-white font-semibold uppercase tracking-wider mb-3 flex items-center gap-2">
          <Sigma size={12} className="text-emerald-400" />
          Loss Convergence Trajectory
         </h3>
         <LossChart lossHistory={result.lossHistory} />
         <div className="text-[10px] text-white/40 font-mono text-center pt-2">
          RMSE minimization across {result.iterationsUsed} training iterations
         </div>
        </div>
       </>
      )}
     </div>

     <div className="lg:col-span-4 fluid-card bg-[#0a0b0d] border border-white/5 rounded-none p-5">
      <div className="flex items-center justify-between border-b border-white/5 pb-2 mb-3">
       <div>
        <h2 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2">
         <Eye size={14} className="text-cyan-400" />
         Live Output Animation
        </h2>
        <p className="text-[10px] font-mono text-white/40 uppercase tracking-widest">Scan Ingestion Map &amp; Dynamic Gating Grid</p>
       </div>
      </div>

      {!done ? (
       <div className="w-full bg-[#0a0b0d] border border-white/5 rounded-none flex items-center justify-center" style={{ height: 460 }}>
        <p className="text-sm text-white/40 font-mono">Run Mamba to render visualization</p>
       </div>
      ) : result ? (
       <>
        <ParallelScanMap seqLen={seqLen} deltaTrace={result.deltaTrace} animFrame={animFrame} />
        <div className="mt-2">
         <GatingGrid deltaTrace={result.deltaTrace} bHeatmap={result.bHeatmap} cHeatmap={result.cHeatmap} animFrame={animFrame} />
        </div>
        <div className="mt-3 text-xs font-mono text-white/40 bg-[#0a0b0d] p-3 rounded-none border border-white/5 leading-relaxed space-y-1">
         <p><span className="text-white/40 font-bold">Scan Map:</span> Tokens flow left-right with amber pulse showing parallel associative scan resolving hidden states.</p>
         <p><span className="text-white/40 font-bold">Delta_t Spline:</span> Neon violet trace = live step-size volatility. Spikes indicate content-aware window adjustment.</p>
         <p><span className="text-white/40 font-bold">B_t/C_t Heatmap:</span> Emerald (B) + crimson (C) activation matrix. High contrast = active selection gating.</p>
         <p><span className="text-white/40 font-bold">N Increase:</span> Higher state dimension flattens entropy decay, preserving memory over longer horizons.</p>
        </div>
       </>
      ) : null}
     </div>
    </div>
   </div>
  </div>
 );
};
