import React, { useState, useRef, useEffect, useCallback } from 'react';
import { useAssetClassPreselect } from '../hooks/useAssetClassPreselect';
import { Activity, Zap, DollarSign, BarChart3, Play, Settings2 } from 'lucide-react';
import { BlockMath } from './math/MathRenderer';
import { AbstractModelLayout } from './AbstractModelLayout';
import { ParamSlider } from './ParamSlider';
import { useQuantModel } from '../hooks/useQuantModel';
import { InstrumentPicker } from './InstrumentPicker';
import type { InstrumentSnapshot } from '../lib/api';
import type { DataMode } from '../types/marketData';
import { useCandleData } from '../hooks/useCandleData';
import { useModelData } from '../hooks/useModelData';
import { boxMuller as gaussianRandom } from '../math/random';
import { normCdf as normalCDF } from '../math/normal';

const { exp, log, sqrt, abs, pow, max, min, PI } = Math;

function erf(x: number): number {
 const a1 = 0.254829592, a2 = -0.284496736, a3 = 1.421413741, a4 = -1.453152027, a5 = 1.061405429, p = 0.3275911;
 const sign = x < 0 ? -1 : 1;
 x = abs(x);
 const t = 1 / (1 + p * x);
 return sign * (1 - (((((a5 * t + a4) * t) + a3) * t + a2) * t + a1) * t * exp(-x * x));
}

function theta(t: number, a: number, sigma: number, fwd: number): number {
 return a * fwd + (sigma * sigma) / (2 * a) * (1 - exp(-2 * a * t));
}

function B_func(tau: number, a: number): number {
 if (tau <= 1e-10) return 0;
 return (1 - exp(-a * tau)) / a;
}

function lnA(t: number, T: number, a: number, sigma: number, fwd: number): number {
 const tau = T - t;
 if (tau <= 1e-10) return 0;
 const B = B_func(tau, a);
 const P0T = exp(-fwd * T);
 const P0t = t <= 1e-10 ? 1 : exp(-fwd * t);
 const f0t = fwd;
 const term1 = log(P0T / P0t);
 const term2 = B * f0t;
 const e_aT = exp(-a * T);
 const e_at = exp(-a * t);
 const e_2at = exp(2 * a * t);
 const factor = (e_aT - e_at) * (e_aT - e_at) * (e_2at - 1);
 const term3 = (sigma * sigma) / (4 * a * a * a) * factor;
 return term1 - term2 - term3;
}

function bondPrice(t: number, T: number, r: number, a: number, sigma: number, fwd: number): number {
 const B = B_func(T - t, a);
 const A = exp(lnA(t, T, a, sigma, fwd));
 return A * exp(-B * r);
}

function yieldFromPrice(P: number, tau: number): number {
 if (tau <= 1e-10 || P <= 0) return 0;
 return -log(P) / tau;
}

function capletPrice(P0T2: number, tau: number, F: number, K: number, sigma_cap: number, T1: number): number {
 if (sigma_cap <= 1e-12) return max(F - K, 0) * tau * P0T2;
 const d1 = (log(F / K) + 0.5 * sigma_cap * sigma_cap * T1) / (sigma_cap * sqrt(T1));
 const d2 = d1 - sigma_cap * sqrt(T1);
 return P0T2 * tau * (F * normalCDF(d1) - K * normalCDF(d2));
}

function floorletPrice(P0T2: number, tau: number, F: number, K: number, sigma_cap: number, T1: number): number {
 if (sigma_cap <= 1e-12) return max(K - F, 0) * tau * P0T2;
 const d1 = (log(F / K) + 0.5 * sigma_cap * sigma_cap * T1) / (sigma_cap * sqrt(T1));
 const d2 = d1 - sigma_cap * sqrt(T1);
 return P0T2 * tau * (K * normalCDF(-d2) - F * normalCDF(-d1));
}

function computeYieldCurves(detPath: number[], timeAxis: number[], a: number, sigma: number, fwd: number, maxT: number): { horizon: number; maturities: number[]; yields: number[] }[] {
 const horizons = [0, 1, 5, 10, 20].filter(h => h <= maxT);
 return horizons.map(h => {
  const hIdx = timeAxis.findIndex(t => t >= h);
  const r_h = hIdx >= 0 && hIdx < detPath.length ? detPath[hIdx] / 100 : fwd;
  const maturities: number[] = [];
  const yields: number[] = [];
  for (let T = h + 0.25; T <= maxT + 1; T += 0.5) {
   if (T > maxT + 1) break;
   if (T <= h) continue;
   const tau = T - h;
   const B = B_func(tau, a);
   const lnA_val = lnA(h, T, a, sigma, fwd);
   const P = exp(lnA_val) * exp(-B * r_h);
   const y = yieldFromPrice(P, tau);
   maturities.push(T);
   yields.push(y * 100);
  }
  return { horizon: h, maturities, yields };
 });
}

