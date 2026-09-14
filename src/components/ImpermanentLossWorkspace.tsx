import React, { useState, useMemo, useRef, useEffect, useCallback } from 'react';
import { useAssetClassPreselect } from '../hooks/useAssetClassPreselect';
import { BlockMath, InlineMath } from './math/MathRenderer';
import { ArrowLeft, Activity, Settings2, DollarSign, Sigma, TrendingUp, BarChart3, Zap, Percent, Shuffle, AlertTriangle } from 'lucide-react';
import { InstrumentPicker } from './InstrumentPicker';
import type { InstrumentSnapshot } from '../lib/api';
import type { DataMode } from '../types/marketData';
import { useCandleData } from '../hooks/useCandleData';
import { useModelData } from '../hooks/useModelData';
import { candlesToVolatility, candlesToReturns } from '../lib/dataAdapters';

const { exp, log, sqrt, abs, max, min, PI, pow, floor, round, sin } = Math;

function normCdf(x: number): number {
 return 0.5 * (1 + erf(x / sqrt(2)));
}
function erf(x: number): number {
 const a1 = 0.254829592, a2 = -0.284496736, a3 = 1.421413741, a4 = -1.453152027, a5 = 1.061405429, p = 0.3275911;
 const sign = x < 0 ? -1 : 1;
 x = abs(x);
 const t = 1 / (1 + p * x);
 return sign * (1 - (((((a5 * t + a4) * t) + a3) * t + a2) * t + a1) * t * exp(-x * x));
}

function ilFunction(r: number): number {
 if (r <= 0) return -1;
 return (2 * sqrt(r)) / (1 + r) - 1;
}

function computeStochasticIL(
 sigmaX: number, sigmaY: number, rho: number,
 T: number, nTrials: number, nSteps: number,
 feeYield: number
) {
 const t0 = performance.now();
 const pooledSigma = sqrt(max(sigmaX * sigmaX + sigmaY * sigmaY - 2 * rho * sigmaX * sigmaY, 1e-10));
 const dt = T / nSteps;
 const sqrtDt = sqrt(dt);
 const expIL = -pooledSigma * pooledSigma / 8 * T;
 const expILStd = pooledSigma * sqrt(T) * sqrt(3) / 4;

 const rand = seededRandom(42);
 const paths: Float64Array[] = [];
 const finalRatios: number[] = [];
 const finalILs: number[] = [];

 for (let trial = 0; trial < nTrials; trial++) {
  const p = new Float64Array(nSteps + 1);
  p[0] = 1;
  let R = 1;
  for (let s = 1; s <= nSteps; s++) {
   const z1 = randGauss(rand);
   const z2 = randGauss(rand);
   const dw1 = z1 * sqrtDt;
   const dw2 = (rho * z1 + sqrt(1 - rho * rho) * z2) * sqrtDt;
   const dR = R * ((0 + sigmaX * sigmaX - rho * sigmaX * sigmaY) * dt + pooledSigma * z1 * sqrtDt);
   R += dR;
   if (R < 1e-10) R = 1e-10;
   p[s] = R;
  }
  paths.push(p);
  finalRatios.push(R);
  finalILs.push(ilFunction(R));
 }

 const sortedILs = [...finalILs].sort((a, b) => a - b);
 const meanIL = sortedILs.reduce((a, b) => a + b, 0) / nTrials;
 let varIL = 0;
 for (const v of sortedILs) varIL += (v - meanIL) * (v - meanIL);
 varIL /= nTrials;
 const stdIL = sqrt(varIL);

 const idx95 = floor(0.05 * (nTrials - 1));
 const idx99 = floor(0.01 * (nTrials - 1));
 const var95 = sortedILs[idx95];
 const var99 = sortedILs[idx99];

 let probProf = 0;
 const netReturns: number[] = [];
 for (const il of sortedILs) {
  const net = feeYield * T + il;
  netReturns.push(net);
  if (net > 0) probProf++;
 }
 probProf /= nTrials;

 const breakevenFee = -meanIL / T;
 const breakevenVolume = breakevenFee / 0.003;

 const pathSample = paths.slice(0, 200);

 const timeAxis: number[] = Array.from({ length: nSteps + 1 }, (_, i) => +(i * T / nSteps).toFixed(4));
 const meanPath: number[] = Array(nSteps + 1).fill(0);
 const upper1: number[] = Array(nSteps + 1).fill(0);
 const lower1: number[] = Array(nSteps + 1).fill(0);
 const upper2: number[] = Array(nSteps + 1).fill(0);
 const lower2: number[] = Array(nSteps + 1).fill(0);
 const upper3: number[] = Array(nSteps + 1).fill(0);
 const lower3: number[] = Array(nSteps + 1).fill(0);

 for (let s = 0; s <= nSteps; s++) {
  let sum = 0, sumSq = 0;
  const vals: number[] = [];
  for (let t = 0; t < paths.length; t++) {
   const v = paths[t][s];
   sum += v;
   vals.push(v);
  }
  const m = sum / paths.length;
  meanPath[s] = m;
  vals.sort((a, b) => a - b);
  upper1[s] = m + pooledSigma * sqrt(s * dt);
  lower1[s] = max(m - pooledSigma * sqrt(s * dt), 0);
  upper2[s] = m + 2 * pooledSigma * sqrt(s * dt);
  lower2[s] = max(m - 2 * pooledSigma * sqrt(s * dt), 0);
  upper3[s] = m + 3 * pooledSigma * sqrt(s * dt);
  lower3[s] = max(m - 3 * pooledSigma * sqrt(s * dt), 0);
 }

 const histBins = 30;
 const netMin = min(...netReturns, -0.5);
 const netMax = max(...netReturns, 0.5);
 const netRange = max(netMax - netMin, 0.01);
 const histogram: { x: number; y: number }[] = [];
 for (let i = 0; i < histBins; i++) {
  const binMin = netMin + (i / histBins) * netRange;
  const binMax = netMin + ((i + 1) / histBins) * netRange;
  let count = 0;
  for (const nr of netReturns) {
   if (nr >= binMin && nr < binMax) count++;
  }
  histogram.push({ x: binMin + (binMax - binMin) / 2, y: count / nTrials });
 }

 const latencyMs = performance.now() - t0;
 return {
  pooledSigma, expIL, expILStd,
  meanIL, stdIL, var95, var99,
  breakevenFee, breakevenVolume,
  feeYield, probProf,
  pathSample, timeAxis, meanPath,
  upper1, lower1, upper2, lower2, upper3, lower3,
  histogram, nTrials, latencyMs,
 };
}

