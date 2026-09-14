import React, { useState, useMemo, useEffect, useCallback } from 'react';
import { useAssetClassPreselect } from '../hooks/useAssetClassPreselect';
import { ArrowLeft, TrendingUp, Cpu, GitFork, Gauge } from 'lucide-react';
import { AreaChart, Area, XAxis, YAxis, Tooltip, CartesianGrid, ResponsiveContainer, ReferenceLine } from 'recharts';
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

function generatePricePath(steps: number, sigma: number, T: number, benchmark: number): number[] {
 const prices: number[] = [benchmark];
 const dt = T / steps;
 for (let i = 1; i <= steps; i++) {
  const shock = sigma * (Math.random() - 0.5) * Math.sqrt(dt / 60);
  prices.push(+(prices[i - 1] * (1 + shock)).toFixed(4));
 }
 return prices;
}

interface ACResult {
 trajectory: {
  t: number; inventory: number; sharesToTrade: number; tradeRate: number;
  price: number; fillPrice: number; cumulativePct: number;
  permCost: number; tempCost: number; timingRisk: number;
 }[];
 fillNodes: { t: number; fillPrice: number; size: number; color: string }[];
 executionTable: {
  timeMin: number; sharesToTrade: number; remainingInventory: number;
  fillPrice: number; deviation: number; tradeRate: string;
 }[];
 prices: number[];
 implementationShortfall: number;
 slippageBps: number;
 permanentImpact: number;
 temporaryImpact: number;
 timingRiskCost: number;
 avgFillPrice: number;
 benchmarkPrice: number;
 k: number;
 lambda: number;
 sigma: number;
 eta: number;
 gammaVal: number;
 totalShares: number;
 optimalDuration: number;
 isLethargic: boolean;
}

