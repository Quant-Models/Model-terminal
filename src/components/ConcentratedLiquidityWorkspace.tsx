import React, { useState, useMemo, useRef, useEffect, useCallback } from 'react';
import { useAssetClassPreselect } from '../hooks/useAssetClassPreselect';
import { BlockMath, InlineMath } from './math/MathRenderer';
import { ArrowLeft, Activity, Settings2, DollarSign, Sigma, TrendingUp, BarChart3, Zap, Percent, Droplet, Shuffle, GanttChartSquare } from 'lucide-react';
import { InstrumentPicker } from './InstrumentPicker';
import type { InstrumentSnapshot } from '../lib/api';
import type { DataMode } from '../types/marketData';
import { useCandleData } from '../hooks/useCandleData';
import { useModelData } from '../hooks/useModelData';
import { candlesToVolatility, candlesToReturns } from '../lib/dataAdapters';

const { exp, log, sqrt, abs, max, min, PI, pow, floor, round, sin: sFn } = Math;

function computeConcentratedLiquidity(
 priceLower: number, priceUpper: number, currentPrice: number,
 capital: number, fee: number
) {
 const t0 = performance.now();
 const valid = priceLower < priceUpper && currentPrice > 0 && capital > 0;
 if (!valid) {
  return {
   L: 0, CE: 0, xReal: 0, yReal: 0, xFraction: 0, yFraction: 0,
   inRange: false, feeYieldAnnual: 0, outOfRange7d: 0, outOfRange30d: 0, outOfRange90d: 0,
   tickCurrent: 0, tickLower: 0, tickUpper: 0, tickSpacing: 0,
   liquidityBins: [] as { tick: number; L: number }[],
   assetCurve: [] as { price: number; xPct: number; yPct: number }[],
   latencyMs: 0,
  };
 }

 const Pa = priceLower, Pb = priceUpper, P = currentPrice;
 const tickSpacing = fee <= 0.0001 ? 1 : fee <= 0.0005 ? 10 : fee <= 0.003 ? 60 : 200;
 const tickCurrent = round(log(P) / log(1.0001));
 const tickLower = floor(log(Pa) / log(1.0001) / tickSpacing) * tickSpacing;
 const tickUpper = ceil(log(Pb) / log(1.0001) / tickSpacing) * tickSpacing;

 const deltaP = Pb - Pa;
 const CE = 1 / (1 - pow(Pa / Pb, 1 / 4));

 const inRange = P >= Pa && P <= Pb;
 let L: number;
 if (inRange) {
  L = capital / ((sqrt(P) - sqrt(Pa)) * sqrt(Pb) / (sqrt(Pb) - sqrt(P)) + (sqrt(P) - sqrt(Pa)));
  L = sqrt(L * capital);
 } else if (P < Pa) {
  L = capital / (1 / sqrt(Pa) - 1 / sqrt(Pb));
 } else {
  L = capital / (sqrt(Pb) - sqrt(Pa));
 }

 const sp = sqrt(P), spa = sqrt(Pa), spb = sqrt(Pb);
 const xReal = inRange ? L * (1 / sp - 1 / spb) : (P < Pa ? capital / P : 0);
 const yReal = inRange ? L * (sp - spa) : (P > Pb ? capital : 0);
 const totalVal = xReal * P + yReal;
 const xFraction = totalVal > 0 ? xReal * P / totalVal : (P < Pa ? 1 : 0);
 const yFraction = totalVal > 0 ? yReal / totalVal : (P > Pb ? 1 : 0);

 const annualVolumeToLiquidity = 5.0;
 const feeYieldAnnual = fee * annualVolumeToLiquidity * 100;

 const sigmaDaily = 0.02;
 const daysArr = [7, 30, 90];
 const outOfRange = daysArr.map(d => {
  const drift = 0;
  const probBelow = normCdf((log(Pa / P) - drift * d) / (sigmaDaily * sqrt(d)));
  const probAbove = 1 - normCdf((log(Pb / P) - drift * d) / (sigmaDaily * sqrt(d)));
  return (probBelow + probAbove) * 100;
 });

 const liquidityBins: { tick: number; L: number }[] = [];
 const nBins = 40;
 const tickMin = tickLower - 20 * tickSpacing;
 const tickMax = tickUpper + 20 * tickSpacing;
 for (let i = 0; i <= nBins; i++) {
  const t = round(tickMin + (i / nBins) * (tickMax - tickMin));
  const p = pow(1.0001, t);
  const inPos = p >= Pa && p <= Pb;
  const globalL = 50000 + 30000 * sFn(t * 0.1) + 20000 * sFn(t * 0.05 + 1);
  const localL = inPos ? L : 0;
  liquidityBins.push({ tick: t, L: globalL + localL * 0.05 });
 }

 const assetCurve: { price: number; xPct: number; yPct: number }[] = [];
 const pMin = Pa * 0.5, pMax = Pb * 1.5;
 for (let i = 0; i <= 60; i++) {
  const p = pMin + (i / 60) * (pMax - pMin);
  const s = sqrt(p);
  const x = L * max(1 / s - 1 / spb, 0);
  const y = L * max(s - spa, 0);
  const v = x * p + y;
  const xPct = v > 0 ? x * p / v * 100 : (p <= Pa ? 100 : 0);
  const yPct = v > 0 ? y / v * 100 : (p >= Pb ? 100 : 0);
  assetCurve.push({ price: p, xPct, yPct });
 }

 const latencyMs = performance.now() - t0;
 return {
  L, CE, xReal, yReal, xFraction, yFraction,
  inRange, feeYieldAnnual,
  outOfRange7d: outOfRange[0], outOfRange30d: outOfRange[1], outOfRange90d: outOfRange[2],
  tickCurrent, tickLower, tickUpper, tickSpacing,
  liquidityBins, assetCurve, latencyMs,
 };
}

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
function ceil(x: number): number { return Math.ceil(x); }

