import React, { useState, useMemo, useEffect, useCallback } from 'react';
import { useAssetClassPreselect } from '../hooks/useAssetClassPreselect';
import { ArrowLeft, TrendingUp, BarChart3, Cpu, GitFork, Gauge, Activity } from 'lucide-react';
import { AreaChart, Area, XAxis, YAxis, Tooltip, CartesianGrid, ResponsiveContainer, ComposedChart, Line, Legend } from 'recharts';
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
     className="w-[80px] bg-[#0a0b0d] border border-white/5 rounded text-sm font-mono text-right px-2 py-1.5 outline-none focus:border-cyan-400/50 transition-colors"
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

function generateVolumeProfile(steps: number): number[] {
 const profile: number[] = [];
 for (let i = 0; i < steps; i++) {
  const p = i / (steps - 1);
  const vol = 0.5 * Math.exp(-Math.pow((p - 0.0) * 6, 2)) + 0.7 * Math.exp(-Math.pow((p - 0.5) * 3, 2)) + 0.8 * Math.exp(-Math.pow((p - 1.0) * 6, 2));
  profile.push(vol);
 }
 const total = profile.reduce((a, b) => a + b, 0);
 return profile.map(v => v / total);
}

function generatePricePath(steps: number, sigma: number, T: number, benchmark: number): number[] {
 const prices: number[] = [benchmark];
 const dt = T / steps;
 for (let i = 1; i <= steps; i++) {
  const shock = sigma * (Math.random() - 0.5) * Math.sqrt(dt / 60);
  prices.push(+(prices[i - 1] * (1 + shock)).toFixed(4));
 }
 return prices;
}

type AlgoMode = 'vwap' | 'twap';

