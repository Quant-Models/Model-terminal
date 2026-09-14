import React, { useState, useRef, useEffect, useCallback, useMemo, Suspense } from 'react';
import { useAssetClassPreselect } from '../hooks/useAssetClassPreselect';
import { BlockMath, InlineMath } from './math/MathRenderer';
import { ArrowLeft, TrendingUp, Sigma, Activity, Filter, Eye, Zap, BarChart3, DollarSign, Brain } from 'lucide-react';
import { useDatasetFeed } from '../hooks/useDatasetFeed';
import { explainResult, type ExplainResult } from '../math/explainResultEngine';
import { NELSON_SIEGEL_CONFIG, explainNelsonSiegel, NELSON_SIEGEL_INSIGHT } from '../math/modelExplanations';
import { InstrumentPicker } from './InstrumentPicker';
import type { InstrumentSnapshot } from '../lib/api';
import type { DataMode } from '../types/marketData';
import { useCandleData } from '../hooks/useCandleData';
import { useModelData } from '../hooks/useModelData';
import { candlesToVolatility, candlesToReturns } from '../lib/dataAdapters';

const ExplainResultModal = React.lazy(() => import('./ExplainResultModal').then(m => ({ default: m.ExplainResultModal })));

// ============================================================
// Nelson-Siegel Mathematical Core
// ============================================================

function nsYield(tau: number, b0: number, b1: number, b2: number, lambda: number): number {
 if (tau <= 1e-10) return b0 + b1;
 const lt = lambda * tau;
 const f1 = (1 - Math.exp(-lt)) / lt;
 const f2 = f1 - Math.exp(-lt);
 return b0 + b1 * f1 + b2 * f2;
}

function buildDesignMatrix(taus: number[], lambda: number): number[][] {
 return taus.map(tau => {
  if (tau <= 1e-10) return [1, 1, 0];
  const lt = lambda * tau;
  const f1 = (1 - Math.exp(-lt)) / lt;
  const f2 = f1 - Math.exp(-lt);
  return [1, f1, f2];
 });
}

function matMulStd(A: number[][], B: number[][]): number[][] {
 const m = A.length;
 const n = B[0].length;
 const p = A[0].length;
 const C: number[][] = [];
 for (let i = 0; i < m; i++) {
  C[i] = [];
  for (let j = 0; j < n; j++) {
   let sum = 0;
   for (let k = 0; k < p; k++) {
    sum += A[i][k] * B[k][j];
   }
   C[i][j] = sum;
  }
 }
 return C;
}

function transpose(A: number[][]): number[][] {
 const m = A.length;
 const n = A[0].length;
 const AT: number[][] = [];
 for (let j = 0; j < n; j++) {
  AT[j] = [];
  for (let i = 0; i < m; i++) {
   AT[j][i] = A[i][j];
  }
 }
 return AT;
}

function matVecMul(A: number[][], b: number[]): number[] {
 return A.map(row => row.reduce((s, v, i) => s + v * b[i], 0));
}

function matMul(A: number[][], B: number[][]): number[][] {
 return matMulStd(A, B);
}

function solveOLS(X: number[][], y: number[], ridge: number): number[] {
 const Xt = transpose(X);
 const XtX = matMul(Xt, X);
 for (let i = 0; i < 3; i++) XtX[i][i] += ridge;
 const Xty = matVecMul(Xt, y);
 return gaussJordan(XtX, Xty);
}

function gaussJordan(A: number[][], b: number[]): number[] {
 const n = A.length;
 const aug = A.map((row, i) => [...row, b[i]]);
 for (let col = 0; col < n; col++) {
  let maxRow = col;
  for (let row = col + 1; row < n; row++) {
   if (Math.abs(aug[row][col]) > Math.abs(aug[maxRow][col])) maxRow = row;
  }
  [aug[col], aug[maxRow]] = [aug[maxRow], aug[col]];
  const pivot = aug[col][col];
  if (Math.abs(pivot) < 1e-12) continue;
  for (let j = col; j <= n; j++) aug[col][j] /= pivot;
  for (let row = 0; row < n; row++) {
   if (row === col) continue;
   const factor = aug[row][col];
   for (let j = col; j <= n; j++) aug[row][j] -= factor * aug[col][j];
  }
 }
 return aug.map(row => row[n]);
}

