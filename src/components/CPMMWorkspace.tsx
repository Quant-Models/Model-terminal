import React, { useState, useMemo, useRef, useEffect, useCallback } from 'react';
import { useAssetClassPreselect } from '../hooks/useAssetClassPreselect';
import { BlockMath, InlineMath } from './math/MathRenderer';
import { ArrowLeft, Activity, Settings2, DollarSign, Sigma, TrendingUp, BarChart3, Zap, Percent, Droplet, Shuffle } from 'lucide-react';
import { InstrumentPicker } from './InstrumentPicker';
import type { InstrumentSnapshot } from '../lib/api';
import type { DataMode } from '../types/marketData';
import { useCandleData } from '../hooks/useCandleData';
import { useModelData } from '../hooks/useModelData';
import { candlesToVolatility, candlesToReturns } from '../lib/dataAdapters';

const { exp, log, sqrt, abs, max, min, PI, pow, floor, round, sin } = Math;

function computeCPMM(
 xReserve: number, yReserve: number, fee: number, dx: number, priceShock: number
): {
 k: number; marginalPrice: number; gamma: number;
 dy: number; effPrice: number; priceImpact: number;
 feePaid: number; postX: number; postY: number;
 IL: number; arbProfit: number; arbDx: number; arbDy: number;
 shockK: number; shockX: number; shockY: number;
 curvePoints: { x: number; y: number }[];
 impactPoints: { size: number; impact: number }[];
 ilPoints: { r: number; il: number }[];
 latencyMs: number;
} {
 const t0 = performance.now();
 const gamma = 1 - fee;
 const k = xReserve * yReserve;
 const marginalPrice = yReserve / xReserve;
 const effectiveDx = gamma * dx;
 const dy = (yReserve * effectiveDx) / (xReserve + effectiveDx);
 const effPrice = dy / dx;
 const priceImpact = 1 - (xReserve * gamma) / (xReserve + effectiveDx);
 const feePaid = fee * dx;
 const postX = xReserve + dx;
 const postY = yReserve - dy;

 const r = priceShock;
 const IL = (2 * sqrt(r)) / (1 + r) - 1;
 const shockX = xReserve * sqrt(r);
 const shockY = yReserve / sqrt(r);
 const shockK = shockX * shockY;

 const newMarginalPrice = shockY / shockX;
 let arbDx = 0, arbDy = 0, arbProfit = 0;
 if (newMarginalPrice > marginalPrice) {
  const desiredX = xReserve * sqrt(marginalPrice / newMarginalPrice);
  arbDx = xReserve - desiredX;
  const arbEffDx = gamma * arbDx;
  arbDy = (yReserve * arbEffDx) / (xReserve + arbEffDx);
  arbProfit = arbDy - arbDx * newMarginalPrice;
 } else {
  const desiredY = yReserve * sqrt(newMarginalPrice / marginalPrice);
  arbDy = yReserve - desiredY;
  const arbEffDy = gamma * arbDy;
  arbDx = (xReserve * arbEffDy) / (yReserve + arbEffDy);
  arbProfit = arbDx * newMarginalPrice - arbDy;
 }

 const curvePoints: { x: number; y: number }[] = [];
 const xMin = xReserve * 0.1;
 const xMax = xReserve * 5;
 for (let i = 0; i <= 60; i++) {
  const x = xMin + (i / 60) * (xMax - xMin);
  curvePoints.push({ x, y: k / x });
 }

 const impactPoints: { size: number; impact: number }[] = [];
 for (let i = 0; i <= 50; i++) {
  const s = (i / 50) * 0.30;
  const tradDx = s * xReserve;
  const eDx = gamma * tradDx;
  const imp = 1 - (xReserve * gamma) / (xReserve + eDx);
  impactPoints.push({ size: s * 100, impact: imp * 100 });
 }

 const ilPoints: { r: number; il: number }[] = [];
 for (let i = 0; i <= 60; i++) {
  const ri = 0.1 + (i / 60) * 4.9;
  const ilVal = (2 * sqrt(ri)) / (1 + ri) - 1;
  ilPoints.push({ r: ri, il: ilVal * 100 });
 }

 const latencyMs = performance.now() - t0;
 return {
  k, marginalPrice, gamma, dy, effPrice, priceImpact: max(priceImpact, 0),
  feePaid, postX, postY, IL, arbProfit, arbDx, arbDy,
  shockK, shockX, shockY,
  curvePoints, impactPoints, ilPoints, latencyMs,
 };
}

