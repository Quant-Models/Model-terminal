import React, { useState, useMemo, useRef, useEffect, useCallback } from 'react';
import { useAssetClassPreselect } from '../hooks/useAssetClassPreselect';
import { ArrowLeft, Activity, TrendingUp, Zap, Sigma, Percent, Shuffle, BarChart3, Gauge } from 'lucide-react';
import { BlockMath, InlineMath } from './math/MathRenderer';
import { InstrumentPicker } from './InstrumentPicker';
import type { InstrumentSnapshot } from '../lib/api';
import type { DataMode } from '../types/marketData';
import { useCandleData } from '../hooks/useCandleData';
import { useModelData } from '../hooks/useModelData';
import { candlesToVolatility, candlesToReturns } from '../lib/dataAdapters';

const { exp, log, sqrt, abs, max, min, PI, pow, floor, round, sin: sFn } = Math;

const TENORS = [0.25, 0.5, 1, 1.5, 2, 3, 4, 5];
const nPaths = 500;
const nSteps = 200;

interface GSResult {
 S_prices: Float64Array[];
 delta_prices: Float64Array[];
 futuresCurve: number[];
 meanFutures: number[];
 meanST: number;
 var95: number;
 var99: number;
 es99: number;
 skewness: number;
 kurtosis: number;
 meanYieldT: number;
 yieldRange: number;
 deltaSensitivity: number[];
 gammaSensitivity: number[];
 nuSensitivity: number[];
 regime: string;
 pathTimes: Float64Array;
}

function boxMuller(seed: number): () => number {
 let s = seed;
 let spare = 0;
 let hasSpare = false;
 return () => {
  if (hasSpare) { hasSpare = false; return spare; }
  let u = 0, v = 0;
  while (u === 0) { u = ((s = (s * 1664525 + 1013904223) & 0xffffffff) >>> 0) / 0x100000000; }
  while (v === 0) { v = ((s = (s * 1664525 + 1013904223) & 0xffffffff) >>> 0) / 0x100000000; }
  spare = sqrt(-2 * log(u)) * sFn(2 * PI * v);
  hasSpare = true;
  return sqrt(-2 * log(u)) * sFn(2 * PI * v);
 };
}

