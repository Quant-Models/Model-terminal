import React, { useState, useMemo, useEffect, useCallback } from 'react';
import { useAssetClassPreselect } from '../hooks/useAssetClassPreselect';
import { ArrowLeft, TrendingUp, Cpu, GitFork, Gauge, Target } from 'lucide-react';
import { Area, XAxis, YAxis, Tooltip, CartesianGrid, ResponsiveContainer, ReferenceLine, Scatter, ComposedChart, Line } from 'recharts';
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
      onChange={e => { const v = parseFloat(e.target.value.replace(/[$,%,K]/g, '')); if (!isNaN(v) && v >= min && v <= max) onChange(v); }}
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

interface ISFill {
  t: number; price: number; shares: number; isFavorable: boolean;
}

interface ISInterval {
  t: number; price: number; fillPrice: number; sharesExecuted: number;
  cumulativeShares: number; cumulativeIS: number; executionCost: number;
  opportunityCost: number; participationRate: number; trackingError: number;
  remainingShares: number;
}

interface ISResult {
  intervals: ISInterval[];
  fills: ISFill[];
  totalIS: number;
  totalIS_bps: number;
  executionCost: number;
  opportunityCost: number;
  avgFillPrice: number;
  arrivalPrice: number;
  fillRate: number;
  qualityGrade: string;
  maxParticipation: number;
}

function computeISEngine(
  Q: number, T: number, arrivalPrice: number, sigma: number, eta: number,
  vBase: number, vMax: number, kappa: number
): ISResult {
  const steps = 60;
  const dt = T / steps;
  const prices: number[] = [arrivalPrice];
  for (let i = 1; i <= steps; i++) {
    const shock = sigma * (Math.random() - 0.5) * Math.sqrt(dt / 60);
    prices.push(+(prices[i - 1] * (1 + shock)).toFixed(4));
  }

  const intervals: ISInterval[] = [];
  const fills: ISFill[] = [];
  let remaining = Q;
  let cumulativeExecCost = 0;
  let cumShares = 0;
  let baseSlice = Q / steps;
  let maxPart = 0;

  for (let i = 0; i < steps; i++) {
    const t = i * dt;
    const price = prices[i];

    const realizedIS = cumulativeExecCost;
    const idealProgress = Q * (i / steps);
    const trackingError = cumShares - idealProgress;

    let partRate = vBase * (1 + kappa * (trackingError / (sigma * Math.sqrt(Math.max(t, 1)))));
    partRate = Math.max(1, Math.min(vMax * 100, partRate)) / 100;
    maxPart = Math.max(maxPart, partRate);

    const slice = Math.min(remaining, Math.round(baseSlice * (1 + partRate - vBase)));
    const fillPrice = price * (1 + eta * (slice / Math.max(Q, 1)));
    const execCost = (fillPrice - arrivalPrice) * slice;
    cumulativeExecCost += execCost;
    cumShares += slice;
    remaining -= slice;

    const oppCost = (arrivalPrice - price) * remaining;

    intervals.push({
      t: +t.toFixed(1),
      price: +price.toFixed(4),
      fillPrice: +fillPrice.toFixed(4),
      sharesExecuted: slice,
      cumulativeShares: cumShares,
      cumulativeIS: +(cumulativeExecCost + Math.max(0, oppCost)).toFixed(2),
      executionCost: +cumulativeExecCost.toFixed(2),
      opportunityCost: +Math.max(0, oppCost).toFixed(2),
      participationRate: +(partRate * 100).toFixed(1),
      trackingError: +trackingError.toFixed(0),
      remainingShares: remaining,
    });

    if (slice > 0) {
      fills.push({
        t: +t.toFixed(1),
        price: +fillPrice.toFixed(4),
        shares: slice,
        isFavorable: fillPrice <= arrivalPrice,
      });
    }

    if (remaining <= 0) break;
  }

  const totalIS = cumulativeExecCost + Math.max(0, (arrivalPrice - prices[steps - 1]) * remaining);
  const totalIS_bps = arrivalPrice * Q > 0 ? (totalIS / (arrivalPrice * Q)) * 10000 : 0;
  const fillRate = Q > 0 ? (cumShares / Q) * 100 : 0;
  const avgFillPrice = fills.length > 0 ? fills.reduce((s, f) => s + f.price, 0) / fills.length : arrivalPrice;

  let qualityGrade = 'D';
  if (totalIS_bps < 5) qualityGrade = 'A+';
  else if (totalIS_bps < 15) qualityGrade = 'A';
  else if (totalIS_bps < 30) qualityGrade = 'B';
  else if (totalIS_bps < 50) qualityGrade = 'C';

  return {
    intervals, fills,
    totalIS: +totalIS.toFixed(2),
    totalIS_bps: +totalIS_bps.toFixed(2),
    executionCost: +cumulativeExecCost.toFixed(2),
    opportunityCost: +Math.max(0, (arrivalPrice - prices[steps - 1]) * remaining).toFixed(2),
    avgFillPrice: +avgFillPrice.toFixed(4),
    arrivalPrice,
    fillRate: +fillRate.toFixed(1),
    qualityGrade,
    maxParticipation: +(maxPart * 100).toFixed(1),
  };
}