const BondingCurveCanvas: React.FC<{
 xReserve: number; yReserve: number; result: ReturnType<typeof computeCPMM>;
 dx: number; animFrame: number;
}> = ({ xReserve, yReserve, result, dx, animFrame }) => {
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

  const pts = result.curvePoints;
  const xMin = pts[0].x, xMax = pts[pts.length - 1].x;
  const xRange = max(xMax - xMin, 0.01);
  let yMin = Infinity, yMax = 0;
  for (const p of pts) { yMin = min(yMin, p.y); yMax = max(yMax, p.y); }
  const yRange = max(yMax - yMin, 0.01);
  yMin = max(yMin - yRange * 0.08, 0);

  const toX = (x: number) => pad.l + ((x - xMin) / xRange) * pw;
  const toY = (y: number) => pad.t + ph - ((y - yMin) / (yMax - yMin)) * ph;

  ctx.strokeStyle = 'rgba(255,255,255,0.04)';
  ctx.lineWidth = 0.5;
  for (let i = 0; i <= 4; i++) {
   const y = pad.t + (i / 4) * ph;
   ctx.beginPath(); ctx.moveTo(pad.l, y); ctx.lineTo(pad.l + pw, y); ctx.stroke();
   const x = pad.l + (i / 4) * pw;
   ctx.beginPath(); ctx.moveTo(x, pad.t); ctx.lineTo(x, pad.t + ph); ctx.stroke();
  }

  ctx.fillStyle = 'rgba(255,255,255,0.2)';
  ctx.font = '8px monospace';
  ctx.textAlign = 'right';
  for (let i = 0; i <= 4; i++) {
   const v = yMin + (i / 4) * (yMax - yMin);
   ctx.fillText(v.toFixed(1), pad.l - 4, pad.t + ph - (i / 4) * ph + 3);
  }
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(255,255,255,0.15)';
  ctx.font = '7px monospace';
  for (let i = 0; i <= 4; i++) {
   const v = xMin + (i / 4) * xRange;
   ctx.fillText(v.toFixed(1), pad.l + (i / 4) * pw, H - 4);
  }

  ctx.fillStyle = 'rgba(0,240,255,0.06)';
  ctx.beginPath();
  ctx.moveTo(pad.l, pad.t + ph);
  for (const p of pts) ctx.lineTo(toX(p.x), toY(p.y));
  ctx.lineTo(pad.l + pw, pad.t + ph);
  ctx.closePath();
  ctx.fill();

  const pulse = 0.6 + 0.4 * sin(animFrame * 0.03);
  ctx.strokeStyle = `rgba(0,240,255,${pulse})`;
  ctx.lineWidth = 2;
  ctx.shadowColor = `rgba(0,240,255,${0.2 * pulse})`;
  ctx.shadowBlur = 6;
  ctx.beginPath();
  for (const p of pts) {
   const x = toX(p.x), y = toY(p.y);
   pts.indexOf(p) === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
  }
  ctx.stroke();
  ctx.shadowBlur = 0;

  const nx = toX(xReserve), ny = toY(yReserve);
  const pulse2 = 0.7 + 0.3 * sin(animFrame * 0.05);
  ctx.fillStyle = `rgba(255,0,255,${pulse2})`;
  ctx.shadowColor = `rgba(255,0,255,${0.4 * pulse2})`;
  ctx.shadowBlur = 14;
  ctx.beginPath();
  ctx.arc(nx, ny, 5, 0, 2 * PI);
  ctx.fill();
  ctx.shadowBlur = 0;

  if (dx > 0) {
   const postX = result.postX, postY = result.postY;
   const pnx = toX(postX), pny = toY(postY);
   ctx.fillStyle = `rgba(16,185,129,${pulse2})`;
   ctx.shadowColor = `rgba(16,185,129,${0.3 * pulse2})`;
   ctx.shadowBlur = 10;
   ctx.beginPath();
   ctx.arc(pnx, pny, 4, 0, 2 * PI);
   ctx.fill();
   ctx.shadowBlur = 0;

   ctx.strokeStyle = 'rgba(255,255,255,0.08)';
   ctx.lineWidth = 0.5;
   ctx.setLineDash([3, 3]);
   ctx.beginPath();
   ctx.moveTo(nx, ny);
   ctx.lineTo(pnx, ny);
   ctx.lineTo(pnx, pny);
   ctx.stroke();
   ctx.setLineDash([]);

   ctx.fillStyle = 'rgba(16,185,129,0.3)';
   ctx.font = '7px monospace';
   ctx.textAlign = 'left';
   ctx.fillText('\u0394x=' + dx.toFixed(1), (nx + pnx) / 2, ny - 2);
   ctx.fillText('\u0394y=' + abs(postY - yReserve).toFixed(1), pnx + 3, (ny + pny) / 2);
  }

  ctx.fillStyle = 'rgba(255,255,255,0.2)';
  ctx.font = '7px monospace';
  ctx.textAlign = 'left';
  ctx.fillText('Reserve X', pad.l + 4, pad.t + 10);
 }, [xReserve, yReserve, result, dx, animFrame]);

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