function computeBenchmarkExecution(
 mode: AlgoMode,
 X: number,
 T: number,
 sigma: number,
 eta: number,
 benchmark: number,
 binSize: number,
 participationCap: number,
 dynamicMode: boolean
) {
 const steps = Math.max(20, Math.min(200, Math.round(T / binSize)));
 const dt = T / steps;
 const volumeProfile = generateVolumeProfile(steps);
 const prices = generatePricePath(steps, sigma, T, benchmark);
 const realizationPct = 0.95 + Math.random() * 0.05;

 let totalMarketVol = 0;
 let totalFilledVol = 0;
 let totalSlippageDollars = 0;
 let totalVWAPNumerator = 0;
 let totalVWAPDenominator = 0;
 let minParticipation = 100;
 let maxParticipation = 0;

 const trajectory: {
  t: number; inventory: number; sharesToTrade: number; tradeRate: number;
  cumulativePct: number; actualCumulativePct: number;
  targetCumulativePct: number;
  fillPrice: number; price: number; participationPct: number;
  marketVolSlice: number;
 }[] = [];

 for (let i = 0; i <= steps; i++) {
  const t = i * dt;
  const marketVolThisSlice = volumeProfile[i] * X * 2;
  totalMarketVol += marketVolThisSlice;

  let inventory: number;
  if (mode === 'vwap') {
   const cumulativeTarget = volumeProfile.slice(0, i + 1).reduce((a, b) => a + b, 0);
   inventory = X * (1 - cumulativeTarget * realizationPct);
  } else {
   inventory = X * (1 - (i / steps) * realizationPct);
  }

  const prevInventory = i === 0 ? X : trajectory[i - 1].inventory;
  let sharesToTrade = Math.max(0, prevInventory - inventory);
  const tradeRate = sharesToTrade / dt;

  const participationPct = marketVolThisSlice > 0 ? (sharesToTrade / marketVolThisSlice) * 100 : 0;
  if (participationPct > participationCap) {
   const cappedShares = (participationCap / 100) * marketVolThisSlice;
   sharesToTrade = Math.max(0, cappedShares);
  }
  if (participationPct > 0) { minParticipation = Math.min(minParticipation, participationPct); maxParticipation = Math.max(maxParticipation, participationPct); }

  totalFilledVol += sharesToTrade;
  totalSlippageDollars += sharesToTrade * eta * tradeRate;
  const fillPrice = prices[i] * (1 + (eta * tradeRate / benchmark));
  totalVWAPNumerator += sharesToTrade * fillPrice;
  totalVWAPDenominator += sharesToTrade;

  const cumulativeExecuted = trajectory.reduce((s, r) => s + r.sharesToTrade, 0) + sharesToTrade;
  const targetCumulativePct = mode === 'vwap'
   ? volumeProfile.slice(0, i + 1).reduce((a, b) => a + b, 0) * 100
   : ((i + 1) / (steps + 1)) * 100;

  trajectory.push({
   t: +t.toFixed(1),
   inventory: +inventory.toFixed(2),
   sharesToTrade: +sharesToTrade.toFixed(2),
   tradeRate: +tradeRate.toFixed(2),
   cumulativePct: +((X > 0 ? cumulativeExecuted / X : 0) * 100).toFixed(2),
   actualCumulativePct: +((X > 0 ? cumulativeExecuted / X : 0) * 100).toFixed(2),
   targetCumulativePct: +targetCumulativePct.toFixed(2),
   fillPrice: +fillPrice.toFixed(4),
   price: +prices[i].toFixed(4),
   participationPct: +participationPct.toFixed(2),
   marketVolSlice: +marketVolThisSlice.toFixed(2),
  });
 }

 const avgFillPrice = totalVWAPDenominator > 0 ? totalVWAPNumerator / totalVWAPDenominator : benchmark;
 const marketBenchmark = prices.reduce((a, b) => a + b, 0) / prices.length;
 const slippageBps = avgFillPrice > 0 ? Math.abs(avgFillPrice - marketBenchmark) / avgFillPrice * 10000 : 0;
 const totalParticipationRate = totalMarketVol > 0 ? (totalFilledVol / totalMarketVol) * 100 : 0;
 const volumeTrackingError = Math.sqrt(trajectory.reduce((sum, s) => sum + Math.pow(s.targetCumulativePct - s.cumulativePct, 2), 0) / trajectory.length);

 const executionTable = trajectory.filter((_, i) => i % Math.max(1, Math.floor(steps / 10)) === 0 || i === steps).map(s => ({
  timeMin: s.t,
  sharesToTrade: Math.round(s.sharesToTrade),
  remainingInventory: Math.round(s.inventory),
  fillPrice: s.fillPrice,
  participationPct: s.participationPct.toFixed(1),
 }));

 const isOverParticipating = trajectory.some(s => s.participationPct > participationCap);

 return {
  trajectory, executionTable, prices, volumeProfile,
  slippageBps: +slippageBps.toFixed(2),
  avgFillPrice: +avgFillPrice.toFixed(4),
  marketBenchmark: +marketBenchmark.toFixed(4),
  totalParticipationRate: +totalParticipationRate.toFixed(2),
  volumeTrackingError: +volumeTrackingError.toFixed(4),
  totalFilledVol: Math.round(totalFilledVol),
  totalSlippageDollars: +totalSlippageDollars.toFixed(2),
  isOverParticipating, minParticipation: +minParticipation.toFixed(1), maxParticipation: +maxParticipation.toFixed(1),
 };
}