export const ImplementationShortfallWorkspace: React.FC<{ onBack?: () => void }> = ({ onBack }) => {
  const [orderQty, setOrderQty] = useState(100000);
  const [horizon, setHorizon] = useState(60);
  const [arrivalPrice, setArrivalPrice] = useState(100.00);
  const [volatility, setVolatility] = useState(0.020);
  const [impact, setImpact] = useState(0.10);
  const [vBase, setVBase] = useState(0.10);
  const [vMax, setVMax] = useState(0.30);
  const [kappa, setKappa] = useState(1.0);
   const [latencyMs, setLatencyMs] = useState(0);
   const [dataMode, setDataMode] = useState<DataMode>('synthetic');
   const [symbol, setSymbol] = useState('');
  useAssetClassPreselect(setSymbol);

   const engineResult = useMemo(() => {
     const t0 = performance.now();
     const result = computeISEngine(orderQty, horizon, arrivalPrice, volatility, impact, vBase, vMax, kappa);
     const t1 = performance.now();
     setLatencyMs(Math.round((t1 - t0) * 10) / 10);
     return result;
   }, [orderQty, horizon, arrivalPrice, volatility, impact, vBase, vMax, kappa]);

    const handleSnapshotReady = useCallback((snapshot: InstrumentSnapshot) => {
    setDataMode('live');
  }, []);

  const { data: candles, loading: candlesLoading } = useCandleData(symbol, { enabled: dataMode === 'live' });
   const { liveParams } = useModelData('IMPLEMENTATION_SHORTFALL', symbol, dataMode === 'live');

   useEffect(() => {
    if (dataMode === 'live') {
     if (liveParams.returns != null) { /* set returns state */ }
     if (liveParams.volumes != null) { /* set volumes state */ }
     if (liveParams.prices != null) { /* set prices state */ }
    }
   }, [dataMode, liveParams]);

  const chartData = useMemo(() => {
    return engineResult.intervals.map(pt => ({
      t: pt.t, cumulativeIS: pt.cumulativeIS, participationRate: pt.participationRate,
    }));
  }, [engineResult.intervals]);

  const fillData = useMemo(() => {
    return engineResult.fills.map(f => ({
      t: f.t, fillIs: +(f.price - engineResult.arrivalPrice).toFixed(2), size: Math.max(20, Math.min(80, f.shares / orderQty * 200)),
      favorable: f.isFavorable,
    }));
  }, [engineResult.fills]);

  const gradeColor = useMemo(() => {
    switch (engineResult.qualityGrade) {
      case 'A+': return '#10b981';
      case 'A': return '#22c55e';
      case 'B': return '#f59e0b';
      case 'C': return '#ef4444';
      default: return '#dc2626';
    }
  }, [engineResult.qualityGrade]);

  return (
   <div className="h-full w-full overflow-y-auto custom-scrollbar antialiased engine-workspace-wrapper" style={{ backgroundColor: '#0a0b0d' }}>
    <div className="max-w-7xl mx-auto px-4 sm:px-8 py-6 space-y-5">
      {/* HEADER */}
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
        IS
       </div>
       <div>
        <h1 className="text-xl font-bold text-white tracking-tight">Implementation Shortfall</h1>
        <p className="text-sm text-white/40">Adaptive benchmark-cost execution — tracking error driven participation</p>
       </div>
       <div className="ml-auto">
        <InstrumentPicker symbol={symbol} onSymbolChange={setSymbol} loading={candlesLoading} onSnapshotReady={handleSnapshotReady} />
       </div>
       <div className="ml-auto hidden sm:flex items-center gap-3">
        <div className="flex items-center gap-1.5 text-xs font-mono text-white/40 bg-[#0a0b0d]/60 px-3 py-1.5 rounded-none border border-white/5">
         <Cpu size={12} className="text-cyan-400" />
         <span className="text-emerald-400">IS ADAPTIVE ENGAGED</span>
         <span className="text-white/40 mx-1">|</span>
         <span className="text-white/40">rate={engineResult.maxParticipation}%</span>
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
          <div className="pillar1-classic-typeset"><BlockMath math="\text{IS} = \underbrace{\sum (P_{\text{fill},i} - P_{\text{arrival}}) \cdot q_i}_{\text{Execution Cost}} + \underbrace{(P_{\text{arrival}} - P_{\text{close}}) \cdot (Q - \sum q_i)}_{\text{Opportunity Cost}}" /></div>
          <div className="pillar1-classic-typeset"><BlockMath math="\text{IS}_{\text{bps}} = \frac{\text{IS}}{P_{\text{arrival}} \cdot Q} \times 10000" /></div>
          <div className="pillar1-classic-typeset"><BlockMath math="\epsilon_\tau = x_\tau^{\text{real}} - x_\tau^{\text{target}}" /></div>
         </div>
         <div className="latex-scroll-container flex flex-wrap items-center justify-center gap-x-6 gap-y-2 mt-3 pt-3 border-t border-white/5 px-4">
          <div className="pillar1-classic-typeset"><BlockMath math="v_\tau = v_{\text{base}} \cdot \left(1 + \kappa \cdot \frac{\epsilon_\tau}{\sigma \sqrt{\tau}}\right)" /></div>
          <div className="pillar1-classic-typeset"><BlockMath math="\text{clamped to } [v_{\min}, v_{\max}]" /></div>
          <div className="pillar1-classic-typeset"><BlockMath math="P_{\text{fill},i} = P_i \cdot (1 + \eta \cdot \frac{q_i}{Q})" /></div>
        </div>
        <div className="mt-3 flex items-center justify-center gap-3 sm:gap-6 text-xs text-white/40 font-mono leading-relaxed flex-wrap">
         <span>IS = Execution Cost + Opportunity Cost (Perold 1988)</span>
         <span>ϵτ = Tracking Error (shares ahead/behind schedule)</span>
         <span>vτ: Adaptive participation rate, clamped to [1%, vmax]</span>
         <span>κ: Adaptation sensitivity to tracking error</span>
         <span>η: Temporary market impact penalty on fill price</span>
        </div>
       </div>

       <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 w-full max-w-full">

       {/* PILLAR 2: INPUT PARAMETERS (LEFT) */}
       <div className="lg:col-span-4 fluid-card bg-[#0a0b0d] border border-white/5 rounded-none p-5 space-y-4">
        <div className="text-xs text-white font-semibold uppercase tracking-wider flex items-center gap-2">
         <GitFork size={14} className="text-cyan-400" />
         IS ADAPTIVE ENGINE CONFIGURATION
        </div>
        <div className="space-y-4">
         <h3 className="text-[11px] font-mono font-bold uppercase tracking-wider text-white/40 border-l-2 border-cyan-400 pl-2">
          Order Details
         </h3>

         <SliderInput label="Total Order Size (Q)" value={orderQty} min={10000} max={1000000} step={10000} decimals={0}
          subtext="Total shares to execute against arrival benchmark."
          formatValue={v => `${(v / 1000).toFixed(0)}K`}
          onChange={setOrderQty} accentColor="#10b981" />

         <SliderInput label="Time Horizon (T / Minutes)" value={horizon} min={1} max={480} step={5} decimals={0}
          subtext="Active trading window duration."
          formatValue={v => `${v} min`}
          onChange={setHorizon} accentColor="#06b6d4" />

         <SliderInput label="Arrival Benchmark ($P_{arrival}$)" value={arrivalPrice} min={10} max={500} step={0.5} decimals={2}
          subtext="Decision price at order entry — all slippage measured against this."
          formatValue={v => `$${v.toFixed(2)}`}
          onChange={setArrivalPrice} accentColor="#f59e0b" />

         <h3 className="text-[11px] font-mono font-bold uppercase tracking-wider text-white/40 border-l-2 border-cyan-400 pl-2 pt-3">
          Market Microstructure
         </h3>

         <SliderInput label="Asset Volatility (σ)" value={volatility} min={0.01} max={0.10} step={0.001} decimals={3}
          subtext="Price variance per unit time."
          formatValue={v => `${(v * 100).toFixed(1)}%`}
          onChange={setVolatility} accentColor="#3b82f6" />

         <SliderInput label="Temporary Impact Coeff (η)" value={impact} min={0.01} max={0.50} step={0.005} decimals={3}
          subtext="Order-book depth penalty on slice fills."
          onChange={setImpact} accentColor="#ef4444" />

         <h3 className="text-[11px] font-mono font-bold uppercase tracking-wider text-white/40 border-l-2 border-white/40 pl-2 pt-3">
          Adaptive Control
         </h3>

         <SliderInput label="Base Participation (v_base)" value={vBase} min={0.01} max={0.50} step={0.01} decimals={2}
          subtext="Default fraction of interval volume targeted."
          formatValue={v => `${(v * 100).toFixed(0)}%`}
          onChange={setVBase} accentColor="#a855f7" />

         <SliderInput label="Participation Cap (v_max)" value={vMax} min={0.05} max={0.80} step={0.05} decimals={2}
          subtext="Maximum participation rate to prevent information leakage."
          formatValue={v => `${(v * 100).toFixed(0)}%`}
          onChange={setVMax} accentColor="#10b981" />

         <SliderInput label="Adaptation Sensitivity (κ)" value={kappa} min={0} max={5} step={0.1} decimals={1}
          subtext="0 = naive VWAP slicing, 5 = hyper-aggressive tracking error correction."
          onChange={setKappa} accentColor="#06b6d4" />
        </div>
       </div>

       {/* PILLAR 3: DETAILED OUTPUT MATRIX (CENTER) */}
       <div className="lg:col-span-4 fluid-card bg-[#0a0b0d] border border-white/5 rounded-none p-5 flex flex-col gap-4">

        {/* A) Governing Cost Function */}
        <div>
         <div className="text-[11px] font-mono font-bold uppercase tracking-wider text-white/40 border-l-2 border-cyan-400 pl-2 mb-2.5">
          Governing Cost Identity
         </div>
         <div className="bg-[#0a0b0d] border border-white/5 rounded-none divide-y divide-white/5">
          <div className="flex items-center justify-center px-3 py-2.5">
           <span className="text-[11px] font-mono text-white/50">IS = Σ(Pfill,i - Pᴀʀʀɪᴠᴀʟ)·qi + (Pᴀʀʀɪᴠᴀʟ - Pᴄʟᴏsᴇ)·(Q - Σqi)</span>
          </div>
          <div className="flex items-center justify-center px-3 py-2.5">
           <span className="text-[11px] font-mono text-white/50">vτ = vbase · (1 + κ · ετ / (σ · √τ)) clamped to [1%, vmax]</span>
          </div>
         </div>
        </div>

        {/* B) Execution Efficiency Metrics */}
        <div>
         <div className="text-[11px] font-mono font-bold uppercase tracking-wider text-white/40 border-l-2 border-emerald-400/30 pl-2 mb-2.5">
          Execution Efficiency Metrics
         </div>
         <div className="bg-[#0a0b0d] border border-white/5 rounded-none p-3 text-center">
          <p className="text-[10px] font-mono text-white/40 uppercase tracking-widest mb-1">Total Implementation Shortfall</p>
          <p className="text-3xl font-bold font-mono tracking-tight" style={{ color: '#10b981', textShadow: '0 0 20px rgba(222,255,154,0.3), 0 0 40px rgba(222,255,154,0.15)' }}>
           ${engineResult.totalIS.toFixed(2)}
          </p>
          <div className="flex justify-center gap-6 mt-2 text-xs font-mono">
           <div>
            <p className="text-white/40">Shortfall (BPS)</p>
            <p className="text-lg font-bold text-cyan-400">{engineResult.totalIS_bps.toFixed(2)}</p>
           </div>
           <div>
            <p className="text-white/40">Fill Rate</p>
            <p className="text-lg font-bold text-emerald-400">{engineResult.fillRate}%</p>
           </div>
           <div>
            <p className="text-white/40">Quality</p>
            <p className="text-lg font-bold" style={{ color: gradeColor }}>{engineResult.qualityGrade}</p>
           </div>
          </div>
         </div>
         <div className="grid grid-cols-3 gap-1.5 mt-1.5">
          <div className="bg-[#0a0b0d] border border-white/5 rounded-none p-2 text-center">
           <p className="text-[9px] font-mono text-white/40 uppercase tracking-wider">Execution Cost</p>
           <p className="text-sm font-bold font-mono text-amber-400">${engineResult.executionCost.toFixed(2)}</p>
          </div>
          <div className="bg-[#0a0b0d] border border-white/5 rounded-none p-2 text-center">
           <p className="text-[9px] font-mono text-white/40 uppercase tracking-wider">Opportunity Cost</p>
           <p className="text-sm font-bold font-mono text-cyan-400">${engineResult.opportunityCost.toFixed(2)}</p>
          </div>
          <div className="bg-[#0a0b0d] border border-white/5 rounded-none p-2 text-center">
           <p className="text-[9px] font-mono text-white/40 uppercase tracking-wider">Avg Fill Price</p>
           <p className="text-sm font-bold font-mono text-rose-400">${engineResult.avgFillPrice.toFixed(2)}</p>
          </div>
         </div>
        </div>

        {/* C) Adaptive Execution Ledger */}
        <div>
         <div className="text-[11px] font-mono font-bold uppercase tracking-wider text-white/40 border-l-2 border-purple-400 pl-2 mb-2.5">
          Adaptive Execution Ledger
         </div>
         <div className="bg-[#0a0b0d] border border-white/5 rounded-none overflow-hidden">
          <div className="grid grid-cols-4 text-[10px] font-mono font-bold text-white/30 uppercase tracking-wider px-3 py-1.5 bg-[#0a0b0d]/80 border-b border-white/5">
           <span>Time</span>
           <span className="text-center">Shares</span>
           <span className="text-right">Rate</span>
           <span className="text-right">Remain</span>
          </div>
          <div className="max-h-[130px] overflow-y-auto custom-scrollbar divide-y divide-white/5">
           {engineResult.intervals.filter((_, i) => i % 5 === 0 || i === engineResult.intervals.length - 1).map((row, i) => (
            <div key={i} className="grid grid-cols-4 text-[11px] font-mono px-3 py-1.5">
             <span className="text-white/50">{row.t.toFixed(1)}</span>
             <span className="text-center text-white/70">{row.sharesExecuted.toLocaleString()}</span>
             <span className="text-right text-white/70">{row.participationRate}%</span>
             <span className="text-right text-white/50">{row.remainingShares.toLocaleString()}</span>
            </div>
           ))}
          </div>
         </div>
        </div>

        {/* D) Execution Sentinel Guardrail */}
        <div>
         <div className="text-[11px] font-mono font-bold uppercase tracking-wider text-white/40 border-l-2 border-amber-400 pl-2 mb-2.5">
          Execution Sentinel Guardrail
         </div>
         <div className="bg-[#0a0b0d] border border-white/5 rounded-none p-3 text-center">
          {engineResult.totalIS_bps > 30 ? (
           <p className="text-xs font-mono font-bold text-rose-400" style={{ animation: 'isBlink 1s step-end infinite' }}>
            [ WARNING // EXCESSIVE SHORTFALL // ADAPTIVE THRESHOLD BREACHED // OPTIMIZE PARAMETERS ]
           </p>
          ) : engineResult.totalIS_bps > 15 ? (
           <p className="text-xs font-mono font-bold text-amber-400">
            CAUTION // ELEVATED SHORTFALL // TRACKING ERROR ABOVE BASELINE
           </p>
          ) : (
           <p className="text-xs font-mono font-bold text-emerald-400">
            EXECUTION PATH: OPTIMIZED // ARRIVAL BENCHMARK PRESERVED
           </p>
          )}
         </div>
        </div>

        <style>{`@keyframes isBlink { 50% { opacity: 0; } }`}</style>
       </div>

       {/* PILLAR 4: LIVE OUTPUT ANIMATION (RIGHT) */}
       <div className="lg:col-span-4 fluid-card bg-[#0a0b0d] border border-white/5 rounded-none p-5">
        <div className="flex items-center justify-between border-b border-white/5 pb-2 mb-3">
         <div>
          <h2 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2">
           <Target size={14} className="text-cyan-400" />
           Cumulative IS P&L Curve
          </h2>
          <p className="text-[10px] font-mono text-white/40 uppercase tracking-widest">Implementation shortfall vs. arrival benchmark — fills over time</p>
         </div>
        </div>

        <div className="w-full bg-[#0a0b0d] border border-white/5 rounded-none" style={{ height: 360 }}>
         <ResponsiveContainer width="100%" height={360}>
          <ComposedChart data={chartData} margin={{ top: 16, right: 14, bottom: 12, left: 10 }}>
           <defs>
            <linearGradient id="isGrad" x1="0" y1="0" x2="0" y2="1">
             <stop offset="0%" stopColor="#06b6d4" stopOpacity={0.35} />
             <stop offset="100%" stopColor="#06b6d4" stopOpacity={0.02} />
            </linearGradient>
            <linearGradient id="isGradWarn" x1="0" y1="0" x2="0" y2="1">
             <stop offset="0%" stopColor="#ef4444" stopOpacity={0.35} />
             <stop offset="100%" stopColor="#ef4444" stopOpacity={0.02} />
            </linearGradient>
           </defs>
           <CartesianGrid stroke="#1e293b" opacity={0.12} strokeDasharray="3 3" />
           <XAxis dataKey="t" stroke="rgba(255,255,255,0.4)" tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 9, fontFamily: 'JetBrains Mono' }}
            label={{ value: 'Time (minutes)', position: 'bottom', fill: 'rgba(255,255,255,0.4)', fontSize: 10 }}
            domain={[0, horizon]} />
           <YAxis yAxisId="is" stroke="rgba(255,255,255,0.4)" tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 9, fontFamily: 'JetBrains Mono' }}
            domain={['auto', 'auto']}
            label={{ value: 'Cumulative IS ($)', angle: -90, position: 'insideLeft', fill: 'rgba(255,255,255,0.4)', fontSize: 10, style: { textAnchor: 'middle' } }} />
           <YAxis yAxisId="rate" orientation="right" stroke="rgba(255,255,255,0.4)" tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 9, fontFamily: 'JetBrains Mono' }}
            tickFormatter={(v: number) => `${v}%`}
            domain={[0, 100]}
            label={{ value: 'Part. Rate', angle: 90, position: 'insideRight', fill: 'rgba(255,255,255,0.4)', fontSize: 10, style: { textAnchor: 'middle' } }} />
           <Tooltip contentStyle={{ backgroundColor: '#090d16', borderColor: 'rgba(255,255,255,0.2)', borderRadius: '0px', fontSize: '10px', fontFamily: 'JetBrains Mono' }}
            formatter={(value: number, name: string) => {
             if (name === 'cumulativeIS') return [`$${value.toFixed(2)}`, 'Cumul. IS'];
             if (name === 'participationRate') return [`${value.toFixed(1)}%`, 'Part. Rate'];
             return [value, name];
            }} />
           <ReferenceLine y={0} yAxisId="is" stroke="rgba(255,255,255,0.2)" strokeWidth={0.5} strokeDasharray="4 4"
            label={{ value: 'Arrival Benchmark', position: 'right', fill: 'rgba(255,255,255,0.3)', fontSize: 8, fontFamily: 'JetBrains Mono' }} />
           <Area yAxisId="is" type="monotone" dataKey="cumulativeIS" stroke={engineResult.totalIS_bps > 30 ? '#ef4444' : '#06b6d4'} strokeWidth={2.5}
            fill={engineResult.totalIS_bps > 30 ? 'url(#isGradWarn)' : 'url(#isGrad)'} isAnimationActive={false} name="cumulativeIS" dot={false} />
           <Line yAxisId="rate" type="monotone" dataKey="participationRate" stroke="#a855f7" strokeWidth={1} strokeDasharray="3 3"
            isAnimationActive={false} name="participationRate" dot={false} />
           {fillData.map((n, i) => (
            <Scatter key={i} yAxisId="is" data={[{ t: n.t, fillIs: n.fillIs }]} shape={(props: any) => {
             const { cx, cy } = props;
             return <circle cx={cx} cy={cy} r={4} fill={n.favorable ? '#22c55e' : '#ef4444'} fillOpacity={0.8} stroke={n.favorable ? '#22c55e' : '#ef4444'} strokeWidth={1} />;
            }} name="Fill" />
           ))}
          </ComposedChart>
         </ResponsiveContainer>
        </div>

        <div className="mt-3 text-xs font-mono text-white/40 bg-[#0a0b0d] p-3 rounded-none border border-white/5 leading-relaxed">
          <span className="text-white/40 font-bold">Interaction Physics:</span> Base Participation UP <span className="text-cyan-400">accelerates fill accumulation</span> — IS curve steepens as more shares execute near arrival. Adaptation Sensitivity (κ) UP <span className="text-emerald-400">introduces oscillation in the participation rate</span> as the engine over-corrects for tracking error. Volatility UP <span className="text-rose-400">widens fill price scatter</span> around the arrival benchmark, degrading IS quality.
         </div>
       </div>
      </div>
    </div>
   </div>
  );
};