const ImpactILCanvas: React.FC<{ result: ReturnType<typeof computeCPMM>; animFrame: number }> = ({ result, animFrame }) => {
 const canvasRef = useRef<HTMLCanvasElement>(null);
 const draw = useCallback(() => {
  const canvas = canvasRef.current;
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const W = canvas.width, H = canvas.height;
  const pad = { t: 16, b: 20, l: 44, r: 16 };
  const pw = W - pad.l - pad.r, ph = H - pad.t - pad.b;

  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = '#0a0b0d';
  ctx.fillRect(0, 0, W, H);

  const impactPts = result.impactPoints;
  const ilPts = result.ilPoints;
  const iMax = impactPts[impactPts.length - 1].size;
  const rMax = ilPts[ilPts.length - 1].r;

  let pctMax = 5;
  for (const p of impactPts) pctMax = max(pctMax, p.impact * 1.15);
  for (const p of ilPts) pctMax = max(pctMax, abs(p.il) * 1.15);

  const toXI = (s: number) => pad.l + (s / iMax) * pw;
  const toXR = (r: number) => pad.l + (r / rMax) * pw;
  const toY = (v: number) => pad.t + ph - (v / pctMax) * ph;

  ctx.strokeStyle = 'rgba(255,255,255,0.04)';
  ctx.lineWidth = 0.5;
  for (let i = 0; i <= 4; i++) {
   const y = pad.t + (i / 4) * ph;
   ctx.beginPath(); ctx.moveTo(pad.l, y); ctx.lineTo(pad.l + pw, y); ctx.stroke();
  }

  ctx.fillStyle = 'rgba(255,255,255,0.15)';
  ctx.font = '7px monospace';
  ctx.textAlign = 'right';
  for (let i = 0; i <= 4; i++) {
   ctx.fillText((i / 4 * pctMax).toFixed(1) + '%', pad.l - 4, pad.t + ph - (i / 4) * ph + 2);
  }
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(255,255,255,0.1)';
  ctx.font = '7px monospace';
  ctx.fillText('Trade Size (% of pool) / Price Ratio', pad.l + pw / 2, H - 3);

  ctx.strokeStyle = 'rgba(220,38,38,0.7)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (const p of impactPts) {
   const x = toXI(p.size), y = toY(p.impact);
   impactPts.indexOf(p) === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
  }
  ctx.stroke();
  ctx.fillStyle = 'rgba(220,38,38,0.05)';
  ctx.beginPath();
  ctx.moveTo(pad.l, pad.t + ph);
  for (const p of impactPts) ctx.lineTo(toXI(p.size), toY(p.impact));
  ctx.lineTo(pad.l + pw, pad.t + ph);
  ctx.closePath();
  ctx.fill();

  const ilPulse = 0.6 + 0.4 * sin(animFrame * 0.04);
  ctx.strokeStyle = `rgba(245,158,11,${ilPulse})`;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (const p of ilPts) {
   const x = toXR(p.r), y = toY(abs(p.il));
   ilPts.indexOf(p) === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
  }
  ctx.stroke();
  ctx.fillStyle = `rgba(245,158,11,0.04)`;
  ctx.beginPath();
  ctx.moveTo(pad.l, pad.t + ph);
  for (const p of ilPts) ctx.lineTo(toXR(p.r), toY(abs(p.il)));
  ctx.lineTo(pad.l + pw, pad.t + ph);
  ctx.closePath();
  ctx.fill();

  const cursorPulse = 0.5 + 0.5 * sin(animFrame * 0.06);
  const dxPct = (result.effPrice > 0 ? result.priceImpact * 100 : 0);
  ctx.fillStyle = `rgba(220,38,38,${cursorPulse})`;
  ctx.beginPath();
  ctx.arc(toXI(dxPct / 0.3 * 30), toY(dxPct), 3, 0, 2 * PI);
  ctx.fill();
  ctx.fillStyle = 'rgba(220,38,38,0.4)';
  ctx.setLineDash([2, 2]);
  ctx.beginPath();
  ctx.moveTo(toXI(dxPct / 0.3 * 30), pad.t);
  ctx.lineTo(toXI(dxPct / 0.3 * 30), pad.t + ph);
  ctx.stroke();
  ctx.setLineDash([]);

  const rCursor = (result.IL > 0 ? 1 + result.IL : 1);
  ctx.fillStyle = `rgba(245,158,11,${cursorPulse})`;
  ctx.beginPath();
  ctx.arc(toXR(rCursor), toY(abs(result.IL * 100)), 3, 0, 2 * PI);
  ctx.fill();

  ctx.fillStyle = 'rgba(255,255,255,0.15)';
  ctx.font = '7px monospace';
  ctx.textAlign = 'left';
  ctx.fillText('\u2014 Impact (Crimson) \u2014 IL (Amber)', pad.l + 4, pad.t + 8);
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
 symbol: string; value: number; min: number; max: number; step: number;
 decimals?: number; suffix?: string; onChange: (v: number) => void; desc?: string;
}> = ({ symbol, value, min, max, step, decimals = 3, suffix = '', onChange, desc }) => {
 const displayVal = decimals === 0 ? value.toString() : value.toFixed(decimals);
 return (
  <div className="space-y-1">
   <div className="flex items-center justify-between">
    <span className="font-mono text-xs text-white/60 uppercase tracking-wider">{symbol}</span>
    <span className="font-mono text-sm text-white">{displayVal}{suffix}</span>
   </div>
   {desc && <div className="font-mono text-[10px] text-white/40 leading-tight">{desc}</div>}
   <input type="range" min={min} max={max} step={step} value={value}
    onChange={e => onChange(parseFloat(e.target.value))}
    className="w-full h-1 appearance-none cursor-pointer"
    style={{ background: 'rgba(255,255,255,0.08)', outline: 'none' }}
   />
   <style>{'input[type=range]::-webkit-slider-thumb { -webkit-appearance: none; width: 10px; height: 10px; background: rgba(255,255,255,0.5); cursor: pointer; border: none; } input[type=range]::-moz-range-thumb { width: 10px; height: 10px; background: rgba(255,255,255,0.5); cursor: pointer; border: none; } input[type=range] { -webkit-appearance: none; appearance: none; }'}</style>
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

const FeeTier = [
 { label: '0.01% Stable', value: 0.0001 },
 { label: '0.05% Blue Chip', value: 0.0005 },
 { label: '0.30% Standard', value: 0.003 },
 { label: '1.00% Exotic', value: 0.01 },
];

export const CPMMWorkspace: React.FC<{ onBack?: () => void }> = ({ onBack }) => {
 const [xReserve, setXReserve] = useState(100);
 const [yReserve, setYReserve] = useState(100);
 const [fee, setFee] = useState(0.003);
 const [dx, setDx] = useState(10);
 const [priceShock, setPriceShock] = useState(1.5);
 const [animFrame, setAnimFrame] = useState(0);
 const [running, setRunning] = useState(false);
 const [dataMode, setDataMode] = useState<DataMode>('synthetic');
 const [symbol, setSymbol] = useState('');
  useAssetClassPreselect(setSymbol);
  const handleSnapshotReady = useCallback((snapshot: InstrumentSnapshot) => {
    setDataMode('live');
  }, []);

  const { data: candles, loading: candlesLoading } = useCandleData(symbol, { enabled: dataMode === 'live' });
 const { liveParams } = useModelData('CPMM', symbol, dataMode === 'live');

 const result = useMemo(() => {
  setRunning(true);
  const res = computeCPMM(xReserve, yReserve, fee, dx, priceShock);
  setRunning(false);
  return res;
 }, [xReserve, yReserve, fee, dx, priceShock]);

 useEffect(() => {
  let id: number;
  const loop = () => { setAnimFrame(f => f + 1); id = requestAnimationFrame(loop); };
  id = requestAnimationFrame(loop);
  return () => cancelAnimationFrame(id);
  }, []);

 useEffect(() => {
  if (dataMode === 'live') {
   if (liveParams.price != null) { /* CPMM: price feeds into reserves indirectly */ }
  }
 }, [dataMode, liveParams]);

  return (
  <div className="h-full w-full overflow-y-auto custom-scrollbar antialiased engine-workspace-wrapper" style={{ backgroundColor: '#0a0b0d' }}>
   <div className="max-w-7xl mx-auto px-4 sm:px-8 py-6 space-y-5">
    <div className="border border-white/5 p-4 flex items-center gap-4 flex-wrap">
     {onBack && (
      <button onClick={onBack}
       className="flex items-center gap-1.5 px-3 py-2 rounded-none text-sm font-bold uppercase tracking-wider text-white/40 hover:text-cyan-400 transition-all"
       style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)' }}>
       <ArrowLeft size={14} /> Back
      </button>
     )}
     <div className="w-11 h-11 rounded-none flex items-center justify-center text-lg font-bold"
      style={{
       background: 'linear-gradient(135deg, rgba(0,240,255,0.15), rgba(255,0,255,0.1))',
       border: '1px solid rgba(0,240,255,0.2)',
       boxShadow: "none",
       color: '#06b6d4',
      }}>
      CP
     </div>
     <div>
       <h1 className="text-xl font-bold text-white tracking-tight flex items-center gap-2 flex-wrap">
        Constant Product Market Maker (CPMM)
        <span className="text-xs bg-[#0a0b0d] border border-white/5 text-white/40 px-1.5 py-0.5 rounded uppercase tracking-widest font-mono" style={{ color: '#06b6d4', borderColor: 'rgba(0,240,255,0.15)' }}>
         x &middot; y = k
        </span>
       </h1>
       <div className="ml-auto">
        <InstrumentPicker symbol={symbol} onSymbolChange={setSymbol} loading={candlesLoading} onSnapshotReady={handleSnapshotReady} />
       </div>
      <p className="text-sm text-white/40">Uniswap v2-style automated market maker with hyperbolic bonding curve &amp; deterministic price discovery</p>
     </div>
     <div className="ml-auto hidden sm:flex items-center gap-3">
      <div className={`w-1.5 h-1.5 rounded-none ${running ? 'bg-yellow-400 animate-pulse' : 'bg-cyan-400'}`}
       style={{ boxShadow: "none" }} />
      <span className="text-[10px] font-mono text-white/40">LATENCY:</span>
      <span className="text-xs font-mono font-bold text-cyan-400">{result.latencyMs.toFixed(1)}ms</span>
     </div>
    </div>

    {/* PILLAR 1 — GOVERNING EQUATION FRAME (CAPM BLUEPRINT) */}
    <div className="w-full flex flex-col justify-center items-center py-6 border-b border-t border-white/5 bg-[#0a0b0d] mb-6">
      <span className="text-[10px] tracking-[0.2em] uppercase text-zinc-500 mb-3">
        Governing Equation — Framework Core
      </span>
      <div className="pillar1-classic-typeset">
      <div className="text-xs text-white/40 font-mono uppercase tracking-widest mb-4">
       Governing Equations &mdash; Constant Product AMM Invariant
      </div>
       <div className="space-y-3">
        <div className="pb-2 border-b border-white/5">
         <p className="text-xs text-cyan-400 font-mono uppercase tracking-wider mb-2">Constant Product Invariant &amp; Swap Execution</p>
          <div className="latex-scroll-container flex flex-wrap items-center justify-center gap-x-6 gap-y-2 px-4">
           <BlockMath math="x \\cdot y = k" />
           <BlockMath math="\\Delta y = \\frac{y \\cdot \\Delta x}{x + \\Delta x}" />
           <BlockMath math="\\text{price} = \\frac{y}{x}" />
          </div>
        </div>
        <div className="pb-2 border-b border-white/5">
         <p className="text-xs text-[#f43f5e] font-mono uppercase tracking-wider mb-2">Price Impact &amp; Effective Execution</p>
          <div className="latex-scroll-container flex flex-wrap items-center justify-center gap-x-6 gap-y-2 px-4">
           <BlockMath math="\\Delta y = \\frac{y \\cdot \\Delta x}{x + \\Delta x}" />
          </div>
        </div>
        <div>
         <p className="text-xs text-[#f59e0b] font-mono uppercase tracking-wider mb-2">Impermanent Loss</p>
          <div className="latex-scroll-container flex flex-wrap items-center justify-center gap-x-6 gap-y-2 px-4">
           <BlockMath math={`\\text{IL} = \\frac{2\\sqrt{r}}{1+r} - 1, \\quad r = \\frac{P_1}{P_0}`} />
          </div>
        </div>
       </div>
      </div>
    </div>

    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">

     <div className="lg:col-span-4 fluid-card bg-[#0a0b0d] border border-white/5 rounded-none p-5 space-y-4">
      <div className="text-xs text-white font-semibold uppercase tracking-wider flex items-center gap-2">
       <Settings2 size={14} className="text-cyan-400" />
       Pool Configuration &amp; Trade Parameters
      </div>

      <div className="pb-2 border-b border-white/5">
       <p className="text-[10px] text-white/40 font-bold uppercase tracking-wider font-mono mb-2">Token Reserve Vector [x, y]</p>
        <SliderInput symbol="x" value={xReserve} min={1} max={10000} step={1} decimals={0} onChange={setXReserve} desc="Quantity of Token X in pool" />
        <SliderInput symbol="y" value={yReserve} min={1} max={10000} step={1} decimals={0} onChange={setYReserve} desc="Quantity of Token Y in pool" />
       <div className="flex items-center justify-between text-[10px] font-mono mt-1">
        <span className="text-white/40">k = x&middot;y = </span>
        <span className="text-cyan-400 font-bold">{result.k.toFixed(0)}</span>
       </div>
      </div>

      <div>
       <p className="text-[10px] text-white/40 font-bold uppercase tracking-wider font-mono mb-2">Trade Execution</p>
        <SliderInput symbol="Δx" value={dx} min={0.01} max={xReserve * 0.5} step={0.1} decimals={1} onChange={setDx} desc="Tokens X swapped into pool" />
       <div className="flex items-center gap-2 mt-2">
        {FeeTier.map(f => (
         <button key={f.value} onClick={() => setFee(f.value)}
          className={`text-[9px] font-mono font-bold px-2 py-1.5 rounded transition-all ${
           abs(fee - f.value) < 1e-8
            ? 'text-white border'
            : 'text-white/40 border border-white/5 hover:border-white/5'
          }`}
          style={abs(fee - f.value) < 1e-8 ? {
           background: 'rgba(0,240,255,0.08)',
           borderColor: 'rgba(0,240,255,0.3)',
           color: '#06b6d4',
          } : {}}>
          {f.label}
         </button>
        ))}
       </div>
      </div>

      <div className="pb-2 border-b border-white/5/60">
       <p className="text-[10px] text-white/40 font-bold uppercase tracking-wider font-mono mb-2">External Market Scenario</p>
        <SliderInput symbol="r" value={priceShock} min={0.1} max={5.0} step={0.05} decimals={2} onChange={setPriceShock} desc="External oracle price decoupling multiplier" />
      </div>

      <div className="pt-1">
       <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5">
         <Zap size={10} className="text-cyan-400" />
         <span className="text-xs font-mono font-semibold text-cyan-400 uppercase tracking-wider">POOL STATUS</span>
        </div>
        <span className="text-[10px] font-mono text-emerald-400">
         {fee >= 0.003 ? 'STANDARD' : fee >= 0.0005 ? 'MID' : 'STABLE'} LIQUIDITY
        </span>
       </div>
      </div>
     </div>

     <div className="lg:col-span-4 fluid-card space-y-5">
      <div className="text-xs text-white font-semibold uppercase tracking-wider flex items-center gap-2">
       <DollarSign size={14} className="text-[#10b981]" />
       Execution Optimization &amp; Price Impact
      </div>

      <div className="grid grid-cols-2 gap-2">
       <MetricBlock label="Effective Price P<sub>eff</sub>" value={result.effPrice.toFixed(4)} color="#10b981"
        sub={'Actual execution rate'} />
       <MetricBlock label="Marginal Price P<sub>X</sub>" value={result.marginalPrice.toFixed(4)} color="#06b6d4"
        sub={'Instantaneous spot rate'} />
       <MetricBlock label="Total Price Impact" value={(result.priceImpact * 100).toFixed(2) + '%'} color="#f43f5e"
        sub={(result.priceImpact * 10000).toFixed(0) + ' bps slippage'} />
       <MetricBlock label="Protocol Fee" value={result.feePaid.toFixed(3) + ' X'} color="#8b5cf6"
        sub={(fee * 100).toFixed(2) + '% fee tier'} />
      </div>

      <div className="text-xs text-white font-semibold uppercase tracking-wider flex items-center gap-2 mt-2">
       <TrendingUp size={14} className="text-[#f59e0b]" />
       Pool Topology &amp; Value Extraction
      </div>

      <div className="grid grid-cols-2 gap-2">
       <MetricBlock label="Impermanent Loss" value={(result.IL * 100).toFixed(2) + '%'} color="#f59e0b"
        sub={'r = ' + priceShock.toFixed(2) + 'x divergence'} />
       <MetricBlock label="Arbitrage Profit" value={abs(result.arbProfit).toFixed(4) + ' Y'} color="#f43f5e"
        sub={'MEV extraction value'} />
       <MetricBlock label="Arbitrage Volume &Delta;x" value={result.arbDx.toFixed(2) + ' X'} color="#06b6d4"
        sub={'Rebalancing inflow'} />
       <MetricBlock label="Arbitrage Volume &Delta;y" value={abs(result.arbDy).toFixed(2) + ' Y'} color="#ff00ff"
        sub={'Rebalancing outflow'} />
      </div>

      <div className="text-xs text-white font-semibold uppercase tracking-wider flex items-center gap-2 mt-2">
       <Droplet size={14} className="text-[#3b82f6]" />
       Pool State Summary
      </div>

      <div className="grid grid-cols-3 gap-2">
       <MetricBlock label="Post-Trade X" value={result.postX.toFixed(1)} color="#06b6d4" sub={'Reserve after swap'} />
       <MetricBlock label="Post-Trade Y" value={result.postY.toFixed(1)} color="#ff00ff" sub={'Reserve after swap'} />
       <MetricBlock label="k Invariant" value={result.k.toFixed(0)} color="#10b981" sub={'Constant product'} />
      </div>

      <div className="bg-[#0a0b0d] border border-white/5 rounded-none p-3">
       <div className="flex items-center gap-1.5">
        <Shuffle size={10} className="text-[#f59e0b]" />
        <span className="text-[10px] font-mono text-white/40 uppercase tracking-wider">Net Proceeds Routing</span>
       </div>
       <div className="grid grid-cols-2 gap-2 mt-1">
        <div className="border border-white/5 rounded-none bg-[#0a0b0d] p-2">
         <p className="text-[9px] font-mono text-white/40 uppercase tracking-wider">You Pay</p>
         <p className="text-sm font-extrabold font-mono text-cyan-400">{dx.toFixed(2)} X</p>
        </div>
        <div className="border border-white/5 rounded-none bg-[#0a0b0d] p-2">
         <p className="text-[9px] font-mono text-white/40 uppercase tracking-wider">You Receive</p>
         <p className="text-sm font-extrabold font-mono text-[#10b981]">{result.dy.toFixed(4)} Y</p>
        </div>
       </div>
       <p className="text-[9px] text-white/40 font-mono mt-1 text-center">Fee retained: {result.feePaid.toFixed(4)} X &bull; {(fee * 100).toFixed(2)}% tier</p>
      </div>
     </div>

     <div className="lg:col-span-4 fluid-card bg-[#0a0b0d] border border-white/5 rounded-none p-5 space-y-4">
      <div className="flex items-center justify-between border-b border-white/5 pb-2">
       <div>
        <h2 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2">
         <Activity size={14} className="text-cyan-400" />
         Live Output Animation
        </h2>
        <p className="text-[10px] font-mono text-white/40 uppercase tracking-widest">Bonding Curve &bull; Impact &amp; IL Spectrum</p>
       </div>
      </div>

      <div className="bg-[#0a0b0d] border border-white/5 rounded-none p-1">
       <p className="text-[10px] font-mono text-white/40 mb-0.5 text-center">
        Hyperbolic Bonding Curve &mdash; x &middot; y = {result.k.toFixed(0)} &bull; P<sub>X</sub> = {result.marginalPrice.toFixed(4)}
       </p>
       <div style={{ height: 190 }}>
        <BondingCurveCanvas xReserve={xReserve} yReserve={yReserve} result={result} dx={dx} animFrame={animFrame} />
       </div>
      </div>

      <div className="bg-[#0a0b0d] border border-white/5 rounded-none p-1">
       <p className="text-[10px] font-mono text-white/40 mb-0.5 text-center">
        Price Impact &amp; Impermanent Loss &mdash; Crimson = Slippage &bull; Amber = IL
       </p>
       <div style={{ height: 170 }}>
        <ImpactILCanvas result={result} animFrame={animFrame} />
       </div>
      </div>

      <div className="text-xs font-mono text-white/40 bg-[#0a0b0d] p-3 rounded-none border border-white/5 leading-relaxed text-center">
       <span className="text-white/40 font-bold">Interactive Physics:</span> Increasing <span className="text-[#10b981] font-bold">&Delta;x</span> slides the Magenta node down the Neon Cyan curve; the Crimson impact spline rises exponentially. Raising <span className="text-[#f59e0b] font-bold">r</span> pushes the cursor along the Amber IL waveform.
      </div>
     </div>
    </div>
   </div>
   <style>{`.blink { animation: blinkWarning 1.2s ease-in-out infinite; } @keyframes blinkWarning { 0%, 100% { opacity: 1; } 50% { opacity: 0.4; } }`}</style>
  </div>
 );
};