function computeACEngine(
 X: number, T: number, lambda: number, sigma: number, eta: number, gammaVal: number, benchmark: number
): ACResult {
 const steps = 60;
 const dt = T / steps;
 const k = Math.sqrt(lambda * sigma * sigma / Math.max(eta, 1e-10));
 const kT = k * T;
 const prices = generatePricePath(steps, sigma, T, benchmark);

 let totalPermanentCost = 0;
 let totalTemporaryCost = 0;
 let totalTimingRiskCost = 0;
 let totalCost = 0;
 let cumExecuted = 0;

 const trajectory: ACResult['trajectory'] = [];
 const fillNodes: ACResult['fillNodes'] = [];

 let optimalDuration = T;

 for (let i = 0; i <= steps; i++) {
  const t = i * dt;
  const arg = k * (T - t);
  const inventory = kT > 1e-10 ? X * Math.sinh(arg) / Math.sinh(kT) : X * (1 - t / T);
  const tradeRate = kT > 1e-10 ? X * k * Math.cosh(arg) / Math.sinh(kT) : X / T;

  const prevInventory = i === 0 ? X : trajectory[i - 1].inventory;
  const sharesToTrade = Math.max(0, prevInventory - inventory);
  const tradingVelocity = dt > 0 ? sharesToTrade / dt : 0;

  const permImpactCost = gammaVal * tradingVelocity * sharesToTrade * dt;
  const tempImpactCost = eta * tradingVelocity * sharesToTrade * dt;
  const timingRisk = sigma * sigma * dt * inventory * inventory;
  const totalSliceCost = permImpactCost + tempImpactCost;

  totalPermanentCost += permImpactCost;
  totalTemporaryCost += tempImpactCost;
  totalTimingRiskCost += timingRisk;
  totalCost += totalSliceCost;
  cumExecuted += sharesToTrade;

  const fillPrice = prices[i] * (1 + (eta * tradingVelocity / benchmark));

  trajectory.push({
   t: +t.toFixed(1),
   inventory: +inventory.toFixed(2),
   sharesToTrade: +sharesToTrade.toFixed(2),
   tradeRate: +tradeRate.toFixed(2),
   price: +prices[i].toFixed(4),
   fillPrice: +fillPrice.toFixed(4),
   cumulativePct: +((X > 0 ? cumExecuted / X : 0) * 100).toFixed(2),
   permCost: +permImpactCost.toFixed(4),
   tempCost: +tempImpactCost.toFixed(4),
   timingRisk: +timingRisk.toFixed(4),
  });

  if (inventory / X < 0.05 && optimalDuration === T) {
   optimalDuration = +t.toFixed(1);
  }

  if (i > 0 && i % 3 === 0) {
   fillNodes.push({
    t: +t.toFixed(1),
    fillPrice: +fillPrice.toFixed(4),
    size: Math.max(20, Math.min(100, sharesToTrade / X * 300)),
    color: fillPrice <= benchmark ? '#22c55e' : '#ef4444',
   });
  }
 }

 const implementationShortfall = totalCost;
 const slippageBps = benchmark > 0 ? (implementationShortfall / (X * benchmark)) * 10000 : 0;
 const avgFillPrice = trajectory.length > 0
  ? trajectory.reduce((s, r) => s + r.fillPrice, 0) / trajectory.length
  : benchmark;

 const executionTable = trajectory.filter((_, i) => i % Math.max(1, Math.floor(steps / 10)) === 0 || i === steps).map(s => ({
  timeMin: s.t,
  sharesToTrade: Math.round(s.sharesToTrade),
  remainingInventory: Math.round(s.inventory),
  fillPrice: s.fillPrice,
  deviation: +(s.fillPrice - benchmark).toFixed(4),
  tradeRate: s.tradeRate.toFixed(2),
 }));

 const isLethargic = lambda < 0.5 && eta > 0.25;

 return {
  trajectory, fillNodes, executionTable, prices,
  implementationShortfall: +implementationShortfall.toFixed(2),
  slippageBps: +slippageBps.toFixed(2),
  permanentImpact: +totalPermanentCost.toFixed(2),
  temporaryImpact: +totalTemporaryCost.toFixed(2),
  timingRiskCost: +totalTimingRiskCost.toFixed(2),
  avgFillPrice: +avgFillPrice.toFixed(4),
  benchmarkPrice: benchmark,
  k: +k.toFixed(4),
  lambda, sigma, eta, gammaVal,
  totalShares: Math.round(cumExecuted),
  optimalDuration: +optimalDuration.toFixed(1),
  isLethargic,
 };
}

function computeEfficientFrontier(
 X: number, T: number, sigma: number, eta: number, gammaVal: number, benchmark: number
): { lambda: number; cost: number; risk: number }[] {
 const lambdas = [0, 0.1, 0.25, 0.5, 1, 2, 3, 5, 7, 10];
 return lambdas.map(l => {
  const res = computeACEngine(X, T, l, sigma, eta, gammaVal, benchmark);
  return { lambda: l, cost: res.implementationShortfall, risk: res.timingRiskCost };
 });
}