const LiquidityHistogramCanvas: React.FC<{
 result: ReturnType<typeof computeConcentratedLiquidity>;
 priceLower: number; priceUpper: number; currentPrice: number; animFrame: number;
}> = ({ result, priceLower, priceUpper, currentPrice, animFrame }) => {
 const canvasRef = useRef<HTMLCanvasElement>(null);
 const draw = useCallback(() => {
  const canvas = canvasRef.current;
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const W = canvas.width, H = canvas.height;
  const pad = { t: 20, b: 24, l: 10, r: 10 };
  const pw = W - pad.l - pad.r, ph = H - pad.t - pad.b;

  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = '#0a0b0d';
  ctx.fillRect(0, 0, W, H);

  const bins = result.liquidityBins;
  const tMin = bins[0].tick, tMax = bins[bins.length - 1].tick;
  const tRange = max(tMax - tMin, 1);
  let lMax = 0;
  for (const b of bins) lMax = max(lMax, b.L);
  lMax *= 1.12;

  const toX = (t: number) => pad.l + ((t - tMin) / tRange) * pw;
  const toY = (v: number) => pad.t + ph - (v / lMax) * ph;

  ctx.strokeStyle = 'rgba(255,255,255,0.03)';
  ctx.lineWidth = 0.5;
  for (let i = 0; i <= 4; i++) {
   const y = pad.t + (i / 4) * ph;
   ctx.beginPath(); ctx.moveTo(pad.l, y); ctx.lineTo(pad.l + pw, y); ctx.stroke();
  }

  const barW = max(pw / bins.length - 0.5, 0.5);
  for (let i = 0; i < bins.length; i++) {
   const x = toX(bins[i].tick) + 0.25;
   const h = toY(bins[i].L);
   const inPos = pow(1.0001, bins[i].tick) >= priceLower && pow(1.0001, bins[i].tick) <= priceUpper;
   ctx.fillStyle = inPos
    ? `rgba(139,92,246,${0.3 + 0.15 * sFn(animFrame * 0.05 + i * 0.3)})`
    : 'rgba(0,240,255,0.12)';
   ctx.fillRect(x, toY(bins[i].L), barW, ph - toY(bins[i].L) + pad.t);
  }

  ctx.strokeStyle = 'rgba(139,92,246,0.5)';
  ctx.lineWidth = 1.5;
  const paX = toX(round(log(priceLower) / log(1.0001)));
  const pbX = toX(round(log(priceUpper) / log(1.0001)));
  ctx.strokeRect(paX, pad.t, pbX - paX, ph);

  ctx.fillStyle = 'rgba(139,92,246,0.08)';
  ctx.fillRect(paX, pad.t, pbX - paX, ph);

  const pulse = 0.6 + 0.4 * sFn(animFrame * 0.05);
  const pcX = toX(round(log(currentPrice) / log(1.0001)));
  ctx.strokeStyle = `rgba(16,185,129,${pulse})`;
  ctx.lineWidth = 2.5;
  ctx.shadowColor = `rgba(16,185,129,${0.3 * pulse})`;
  ctx.shadowBlur = 8;
  ctx.beginPath();
  ctx.moveTo(pcX, pad.t);
  ctx.lineTo(pcX, pad.t + ph);
  ctx.stroke();
  ctx.shadowBlur = 0;

  ctx.fillStyle = 'rgba(255,255,255,0.2)';
  ctx.font = '7px monospace';
  ctx.textAlign = 'left';
  ctx.fillText('Tick Price', pad.l + 4, H - 4);
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.fillText('Global Liquidity (L) | \u25A0 Position range', pad.l + 4, pad.t + 8);
 }, [result, priceLower, priceUpper, currentPrice, animFrame]);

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

const AssetCurveCanvas: React.FC<{
 result: ReturnType<typeof computeConcentratedLiquidity>;
 currentPrice: number; animFrame: number;
}> = ({ result, currentPrice, animFrame }) => {
 const canvasRef = useRef<HTMLCanvasElement>(null);
 const draw = useCallback(() => {
  const canvas = canvasRef.current;
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const W = canvas.width, H = canvas.height;
  const pad = { t: 14, b: 20, l: 44, r: 10 };
  const pw = W - pad.l - pad.r, ph = H - pad.t - pad.b;

  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = '#0a0b0d';
  ctx.fillRect(0, 0, W, H);

  const pts = result.assetCurve;
  const pMin = pts[0].price, pMax = pts[pts.length - 1].price;
  const pRange = max(pMax - pMin, 0.01);

  const toX = (p: number) => pad.l + ((p - pMin) / pRange) * pw;
  const toY = (v: number) => pad.t + ph - (v / 100) * ph;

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
   ctx.fillText((i * 25) + '%', pad.l - 4, pad.t + ph - (i / 4) * ph + 2);
  }
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(255,255,255,0.1)';
  ctx.font = '7px monospace';
  ctx.fillText('Price', pad.l + pw / 2, H - 3);

  ctx.beginPath();
  ctx.moveTo(pad.l, pad.t + ph);
  for (const p of pts) ctx.lineTo(toX(p.price), toY(p.xPct));
  ctx.lineTo(pad.l + pw, pad.t + ph);
  ctx.closePath();
  ctx.fillStyle = 'rgba(0,240,255,0.15)';
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(pad.l, pad.t + ph);
  for (const p of pts) ctx.lineTo(toX(p.price), toY(100 - p.yPct));
  ctx.lineTo(pad.l + pw, pad.t + ph);
  ctx.closePath();
  ctx.fillStyle = 'rgba(245,158,11,0.15)';
  ctx.fill();

  ctx.strokeStyle = 'rgba(0,240,255,0.6)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (const p of pts) {
   const x = toX(p.price), y = toY(p.xPct);
   pts.indexOf(p) === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
  }
  ctx.stroke();

  ctx.strokeStyle = 'rgba(245,158,11,0.6)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (const p of pts) {
   const x = toX(p.price), y = toY(100 - p.yPct);
   pts.indexOf(p) === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
  }
  ctx.stroke();

  const cpX = toX(currentPrice);
  const pulse = 0.6 + 0.4 * sFn(animFrame * 0.05);
  ctx.strokeStyle = `rgba(16,185,129,${pulse})`;
  ctx.lineWidth = 2;
  ctx.setLineDash([4, 3]);
  ctx.beginPath();
  ctx.moveTo(cpX, pad.t);
  ctx.lineTo(cpX, pad.t + ph);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.fillStyle = 'rgba(255,255,255,0.15)';
  ctx.font = '7px monospace';
  ctx.textAlign = 'left';
  ctx.fillText('Token X (Cyan) Token Y (Amber)', pad.l + 4, pad.t + 8);
 }, [result, currentPrice, animFrame]);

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