function computeSSR(params: number[], taus: number[], yields: number[]): number {
 let ssr = 0;
 for (let i = 0; i < taus.length; i++) {
  const err = yields[i] - nsYield(taus[i], params[0], params[1], params[2], params[3]);
  ssr += err * err;
 }
 return ssr;
}

// ============================================================
// Nelder-Mead Simplex
// ============================================================

function nelderMead(
 taus: number[], yields: number[], initial: number[], maxIter: number
): number[] {
 const n = initial.length;
 const simplex: number[][] = [];
 const values: number[] = [];
 for (let i = 0; i <= n; i++) {
  const point = [...initial];
  if (i > 0) point[i - 1] *= 1.05 + 0.01;
  simplex.push(point);
  values.push(computeSSR(point, taus, yields));
 }

 for (let iter = 0; iter < maxIter; iter++) {
  simplex.sort((a, b) => computeSSR(a, taus, yields) - computeSSR(b, taus, yields));
  const centroid = simplex.slice(0, n).reduce((s, p) => s.map((v, i) => v + p[i]), new Array(n).fill(0)).map(v => v / n);
  const worst = simplex[n];
  const xr = centroid.map((v, i) => 2 * v - worst[i]);
  const fR = computeSSR(xr, taus, yields);
  const fWorst = computeSSR(worst, taus, yields);

  if (fR < computeSSR(simplex[0], taus, yields)) {
   const xe = centroid.map((v, i) => 2 * xr[i] - v);
   if (computeSSR(xe, taus, yields) < fR) simplex[n] = xe;
   else simplex[n] = xr;
  } else if (fR < computeSSR(simplex[n - 1], taus, yields)) {
   simplex[n] = xr;
  } else {
   if (fR < fWorst) {
    const xc = centroid.map((v, i) => (v + xr[i]) / 2);
    if (computeSSR(xc, taus, yields) < fR) { simplex[n] = xc; continue; }
   }
   const xc2 = centroid.map((v, i) => (v + worst[i]) / 2);
   if (computeSSR(xc2, taus, yields) < fWorst) {
    simplex[n] = xc2;
   } else {
    for (let i = 1; i <= n; i++) {
     simplex[i] = simplex[i].map((v, j) => (simplex[0][j] + v) / 2);
    }
   }
  }
 }

 simplex.sort((a, b) => computeSSR(a, taus, yields) - computeSSR(b, taus, yields));
 return simplex[0];
}

// ============================================================
// Synthetic Market Data Generator
// ============================================================

function generateMarketYields(seed: number): { taus: number[]; yields: number[] } {
 const taus = [0.0833, 0.25, 0.5, 1, 2, 3, 5, 7, 10, 20, 30];
 const b0 = 4.0 + 0.5 * (seededRandom(seed) - 0.5);
 const b1 = -2.0 + 1.0 * (seededRandom(seed + 1) - 0.5);
 const b2 = 1.5 + 1.0 * (seededRandom(seed + 2) - 0.5);
 const lambda = 0.8 + 0.4 * (seededRandom(seed + 3) - 0.5);
 const yields = taus.map((tau, i) => {
  const noise = 0.05 * (seededRandom(seed + 10 + i * 7) - 0.5);
  return nsYield(tau, b0, b1, b2, lambda) + noise;
 });
 return { taus, yields };
}

function seededRandom(seed: number): number {
 const x = Math.sin(seed * 9301 + 49297) * 233280;
 return x - Math.floor(x);
}

// ============================================================
// NS Result Type
// ============================================================

interface NSResult {
 beta0: number;
 beta1: number;
 beta2: number;
 lambda: number;
 fittedYields: number[];
 taus: number[];
 marketYields: number[];
 rmse: number;
 mae: number;
 factorLoadings: { tau: number; l0: number; l1: number; l2: number }[];
 denseTaus: number[];
 denseFitted: number[];
 calibMethod: string;
}

