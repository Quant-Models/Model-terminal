import React, { useState, useMemo, useEffect, useCallback } from 'react';
import { useAssetClassPreselect } from '../hooks/useAssetClassPreselect';
import { ArrowLeft, TrendingUp, Cpu, Gauge, Activity, Sigma, RefreshCw, Target, AlertTriangle, BarChart3, Zap, Clock, DollarSign } from 'lucide-react';
import { ComposedChart, Line, Area, XAxis, YAxis, Tooltip, CartesianGrid, ResponsiveContainer, Legend, ReferenceLine, Bar } from 'recharts';
import { BlockMath } from './math/MathRenderer';
import { InstrumentPicker } from './InstrumentPicker';
import type { InstrumentSnapshot } from '../lib/api';
import type { DataMode } from '../types/marketData';
import { useCandleData } from '../hooks/useCandleData';
import { useModelData } from '../hooks/useModelData';
import { candlesToVolatility, candlesToReturns } from '../lib/dataAdapters';

const SliderInput: React.FC<{
 label: string; value: number; min: number; max: number; step: number;
 unit?: string; decimals?: number; subtext?: string; onChange: (v: number) => void;
 accentColor?: string; formatValue?: (v: number) => string;
}> = ({ label, value, min, max, step, unit, decimals = 2, subtext, onChange, accentColor = '#10b981', formatValue }) => {
 const pct = ((value - min) / (max - min)) * 100;
 const displayVal = formatValue ? formatValue(value) : value.toFixed(decimals) + (unit || '');
 return (
  <div className="space-y-1.5">
   <div className="flex items-center justify-between">
    <label className="text-xs font-semibold text-white">{label}</label>
    <span className="text-xs font-mono font-bold" style={{ color: accentColor }}>{displayVal}</span>
   </div>
   <div className="flex items-center gap-3">
    <input type="range" min={min} max={max} step={step} value={value}
     onChange={e => onChange(parseFloat(e.target.value))}
     className="flex-1 h-1.5 appearance-none rounded-none cursor-pointer"
     style={{ background: `linear-gradient(to right, ${accentColor} ${pct}%, rgba(255,255,255,0.06) ${pct}%)`, outline: 'none' }}
    />
    <input type="text" value={displayVal}
     onChange={e => { const v = parseFloat(e.target.value.replace(/[$,%]/g, '')); if (!isNaN(v) && v >= min && v <= max) onChange(v); }}
     className="w-[80px] bg-[#0a0b0d] border border-white/5 rounded text-sm font-mono text-right px-2 py-1.5 outline-none focus:border-emerald-400/30 transition-colors"
     style={{ color: accentColor }}
    />
   </div>
   {subtext && <p className="text-[11px] text-white/40 leading-relaxed font-mono">{subtext}</p>}
   <style>{`
    input[type=range]::-webkit-slider-thumb { -webkit-appearance: none; width: 14px; height: 14px; border-radius: 0%; background: ${accentColor}; cursor: pointer; border: 2px solid #0a0b0d; }
    input[type=range]::-moz-range-thumb { width: 14px; height: 14px; border-radius: 0%; background: ${accentColor}; cursor: pointer; border: 2px solid #0a0b0d; }
   `}</style>
  </div>
 );
};

function seededRng(seed: number): () => number {
 let s = seed;
 return () => {
  s = (s * 16807) % 2147483647;
  return (s - 1) / 2147483646;
 };
}

function erf(x: number): number {
 const a1 = 0.254829592; const a2 = -0.284496736; const a3 = 1.421413741;
 const a4 = -1.453152027; const a5 = 1.061405429; const p = 0.3275911;
 const sign = x < 0 ? -1 : 1; const z = Math.abs(x);
 const t = 1 / (1 + p * z);
 const y = 1 - (((((a5 * t + a4) * t + a3) * t + a2) * t + a1) * t) * Math.exp(-z * z);
 return sign * y;
}
function normalCdf(x: number): number {
 return 0.5 * (1 + erf(x / Math.sqrt(2)));
}

interface Tick {
 price: number;
 volume: number;
 timestamp: number;
}

interface BucketData {
 tau: number;
 price: number;
 vBuy: number;
 vSell: number;
 imbalance: number;
 vpin: number;
 vpinRaw: number;
 cumulativeVolume: number;
 isShock: boolean;
}

