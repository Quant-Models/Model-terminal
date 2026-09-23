import React, { useState, useMemo, useRef, useEffect, useCallback } from 'react';
import { useAssetClassPreselect } from '../hooks/useAssetClassPreselect';
import { BlockMath } from './math/MathRenderer';
import { Activity, Settings2, DollarSign, TrendingUp, Zap, Droplet, Shuffle } from 'lucide-react';
import { InstrumentPicker } from './InstrumentPicker';
import type { InstrumentSnapshot } from '../lib/api';
import type { DataMode } from '../types/marketData';
import { useCandleData } from '../hooks/useCandleData';
import { useModelData } from '../hooks/useModelData';
import { AbstractModelLayout } from './AbstractModelLayout';
import { ParamSlider } from './ParamSlider';
import { useQuantModel } from '../hooks/useQuantModel';

const { exp, log, sqrt, abs, max, min, PI, pow, floor, round, sin } = Math;

function computeCPMM(xReserve: number, yReserve: number, fee: number, dx: number, priceShock: number) {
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
 for (let i = 0; i <= 60; i++) { const x = xMin + (i / 60) * (xMax - xMin); curvePoints.push({ x, y: k / x }); }
 const impactPoints: { size: number; impact: number }[] = [];
 for (let i = 0; i <= 50; i++) { const s = (i / 50) * 0.30; const tradDx = s * xReserve; const eDx = gamma * tradDx; const imp = 1 - (xReserve * gamma) / (xReserve + eDx); impactPoints.push({ size: s * 100, impact: imp * 100 }); }
 const ilPoints: { r: number; il: number }[] = [];
 for (let i = 0; i <= 60; i++) { const ri = 0.1 + (i / 60) * 4.9; ilPoints.push({ r: ri, il: ((2 * sqrt(ri)) / (1 + ri) - 1) * 100 }); }
 return { k, marginalPrice, gamma, dy, effPrice, priceImpact: max(priceImpact, 0), feePaid, postX, postY, IL, arbProfit, arbDx, arbDy, shockK, shockX, shockY, curvePoints, impactPoints, ilPoints };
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
  const xMinP = pts[0].x, xMaxP = pts[pts.length - 1].x;
  const xRange = max(xMaxP - xMinP, 0.01);
  let yMin = Infinity, yMax = 0;
  for (const p of pts) { yMin = min(yMin, p.y); yMax = max(yMax, p.y); }
  const yRange = max(yMax - yMin, 0.01);
  yMin = max(yMin - yRange * 0.08, 0);
  const toX = (x: number) => pad.l + ((x - xMinP) / xRange) * pw;
  const toY = (y: number) => pad.t + ph - ((y - yMin) / (yMax - yMin)) * ph;
  ctx.strokeStyle = 'rgba(255,255,255,0.04)'; ctx.lineWidth = 0.5;
  for (let i = 0; i <= 4; i++) { const y = pad.t + (i / 4) * ph; ctx.beginPath(); ctx.moveTo(pad.l, y); ctx.lineTo(pad.l + pw, y); ctx.stroke(); const x = pad.l + (i / 4) * pw; ctx.beginPath(); ctx.moveTo(x, pad.t); ctx.lineTo(x, pad.t + ph); ctx.stroke(); }
  ctx.fillStyle = 'rgba(0,240,255,0.06)'; ctx.beginPath(); ctx.moveTo(pad.l, pad.t + ph);
  for (const p of pts) ctx.lineTo(toX(p.x), toY(p.y));
  ctx.lineTo(pad.l + pw, pad.t + ph); ctx.closePath(); ctx.fill();
  const pulse = 0.6 + 0.4 * sin(animFrame * 0.03);
  ctx.strokeStyle = `rgba(0,240,255,${pulse})`; ctx.lineWidth = 2; ctx.shadowColor = `rgba(0,240,255,${0.2 * pulse})`; ctx.shadowBlur = 6;
  ctx.beginPath(); for (const p of pts) { const x = toX(p.x), y = toY(p.y); pts.indexOf(p) === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y); } ctx.stroke(); ctx.shadowBlur = 0;
  const nx = toX(xReserve), ny = toY(yReserve);
  const pulse2 = 0.7 + 0.3 * sin(animFrame * 0.05);
  ctx.fillStyle = `rgba(255,0,255,${pulse2})`; ctx.shadowColor = `rgba(255,0,255,${0.4 * pulse2})`; ctx.shadowBlur = 14;
  ctx.beginPath(); ctx.arc(nx, ny, 5, 0, 2 * PI); ctx.fill(); ctx.shadowBlur = 0;
  if (dx > 0) { const postXp = result.postX, postYp = result.postY; const pnx = toX(postXp), pny = toY(postYp); ctx.fillStyle = `rgba(16,185,129,${pulse2})`; ctx.shadowColor = `rgba(16,185,129,${0.3 * pulse2})`; ctx.shadowBlur = 10; ctx.beginPath(); ctx.arc(pnx, pny, 4, 0, 2 * PI); ctx.fill(); ctx.shadowBlur = 0; ctx.strokeStyle = 'rgba(255,255,255,0.08)'; ctx.lineWidth = 0.5; ctx.setLineDash([3, 3]); ctx.beginPath(); ctx.moveTo(nx, ny); ctx.lineTo(pnx, ny); ctx.lineTo(pnx, pny); ctx.stroke(); ctx.setLineDash([]); ctx.fillStyle = 'rgba(16,185,129,0.3)'; ctx.font = '7px monospace'; ctx.textAlign = 'left'; ctx.fillText('\u0394x=' + dx.toFixed(1), (nx + pnx) / 2, ny - 2); ctx.fillText('\u0394y=' + abs(postYp - yReserve).toFixed(1), pnx + 3, (ny + pny) / 2); }
  ctx.fillStyle = 'rgba(255,255,255,0.2)'; ctx.font = '7px monospace'; ctx.textAlign = 'left'; ctx.fillText('Reserve X', pad.l + 4, pad.t + 10);
 }, [xReserve, yReserve, result, dx, animFrame]);
 useEffect(() => { const canvas = canvasRef.current; if (canvas) { canvas.width = canvas.clientWidth * window.devicePixelRatio; canvas.height = canvas.clientHeight * window.devicePixelRatio; const ctx = canvas.getContext('2d'); if (ctx) ctx.scale(window.devicePixelRatio, window.devicePixelRatio); } }, []);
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
  ctx.fillStyle = '#0a0b0d'; ctx.fillRect(0, 0, W, H);
  const impactPts = result.impactPoints; const ilPts = result.ilPoints;
  const iMax = impactPts[impactPts.length - 1].size; const rMax = ilPts[ilPts.length - 1].r;
  let pctMax = 5;
  for (const p of impactPts) pctMax = max(pctMax, p.impact * 1.15);
  for (const p of ilPts) pctMax = max(pctMax, abs(p.il) * 1.15);
  const toXI = (s: number) => pad.l + (s / iMax) * pw;
  const toXR = (r: number) => pad.l + (r / rMax) * pw;
  const toY = (v: number) => pad.t + ph - (v / pctMax) * ph;
  ctx.strokeStyle = 'rgba(255,255,255,0.04)'; ctx.lineWidth = 0.5;
  for (let i = 0; i <= 4; i++) { const y = pad.t + (i / 4) * ph; ctx.beginPath(); ctx.moveTo(pad.l, y); ctx.lineTo(pad.l + pw, y); ctx.stroke(); }
  ctx.fillStyle = 'rgba(255,255,255,0.15)'; ctx.font = '7px monospace'; ctx.textAlign = 'right';
  for (let i = 0; i <= 4; i++) { ctx.fillText((i / 4 * pctMax).toFixed(1) + '%', pad.l - 4, pad.t + ph - (i / 4) * ph + 2); }
  ctx.textAlign = 'center'; ctx.fillStyle = 'rgba(255,255,255,0.1)'; ctx.font = '7px monospace';
  ctx.fillText('Trade Size (% of pool) / Price Ratio', pad.l + pw / 2, H - 3);
  ctx.strokeStyle = 'rgba(220,38,38,0.7)'; ctx.lineWidth = 1.5; ctx.beginPath();
  for (const p of impactPts) { const x = toXI(p.size), y = toY(p.impact); impactPts.indexOf(p) === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y); }
  ctx.stroke(); ctx.fillStyle = 'rgba(220,38,38,0.05)'; ctx.beginPath(); ctx.moveTo(pad.l, pad.t + ph);
  for (const p of impactPts) ctx.lineTo(toXI(p.size), toY(p.impact));
  ctx.lineTo(pad.l + pw, pad.t + ph); ctx.closePath(); ctx.fill();
  const ilPulse = 0.6 + 0.4 * sin(animFrame * 0.04);
  ctx.strokeStyle = `rgba(245,158,11,${ilPulse})`; ctx.lineWidth = 1.5; ctx.beginPath();
  for (const p of ilPts) { const x = toXR(p.r), y = toY(abs(p.il)); ilPts.indexOf(p) === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y); }
  ctx.stroke(); ctx.fillStyle = `rgba(245,158,11,0.04)`; ctx.beginPath(); ctx.moveTo(pad.l, pad.t + ph);
  for (const p of ilPts) ctx.lineTo(toXR(p.r), toY(abs(p.il)));
  ctx.lineTo(pad.l + pw, pad.t + ph); ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.15)'; ctx.font = '7px monospace'; ctx.textAlign = 'left';
  ctx.fillText('\u2014 Impact (Crimson) \u2014 IL (Amber)', pad.l + 4, pad.t + 8);
 }, [result, animFrame]);
 useEffect(() => { const canvas = canvasRef.current; if (canvas) { canvas.width = canvas.clientWidth * window.devicePixelRatio; canvas.height = canvas.clientHeight * window.devicePixelRatio; const ctx = canvas.getContext('2d'); if (ctx) ctx.scale(window.devicePixelRatio, window.devicePixelRatio); } }, []);
 useEffect(() => { draw(); }, [draw, animFrame]);
 return <canvas ref={canvasRef} className="w-full h-full rounded" style={{ background: '#0a0b0d' }} />;
};

