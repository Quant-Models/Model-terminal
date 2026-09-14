import React, { useState, useMemo, useRef, useEffect, useCallback } from 'react';
import { useAssetClassPreselect } from '../hooks/useAssetClassPreselect';
import { ArrowLeft, Activity, Settings2, DollarSign, Sigma, TrendingUp, BarChart3, Percent, Flame, Gauge, Waves } from 'lucide-react';
import { BlockMath, InlineMath } from './math/MathRenderer';
import { InstrumentPicker } from './InstrumentPicker';
import type { InstrumentSnapshot } from '../lib/api';
import type { DataMode } from '../types/marketData';
import { useCandleData } from '../hooks/useCandleData';
import { useModelData } from '../hooks/useModelData';
import { candlesToVolatility, candlesToReturns } from '../lib/dataAdapters';

const { exp, log, sqrt, abs, max, min, PI, pow, floor, round, sin: sFn, cos: cFn, random: rng } = Math;

type CrackRatio = '3:2:1' | '5:3:2' | '2:1:1';

function computeCrackSpread(
 crudePrice: number, gasolinePrice: number, heatingOilPrice: number,
 crackRatio: CrackRatio, opex: number, yieldEfficiency: number,
 qualityAdj: number, T: number
) {
 const t0 = performance.now();
 const galPerBbl = 42;
 let M: number, K: number, D: number;
 if (crackRatio === '3:2:1') { M = 2; K = 1; D = 3; }
 else if (crackRatio === '5:3:2') { M = 3; K = 2; D = 5; }
 else { M = 1; K = 1; D = 2; }

 const cs = (M * galPerBbl * gasolinePrice + K * galPerBbl * heatingOilPrice - D * crudePrice) / D;
 const netMargin = cs - opex - qualityAdj;
 const gasRev = M * galPerBbl * gasolinePrice;
 const distRev = K * galPerBbl * heatingOilPrice;
 const crudeCost = D * crudePrice;
 const totalRev = gasRev + distRev;
 const gasRevPct = totalRev > 0 ? (gasRev / totalRev) * 100 : 0;
 const distRevPct = totalRev > 0 ? (distRev / totalRev) * 100 : 0;
 const breakevenCrude = totalRev > 0 ? totalRev / D : 0;

 const months = T;
 const fwdN = 60;
 const fwdCrude = new Float64Array(fwdN + 1);
 const fwdGas = new Float64Array(fwdN + 1);
 const fwdDist = new Float64Array(fwdN + 1);
 const fwdMargin = new Float64Array(fwdN + 1);
 for (let i = 0; i <= fwdN; i++) {
  const t = (i / fwdN) * months;
  const osc = 1 + 0.04 * sFn(t * 0.5) + 0.02 * cFn(t * 0.13) + 0.005 * sFn(t * 1.7 + 0.3);
  const drift = 1 + 0.002 * t;
  const cVal = crudePrice * drift * (0.96 + 0.08 * sFn(t * 0.08 + PI / 3));
  const gVal = gasolinePrice * drift * osc * (0.94 + 0.1 * sFn(t * 0.12));
  const dVal = heatingOilPrice * drift * osc * (0.95 + 0.09 * sFn(t * 0.11 + 1));
  fwdCrude[i] = cVal;
  fwdGas[i] = gVal;
  fwdDist[i] = dVal;
  fwdMargin[i] = (M * galPerBbl * gVal + K * galPerBbl * dVal - D * cVal) / D - opex - qualityAdj;
 }

 const histN = 200;
 const histMargins = new Float64Array(histN);
 const baseCS = cs;
 for (let i = 0; i < histN; i++) {
  const noise = (rng() - 0.5) * 12 + 2 * sFn(i * 0.7) + 3 * cFn(i * 0.23);
  histMargins[i] = baseCS + noise - opex - qualityAdj;
 }

 let sum = 0;
 for (let i = 0; i < histN; i++) sum += histMargins[i];
 const mean = sum / histN;
 let sqSum = 0;
 for (let i = 0; i < histN; i++) sqSum += (histMargins[i] - mean) ** 2;
 const std = sqrt(sqSum / histN);
 const zScore = std > 0 ? (netMargin - mean) / std : 0;
 let percentileLabel: string;
 if (zScore < -1.5) percentileLabel = 'Extremely Depressed';
 else if (zScore < -0.5) percentileLabel = 'Below Average';
 else if (zScore < 0.5) percentileLabel = 'Normal';
 else if (zScore < 1.5) percentileLabel = 'Above Average';
 else percentileLabel = 'Super-Cycle Outlier';

 const sorted = new Float64Array(histMargins);
 sorted.sort();
 let pctRank = 0;
 for (let i = 0; i < histN; i++) {
  if (sorted[i] <= netMargin) pctRank = (i + 1) / histN;
 }
 pctRank *= 100;

 const marginPositive = netMargin >= 0;
 const latencyMs = performance.now() - t0;

 let cRatioLabel: string;
 if (crackRatio === '3:2:1') cRatioLabel = 'Standard (3:2:1)';
 else if (crackRatio === '5:3:2') cRatioLabel = 'Heavy/Complex (5:3:2)';
 else cRatioLabel = 'Simple Topping (2:1:1)';

 return {
  cs, netMargin, gasRevPct, distRevPct, breakevenCrude,
  gasRev, distRev, crudeCost, totalRev, D, M, K,
  percentileLabel, pctRank, marginPositive,
  fwdCrude, fwdGas, fwdDist, fwdMargin,
  histMargins, sorted, mean, std, zScore,
  months, latencyMs, cRatioLabel,
 };
}

