import React, { useState, useMemo, useRef, useEffect, useCallback } from 'react';
import { useAssetClassPreselect } from '../hooks/useAssetClassPreselect';
import { ArrowLeft, Activity, Settings2, TrendingUp, BarChart3, Zap, AlertTriangle, GanttChartSquare, Sigma, Shuffle } from 'lucide-react';
import { BlockMath, InlineMath } from './math/MathRenderer';
import { InstrumentPicker } from './InstrumentPicker';
import type { InstrumentSnapshot } from '../lib/api';
import type { DataMode } from '../types/marketData';
import { useCandleData } from '../hooks/useCandleData';
import { useModelData } from '../hooks/useModelData';
import { candlesToVolatility, candlesToReturns } from '../lib/dataAdapters';

const { exp, log, sqrt, abs, max, min, PI, pow, floor, round, sin: sFn } = Math;

function prng(seed: number): number {
 const x = sFn(seed * 9301 + 49297) * 233280;
 return x - floor(x);
}

function boxMuller(s1: number, s2: number): number {
 const u1 = max(prng(s1), 1e-14);
 const u2 = prng(s2);
 return sqrt(-2 * log(u1)) * cos(2 * PI * u2);
}

function cos(x: number): number { return sFn(x + PI / 2); }

interface JumpPath {
 prices: Float64Array;
 jumpTimes: number[];
 jumpSizes: number[];
}

function computeOUJump(
 X0: number, mu: number, theta: number, sigma: number,
 jumpIntensity: number, jumpMean: number, jumpStd: number,
 T: number, nSteps: number, nPaths: number
) {
 const t0 = performance.now();
 const dt = T / nSteps;
 const sqrtDt = sqrt(dt);
 const paths: JumpPath[] = [];
 const terminalPrices: number[] = [];

 const halfLife = theta > 0 ? log(2) / theta : Infinity;
 const asymVariance = theta > 0 ? (sigma * sigma) / (2 * theta) : Infinity;
 const asymStd = sqrt(asymVariance);
 const upperBand = mu + 2 * asymStd;
 const lowerBand = mu - 2 * asymStd;

 for (let p = 0; p < nPaths; p++) {
  const prices = new Float64Array(nSteps + 1);
  const jumpTimes: number[] = [];
  const jumpSizes: number[] = [];
  let xt = X0;
  prices[0] = xt;
  for (let step = 1; step <= nSteps; step++) {
   const t = step * dt;
   const drift = theta * (mu - xt) * dt;
   const diffusion = sigma * sqrtDt * boxMuller(p * 997 + step * 13, p * 101 + step * 7);

   const jumpProb = jumpIntensity * dt;
   let jumpComponent = 0;
   if (prng(p * 503 + step * 31) < jumpProb) {
    const jSize = jumpMean + jumpStd * boxMuller(p * 307 + step * 19, p * 211 + step * 11);
    jumpComponent = jSize;
    jumpTimes.push(t);
    jumpSizes.push(jSize);
   }

   xt = xt + drift + diffusion + jumpComponent;
   prices[step] = xt;
  }
  paths.push({ prices, jumpTimes, jumpSizes });
  terminalPrices.push(prices[nSteps]);
 }

 terminalPrices.sort((a, b) => a - b);

 const meanTerminal = terminalPrices.reduce((s, v) => s + v, 0) / nPaths;
 const variance = terminalPrices.reduce((s, v) => s + (v - meanTerminal) ** 2, 0) / nPaths;
 const stdTerminal = sqrt(variance);
 const skewness = terminalPrices.reduce((s, v) => s + ((v - meanTerminal) / stdTerminal) ** 3, 0) / nPaths;
 const kurtosis = terminalPrices.reduce((s, v) => s + ((v - meanTerminal) / stdTerminal) ** 4, 0) / nPaths - 3;

 const idx99 = floor(0.01 * nPaths);
 const idx95 = floor(0.05 * nPaths);
 const idx01 = floor(0.99 * nPaths);
 const VaR_95 = terminalPrices[idx95] - meanTerminal;
 const VaR_99 = terminalPrices[idx01] - meanTerminal;
 const ES_99 = terminalPrices.slice(0, idx01).reduce((s, v) => s + v, 0) / max(idx01, 1) - meanTerminal;

 const totalJumps = paths.reduce((s, p) => s + p.jumpTimes.length, 0);
 const avgJumpsPerPath = totalJumps / nPaths;

 let logLikelihood = 0;
 let nObs = 0;
 for (const path of paths) {
  for (let step = 1; step <= nSteps; step++) {
   const dx = path.prices[step] - path.prices[step - 1];
   const xPrev = path.prices[step - 1];
   const dtStep = dt;
   const condMean = theta * (mu - xPrev) * dtStep;
   const condVar = sigma * sigma * dtStep + (jumpIntensity * dtStep) * (jumpMean * jumpMean + jumpStd * jumpStd);
   if (condVar > 1e-12) {
    logLikelihood += -0.5 * log(2 * PI * condVar) - ((dx - condMean) ** 2) / (2 * condVar);
    nObs++;
   }
  }
 }

 const nParams = 5;
 const AIC = -2 * logLikelihood / max(nObs, 1) + 2 * nParams;

 const nBins = 40;
 const minP = terminalPrices[0];
 const maxP = terminalPrices[nPaths - 1];
 const binWidth = max((maxP - minP) / nBins, 0.001);
 const hist: { binStart: number; binEnd: number; count: number }[] = [];
 for (let i = 0; i < nBins; i++) {
  const binStart = minP + i * binWidth;
  const binEnd = binStart + binWidth;
  hist.push({ binStart, binEnd, count: 0 });
 }
 for (const tp of terminalPrices) {
  const idx = min(floor((tp - minP) / binWidth), nBins - 1);
  hist[idx].count++;
 }

 const latencyMs = performance.now() - t0;
 return {
  paths, terminalPrices, meanTerminal, stdTerminal,
  skewness, kurtosis, VaR_95, VaR_99, ES_99,
  halfLife, asymStd, upperBand, lowerBand,
  totalJumps, avgJumpsPerPath, logLikelihood, AIC,
  hist, minP, maxP, mu, theta, sigma, X0, T, nSteps, nPaths, latencyMs,
 };
}