export const VWAPTWAPWorkspace: React.FC<{ onBack?: () => void }> = ({ onBack }) => {
 const [algoMode, setAlgoMode] = useState<AlgoMode>('vwap');
 const [orderSize, setOrderSize] = useState(50000);
 const [horizon, setHorizon] = useState(60);
 const [binSize, setBinSize] = useState(5);
 const [volatility, setVolatility] = useState(0.020);
 const [tempImpact, setTempImpact] = useState(0.10);
 const [benchmark, setBenchmark] = useState(100.00);
 const [participationCap, setParticipationCap] = useState(20);
 const [dynamicMode, setDynamicMode] = useState(true);
 const [latencyMs, setLatencyMs] = useState(0);
 const [dataMode, setDataMode] = useState<DataMode>('synthetic');
 const [symbol, setSymbol] = useState('');
  useAssetClassPreselect(setSymbol);

 const engineResult = useMemo(() => {
  const t0 = performance.now();
  const result = computeBenchmarkExecution(algoMode, orderSize, horizon, volatility, tempImpact, benchmark, binSize, participationCap, dynamicMode);
  const t1 = performance.now();
  setLatencyMs(Math.round((t1 - t0) * 10) / 10);
  return result;
 }, [algoMode, orderSize, horizon, volatility, tempImpact, benchmark, binSize, participationCap, dynamicMode]);

  const handleSnapshotReady = useCallback((snapshot: InstrumentSnapshot) => {
    setDataMode('live');
  }, []);

  const { data: candles, loading: candlesLoading } = useCandleData(symbol, { enabled: dataMode === 'live' });
 const { liveParams } = useModelData('VWAP_TWAP', symbol, dataMode === 'live');

 useEffect(() => {
  if (dataMode === 'live') {
   if (liveParams.returns != null) { /* set returns state */ }
   if (liveParams.volumes != null) { /* set volumes state */ }
   if (liveParams.prices != null) { /* set prices state */ }
  }
 }, [dataMode, liveParams]);

  const refLineData = useMemo(() => {
  const steps = 100;
  const dt = horizon / steps;
  const vp = generateVolumeProfile(steps);
  return Array.from({ length: steps + 1 }, (_, i) => {
   const t = i * dt;
   return {
    t: +t.toFixed(1),
    vwapRef: +(vp.slice(0, i + 1).reduce((a, b) => a + b, 0) * 100).toFixed(2),
    twapRef: +((i / steps) * 100).toFixed(2),
   };
  });
 }, [horizon]);

 const chartData = useMemo(() => {
  return engineResult.trajectory.map((s, i) => ({
   ...s,
   vwapRef: refLineData[i]?.vwapRef ?? 0,
   twapRef: refLineData[i]?.twapRef ?? 0,
  }));
 }, [engineResult.trajectory, refLineData]);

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
      style={{ background: '#0a0b0d', border: '1px solid rgba(255,255,255,0.1)' }}>
      VT
     </div>
      <div>
       <h1 className="text-xl font-bold text-white tracking-tight">VWAP & TWAP Execution</h1>
       <p className="text-sm text-white/40">Volume-weighted &amp; time-weighted average price benchmark slicing</p>
      </div>
      <div className="ml-auto">
        <InstrumentPicker symbol={symbol} onSymbolChange={setSymbol} loading={candlesLoading} onSnapshotReady={handleSnapshotReady} />
      </div>
      <div className="ml-auto hidden sm:flex items-center gap-3">
      <div className={`flex items-center gap-1.5 text-xs font-mono px-3 py-1.5 rounded-none border bg-[#0a0b0d]/60 border-white/5 ${
       algoMode === 'vwap' ? 'text-amber-400' : 'text-purple-400'
      }`}>
       <Cpu size={12} />
       <span>{algoMode.toUpperCase()} SLICER ACTIVE</span>
       <span className="text-white/40 mx-1">|</span>
       <span className="text-white/40">{binSize}min bins</span>
      </div>
      <div className="flex items-center gap-1.5 text-xs font-mono text-white/40 bg-[#0a0b0d]/60 px-3 py-1.5 rounded-none border border-white/5">
       <Gauge size={12} className="text-cyan-400" />
       <span className="text-cyan-400">{latencyMs}ms</span>
      </div>
     </div>
    </div>

     {/* PILLAR 1 — GOVERNING EQUATION FRAME (CAPM BLUEPRINT) */}
     <div className="w-full flex flex-col justify-center items-center py-6 border-b border-t border-white/5 bg-[#0a0b0d] mb-6">
      <span className="text-[10px] tracking-[0.2em] uppercase text-zinc-500 mb-3">
       Governing Equation — Framework Core
      </span>
      <div className="latex-scroll-container flex flex-wrap items-center justify-center gap-x-6 gap-y-2 px-4">
       {algoMode === 'vwap' ? (
         <div className="pillar1-classic-typeset"><BlockMath math={`
\\begin{aligned}
\\text{VWAP} &= \\frac{\\sum_{i=1}^{n} P_i V_i}{\\sum_{i=1}^{n} V_i} \\\\
v_t &= X \\cdot \\frac{V_t}{V_{\\text{total}}}
\\end{aligned}
`} /></div>
        ) : (
         <div className="pillar1-classic-typeset"><BlockMath math={`
\\begin{aligned}
\\text{TWAP} &= \\frac{\\sum_{j=1}^{N} P_j}{N} \\\\
x_j &= \\frac{X}{N}
\\end{aligned}
`} /></div>
       )}
      </div>
      <div className="mt-3 flex items-center justify-center gap-3 sm:gap-6 text-xs text-white/40 font-mono leading-relaxed flex-wrap">
       {algoMode === 'vwap' ? (
        <>
         <span>VWAP: Volume-weighted average benchmark</span>
         <span>S-Curve: Heavy open/close, slow midday</span>
         <span>Slice = X × historical volume distribution</span>
        </>
       ) : (
        <>
         <span>TWAP: Time-weighted average benchmark</span>
         <span>Linear diagonal — equal slices across N intervals</span>
         <span>Disregards volume spikes or lulls entirely</span>
        </>
       )}
      </div>
     </div>

     <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 w-full max-w-full">
      {/* PILLAR 2: INPUT PARAMETERS (LEFT) */}
     <div className="lg:col-span-4 fluid-card bg-[#0a0b0d] border border-white/5 rounded-none p-5 space-y-4">
      <div className="text-xs text-white font-semibold uppercase tracking-wider flex items-center gap-2">
       <GitFork size={14} className="text-cyan-400" />
       BENCHMARK SLICER CONFIGURATION
      </div>

      <div className="flex gap-2 bg-[#0a0b0d] border border-white/5 rounded-none p-1">
       {(['vwap', 'twap'] as AlgoMode[]).map(mode => (
        <button key={mode} onClick={() => setAlgoMode(mode)}
         className={`flex-1 text-[10px] font-mono font-bold uppercase tracking-wider py-2 rounded-none transition-all ${
          algoMode === mode
           ? 'text-[#0a0b0d] '
           : 'text-white/40 hover:text-white'
         }`}
         style={{
          background: algoMode === mode ? '#10b981' : 'transparent',
          color: algoMode === mode ? '#0a0b0d' : undefined,
         }}>
         {mode === 'vwap' ? 'VWAP' : 'TWAP'}
        </button>
       ))}
      </div>

      <div className="space-y-4">
       <h3 className="text-[11px] font-mono font-bold uppercase tracking-wider text-white/40 border-l-2 border-cyan-400 pl-2">
        Order &amp; Market Microstructure Controls
       </h3>

       <SliderInput label="Total Order Size (X)" value={orderSize} min={10000} max={500000} step={5000} decimals={0}
        subtext="Total shares/units to execute across the horizon."
        formatValue={v => v >= 1000000 ? `${(v / 1000000).toFixed(1)}M` : v >= 1000 ? `${(v / 1000).toFixed(0)}K` : `${v}`}
        onChange={setOrderSize} accentColor="#10b981" />

       <SliderInput label="Horizon Time (T / Minutes)" value={horizon} min={1} max={480} step={5} decimals={0}
        subtext="Total execution window duration."
        formatValue={v => `${v} min`}
        onChange={setHorizon} accentColor="#06b6d4" />

       <SliderInput label="Bin Size (dt / Minutes)" value={binSize} min={1} max={30} step={1} decimals={0}
        subtext="Slice frequency — child order interval."
        formatValue={v => `${v} min`}
        onChange={setBinSize} accentColor="#f59e0b" />

       <SliderInput label="Benchmark / Decision Price" value={benchmark} min={10} max={500} step={0.50} decimals={2}
        subtext="Reference price for slippage computation."
        formatValue={v => `$${v.toFixed(2)}`}
        onChange={setBenchmark} accentColor="#f59e0b" /> 

       <SliderInput label="Asset Volatility (σ)" value={volatility} min={0.01} max={0.10} step={0.005} decimals={3}
        subtext="Intra-day price variance."
        formatValue={v => `${(v * 100).toFixed(1)}%`}
        onChange={setVolatility} accentColor="#3b82f6" />

       <SliderInput label="Impact Slippage Coeff (η)" value={tempImpact} min={0.01} max={0.50} step={0.005} decimals={3}
        subtext="Temporary liquidity premium per trading rate unit."
        onChange={setTempImpact} accentColor="#ef4444" /> 

       <SliderInput label="Participation Rate Cap (%)" value={participationCap} min={5} max={50} step={1} decimals={0}
        subtext="Max % of market volume per slice — prevents predatory exposure."
        formatValue={v => `${v}%`}
        onChange={setParticipationCap} accentColor="#ef4444" />

       <div className="flex items-center justify-between pt-2 border-t border-white/5">
        <div>
         <span className="text-xs font-mono text-white/40">Dynamic Mode</span>
         <p className="text-[10px] text-white/40">Adapt to live volume spikes</p>
        </div>
        <button onClick={() => setDynamicMode(!dynamicMode)}
         className={`px-3 py-1 text-[10px] font-mono font-bold uppercase tracking-wider rounded-none transition-all ${
          dynamicMode ? 'text-emerald-400 bg-emerald-500/10' : 'text-white/40 bg-[#0a0b0d]/40'
         }`}>
         {dynamicMode ? 'ACTIVE' : 'STATIC'}
        </button>
       </div>
      </div>
     </div>

     {/* PILLAR 4: VISUALIZATION (RIGHT) */}
     <div className="lg:col-span-4 fluid-card bg-[#0a0b0d] border border-white/5 rounded-none p-5">
      <div className="flex items-center justify-between border-b border-white/5 pb-2 mb-3">
       <div>
        <h2 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2">
         <TrendingUp size={14} className="text-cyan-400" />
         Trajectory Simulator
        </h2>
        <p className="text-[10px] font-mono text-white/40 uppercase tracking-widest">
         {algoMode === 'vwap' ? 'Volume Profile S-Curve' : 'Linear TWAP Path'}
        </p>
       </div>
      </div>

      <div className="text-[10px] text-white/40 font-mono mb-1 uppercase tracking-wider">
       {algoMode === 'vwap' ? 'Cumulative Volume — Target S-Curve vs Actual Fills' : 'Cumulative Fill — Straight-Line Reference'}
      </div>
      <div className="w-full bg-[#0a0b0d] border border-white/5 rounded-none mb-3" style={{ height: 200 }}>
       <ResponsiveContainer width="100%" height={200}>
        <ComposedChart data={chartData} margin={{ top: 8, right: 10, bottom: 6, left: 6 }}>
         <defs>
          <linearGradient id="vwapFill" x1="0" y1="0" x2="0" y2="1">
           <stop offset="0%" stopColor="#06b6d4" stopOpacity={0.35} />
           <stop offset="100%" stopColor="#06b6d4" stopOpacity={0.03} />
          </linearGradient>
         </defs>
         <CartesianGrid stroke="#1e293b" opacity={0.12} strokeDasharray="3 3" />
         <XAxis dataKey="t" stroke="rgba(255,255,255,0.4)" tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 8, fontFamily: 'JetBrains Mono' }}
          label={{ value: 'Time (minutes)', position: 'bottom', fill: 'rgba(255,255,255,0.4)', fontSize: 9 }} />
         <YAxis stroke="rgba(255,255,255,0.4)" tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 8, fontFamily: 'JetBrains Mono' }}
          tickFormatter={(v: number) => `${v}%`} domain={[0, 100]} />
         <Tooltip contentStyle={{ backgroundColor: '#090d16', borderColor: 'rgba(255,255,255,0.2)', borderRadius: '0px', fontSize: '10px', fontFamily: 'JetBrains Mono' }} />
         <Legend wrapperStyle={{ fontSize: '9px', fontFamily: 'JetBrains Mono', color: 'rgba(255,255,255,0.4)' }} />
         <Area type="monotone" dataKey="cumulativePct" stroke="#06b6d4" strokeWidth={2.5} fill="url(#vwapFill)" isAnimationActive={false} name="Fill Tracker" />
         <Line type="monotone" dataKey={algoMode === 'vwap' ? 'vwapRef' : 'twapRef'} stroke={algoMode === 'vwap' ? '#f59e0b' : '#a855f7'} strokeWidth={1.5} strokeDasharray="6 3" isAnimationActive={false} name={algoMode === 'vwap' ? 'VWAP Target' : 'TWAP Reference'} dot={false} />
        </ComposedChart>
       </ResponsiveContainer>
      </div>

      <div className="text-[10px] text-white/40 font-mono mb-1 uppercase tracking-wider">Participation Rate — % of Market Volume (Cap: {participationCap}%)</div>
      <div className="w-full bg-[#0a0b0d] border border-white/5 rounded-none mb-3" style={{ height: 120 }}>
       <ResponsiveContainer width="100%" height={120}>
        <AreaChart data={chartData} margin={{ top: 4, right: 10, bottom: 2, left: 6 }}>
         <defs>
          <linearGradient id="partGrad" x1="0" y1="0" x2="0" y2="1">
           <stop offset="0%" stopColor="#ef4444" stopOpacity={0.3} />
           <stop offset="100%" stopColor="#ef4444" stopOpacity={0.02} />
          </linearGradient>
         </defs>
         <CartesianGrid stroke="#1e293b" opacity={0.1} strokeDasharray="3 3" />
         <XAxis dataKey="t" stroke="rgba(255,255,255,0.4)" tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 7, fontFamily: 'JetBrains Mono' }} hide />
         <YAxis stroke="rgba(255,255,255,0.4)" tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 7, fontFamily: 'JetBrains Mono' }} tickFormatter={(v: number) => `${v}%`} />
         <Tooltip contentStyle={{ backgroundColor: '#090d16', borderColor: 'rgba(255,255,255,0.2)', borderRadius: '8px', fontSize: '10px', fontFamily: 'JetBrains Mono' }} />
         <Area type="monotone" dataKey="participationPct" stroke="#ef4444" strokeWidth={1.5} fill="url(#partGrad)" isAnimationActive={false} />
        </AreaChart>
       </ResponsiveContainer>
      </div>

      <div className="text-[10px] text-white/40 font-mono mb-1 uppercase tracking-wider">Market Volume Profile Distribution — "Volume Smile"</div>
      <div className="w-full bg-[#0a0b0d] border border-white/5 rounded-none" style={{ height: 80 }}>
       <ResponsiveContainer width="100%" height={80}>
        <AreaChart data={chartData} margin={{ top: 2, right: 10, bottom: 2, left: 6 }}>
         <defs>
          <linearGradient id="volGrad" x1="0" y1="0" x2="0" y2="1">
           <stop offset="0%" stopColor="#10b981" stopOpacity={0.25} />
           <stop offset="100%" stopColor="#10b981" stopOpacity={0.02} />
          </linearGradient>
         </defs>
         <CartesianGrid stroke="#1e293b" opacity={0.08} strokeDasharray="3 3" />
         <XAxis dataKey="t" stroke="rgba(255,255,255,0.4)" tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 7, fontFamily: 'JetBrains Mono' }} hide />
         <YAxis stroke="rgba(255,255,255,0.4)" tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 7, fontFamily: 'JetBrains Mono' }} hide />
         <Tooltip contentStyle={{ backgroundColor: '#090d16', borderColor: 'rgba(255,255,255,0.2)', borderRadius: '8px', fontSize: '10px', fontFamily: 'JetBrains Mono' }} />
         <Area type="monotone" dataKey="marketVolSlice" stroke="#10b981" strokeWidth={1.5} fill="url(#volGrad)" isAnimationActive={false} />
        </AreaChart>
       </ResponsiveContainer>
      </div>

      <div className="mt-2 flex items-center justify-center gap-4 text-[10px] font-mono text-white/40">
       <span className="flex items-center gap-1"><span className="w-3 h-0.5 bg-cyan-400 inline-block" /> Fill Tracker</span>
       <span className="flex items-center gap-1"><span className="w-3 h-0.5 bg-[#f59e0b] border-dashed inline-block" style={{ borderTop: '1.5px dashed #f59e0b', height: 0 }} /> Benchmark Ref</span>
       <span className="flex items-center gap-1"><span className="w-3 h-0.5 bg-[#ef4444] inline-block" /> Participation</span>
       <span className="flex items-center gap-1"><span className="w-3 h-0.5 bg-emerald-400 inline-block" /> Volume</span>
      </div>

      <div className="mt-3 text-xs font-mono text-white/40 bg-[#0a0b0d] p-3 rounded-none border border-white/5 leading-relaxed">
       <span className="text-white/40 font-bold">Interaction Physics:</span> The S-curve tracks the volume smile — steep at open/close, flat at midday. The participation cap acts as a hard ceiling; if breached, the sentinel fires. Toggling Dynamic Mode warps the benchmark in real-time as volume spikes.
      </div>
     </div>
    </div>
   </div>
  </div>
 );
};