function runNelsonSiegel(
 taus: number[], marketYields: number[], fixedLambda: number | null,
 method: string, ridge: number
): NSResult {
 let b0: number, b1: number, b2: number, lambda: number;

 if (method === 'OLS (Fixed λ)' && fixedLambda !== null) {
  lambda = fixedLambda;
  const X = buildDesignMatrix(taus, lambda);
  const betas = solveOLS(X, marketYields, ridge);
  b0 = betas[0]; b1 = betas[1]; b2 = betas[2];
 } else if (method === 'Nelder-Mead') {
  let bestSSR = Infinity;
  let bestBetas: number[] = [];
  let bestLambda = 0.5;
  for (let li = 0; li < 30; li++) {
   const trialLambda = 0.1 + li * 0.15;
   const X = buildDesignMatrix(taus, trialLambda);
   const betas = solveOLS(X, marketYields, ridge);
   const ssr = computeSSR([betas[0], betas[1], betas[2], trialLambda], taus, marketYields);
   if (ssr < bestSSR) { bestSSR = ssr; bestBetas = betas; bestLambda = trialLambda; }
  }
  const result = nelderMead(taus, marketYields, [bestBetas[0], bestBetas[1], bestBetas[2], bestLambda], 200);
  b0 = result[0]; b1 = result[1]; b2 = result[2]; lambda = Math.max(0.01, result[3]);
 } else {
  let bestSSR = Infinity;
  let bestBetas: number[] = [];
  let bestLambda = 0.5;
  for (let li = 0; li < 40; li++) {
   const trialLambda = 0.05 + li * 0.12;
   const X = buildDesignMatrix(taus, trialLambda);
   const betas = solveOLS(X, marketYields, ridge);
   const ssr = computeSSR([betas[0], betas[1], betas[2], trialLambda], taus, marketYields);
   if (ssr < bestSSR) { bestSSR = ssr; bestBetas = betas; bestLambda = trialLambda; }
  }
  b0 = bestBetas[0]; b1 = bestBetas[1]; b2 = bestBetas[2]; lambda = bestLambda;
 }

 const fittedYields = taus.map(t => nsYield(t, b0, b1, b2, lambda));
 const residuals = marketYields.map((y, i) => y - fittedYields[i]);
 const rmse = Math.sqrt(residuals.reduce((s, r) => s + r * r, 0) / residuals.length);
 const mae = residuals.reduce((s, r) => s + Math.abs(r), 0) / residuals.length;

 const denseTaus: number[] = [];
 for (let i = 0; i <= 200; i++) denseTaus.push(i * 0.2);
 const denseFitted = denseTaus.map(t => nsYield(t, b0, b1, b2, lambda));

 const factorLoadings = denseTaus.map(tau => {
  if (tau <= 1e-10) return { tau, l0: 1, l1: 1, l2: 0 };
  const lt = lambda * tau;
  const f1 = (1 - Math.exp(-lt)) / lt;
  const f2 = f1 - Math.exp(-lt);
  return { tau, l0: 1, l1: f1, l2: f2 };
 });

 return { beta0: b0, beta1: b1, beta2: b2, lambda, fittedYields, taus, marketYields, rmse, mae, factorLoadings, denseTaus, denseFitted, calibMethod: method };
}

// ============================================================
// Canvas Components
// ============================================================

