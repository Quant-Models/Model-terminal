import React, { useState, useMemo, useEffect, useCallback } from 'react';
import { useAssetClassPreselect } from '../hooks/useAssetClassPreselect';
import { ArrowLeft, TrendingUp, Cpu, Gauge, Activity, Sigma, RefreshCw, Target, AlertTriangle, BarChart3, Eye, DollarSign, Layers } from 'lucide-react';
import { ComposedChart, Line, Area, XAxis, YAxis, Tooltip, CartesianGrid, ResponsiveContainer, Legend, Bar, Scatter, ScatterChart, ReferenceLine, Cell } from 'recharts';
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

interface TradeData {
 t: number;
 xt: number;
 xtLabel: string;
 Vt: number;
 Mt: number;
 Pt: number;
 deltaP: number;
 adverseSelection: number;
 inventoryCost: number;
 processingCost: number;
}

interface MRRResult {
 trades: TradeData[];
 totalSpread: number;
 adverseSelectionPct: number;
 inventoryPct: number;
 processingPct: number;
 adverseSelectionVal: number;
 inventoryVal: number;
 processingVal: number;
 finalVt: number;
 finalPt: number;
}

function simulateMRR(
 theta: number, phi: number, gamma: number, rho: number, p0: number, nTrades: number
): MRRResult {
 const rng = seededRng(42);
 const trades: TradeData[] = [];
 let Vt = p0;
 let Mt = p0;
 let Pt = p0;
 let xPrev = 0;

 for (let t = 0; t < nTrades; t++) {
  const xMean = rho * xPrev;
  const xt = rng() < (xMean + 1) / 2 ? 1 : -1;
  const epsilon = (rng() - 0.5) * 0.02 * p0;
  const shock = theta * (xt - rho * xPrev);
  Vt = Vt + shock + epsilon;
  Mt = Vt + phi * xt;
  const dx = xt - xPrev;
  const mu = (rng() - 0.5) * 0.01 * p0;
  const deltaP = (theta + phi) * xt - (theta * rho + phi) * xPrev + gamma * dx + mu;
  Pt = Pt + deltaP;
  const adverseSelection = Math.abs(theta * (xt - rho * xPrev));
  const inventoryCost = Math.abs(phi * xt);
  const processingCost = Math.abs(gamma * dx);

  trades.push({
   t, xt, xtLabel: xt > 0 ? 'BUY' : 'SELL',
   Vt: +Vt.toFixed(4), Mt: +Mt.toFixed(4), Pt: +Pt.toFixed(4), deltaP: +deltaP.toFixed(4),
   adverseSelection: +adverseSelection.toFixed(4),
   inventoryCost: +inventoryCost.toFixed(4),
   processingCost: +processingCost.toFixed(4),
  });
  xPrev = xt;
 }

 const totalSpread = 2 * (theta + phi + gamma);
 const totalCost = theta + phi + gamma;
 const aS = totalCost > 0 ? (theta / totalCost) * 100 : 0;
 const iR = totalCost > 0 ? (phi / totalCost) * 100 : 0;
 const oP = totalCost > 0 ? (gamma / totalCost) * 100 : 0;

 return {
  trades,
  totalSpread, adverseSelectionPct: aS, inventoryPct: iR, processingPct: oP,
  adverseSelectionVal: theta, inventoryVal: phi, processingVal: gamma,
  finalVt: trades.length > 0 ? trades[trades.length - 1].Vt : p0,
  finalPt: trades.length > 0 ? trades[trades.length - 1].Pt : p0,
 };
}