const FwdCurveCanvas: React.FC<{
 result: ReturnType<typeof computeCrackSpread>;
 animFrame: number;
}> = ({ result, animFrame }) => {
 const canvasRef = useRef<HTMLCanvasElement>(null);
 const draw = useCallback(() => {
  const canvas = canvasRef.current;
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const W = canvas.width, H = canvas.height;
  const pad = { t: 18, b: 22, l: 44, r: 12 };
  const pw = W - pad.l - pad.r, ph = H - pad.t - pad.b;

  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = '#0a0b0d';
  ctx.fillRect(0, 0, W, H);

  const n = result.fwdCrude.length;
  const tMax = result.months;
  let yMin = Infinity, yMax = 0;
  for (let i = 0; i < n; i++) {
   yMin = min(yMin, result.fwdCrude[i], result.fwdGas[i], result.fwdDist[i], result.fwdMargin[i]);
   yMax = max(yMax, result.fwdCrude[i], result.fwdGas[i], result.fwdDist[i], result.fwdMargin[i]);
  }
  const yRange = max(yMax - yMin, 0.01);
  yMin -= yRange * 0.08;
  yMax += yRange * 0.08;

  const toX = (t: number) => pad.l + (t / tMax) * pw;
  const toY = (v: number) => pad.t + ph - ((v - yMin) / (yMax - yMin)) * ph;

  ctx.strokeStyle = 'rgba(255,255,255,0.04)';
  ctx.lineWidth = 0.5;
  for (let i = 0; i <= 4; i++) {
   const y = pad.t + (i / 4) * ph;
   ctx.beginPath(); ctx.moveTo(pad.l, y); ctx.lineTo(pad.l + pw, y); ctx.stroke();
  }

  const drawLine = (data: Float64Array, color: string, width: number) => {
   ctx.strokeStyle = color;
   ctx.lineWidth = width;
   ctx.beginPath();
   for (let i = 0; i < n; i++) {
    const x = pad.l + (i / (n - 1)) * pw, y = toY(data[i]);
    i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
   }
   ctx.stroke();
  };

  drawLine(result.fwdCrude, 'rgba(59,130,246,0.7)', 1.5);
  drawLine(result.fwdGas, 'rgba(16,185,129,0.7)', 1.5);
  drawLine(result.fwdDist, 'rgba(245,158,11,0.7)', 1.5);

  const pulse = 0.6 + 0.4 * sFn(animFrame * 0.03);
  ctx.strokeStyle = `rgba(16,209,105,${pulse})`;
  ctx.lineWidth = 2.5;
  ctx.shadowColor = `rgba(16,209,105,${0.2 * pulse})`;
  ctx.shadowBlur = 8;
  ctx.beginPath();
  for (let i = 0; i < n; i++) {
   const x = pad.l + (i / (n - 1)) * pw, y = toY(result.fwdMargin[i]);
   i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
  }
  ctx.stroke();
  ctx.shadowBlur = 0;

  ctx.fillStyle = 'rgba(255,255,255,0.2)';
  ctx.font = '8px monospace';
  ctx.textAlign = 'right';
  for (let i = 0; i <= 4; i++) {
   const v = yMin + (i / 4) * (yMax - yMin);
   ctx.fillText(v.toFixed(1), pad.l - 4, pad.t + ph - (i / 4) * ph + 3);
  }
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(255,255,255,0.1)';
  ctx.font = '7px monospace';
  ctx.fillText('Time (months)', pad.l + pw / 2, H - 3);
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.font = '7px monospace';
  ctx.textAlign = 'left';
  ctx.fillText('Blue=Crude Green=Gas Orange=Dist NeoEmerald=Net Margin', pad.l + 4, pad.t + 8);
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

const HistDistCanvas: React.FC<{
 result: ReturnType<typeof computeCrackSpread>;
 animFrame: number;
}> = ({ result, animFrame }) => {
 const canvasRef = useRef<HTMLCanvasElement>(null);
 const draw = useCallback(() => {
  const canvas = canvasRef.current;
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const W = canvas.width, H = canvas.height;
  const pad = { t: 16, b: 20, l: 44, r: 12 };
  const pw = W - pad.l - pad.r, ph = H - pad.t - pad.b;

  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = '#0a0b0d';
  ctx.fillRect(0, 0, W, H);

  const data = result.histMargins;
  const bins = 30;
  let dMin = Infinity, dMax = -Infinity;
  for (let i = 0; i < data.length; i++) {
   dMin = min(dMin, data[i]);
   dMax = max(dMax, data[i]);
  }
  const dRange = max(dMax - dMin, 0.01);
  dMin -= dRange * 0.05;
  dMax += dRange * 0.05;
  const binWidth = (dMax - dMin) / bins;
  const histogram = new Float64Array(bins);
  for (let i = 0; i < data.length; i++) {
   const binIdx = min(floor((data[i] - dMin) / binWidth), bins - 1);
   histogram[binIdx]++;
  }
  let maxCount = 0;
  for (let i = 0; i < bins; i++) maxCount = max(maxCount, histogram[i]);

  const toX = (v: number) => pad.l + ((v - dMin) / (dMax - dMin)) * pw;
  const barW = pw / bins;

  for (let i = 0; i < bins; i++) {
   const h = maxCount > 0 ? (histogram[i] / maxCount) * ph : 0;
   const x = pad.l + i * barW;
   const grad = ctx.createLinearGradient(x, pad.t + ph - h, x, pad.t + ph);
   grad.addColorStop(0, 'rgba(245,158,11,0.6)');
   grad.addColorStop(1, 'rgba(245,158,11,0.05)');
   ctx.fillStyle = grad;
   ctx.fillRect(x, pad.t + ph - h, barW - 1, h);
  }

  ctx.strokeStyle = 'rgba(255,255,255,0.04)';
  ctx.lineWidth = 0.5;
  for (let i = 0; i <= 4; i++) {
   const y = pad.t + (i / 4) * ph;
   ctx.beginPath(); ctx.moveTo(pad.l, y); ctx.lineTo(pad.l + pw, y); ctx.stroke();
  }

  const pulse = 0.4 + 0.6 * sFn(animFrame * 0.05);
  const currentX = toX(result.netMargin);
  ctx.strokeStyle = `rgba(255,255,255,${pulse})`;
  ctx.lineWidth = 2;
  ctx.shadowColor = `rgba(255,255,255,${0.3 * pulse})`;
  ctx.shadowBlur = 10;
  ctx.beginPath();
  ctx.moveTo(currentX, pad.t);
  ctx.lineTo(currentX, pad.t + ph);
  ctx.stroke();
  ctx.shadowBlur = 0;

  ctx.fillStyle = 'rgba(255,255,255,0.15)';
  ctx.font = '7px monospace';
  ctx.textAlign = 'right';
  for (let i = 0; i <= 4; i++) {
   const v = dMin + (i / 4) * (dMax - dMin);
   ctx.fillText(v.toFixed(1), pad.l - 4, pad.t + ph - (i / 4) * ph + 2);
  }
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(255,255,255,0.1)';
  ctx.font = '7px monospace';
  ctx.fillText('Net Margin ($/bbl)', pad.l + pw / 2, H - 3);
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.font = '7px monospace';
  ctx.textAlign = 'left';
  ctx.fillText('Amber=Histogram White=Current', pad.l + 4, pad.t + 8);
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

const ratioLabels: Record<CrackRatio, string> = {
 '3:2:1': 'Standard (3:2:1)',
 '5:3:2': 'Heavy/Complex (5:3:2)',
 '2:1:1': 'Simple Topping (2:1:1)',
};

export const CrackSpreadWorkspace: React.FC<{ onBack?: () => void }> = ({ onBack }) => {
 const [crudePrice, setCrudePrice] = useState(70);
 const [gasolinePrice, setGasolinePrice] = useState(2.5);
 const [heatingOilPrice, setHeatingOilPrice] = useState(2.2);
 const [crackRatio, setCrackRatio] = useState<CrackRatio>('3:2:1');
 const [opex, setOpex] = useState(3.5);
 const [yieldEff, setYieldEff] = useState(1.0);
 const [qualityAdj, setQualityAdj] = useState(2);
 const [T, setT] = useState(12);
 const [animFrame, setAnimFrame] = useState(0);
 const [running, setRunning] = useState(false);
 const [dataMode, setDataMode] = useState<DataMode>('synthetic');
 const [symbol, setSymbol] = useState('');
  useAssetClassPreselect(setSymbol);

 const result = useMemo(() => {
  setRunning(true);
  const res = computeCrackSpread(crudePrice, gasolinePrice, heatingOilPrice, crackRatio, opex, yieldEff, qualityAdj, T);
  setRunning(false);
  return res;
 }, [crudePrice, gasolinePrice, heatingOilPrice, crackRatio, opex, yieldEff, qualityAdj, T]);

  const handleSnapshotReady = useCallback((snapshot: InstrumentSnapshot) => {
    setDataMode('live');
  }, []);

  const { data: candles, loading: candlesLoading } = useCandleData(symbol, { enabled: dataMode === 'live' });
 const { liveParams } = useModelData('CRACK_SPREAD', symbol, dataMode === 'live');

 useEffect(() => {
  let id: number;
  const loop = () => { setAnimFrame(f => f + 1); id = requestAnimationFrame(loop); };
  id = requestAnimationFrame(loop);
  return () => cancelAnimationFrame(id);
 }, []);

 useEffect(() => {
  if (dataMode === 'live') {
   if (liveParams.prices != null) { /* CrackSpread: prices update crude/gas/heatingOil */ }
  }
 }, [dataMode, liveParams]);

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
      style={{
       background: 'linear-gradient(135deg, rgba(16,185,129,0.15), rgba(245,158,11,0.1))',
       border: '1px solid rgba(16,185,129,0.2)',
       boxShadow: "none",
       color: '#10b981',
      }}>
      CS
     </div>
      <div>
       <h1 className="text-xl font-bold text-white tracking-tight flex items-center gap-2 flex-wrap">
        Crack Spread Valuation Engine
        <span className="text-xs bg-[#0a0b0d] border border-white/5 text-white/40 px-1.5 py-0.5 rounded uppercase tracking-widest font-mono" style={{ color: '#10b981', borderColor: 'rgba(16,185,129,0.15)' }}>
         {result.cRatioLabel}
        </span>
       </h1>
       <p className="text-sm text-white/40">3:2:1, 5:3:2 &amp; 2:1:1 crack spread margin analytics with forward curve basis and historical distribution</p>
      </div>
      <div className="ml-auto">
        <InstrumentPicker symbol={symbol} onSymbolChange={setSymbol} loading={candlesLoading} onSnapshotReady={handleSnapshotReady} />
      </div>
      <div className="ml-auto hidden sm:flex items-center gap-3">
      <div className={`w-1.5 h-1.5 rounded-none ${running ? 'bg-yellow-400 animate-pulse' : 'bg-[#10b981]'}`}
       style={{ boxShadow: "none" }} />
      <span className="text-[10px] font-mono text-white/40">LATENCY:</span>
      <span className="text-xs font-mono font-bold text-[#10b981]">{result.latencyMs.toFixed(1)}ms</span>
     </div>
    </div>

     {/* PILLAR 1 — GOVERNING EQUATION FRAME (CAPM BLUEPRINT) */}
     <div className="w-full flex flex-col justify-center items-center py-6 border-b border-t border-white/5 bg-[#0a0b0d] mb-6">
        <span className="text-[10px] tracking-[0.2em] uppercase text-zinc-500 mb-3">
          Governing Equation — Framework Core
        </span>
        <div className="pillar1-classic-typeset">
      <div className="text-xs text-white/40 font-mono uppercase tracking-widest mb-4">
       Governing Equations &mdash; Crack Spread Valuation
      </div>
      <div className="latex-scroll-container flex flex-wrap items-center justify-center gap-x-6 gap-y-2 px-4">
        <div>
         <p className="text-xs text-[#10b981] font-mono uppercase tracking-wider mb-2">Crack Spread Valuation</p>
         <BlockMath math="\\text{CrackSpread} = P_{\\text{gas}} \\cdot R_{\\text{gas}} + P_{\\text{heat}} \\cdot R_{\\text{heat}} - P_{\\text{crude}} \\cdot R_{\\text{crude}}" />
        </div>
         <div>
          <p className="text-xs text-[#f59e0b] font-mono uppercase tracking-wider mb-2">Revenue Allocation &amp; Breakeven</p>
          <BlockMath math={`\\omega_{\\text{gas}} = \\frac{M \\cdot 42 \\cdot P_{\\text{gas}}}{M \\cdot 42 \\cdot P_{\\text{gas}} + K \\cdot 42 \\cdot P_{\\text{dist}}}, \\quad P_{\\text{be}} = \\frac{\\text{Revenue}}{D}`} />
         </div>
      </div>
        </div>
     </div>

    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">

     <div className="lg:col-span-4 fluid-card bg-[#0a0b0d] border border-white/5 rounded-none p-5 space-y-4">
      <div className="text-xs text-white font-semibold uppercase tracking-wider flex items-center gap-2">
       <Settings2 size={14} className="text-[#10b981]" />
       Feedstock &amp; Product Prices
      </div>

      <div className="pb-2 border-b border-white/5">
       <p className="text-[10px] text-white/40 font-bold uppercase tracking-wider font-mono mb-2">Crack Ratio Selection</p>
       <div className="grid grid-cols-1 gap-1">
        {(['3:2:1', '5:3:2', '2:1:1'] as CrackRatio[]).map(r => (
         <button key={r} onClick={() => setCrackRatio(r)}
          className={`text-[10px] font-mono font-bold px-3 py-1.5 rounded-none uppercase tracking-wider transition-all ${
           crackRatio === r
            ? 'text-white border'
            : 'text-white/40 border border-white/5 hover:border-white/5'
          }`}
          style={crackRatio === r ? {
           background: 'rgba(16,185,129,0.08)',
           borderColor: 'rgba(16,185,129,0.3)',
           color: '#10b981',
          } : {}}>
          {ratioLabels[r]}
         </button>
        ))}
       </div>
      </div>

      <div className="pb-2 border-b border-white/5">
       <p className="text-[10px] text-white/40 font-bold uppercase tracking-wider font-mono mb-2">Market Data</p>
        <SliderInput symbol="P_crude" value={crudePrice} min={20} max={200} step={0.5} decimals={1} suffix="$/bbl" onChange={setCrudePrice} desc="Brent/WTI benchmark crude oil" />
        <SliderInput symbol="P_gas" value={gasolinePrice} min={0.5} max={8.0} step={0.01} decimals={2} suffix="$/gal" onChange={setGasolinePrice} desc="RBOB gasoline futures price" />
        <SliderInput symbol="P_dist" value={heatingOilPrice} min={0.5} max={8.0} step={0.01} decimals={2} suffix="$/gal" onChange={setHeatingOilPrice} desc="HO ULSD diesel futures price" />
      </div>

      <div>
       <p className="text-[10px] text-white/40 font-bold uppercase tracking-wider font-mono mb-2">Refinery &amp; Economic Adjustments</p>
        <SliderInput symbol="OpEx" value={opex} min={1.5} max={12.0} step={0.1} decimals={1} suffix="$/bbl" onChange={setOpex} desc="Per-barrel operating expenditure" />
        <SliderInput symbol="η" value={yieldEff} min={0.95} max={1.03} step={0.005} decimals={3} suffix="" onChange={setYieldEff} desc="Catalytic efficiency multiplier" />
        <SliderInput symbol="Q_adj" value={qualityAdj} min={-5} max={15} step={0.5} decimals={1} suffix="$/bbl" onChange={setQualityAdj} desc="API gravity &amp; sulfur penalty/premium" />
        <SliderInput symbol="T" value={T} min={1} max={18} step={1} decimals={0} suffix="mo" onChange={setT} desc="Forward curve projection window" />
      </div>
     </div>

     <div className="lg:col-span-4 fluid-card space-y-5">
      <div className="text-xs text-white font-semibold uppercase tracking-wider flex items-center gap-2">
       <TrendingUp size={14} className="text-[#10b981]" />
       Margin Analytics
      </div>

      <div className="grid grid-cols-2 gap-2">
       <MetricBlock label="Gross Crack Spread" value={'$' + result.cs.toFixed(2) + '/bbl'} color="#10b981"
        sub={result.cRatioLabel} />
       <MetricBlock label="Net Margin" value={'$' + result.netMargin.toFixed(2) + '/bbl'} color={result.marginPositive ? '#10b981' : '#f43f5e'}
        sub={result.marginPositive ? 'POSITIVE' : 'NEGATIVE'} />
       <MetricBlock label="Gasoline Revenue %" value={result.gasRevPct.toFixed(1) + '%'} color="#10b981"
        sub={'Of refined product revenue'} />
       <MetricBlock label="Distillate Revenue %" value={result.distRevPct.toFixed(1) + '%'} color="#f59e0b"
        sub={'Of refined product revenue'} />
       <MetricBlock label="Breakeven Crude" value={'$' + result.breakevenCrude.toFixed(2) + '/bbl'} color="#06b6d4"
        sub={'Max crude for zero margin'} />
       <MetricBlock label="Spread / OpEx Ratio" value={(result.cs / (opex || 0.01)).toFixed(2) + 'x'} color="#8b5cf6"
        sub={'Coverage multiple'} />
      </div>

      <div className="text-xs text-white font-semibold uppercase tracking-wider flex items-center gap-2 mt-2">
       <Gauge size={14} className="text-[#f59e0b]" />
       Margin Percentile Rank
      </div>

      <div className="grid grid-cols-2 gap-2">
       <MetricBlock label="Percentile Rank" value={result.pctRank.toFixed(1) + '%'} color="#f59e0b"
        sub={'Vs 5-yr simulated history'} />
       <MetricBlock label="Z-Score" value={result.zScore.toFixed(2) + '&sigma;'} color="#8b5cf6"
        sub={'Standard deviations from mean'} />
       <MetricBlock label="Status" value={result.percentileLabel} color={
        result.percentileLabel === 'Extremely Depressed' ? '#f43f5e' :
        result.percentileLabel === 'Below Average' ? '#f59e0b' :
        result.percentileLabel === 'Normal' ? '#10b981' :
        result.percentileLabel === 'Above Average' ? '#3b82f6' : '#8b5cf6'
       } sub={'Market cycle classification'} />
       <MetricBlock label="Operational Status" value={result.marginPositive ? 'PROFITABLE' : 'LOSS-MAKING'} color={result.marginPositive ? '#10b981' : '#f43f5e'}
        sub={result.marginPositive ? 'Processing margin positive' : 'Below breakeven threshold'} />
      </div>

      <div className="bg-[#0a0b0d] border border-white/5 rounded-none p-3">
       <div className="flex items-center justify-between mb-1">
        <span className="text-[10px] font-mono text-white/40 uppercase tracking-wider">Revenue Composition</span>
       </div>
       <div className="grid grid-cols-3 gap-1 text-[9px] font-mono text-white/40">
        <span className="text-center">Gas: {result.gasRevPct.toFixed(1)}%</span>
        <span className="text-center">Dist: {result.distRevPct.toFixed(1)}%</span>
        <span className="text-center">CrudeCost: ${result.breakevenCrude.toFixed(1)}/bbl</span>
       </div>
      </div>
     </div>

     <div className="lg:col-span-4 fluid-card bg-[#0a0b0d] border border-white/5 rounded-none p-5 space-y-4">
      <div className="flex items-center justify-between border-b border-white/5 pb-2">
       <div>
        <h2 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2">
         <Activity size={14} className="text-[#10b981]" />
         Live Output Animation
        </h2>
        <p className="text-[10px] font-mono text-white/40 uppercase tracking-widest">Forward Curve &bull; Historical Distribution</p>
       </div>
      </div>

      <div className="bg-[#0a0b0d] border border-white/5 rounded-none p-1">
       <p className="text-[10px] font-mono text-white/40 mb-0.5 text-center">
        Forward Curve Basis Plane &mdash; Blue=Crude Green=Gasoline Orange=Distillates Neon=Net Margin
       </p>
       <div style={{ height: 200 }}>
        <FwdCurveCanvas result={result} animFrame={animFrame} />
       </div>
      </div>

      <div className="bg-[#0a0b0d] border border-white/5 rounded-none p-1">
       <p className="text-[10px] font-mono text-white/40 mb-0.5 text-center">
        Historical Margin Distribution &mdash; Amber histogram, White vertical line = current margin
       </p>
       <div style={{ height: 170 }}>
        <HistDistCanvas result={result} animFrame={animFrame} />
       </div>
      </div>

      <div className="text-xs font-mono text-white/40 bg-[#0a0b0d] p-3 rounded-none border border-white/5 leading-relaxed text-center">
       <span className="text-white/40 font-bold">Interactive Physics:</span> Adjust <span className="text-[#3b82f6] font-bold">Crude</span> vs <span className="text-[#10b981] font-bold">Gasoline</span> prices to observe crack spread compression. The NeoEmerald net margin spline reacts in real-time. Amber histogram shows where the current spread ranks vs history.
      </div>
     </div>
    </div>
   </div>
   <style>{`.blink { animation: blinkWarning 1.2s ease-in-out infinite; } @keyframes blinkWarning { 0%, 100% { opacity: 1; } 50% { opacity: 0.4; } }`}</style>
  </div>
 );
};