const TermStructureCanvas: React.FC<{
 result: NSResult;
 animFrame: number;
}> = ({ result, animFrame }) => {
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

  const padL = 48, padR = 16, padT = 28, padB = 24;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;

  const maxTau = 30;
  const allYields = [...result.marketYields, ...result.denseFitted];
  const minY = Math.min(...allYields);
  const maxY = Math.max(...allYields);
  const yRange = Math.max(maxY - minY, 0.5);

  ctx.strokeStyle = 'rgba(148, 163, 184, 0.15)';
  ctx.lineWidth = 0.5;
  for (let t = 0; t <= 30; t += 5) {
   const x = padL + (t / maxTau) * plotW;
   ctx.beginPath(); ctx.moveTo(x, padT); ctx.lineTo(x, padT + plotH); ctx.stroke();
   ctx.fillStyle = '#475569';
   ctx.font = '7px JetBrains Mono, monospace';
   ctx.textAlign = 'center';
   ctx.fillText(`${t}Y`, x, padT + plotH + 12);
  }
  for (let v = 0; v <= 10; v += 2) {
   const yVal = minY + (v / 10) * yRange;
   const y = padT + plotH - ((yVal - minY) / yRange) * plotH;
   ctx.beginPath(); ctx.moveTo(padL, y); ctx.lineTo(padL + plotW, y); ctx.stroke();
   ctx.fillStyle = '#475569';
   ctx.font = '7px JetBrains Mono, monospace';
   ctx.textAlign = 'right';
   ctx.fillText(yVal.toFixed(1), padL - 4, y + 3);
  }

  ctx.strokeStyle = '#10b981';
  ctx.lineWidth = 2.5;
  ctx.shadowColor = 'rgba(16, 185, 129, 0.3)';
  ctx.shadowBlur = 6;
  ctx.beginPath();
  for (let i = 0; i < result.denseTaus.length; i++) {
   const tau = result.denseTaus[i];
   if (tau > maxTau) break;
   const x = padL + (tau / maxTau) * plotW;
   const y = padT + plotH - ((result.denseFitted[i] - minY) / yRange) * plotH;
   if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.stroke();
  ctx.shadowBlur = 0;

  for (let i = 0; i < result.taus.length; i++) {
   const tau = result.taus[i];
   if (tau > maxTau) continue;
   const x = padL + (tau / maxTau) * plotW;
   const y = padT + plotH - ((result.marketYields[i] - minY) / yRange) * plotH;
   ctx.fillStyle = '#fbbf24';
   ctx.shadowColor = 'rgba(251, 191, 36, 0.5)';
   ctx.shadowBlur = 8;
   ctx.beginPath();
   ctx.moveTo(x, y - 5);
   ctx.lineTo(x + 4, y);
   ctx.lineTo(x, y + 5);
   ctx.lineTo(x - 4, y);
   ctx.closePath();
   ctx.fill();
   ctx.shadowBlur = 0;
  }

  const pulseX = padL + (((animFrame % 200) / 200) * maxTau / maxTau) * plotW;
  const pulseIdx = Math.floor(((animFrame % 200) / 200) * result.denseTaus.length);
  if (pulseIdx < result.denseFitted.length) {
   const pulseY = padT + plotH - ((result.denseFitted[pulseIdx] - minY) / yRange) * plotH;
   ctx.fillStyle = 'rgba(16, 185, 129, 0.4)';
   ctx.beginPath();
   ctx.arc(pulseX, pulseY, 4, 0, Math.PI * 2);
   ctx.fill();
  }

  ctx.fillStyle = '#64748b';
  ctx.font = '7px JetBrains Mono, monospace';
  ctx.textAlign = 'left';
  ctx.fillText('Term Structure Spline | Emerald: NS fitted curve | Gold ♦: market yields', padL + 4, 12);
 }, [result, animFrame]);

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

const FactorLoadingCanvas: React.FC<{
 result: NSResult;
 animFrame: number;
}> = ({ result, animFrame }) => {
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

  const padL = 44, padR = 16, padT = 28, padB = 24;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;
  const maxTau = 30;

  const series = [
   { data: result.factorLoadings.map(f => f.l0), color: '#3b82f6', label: 'β₀ (Level)' },
   { data: result.factorLoadings.map(f => f.l1), color: '#dc2626', label: 'β₁ (Slope)' },
   { data: result.factorLoadings.map(f => f.l2), color: '#f59e0b', label: 'β₂ (Curvature)' },
  ];

  const all = series.flatMap(s => s.data);
  const minV = Math.min(...all, 0);
  const maxV = Math.max(...all, 1);
  const vRange = maxV - minV;

  ctx.strokeStyle = 'rgba(148, 163, 184, 0.1)';
  ctx.lineWidth = 0.5;
  for (let t = 0; t <= 30; t += 5) {
   const x = padL + (t / maxTau) * plotW;
   ctx.beginPath(); ctx.moveTo(x, padT); ctx.lineTo(x, padT + plotH); ctx.stroke();
   ctx.fillStyle = '#475569';
   ctx.font = '7px JetBrains Mono, monospace';
   ctx.textAlign = 'center';
   ctx.fillText(`${t}Y`, x, padT + plotH + 12);
  }

  for (const s of series) {
   ctx.strokeStyle = s.color;
   ctx.lineWidth = 2;
   ctx.beginPath();
   for (let i = 0; i < s.data.length; i++) {
    const tau = result.factorLoadings[i].tau;
    if (tau > maxTau) break;
    const x = padL + (tau / maxTau) * plotW;
    const y = padT + plotH - ((s.data[i] - minV) / vRange) * plotH;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
   }
   ctx.stroke();

   ctx.fillStyle = s.color;
   ctx.font = '6px JetBrains Mono, monospace';
   ctx.textAlign = 'left';
   ctx.fillText(s.label, padL + 4, padT + 10 + series.indexOf(s) * 10);
  }

  const pulseIdx = Math.min(Math.floor((animFrame % 200) / 200 * result.factorLoadings.length), result.factorLoadings.length - 1);
  if (pulseIdx >= 0) {
   const tau = result.factorLoadings[pulseIdx].tau;
   if (tau <= maxTau) {
    const x = padL + (tau / maxTau) * plotW;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.2)';
    ctx.fillRect(x - 1, padT, 2, plotH);
   }
  }

  ctx.fillStyle = '#64748b';
  ctx.font = '7px JetBrains Mono, monospace';
  ctx.textAlign = 'left';
  ctx.fillText('Factor Loading Decay Profiles | Blue: Level | Red: Slope | Amber: Curvature', padL + 4, 12);
 }, [result, animFrame]);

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