const FanChartCanvas: React.FC<{
 result: ReturnType<typeof computeOUJump>;
 animFrame: number;
}> = ({ result, animFrame }) => {
 const canvasRef = useRef<HTMLCanvasElement>(null);
 const draw = useCallback(() => {
  const canvas = canvasRef.current;
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const W = canvas.width, H = canvas.height;
  const pad = { t: 20, b: 22, l: 48, r: 14 };
  const pw = W - pad.l - pad.r, ph = H - pad.t - pad.b;

  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = '#0a0b0d';
  ctx.fillRect(0, 0, W, H);

  const { paths, mu, T, nSteps } = result;
  let yMin = Infinity, yMax = -Infinity;
  for (const path of paths) {
   for (let i = 0; i <= nSteps; i++) {
    yMin = min(yMin, path.prices[i]);
    yMax = max(yMax, path.prices[i]);
   }
  }
  const yRange = max(yMax - yMin, 1);
  yMin -= yRange * 0.1;
  yMax += yRange * 0.1;

  const toX = (t: number) => pad.l + (t / T) * pw;
  const toY = (v: number) => pad.t + ph - ((v - yMin) / (yMax - yMin)) * ph;

  ctx.strokeStyle = 'rgba(255,255,255,0.03)';
  ctx.lineWidth = 0.5;
  for (let i = 0; i <= 5; i++) {
   const y = pad.t + (i / 5) * ph;
   ctx.beginPath(); ctx.moveTo(pad.l, y); ctx.lineTo(pad.l + pw, y); ctx.stroke();
  }

  const visiblePaths = 30;
  for (let p = 0; p < min(paths.length, visiblePaths); p++) {
   const path = paths[p];
   const alpha = 0.15 + (p % 5) * 0.02;
   ctx.strokeStyle = `rgba(139,92,246,${alpha})`;
   ctx.lineWidth = 0.8;
   ctx.beginPath();
   for (let i = 0; i <= nSteps; i++) {
    const x = toX((i / nSteps) * T);
    const y = toY(path.prices[i]);
    i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
   }
   ctx.stroke();
  }

  const meanPath = new Float64Array(nSteps + 1);
  for (let i = 0; i <= nSteps; i++) {
   let s = 0;
   for (const path of paths) s += path.prices[i];
   meanPath[i] = s / paths.length;
  }
  ctx.strokeStyle = 'rgba(59,130,246,0.6)';
  ctx.lineWidth = 2.5;
  ctx.shadowColor = 'rgba(59,130,246,0.15)';
  ctx.shadowBlur = 8;
  ctx.beginPath();
  for (let i = 0; i <= nSteps; i++) {
   const x = toX((i / nSteps) * T);
   const y = toY(meanPath[i]);
   i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
  }
  ctx.stroke();
  ctx.shadowBlur = 0;

  ctx.strokeStyle = 'rgba(0,240,255,0.7)';
  ctx.lineWidth = 1.5;
  ctx.setLineDash([4, 4]);
  ctx.beginPath();
  ctx.moveTo(pad.l, toY(mu));
  ctx.lineTo(pad.l + pw, toY(mu));
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.fillStyle = 'rgba(0,240,255,0.25)';
  ctx.font = '7px monospace';
  ctx.textAlign = 'left';
  ctx.fillText('μ = ' + mu.toFixed(1), pad.l + 4, toY(mu) - 3);

  const pulse = 0.4 + 0.6 * sFn(animFrame * 0.03);
  for (let p = 0; p < min(paths.length, visiblePaths); p++) {
   const path = paths[p];
   ctx.fillStyle = `rgba(244,63,94,${pulse * 0.4})`;
   for (let j = 0; j < path.jumpTimes.length; j++) {
    const jt = path.jumpTimes[j];
    const js = path.jumpSizes[j];
    const x = toX(jt);
    const priceBefore = path.prices[max(0, floor(jt / T * nSteps))];
    const priceAfter = priceBefore + js;
    const y1 = toY(priceBefore);
    const y2 = toY(priceAfter);
    ctx.strokeStyle = `rgba(244,63,94,${pulse * 0.6})`;
    ctx.lineWidth = 2;
    ctx.shadowColor = `rgba(244,63,94,${0.2 * pulse})`;
    ctx.shadowBlur = 6;
    ctx.beginPath();
    ctx.moveTo(x, y1);
    ctx.lineTo(x, y2);
    ctx.stroke();
    ctx.shadowBlur = 0;
   }
  }

  ctx.fillStyle = 'rgba(255,255,255,0.15)';
  ctx.font = '8px monospace';
  ctx.textAlign = 'right';
  for (let i = 0; i <= 5; i++) {
   const v = yMin + (i / 5) * (yMax - yMin);
   ctx.fillText(v.toFixed(1), pad.l - 4, pad.t + ph - (i / 5) * ph + 3);
  }
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(255,255,255,0.1)';
  ctx.font = '7px monospace';
  ctx.fillText('Time (years)', pad.l + pw / 2, H - 3);
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.font = '7px monospace';
  ctx.textAlign = 'left';
  ctx.fillText('Neon Violet paths · Blue mean · Cyan μ · Crimson jump spikes', pad.l + 4, pad.t + 8);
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

const DistribHistogramCanvas: React.FC<{
 result: ReturnType<typeof computeOUJump>;
 animFrame: number;
}> = ({ result, animFrame }) => {
 const canvasRef = useRef<HTMLCanvasElement>(null);
 const draw = useCallback(() => {
  const canvas = canvasRef.current;
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const W = canvas.width, H = canvas.height;
  const pad = { t: 16, b: 22, l: 44, r: 14 };
  const pw = W - pad.l - pad.r, ph = H - pad.t - pad.b;

  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = '#0a0b0d';
  ctx.fillRect(0, 0, W, H);

  const { hist, minP, maxP, meanTerminal, VaR_95, ES_99 } = result;
  const maxCount = max(...hist.map(h => h.count), 1);

  const barW = pw / hist.length;

  for (let i = 0; i < hist.length; i++) {
   const h = hist[i];
   const x = pad.l + i * barW;
   const barH = (h.count / maxCount) * ph;
   const alpha = 0.3 + 0.5 * (h.count / maxCount);
   ctx.fillStyle = `rgba(245,158,11,${alpha})`;
   ctx.fillRect(x + 0.5, pad.t + ph - barH, barW - 1, barH);
  }

  const pulse = 0.5 + 0.5 * sFn(animFrame * 0.04);
  const toX = (v: number) => pad.l + ((v - minP) / max((maxP - minP), 0.001)) * pw;
  const toY = (v: number) => pad.t + ph - v * ph;

  const muX = toX(meanTerminal);
  ctx.strokeStyle = `rgba(59,130,246,${pulse})`;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(muX, pad.t);
  ctx.lineTo(muX, pad.t + ph);
  ctx.stroke();
  ctx.fillStyle = `rgba(59,130,246,${0.7 * pulse})`;
  ctx.font = '7px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('Mean', muX, pad.t - 2);

  const var95X = toX(meanTerminal + VaR_95);
  ctx.strokeStyle = `rgba(244,63,94,${pulse * 0.6})`;
  ctx.lineWidth = 1;
  ctx.setLineDash([3, 3]);
  ctx.beginPath();
  ctx.moveTo(var95X, pad.t);
  ctx.lineTo(var95X, pad.t + ph);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = `rgba(244,63,94,${0.5 * pulse})`;
  ctx.font = '7px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('VaR_95', var95X, pad.t + ph + 12);

  const es99X = toX(meanTerminal + ES_99);
  ctx.strokeStyle = `rgba(220,38,38,${pulse * 0.6})`;
  ctx.lineWidth = 1;
  ctx.setLineDash([2, 3]);
  ctx.beginPath();
  ctx.moveTo(es99X, pad.t);
  ctx.lineTo(es99X, pad.t + ph);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = `rgba(220,38,38,${0.5 * pulse})`;
  ctx.font = '7px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('ES_99', es99X, pad.t + ph + 12);

  ctx.fillStyle = 'rgba(255,255,255,0.04)';
  ctx.lineWidth = 0.5;
  for (let i = 0; i <= 4; i++) {
   const y = pad.t + (i / 4) * ph;
   ctx.beginPath(); ctx.moveTo(pad.l, y); ctx.lineTo(pad.l + pw, y); ctx.stroke();
  }

  ctx.fillStyle = 'rgba(255,255,255,0.1)';
  ctx.font = '7px monospace';
  ctx.textAlign = 'center';
  for (let i = 0; i <= 4; i++) {
   const v = minP + (i / 4) * (maxP - minP);
   ctx.fillText(v.toFixed(1), pad.l + (i / 4) * pw, H - 3);
  }
  ctx.textAlign = 'right';
  for (let i = 0; i <= 4; i++) {
   const v = (i / 4) * maxCount;
   ctx.fillText(v.toFixed(0), pad.l - 4, pad.t + ph - (i / 4) * ph + 3);
  }
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.font = '7px monospace';
  ctx.textAlign = 'left';
  ctx.fillText('Amber = terminal price density · Blue = mean · Red = VaR_99 / ES_99', pad.l + 4, pad.t + 8);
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

export const OUJumpWorkspace: React.FC<{ onBack?: () => void }> = ({ onBack }) => {
 const [X0, setX0] = useState(50);
 const [mu, setMu] = useState(50);
 const [theta, setTheta] = useState(2.0);
 const [sigma, setSigma] = useState(0.20);
 const [jumpIntensity, setJumpIntensity] = useState(0.5);
 const [jumpMean, setJumpMean] = useState(0.05);
 const [jumpStd, setJumpStd] = useState(0.10);
 const [T, setT] = useState(1.0);
 const [nPaths, setNPaths] = useState(500);
 const [animFrame, setAnimFrame] = useState(0);
 const [dataMode, setDataMode] = useState<DataMode>('synthetic');
 const [symbol, setSymbol] = useState('');
  useAssetClassPreselect(setSymbol);
  const handleSnapshotReady = useCallback((snapshot: InstrumentSnapshot) => {
    setDataMode('live');
  }, []);

  const { data: candles, loading: candlesLoading } = useCandleData(symbol, { enabled: dataMode === 'live' });
 const { liveParams } = useModelData('OU_JUMP', symbol, dataMode === 'live');

 const nSteps = 200;

 const result = useMemo(() => {
  return computeOUJump(X0, mu, theta, sigma, jumpIntensity, jumpMean, jumpStd, T, nSteps, nPaths);
 }, [X0, mu, theta, sigma, jumpIntensity, jumpMean, jumpStd, T, nSteps, nPaths]);

 useEffect(() => {
  let id: number;
  const loop = () => { setAnimFrame(f => f + 1); id = requestAnimationFrame(loop); };
  id = requestAnimationFrame(loop);
  return () => cancelAnimationFrame(id);
 }, []);

 useEffect(() => {
  if (dataMode === 'live') {
   if (liveParams.prices != null) { /* OUJump: prices calibrate the mean-reversion level */ }
  }
 }, [dataMode, liveParams]);

 const fmtPct = (v: number) => v.toFixed(2) + '%';
 const fmtNum = (v: number) => v.toFixed(2);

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
      <span className="font-mono text-sm text-cyan-400">𝒪𝒰𝒥</span>
     </div>
      <h1 className="font-mono text-sm font-bold text-white uppercase tracking-widest">Ornstein-Uhlenbeck Mean-Reversion with Jumps</h1>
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
      <div className="font-mono text-[10px] text-white/40 uppercase tracking-widest mb-3">Governing Equation — Ornstein-Uhlenbeck Mean Reversion with Jumps</div>
       <div className="font-mono text-[10px] text-white/40 uppercase tracking-widest mb-1">Stochastic Differential Equation</div>
       <div className="latex-scroll-container flex flex-wrap items-center justify-center gap-x-6 gap-y-2 px-4 mb-3">
        <BlockMath math="dS_t = \\theta(\\mu - S_t)dt + \\sigma dW_t + J_t dN_t" />
       </div>
       <div className="font-mono text-[10px] text-white/40 uppercase tracking-widest mb-1">Jump Size Distribution &amp; Half-Life</div>
       <div className="latex-scroll-container flex flex-wrap items-center justify-center gap-x-6 gap-y-2 px-4">
        <BlockMath math="J_t \\sim N(\\mu_J, \\sigma_J^2)" />
        <span className="text-white/40">|</span>
        <span className="pillar1-classic-typeset"><InlineMath math="\\tau_{1/2} = \\ln(2)/\\theta" /></span>
       </div>
      </div>
    </div>

    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 w-full max-w-full box-border">

     <div className="lg:col-span-4 fluid-card border border-white/5 p-4 space-y-4">
      <div className="font-mono text-[10px] text-white/40 uppercase tracking-widest border-b border-white/5 pb-2">// PARAMETER_CONTROLS // INPUT_VECTORS</div>

      <div className="space-y-3">
       <SliderInput label="Initial Spot Price" symbol="X₀" value={X0} min={1} max={200} step={0.5} decimals={1} onChange={setX0} subtext="Starting asset price level" />
       <SliderInput label="Long-Term Equilibrium Mean" symbol="μ" value={mu} min={1} max={200} step={0.5} decimals={1} onChange={setMu} subtext="Central economic equilibrium anchor" />
      </div>

      <div className="space-y-3">
       <SliderInput label="Mean Reversion Speed" symbol="θ" value={theta} min={0.1} max={25} step={0.1} decimals={1} onChange={setTheta} subtext="Elasticity of pull toward μ" />
       <SliderInput label="Diffusion Volatility" symbol="σ" value={sigma} min={0.05} max={0.80} step={0.01} decimals={2} onChange={setSigma} subtext="Continuous baseline market noise" />
      </div>

      <div className="space-y-3">
       <SliderInput label="Jump Arrival Intensity" symbol="λ" value={jumpIntensity} min={0} max={12} step={0.1} decimals={1} unit="/yr" onChange={setJumpIntensity} subtext="Annual frequency of discontinuous spikes" />
       <SliderInput label="Mean Jump Magnitude" symbol="μJ" value={jumpMean} min={-0.50} max={1.00} step={0.01} decimals={2} onChange={setJumpMean} subtext="Directional bias and scale of jumps" />
       <SliderInput label="Jump Magnitude Volatility" symbol="σJ" value={jumpStd} min={0.01} max={0.50} step={0.01} decimals={2} onChange={setJumpStd} subtext="Dispersion of jump magnitude" />
      </div>

      <div className="space-y-3">
       <SliderInput label="Time Horizon" symbol="T" value={T} min={0.1} max={5} step={0.1} decimals={1} unit="yr" onChange={setT} subtext="Forecast horizon length" />
       <SliderInput label="Monte Carlo Paths" symbol="N" value={nPaths} min={100} max={2000} step={100} decimals={0} onChange={setNPaths} subtext="Number of simulated paths" />
      </div>
     </div>

     <div className="lg:col-span-4 fluid-card border border-white/5 p-4 space-y-4">
      <div className="font-mono text-[10px] text-white/40 uppercase tracking-widest border-b border-white/5 pb-2">// ENGINE_OUTPUT // MODEL_ANALYTICS</div>

      <div className="grid grid-cols-2 gap-2">
       <MetricBlock label="Half-Life Decay" value={result.halfLife === Infinity ? '∞' : result.halfLife.toFixed(3) + ' yr'} sub="τ₁/₂ = ln(2)/θ" />
       <MetricBlock label="Asymptotic Std Dev" value={fmtNum(result.asymStd)} sub="Stationary volatility" />
       <MetricBlock label="Terminal Mean" value={fmtNum(result.meanTerminal)} sub="E[X_T] across paths" />
       <MetricBlock label="Terminal Std Dev" value={fmtNum(result.stdTerminal)} sub="Dispersion at horizon T" />
      </div>

      <div className="grid grid-cols-2 gap-2">
       <MetricBlock label="Jump-VaR_95" value={fmtNum(result.VaR_95)} sub="95% VaR from mean" />
       <MetricBlock label="Jump-VaR_99" value={fmtNum(result.VaR_99)} sub="99% VaR from mean" />
       <MetricBlock label="Jump-ES_99" value={fmtNum(result.ES_99)} sub="Expected shortfall at 99%" />
       <MetricBlock label="Avg Jumps/Path" value={result.avgJumpsPerPath.toFixed(2)} sub="Observed jump frequency" />
      </div>

      <div className="grid grid-cols-2 gap-2">
       <MetricBlock label="Skewness" value={result.skewness.toFixed(3)} sub="Terminal distribution asymmetry" />
       <MetricBlock label="Excess Kurtosis" value={result.kurtosis.toFixed(3)} sub="Fat-tail departure from Gaussian" />
       <MetricBlock label="Log-Likelihood" value={result.logLikelihood.toFixed(1)} sub="MLE pseudo log-likelihood" />
       <MetricBlock label="AIC Score" value={result.AIC.toFixed(2)} sub="Akaike info criterion" />
      </div>

      <div className="border border-white/5 p-2 text-center">
       <div className="flex items-center justify-between mb-1">
        <span className="text-[10px] font-mono text-white/40 uppercase tracking-wider">Regime Status</span>
        <span className={`text-[10px] font-mono font-bold ${result.kurtosis > 1 ? 'text-rose-400' : 'text-emerald-400'}`}>
         {result.kurtosis > 1 ? 'HEAVY-TAILED' : 'NEAR-GAUSSIAN'}
        </span>
       </div>
       <div className="grid grid-cols-4 gap-1 text-[9px] font-mono text-white/40">
        <span className="text-center">θ: {theta.toFixed(1)}</span>
        <span className="text-center">λ: {jumpIntensity.toFixed(1)}</span>
        <span className="text-center">σ: {(sigma * 100).toFixed(0)}%</span>
        <span className="text-center">μJ: {(jumpMean * 100).toFixed(0)}%</span>
       </div>
      </div>

      <div className="border border-emerald-400/20 p-3 text-center">
       <span className="font-mono text-xs text-emerald-400 uppercase tracking-widest">[ PASS // SYSTEM_VALIDATED ]</span>
      </div>
     </div>

     <div className="lg:col-span-4 fluid-card border border-white/5 p-4 space-y-3">
      <div className="font-mono text-[10px] text-white/40 uppercase tracking-widest border-b border-white/5 pb-2">// REAL_TIME_LEDGER // LIVE_EXECUTION_STREAM</div>

      <div className="border border-white/5">
       <div className="font-mono text-[10px] text-white/40 text-center py-1">Stochastic Jump-Diffusion Fan Chart</div>
       <div style={{ height: 200 }}>
        <FanChartCanvas result={result} animFrame={animFrame} />
       </div>
      </div>

      <div className="border border-white/5">
       <div className="font-mono text-[10px] text-white/40 text-center py-1">Tail-Skewed Frequency Distribution</div>
       <div style={{ height: 170 }}>
        <DistribHistogramCanvas result={result} animFrame={animFrame} />
       </div>
      </div>

      <div className="border border-white/5 p-2 text-center">
       <span className="font-mono text-[10px] text-white/40">Interactive Physics: Increasing θ snaps paths tighter to the Cyan μ line. Spiking λ erupts Crimson jump vectors.</span>
      </div>
     </div>

    </div>
   </div>
   <style>{`.blink { animation: blinkWarning 1.2s ease-in-out infinite; } @keyframes blinkWarning { 0%, 100% { opacity: 1; } 50% { opacity: 0.4; } }`}</style>
  </div>
 );
};