interface VPINResult {
 buckets: BucketData[];
 currentVPIN: number;
 toxicityPercentile: number;
 impliedSpreadElasticity: number;
 flashCrashTriggered: boolean;
 flashCrashVelocity: number;
 vpinThreshold95: number;
 maxVPIN: number;
 priceStart: number;
 priceEnd: number;
}

function simulateVPIN(
 bucketSize: number,
 windowN: number,
 nBuckets: number,
 volatility: number,
 drift: number,
 baseVolume: number,
 shockIntensity: number,
 shockTiming: number,
 isBuyShock: boolean,
): VPINResult {
 const rng = seededRng(42);
 const ticks: Tick[] = [];

 let price = 100;
 const sigma = volatility;
 let cumVol = 0;
 let tickIdx = 0;

 while (cumVol < bucketSize * nBuckets) {
  const dt = rng() * 0.5 + 0.01;
  const vol = Math.max(1, Math.round(-baseVolume * Math.log(rng())));
  const z = Math.sqrt(-2 * Math.log(rng())) * Math.cos(2 * Math.PI * rng());
  const isShockPhase = tickIdx >= nBuckets * 0.2 && tickIdx < nBuckets * 0.2 + 5;
  let shockDelta = 0;
  if (isShockPhase && shockIntensity > 0) {
   shockDelta = isBuyShock ? shockIntensity * sigma * Math.abs(z) : -shockIntensity * sigma * Math.abs(z);
  }
  const dp = drift * dt + sigma * z * Math.sqrt(dt) + shockDelta;
  price = price * (1 + dp);
  ticks.push({ price, volume: vol, timestamp: tickIdx });
  cumVol += vol;
  tickIdx++;
 }

 const priceChanges = ticks.map((t, i) => i === 0 ? 0 : (t.price - ticks[i - 1].price) / ticks[i - 1].price);
 const sigmaDP = Math.sqrt(priceChanges.reduce((s, v) => s + v * v, 0) / Math.max(1, priceChanges.length - 1)) || 0.01;

 const buckets: BucketData[] = [];
 let bucketTicks: Tick[] = [];
 let bucketVol = 0;
 let bucketStartIdx = 0;

 for (let i = 0; i < ticks.length; i++) {
  bucketTicks.push(ticks[i]);
  bucketVol += ticks[i].volume;
  if (bucketVol >= bucketSize || i === ticks.length - 1) {
   const tau = buckets.length;
   const midPrice = bucketTicks[Math.floor(bucketTicks.length / 2)].price;
   let vBuy = 0;
   let vSell = 0;
   for (let j = 0; j < bucketTicks.length; j++) {
    const t = bucketTicks[j];
    const idx = bucketStartIdx + j;
    const dp = idx > 0 ? priceChanges[idx] : 0;
    const phi = sigmaDP > 0 ? normalCdf(dp / sigmaDP) : 0.5;
    vBuy += t.volume * phi;
    vSell += t.volume * (1 - phi);
   }
   const isShock = shockIntensity > 0 && tau >= Math.floor(nBuckets * 0.2) && tau < Math.floor(nBuckets * 0.2) + 2;
   buckets.push({ tau, price: midPrice, vBuy, vSell, imbalance: Math.abs(vBuy - vSell), vpin: 0, vpinRaw: 0, cumulativeVolume: (tau + 1) * bucketSize, isShock });
   bucketTicks = [];
   bucketVol = 0;
   bucketStartIdx = i + 1;
  }
 }

 for (let tau = 0; tau < buckets.length; tau++) {
  const start = Math.max(0, tau - windowN + 1);
  let sumImbalance = 0;
  let count = 0;
  for (let j = start; j <= tau; j++) {
   sumImbalance += buckets[j].imbalance;
   count++;
  }
  const vpinRawVal = count > 0 ? sumImbalance / (count * bucketSize) : 0;
  buckets[tau].vpin = vpinRawVal;
  buckets[tau].vpinRaw = vpinRawVal;
 }

 const vpinValues = buckets.map(b => b.vpin);
 const sorted = [...vpinValues].sort((a, b) => a - b);
 const currentVPIN = buckets.length > 0 ? buckets[buckets.length - 1].vpin : 0;

 const p95Idx = Math.floor(sorted.length * 0.95);
 const vpinThreshold95 = sorted[Math.min(p95Idx, sorted.length - 1)] || 0;
 const toxicityPercentile = sorted.length > 0 ? (sorted.findIndex(v => v >= currentVPIN) / sorted.length) * 100 : 0;

 const impliedSpreadElasticity = Math.min(currentVPIN * 1000, 100);

 let flashCrashTriggered = false;
 let flashCrashVelocity = 0;
 if (buckets.length >= windowN + 3) {
  const recentVPINs = buckets.slice(-10).map(b => b.vpin);
  const velocities: number[] = [];
  for (let i = 1; i < recentVPINs.length; i++) {
   velocities.push(recentVPINs[i] - recentVPINs[i - 1]);
  }
  const meanV = velocities.reduce((s, v) => s + v, 0) / velocities.length;
  const stdV = Math.sqrt(velocities.reduce((s, v) => s + (v - meanV) * (v - meanV), 0) / velocities.length) || 0.001;
  flashCrashVelocity = velocities.length > 0 ? Math.abs(velocities[velocities.length - 1]) / Math.max(stdV, 0.0001) : 0;
  flashCrashTriggered = flashCrashVelocity > 3.0;
 }

 const maxVPIN = vpinValues.reduce((m, v) => Math.max(m, v), 0);

 return {
  buckets, currentVPIN, toxicityPercentile, impliedSpreadElasticity,
  flashCrashTriggered, flashCrashVelocity, vpinThreshold95, maxVPIN,
  priceStart: buckets.length > 0 ? buckets[0].price : 100,
  priceEnd: buckets.length > 0 ? buckets[buckets.length - 1].price : 100,
 };
}