export const MRRWorkspace: React.FC<{ onBack?: () => void }> = ({ onBack }) => {
 const [theta, setTheta] = useState(0.05);
 const [phi, setPhi] = useState(0.02);
 const [gamma, setGamma] = useState(0.01);
 const [rho, setRho] = useState(0.35);
 const [p0, setP0] = useState(100);
 const [nTrades, setNTrades] = useState(100);
 const [simKey, setSimKey] = useState(0);
 const [dataMode, setDataMode] = useState<DataMode>('synthetic');
 const [symbol, setSymbol] = useState('');
  useAssetClassPreselect(setSymbol);
  const handleSnapshotReady = useCallback((snapshot: InstrumentSnapshot) => {
    setDataMode('live');
  }, []);

  const { data: candles, loading: candlesLoading } = useCandleData(symbol, { enabled: dataMode === 'live' });
 const { liveParams } = useModelData('MRR_MODEL', symbol, dataMode === 'live');

 useEffect(() => {
  if (dataMode === 'live') {
   if (liveParams.returns != null) { /* set returns state */ }
   if (liveParams.volumes != null) { /* set volumes state */ }
   if (liveParams.prices != null) { /* set prices state */ }
  }
 }, [dataMode, liveParams]);

 const result = useMemo(() => simulateMRR(theta, phi, gamma, rho, p0, nTrades), [simKey, theta, phi, gamma, rho, p0, nTrades]);
 const { trades, totalSpread, adverseSelectionPct, inventoryPct, processingPct, adverseSelectionVal, inventoryVal, processingVal } = result;

 const chartData = useMemo(() => trades.map(t => ({
  t: t.t, Pt: +t.Pt.toFixed(2), Vt: +t.Vt.toFixed(2), xt: t.xt, xtLabel: t.xtLabel,
  spreadTop: Math.max(t.Pt, t.Vt) + (Math.abs(t.Pt - t.Vt) * 0.1),
  spreadBot: Math.min(t.Pt, t.Vt) - (Math.abs(t.Pt - t.Vt) * 0.1),
 })), [trades]);

 const adverseColor = adverseSelectionPct > 50 ? '#ef4444' : '#f59e0b';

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
      style={{ background: 'linear-gradient(135deg, rgba(6,182,212,0.15), rgba(16,185,129,0.1))', border: '1px solid rgba(6,182,212,0.2)', color: '#06b6d4' }}>
      MR
     </div>
     <div>
       <h1 className="text-xl font-bold text-white tracking-tight">Madhavan-Richardson-Roomans (MRR) Model</h1>
       <p className="text-sm text-white/40">Structural trade-by-trade spread decomposition — adverse selection, inventory, and processing costs</p>
      </div>
      <div className="ml-auto">
        <InstrumentPicker symbol={symbol} onSymbolChange={setSymbol} loading={candlesLoading} onSnapshotReady={handleSnapshotReady} />
      </div>
      <div className="ml-auto hidden sm:flex items-center gap-3">
      <div className="flex items-center gap-1.5 text-xs font-mono text-white/40 bg-[#0a0b0d]/60 px-3 py-1.5 rounded-none border border-white/5/60">
       <Cpu size={12} className="text-[#06b6d4]" />
       <span className="text-cyan-400">MRR ENGINE</span>
       <span className="text-white/40 mx-1">|</span>
       <span className="text-white/40">{nTrades} trades</span>
      </div>
      <div className="flex items-center gap-1.5 text-xs font-mono text-white/40 bg-[#0a0b0d]/60 px-3 py-1.5 rounded-none border border-white/5/60">
       <Layers size={12} className="text-[#06b6d4]" />
       <span className="text-[#06b6d4]">Spread = {totalSpread.toFixed(3)}</span>
      </div>
     </div>
    </div>

     {/* PILLAR 1 — GOVERNING EQUATION FRAME (CAPM BLUEPRINT) */}
     <div className="w-full flex flex-col justify-center items-center py-6 border-b border-t border-white/5 bg-[#0a0b0d] mb-6">
      <span className="text-[10px] tracking-[0.2em] uppercase text-zinc-500 mb-3">
       Governing Equation — Framework Core
      </span>
      <div className="latex-scroll-container flex flex-wrap items-center justify-center gap-x-6 gap-y-2 px-4">
        <div className="pillar1-classic-typeset"><BlockMath math="\\Delta P_t = (\\theta + \\phi)x_t - (\\theta\\rho + \\phi)x_{t-1} + \\gamma(x_t - x_{t-1}) + \\mu_t" /></div>
        <div className="pillar1-classic-typeset"><BlockMath math={`
\\begin{aligned}
\\text{Spread} &= 2(\\theta + \\phi + \\gamma) \\\\
\\text{Adverse\\%} &= \\frac{\\theta}{\\theta + \\phi + \\gamma}
\\end{aligned}
`} /></div>
      </div>
      <div className="mt-3 grid grid-cols-3 gap-2 text-[11px] text-white/40 font-mono leading-relaxed max-w-3xl mx-auto">
       <div className="bg-[#0a0b0d] p-2 rounded border border-white/5/60">
        <span className="text-rose-400 font-bold">Adverse Selection (θ):</span>
         <br />{'\u03B8'}(x_t - {'\u03C1'}x{'{t-1}'}) updates V_t
        <br />Permanent information impact
       </div>
       <div className="bg-[#0a0b0d] p-2 rounded border border-white/5/60">
        <span className="text-amber-400 font-bold">Inventory Holding (φ):</span>
        <br />M_t = V_t + φ·x_t
        <br />MM skew to balance inventory
       </div>
       <div className="bg-[#0a0b0d] p-2 rounded border border-white/5/60">
        <span className="text-sky-400 font-bold">Processing Cost (γ):</span>
        <br />γ·Δx_t transient friction
        <br />Fees, clearing, dealer rents
       </div>
      </div>
     </div>

    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">

     <div className="lg:col-span-4 fluid-card bg-[#0a0b0d] border border-white/5 rounded-none p-5 space-y-5">
      <div className="text-xs text-white font-semibold uppercase tracking-wider flex items-center gap-2">
       <Sigma size={14} className="text-[#06b6d4]" />
       STRUCTURAL PARAMETERS
      </div>
      <div className="space-y-4">
       <h3 className="text-[11px] font-mono font-bold uppercase tracking-wider text-white/40 border-l-2 border-[#06b6d4] pl-2">
        Spread Decomposition Controls
       </h3>

       <SliderInput label="Adverse Selection ($\\theta$)" value={theta} min={0} max={0.5} step={0.002} decimals={3}
        subtext="Permanent price impact per trade from informed flow."
        onChange={setTheta} accentColor="#ef4444" />

       <SliderInput label="Inventory Premium ($\\phi$)" value={phi} min={0} max={0.3} step={0.002} decimals={3}
        subtext="MM inventory imbalance compensation."
        onChange={setPhi} accentColor="#f59e0b" />

       <SliderInput label="Processing Fee ($\\gamma$)" value={gamma} min={0} max={0.15} step={0.001} decimals={3}
        subtext="Transient execution and clearing friction."
        onChange={setGamma} accentColor="#06b6d4" />

       <SliderInput label="Flow Persistence ($\\rho$)" value={rho} min={-1} max={1} step={0.01} decimals={2}
        subtext="Order flow autocorrelation (+1 = persistent institutional chains)."
        onChange={setRho} accentColor="#a855f7" />

       <SliderInput label="Base Price ($P_0$)" value={p0} min={20} max={500} step={1} decimals={2}
        subtext="Initial pricing anchor."
        formatValue={v => `$${v.toFixed(2)}`}
        onChange={setP0} accentColor="#10b981" />

       <SliderInput label="Trade Count ($N$)" value={nTrades} min={20} max={300} step={5} decimals={0}
        subtext="Sequential trades in the simulation window."
        onChange={setNTrades} accentColor="#10b981" />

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
       <div className="text-[10px] text-white/40 font-mono uppercase tracking-widest mb-2 text-center">Sequential Trade Decomposition — Three-Layer MRR Estimator</div>
       <div className="flex justify-center text-[10px] font-mono">
        <span className="text-white/40">Generate x_t ~ AR(1) with {'\u03C1'} update V{'{t-1}'} = V_t + {'\u03B8'}(x_t - {'\u03C1'}x{'{t-1}'}) + {'\u03B5'} compute M_t = V_t + {'\u03C6'}x_t execute P_t = P{'{t-1}'} + {'\u0394'}P_t</span>
       </div>
      </div>

      <div className="bg-[#0a0b0d] border border-white/5 rounded-none p-6 text-center">
       <p className="text-xs text-white/40 font-mono uppercase tracking-wider mb-2">Implied Total Spread</p>
       <div className="text-5xl font-extrabold font-mono tracking-tight text-cyan-400">
        {totalSpread.toFixed(3)}
       </div>
       <p className="text-[11px] text-white/40 font-mono mt-1">
        2(θ + φ + γ) = 2({theta.toFixed(3)} + {phi.toFixed(3)} + {gamma.toFixed(3)})
       </p>
      </div>

      <div className="bg-[#0a0b0d] border border-white/5 rounded-none p-5 space-y-3">
       <h3 className="text-xs text-white font-semibold uppercase tracking-wider flex items-center gap-2">
        <Activity size={12} className="text-[#06b6d4]" />
        Spread Component Decomposition Matrix
       </h3>
       <div className="border border-white/5 rounded-none overflow-hidden bg-[#0a0b0d] divide-y divide-slate-800/60">
        <div className="flex justify-between items-center px-4 py-3">
         <div>
          <span className="text-sm text-white/40 font-medium">Adverse Selection</span>
          <p className="text-[10px] text-white/40 font-mono">Permanent information asymmetry cost (θ)</p>
         </div>
         <span className="font-mono text-sm font-bold text-rose-400">
          {adverseSelectionPct.toFixed(1)}%
         </span>
        </div>
        <div className="flex justify-between items-center px-4 py-3">
         <div>
          <span className="text-sm text-white/40 font-medium">Inventory Holding</span>
          <p className="text-[10px] text-white/40 font-mono">MM risk premium for order imbalance (φ)</p>
         </div>
         <span className="font-mono text-sm font-bold text-amber-400">
          {inventoryPct.toFixed(1)}%
         </span>
        </div>
        <div className="flex justify-between items-center px-4 py-3">
         <div>
          <span className="text-sm text-white/40 font-medium">Order Processing</span>
          <p className="text-[10px] text-white/40 font-mono">Transient execution friction fee (γ)</p>
         </div>
         <span className="font-mono text-sm font-bold text-sky-400">
          {processingPct.toFixed(1)}%
         </span>
        </div>
        <div className="flex justify-between items-center px-4 py-3">
         <div>
          <span className="text-sm text-white/40 font-medium">θ (Adverse Selection)</span>
          <p className="text-[10px] text-white/40 font-mono">Scalar coefficient</p>
         </div>
         <span className="font-mono text-sm font-bold text-rose-400">{theta.toFixed(3)}</span>
        </div>
        <div className="flex justify-between items-center px-4 py-3">
         <div>
          <span className="text-sm text-white/40 font-medium">φ (Inventory)</span>
          <p className="text-[10px] text-white/40 font-mono">Scalar coefficient</p>
         </div>
         <span className="font-mono text-sm font-bold text-amber-400">{phi.toFixed(3)}</span>
        </div>
        <div className="flex justify-between items-center px-4 py-3">
         <div>
          <span className="text-sm text-white/40 font-medium">γ (Processing)</span>
          <p className="text-[10px] text-white/40 font-mono">Scalar coefficient</p>
         </div>
         <span className="font-mono text-sm font-bold text-sky-400">{gamma.toFixed(3)}</span>
        </div>
       </div>
      </div>

      <div className={`border rounded-none px-4 py-3 text-xs font-mono font-bold uppercase tracking-wider ${
       adverseSelectionPct > 60
        ? 'bg-rose-500/10 border-rose-500/30 text-rose-400 animate-pulse'
        : adverseSelectionPct > 40
        ? 'bg-amber-500/10 border-amber-500/30 text-amber-400'
        : 'bg-emerald-500/5 border-emerald-500/20 text-emerald-400'
      }`}>
       {adverseSelectionPct > 60
        ? '[ HIGH ADVERSE SELECTION // PERMANENT PRICE IMPACT DOMINATES // TOXIC FLOW ]'
        : adverseSelectionPct > 40
        ? '[ MODERATE INFORMATION ASYMMETRY // INVENTORY AND PROCESSING BALANCED ]'
        : 'MARKET: EFFICIENT — SPREAD DOMINATED BY FRICTIONAL TRANSACTION COSTS'}
      </div>
     </div>

     <div className="lg:col-span-4 fluid-card bg-[#0a0b0d] border border-white/5 rounded-none p-5">
      <div className="flex items-center justify-between border-b border-white/5 pb-2 mb-3">
       <div>
        <h2 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2">
         <Eye size={14} className="text-[#06b6d4]" />
         Intraday Microstructure Price Layering
        </h2>
        <p className="text-[10px] font-mono text-white/40 uppercase tracking-widest">Trade execution prices (P_t) vs efficient value (V_t) — three-layer decomposition</p>
       </div>
      </div>

      <div className="text-[10px] text-white/40 font-mono mb-1 uppercase tracking-wider">Price Layering — Trade Nodes (Green=Buy/Red=Sell) + Efficient Value (Cyan Line)</div>
      <div className="w-full bg-[#0a0b0d] border border-white/5 rounded-none mb-3" style={{ height: 260 }}>
       <ResponsiveContainer width="100%" height={260}>
        <ComposedChart data={chartData} margin={{ top: 8, right: 10, bottom: 6, left: 6 }}>
         <CartesianGrid stroke="#1e293b" opacity={0.08} strokeDasharray="3 3" />
         <XAxis dataKey="t" stroke="rgba(255,255,255,0.4)" tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 7, fontFamily: 'JetBrains Mono' }}
          label={{ value: 'Trade Sequence (t)', position: 'bottom', fill: 'rgba(255,255,255,0.4)', fontSize: 8 }} />
         <YAxis stroke="rgba(255,255,255,0.4)" tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 7, fontFamily: 'JetBrains Mono' }}
          tickFormatter={(v: number) => `$${v.toFixed(1)}`} domain={['auto', 'auto']} />
         <Tooltip contentStyle={{ backgroundColor: '#090d16', borderColor: 'rgba(255,255,255,0.2)', borderRadius: '8px', fontSize: '10px', fontFamily: 'JetBrains Mono' }}
          formatter={(value: number, name: string) => [`$${value.toFixed(2)}`, name === 'Pt' ? 'Exec Price (P_t)' : name === 'Vt' ? 'Efficient Value (V_t)' : name]} />
         <Legend wrapperStyle={{ fontSize: '9px', fontFamily: 'JetBrains Mono', color: 'rgba(255,255,255,0.4)' }} />
         <Line type="monotone" dataKey="Vt" stroke="#06b6d4" strokeWidth={2.5} dot={false} isAnimationActive={false} name="Vt" />
         <Scatter dataKey="Pt" isAnimationActive={false} name="Pt">
          {chartData.map((entry, idx) => (
           <Cell key={idx} fill={entry.xt > 0 ? '#10b981' : '#ef4444'} fillOpacity={0.8} />
          ))}
         </Scatter>
        </ComposedChart>
       </ResponsiveContainer>
      </div>

      <div className="flex items-center justify-center gap-4 text-[10px] font-mono text-white/40 mb-3">
       <span className="flex items-center gap-1"><span className="w-3 h-2 bg-[#10b981] rounded-none inline-block" /> Buy (x=+1)</span>
       <span className="flex items-center gap-1"><span className="w-3 h-2 bg-[#ef4444] rounded-none inline-block" /> Sell (x=-1)</span>
       <span className="flex items-center gap-1"><span className="w-3 h-0.5 bg-[#06b6d4] inline-block" /> V_t (Efficient)</span>
      </div>

      <div className="text-[10px] text-white/40 font-mono mb-1 uppercase tracking-wider">Spread Component Magnitudes per Trade — Stacked Cost Attribution</div>
      <div className="w-full bg-[#0a0b0d] border border-white/5 rounded-none mb-3" style={{ height: 80 }}>
       <ResponsiveContainer width="100%" height={80}>
        <ComposedChart data={trades.slice(-50)} margin={{ top: 2, right: 10, bottom: 2, left: 6 }}>
         <CartesianGrid stroke="#1e293b" opacity={0.08} strokeDasharray="3 3" />
         <XAxis dataKey="t" hide />
         <YAxis stroke="rgba(255,255,255,0.4)" tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 6, fontFamily: 'JetBrains Mono' }} hide />
         <Tooltip contentStyle={{ backgroundColor: '#090d16', borderColor: 'rgba(255,255,255,0.2)', borderRadius: '8px', fontSize: '10px', fontFamily: 'JetBrains Mono' }} />
         <Bar dataKey="adverseSelection" stackId="cost" fill="#ef4444" opacity={0.7} isAnimationActive={false} name="Adverse Selection" />
         <Bar dataKey="inventoryCost" stackId="cost" fill="#f59e0b" opacity={0.7} isAnimationActive={false} name="Inventory" />
         <Bar dataKey="processingCost" stackId="cost" fill="#06b6d4" opacity={0.7} isAnimationActive={false} name="Processing" />
        </ComposedChart>
       </ResponsiveContainer>
      </div>

      <div className="grid grid-cols-3 gap-2">
       <div className="text-center bg-[#0a0b0d] p-2 rounded border border-white/5/60">
        <p className="text-[10px] font-mono text-white/40">Adverse Selection</p>
        <p className="text-xs font-bold text-rose-400 font-mono">{adverseSelectionPct.toFixed(1)}%</p>
       </div>
       <div className="text-center bg-[#0a0b0d] p-2 rounded border border-white/5/60">
        <p className="text-[10px] font-mono text-white/40">Inventory</p>
        <p className="text-xs font-bold text-amber-400 font-mono">{inventoryPct.toFixed(1)}%</p>
       </div>
       <div className="text-center bg-[#0a0b0d] p-2 rounded border border-white/5/60">
        <p className="text-[10px] font-mono text-white/40">Processing</p>
        <p className="text-xs font-bold text-sky-400 font-mono">{processingPct.toFixed(1)}%</p>
       </div>
      </div>

      <div className="mt-3 text-xs font-mono text-white/40 bg-[#0a0b0d] p-3 rounded-none border border-white/5 leading-relaxed">
       <span className="text-white/40 font-bold">Interaction Physics:</span> Increasing ρ (persistence) makes consecutive buy/sell nodes cluster — the cyan V_t line dampens its reaction, recognizing sequential trades as expected institutional chains rather than information shocks. Spiking θ makes V_t snap tightly to P_t with sharp, permanent staircase steps that do not revert, visually demonstrating toxic order flow driving permanent alpha leakage rather than temporary inventory imbalances.
      </div>
     </div>
    </div>
   </div>
  </div>
 );
};