const MetricBlock: React.FC<{ label: string; value: string; color?: string; sub?: string }> = ({ label, value, color = '#10b981', sub }) => (
 <div className="bg-[#0a0b0d] border border-white/5 rounded-none p-3 text-center">
  <p className="text-[10px] text-white/40 font-mono uppercase tracking-wider mb-1">{label}</p>
  <p className="text-lg font-extrabold font-mono tracking-tight" style={{ color, textShadow: `0 0 20px ${color}33` }}>{value}</p>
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
 const [animFrame, setAnimFrame] = useState(0);
 const [dataMode, setDataMode] = useState<DataMode>('synthetic');
 const [symbol, setSymbol] = useState('');
 useAssetClassPreselect(setSymbol);

 const compute = useCallback((p: Record<string, number>) => {
  const res = computeCPMM(p.xReserve, p.yReserve, p.fee, p.dx, p.priceShock);
  return {
   outputs: {
    effPrice: { label: 'Effective Price', value: res.effPrice.toFixed(4), color: 'text-emerald-400' },
    marginalPrice: { label: 'Marginal Price', value: res.marginalPrice.toFixed(4), color: 'text-cyan-400' },
    priceImpact: { label: 'Price Impact', value: (res.priceImpact * 100).toFixed(2) + '%', color: 'text-rose-400' },
    IL: { label: 'Impermanent Loss', value: (res.IL * 100).toFixed(2) + '%', color: 'text-amber-400' },
   },
   status: 'nominal' as const,
   errors: [],
   warnings: [],
   ...res,
  };
 }, []);

 const { params, result, wrapParamChange } = useQuantModel({
  modelId: 'CPMM',
  defaultParams: { xReserve: 100, yReserve: 100, fee: 0.003, dx: 10, priceShock: 1.5 },
  compute,
 });

 const handleSnapshotReady = useCallback((snapshot: InstrumentSnapshot) => { setDataMode('live'); }, []);
 const { data: candles, loading: candlesLoading } = useCandleData(symbol, { enabled: dataMode === 'live' });

 useEffect(() => {
  let id: number;
  const loop = () => { setAnimFrame(f => f + 1); id = requestAnimationFrame(loop); };
  id = requestAnimationFrame(loop);
  return () => cancelAnimationFrame(id);
 }, []);

 const parameterControls = (
  <div className="space-y-4">
   <ParamSlider modelId="CPMM" symbol="x" value={params.xReserve} min={1} max={10000} step={1} decimals={0}
    subtext="Quantity of Token X in pool" onChange={wrapParamChange('xReserve')} />
   <ParamSlider modelId="CPMM" symbol="y" value={params.yReserve} min={1} max={10000} step={1} decimals={0}
    subtext="Quantity of Token Y in pool" onChange={wrapParamChange('yReserve')} />
   <div className="flex items-center justify-between text-[10px] font-mono">
    <span className="text-white/40">k = x·y = </span>
    <span className="text-cyan-400 font-bold">{result.k.toFixed(0)}</span>
   </div>
   <ParamSlider modelId="CPMM" symbol="Δx" value={params.dx} min={0.01} max={params.xReserve * 0.5} step={0.1} decimals={1}
    subtext="Tokens X swapped into pool" onChange={wrapParamChange('dx')} />
   <div className="flex items-center gap-2">
    {FeeTier.map(f => (
     <button key={f.value} onClick={() => wrapParamChange('fee')(f.value)}
      className={`text-[9px] font-mono font-bold px-2 py-1.5 rounded transition-all ${
       abs(params.fee - f.value) < 1e-8 ? 'text-white border' : 'text-white/40 border border-white/5 hover:border-white/5'
      }`}
      style={abs(params.fee - f.value) < 1e-8 ? { background: 'rgba(0,240,255,0.08)', borderColor: 'rgba(0,240,255,0.3)', color: '#06b6d4' } : {}}>
      {f.label}
     </button>
    ))}
   </div>
   <ParamSlider modelId="CPMM" symbol="r" value={params.priceShock} min={0.1} max={5.0} step={0.05} decimals={2}
    subtext="External oracle price decoupling multiplier" onChange={wrapParamChange('priceShock')} />
  </div>
 );

 const governingEquation = (
  <div className="pillar1-classic-typeset">
   <div className="space-y-3">
    <div className="pb-2 border-b border-white/5">
     <p className="text-xs text-cyan-400 font-mono uppercase tracking-wider mb-2">Constant Product Invariant & Swap Execution</p>
     <div className="latex-scroll-container flex flex-wrap items-center justify-center gap-x-6 gap-y-2 px-4">
      <BlockMath math="x \\cdot y = k" />
      <BlockMath math="\\Delta y = \\frac{y \\cdot \\Delta x}{x + \\Delta x}" />
      <BlockMath math="\\text{price} = \\frac{y}{x}" />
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
 );

 const outputPanel = (
  <div className="space-y-4">
   <div className="grid grid-cols-2 gap-2">
    <MetricBlock label="Effective Price P_eff" value={result.effPrice.toFixed(4)} color="#10b981" sub="Actual execution rate" />
    <MetricBlock label="Marginal Price P_X" value={result.marginalPrice.toFixed(4)} color="#06b6d4" sub="Instantaneous spot rate" />
    <MetricBlock label="Total Price Impact" value={(result.priceImpact * 100).toFixed(2) + '%'} color="#f43f5e" sub={(result.priceImpact * 10000).toFixed(0) + ' bps slippage'} />
    <MetricBlock label="Protocol Fee" value={result.feePaid.toFixed(3) + ' X'} color="#8b5cf6" sub={(params.fee * 100).toFixed(2) + '% fee tier'} />
   </div>
   <div className="grid grid-cols-2 gap-2">
    <MetricBlock label="Impermanent Loss" value={(result.IL * 100).toFixed(2) + '%'} color="#f59e0b" sub={'r = ' + params.priceShock.toFixed(2) + 'x divergence'} />
    <MetricBlock label="Arbitrage Profit" value={abs(result.arbProfit).toFixed(4) + ' Y'} color="#f43f5e" sub="MEV extraction value" />
    <MetricBlock label="Post-Trade X" value={result.postX.toFixed(1)} color="#06b6d4" sub="Reserve after swap" />
    <MetricBlock label="Post-Trade Y" value={result.postY.toFixed(1)} color="#ff00ff" sub="Reserve after swap" />
   </div>
   <div className="bg-[#0a0b0d] border border-white/5 rounded-none p-3">
    <div className="flex items-center gap-1.5">
     <Shuffle size={10} className="text-[#f59e0b]" />
     <span className="text-[10px] font-mono text-white/40 uppercase tracking-wider">Net Proceeds Routing</span>
    </div>
    <div className="grid grid-cols-2 gap-2 mt-1">
     <div className="border border-white/5 rounded-none bg-[#0a0b0d] p-2">
      <p className="text-[9px] font-mono text-white/40 uppercase tracking-wider">You Pay</p>
      <p className="text-sm font-extrabold font-mono text-cyan-400">{params.dx.toFixed(2)} X</p>
     </div>
     <div className="border border-white/5 rounded-none bg-[#0a0b0d] p-2">
      <p className="text-[9px] font-mono text-white/40 uppercase tracking-wider">You Receive</p>
      <p className="text-sm font-extrabold font-mono text-[#10b981]">{result.dy.toFixed(4)} Y</p>
     </div>
    </div>
    <p className="text-[9px] text-white/40 font-mono mt-1 text-center">Fee retained: {result.feePaid.toFixed(4)} X · {(params.fee * 100).toFixed(2)}% tier</p>
   </div>
  </div>
 );

 const chartSection = (
  <div className="space-y-3">
   <div className="bg-[#0a0b0d] border border-white/5 rounded-none p-1">
    <p className="text-[10px] font-mono text-white/40 mb-0.5 text-center">
     Hyperbolic Bonding Curve — x · y = {result.k.toFixed(0)} · P_X = {result.marginalPrice.toFixed(4)}
    </p>
    <div style={{ height: 190 }}>
     <BondingCurveCanvas xReserve={params.xReserve} yReserve={params.yReserve} result={result as unknown as ReturnType<typeof computeCPMM>} dx={params.dx} animFrame={animFrame} />
    </div>
   </div>
   <div className="bg-[#0a0b0d] border border-white/5 rounded-none p-1">
    <p className="text-[10px] font-mono text-white/40 mb-0.5 text-center">
     Price Impact & Impermanent Loss — Crimson = Slippage · Amber = IL
    </p>
    <div style={{ height: 170 }}>
     <ImpactILCanvas result={result as unknown as ReturnType<typeof computeCPMM>} animFrame={animFrame} />
    </div>
   </div>
   <div className="text-xs font-mono text-white/40 bg-[#0a0b0d] p-3 rounded-none border border-white/5 leading-relaxed text-center">
    <span className="text-white/40 font-bold">Interactive Physics:</span> Increasing <span className="text-[#10b981] font-bold">Δx</span> slides the Magenta node down the Neon Cyan curve; the Crimson impact spline rises exponentially.
   </div>
  </div>
 );

 return (
  <AbstractModelLayout
   title="Constant Product Market Maker"
   description="Uniswap v2-style AMM with hyperbolic bonding curve & deterministic price discovery"
   icon="CP"
   onBack={onBack}
   modelId="CPMM"
   parameterControls={parameterControls}
   governingEquation={governingEquation}
   outputPanel={outputPanel}
   chartSection={chartSection}
   chartHeader={<Activity size={14} className="text-cyan-400" />}
   status={result.status}
   errors={result.errors}
   warnings={result.warnings}
   headerExtra={<InstrumentPicker symbol={symbol} onSymbolChange={setSymbol} loading={candlesLoading} onSnapshotReady={handleSnapshotReady} />}
  />
 );
};