// ============================================================
// Slider Component
// ============================================================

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

// ============================================================
// Main NelsonSiegelWorkspace
// ============================================================

const METHODS = ['OLS (Fixed λ)', 'Grid Search', 'Nelder-Mead'];
const MARKET_PRESETS = ['Normal', 'Steep', 'Flat', 'Inverted', 'Humped'];

export const NelsonSiegelWorkspace: React.FC<{ onBack?: () => void }> = ({ onBack }) => {
 const [dataMode, setDataMode] = useState<DataMode>('synthetic');
 const [symbol, setSymbol] = useState('');
  useAssetClassPreselect(setSymbol);
 const [lambda, setLambda] = useState(0.8);
 const [method, setMethod] = useState('Grid Search');
 const [ridge, setRidge] = useState(0.001);
 const [marketPreset, setMarketPreset] = useState('Normal');
 const [seed, setSeed] = useState(42);
 const [animFrame, setAnimFrame] = useState(0);
 const [result, setResult] = useState<NSResult | null>(null);
 const [liveUpdate, setLiveUpdate] = useState(true);

  const handleSnapshotReady = useCallback((snapshot: InstrumentSnapshot) => {
    setDataMode('live');
  }, []);

  const { data: candles, loading: candlesLoading } = useCandleData(symbol, { enabled: dataMode === 'live' });
 const { liveParams } = useModelData('NELSON_SIEGEL', symbol, dataMode === 'live');

 useEffect(() => {
  const interval = setInterval(() => setAnimFrame(f => f + 1), 60);
  return () => clearInterval(interval);
 }, []);

 const feed = useDatasetFeed('NELSON_SIEGEL');

 const prevParamsRef = useRef({ lambda, ridge });
 const [explainOpen, setExplainOpen] = useState(false);
 const [explainResultData, setExplainResultData] = useState<ExplainResult | null>(null);

 const handleExplain = useCallback(() => {
  const modelFn = (p: Record<string, number>) => {
   const { taus, yields } = feed?.yieldTenors && feed?.yieldRates
    ? { taus: feed.yieldTenors, yields: feed.yieldRates }
    : generateMarketYields(seed);
   const res = runNelsonSiegel(taus, yields, p.lambda, method, p.ridge);
   return { rmse: res.rmse, beta0: res.beta0, beta1: res.beta1, beta2: res.beta2 };
  };

  const r = explainResult({
   modelId: 'NELSON_SIEGEL',
   domain: 'Yield Curve',
   previousParams: prevParamsRef.current,
   currentParams: { lambda, ridge },
   modelFn,
   outputKeys: ['rmse'],
   outputLabels: { rmse: 'RMSE', beta0: 'Level (β₀)', beta1: 'Slope (β₁)', beta2: 'Curvature (β₂)' },
   paramLabels: NELSON_SIEGEL_CONFIG.paramLabels,
  }, explainNelsonSiegel, () => NELSON_SIEGEL_INSIGHT);

  setExplainResultData(r);
  setExplainOpen(true);
  prevParamsRef.current = { lambda, ridge };
 }, [lambda, ridge, method, seed, feed?.yieldTenors, feed?.yieldRates]);

 const computeResult = useCallback(() => {
  const { taus, yields } = feed?.yieldTenors && feed?.yieldRates
   ? { taus: feed.yieldTenors, yields: feed.yieldRates }
   : generateMarketYields(seed);
  let adjustedYields = [...yields];

  if (marketPreset === 'Steep') {
   adjustedYields = yields.map((y, i) => y + 3.0 * Math.exp(-taus[i] * 0.5));
  } else if (marketPreset === 'Flat') {
   const avg = yields.reduce((s, v) => s + v, 0) / yields.length;
   adjustedYields = yields.map(() => avg + 0.2 * (seededRandom(seed + 99) - 0.5));
  } else if (marketPreset === 'Inverted') {
   adjustedYields = yields.map((y, i) => y + 4.0 * Math.exp(-taus[i] * 2) - 2.0 * (1 - Math.exp(-taus[i] * 0.2)));
  } else if (marketPreset === 'Humped') {
   adjustedYields = yields.map((y, i) => y + 1.5 * (taus[i] / 5) * Math.exp(1 - taus[i] / 5));
  }

  const fixedLambda = method === 'OLS (Fixed λ)' ? lambda : null;
  const res = runNelsonSiegel(taus, adjustedYields, fixedLambda, method, ridge);
  setResult(res);
 }, [lambda, method, ridge, marketPreset, seed, feed?.yieldTenors, feed?.yieldRates]);

 useEffect(() => {
  if (liveUpdate) computeResult();
 }, [lambda, method, ridge, marketPreset, liveUpdate, computeResult]);

 const handleRun = useCallback(() => {
  computeResult();
 }, [computeResult]);

  return (
  <>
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
      style={{ background: 'linear-gradient(135deg, rgba(16,185,129,0.15), rgba(59,130,246,0.1))', border: '1px solid rgba(16,185,129,0.2)', color: '#10b981' }}>
      <TrendingUp size={20} />
     </div>
     <div>
       <h1 className="text-xl font-bold text-white tracking-tight">Nelson-Siegel Yield Curve Fitting</h1>
       <p className="text-sm text-white/40">Parsimonious term structure model — Level, Slope, and Curvature factor decomposition</p>
      </div>
      <div className="ml-auto">
       <InstrumentPicker symbol={symbol} onSymbolChange={setSymbol} loading={candlesLoading} onSnapshotReady={handleSnapshotReady} />
      </div>
      <div className="ml-auto hidden sm:block">
       <label className="flex items-center gap-2 text-xs text-white/40 cursor-pointer">
        <input type="checkbox" checked={liveUpdate} onChange={e => setLiveUpdate(e.target.checked)}
         className="rounded bg-[#0a0b0d] border-slate-600" />
        Live
       </label>
      </div>
    </div>

    {/* PILLAR 1 — GOVERNING EQUATION FRAME (CAPM BLUEPRINT) */}
    <div className="w-full flex flex-col justify-center items-center py-6 border-b border-t border-white/5 bg-[#0a0b0d] mb-6">
      <span className="text-[10px] tracking-[0.2em] uppercase text-zinc-500 mb-3">
        Governing Equation — Framework Core
      </span>
      <div className="pillar1-classic-typeset">
        <div className="text-xs text-white/40 font-mono uppercase tracking-widest mb-4 text-center">Nelson-Siegel Yield Curve Parameterization</div>
        <div className="pillar1-classic-typeset mb-4">
          <BlockMath math="y(\tau) = \beta_0 + \beta_1 \cdot \frac{1 - e^{-\lambda\tau}}{\lambda\tau} + \beta_2 \cdot \left(\frac{1 - e^{-\lambda\tau}}{\lambda\tau} - e^{-\lambda\tau}\right)" />
        </div>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div className="space-y-2 p-3 rounded-none bg-[#0a0b0d]/30 border border-white/5/50 text-center">
            <h3 className="text-sm font-bold text-blue-400">Level (β₀)</h3>
            <div className="text-[10px] text-white/40 font-mono">τ → ∞ ⇒ y → β₀</div>
            <div className="text-[10px] text-white/40">Long-term rate regime</div>
          </div>
          <div className="space-y-2 p-3 rounded-none bg-[#0a0b0d]/30 border border-white/5/50 text-center">
            <h3 className="text-sm font-bold text-red-400">Slope (β₁)</h3>
            <div className="text-[10px] text-white/40 font-mono">τ → 0 ⇒ y → β₀+β₁</div>
            <div className="text-[10px] text-white/40">Short-term monetary dynamics</div>
          </div>
          <div className="space-y-2 p-3 rounded-none bg-[#0a0b0d]/30 border border-white/5/50 text-center">
            <h3 className="text-sm font-bold text-amber-400">Curvature (β₂)</h3>
            <div className="text-[10px] text-white/40 font-mono">Medium-term hump/trough</div>
            <div className="text-[10px] text-white/40">Mid-curve flexibility</div>
          </div>
          <div className="space-y-2 p-3 rounded-none bg-[#0a0b0d]/30 border border-white/5/50 text-center">
            <h3 className="text-sm font-bold text-emerald-400">Decay (λ)</h3>
            <div className="text-[10px] text-white/40 font-mono">Exponential decay rate</div>
            <div className="text-[10px] text-white/40">Curvature peak location</div>
          </div>
        </div>
      </div>
     </div>

    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">

     <div className="lg:col-span-4 fluid-card bg-[#0a0b0d] border border-white/5 rounded-none p-5 space-y-5">
      <div className="text-xs text-white font-semibold uppercase tracking-wider flex items-center gap-2">
       <Filter size={14} className="text-emerald-400" />
       Calibration Controls
      </div>
      <div className="space-y-4">
       <SliderInput label="Decay λ" value={lambda} min={0.05} max={3.0} step={0.05}
        subtext="Exponential decay rate; controls curvature peak location." onChange={setLambda} accentColor="#10b981" />

       <div className="space-y-1.5">
        <label className="text-base font-semibold text-white">Optimization Method</label>
        <div className="flex gap-1 flex-wrap">
         {METHODS.map(m => (
          <button key={m}
           onClick={() => setMethod(m)}
           className={'px-3 py-1.5 rounded text-[10px] font-bold uppercase tracking-wider transition-all ' + (method === m ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40' : 'bg-[#0a0b0d]/50 text-white/40 border border-transparent')}
          >
           {m}
          </button>
         ))}
        </div>
       </div>

       <SliderInput label="L2 Ridge α" value={ridge} min={0} max={0.1} step={0.001}
        subtext="Regularization for multicollinearity." onChange={setRidge} accentColor="#8b5cf6" />

       <div className="space-y-1.5">
        <label className="text-base font-semibold text-white">Market Preset</label>
        <div className="flex gap-1 flex-wrap">
         {MARKET_PRESETS.map(m => (
          <button key={m}
           onClick={() => setMarketPreset(m)}
           className={'px-3 py-1.5 rounded text-[10px] font-bold uppercase tracking-wider transition-all ' + (marketPreset === m ? 'bg-amber-500/20 text-amber-400 border border-amber-500/40' : 'bg-[#0a0b0d]/50 text-white/40 border border-transparent')}
          >
           {m}
          </button>
         ))}
        </div>
       </div>

       <button
        onClick={handleRun}
        className="w-full flex items-center justify-center gap-2 py-3 rounded-none text-sm font-bold uppercase tracking-widest transition-all duration-200"
        style={{
         background: 'rgba(16,185,129,0.1)',
         border: '1px solid rgba(16,185,129,0.25)',
         color: '#10b981',
         boxShadow: "none",
        }}
       >
        <Zap size={12} /> Run Calibration
       </button>
       <button
        onClick={handleExplain}
        className="w-full flex items-center justify-center gap-2 py-2.5 px-3 text-[10px] font-mono font-bold uppercase tracking-widest transition-all duration-200"
        style={{ background: 'rgba(139,92,246,0.06)', border: '1px solid rgba(139,92,246,0.2)', color: '#8b5cf6' }}>
        <Brain size={13} /> Explain This Result
       </button>
      </div>
     </div>

     <div className="lg:col-span-4 fluid-card space-y-5">
      {!result ? (
       <div className="bg-[#0a0b0d] border border-white/5 rounded-none p-6 text-center">
        <p className="text-sm text-white/40 font-mono">Configure parameters and run calibration.</p>
       </div>
      ) : (
       <>
        <div className="bg-[#0a0b0d] border border-white/5 rounded-none p-5">
         <h3 className="text-xs text-white font-semibold uppercase tracking-wider mb-3 flex items-center gap-2">
          <Activity size={12} className="text-emerald-400" />
          Calibration Residual Scoreboard
         </h3>
         <div className="border border-white/5 rounded-none overflow-hidden bg-[#0a0b0d] divide-y divide-slate-800/60">
          <div className="flex justify-between items-center px-4 py-3">
           <span className="text-sm text-white/40 font-medium">RMSE</span>
           <span className="font-mono text-sm font-bold text-emerald-400">{(result.rmse * 100).toFixed(2)} bp</span>
          </div>
          <div className="flex justify-between items-center px-4 py-3">
           <span className="text-sm text-white/40 font-medium">MAE</span>
           <span className="font-mono text-sm font-bold text-cyan-400">{(result.mae * 100).toFixed(2)} bp</span>
          </div>
          <div className="flex justify-between items-center px-4 py-3">
           <span className="text-sm text-white/40 font-medium">Method</span>
           <span className="font-mono text-sm font-bold text-amber-400">{result.calibMethod}</span>
          </div>
          <div className="flex justify-between items-center px-4 py-3">
           <span className="text-sm text-white/40 font-medium">Maturities</span>
           <span className="font-mono text-sm font-bold text-white">{result.taus.length} nodes</span>
          </div>
         </div>
        </div>

        <div className="bg-[#0a0b0d] border border-white/5 rounded-none p-5">
         <h3 className="text-xs text-white font-semibold uppercase tracking-wider mb-3 flex items-center gap-2">
          <BarChart3 size={12} className="text-emerald-400" />
          Beta Matrix — Latent Factors
         </h3>
         <div className="border border-white/5 rounded-none overflow-hidden bg-[#0a0b0d] divide-y divide-slate-800/60">
          <div className="flex justify-between items-center px-4 py-3">
           <span className="text-sm font-bold text-blue-400">β₀ (Level)</span>
           <span className="font-mono text-sm font-bold text-white">{result.beta0.toFixed(4)}</span>
          </div>
          <div className="flex justify-between items-center px-4 py-3">
           <span className="text-sm font-bold text-red-400">β₁ (Slope)</span>
           <span className="font-mono text-sm font-bold text-white">{result.beta1.toFixed(4)}</span>
          </div>
          <div className="flex justify-between items-center px-4 py-3">
           <span className="text-sm font-bold text-amber-400">β₂ (Curvature)</span>
           <span className="font-mono text-sm font-bold text-white">{result.beta2.toFixed(4)}</span>
          </div>
          <div className="flex justify-between items-center px-4 py-3">
           <span className="text-sm font-bold text-emerald-400">λ (Decay)</span>
           <span className="font-mono text-sm font-bold text-white">{result.lambda.toFixed(4)}</span>
          </div>
         </div>
        </div>

        <div className="bg-[#0a0b0d] border border-white/5 rounded-none p-5">
         <h3 className="text-xs text-white font-semibold uppercase tracking-wider mb-3 flex items-center gap-2">
          <Sigma size={12} className="text-emerald-400" />
          Residuals by Tenor
         </h3>
         <div className="border border-white/5 rounded-none overflow-hidden bg-[#0a0b0d]">
          {result.taus.map((tau, i) => (
           <div key={i} className="flex justify-between items-center px-4 py-2 border-b border-white/5/60 last:border-0">
            <span className="text-xs text-white/40 font-mono">{tau < 1 ? `${Math.round(tau * 12)}M` : `${tau}Y`}</span>
            <span className="text-xs font-mono" style={{ color: Math.abs(result.marketYields[i] - result.fittedYields[i]) > 0.1 ? '#ef4444' : '#22c55e' }}>
             {(result.marketYields[i] - result.fittedYields[i]).toFixed(3)}
            </span>
           </div>
          ))}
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
        <p className="text-[10px] font-mono text-white/40 uppercase tracking-widest">Term Structure Spline &amp; Factor Loading Waveform</p>
       </div>
      </div>

      {!result ? (
       <div className="w-full bg-[#0a0b0d] border border-white/5 rounded-none flex items-center justify-center" style={{ height: 460 }}>
        <p className="text-sm text-white/40 font-mono">Run calibration to render yield curve</p>
       </div>
      ) : (
       <>
        <TermStructureCanvas result={result} animFrame={animFrame} />
        <div className="mt-2">
         <FactorLoadingCanvas result={result} animFrame={animFrame} />
        </div>
        <div className="mt-3 text-xs font-mono text-white/40 bg-[#0a0b0d] p-3 rounded-none border border-white/5 leading-relaxed space-y-1">
         <p><span className="text-white/40 font-bold">Term Structure:</span> Emerald fitted curve through Gold ♦ market yields. Pulsing dot tracks the curve.</p>
         <p><span className="text-white/40 font-bold">Factor Loadings:</span> Blue β₀ (constant), Red β₁ (decays from 1→0), Amber β₂ (hump peaks at medium tenor).</p>
         <p><span className="text-white/40 font-bold">λ Increase:</span> Amber hump contracts leftward; the fitted curve's mid-section stiffens.</p>
         <p><span className="text-white/40 font-bold">Inversion:</span> β₁ flips positive; Emerald curve inverts downward (short rates &gt; long rates).</p>
        </div>
       </>
      )}
     </div>
    </div>
    </div>
  </div>
  <Suspense>
  <ExplainResultModal isOpen={explainOpen} onClose={() => setExplainOpen(false)} result={explainResultData} />
  </Suspense>
  </>
 );
};