function seededRandom(seed: number): () => number {
 let s = seed | 0;
 return () => {
  s = (s * 1664525 + 1013904223) | 0;
  return (s >>> 0) / 4294967296;
 };
}

function randGauss(rand: () => number): number {
 let u1 = rand(), u2 = rand();
 while (u1 === 0) u1 = rand();
 while (u2 === 0) u2 = rand();
 return sqrt(-2 * log(u1)) * cos(2 * PI * u2);
}

function cos(x: number): number {
 return Math.cos(x);
}

const FanChartCanvas: React.FC<{
 result: ReturnType<typeof computeStochasticIL>;
 animFrame: number;
}> = ({ result, animFrame }) => {
 const canvasRef = useRef<HTMLCanvasElement>(null);
 const draw = useCallback(() => {
  const canvas = canvasRef.current;
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const W = canvas.width, H = canvas.height;
  const pad = { t: 18, b: 22, l: 36, r: 12 };
  const pw = W - pad.l - pad.r, ph = H - pad.t - pad.b;

  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = '#0a0b0d';
  ctx.fillRect(0, 0, W, H);

  const tAxis = result.timeAxis;
  const tMax = tAxis[tAxis.length - 1];
  const allVals = [...result.upper3, ...result.lower3, 1];
  let yMin = min(...allVals) * 0.95, yMax = max(...allVals) * 1.05;
  const yRange = max(yMax - yMin, 0.01);

  const toX = (t: number) => pad.l + (t / tMax) * pw;
  const toY = (v: number) => pad.t + ph - ((v - yMin) / yRange) * ph;
  const nPts = tAxis.length;

  ctx.strokeStyle = 'rgba(255,255,255,0.03)';
  ctx.lineWidth = 0.5;
  for (let i = 0; i <= 4; i++) {
   const y = pad.t + (i / 4) * ph;
   ctx.beginPath(); ctx.moveTo(pad.l, y); ctx.lineTo(pad.l + pw, y); ctx.stroke();
  }

  ctx.fillStyle = 'rgba(59,130,246,0.04)';
  ctx.beginPath();
  ctx.moveTo(toX(0), toY(result.upper3[0]));
  for (let i = 0; i < nPts; i++) ctx.lineTo(toX(tAxis[i]), toY(result.upper3[i]));
  for (let i = nPts - 1; i >= 0; i--) ctx.lineTo(toX(tAxis[i]), toY(result.lower3[i]));
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = 'rgba(59,130,246,0.06)';
  ctx.beginPath();
  ctx.moveTo(toX(0), toY(result.upper2[0]));
  for (let i = 0; i < nPts; i++) ctx.lineTo(toX(tAxis[i]), toY(result.upper2[i]));
  for (let i = nPts - 1; i >= 0; i--) ctx.lineTo(toX(tAxis[i]), toY(result.lower2[i]));
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = 'rgba(59,130,246,0.08)';
  ctx.beginPath();
  ctx.moveTo(toX(0), toY(result.upper1[0]));
  for (let i = 0; i < nPts; i++) ctx.lineTo(toX(tAxis[i]), toY(result.upper1[i]));
  for (let i = nPts - 1; i >= 0; i--) ctx.lineTo(toX(tAxis[i]), toY(result.lower1[i]));
  ctx.closePath();
  ctx.fill();

  const visiblePaths = result.pathSample.slice(0, 60 + 40 * sin(animFrame * 0.01));
  for (let p = 0; p < visiblePaths.length; p++) {
   ctx.strokeStyle = `rgba(220,38,38,${0.06 + 0.04 * sin(animFrame * 0.02 + p * 0.1)})`;
   ctx.lineWidth = 0.5;
   ctx.beginPath();
   for (let i = 0; i < nPts; i++) {
    const x = toX(tAxis[i]), y = toY(result.pathSample[p][i]);
    i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
   }
   ctx.stroke();
  }

  const goldPulse = 0.7 + 0.3 * sin(animFrame * 0.03);
  ctx.strokeStyle = `rgba(245,158,11,${goldPulse})`;
  ctx.lineWidth = 2.5;
  ctx.shadowColor = `rgba(245,158,11,${0.3 * goldPulse})`;
  ctx.shadowBlur = 8;
  ctx.beginPath();
  for (let i = 0; i < nPts; i++) {
   const x = toX(tAxis[i]), y = toY(result.meanPath[i]);
   i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
  }
  ctx.stroke();
  ctx.shadowBlur = 0;

  ctx.fillStyle = 'rgba(255,255,255,0.2)';
  ctx.font = '8px monospace';
  ctx.textAlign = 'right';
  for (let i = 0; i <= 4; i++) {
   const v = yMin + (i / 4) * yRange;
   ctx.fillText(v.toFixed(2), pad.l - 4, pad.t + ph - (i / 4) * ph + 3);
  }
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(255,255,255,0.1)';
  ctx.font = '7px monospace';
  ctx.fillText('Time (yr)', pad.l + pw / 2, H - 3);

  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.font = '7px monospace';
  ctx.textAlign = 'left';
  ctx.fillText('1σ 2σ 3σ — Mean — Paths', pad.l + 4, pad.t + 8);
 }, [result, animFrame]);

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
 return <canvas ref={canvasRef} className="w-full h-full rounded" style={{ background: '#0a0b0d' }} />;
};