interface HWResult {
 paths: number[][];
 renderPaths: number[][];
 timeAxis: number[];
 meanPath: number[];
 stdPath: number[];
 thetaPath: number[];
 detPath: number[];
 bondPrice5Y: number;
 bondPrice10Y: number;
 expectedTerminalRate: number;
 negativeProb: number;
 chiSquared: number;
 capPrice: number;
 floorPrice: number;
 swaptionPrice: number;
 yieldCurves: { horizon: number; maturities: number[]; yields: number[] }[];
 latencyMs: number;
 method: string;
}

function runHWSimulation(
 r0: number, fwd: number, a: number, sigma: number, T_years: number, nPaths: number, nSteps: number
): HWResult {
 const t0 = performance.now();
 const h = T_years / nSteps;
 const paths: number[][] = [];
 let terminalSum = 0;
 let negCount = 0;

 for (let p = 0; p < nPaths; p++) {
  let r = r0;
  const pv: number[] = [r * 100];
  for (let s = 0; s < nSteps; s++) {
   const t = s * h;
   const th = theta(t, a, sigma, fwd);
   const drift = th - a * r;
   r = r + drift * h + sigma * gaussianRandom() * sqrt(h);
   pv.push(r * 100);
  }
  terminalSum += r;
  paths.push(pv);
  if (pv.some(v => v < 0)) negCount++;
 }

 const meanPath: number[] = Array(nSteps + 1).fill(0);
 const stdPath: number[] = Array(nSteps + 1).fill(0);
 for (let s = 0; s <= nSteps; s++) {
  let sum = 0;
  for (let p = 0; p < nPaths; p++) sum += paths[p][s];
  meanPath[s] = sum / nPaths;
 }
 for (let s = 0; s <= nSteps; s++) {
  let sq = 0;
  for (let p = 0; p < nPaths; p++) sq += (paths[p][s] - meanPath[s]) ** 2;
  stdPath[s] = sqrt(sq / nPaths);
 }

 const detPath: number[] = [];
 {
  let r = r0;
  detPath.push(r * 100);
  for (let s = 0; s < nSteps; s++) {
   const t = s * h;
   const th = theta(t, a, sigma, fwd);
   r = r + (th - a * r) * h;
   detPath.push(r * 100);
  }
 }

 const thetaPath: number[] = Array(nSteps + 1).fill(0);
 for (let s = 0; s <= nSteps; s++) {
  const t = s * h;
  thetaPath[s] = theta(t, a, sigma, fwd) / a * 100;
 }

 const timeAxis: number[] = Array.from({ length: nSteps + 1 }, (_, i) => +(i * h).toFixed(4));

 const expectedTerminalRate = (terminalSum / nPaths) * 100;
 const negativeProb = (negCount / nPaths) * 100;

 const bondPrice5Y = bondPrice(0, 5, r0, a, sigma, fwd);
 const bondPrice10Y = bondPrice(0, 10, r0, a, sigma, fwd);

 const marketBond5Y = exp(-fwd * 5);
 const chiSquared = (bondPrice5Y - marketBond5Y) ** 2 * 10000;

 const tau = 0.25;
 const F = (exp(fwd * 5) - 1) / 5;
 const sigma_cap = sigma * B_func(5, a) / 5;
 const capStrike = F + 0.005;
 const floorStrike = max(F - 0.005, 0.001);
 const P0T2 = exp(-fwd * (5 + tau));
 const capPrice = capletPrice(P0T2, tau, F, capStrike, sigma_cap, 5);
 const floorPrice = floorletPrice(P0T2, tau, F, floorStrike, sigma_cap, 5);

 const swaptionMaturity = 1;
 const swapTenor = 5;
 const swaptionStrike = fwd;
 const P0T_swp = bondPrice(0, swaptionMaturity + swapTenor, r0, a, sigma, fwd);
 const annuity = (1 - exp(-fwd * swapTenor)) / fwd;
 const sigma_swpn = sigma * sqrt((1 - exp(-2 * a * swaptionMaturity)) / (2 * a)) * B_func(swapTenor, a);
 const d1_swpn = (log(fwd / swaptionStrike) + 0.5 * sigma_swpn * sigma_swpn * swaptionMaturity) / (sigma_swpn * sqrt(swaptionMaturity));
 const d2_swpn = d1_swpn - sigma_swpn * sqrt(swaptionMaturity);
 const swaptionPrice = annuity * (fwd * normalCDF(d1_swpn) - swaptionStrike * normalCDF(d2_swpn));

 const renderPaths = paths.slice(0, 80);

 const yieldCurves = computeYieldCurves(detPath, timeAxis, a, sigma, fwd, T_years);

 const elapsed = performance.now() - t0;
 return {
  paths, renderPaths, timeAxis, meanPath, stdPath, thetaPath, detPath,
  bondPrice5Y, bondPrice10Y, expectedTerminalRate, negativeProb, chiSquared,
  capPrice, floorPrice, swaptionPrice, yieldCurves, latencyMs: elapsed,
  method: 'Euler-Maruyama'
 };
}