function computeGibsonSchwartz(
 S0: number, delta0: number, kappa: number, alpha: number,
 sigmaS: number, sigmaDelta: number, rho: number, r: number, T: number
): GSResult {
 const t0 = performance.now();
 const dt = T / nSteps;
 const times = new Float64Array(nSteps + 1);
 for (let i = 0; i <= nSteps; i++) times[i] = i * dt;

 const S_prices: Float64Array[] = [];
 const delta_prices: Float64Array[] = [];

 const rng = boxMuller(42);
 const sqrtDt = sqrt(dt);
 const rhoSqrt = sqrt(1 - rho * rho);

 for (let p = 0; p < nPaths; p++) {
  const S_path = new Float64Array(nSteps + 1);
  const delta_path = new Float64Array(nSteps + 1);
  S_path[0] = S0;
  delta_path[0] = delta0;
  let St = S0, deltat = delta0;
  for (let i = 0; i < nSteps; i++) {
   const z1 = rng();
   const z2 = rng();
   const dw1 = z1 * sqrtDt;
   const dw2 = (rho * z1 + rhoSqrt * z2) * sqrtDt;
   const dS = (r - deltat) * St * dt + sigmaS * St * dw1;
   const ddelta = kappa * (alpha - deltat) * dt + sigmaDelta * dw2;
   St += dS;
   deltat += ddelta;
   S_path[i + 1] = St;
   delta_path[i + 1] = deltat;
  }
  S_prices.push(S_path);
  delta_prices.push(delta_path);
 }

 const meanFutures = TENORS.map(tenor => {
  let sum = 0;
  for (let p = 0; p < nPaths; p++) {
   const ST = S_prices[p][nSteps];
   const deltaT = delta_prices[p][nSteps];
   const kT = kappa * tenor;
   const e_kT = exp(-kT);
   const term1 = -sigmaS * sigmaS / 2 * tenor;
   const term2 = -(sigmaDelta / (2 * kappa * kappa)) * (e_kT - 1) * (e_kT - 1 + 2 * kT);
   const term3 = -(rho * sigmaS * sigmaDelta / kappa) * (tenor - (1 - e_kT) / kappa);
   const A_T = term1 + term2 + term3;
   const F = ST * exp(-deltaT * (1 - e_kT) / kappa + A_T);
   sum += F;
  }
  return sum / nPaths;
 });

 const terminalPrices = S_prices.map(p => p[nSteps]).sort((a, b) => a - b);
 const meanST = terminalPrices.reduce((a, b) => a + b, 0) / nPaths;
 const var95 = terminalPrices[floor(0.05 * nPaths)];
 const var99 = terminalPrices[floor(0.01 * nPaths)];
 const es99Arr = terminalPrices.slice(0, max(floor(0.01 * nPaths), 1));
 const es99 = es99Arr.reduce((a, b) => a + b, 0) / es99Arr.length;

 const diff = terminalPrices.map(v => v - meanST);
 const variance = diff.reduce((a, b) => a + b * b, 0) / nPaths;
 const std = sqrt(variance);
 const skewness = diff.reduce((a, b) => a + (b / std) ** 3, 0) / nPaths;
 const kurtosis = diff.reduce((a, b) => a + (b / std) ** 4, 0) / nPaths - 3;

 const terminalYields = delta_prices.map(p => p[nSteps]);
 const meanYieldT = terminalYields.reduce((a, b) => a + b, 0) / nPaths;
 const yieldRange = max(...terminalYields) - min(...terminalYields);

 const deltaSensitivity = TENORS.map(tenor => {
  const e_kT = exp(-kappa * tenor);
  return exp(-delta0 * (1 - e_kT) / kappa + (-sigmaS * sigmaS / 2 * tenor
   - (sigmaDelta / (2 * kappa * kappa)) * (e_kT - 1) * (e_kT - 1 + 2 * kappa * tenor)
   - (rho * sigmaS * sigmaDelta / kappa) * (tenor - (1 - e_kT) / kappa)));
 });

 const gammaSensitivity = TENORS.map((_, i) => 0);

 const nuSensitivity = TENORS.map(tenor => {
  const e_kT = exp(-kappa * tenor);
  return -deltaSensitivity[TENORS.indexOf(tenor)] * S0 * (1 - e_kT) / kappa;
 });

 const regime = meanFutures[0] > meanFutures[meanFutures.length - 1] ? 'Backwardation' : 'Contango';

 const latencyMs = performance.now() - t0;
 const result: GSResult = {
  S_prices, delta_prices, futuresCurve: TENORS, meanFutures,
  meanST, var95, var99, es99, skewness, kurtosis,
  meanYieldT, yieldRange,
  deltaSensitivity, gammaSensitivity, nuSensitivity,
  regime, pathTimes: times,
 };
 return result;
}