export const AlmgrenChrissWorkspace: React.FC<{ onBack?: () => void }> = ({ onBack }) => {
 const [nShares, setNShares] = useState(100000);
 const [horizon, setHorizon] = useState(60);
  const [lambda, setLambda] = useState(0.5);
 const [volatility, setVolatility] = useState(0.020);
 const [tempImpact, setTempImpact] = useState(0.10);
 const [permImpact, setPermImpact] = useState(0.00001);
 const [benchmark, setBenchmark] = useState(100.00);
 const [latencyMs, setLatencyMs] = useState(0);
 const [dataMode, setDataMode] = useState<DataMode>('synthetic');
 const [symbol, setSymbol] = useState('');
  useAssetClassPreselect(setSymbol);

  const handleSnapshotReady = useCallback((snapshot: InstrumentSnapshot) => {
    setDataMode('live');
  }, []);

  const { data: candles, loading: candlesLoading } = useCandleData(symbol, { enabled: dataMode === 'live' });
 const { liveParams } = useModelData('ALMGREN_CHRISS', symbol, dataMode === 'live');

 useEffect(() => {
  if (dataMode === 'live') {
   if (liveParams.returns != null) { /* set returns state */ }
   if (liveParams.volumes != null) { /* set volumes state */ }
   if (liveParams.prices != null) { /* set prices state */ }
  }
 }, [dataMode, liveParams]);

  const engineResult = useMemo(() => {
  const t0 = performance.now();
    const result = computeACEngine(nShares, horizon, lambda, volatility, tempImpact, permImpact, benchmark);
  const t1 = performance.now();
  setLatencyMs(Math.round((t1 - t0) * 10) / 10);
  return result;
   }, [nShares, horizon, lambda, volatility, tempImpact, permImpact, benchmark]);

  const chartData = useMemo(() => {
   return engineResult.trajectory.map(pt => ({
    t: pt.t, inventory: pt.inventory,
   }));
  }, [engineResult.trajectory]);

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
      AC
     </div>
     <div>
      <h1 className="text-xl font-bold text-white tracking-tight">Almgren-Chriss Framework</h1>
      <p className="text-sm text-white/40">Optimal execution — expected cost + variance penalty minimization</p>
     </div>
      <div className="ml-auto hidden sm:flex items-center gap-3">
       <InstrumentPicker symbol={symbol} onSymbolChange={setSymbol} loading={candlesLoading} onSnapshotReady={handleSnapshotReady} />
       <div className="flex items-center gap-1.5 text-xs font-mono text-white/40 bg-[#0a0b0d]/60 px-3 py-1.5 rounded-none border border-white/5">
        <Cpu size={12} className="text-cyan-400" />
        <span className="text-emerald-400">AC SOLVER ACTIVE</span>
        <span className="text-white/40 mx-1">|</span>
        <span className="text-white/40">k={engineResult.k}</span>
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
       <div className="pillar1-classic-typeset"><BlockMath math="\min_{x(t)} J(x) = \mathbb{E}[\text{Cost}(x)] + \lambda \cdot \mathbb{V}[\text{Cost}(x)]" /></div>
       <div className="pillar1-classic-typeset"><BlockMath math="\mathbb{E}[\text{Cost}] = \sum \tau_i \gamma(v_i) + \sum \tau_i \eta(v_i)" /></div>
       <div className="pillar1-classic-typeset"><BlockMath math="\mathbb{V}[\text{Cost}] = \sigma^2 \sum \tau_i x_i^2" /></div>
      </div>
      <div className="latex-scroll-container flex flex-wrap items-center justify-center gap-x-6 gap-y-2 mt-3 pt-3 border-t border-white/5 px-4">
       <div className="pillar1-classic-typeset"><BlockMath math="k = \sqrt{\frac{\lambda \sigma^2}{\eta}}" /></div>
       <div className="pillar1-classic-typeset"><BlockMath math="x(t) = X \cdot \frac{\sinh(k(T-t))}{\sinh(kT)}" /></div>
       <div className="pillar1-classic-typeset"><BlockMath math={`
\\begin{aligned}
\\gamma(v_t) &= \\gamma \\cdot v_t \\\\
\\eta(v_t) &= \\eta \\cdot v_t
\\end{aligned}
`} /></div>
      </div>
      <div className="mt-3 flex items-center justify-center gap-3 sm:gap-6 text-xs text-white/40 font-mono leading-relaxed flex-wrap">
       <span>{'J(x): Objective = Expected Cost + \u03BB'} \u00b7 {'Variance'}</span>
       <span>{'\u03B3(v) = \u03B3'} \u00b7 {'v: Permanent impact (information leakage)'}</span>
       <span>{'\u03B7(v) = \u03B7'} \u00b7 {'v: Temporary impact (order book depth)'}</span>
       <span>{'\u03c3'}{'\u00b2'} {'\u00b7'} {'\u03a3'} {'\u03c4_i x_i'}{'\u00b2'}: Dollarized timing risk</span>
       <span>sinh/cosh: Euler-Lagrange closed-form solution</span>
      </div>
     </div>

     <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 w-full max-w-full">
      {/* PILLAR 2: INPUT PARAMETERS (LEFT) */}
     <div className="lg:col-span-4 fluid-card bg-[#0a0b0d] border border-white/5 rounded-none p-5 space-y-4">
      <div className="text-xs text-white font-semibold uppercase tracking-wider flex items-center gap-2">
       <GitFork size={14} className="text-cyan-400" />
       EXECUTION ENGINE CONFIGURATION
      </div>
      <div className="space-y-4">
       <h3 className="text-[11px] font-mono font-bold uppercase tracking-wider text-white/40 border-l-2 border-cyan-400 pl-2">
        Order Profile
       </h3>

       <SliderInput label="Total Order Size (X)" value={nShares} min={10000} max={1000000} step={10000} decimals={0}
        subtext="Absolute block size to execute."
        formatValue={v => `${(v / 1000).toFixed(0)}K`}
        onChange={setNShares} accentColor="#10b981" />

       <SliderInput label="Horizon Time (T / Minutes)" value={horizon} min={1} max={480} step={5} decimals={0}
        subtext="Total time allocated to complete the block order."
        formatValue={v => `${v} min`}
        onChange={setHorizon} accentColor="#06b6d4" />

       <h3 className="text-[11px] font-mono font-bold uppercase tracking-wider text-white/40 border-l-2 border-cyan-400 pl-2 pt-3">
        Market Microstructure
       </h3>

       <SliderInput label="Asset Volatility (σ)" value={volatility} min={0.01} max={0.10} step={0.001} decimals={3}
        subtext="Price variance per unit time."
        formatValue={v => `${(v * 100).toFixed(1)}%`}
        onChange={setVolatility} accentColor="#3b82f6" />

       <SliderInput label="Temporary Impact Coeff (η)" value={tempImpact} min={0.01} max={0.50} step={0.005} decimals={3}
        subtext="Liquidity premium — order book depth cost."
        onChange={setTempImpact} accentColor="#ef4444" />

       <SliderInput label="Permanent Impact Coeff (γ)" value={permImpact} min={1e-6} max={1e-4} step={1e-6} decimals={6}
        subtext="Information leakage — structural mid-price shift."
        formatValue={v => v.toExponential(1)}
        onChange={setPermImpact} accentColor="#f59e0b" />

       <h3 className="text-[11px] font-mono font-bold uppercase tracking-wider text-white/40 border-l-2 border-white/40 pl-2 pt-3">
        Strategic Control
       </h3>

        <SliderInput label="Risk Aversion (λ)" value={lambda} min={0} max={10} step={0.1} decimals={1}
         subtext="Risk aversion intensity — 0.0 = passive slicing, 10.0 = rapid liquidation."
         onChange={setLambda} accentColor="#a855f7"
         formatValue={v => v.toFixed(1)} />
      </div>
     </div>

      {/* ---- PILLAR 3: DETAILED OUTPUT MATRIX (CENTER) ---- */}
      <div className="lg:col-span-4 fluid-card bg-[#0a0b0d] border border-white/5 rounded-none p-5 flex flex-col gap-4">

       {/* A) Governing Cost Function */}
       <div>
        <div className="text-[11px] font-mono font-bold uppercase tracking-wider text-white/40 border-l-2 border-cyan-400 pl-2 mb-2.5">
         Governing Cost Function
        </div>
        <div className="bg-[#0a0b0d] border border-white/5 rounded-none divide-y divide-white/5">
         <div className="flex items-center justify-center px-3 py-2.5">
          <span className="text-[11px] font-mono text-white/50">min J(x) = E[Cost] + lambda * Var[Cost]</span>
         </div>
         <div className="flex items-center justify-center px-3 py-2.5">
          <span className="text-[11px] font-mono text-white/50">x(t) = X * sinh(k(T-t)) / sinh(kT) , k = sqrt(lambda*sigma^2/eta)</span>
         </div>
        </div>
       </div>

       {/* B) Execution Efficiency Metrics */}
       <div>
        <div className="text-[11px] font-mono font-bold uppercase tracking-wider text-white/40 border-l-2 border-emerald-400/30 pl-2 mb-2.5">
         Execution Efficiency Metrics
        </div>
        <div className="bg-[#0a0b0d] border border-white/5 rounded-none p-3 text-center">
         <p className="text-[10px] font-mono text-white/40 uppercase tracking-widest mb-1">Projected Implementation Shortfall</p>
         <p className="text-3xl font-bold font-mono tracking-tight" style={{ color: '#10b981', textShadow: '0 0 20px rgba(222,255,154,0.3), 0 0 40px rgba(222,255,154,0.15)' }}>
          ${engineResult.implementationShortfall.toFixed(2)}
         </p>
         <div className="flex justify-center gap-6 mt-2 text-xs font-mono">
          <div>
           <p className="text-white/40">Optimal Duration (mins)</p>
           <p className="text-lg font-bold text-cyan-400">{engineResult.optimalDuration.toFixed(1)}</p>
          </div>
          <div>
           <p className="text-white/40">Estimated Slippage (BPS)</p>
           <p className="text-lg font-bold text-emerald-400">{engineResult.slippageBps.toFixed(2)}</p>
          </div>
         </div>
        </div>
        <div className="grid grid-cols-3 gap-1.5 mt-1.5">
         <div className="bg-[#0a0b0d] border border-white/5 rounded-none p-2 text-center">
          <p className="text-[9px] font-mono text-white/40 uppercase tracking-wider">Permanent Impact</p>
          <p className="text-sm font-bold font-mono text-amber-400">${engineResult.permanentImpact.toFixed(2)}</p>
         </div>
         <div className="bg-[#0a0b0d] border border-white/5 rounded-none p-2 text-center">
          <p className="text-[9px] font-mono text-white/40 uppercase tracking-wider">Temporary Impact</p>
          <p className="text-sm font-bold font-mono text-cyan-400">${engineResult.temporaryImpact.toFixed(2)}</p>
         </div>
         <div className="bg-[#0a0b0d] border border-white/5 rounded-none p-2 text-center">
          <p className="text-[9px] font-mono text-white/40 uppercase tracking-wider">Timing Risk</p>
          <p className="text-sm font-bold font-mono text-rose-400">${engineResult.timingRiskCost.toFixed(2)}</p>
         </div>
        </div>
       </div>

       {/* C) Optimal Execution Ledger */}
       <div>
        <div className="text-[11px] font-mono font-bold uppercase tracking-wider text-white/40 border-l-2 border-purple-400 pl-2 mb-2.5">
         Optimal Execution Ledger
        </div>
        <div className="bg-[#0a0b0d] border border-white/5 rounded-none overflow-hidden">
         <div className="grid grid-cols-3 text-[10px] font-mono font-bold text-white/30 uppercase tracking-wider px-3 py-1.5 bg-[#0a0b0d]/80 border-b border-white/5">
          <span>Time (min)</span>
          <span className="text-center">Shares</span>
          <span className="text-right">Remaining</span>
         </div>
         <div className="max-h-[130px] overflow-y-auto custom-scrollbar divide-y divide-white/5">
          {engineResult.executionTable.map((row, i) => (
           <div key={i} className="grid grid-cols-3 text-[11px] font-mono px-3 py-1.5">
            <span className="text-white/50">{row.timeMin.toFixed(1)}</span>
            <span className="text-center text-white/70">{row.sharesToTrade.toLocaleString()}</span>
            <span className="text-right text-white/50">{row.remainingInventory.toLocaleString()}</span>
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
         {engineResult.isLethargic ? (
          <p className="text-xs font-mono font-bold text-rose-400" style={{ animation: 'acBlink 1s step-end infinite' }}>
           [ WARNING // ALGO LETHARGY // EXCESSIVE MARKET IMPACT // OPTIMIZE PARAMETERS ]
          </p>
         ) : (
          <p className="text-xs font-mono font-bold text-emerald-400">
           EXECUTION PATH: OPTIMIZED
          </p>
         )}
        </div>
       </div>

       <style>{`@keyframes acBlink { 50% { opacity: 0; } }`}</style>
      </div>

     {/* PILLAR 4: LIVE OUTPUT ANIMATION (RIGHT) */}
     <div className="lg:col-span-4 fluid-card bg-[#0a0b0d] border border-white/5 rounded-none p-5">
      <div className="flex items-center justify-between border-b border-white/5 pb-2 mb-3">
       <div>
        <h2 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2">
         <TrendingUp size={14} className="text-cyan-400" />
         Optimal Position Decay Curve
        </h2>
        <p className="text-[10px] font-mono text-white/40 uppercase tracking-widest">Almgren-Chriss sinh/cosh trajectory — inventory over time</p>
       </div>
      </div>

      <div className="w-full bg-[#0a0b0d] border border-white/5 rounded-none" style={{ height: 360 }}>
       <ResponsiveContainer width="100%" height={360}>
        <AreaChart data={chartData} margin={{ top: 16, right: 14, bottom: 12, left: 10 }}>
         <defs>
          <linearGradient id="decayGrad" x1="0" y1="0" x2="0" y2="1">
           <stop offset="0%" stopColor="#06b6d4" stopOpacity={0.35} />
           <stop offset="100%" stopColor="#06b6d4" stopOpacity={0.02} />
          </linearGradient>
         </defs>
         <CartesianGrid stroke="#1e293b" opacity={0.12} strokeDasharray="3 3" />
         <XAxis dataKey="t" stroke="rgba(255,255,255,0.4)" tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 9, fontFamily: 'JetBrains Mono' }}
          label={{ value: 'Time (minutes)', position: 'bottom', fill: 'rgba(255,255,255,0.4)', fontSize: 10 }}
          domain={[0, horizon]} />
         <YAxis stroke="rgba(255,255,255,0.4)" tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 9, fontFamily: 'JetBrains Mono' }}
          tickFormatter={(v: number) => `${(v / 1000).toFixed(0)}K`}
          domain={[0, 'auto']}
          label={{ value: 'Inventory (shares)', angle: -90, position: 'insideLeft', fill: 'rgba(255,255,255,0.4)', fontSize: 10, style: { textAnchor: 'middle' } }} />
         <Tooltip contentStyle={{ backgroundColor: '#090d16', borderColor: 'rgba(255,255,255,0.2)', borderRadius: '0px', fontSize: '10px', fontFamily: 'JetBrains Mono' }}
          formatter={(value: number) => [Math.round(value).toLocaleString(), 'Inventory']} />
         <ReferenceLine y={0} stroke="rgba(255,255,255,0.2)" strokeWidth={0.5} strokeDasharray="4 4" />
         <Area type="monotone" dataKey="inventory" stroke="#06b6d4" strokeWidth={2.5} fill="url(#decayGrad)" isAnimationActive={false} dot={false} />
        </AreaChart>
       </ResponsiveContainer>
      </div>

      <div className="mt-3 text-xs font-mono text-white/40 bg-[#0a0b0d] p-3 rounded-none border border-white/5 leading-relaxed">
        <span className="text-white/40 font-bold">Interaction Physics:</span> Risk Aversion (lambda) UP <span className="text-cyan-400">bends curve sharply downward</span> - front-loading execution to minimize volatility drift. Temporary Impact (eta) UP <span className="text-emerald-400">flattens the trajectory</span> - stretching execution to protect liquidity depth and avoid excessive market impact costs.
       </div>
     </div>
    </div>
   </div>
  </div>
 );
};