const ShortRateFanChart: React.FC<{ result: HWResult; animFrame: number }> = ({ result, animFrame }) => {
 const canvasRef = useRef<HTMLCanvasElement>(null);
 const draw = useCallback(() => {
  const canvas = canvasRef.current;
  if (!canvas || result.renderPaths.length === 0) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const W = canvas.width, H = canvas.height;
  const pad = { t: 16, b: 22, l: 40, r: 12 };
  const pw = W - pad.l - pad.r, ph = H - pad.t - pad.b;

  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = '#0a0b0d';
  ctx.fillRect(0, 0, W, H);

  const allVals = result.renderPaths.flat().concat(result.meanPath).concat(result.thetaPath);
  let yMin = Infinity, yMax = -Infinity;
  for (const v of allVals) { if (v < yMin) yMin = v; if (v > yMax) yMax = v; }
  const yRange = max(yMax - yMin, 1);
  yMin -= yRange * 0.1;
  yMax += yRange * 0.1;
  const yScale = ph / (yMax - yMin);

  const toX = (i: number) => pad.l + (i / result.renderPaths[0].length) * pw;
  const toY = (v: number) => pad.t + ph - (v - yMin) * yScale;

  ctx.strokeStyle = 'rgba(255,255,255,0.04)';
  ctx.lineWidth = 0.5;
  for (let i = 0; i <= 4; i++) {
   const x = pad.l + (i / 4) * pw;
   ctx.beginPath(); ctx.moveTo(x, pad.t); ctx.lineTo(x, pad.t + ph); ctx.stroke();
  }
  for (let i = 0; i <= 4; i++) {
   const y = pad.t + (i / 4) * ph;
   ctx.beginPath(); ctx.moveTo(pad.l, y); ctx.lineTo(pad.l + pw, y); ctx.stroke();
  }

  ctx.fillStyle = 'rgba(255,255,255,0.3)';
  ctx.font = '9px monospace';
  ctx.textAlign = 'right';
  for (let i = 0; i <= 4; i++) {
   const v = yMax - (i / 4) * (yMax - yMin);
   ctx.fillText(v.toFixed(1) + '%', pad.l - 4, pad.t + (i / 4) * ph + 3);
  }
  ctx.textAlign = 'center';
  ctx.fillText('Time (yr)', pad.l + pw / 2, H - 4);

  const n3 = result.renderPaths[0].length;
  const scanIdx = Math.floor((animFrame % 240) / 240 * n3);

  const bands: [number, string][] = [
   [3, 'rgba(0,240,255,0.03)'],
   [2, 'rgba(0,240,255,0.05)'],
   [1, 'rgba(0,240,255,0.10)'],
  ];
  for (const [k, color] of bands) {
   ctx.fillStyle = color;
   ctx.beginPath();
   for (let i = 0; i < n3; i++) {
    const x = toX(i);
    const yU = toY(result.meanPath[i] + k * result.stdPath[i]);
    if (i === 0) ctx.moveTo(x, yU);
    else ctx.lineTo(x, yU);
   }
   for (let i = n3 - 1; i >= 0; i--) {
    const x = toX(i);
    const yL = toY(result.meanPath[i] - k * result.stdPath[i]);
    ctx.lineTo(x, yL);
   }
   ctx.closePath();
   ctx.fill();
  }

  for (let p = 0; p < min(result.renderPaths.length, 60); p++) {
   ctx.strokeStyle = 'rgba(0,240,255,0.12)';
   ctx.lineWidth = 0.6;
   ctx.beginPath();
   for (let i = 0; i < n3; i++) {
    const x = toX(i), y = toY(result.renderPaths[p][i]);
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
   }
   ctx.stroke();
  }

  ctx.strokeStyle = '#3b82f6';
  ctx.lineWidth = 2;
  ctx.shadowColor = 'rgba(59,130,246,0.5)';
  ctx.shadowBlur = 8;
  ctx.beginPath();
  for (let i = 0; i < n3; i++) {
   const x = toX(i), y = toY(result.meanPath[i]);
   if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.stroke();
  ctx.shadowBlur = 0;

  ctx.strokeStyle = '#06b6d4';
  ctx.lineWidth = 1.5;
  ctx.setLineDash([4, 4]);
  ctx.beginPath();
  for (let i = 0; i < n3; i++) {
   const x = toX(i), y = toY(result.thetaPath[i]);
   if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.fillStyle = 'rgba(59,130,246,0.4)';
  ctx.beginPath();
  const sx = toX(scanIdx);
  ctx.arc(sx, toY(result.meanPath[scanIdx]), 3, 0, 2 * PI);
  ctx.fill();
  ctx.strokeStyle = 'rgba(59,130,246,0.6)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(sx, pad.t);
  ctx.lineTo(sx, pad.t + ph);
  ctx.stroke();

  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  ctx.font = '8px monospace';
  ctx.textAlign = 'left';
  ctx.fillText('\u25cf 1\u03c3 2\u03c3 3\u03c3 bands', pad.l + 4, pad.t + 10);
 }, [result]);

 useEffect(() => {
  const canvas = canvasRef.current;
  if (canvas) {
   canvas.width = canvas.clientWidth * window.devicePixelRatio;
   canvas.height = canvas.clientHeight * window.devicePixelRatio;
   const ctx = canvas.getContext('2d');
   if (ctx) ctx.scale(window.devicePixelRatio, window.devicePixelRatio);
  }
 }, []);

 useEffect(() => { draw(); }, [draw, animFrame]);

 return <canvas ref={canvasRef} className="w-full h-full rounded-none" style={{ background: '#0a0b0d' }} />;
};

const YieldCurveSurface: React.FC<{ result: HWResult; animFrame: number }> = ({ result, animFrame }) => {
 const canvasRef = useRef<HTMLCanvasElement>(null);
 const draw = useCallback(() => {
  const canvas = canvasRef.current;
  if (!canvas || result.yieldCurves.length === 0) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const W = canvas.width, H = canvas.height;
  const pad = { t: 16, b: 22, l: 40, r: 12 };
  const pw = W - pad.l - pad.r, ph = H - pad.t - pad.b;

  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = '#0a0b0d';
  ctx.fillRect(0, 0, W, H);

  let yMin = Infinity, yMax = -Infinity;
  for (const yc of result.yieldCurves) {
   for (const y of yc.yields) { if (y < yMin) yMin = y; if (y > yMax) yMax = y; }
  }
  const yRange = max(yMax - yMin, 0.5);
  yMin -= yRange * 0.15;
  yMax += yRange * 0.15;
  const yScale = ph / (yMax - yMin);

  const allMats = result.yieldCurves[0]?.maturities || [];
  const tMax = allMats.length > 0 ? max(...allMats) : 10;

  const toX = (T: number) => pad.l + (T / (tMax + 2)) * pw;
  const toY = (v: number) => pad.t + ph - (v - yMin) * yScale;

  ctx.strokeStyle = 'rgba(255,255,255,0.04)';
  ctx.lineWidth = 0.5;
  for (let i = 0; i <= 4; i++) {
   const x = pad.l + (i / 4) * pw;
   ctx.beginPath(); ctx.moveTo(x, pad.t); ctx.lineTo(x, pad.t + ph); ctx.stroke();
  }
  for (let i = 0; i <= 4; i++) {
   const y = pad.t + (i / 4) * ph;
   ctx.beginPath(); ctx.moveTo(pad.l, y); ctx.lineTo(pad.l + pw, y); ctx.stroke();
  }

  ctx.fillStyle = 'rgba(255,255,255,0.3)';
  ctx.font = '9px monospace';
  ctx.textAlign = 'right';
  for (let i = 0; i <= 4; i++) {
   const v = yMax - (i / 4) * (yMax - yMin);
   ctx.fillText(v.toFixed(1) + '%', pad.l - 4, pad.t + (i / 4) * ph + 3);
  }
  ctx.textAlign = 'center';
  ctx.fillText('Maturity (yr)', pad.l + pw / 2, H - 4);

  const pulse = 0.7 + 0.3 * Math.sin(animFrame * 0.03);

  for (let ci = 0; ci < result.yieldCurves.length; ci++) {
   const yc = result.yieldCurves[ci];
   const alpha = 0.4 + (ci / result.yieldCurves.length) * 0.4 * pulse;

   ctx.fillStyle = `rgba(245,158,11,${alpha * 0.12})`;
   ctx.strokeStyle = `rgba(245,158,11,${alpha})`;
   ctx.lineWidth = 1.5 + (result.yieldCurves.length - ci) * 0.3;

   ctx.beginPath();
   for (let i = 0; i < yc.maturities.length; i++) {
    const x = toX(yc.maturities[i]), y = toY(yc.yields[i]);
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
   }
   ctx.stroke();

   ctx.beginPath();
   ctx.moveTo(toX(yc.maturities[0]), pad.t + ph);
   for (let i = 0; i < yc.maturities.length; i++) {
    ctx.lineTo(toX(yc.maturities[i]), toY(yc.yields[i]));
   }
   ctx.lineTo(toX(yc.maturities[yc.maturities.length - 1]), pad.t + ph);
   ctx.closePath();
   ctx.fill();
  }

  ctx.fillStyle = 'rgba(255,255,255,0.2)';
  ctx.font = '8px monospace';
  ctx.textAlign = 'left';
  const labels = ['t=0', 't=1y', 't=5y', 't=10y', 't=20y'];
  ctx.fillText(result.yieldCurves.map((_, i) => labels[i] || `t=${result.yieldCurves[i].horizon}y`).join(' '), pad.l + 4, pad.t + 10);
 }, [result]);

 useEffect(() => {
  const canvas = canvasRef.current;
  if (canvas) {
   canvas.width = canvas.clientWidth * window.devicePixelRatio;
   canvas.height = canvas.clientHeight * window.devicePixelRatio;
   const ctx = canvas.getContext('2d');
   if (ctx) ctx.scale(window.devicePixelRatio, window.devicePixelRatio);
  }
 }, []);

 useEffect(() => { draw(); }, [draw, animFrame]);

 return <canvas ref={canvasRef} className="w-full h-full rounded-none" style={{ background: '#0a0b0d' }} />;
};

const MetricBlock: React.FC<{ label: string; value: string; color?: string; sub?: string }> = ({ label, value, color = '#10b981', sub }) => (
 <div className="bg-[#0a0b0d] border border-white/5 rounded-none p-4 text-center">
  <p className="text-xs text-white/40 font-mono uppercase tracking-wider mb-1">{label}</p>
  <p className="text-2xl font-extrabold font-mono tracking-tight" style={{ color, textShadow: `0 0 20px ${color}33` }}>
   {value}
  </p>
  {sub && <p className="text-[10px] text-white/40 font-mono mt-1">{sub}</p>}
 </div>
);

const PricingEngineSelect: React.FC<{
 value: string;
 onChange: (v: string) => void;
}> = ({ value, onChange }) => {
 return (
  <div className="space-y-1">
   <div className="flex items-center justify-between">
    <span className="text-base font-semibold tracking-wide text-white/40 font-mono">ENGINE</span>
    <span className="text-sm text-white font-bold font-mono">{value}</span>
   </div>
   <p className="text-[10px] text-white/40 font-mono leading-tight">Numerical pricing backend</p>
   <div className="flex gap-1">
    {['Analytical', 'Trinomial Tree', 'Euler-Maruyama'].map(opt => (
     <button key={opt}
      onClick={() => onChange(opt)}
      className={'flex-1 text-[10px] font-mono py-1.5 rounded-none transition-all ' + (value === opt ? 'text-white font-bold border border-cyan-400/40' : 'text-white/40 border border-white/5 hover:border-white/5')}
     >
      {opt}
     </button>
    ))}
   </div>
  </div>
 );
};

export const HULL_WHITE_DEFAULTS = { r0_pct: 4.0, fwd_pct: 4.5, a: 0.15, sigma: 0.020, T_years: 10.0, nPaths: 2000 };

export function computeHullWhite(p: Record<string, number>) {
 const r0 = p.r0_pct / 100;
 const fwd = p.fwd_pct / 100;
 const nSteps = max(20, min(200, Math.floor(p.T_years * 12)));
 const sim = runHWSimulation(r0, fwd, p.a, p.sigma, p.T_years, p.nPaths, nSteps);
 return {
  outputs: {
   bond5Y: { label: 'P(0,5)', value: sim.bondPrice5Y.toFixed(6) },
   bond10Y: { label: 'P(0,10)', value: sim.bondPrice10Y.toFixed(6) },
   expTerm: { label: 'E[r_T]', value: sim.expectedTerminalRate.toFixed(2) + '%' },
   chi2: { label: 'χ² Error', value: sim.chiSquared.toExponential(2) },
   negProb: { label: 'Neg Regime', value: sim.negativeProb.toFixed(1) + '%' },
  },
  status: 'nominal' as const,
  errors: [] as string[],
  warnings: [] as string[],
  ...sim,
  nSteps,
 };
}

export const HullWhiteWorkspace: React.FC<{ onBack?: () => void }> = ({ onBack }) => {
 const [engine, setEngine] = useState('Euler-Maruyama');
 const [animFrame, setAnimFrame] = useState(0);
 const [dataMode, setDataMode] = useState<DataMode>('synthetic');
 const [symbol, setSymbol] = useState('');
 useAssetClassPreselect(setSymbol);

 const handleSnapshotReady = useCallback((snapshot: InstrumentSnapshot) => {
  setDataMode('live');
 }, []);

 const { data: candles, loading: candlesLoading } = useCandleData(symbol, { enabled: dataMode === 'live' });
 const { liveParams } = useModelData('HULL_WHITE', symbol, dataMode === 'live');

 const { params, result, wrapParamChange, mergeParams, recompute, stressedResult, stressEnabled } = useQuantModel({
  modelId: 'HULL_WHITE',
  defaultParams: HULL_WHITE_DEFAULTS,
  compute: computeHullWhite,
 });

 useEffect(() => {
  if (dataMode === 'live' && liveParams.yieldCurve != null) {
   const yc = liveParams.yieldCurve;
   if (Array.isArray(yc) && yc.length > 0 && yc[0].rate != null) {
    mergeParams({ r0_pct: yc[0].rate * 100, fwd_pct: yc[0].rate * 100 });
    recompute();
   }
  }
 }, [dataMode, liveParams, mergeParams, recompute]);

 useEffect(() => {
  let id: number;
  const loop = () => { setAnimFrame(f => f + 1); id = requestAnimationFrame(loop); };
  id = requestAnimationFrame(loop);
  return () => cancelAnimationFrame(id);
 }, []);

 const { r0_pct, fwd_pct, a, sigma, T_years, nPaths } = params;
 const hwResult = result as unknown as HWResult;
 const stressedHw = stressedResult as unknown as HWResult | null;
 const selectedPaths = hwResult.renderPaths.length;

 const governingEquation = (
  <div className="pillar1-classic-typeset">
   <div className="text-xs text-white/40 font-mono uppercase tracking-widest mb-4">
    Governing Equations &mdash; Hull-White Short Rate SDE and Analytical Pricing
   </div>
   <div className="latex-scroll-container flex flex-wrap items-center justify-center gap-x-6 gap-y-2 px-4">
    <div className="pb-2 border-b border-white/5">
     <p className="text-xs text-cyan-400 font-mono uppercase tracking-wider mb-2">Short Rate SDE (Risk-Neutral Measure)</p>
     <BlockMath math="dr_t = [\theta(t) - a r_t]dt + \sigma dW_t" />
    </div>
    <div className="pb-2 border-b border-white/5">
     <p className="text-xs text-cyan-400 font-mono uppercase tracking-wider mb-2">Time-Dependent Drift Calibration</p>
     <BlockMath math="\theta(t) = \frac{\partial f(0,t)}{\partial t} + a f(0,t) + \frac{\sigma^2}{2a}(1 - e^{-2at})" />
    </div>
    <div className="w-full">
     <p className="text-xs text-[#8b5cf6] font-mono uppercase tracking-wider mb-2">Zero-Coupon Bond Pricing Formula</p>
      <BlockMath math={`
\\begin{aligned}
P(t,T) &= A(t,T) \\, e^{-B(t,T) \\, r_t} \\\\
B(t,T) &= \\frac{1 - e^{-a(T-t)}}{a}
\\end{aligned}
`} />
     </div>
    </div>
   </div>
 );

 const parameterControls = (
  <div className="space-y-4">
   <div className="text-xs text-white font-semibold uppercase tracking-wider flex items-center gap-2">
    <Settings2 size={14} className="text-cyan-400" />
    Calibration Vectors &amp; Model Parameters
   </div>

   <div className="pb-2 border-b border-white/5">
    <p className="text-[10px] text-white/40 font-bold uppercase tracking-wider font-mono mb-2">Market Term Structure Input</p>
     <ParamSlider modelId="HULL_WHITE" label="Initial Short Rate" symbol="r₀" value={r0_pct} min={-2.0} max={10.0} step={0.1} decimals={2} unit="%" onChange={wrapParamChange('r0_pct')} subtext="Starting instantaneous short rate r(0)" />
     <ParamSlider modelId="HULL_WHITE" label="Forward Curve Baseline" symbol="f(0,t)" value={fwd_pct} min={0.0} max={12.0} step={0.1} decimals={2} unit="%" onChange={wrapParamChange('fwd_pct')} subtext="Flat forward curve f(0,t) for θ(t) calibration" />
   </div>

   <div className="pb-2 border-b border-white/5">
    <p className="text-[10px] text-white/40 font-bold uppercase tracking-wider font-mono mb-2">Model Structural Parameters</p>
     <ParamSlider modelId="HULL_WHITE" label="Mean Reversion Velocity" symbol="a" value={a} min={0.01} max={0.50} step={0.01} decimals={3} onChange={wrapParamChange('a')} subtext="Speed of pull-back toward the forward curve; higher = tighter dispersion" />
     <ParamSlider modelId="HULL_WHITE" label="Local Volatility Scale" symbol="σ" value={sigma} min={0.005} max={0.050} step={0.001} decimals={3} onChange={wrapParamChange('sigma')} subtext="Instantaneous short-rate volatility amplitude" />
   </div>

   <div>
    <p className="text-[10px] text-white/40 font-bold uppercase tracking-wider font-mono mb-2">Simulation Configuration</p>
     <ParamSlider modelId="HULL_WHITE" label="Time Horizon" symbol="T" value={T_years} min={1.0} max={30.0} step={0.5} decimals={1} unit="yr" onChange={wrapParamChange('T_years')} subtext="Total simulation horizon in years" />
     <ParamSlider modelId="HULL_WHITE" label="Simulation Path Density" symbol="M" value={nPaths} min={1000} max={50000} step={1000} decimals={0} onChange={wrapParamChange('nPaths')} subtext="Number of Monte Carlo paths for statistics" />
    <PricingEngineSelect value={engine} onChange={setEngine} />
   </div>

   <div className="pt-2 border-t border-white/5">
    <div className="flex items-center justify-between">
     <div className="flex items-center gap-1.5">
      <Zap size={10} className="text-cyan-400" />
      <span className="text-xs font-mono font-semibold text-cyan-400 uppercase tracking-wider">ENGINE STATUS</span>
     </div>
     <span className="text-[10px] font-mono text-emerald-400">READY</span>
    </div>
   </div>

   <button onClick={() => recompute()}
    className="w-full py-3 text-xs font-bold uppercase tracking-widest border border-cyan-500/30 bg-cyan-500/10 text-cyan-400 hover:bg-cyan-500/15 transition-colors">
    <Zap size={12} className="inline mr-1" />
    Run Simulation
   </button>
  </div>
 );

 const outputPanel = (
  <div className="space-y-5">
   <MetricBlock label="Calibrated 5Y Discount Bond P(0,5)" value={hwResult.bondPrice5Y.toFixed(6)} color="#10b981"
    sub={`Analytical ZCB price at t=0`} />
   <MetricBlock label="10Y Discount Bond P(0,10)" value={hwResult.bondPrice10Y.toFixed(6)} color="#06b6d4"
    sub={`Long-end discount factor`} />

   <div className="grid grid-cols-2 gap-3">
    <MetricBlock label="Expected Terminal Rate E[r_T]" value={hwResult.expectedTerminalRate.toFixed(2) + '%'} color="#f59e0b"
     sub={`Mean short rate at t=${T_years.toFixed(1)}yr`} />
    <MetricBlock label="Chi-Squared Error (χ²)" value={hwResult.chiSquared.toExponential(2)} color="#8b5cf6"
     sub={`Calibration fit residual (bps²)`} />
   </div>

   <div className="bg-[#0a0b0d] border border-white/5 rounded-none p-4">
    <div className="flex items-center gap-1.5 mb-2">
     <DollarSign size={12} className="text-cyan-400" />
     <span className="text-[10px] font-mono text-white/40 uppercase tracking-wider">Option Pricing Scoreboard</span>
    </div>
    <div className="grid grid-cols-3 gap-2">
     <div className="border border-white/5 rounded-none bg-[#0a0b0d] p-2 text-center">
      <p className="text-[10px] font-mono text-white/40 uppercase tracking-wider">5Y Cap</p>
      <p className="text-sm font-extrabold font-mono text-cyan-400">${(hwResult.capPrice * 100).toFixed(2)}</p>
      <p className="text-[8px] font-mono text-white/40">atm+0.5%</p>
     </div>
     <div className="border border-white/5 rounded-none bg-[#0a0b0d] p-2 text-center">
      <p className="text-[10px] font-mono text-white/40 uppercase tracking-wider">5Y Floor</p>
      <p className="text-sm font-extrabold font-mono text-amber-400">${(hwResult.floorPrice * 100).toFixed(2)}</p>
      <p className="text-[8px] font-mono text-white/40">atm&minus;0.5%</p>
     </div>
     <div className="border border-white/5 rounded-none bg-[#0a0b0d] p-2 text-center">
      <p className="text-[10px] font-mono text-white/40 uppercase tracking-wider">1Yx5Y Swaption</p>
      <p className="text-sm font-extrabold font-mono text-amber-400">${(hwResult.swaptionPrice * 100).toFixed(2)}</p>
      <p className="text-[8px] font-mono text-white/40">atm</p>
     </div>
    </div>
   </div>

   <div className="bg-[#0a0b0d] border border-white/5 rounded-none p-4">
    <div className="flex items-center gap-1.5 mb-2">
     <BarChart3 size={12} className="text-cyan-400" />
     <span className="text-[10px] font-mono text-white/40 uppercase tracking-wider">Term Structure Diagnostic Ledger</span>
    </div>
    <div className="grid grid-cols-2 gap-2">
     <div className="border border-white/5 rounded-none bg-[#0a0b0d] p-2.5">
      <p className="text-[10px] font-mono text-white/40 uppercase tracking-wider">Mean Reversion Half-Life</p>
      <p className="text-sm font-extrabold font-mono text-cyan-400">{a > 0.001 ? (log(2) / a).toFixed(2) + 'yr' : 'INF'}</p>
     </div>
     <div className="border border-white/5 rounded-none bg-[#0a0b0d] p-2.5">
      <p className="text-[10px] font-mono text-white/40 uppercase tracking-wider">Negative Regime Prob.</p>
      <p className="text-sm font-extrabold font-mono" style={{ color: hwResult.negativeProb > 15 ? '#f43f5e' : '#10b981' }}>
       {hwResult.negativeProb.toFixed(1) + '%'}
      </p>
     </div>
    </div>
   </div>

   <div className="flex items-center justify-between pt-2 border-t border-white/5">
    <div className="flex items-center gap-1.5">
     <Play size={10} className="text-cyan-400" />
     <span className="text-xs font-mono font-semibold text-cyan-400 uppercase tracking-wider">Paths Rendered</span>
    </div>
    <span className="text-xs font-mono text-white/40">{selectedPaths} / {nPaths}</span>
   </div>

   {stressEnabled && stressedHw && (
    <div className="bg-[#0a0b0d] border border-amber-500/20 rounded-none p-4" style={{ background: 'rgba(245,158,11,0.04)' }}>
     <div className="text-[10px] font-mono font-bold text-amber-400/60 uppercase tracking-widest mb-3">
      // STRESS COMPARISON — HULL-WHITE
     </div>
     <div className="grid grid-cols-2 gap-2">
      <div className="border border-amber-500/10 p-2">
       <div className="text-[9px] font-mono text-white/30 uppercase">Baseline 5Y Bond</div>
       <div className="text-sm font-mono text-cyan-400">{hwResult.bondPrice5Y.toFixed(6)}</div>
      </div>
      <div className="border border-amber-500/10 p-2">
       <div className="text-[9px] font-mono text-white/30 uppercase">Stressed 5Y Bond</div>
       <div className="text-sm font-mono text-amber-400">{stressedHw.bondPrice5Y.toFixed(6)}</div>
      </div>
      <div className="border border-amber-500/10 p-2">
       <div className="text-[9px] font-mono text-white/30 uppercase">Baseline E[r_T]</div>
       <div className="text-sm font-mono text-cyan-400">{hwResult.expectedTerminalRate.toFixed(2)}%</div>
      </div>
      <div className="border border-amber-500/10 p-2">
       <div className="text-[9px] font-mono text-white/30 uppercase">Stressed E[r_T]</div>
       <div className="text-sm font-mono text-amber-400">{stressedHw.expectedTerminalRate.toFixed(2)}%</div>
      </div>
      <div className="border border-amber-500/10 p-2">
       <div className="text-[9px] font-mono text-white/30 uppercase">Baseline Cap</div>
       <div className="text-sm font-mono text-cyan-400">${(hwResult.capPrice * 100).toFixed(2)}</div>
      </div>
      <div className="border border-amber-500/10 p-2">
       <div className="text-[9px] font-mono text-white/30 uppercase">Stressed Cap</div>
       <div className="text-sm font-mono text-amber-400">${(stressedHw.capPrice * 100).toFixed(2)}</div>
      </div>
     </div>
    </div>
   )}
  </div>
 );

 const chartSection = (
  <>
   <div className="bg-[#0a0b0d] border border-white/5 rounded-none p-1">
    <p className="text-[10px] font-mono text-white/40 mb-0.5 text-center">
     Short-Rate Path Fan &mdash; {hwResult.renderPaths[0]?.length || 0} time steps &bull; {selectedPaths}/{nPaths} visible paths &bull; synthetic
    </p>
    <div style={{ height: 220 }}>
     <ShortRateFanChart result={hwResult} animFrame={animFrame} />
    </div>
   </div>

   <div className="bg-[#0a0b0d] border border-white/5 rounded-none p-1 mt-2">
    <p className="text-[10px] font-mono text-white/40 mb-0.5 text-center">
     Forward Yield Curve Evolution &mdash; term structure at multiple future horizons
    </p>
    <div style={{ height: 180 }}>
     <YieldCurveSurface result={hwResult} animFrame={animFrame} />
    </div>
   </div>

   <div className="text-xs font-mono text-white/40 bg-[#0a0b0d] p-3 rounded-none border border-white/5 leading-relaxed text-center mt-2">
    <span className="text-white/40 font-bold">Interactive Physics:</span> Cranking Mean Reversion (<span className="text-amber-400 font-bold">a</span>) contracts the Neon Cyan paths toward the Electric Blue mean. Spiking Volatility (<span className="text-amber-400 font-bold">σ</span>) balloons the confidence bands outward &mdash; the Amber yield curves warp into convex shapes from Jensen's Inequality.
   </div>
  </>
 );

 return (
  <AbstractModelLayout
   title="Hull-White One-Factor Model"
   description="Time-dependent drift calibration + Monte Carlo path propagation with confidence band analytics"
   icon="HW"
   onBack={onBack}
   modelId="HULL_WHITE"
   governingEquation={governingEquation}
   parameterControls={parameterControls}
   outputPanel={outputPanel}
   chartSection={chartSection}
   status={result.status}
   errors={result.errors}
   warnings={result.warnings}
   latency={`${hwResult.latencyMs.toFixed(1)}ms`}
   headerExtra={<InstrumentPicker symbol={symbol} onSymbolChange={setSymbol} loading={candlesLoading} onSnapshotReady={handleSnapshotReady} />}
  />
 );
};