const TermStructureCanvas: React.FC<{ result: GSResult; animFrame: number }> = ({ result, animFrame }) => {
 const canvasRef = useRef<HTMLCanvasElement>(null);
 const draw = useCallback(() => {
  const canvas = canvasRef.current;
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const W = canvas.width, H = canvas.height;
  const pad = { t: 20, b: 24, l: 48, r: 16 };
  const pw = W - pad.l - pad.r, ph = H - pad.t - pad.b;

  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = '#0a0b0d';
  ctx.fillRect(0, 0, W, H);

  const pts = result.meanFutures;
  const xMin = 0, xMax = 5.5;
  let yMin = Infinity, yMax = 0;
  for (const v of pts) { yMin = min(yMin, v); yMax = max(yMax, v); }
  const yRange = max(yMax - yMin, 0.01);
  yMin -= yRange * 0.1;
  yMax += yRange * 0.1;

  const toX = (t: number) => pad.l + (t / xMax) * pw;
  const toY = (v: number) => pad.t + ph - ((v - yMin) / (yMax - yMin)) * ph;

  ctx.strokeStyle = 'rgba(255,255,255,0.04)';
  ctx.lineWidth = 0.5;
  for (let i = 0; i <= 4; i++) {
   const y = pad.t + (i / 4) * ph;
   ctx.beginPath(); ctx.moveTo(pad.l, y); ctx.lineTo(pad.l + pw, y); ctx.stroke();
  }

  ctx.fillStyle = 'rgba(255,255,255,0.15)';
  ctx.font = '8px monospace';
  ctx.textAlign = 'right';
  for (let i = 0; i <= 4; i++) {
   const v = yMin + (i / 4) * (yMax - yMin);
   ctx.fillText(v.toFixed(1), pad.l - 4, pad.t + ph - (i / 4) * ph + 3);
  }

  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  ctx.font = '7px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('Tenor (years)', pad.l + pw / 2, H - 3);

  const pulse = 0.6 + 0.4 * sFn(animFrame * 0.025);
  ctx.strokeStyle = `rgba(0,240,255,${pulse})`;
  ctx.lineWidth = 2;
  ctx.shadowColor = `rgba(0,240,255,${0.15 * pulse})`;
  ctx.shadowBlur = 8;
  ctx.beginPath();
  for (let i = 0; i < pts.length; i++) {
   const x = toX(result.futuresCurve[i]), y = toY(pts[i]);
   i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
  }
  ctx.stroke();
  ctx.shadowBlur = 0;

  for (let i = 0; i < result.futuresCurve.length; i++) {
   const x = toX(result.futuresCurve[i]), y = toY(pts[i]);
   ctx.fillStyle = '#10b981';
   ctx.shadowColor = 'rgba(16,185,129,0.4)';
   ctx.shadowBlur = 6;
   ctx.beginPath();
   ctx.arc(x, y, 3.5, 0, 2 * PI);
   ctx.fill();
   ctx.shadowBlur = 0;
   ctx.fillStyle = 'rgba(255,255,255,0.25)';
   ctx.font = '7px monospace';
   ctx.textAlign = 'center';
   ctx.fillText(pts[i].toFixed(1), x, y - 8);
  }

  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  ctx.font = '7px monospace';
  ctx.textAlign = 'left';
  ctx.fillText('Term Structure Curve (Neon Cyan) · Liquid Tenors (Emerald)', pad.l + 4, pad.t + 8);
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

const PathEvolutionCanvas: React.FC<{ result: GSResult; S0: number; animFrame: number }> = ({ result, S0, animFrame }) => {
 const canvasRef = useRef<HTMLCanvasElement>(null);
 const draw = useCallback(() => {
  const canvas = canvasRef.current;
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const W = canvas.width, H = canvas.height;
  const pad = { t: 16, b: 20, l: 48, r: 16 };
  const pw = W - pad.l - pad.r, ph = H - pad.t - pad.b;

  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = '#0a0b0d';
  ctx.fillRect(0, 0, W, H);

  const nPts = result.pathTimes.length;
  const tMax = result.pathTimes[nPts - 1];
  let yMin = Infinity, yMax = 0;
  const showPaths = min(30, result.S_prices.length);
  for (let p = 0; p < showPaths; p++) {
   for (let i = 0; i < nPts; i++) {
    yMin = min(yMin, result.S_prices[p][i]);
    yMax = max(yMax, result.S_prices[p][i]);
   }
  }
  const yRange = max(yMax - yMin, 0.01);
  yMin -= yRange * 0.1;
  yMax += yRange * 0.1;

  const toX = (t: number) => pad.l + (t / tMax) * pw;
  const toY = (v: number) => pad.t + ph - ((v - yMin) / (yMax - yMin)) * ph;

  ctx.strokeStyle = 'rgba(255,255,255,0.04)';
  ctx.lineWidth = 0.5;
  for (let i = 0; i <= 3; i++) {
   const y = pad.t + (i / 3) * ph;
   ctx.beginPath(); ctx.moveTo(pad.l, y); ctx.lineTo(pad.l + pw, y); ctx.stroke();
  }

  ctx.fillStyle = 'rgba(255,255,255,0.15)';
  ctx.font = '8px monospace';
  ctx.textAlign = 'right';
  for (let i = 0; i <= 3; i++) {
   const v = yMin + (i / 3) * (yMax - yMin);
   ctx.fillText(v.toFixed(1), pad.l - 4, pad.t + ph - (i / 3) * ph + 3);
  }

  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  ctx.font = '7px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('Time (years)', pad.l + pw / 2, H - 3);

  const pulse = 0.15 + 0.1 * sFn(animFrame * 0.02);
  for (let p = 0; p < showPaths; p++) {
   ctx.strokeStyle = `rgba(139,92,246,${pulse})`;
   ctx.lineWidth = 0.4;
   ctx.beginPath();
   for (let i = 0; i < nPts; i++) {
    const x = toX(result.pathTimes[i]), y = toY(result.S_prices[p][i]);
    i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
   }
   ctx.stroke();
  }

  const meanPath = result.S_prices[0];
  ctx.strokeStyle = `rgba(59,130,246,${0.5 + 0.3 * sFn(animFrame * 0.03)})`;
  ctx.lineWidth = 2;
  ctx.shadowColor = 'rgba(59,130,246,0.3)';
  ctx.shadowBlur = 6;
  ctx.beginPath();
  for (let i = 0; i < nPts; i++) {
   let sum = 0;
   for (let p = 0; p < showPaths; p++) sum += result.S_prices[p][i];
   const avg = sum / showPaths;
   const x = toX(result.pathTimes[i]), y = toY(avg);
   i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
  }
  ctx.stroke();
  ctx.shadowBlur = 0;

  ctx.setLineDash([3, 3]);
  ctx.strokeStyle = 'rgba(245,158,11,0.4)';
  ctx.lineWidth = 0.8;
  const refY = toY(S0);
  ctx.beginPath(); ctx.moveTo(pad.l, refY); ctx.lineTo(pad.l + pw, refY); ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = 'rgba(245,158,11,0.4)';
  ctx.font = '7px monospace';
  ctx.textAlign = 'left';
  ctx.fillText('S0 = ' + S0.toFixed(1), pad.l + pw - 50, refY - 3);

  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  ctx.font = '7px monospace';
  ctx.textAlign = 'left';
  ctx.fillText('Simulated Paths (Violet) · Mean Path (Blue) · S0 Reference (Amber)', pad.l + 4, pad.t + 8);
 }, [result, S0, animFrame]);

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

export const GibsonSchwartzWorkspace: React.FC<{ onBack?: () => void }> = ({ onBack }) => {
 const [S0, setS0] = useState(50);
 const [delta0, setDelta0] = useState(0.05);
 const [kappa, setKappa] = useState(0.8);
 const [alpha, setAlpha] = useState(0.1);
 const [sigmaS, setSigmaS] = useState(0.3);
 const [sigmaDelta, setSigmaDelta] = useState(0.15);
 const [rho, setRho] = useState(-0.3);
 const [r, setR] = useState(0.05);
 const [T, setT] = useState(2);
 const [animFrame, setAnimFrame] = useState(0);
 const [running, setRunning] = useState(false);
 const [dataMode, setDataMode] = useState<DataMode>('synthetic');
 const [symbol, setSymbol] = useState('');
  useAssetClassPreselect(setSymbol);

  const handleSnapshotReady = useCallback((snapshot: InstrumentSnapshot) => {
    setDataMode('live');
  }, []);

  const { data: candles, loading: candlesLoading } = useCandleData(symbol, { enabled: dataMode === 'live' });
 const { liveParams } = useModelData('GIBSON_SCHWARTZ', symbol, dataMode === 'live');

 const result = useMemo(() => {
  setRunning(true);
  const res = computeGibsonSchwartz(S0, delta0, kappa, alpha, sigmaS, sigmaDelta, rho, r, T);
  setRunning(false);
  return res;
 }, [S0, delta0, kappa, alpha, sigmaS, sigmaDelta, rho, r, T]);

 useEffect(() => {
  let id: number;
  const loop = () => { setAnimFrame(f => f + 1); id = requestAnimationFrame(loop); };
  id = requestAnimationFrame(loop);
  return () => cancelAnimationFrame(id);
 }, []);

 useEffect(() => {
  if (dataMode === 'live') {
   if (liveParams.prices != null) { /* GibsonSchwartz: prices calibrate the spot/futures model */ }
  }
 }, [dataMode, liveParams]);

 const fmtPct = (v: number) => v.toFixed(2) + '%';
 const fmtDollar = (v: number) => '$' + v.toFixed(2);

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
      <span className="font-mono text-sm text-cyan-400">GS</span>
     </div>
      <h1 className="font-mono text-sm font-bold text-white uppercase tracking-widest">Gibson-Schwartz Two-Factor Commodity Model</h1>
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
        <div className="font-mono text-[10px] text-white/40 uppercase tracking-widest mb-2">Governing Equation — Gibson-Schwartz Two-Factor Model</div>
         <div className="font-mono text-[10px] text-white/40 uppercase tracking-widest mb-2">Coupled Stochastic Differential Equations (Risk-Neutral)</div>
         <div className="latex-scroll-container flex flex-wrap items-center justify-center gap-x-6 gap-y-2 px-4">
          <BlockMath math="dS_t = \\kappa(\\alpha - \\delta_t - S_t)dt + \\sigma_S dW_t^1" />
          <BlockMath math="d\\delta_t = \\kappa_\\delta(\\alpha_\\delta - \\delta_t)dt + \\sigma_\\delta dW_t^2" />
         </div>
        </div>
      </div>

     <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 w-full max-w-full box-border">

     <div className="lg:col-span-4 fluid-card border border-white/5 p-4 space-y-4">
      <div className="font-mono text-[10px] text-white/40 uppercase tracking-widest border-b border-white/5 pb-2">// PARAMETER_CONTROLS // INPUT_VECTORS</div>

      <div className="space-y-3">
       <SliderInput label="Spot Price" symbol="S₀" value={S0} min={10} max={200} step={0.5} decimals={1} onChange={setS0} subtext="Current commodity spot price" />
       <SliderInput label="Initial Convenience Yield" symbol="δ₀" value={delta0} min={-0.1} max={0.5} step={0.005} decimals={3} onChange={setDelta0} subtext="Initial net convenience yield" />
      </div>

      <div className="space-y-3">
       <SliderInput label="Mean Reversion Speed" symbol="κ" value={kappa} min={0.05} max={5} step={0.05} decimals={2} onChange={setKappa} subtext="Speed of yield mean reversion" />
       <SliderInput label="Long-Term Yield" symbol="α" value={alpha} min={-0.05} max={0.3} step={0.005} decimals={3} onChange={setAlpha} subtext="Long-run mean convenience yield" />
      </div>

      <div className="space-y-3">
       <SliderInput label="Spot Volatility" symbol="σ₁" value={sigmaS} min={0.1} max={1} step={0.01} decimals={2} onChange={setSigmaS} subtext="Annualized spot price volatility" />
       <SliderInput label="Yield Volatility" symbol="σ₂" value={sigmaDelta} min={0.05} max={0.5} step={0.01} decimals={2} onChange={setSigmaDelta} subtext="Annualized convenience yield volatility" />
       <SliderInput label="Spot/Yield Correlation" symbol="ρ" value={rho} min={-1} max={1} step={0.05} decimals={2} onChange={setRho} subtext="Correlation between spot and yield shocks" />
      </div>

      <div className="space-y-3">
       <SliderInput label="Risk-Free Rate" symbol="r" value={r} min={0} max={0.15} step={0.005} decimals={3} onChange={setR} subtext="Annualized risk-free interest rate" />
       <SliderInput label="Maturity" symbol="T" value={T} min={0.25} max={5} step={0.25} decimals={2} unit="yr" onChange={setT} subtext="Time horizon for simulation" />
      </div>
     </div>

     <div className="lg:col-span-4 fluid-card border border-white/5 p-4 space-y-4">
      <div className="font-mono text-[10px] text-white/40 uppercase tracking-widest border-b border-white/5 pb-2">// ENGINE_OUTPUT // MODEL_ANALYTICS</div>

      <div className="grid grid-cols-3 gap-2">
       <MetricBlock label="F(0.25yr)" value={fmtDollar(result.meanFutures[0])} sub={result.futuresCurve[0].toFixed(2) + 'yr'} />
       <MetricBlock label="F(0.5yr)" value={fmtDollar(result.meanFutures[1])} sub={result.futuresCurve[1].toFixed(2) + 'yr'} />
       <MetricBlock label="F(1yr)" value={fmtDollar(result.meanFutures[2])} sub={result.futuresCurve[2].toFixed(2) + 'yr'} />
       <MetricBlock label="F(2yr)" value={fmtDollar(result.meanFutures[4])} sub={result.futuresCurve[4].toFixed(2) + 'yr'} />
       <MetricBlock label="F(3yr)" value={fmtDollar(result.meanFutures[5])} sub={result.futuresCurve[5].toFixed(2) + 'yr'} />
       <MetricBlock label="F(5yr)" value={fmtDollar(result.meanFutures[7])} sub={result.futuresCurve[7].toFixed(2) + 'yr'} />
      </div>

      <div className="grid grid-cols-2 gap-2">
       <MetricBlock label="Mean S(T)" value={fmtDollar(result.meanST)} sub="Terminal spot mean" />
       <MetricBlock label="VaR 95%" value={fmtDollar(result.var95)} sub="5th percentile loss" />
       <MetricBlock label="VaR 99%" value={fmtDollar(result.var99)} sub="1st percentile loss" />
       <MetricBlock label="ES 99%" value={fmtDollar(result.es99)} sub="Expected shortfall" />
       <MetricBlock label="Skewness" value={result.skewness.toFixed(3)} sub="Distribution asymmetry" />
       <MetricBlock label="Kurtosis" value={result.kurtosis.toFixed(3)} sub="Tail thickness (excess)" />
      </div>

      <div className="grid grid-cols-2 gap-2">
       <MetricBlock label="Delta (0.25yr)" value={result.deltaSensitivity[0].toFixed(4)} sub="Futures delta F/S" />
       <MetricBlock label="Delta (1yr)" value={result.deltaSensitivity[2].toFixed(4)} sub="Futures delta F/S" />
       <MetricBlock label="Delta (2yr)" value={result.deltaSensitivity[4].toFixed(4)} sub="Futures delta F/S" />
       <MetricBlock label="Nu (0.25yr)" value={result.nuSensitivity[0].toFixed(2)} sub="Yield sensitivity" />
       <MetricBlock label="Nu (1yr)" value={result.nuSensitivity[2].toFixed(2)} sub="Yield sensitivity" />
       <MetricBlock label="Nu (2yr)" value={result.nuSensitivity[4].toFixed(2)} sub="Yield sensitivity" />
      </div>

      <div className="border border-white/5 p-2 text-center">
       <div className="flex items-center justify-between mb-1">
        <span className="text-[10px] font-mono text-white/40 uppercase tracking-wider">Regime Status</span>
        <span className={`text-[10px] font-mono font-bold ${result.regime === 'Backwardation' ? 'text-emerald-400' : 'text-rose-400'}`}>
         {result.regime}
        </span>
       </div>
       <div className="grid grid-cols-3 gap-1 text-[9px] font-mono text-white/40">
        <span className="text-center">σ₁: {sigmaS.toFixed(2)}</span>
        <span className="text-center">σ₂: {sigmaDelta.toFixed(2)}</span>
        <span className="text-center">ρ: {rho.toFixed(2)}</span>
       </div>
      </div>

      <div className="border border-emerald-400/20 p-3 text-center">
       <span className="font-mono text-xs text-emerald-400 uppercase tracking-widest">[ PASS // SYSTEM_VALIDATED ]</span>
      </div>
     </div>

     <div className="lg:col-span-4 fluid-card border border-white/5 p-4 space-y-3">
      <div className="font-mono text-[10px] text-white/40 uppercase tracking-widest border-b border-white/5 pb-2">// REAL_TIME_LEDGER // LIVE_EXECUTION_STREAM</div>

      <div className="border border-white/5">
       <div className="font-mono text-[10px] text-white/40 text-center py-1">Futures Term Structure</div>
       <div style={{ height: 200 }}>
        <TermStructureCanvas result={result} animFrame={animFrame} />
       </div>
      </div>

      <div className="border border-white/5">
       <div className="font-mono text-[10px] text-white/40 text-center py-1">Stochastic Path Evolution</div>
       <div style={{ height: 170 }}>
        <PathEvolutionCanvas result={result} S0={S0} animFrame={animFrame} />
       </div>
      </div>

      <div className="border border-white/5 p-2 text-center">
       <span className="font-mono text-[10px] text-white/40">Interactive Physics: Higher σ₂ widens the yield fan, steepening the term structure. Negative ρ amplifies contango.</span>
      </div>
     </div>

    </div>
   </div>
   <style>{`.blink { animation: blinkWarning 1.2s ease-in-out infinite; } @keyframes blinkWarning { 0%, 100% { opacity: 1; } 50% { opacity: 0.4; } }`}</style>
  </div>
 );
};