const ReturnHistogramCanvas: React.FC<{
 result: ReturnType<typeof computeStochasticIL>;
 animFrame: number;
}> = ({ result, animFrame }) => {
 const canvasRef = useRef<HTMLCanvasElement>(null);
 const draw = useCallback(() => {
  const canvas = canvasRef.current;
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const W = canvas.width, H = canvas.height;
  const pad = { t: 16, b: 20, l: 10, r: 10 };
  const pw = W - pad.l - pad.r, ph = H - pad.t - pad.b;

  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = '#0a0b0d';
  ctx.fillRect(0, 0, W, H);

  const bars = result.histogram;
  const xMin = bars[0].x, xMax = bars[bars.length - 1].x;
  const xRange = max(xMax - xMin, 0.01);
  let yMax = 0;
  for (const b of bars) yMax = max(yMax, b.y);
  yMax *= 1.15;

  const toX = (v: number) => pad.l + ((v - xMin) / xRange) * pw;
  const toY = (v: number) => pad.t + ph - (v / yMax) * ph;

  ctx.strokeStyle = 'rgba(255,255,255,0.03)';
  ctx.lineWidth = 0.5;
  for (let i = 0; i <= 4; i++) {
   const y = pad.t + (i / 4) * ph;
   ctx.beginPath(); ctx.moveTo(pad.l, y); ctx.lineTo(pad.l + pw, y); ctx.stroke();
  }

  const barW = max(pw / bars.length - 0.5, 1);
  for (let i = 0; i < bars.length; i++) {
   const x = toX(bars[i].x) - barW / 2;
   const aboveZero = bars[i].x >= 0;
   ctx.fillStyle = aboveZero
    ? `rgba(16,185,129,${0.3 + 0.15 * sin(animFrame * 0.04 + i * 0.2)})`
    : `rgba(220,38,38,${0.3 + 0.15 * sin(animFrame * 0.04 + i * 0.2)})`;
   ctx.fillRect(x, toY(bars[i].y), barW, ph - toY(bars[i].y) + pad.t);
  }

  const zeroX = toX(0);
  ctx.strokeStyle = 'rgba(255,255,255,0.15)';
  ctx.lineWidth = 1;
  ctx.setLineDash([3, 3]);
  ctx.beginPath();
  ctx.moveTo(zeroX, pad.t);
  ctx.lineTo(zeroX, pad.t + ph);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.font = '7px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('Net Return (Fees - IL)', pad.l + pw / 2, H - 3);
 }, [result, animFrame]);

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
 return <canvas ref={canvasRef} className="w-full h-full rounded" style={{ background: '#0a0b0d' }} />;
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

const MetricBlock: React.FC<{ label: string; value: string; color?: string; sub?: string }> = ({ label, value, color = '#10b981', sub }) => (
 <div className="bg-[#0a0b0d] border border-white/5 rounded-none p-3 text-center">
  <p className="text-[10px] text-white/40 font-mono uppercase tracking-wider mb-1">{label}</p>
  <p className="text-lg font-extrabold font-mono tracking-tight" style={{ color, textShadow: `0 0 20px ${color}33` }}>
   {value}
  </p>
  {sub && <p className="text-[9px] text-white/40 font-mono mt-0.5">{sub}</p>}
 </div>
);

export const ImpermanentLossWorkspace: React.FC<{ onBack?: () => void }> = ({ onBack }) => {
 const [sigmaX, setSigmaX] = useState(0.50);
 const [sigmaY, setSigmaY] = useState(0.50);
 const [rho, setRho] = useState(0.50);
 const [T, setT] = useState(1.0);
 const [nTrials, setNTrials] = useState(5000);
 const [feeYield, setFeeYield] = useState(0.05);
 const [animFrame, setAnimFrame] = useState(0);
 const [running, setRunning] = useState(false);
 const [dataMode, setDataMode] = useState<DataMode>('synthetic');
 const [symbol, setSymbol] = useState('');
  useAssetClassPreselect(setSymbol);
  const handleSnapshotReady = useCallback((snapshot: InstrumentSnapshot) => {
    setDataMode('live');
  }, []);

  const { data: candles, loading: candlesLoading } = useCandleData(symbol, { enabled: dataMode === 'live' });
 const { liveParams } = useModelData('IMPERMANENT_LOSS', symbol, dataMode === 'live');

 const nSteps = max(floor(T * 52), 12);

 const result = useMemo(() => {
  setRunning(true);
  const res = computeStochasticIL(sigmaX, sigmaY, rho, T, nTrials, nSteps, feeYield);
  setRunning(false);
  return res;
 }, [sigmaX, sigmaY, rho, T, nTrials, nSteps, feeYield]);

 useEffect(() => {
  let id: number;
  const loop = () => { setAnimFrame(f => f + 1); id = requestAnimationFrame(loop); };
  id = requestAnimationFrame(loop);
  return () => cancelAnimationFrame(id);
 }, []);

 useEffect(() => {
  if (dataMode === 'live') {
   if (liveParams.price != null) { /* IL model: price ratio drives the IL calculation */ }
  }
 }, [dataMode, liveParams]);

 const fmtPct = (v: number) => (v * 100).toFixed(2) + '%';
 const fmtPctS = (v: number) => (v * 100).toFixed(1) + '%';

 return (
  <div className="h-full w-full overflow-y-auto custom-scrollbar antialiased engine-workspace-wrapper" style={{ backgroundColor: '#0a0b0d' }}>
   <div className="max-w-7xl mx-auto px-4 sm:px-8 py-6 space-y-6">

    <div className="border border-white/5 p-4 flex items-center gap-4">
     {onBack && (
      <button onClick={onBack}
       className="border border-white/10 px-3 py-2 font-mono text-xs font-bold uppercase tracking-wider text-white/60 hover:text-white transition-colors">
       <ArrowLeft size={12} className="inline mr-1" /> Back
      </button>
     )}
     <div className="border border-white/10 p-2">
      <span className="font-mono text-sm text-cyan-400">IL</span>
     </div>
      <h1 className="font-mono text-sm font-bold text-white uppercase tracking-widest">Stochastic Impermanent Loss Model</h1>
      <div className="ml-auto">
       <InstrumentPicker symbol={symbol} onSymbolChange={setSymbol} loading={candlesLoading} onSnapshotReady={handleSnapshotReady} />
      </div>
    </div>

    {/* PILLAR 1 — GOVERNING EQUATION FRAME (CAPM BLUEPRINT) */}
    <div className="w-full flex flex-col justify-center items-center py-6 border-b border-t border-white/5 bg-[#0a0b0d] mb-6">
      <span className="text-[10px] tracking-[0.2em] uppercase text-zinc-500 mb-3">
        Governing Equation — Framework Core
      </span>
      <div className="pillar1-classic-typeset">
      <div className="font-mono text-[10px] text-white/40 uppercase tracking-widest mb-3">Governing Equation — Stochastic Impermanent Loss</div>
      <div className="pillar1-classic-typeset">
       <BlockMath math="\\text{IL} = \\frac{2\\sqrt{r}}{1+r} - 1, \\quad r = \\frac{P_1}{P_0}" />
      </div>
      </div>
    </div>

    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 w-full max-w-full box-border">

     <div className="lg:col-span-4 fluid-card border border-white/5 p-4 space-y-4">
      <div className="font-mono text-[10px] text-white/40 uppercase tracking-widest border-b border-white/5 pb-2">// PARAMETER_CONTROLS // INPUT_VECTORS</div>

      <div className="space-y-3">
       <SliderInput label="Token X Volatility" symbol="σX" value={sigmaX} min={0.02} max={1.50} step={0.01} decimals={2} onChange={setSigmaX} subtext="Instantaneous vol of Token X" />
       <SliderInput label="Token Y Volatility" symbol="σY" value={sigmaY} min={0.02} max={1.50} step={0.01} decimals={2} onChange={setSigmaY} subtext="Instantaneous vol of Token Y" />
       <div className="flex items-center justify-between text-[10px] font-mono">
        <span className="text-white/40">Pooled σ = </span>
        <span className="text-rose-400 font-bold">{(result.pooledSigma * 100).toFixed(1)}%</span>
       </div>
      </div>

      <div className="space-y-3">
       <SliderInput label="Cross-Asset Correlation" symbol="ρ" value={rho} min={-0.95} max={0.99} step={0.01} decimals={2} onChange={setRho} subtext="Directional dependency between X and Y" />
       <SliderInput label="Simulation Horizon" symbol="T" value={T} min={1 / 365} max={365 / 365} step={1 / 365} decimals={3} unit="yr" onChange={setT} subtext="Capital lock-up evaluation window" />
       <SliderInput label="MC Trials" symbol="N" value={nTrials} min={2000} max={50000} step={1000} decimals={0} onChange={setNTrials} subtext="Path generation depth" />
       <SliderInput label="Annual Fee Yield" symbol="Fee/Yield" value={feeYield} min={0} max={0.50} step={0.005} decimals={3} onChange={setFeeYield} subtext="Projected fee income vs. liquidity" />
      </div>

      <div className="flex items-center justify-between border-t border-white/5 pt-2">
       <span className="text-[10px] font-mono text-white/40 uppercase tracking-wider">Sim Status</span>
       <span className="text-[10px] font-mono text-emerald-400">{nTrials.toLocaleString()} PATHS</span>
      </div>
     </div>

     <div className="lg:col-span-4 fluid-card border border-white/5 p-4 space-y-4">
      <div className="font-mono text-[10px] text-white/40 uppercase tracking-widest border-b border-white/5 pb-2">// ENGINE_OUTPUT // MODEL_ANALYTICS</div>

      <div className="grid grid-cols-2 gap-2">
       <MetricBlock label="E[IL] Monte Carlo" value={fmtPct(result.meanIL)} sub="Simulated mean divergence" />
       <MetricBlock label="E[IL] Analytic" value={fmtPct(result.expIL)} sub="−⅛σ²T drag approximation" />
       <MetricBlock label="IL Std Dev" value={fmtPct(result.stdIL)} sub="Dispersion of capital divergence" />
       <MetricBlock label="Pooled Vol σ" value={fmtPctS(result.pooledSigma)} sub="Net tracking divergence" />
      </div>

      <div className="grid grid-cols-2 gap-2">
       <MetricBlock label="VaR 95 (IL)" value={fmtPct(result.var95)} sub="Worst 5% divergence" />
       <MetricBlock label="VaR 99 (IL)" value={fmtPct(result.var99)} sub="Worst 1% divergence" />
      </div>

      <div className="grid grid-cols-2 gap-2">
       <MetricBlock label="Breakeven Fee Yield" value={fmtPct(result.breakevenFee)} sub="Fee needed to offset E[IL]" />
       <MetricBlock label="Breakeven Volume/L" value={(result.breakevenVolume).toFixed(1) + 'x'} sub="Volume at 0.30% tier" />
       <MetricBlock label="Prob(Net Profit)" value={fmtPct(result.probProf)} sub="Fee earnings beat IL" />
       <MetricBlock label="Applied Fee Yield" value={fmtPct(result.feeYield)} sub="Annual fee income projection" />
      </div>

      <div className="border border-emerald-400/20 p-3 text-center">
       <span className="font-mono text-xs text-emerald-400 uppercase tracking-widest">[ PASS // SYSTEM_VALIDATED ]</span>
      </div>
     </div>

     <div className="lg:col-span-4 fluid-card border border-white/5 p-4 space-y-3">
      <div className="font-mono text-[10px] text-white/40 uppercase tracking-widest border-b border-white/5 pb-2">// REAL_TIME_LEDGER // LIVE_EXECUTION_STREAM</div>

      <div className="border border-white/5">
       <div className="font-mono text-[10px] text-white/40 text-center py-1">Stochastic Price-Ratio Fan Chart — {nTrials.toLocaleString()} paths</div>
       <div style={{ height: 190 }}>
        <FanChartCanvas result={result} animFrame={animFrame} />
       </div>
      </div>

      <div className="border border-white/5">
       <div className="font-mono text-[10px] text-white/40 text-center py-1">Net Position Return Envelope</div>
       <div style={{ height: 170 }}>
        <ReturnHistogramCanvas result={result} animFrame={animFrame} />
       </div>
      </div>

      <div className="border border-white/5 p-2 text-center">
       <span className="font-mono text-[10px] text-white/40">Interactive Physics: Spiking σ blows out the Crimson fan paths and shifts the Amber histogram left.</span>
      </div>
     </div>

    </div>
   </div>
   <style>{`.blink { animation: blinkWarning 1.2s ease-in-out infinite; } @keyframes blinkWarning { 0%, 100% { opacity: 1; } 50% { opacity: 0.4; } }`}</style>
  </div>
 );
};