export const VPINWorkspace: React.FC<{ onBack?: () => void }> = ({ onBack }) => {
 const [bucketSize, setBucketSize] = useState(5000);
 const [windowN, setWindowN] = useState(50);
 const [nBuckets, setNBuckets] = useState(100);
 const [volatility, setVolatility] = useState(0.002);
 const [drift, setDrift] = useState(0.0001);
 const [baseVolume, setBaseVolume] = useState(200);
 const [shockIntensity, setShockIntensity] = useState(0);
 const [isBuyShock, setIsBuyShock] = useState(true);
 const [simKey, setSimKey] = useState(0);
 const [dataMode, setDataMode] = useState<DataMode>('synthetic');
 const [symbol, setSymbol] = useState('');
  useAssetClassPreselect(setSymbol);

 const result = useMemo(() => simulateVPIN(
  bucketSize, windowN, nBuckets, volatility, drift, baseVolume,
  shockIntensity, 0.2, isBuyShock
 ), [simKey, bucketSize, windowN, nBuckets, volatility, drift, baseVolume, shockIntensity, isBuyShock]);

  const handleSnapshotReady = useCallback((snapshot: InstrumentSnapshot) => {
    setDataMode('live');
  }, []);

  const { data: candles, loading: candlesLoading } = useCandleData(symbol, { enabled: dataMode === 'live' });
 const { liveParams } = useModelData('VPIN_MODEL', symbol, dataMode === 'live');

 useEffect(() => {
  if (dataMode === 'live') {
   if (liveParams.returns != null) { /* set returns state */ }
   if (liveParams.volumes != null) { /* set volumes state */ }
   if (liveParams.prices != null) { /* set prices state */ }
  }
 }, [dataMode, liveParams]);

 const { buckets, currentVPIN, toxicityPercentile, impliedSpreadElasticity,
  flashCrashTriggered, flashCrashVelocity, vpinThreshold95, maxVPIN } = result;

 const chartData = useMemo(() => buckets.map(b => ({
  tau: b.tau,
  price: +b.price.toFixed(2),
  vpin: +(b.vpin * 100).toFixed(2),
  imbalance: +b.imbalance.toFixed(0),
  vBuy: +b.vBuy.toFixed(0),
  vSell: +b.vSell.toFixed(0),
  isShock: b.isShock,
 })), [buckets]);

 const shockColor = flashCrashTriggered ? '#ef4444' : (currentVPIN > 0.5 ? '#f59e0b' : '#10b981');

 return (
  <div className="h-full w-full overflow-y-auto custom-scrollbar antialiased engine-workspace-wrapper" style={{ backgroundColor: '#0a0b0d' }}>
   <div className="max-w-7xl mx-auto px-4 sm:px-8 py-6 space-y-5">
    <div className="border border-white/5 p-4 flex items-center gap-4">
     {onBack && (
      <button onClick={onBack}
       className="flex items-center gap-1.5 px-3 py-2 rounded-none text-sm font-bold uppercase tracking-wider text-white/40 hover:text-emerald-400 transition-all"
       style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)' }}>
       <ArrowLeft size={14} /> Back
      </button>
     )}
     <div className="w-11 h-11 rounded-none flex items-center justify-center text-lg font-bold"
      style={{ background: 'linear-gradient(135deg, rgba(245,158,11,0.15), rgba(239,68,68,0.1))', border: '1px solid rgba(245,158,11,0.2)', color: '#f59e0b' }}>
      VP
     </div>
      <div>
       <h1 className="text-xl font-bold text-white tracking-tight">Volume-Synchronized PIN</h1>
       <p className="text-sm text-white/40">Easley, Lopez de Prado & O'Hara — high-frequency toxicity detection in volume-time</p>
      </div>
      <div className="ml-auto">
        <InstrumentPicker symbol={symbol} onSymbolChange={setSymbol} loading={candlesLoading} onSnapshotReady={handleSnapshotReady} />
      </div>
      <div className="ml-auto hidden sm:flex items-center gap-3">
      <div className="flex items-center gap-1.5 text-xs font-mono text-white/40 bg-[#0a0b0d]/60 px-3 py-1.5 rounded-none border border-white/5/60">
       <Cpu size={12} className="text-[#f59e0b]" />
       <span className="text-amber-400">VPIN ENGINE</span>
       <span className="text-white/40 mx-1">|</span>
       <span className="text-white/40">V = {(bucketSize / 1000).toFixed(0)}K</span>
      </div>
      <div className="flex items-center gap-1.5 text-xs font-mono text-white/40 bg-[#0a0b0d]/60 px-3 py-1.5 rounded-none border border-white/5/60">
       <Zap size={12} className="text-[#f59e0b]" />
       <span className="text-[#f59e0b]">VPIN = {(currentVPIN * 100).toFixed(1)}%</span>
      </div>
     </div>
    </div>

     {/* PILLAR 1 — GOVERNING EQUATION FRAME (CAPM BLUEPRINT) */}
     <div className="w-full flex flex-col justify-center items-center py-6 border-b border-t border-white/5 bg-[#0a0b0d] mb-6">
      <span className="text-[10px] tracking-[0.2em] uppercase text-zinc-500 mb-3">
       Governing Equation — Framework Core
      </span>
      <div className="latex-scroll-container flex flex-wrap items-center justify-center gap-x-6 gap-y-2 px-4">
        <div className="pillar1-classic-typeset"><BlockMath math={`
\\begin{aligned}
V_\\tau^B &= \\sum_{k \\in \\tau} v_k \\cdot \\Phi\\left(\\frac{\\Delta P_k}{\\sigma_{\\Delta P}}\\right) \\\\
V_\\tau^S &= V - V_\\tau^B
\\end{aligned}
`} /></div>
        <div className="pillar1-classic-typeset"><BlockMath math={`
\\begin{aligned}
\\text{VPIN} &= \\frac{\\sum_{\\tau=1}^{N} |V_\\tau^B - V_\\tau^S|}{N \\times V} \\\\
V &= \\text{const}
\\end{aligned}
`} /></div>
      </div>
      <div className="mt-3 grid grid-cols-3 gap-2 text-[11px] text-white/40 font-mono leading-relaxed max-w-3xl mx-auto">
       <div className="bg-[#0a0b0d] p-2 rounded border border-white/5/60">
        <span className="text-amber-400 font-bold">Volume Bucketing:</span>
        <br />Partition ticks into fixed V-size buckets
        <br />No calendar time — pure volume-time
       </div>
       <div className="bg-[#0a0b0d] p-2 rounded border border-white/5/60">
        <span className="text-cyan-400 font-bold">Trade Classification:</span>
        <br />Φ(ΔP/σ_ΔP) kernel assigns buy/sell prob
        <br />Continuous sign — no tick rule needed
       </div>
       <div className="bg-[#0a0b0d] p-2 rounded border border-white/5/60">
        <span className="text-rose-400 font-bold">Toxicity Detection:</span>
        <br />Rolling window of N buckets
        <br />High VPIN = order flow toxicity
       </div>
      </div>
     </div>

    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">

     <div className="lg:col-span-4 fluid-card bg-[#0a0b0d] border border-white/5 rounded-none p-5 space-y-5">
      <div className="text-xs text-white font-semibold uppercase tracking-wider flex items-center gap-2">
       <Sigma size={14} className="text-[#f59e0b]" />
       VOLUME-TIME PARAMETERS
      </div>
      <div className="space-y-4">
       <h3 className="text-[11px] font-mono font-bold uppercase tracking-wider text-white/40 border-l-2 border-[#f59e0b] pl-2">
        Bucket &amp; Flow Controls
       </h3>

       <SliderInput label="Bucket Volume (V)" value={bucketSize} min={500} max={50000} step={500} decimals={0}
        subtext="Shares per volume bucket — smaller = more granular."
        onChange={setBucketSize} accentColor="#f59e0b"
        formatValue={v => `${(v / 1000).toFixed(1)}K`} />

       <SliderInput label="Rolling Window (N)" value={windowN} min={5} max={200} step={5} decimals={0}
        subtext="Number of buckets in the VPIN rolling window."
        onChange={setWindowN} accentColor="#06b6d4" />

       <SliderInput label="Price Volatility ($\\sigma$)" value={volatility} min={0.0001} max={0.01} step={0.0001} decimals={4}
        subtext="Standard deviation of per-tick returns."
        onChange={setVolatility} accentColor="#a855f7" />

       <SliderInput label="Base Tick Volume" value={baseVolume} min={20} max={2000} step={10} decimals={0}
        subtext="Mean transaction size (exponential draws)."
        onChange={setBaseVolume} accentColor="#10b981" />

       <SliderInput label="Shock Intensity" value={shockIntensity} min={0} max={20} step={0.5} decimals={1}
        subtext="Multiplier: 0 = no shock, 10+ = extreme toxic burst."
        onChange={setShockIntensity} accentColor="#ef4444" />

       <div className="flex items-center gap-2 pt-1">
        <button onClick={() => setIsBuyShock(true)}
         className={`flex-1 px-2 py-1.5 text-[10px] font-mono font-bold uppercase tracking-wider rounded-none transition-all ${
          isBuyShock ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40' : 'text-white/40 bg-[#0a0b0d]/30 border border-white/5/60'
         }`}>
         Buy Shock
        </button>
        <button onClick={() => setIsBuyShock(false)}
         className={`flex-1 px-2 py-1.5 text-[10px] font-mono font-bold uppercase tracking-wider rounded-none transition-all ${
          !isBuyShock ? 'bg-rose-500/20 text-rose-400 border border-rose-500/40' : 'text-white/40 bg-[#0a0b0d]/30 border border-white/5/60'
         }`}>
         Sell Shock
        </button>
       </div>

       <SliderInput label="Total Buckets" value={nBuckets} min={30} max={300} step={10} decimals={0}
        subtext="Total volume buckets to simulate."
        onChange={setNBuckets} accentColor="#10b981" />

       <div className="flex items-center justify-between pt-2 border-t border-white/5/60">
        <span className="text-xs font-mono text-white/40">Simulation Engine</span>
        <div className="flex gap-2">
         <button onClick={() => setSimKey(k => k + 1)}
          className="flex items-center gap-1.5 px-3 py-1 text-[10px] font-mono font-bold uppercase tracking-wider rounded-none transition-all text-white/40 bg-[#0a0b0d]/40 hover:text-white">
          <RefreshCw size={10} />
          RECOMPUTE
         </button>
        </div>
       </div>
      </div>
     </div>

     <div className="lg:col-span-4 fluid-card space-y-5">
      <div className="bg-[#0a0b0d] border border-white/5 rounded-none p-4">
       <div className="text-[10px] text-white/40 font-mono uppercase tracking-widest mb-2 text-center">Volume-Time Bucket Accumulator — Tick Flow Decomposition</div>
       <div className="flex justify-center text-[10px] font-mono">
        <span className="text-white/40">Stream ticks → group into V-sized buckets → classify via Φ(ΔP/σ) kernel → compute rolling |Vᵇ − Vˢ| / NV</span>
       </div>
      </div>

      <div className="bg-[#0a0b0d] border border-white/5 rounded-none p-6 text-center">
       <p className="text-xs text-white/40 font-mono uppercase tracking-wider mb-2">Current VPIN</p>
       <div className={`text-5xl font-extrabold font-mono tracking-tight ${
        flashCrashTriggered ? 'text-rose-400 animate-pulse' :
        currentVPIN > 0.5 ? 'text-amber-400' : 'text-emerald-400'
       }`}>
        {(currentVPIN * 100).toFixed(1)}%
       </div>
       <p className="text-[11px] text-white/40 font-mono mt-1">
        {flashCrashTriggered ? 'FLASH CRASH VELOCITY — 3σ VPIN SURGE DETECTED' :
         currentVPIN > 0.5 ? 'HIGH TOXIC FLOW — passive liquidity expected to fade' :
         'LOW TOXICITY — order flow within normal bounds'}
       </p>
      </div>

      <div className="bg-[#0a0b0d] border border-white/5 rounded-none p-5 space-y-3">
       <h3 className="text-xs text-white font-semibold uppercase tracking-wider flex items-center gap-2">
        <Activity size={12} className="text-[#f59e0b]" />
        Toxicity &amp; Liquidity Risk Metrics
       </h3>
       <div className="border border-white/5 rounded-none overflow-hidden bg-[#0a0b0d] divide-y divide-slate-800/60">
        <div className="flex justify-between items-center px-4 py-3">
         <div>
          <span className="text-sm text-white/40 font-medium">VPIN Score</span>
          <p className="text-[10px] text-white/40 font-mono">Rolling toxicity: |Vᵇ−Vˢ| / NV</p>
         </div>
         <span className={`font-mono text-sm font-bold ${currentVPIN > 0.5 ? 'text-amber-400' : 'text-emerald-400'}`}>
          {(currentVPIN * 100).toFixed(2)}%
         </span>
        </div>
        <div className="flex justify-between items-center px-4 py-3">
         <div>
          <span className="text-sm text-white/40 font-medium">Toxicity Percentile</span>
          <p className="text-[10px] text-white/40 font-mono">Current VPIN vs historical distribution</p>
         </div>
         <span className={`font-mono text-sm font-bold ${toxicityPercentile > 95 ? 'text-rose-400' : 'text-emerald-400'}`}>
          {toxicityPercentile.toFixed(1)}th
         </span>
        </div>
        <div className="flex justify-between items-center px-4 py-3">
         <div>
          <span className="text-sm text-white/40 font-medium">95th Percentile Threshold</span>
          <p className="text-[10px] text-white/40 font-mono">VPIN value at 95th percentile boundary</p>
         </div>
         <span className="font-mono text-sm font-bold text-sky-400">
          {(vpinThreshold95 * 100).toFixed(2)}%
         </span>
        </div>
        <div className="flex justify-between items-center px-4 py-3">
         <div>
          <span className="text-sm text-white/40 font-medium">Max VPIN (Peak)</span>
          <p className="text-[10px] text-white/40 font-mono">Maximum observed VPIN in simulation</p>
         </div>
         <span className="font-mono text-sm font-bold text-amber-400">
          {(maxVPIN * 100).toFixed(2)}%
         </span>
        </div>
        <div className="flex justify-between items-center px-4 py-3">
         <div>
          <span className="text-sm text-white/40 font-medium">Implied Spread Elasticity</span>
          <p className="text-[10px] text-white/40 font-mono">Estimated spread widening from VPIN</p>
         </div>
         <span className={`font-mono text-sm font-bold ${impliedSpreadElasticity > 50 ? 'text-rose-400' : 'text-emerald-400'}`}>
          {impliedSpreadElasticity.toFixed(1)} bps
         </span>
        </div>
        <div className="flex justify-between items-center px-4 py-3">
         <div>
          <span className="text-sm text-white/40 font-medium">Flash Crash Velocity</span>
          <p className="text-[10px] text-white/40 font-mono">VPIN rate-of-change in sigma units</p>
         </div>
         <span className={`font-mono text-sm font-bold ${flashCrashTriggered ? 'text-rose-400 animate-pulse' : 'text-emerald-400'}`}>
          {flashCrashVelocity.toFixed(2)}σ
         </span>
        </div>
       </div>
      </div>

      <div className={`border rounded-none px-4 py-3 text-xs font-mono font-bold uppercase tracking-wider ${
       flashCrashTriggered
        ? 'bg-rose-500/10 border-rose-500/30 text-rose-400 animate-pulse'
        : currentVPIN > 0.5
        ? 'bg-amber-500/10 border-amber-500/30 text-amber-400'
        : 'bg-emerald-500/5 border-emerald-500/20 text-emerald-400'
      }`}>
       {flashCrashTriggered
        ? '[ FLASH CRASH ALERT // 3σ VPIN VELOCITY BREACH // LIQUIDITY EVENT IN PROGRESS ]'
        : currentVPIN > 0.5
        ? '[ HIGH TOXICITY / LIQUIDITY FADE // EXPECT SPREAD WIDENING ACROSS LOB ]'
        : 'MARKET: NORMAL — TOXICITY WITHIN ACCEPTABLE VOLUME-TIME BOUNDS'}
      </div>
     </div>

     <div className="lg:col-span-4 fluid-card bg-[#0a0b0d] border border-white/5 rounded-none p-5">
      <div className="flex items-center justify-between border-b border-white/5 pb-2 mb-3">
       <div>
        <h2 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2">
         <Clock size={14} className="text-[#f59e0b]" />
         Volume-Synchronized Toxicity Tracking
        </h2>
        <p className="text-[10px] font-mono text-white/40 uppercase tracking-widest">Price (white) + VPIN (amber area) — dual-axis volume-time plot</p>
       </div>
      </div>

      <div className="text-[10px] text-white/40 font-mono mb-1 uppercase tracking-wider">Toxicity Over Volume-Time — Bucket Gridlines Mark Each V Quota</div>
      <div className="w-full bg-[#0a0b0d] border border-white/5 rounded-none mb-3" style={{ height: 260 }}>
       <ResponsiveContainer width="100%" height={260}>
        <ComposedChart data={chartData} margin={{ top: 8, right: 10, bottom: 6, left: 6 }}>
         <CartesianGrid stroke="#1e293b" opacity={0.12} strokeDasharray="2 2" verticalPoints={
          chartData.filter(d => d.tau % 10 === 0).map(d => d.tau)
         } />
         <XAxis dataKey="tau" stroke="rgba(255,255,255,0.4)" tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 7, fontFamily: 'JetBrains Mono' }}
          label={{ value: 'Volume Bucket (τ)', position: 'bottom', fill: 'rgba(255,255,255,0.4)', fontSize: 8 }}
          tickFormatter={(v: number) => `#${v}`} />
         <YAxis yAxisId="price" orientation="right" stroke="#e2e8f0" tick={{ fill: '#e2e8f0', fontSize: 7, fontFamily: 'JetBrains Mono' }}
          tickFormatter={(v: number) => `$${v.toFixed(1)}`} domain={['auto', 'auto']} />
         <YAxis yAxisId="vpin" orientation="left" stroke="#f59e0b" tick={{ fill: '#f59e0b', fontSize: 7, fontFamily: 'JetBrains Mono' }}
          tickFormatter={(v: number) => `${v}%`} domain={[0, 'auto']} />
         <Tooltip contentStyle={{ backgroundColor: '#090d16', borderColor: 'rgba(255,255,255,0.2)', borderRadius: '8px', fontSize: '10px', fontFamily: 'JetBrains Mono' }}
          formatter={(value: number, name: string) => [
           name === 'vpin' ? `${value.toFixed(2)}%` : `$${value.toFixed(2)}`,
           name === 'vpin' ? 'VPIN' : 'Price'
          ]} />
         <Legend wrapperStyle={{ fontSize: '9px', fontFamily: 'JetBrains Mono', color: 'rgba(255,255,255,0.4)' }} />
         <Area yAxisId="vpin" type="monotone" dataKey="vpin" stroke="#f59e0b" strokeWidth={1.5} fill="#f59e0b" fillOpacity={0.15} isAnimationActive={false} name="vpin" />
         <Line yAxisId="price" type="monotone" dataKey="price" stroke="#e2e8f0" strokeWidth={1.5} dot={false} isAnimationActive={false} name="price" />
         {shockIntensity > 0 && chartData.filter(d => d.isShock).length > 0 && (
          <ReferenceLine yAxisId="vpin" x={chartData.find(d => d.isShock)?.tau || 0} stroke="#ef4444" strokeWidth={1.5} strokeDasharray="4 2" label={{ value: 'SHOCK', position: 'top', fill: '#ef4444', fontSize: 8, fontFamily: 'JetBrains Mono' }} />
         )}
        </ComposedChart>
       </ResponsiveContainer>
      </div>

      <div className="flex items-center justify-center gap-4 text-[10px] font-mono text-white/40 mb-3">
       <span className="flex items-center gap-1"><span className="w-3 h-0.5 bg-[#e2e8f0] inline-block" /> Price</span>
       <span className="flex items-center gap-1"><span className="w-3 h-2 bg-[#f59e0b] opacity-40 rounded inline-block" /> VPIN</span>
       {shockIntensity > 0 && <span className="flex items-center gap-1"><span className="w-3 h-0.5 bg-[#ef4444] inline-block" style={{ borderTop: '2px dashed #ef4444' }} /> Shock</span>}
       <span className="flex items-center gap-1"><span className="w-3 h-0.5 bg-[#1e293b] inline-block" style={{ borderTop: '1px dashed #1e293b' }} /> Bucket</span>
      </div>

      <div className="text-[10px] text-white/40 font-mono mb-1 uppercase tracking-wider">Volume Imbalance per Bucket — Green (Buy) / Red (Sell) Dominance</div>
      <div className="w-full bg-[#0a0b0d] border border-white/5 rounded-none mb-3" style={{ height: 80 }}>
       <ResponsiveContainer width="100%" height={80}>
        <ComposedChart data={chartData} margin={{ top: 2, right: 10, bottom: 2, left: 6 }}>
         <CartesianGrid stroke="#1e293b" opacity={0.08} strokeDasharray="3 3" />
         <XAxis dataKey="tau" stroke="rgba(255,255,255,0.4)" tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 6, fontFamily: 'JetBrains Mono' }} hide />
         <YAxis stroke="rgba(255,255,255,0.4)" tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 6, fontFamily: 'JetBrains Mono' }}
          tickFormatter={(v: number) => `${(v / 1000).toFixed(0)}K`} />
         <Tooltip contentStyle={{ backgroundColor: '#090d16', borderColor: 'rgba(255,255,255,0.2)', borderRadius: '8px', fontSize: '10px', fontFamily: 'JetBrains Mono' }} />
         <Bar dataKey="vBuy" stackId="vol" fill="#10b981" opacity={0.6} isAnimationActive={false} name="Buy Vol" />
         <Bar dataKey="vSell" stackId="vol" fill="#ef4444" opacity={0.6} isAnimationActive={false} name="Sell Vol" />
        </ComposedChart>
       </ResponsiveContainer>
      </div>

      <div className="grid grid-cols-3 gap-2">
       <div className="text-center bg-[#0a0b0d] p-2 rounded border border-white/5/60">
        <p className="text-[10px] font-mono text-white/40">Bucket Size</p>
        <p className="text-xs font-bold text-amber-400 font-mono">{(bucketSize / 1000).toFixed(0)}K</p>
       </div>
       <div className="text-center bg-[#0a0b0d] p-2 rounded border border-white/5/60">
        <p className="text-[10px] font-mono text-white/40">Window N</p>
        <p className="text-xs font-bold text-cyan-400 font-mono">{windowN}</p>
       </div>
       <div className="text-center bg-[#0a0b0d] p-2 rounded border border-white/5/60">
        <p className="text-[10px] font-mono text-white/40">Peak VPIN</p>
        <p className="text-xs font-bold text-amber-400 font-mono">{(maxVPIN * 100).toFixed(1)}%</p>
       </div>
      </div>

      <div className="mt-3 text-xs font-mono text-white/40 bg-[#0a0b0d] p-3 rounded-none border border-white/5 leading-relaxed">
       <span className="text-white/40 font-bold">Interaction Physics:</span> Decreasing the Bucket Size (V) compresses gridlines and makes the amber VPIN curve jagged and spiky — micro-level toxicity pops out. Injecting an aggressive shock mid-stream via the Shock Intensity slider sends the VPIN area chart surging toward 100%. The white price line snaps downward (sell shock) or upward (buy shock), demonstrating that order flow toxicity precedes liquidity-driven price dislocations.
      </div>
     </div>
    </div>
   </div>
  </div>
 );
};