const FeePresets = [
 { label: '0.01% Stable', value: 0.0001, spacing: 1 },
 { label: '0.05% Blue Chip', value: 0.0005, spacing: 10 },
 { label: '0.30% Standard', value: 0.003, spacing: 60 },
 { label: '1.00% Exotic', value: 0.01, spacing: 200 },
];

export const ConcentratedLiquidityWorkspace: React.FC<{ onBack?: () => void }> = ({ onBack }) => {
 const [priceLower, setPriceLower] = useState(0.80);
 const [priceUpper, setPriceUpper] = useState(1.20);
 const [currentPrice, setCurrentPrice] = useState(1.00);
 const [capital, setCapital] = useState(10000);
 const [fee, setFee] = useState(0.003);
 const [animFrame, setAnimFrame] = useState(0);
 const [running, setRunning] = useState(false);
 const [dataMode, setDataMode] = useState<DataMode>('synthetic');
 const [symbol, setSymbol] = useState('');
  useAssetClassPreselect(setSymbol);
  const handleSnapshotReady = useCallback((snapshot: InstrumentSnapshot) => {
    setDataMode('live');
  }, []);

  const { data: candles, loading: candlesLoading } = useCandleData(symbol, { enabled: dataMode === 'live' });
 const { liveParams } = useModelData('CONCENTRATED_LIQUIDITY', symbol, dataMode === 'live');

 const result = useMemo(() => {
  setRunning(true);
  const res = computeConcentratedLiquidity(priceLower, priceUpper, currentPrice, capital, fee);
  setRunning(false);
  return res;
 }, [priceLower, priceUpper, currentPrice, capital, fee]);

 useEffect(() => {
  let id: number;
  const loop = () => { setAnimFrame(f => f + 1); id = requestAnimationFrame(loop); };
  id = requestAnimationFrame(loop);
  return () => cancelAnimationFrame(id);
  }, []);

 useEffect(() => {
  if (dataMode === 'live') {
   if (liveParams.price != null) { setCurrentPrice(liveParams.price); }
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
       background: 'linear-gradient(135deg, rgba(139,92,246,0.15), rgba(0,240,255,0.1))',
       border: '1px solid rgba(139,92,246,0.2)',
       boxShadow: "none",
       color: '#8b5cf6',
      }}>
      CL
     </div>
     <div>
       <h1 className="text-xl font-bold text-white tracking-tight flex items-center gap-2 flex-wrap">
        Concentrated Liquidity Density Model
        <span className="text-xs bg-[#0a0b0d] border border-white/5 text-white/40 px-1.5 py-0.5 rounded uppercase tracking-widest font-mono" style={{ color: '#8b5cf6', borderColor: 'rgba(139,92,246,0.15)' }}>
         UNISWAP v3 CAPITAL EFFICIENCY
        </span>
       </h1>
       <div className="ml-auto">
        <InstrumentPicker symbol={symbol} onSymbolChange={setSymbol} loading={candlesLoading} onSnapshotReady={handleSnapshotReady} />
       </div>
      <p className="text-sm text-white/40">Non-uniform liquidity deployment bounded by custom price ranges with virtual reserve optimization</p>
     </div>
     <div className="ml-auto hidden sm:flex items-center gap-3">
      <div className={`w-1.5 h-1.5 rounded-none ${running ? 'bg-yellow-400 animate-pulse' : 'bg-[#8b5cf6]'}`}
       style={{ boxShadow: "none" }} />
      <span className="text-[10px] font-mono text-white/40">LATENCY:</span>
      <span className="text-xs font-mono font-bold text-[#8b5cf6]">{result.latencyMs.toFixed(1)}ms</span>
     </div>
    </div>

    {/* PILLAR 1 — GOVERNING EQUATION FRAME (CAPM BLUEPRINT) */}
    <div className="w-full flex flex-col justify-center items-center py-6 border-b border-t border-white/5 bg-[#0a0b0d] mb-6">
      <span className="text-[10px] tracking-[0.2em] uppercase text-zinc-500 mb-3">
        Governing Equation — Framework Core
      </span>
      <div className="pillar1-classic-typeset">
      <div className="text-xs text-white/40 font-mono uppercase tracking-widest mb-4">
       Governing Equations &mdash; Concentrated Liquidity (Uniswap v3)
      </div>
       <div className="space-y-3">
        <div className="pb-2 border-b border-white/5">
         <p className="text-xs text-[#8b5cf6] font-mono uppercase tracking-wider mb-2">Virtual Reserves within Bounded Range [P<sub>a</sub>, P<sub>b</sub>]</p>
          <div className="latex-scroll-container flex flex-wrap items-center justify-center gap-x-6 gap-y-2 px-4">
           <BlockMath math="L = \\frac{\\Delta y}{\\sqrt{p_u} - \\sqrt{p_l}}" />
           <BlockMath math="V_0 = \\frac{L}{\\sqrt{p_0}}" />
           <BlockMath math="V_1 = \\frac{L}{\\sqrt{p_1}}" />
          </div>
        </div>
        <div className="pb-2 border-b border-white/5">
         <p className="text-xs text-cyan-400 font-mono uppercase tracking-wider mb-2">Tick Discretization &amp; Capital Efficiency</p>
          <div className="latex-scroll-container flex flex-wrap items-center justify-center gap-x-6 gap-y-2 px-4">
           <BlockMath math="L = \\frac{\\Delta y}{\\sqrt{p_u} - \\sqrt{p_l}}" />
          </div>
        </div>
       </div>
      </div>
    </div>

    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">

     <div className="lg:col-span-4 fluid-card bg-[#0a0b0d] border border-white/5 rounded-none p-5 space-y-4">
      <div className="text-xs text-white font-semibold uppercase tracking-wider flex items-center gap-2">
       <Settings2 size={14} className="text-[#8b5cf6]" />
       Position Configuration
      </div>

      <div className="pb-2 border-b border-white/5">
       <p className="text-[10px] text-white/40 font-bold uppercase tracking-wider font-mono mb-2">Price Range [P<sub>a</sub>, P<sub>b</sub>]</p>
        <SliderInput symbol="Pa" value={priceLower} min={0.01} max={currentPrice * 0.95} step={0.001} decimals={3} onChange={setPriceLower} desc="Lower price threshold" />
        <SliderInput symbol="Pb" value={priceUpper} min={currentPrice * 1.05} max={100} step={0.001} decimals={3} onChange={setPriceUpper} desc="Upper price threshold" />
       <div className="flex items-center justify-between text-[10px] font-mono mt-1">
        <span className="text-white/40">Width = </span>
        <span className="text-[#8b5cf6] font-bold">{(priceUpper - priceLower).toFixed(3)}</span>
       </div>
      </div>

      <div className="pb-2 border-b border-white/5">
       <p className="text-[10px] text-white/40 font-bold uppercase tracking-wider font-mono mb-2">Market State &amp; Capital</p>
        <SliderInput symbol="P" value={currentPrice} min={0.01} max={100} step={0.001} decimals={3} onChange={setCurrentPrice} desc="Active pool execution price" />
        <SliderInput symbol="V₀" value={capital} min={100} max={1000000} step={100} decimals={0} suffix="" onChange={setCapital} desc="Total nominal value to deposit" />
       <div className="flex items-center gap-2 mt-2">
        {FeePresets.map(f => (
         <button key={f.value} onClick={() => setFee(f.value)}
          className={`text-[9px] font-mono font-bold px-2 py-1.5 rounded transition-all ${
           abs(fee - f.value) < 1e-8
            ? 'text-white border'
            : 'text-white/40 border border-white/5 hover:border-white/5'
          }`}
          style={abs(fee - f.value) < 1e-8 ? {
           background: 'rgba(139,92,246,0.08)',
           borderColor: 'rgba(139,92,246,0.3)',
           color: '#8b5cf6',
          } : {}}>
          {f.label}
         </button>
        ))}
       </div>
      </div>

      <div className="pt-1">
       <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5">
         <Zap size={10} className="text-[#8b5cf6]" />
         <span className="text-xs font-mono font-semibold text-[#8b5cf6] uppercase tracking-wider">POSITION STATUS</span>
        </div>
        <span className={`text-[10px] font-mono ${result.inRange ? 'text-emerald-400' : 'text-rose-400'}`}>
         {result.inRange ? 'IN RANGE' : 'OUT OF RANGE'}
        </span>
       </div>
       <div className="text-[9px] font-mono text-white/40 mt-1">
        Tick {result.tickCurrent} &bull; &Delta;t = {result.tickSpacing} &bull; t<sub>lower</sub>={result.tickLower} t<sub>upper</sub>={result.tickUpper}
       </div>
      </div>
     </div>

     <div className="lg:col-span-4 fluid-card space-y-5">
      <div className="text-xs text-white font-semibold uppercase tracking-wider flex items-center gap-2">
       <Droplet size={14} className="text-[#8b5cf6]" />
       Capital Efficiency &amp; Composition
      </div>

      <div className="grid grid-cols-2 gap-2">
       <MetricBlock label="Capital Efficiency CE" value={result.CE.toFixed(1) + 'x'} color="#8b5cf6"
        sub={'Leverage vs. full range'} />
       <MetricBlock label="Liquidity Depth L" value={result.L.toFixed(0)} color="#06b6d4"
        sub={'Virtual liquidity injected'} />
       <MetricBlock label="Token X Fraction" value={(result.xFraction * 100).toFixed(1) + '%'} color="#06b6d4"
        sub={result.xReal.toFixed(2) + ' X tokens'} />
       <MetricBlock label="Token Y Fraction" value={(result.yFraction * 100).toFixed(1) + '%'} color="#f59e0b"
        sub={result.yReal.toFixed(2) + ' Y tokens'} />
      </div>

      <div className="text-xs text-white font-semibold uppercase tracking-wider flex items-center gap-2 mt-2">
       <TrendingUp size={14} className="text-[#10b981]" />
       Fee Generation &amp; Divergence Risk
      </div>

      <div className="grid grid-cols-2 gap-2">
       <MetricBlock label="Est. Annual Fee Yield" value={result.feeYieldAnnual.toFixed(2) + '%'} color="#10b981"
        sub={'Based on ' + (fee * 100).toFixed(2) + '% tier'} />
       <MetricBlock label="7d O-o-R Prob" value={result.outOfRange7d.toFixed(1) + '%'} color={result.outOfRange7d > 50 ? '#f43f5e' : '#f59e0b'}
        sub={'Range breach likelihood'} />
       <MetricBlock label="30d O-o-R Prob" value={result.outOfRange30d.toFixed(1) + '%'} color={result.outOfRange30d > 50 ? '#f43f5e' : '#f59e0b'}
        sub={'Range breach likelihood'} />
       <MetricBlock label="90d O-o-R Prob" value={result.outOfRange90d.toFixed(1) + '%'} color={result.outOfRange90d > 50 ? '#f43f5e' : '#f59e0b'}
        sub={'Range breach likelihood'} />
      </div>

      <div className="text-xs text-white font-semibold uppercase tracking-wider flex items-center gap-2 mt-2">
       <BarChart3 size={14} className="text-[#3b82f6]" />
       Real Asset Reserves
      </div>

      <div className="grid grid-cols-2 gap-2">
       <MetricBlock label="x Real (Token X)" value={result.xReal.toFixed(4)} color="#06b6d4"
        sub={'Current X reserve'} />
       <MetricBlock label="y Real (Token Y)" value={result.yReal.toFixed(4)} color="#f59e0b"
        sub={'Current Y reserve'} />
      </div>

      <div className="bg-[#0a0b0d] border border-white/5 rounded-none p-3">
       <div className="flex items-center gap-1.5">
        <GanttChartSquare size={10} className="text-[#8b5cf6]" />
        <span className="text-[10px] font-mono text-white/40 uppercase tracking-wider">Position Summary</span>
       </div>
       <p className="text-[10px] font-mono text-white/40 mt-1 leading-relaxed">
        {result.inRange
         ? 'Position is actively earning fees. Capital efficiency leveraged ' + result.CE.toFixed(1) + 'x vs. full-range LP.'
         : 'Position is ' + (currentPrice < priceLower ? 'below P_a' : 'above P_b') + '. All capital converted to ' + (currentPrice < priceLower ? 'Token X' : 'Token Y') + '. No fees accruing.'}
       </p>
      </div>
     </div>

     <div className="lg:col-span-4 fluid-card bg-[#0a0b0d] border border-white/5 rounded-none p-5 space-y-4">
      <div className="flex items-center justify-between border-b border-white/5 pb-2">
       <div>
        <h2 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2">
         <Activity size={14} className="text-[#8b5cf6]" />
         Live Output Animation
        </h2>
        <p className="text-[10px] font-mono text-white/40 uppercase tracking-widest">Liquidity Density &bull; Asset Transformation</p>
       </div>
      </div>

      <div className="bg-[#0a0b0d] border border-white/5 rounded-none p-1">
       <p className="text-[10px] font-mono text-white/40 mb-0.5 text-center">
        Global Liquidity Density &mdash; Tick histogram &bull; Violet bracket = position range
       </p>
       <div style={{ height: 190 }}>
        <LiquidityHistogramCanvas result={result} priceLower={priceLower} priceUpper={priceUpper} currentPrice={currentPrice} animFrame={animFrame} />
       </div>
      </div>

      <div className="bg-[#0a0b0d] border border-white/5 rounded-none p-1">
       <p className="text-[10px] font-mono text-white/40 mb-0.5 text-center">
        Position Asset Transformation Curve &mdash; Cyan = X &bull; Amber = Y
       </p>
       <div style={{ height: 160 }}>
        <AssetCurveCanvas result={result} currentPrice={currentPrice} animFrame={animFrame} />
       </div>
      </div>

      <div className="text-xs font-mono text-white/40 bg-[#0a0b0d] p-3 rounded-none border border-white/5 leading-relaxed text-center">
       <span className="text-white/40 font-bold">Interactive Physics:</span> Narrowing the Violet bracket compresses liquidity onto fewer ticks &mdash; CE multiplier spikes upward. Moving <span className="text-[#10b981] font-bold">P<sub>current</sub></span> redraws the asset split, converting between Cyan (X) and Amber (Y).
      </div>
     </div>
    </div>
   </div>
   <style>{`.blink { animation: blinkWarning 1.2s ease-in-out infinite; } @keyframes blinkWarning { 0%, 100% { opacity: 1; } 50% { opacity: 0.4; } }`}</style>
  </div>
 );
};
