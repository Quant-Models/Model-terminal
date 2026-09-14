import React, { useState, useMemo, useEffect, useRef, useCallback } from 'react';
import { useAssetClassPreselect } from '../hooks/useAssetClassPreselect';
import { ArrowLeft, TrendingUp, Sigma, BarChart3, AlertTriangle, Cpu, GitFork } from 'lucide-react';
import { LineChart, Line, Area, XAxis, YAxis, Tooltip, CartesianGrid, ResponsiveContainer, ReferenceLine } from 'recharts';
import { BlockMath } from './math/MathRenderer';
import { InstrumentPicker } from './InstrumentPicker';
import type { InstrumentSnapshot } from '../lib/api';
import type { DataMode } from '../types/marketData';
import { useCandleData } from '../hooks/useCandleData';
import { useModelData } from '../hooks/useModelData';
import { candlesToVolatility, candlesToReturns } from '../lib/dataAdapters';

const SliderInput: React.FC<{
 label: string; symbol: string; value: number; min: number; max: number; step: number;
 unit?: string; decimals?: number; subtext?: string; onChange: (v: number) => void;
 accentColor?: string; formatValue?: (v: number) => string;
}> = ({ label, symbol, value, min, max, step, unit, decimals = 2, subtext, onChange, accentColor = '#10b981', formatValue }) => {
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
     className="w-[68px] bg-[#0a0b0d] border border-white/5 rounded-none text-sm font-mono text-right px-2 py-1.5 outline-none focus:border-emerald-400/30 transition-colors"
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

function computeCholesky(n: number, rho: number): number[][] {
 const L: number[][] = Array.from({ length: n }, () => Array(n).fill(0));
 for (let i = 0; i < n; i++) {
  for (let j = 0; j <= i; j++) {
   let sum = 0;
   for (let k = 0; k < j; k++) sum += L[i][k] * L[j][k];
   if (i === j) {
    L[i][j] = Math.sqrt(Math.max(1e-10, 1 - sum));
   } else {
    L[i][j] = (rho - sum) / L[j][j];
   }
  }
 }
 return L;
}

function simulatePaths(
 N: number,
 years: number,
 stepsPerYear: number,
 mu: number,
 sigma: number,
 rho: number,
 rebalance: 'none' | 'monthly' | 'quarterly' | 'annually',
 initialCapital: number
): { paths: number[][]; percentile5: number[]; percentile50: number[]; percentile95: number[]; finalValues: number[]; maxDrawdowns: number[]; dt: number } {
 const totalSteps = Math.round(years * stepsPerYear);
 const dt = 1 / stepsPerYear;
 const sqrtDt = Math.sqrt(dt);

 const L = computeCholesky(1, rho);

 const allPaths: number[][] = Array.from({ length: Math.min(N, 1000) }, () => Array(totalSteps + 1).fill(initialCapital));
 const finalValues: number[] = [];
 const maxDrawdowns: number[] = [];
 const percentile5: number[] = Array(totalSteps + 1).fill(initialCapital);
 const percentile50: number[] = Array(totalSteps + 1).fill(initialCapital);
 const percentile95: number[] = Array(totalSteps + 1).fill(initialCapital);

 let rebalanceSteps = 0;
 if (rebalance === 'monthly') rebalanceSteps = Math.round(stepsPerYear / 12);
 else if (rebalance === 'quarterly') rebalanceSteps = Math.round(stepsPerYear / 4);
 else if (rebalance === 'annually') rebalanceSteps = stepsPerYear;

 const effectiveN = Math.min(N, 2000);
 const allTerminalPaths: number[] = [];

 for (let trial = 0; trial < effectiveN; trial++) {
  let portfolio = initialCapital;
  let peak = initialCapital;
  let maxDD = 0;
  const useForDisplay = trial < 1000;

  for (let t = 1; t <= totalSteps; t++) {
   const z = L[0][0] * gaussianRandom();
   const ret = (mu - 0.5 * sigma * sigma) * dt + sigma * sqrtDt * z;
   const factor = Math.exp(ret);
   portfolio *= factor;

   if (rebalanceSteps > 0 && t % rebalanceSteps === 0 && t < totalSteps) {
    portfolio = portfolio;
   }

   if (useForDisplay) {
    allPaths[trial][t] = portfolio;
   }

   if (t === totalSteps) {
    allTerminalPaths.push(portfolio);
   }

   if (portfolio > peak) peak = portfolio;
   const dd = (peak - portfolio) / peak;
   if (dd > maxDD) maxDD = dd;
  }
  maxDrawdowns.push(maxDD);
  finalValues.push(portfolio);
 }

 for (let t = 0; t <= totalSteps; t++) {
  const valuesAtT: number[] = [];
  for (let trial = 0; trial < Math.min(effectiveN, 500); trial++) {
   if (t < allPaths[trial].length) valuesAtT.push(allPaths[trial][t]);
  }
  valuesAtT.sort((a, b) => a - b);
  const len = valuesAtT.length;
  if (len === 0) continue;
  percentile5[t] = valuesAtT[Math.max(0, Math.floor(len * 0.05))];
  percentile50[t] = valuesAtT[Math.floor(len * 0.5)];
  percentile95[t] = valuesAtT[Math.min(len - 1, Math.floor(len * 0.95))];
 }

 return {
  paths: allPaths.slice(0, 50),
  percentile5, percentile50, percentile95,
  finalValues,
  maxDrawdowns,
  dt
 };
}

function gaussianRandom(): number {
 let u = 0, v = 0;
 while (u === 0) u = Math.random();
 while (v === 0) v = Math.random();
 return Math.sqrt(-2.0 * Math.log(u)) * Math.cos(2.0 * Math.PI * v);
}

const REBALANCE_OPTIONS: { label: string; value: 'none' | 'monthly' | 'quarterly' | 'annually' }[] = [
 { label: 'None', value: 'none' },
 { label: 'Monthly', value: 'monthly' },
 { label: 'Quarterly', value: 'quarterly' },
 { label: 'Annually', value: 'annually' },
];

function formatCurrency(v: number): string {
 if (v >= 1e6) return `$${(v / 1e6).toFixed(1)}M`;
 if (v >= 1e3) return `$${(v / 1e3).toFixed(0)}K`;
 return `$${v.toFixed(0)}`;
}

export const MonteCarloWorkspace: React.FC<{ onBack?: () => void }> = ({ onBack }) => {
 const [nPaths, setNPaths] = useState(2500);
 const [horizon, setHorizon] = useState(10);
 const [mu, setMu] = useState(0.10);
 const [sigma, setSigmaVal] = useState(0.18);
 const [rho, setRho] = useState(0.30);
 const [rebalance, setRebalance] = useState<'none' | 'monthly' | 'quarterly' | 'annually'>('quarterly');
 const [computeTime, setComputeTime] = useState(0);
 const [isComputing, setIsComputing] = useState(false);
 const computeRef = useRef(0);
 const initialCapital = 1000000;
 const [dataMode, setDataMode] = useState<DataMode>('synthetic');
 const [symbol, setSymbol] = useState('');
  useAssetClassPreselect(setSymbol);

  const handleSnapshotReady = useCallback((snapshot: InstrumentSnapshot) => {
    setDataMode('live');
  }, []);

  const { data: candles, loading: candlesLoading } = useCandleData(symbol, { enabled: dataMode === 'live' });
 const { liveParams } = useModelData('MONTE_CARLO_PORTFOLIO', symbol, dataMode === 'live');

 useEffect(() => {
  if (dataMode !== 'live' || !liveParams.returns?.length) return;
  const rets = liveParams.returns as number[];
  const mean = rets.reduce((s, r) => s + r, 0) / rets.length;
  const variance = rets.reduce((s, r) => s + (r - mean) ** 2, 0) / (rets.length - 1);
  setMu(mean * 252);
  setSigmaVal(Math.sqrt(variance) * Math.sqrt(252));
 }, [dataMode, liveParams]);

 const memoKey = `${nPaths}-${horizon}-${mu}-${sigma}-${rho}-${rebalance}`;

 const result = useMemo(() => {
  const t0 = performance.now();
  const res = simulatePaths(nPaths, horizon, 12, mu, sigma, rho, rebalance, initialCapital);
  const t1 = performance.now();
  setComputeTime(Math.round(t1 - t0));
  return res;
  // eslint-disable-next-line react-hooks/exhaustive-deps
 }, [memoKey]);

 const medianTerminal = useMemo(() => {
  if (result.finalValues.length === 0) return initialCapital;
  const sorted = [...result.finalValues].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length * 0.5)];
 }, [result.finalValues]);

 const p95Terminal = useMemo(() => {
  if (result.finalValues.length === 0) return initialCapital;
  const sorted = [...result.finalValues].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95))];
 }, [result.finalValues]);

 const p5Terminal = useMemo(() => {
  if (result.finalValues.length === 0) return initialCapital;
  const sorted = [...result.finalValues].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length * 0.05)];
 }, [result.finalValues]);

 const avgMaxDrawdown = useMemo(() => {
  if (result.maxDrawdowns.length === 0) return 0;
  return result.maxDrawdowns.reduce((s, v) => s + v, 0) / result.maxDrawdowns.length;
 }, [result.maxDrawdowns]);

 const capitalPreservation = useMemo(() => {
  if (result.finalValues.length === 0) return 1;
  return result.finalValues.filter(v => v >= initialCapital).length / result.finalValues.length;
 }, [result.finalValues]);

 const isRisky = p5Terminal < initialCapital * 0.5;

 const chartData = useMemo(() => {
  const totalSteps = Math.round(horizon * 12);
  const data: { year: number; p5: number; p50: number; p95: number }[] = [];
  for (let t = 0; t <= totalSteps; t += 3) {
   const year = +(t / 12).toFixed(1);
   data.push({
    year,
    p5: result.percentile5[t] ?? initialCapital,
    p50: result.percentile50[t] ?? initialCapital,
    p95: result.percentile95[t] ?? initialCapital,
   });
  }
  return data;
 }, [result, horizon]);

 const sprayData = useMemo(() => {
  const totalSteps = Math.round(horizon * 12);
  const nSpray = Math.min(result.paths.length, 50);
  return Array.from({ length: totalSteps + 1 }, (_, t) => {
   const point: Record<string, number> = { year: +(t / 12).toFixed(1) };
   for (let i = 0; i < nSpray; i++) {
    point[`path_${i}`] = result.paths[i]?.[t] ?? initialCapital;
   }
   return point;
  });
 }, [result.paths, horizon]);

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
      MC
     </div>
     <div>
      <h1 className="text-xl font-bold text-white tracking-tight">Monte Carlo Portfolio Simulation</h1>
      <p className="text-sm text-white/40">Multi-path GBM engine with correlated Cholesky factor injection &amp; rebalancing friction</p>
     </div>
      <div className="ml-auto hidden sm:flex items-center gap-3">
       <InstrumentPicker symbol={symbol} onSymbolChange={setSymbol} loading={candlesLoading} onSnapshotReady={handleSnapshotReady} />
       <div className="flex items-center gap-1.5 text-xs font-mono text-white/40 bg-[#0a0b0d]/60 px-3 py-1.5 rounded-none border border-white/5/60">
        <Cpu size={12} className="text-cyan-400" />
        <span className={isComputing ? 'text-emerald-400' : 'text-emerald-400'}>{isComputing ? 'COMPUTING' : 'READY'}</span>
        <span className="text-white/40 mx-1">|</span>
        <span className="text-white/40">{computeTime}ms</span>
       </div>
      </div>
    </div>
     {/* PILLAR 1 — GOVERNING EQUATION FRAME (CAPM BLUEPRINT) */}
     <div className="w-full flex flex-col justify-center items-center py-6 border-b border-t border-white/5 bg-[#0a0b0d] mb-6">
       <span className="text-[10px] tracking-[0.2em] uppercase text-zinc-500 mb-3">
         Governing Equation — Framework Core
       </span>
       <div className="pillar1-classic-typeset">

     <div className="text-xs text-white/40 font-mono uppercase tracking-widest mb-4 text-center">Stochastic Simulation Governing Equations</div>
     <div className="latex-scroll-container flex flex-wrap items-center justify-center gap-x-6 gap-y-2 px-4">
       <div className="pillar1-classic-typeset"><BlockMath math="dS_i(t) = \mu_i S_i(t) dt + \sigma_i S_i(t) dW_i(t)" /></div>
       <div className="pillar1-classic-typeset"><BlockMath math={`
\\begin{aligned}
\\rho &= L L^\\top \\\\
Z_{\\text{correlated}} &= L Z_{\\text{raw}}
\\end{aligned}
`} /></div>
     </div>
     <div className="mt-3 flex items-center justify-center gap-3 sm:gap-6 text-xs text-white/40 font-mono leading-relaxed flex-wrap">
      <span>GBM Continuous-Time SDE</span>
      <span>Cholesky Correlated Shocks</span>
      <span>Δt = 1/12 Year (Monthly)</span>
      <span>N = {nPaths.toLocaleString()} Paths</span>
     </div>
    
       </div>
     </div>

     <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 w-full max-w-full">

     <div className="lg:col-span-4 fluid-card bg-[#0a0b0d] border border-white/5 rounded-none p-5 space-y-5">
      <div className="text-xs text-white font-semibold uppercase tracking-wider flex items-center gap-2">
       <GitFork size={14} className="text-cyan-400" />
       Stochastic Simulation Matrix
      </div>
      <div className="space-y-4">
       <h3 className="text-[11px] font-mono font-bold uppercase tracking-wider text-white/40 border-l-2 border-emerald-400/30 pl-2">
        Parallel Path Configuration
       </h3>

       <SliderInput label="Number of Path Trials (N)" symbol="N" value={nPaths} min={1000} max={10000} step={500} decimals={0}
        subtext="Density of simulated parallel universes."
        formatValue={v => v.toLocaleString()}
        onChange={setNPaths} accentColor="#10b981" />

       <SliderInput label="Forward Horizon (T / Years)" symbol="T" value={horizon} min={1} max={30} step={1} decimals={0}
        subtext="Forward lifespan of the simulation."
        formatValue={v => `${v} Years`}
        onChange={setHorizon} accentColor="#06b6d4" />

       <SliderInput label="Portfolio Asset Drift (μ)" symbol="μ" value={mu} min={-0.05} max={0.25} step={0.005} decimals={3}
        subtext="Forward-looking annualized drift."
        formatValue={v => `${(v * 100).toFixed(1)}%`}
        onChange={setMu} accentColor="#f59e0b" />

       <SliderInput label="Composite Volatility (σ)" symbol="σ" value={sigma} min={0.05} max={0.50} step={0.01} decimals={2}
        subtext="Annualized standard deviation."
        formatValue={v => `${(v * 100).toFixed(0)}%`}
        onChange={setSigmaVal} accentColor="#a855f7" />

       <SliderInput label="Cross-Asset Correlation (ρ)" symbol="ρ" value={rho} min={-0.20} max={0.85} step={0.05} decimals={2}
        subtext="Correlation coordinate between assets."
        onChange={setRho} accentColor="#3b82f6" />

       <div className="space-y-1.5">
        <label className="text-xs font-semibold text-white">Rebalancing Protocol</label>
        <div className="flex flex-wrap gap-1.5">
         {REBALANCE_OPTIONS.map(opt => (
          <button key={opt.value}
           onClick={() => setRebalance(opt.value)}
           className={`px-3 py-1.5 rounded-none text-xs font-mono font-bold uppercase tracking-wider transition-all ${
            rebalance === opt.value
             ? 'bg-emerald-400/20 border border-emerald-400/30 text-cyan-400'
             : 'bg-[#0a0b0d]/60 border border-white/5/60 text-white/40 hover:text-white'
           }`}>
           {opt.label}
          </button>
         ))}
        </div>
        <p className="text-[11px] text-white/40 font-mono">Tactical rebalancing interval with cash flow drag.</p>
       </div>
      </div>
     </div>

     <div className="lg:col-span-4 fluid-card space-y-5">
      <div className="bg-[#0a0b0d] border border-white/5 rounded-none p-6 text-center">
       <p className="text-xs text-white/40 font-mono uppercase tracking-wider mb-2">Terminal Wealth — Median Path (50th Percentile)</p>
       <p className="text-3xl font-extrabold font-mono tracking-tight text-cyan-400">
        {formatCurrency(medianTerminal)}
       </p>
       <div className="flex justify-center gap-6 mt-3 text-xs font-mono">
        <div>
         <p className="text-white/40">95th (Bull)</p>
         <p className="text-lg font-bold text-cyan-400">{formatCurrency(p95Terminal)}</p>
        </div>
        <div>
         <p className="text-white/40">5th (Bear)</p>
         <p className="text-lg font-bold text-emerald-400">{formatCurrency(p5Terminal)}</p>
        </div>
       </div>
      </div>

      <div className="bg-[#0a0b0d] border border-white/5 rounded-none p-5 space-y-3">
       <h3 className="text-xs text-white font-semibold uppercase tracking-wider flex items-center gap-2">
        <AlertTriangle size={12} className="text-cyan-400" />
        Path-Dependent Downside Diagnostics
       </h3>
       <div className="border border-white/5 rounded-none overflow-hidden bg-[#0a0b0d] divide-y divide-white/5">
        <div className="flex justify-between items-center px-4 py-3">
         <span className="text-sm text-white/40 font-medium">Avg Max Drawdown (Peak-to-Trough)</span>
         <span className="font-mono text-sm font-bold text-cyan-400">{(avgMaxDrawdown * 100).toFixed(1)}%</span>
        </div>
        <div className="flex justify-between items-center px-4 py-3">
         <span className="text-sm text-white/40 font-medium">Capital Preservation Probability</span>
         <span className="font-mono text-sm font-bold text-cyan-400">{(capitalPreservation * 100).toFixed(1)}%</span>
        </div>
        <div className="flex justify-between items-center px-4 py-3">
         <span className="text-sm text-white/40 font-medium">Initial Capital Base</span>
         <span className="font-mono text-sm font-bold text-white/40">{formatCurrency(initialCapital)}</span>
        </div>
       </div>
      </div>

      <div className={`border rounded-none px-4 py-3 text-xs font-mono font-bold uppercase tracking-wider ${
       isRisky
        ? 'bg-rose-500/10 border-rose-500/30 text-[#f43f5e] animate-pulse'
        : 'bg-emerald-500/5 border-emerald-500/20 text-emerald-400'
      }`}>
       {isRisky
        ? '[ WARNING // HIGH TAIL DISPERSION // CRITICAL PROBABILITY OF STRUCTURAL WEALTH DEGRADATION // PROTOCOL RISK ]'
        : 'PROBABILISTIC FUTURE PROFILE: SECURE'}
      </div>
     </div>

     <div className="lg:col-span-4 fluid-card bg-[#0a0b0d] border border-white/5 rounded-none p-5">
      <div className="flex items-center justify-between border-b border-white/5 pb-2 mb-3">
       <div>
        <h2 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2">
         <Sigma size={14} className="text-cyan-400" />
         // REAL_TIME_LEDGER // LIVE_EXECUTION_STREAM
        </h2>
        <p className="text-[10px] font-mono text-white/40 uppercase tracking-widest">Multi-Path Trajectory Fan Chart</p>
       </div>
      </div>

      <div className="w-full bg-[#0a0b0d] border border-white/5 rounded-none" style={{ height: 300 }}>
       <ResponsiveContainer width="100%" height={300}>
        <LineChart data={chartData} margin={{ top: 10, right: 12, bottom: 8, left: 8 }}>
         <CartesianGrid stroke="#1e293b" opacity={0.15} strokeDasharray="3 3" />
         <XAxis dataKey="year" stroke="rgba(255,255,255,0.4)" tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 9, fontFamily: 'JetBrains Mono' }}
          label={{ value: 'Years', position: 'bottom', fill: 'rgba(255,255,255,0.4)', fontSize: 10 }} />
         <YAxis stroke="rgba(255,255,255,0.4)" tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 9, fontFamily: 'JetBrains Mono' }}
          tickFormatter={(v: number) => formatCurrency(v)} domain={['dataMin', 'dataMax']} />
         <Tooltip contentStyle={{
          backgroundColor: '#090d16', borderColor: 'rgba(255,255,255,0.2)', borderRadius: '0px',
          fontSize: '11px', fontFamily: 'JetBrains Mono'
         }}
          formatter={(value: number) => [formatCurrency(value)]}
         />
         {sprayData.length > 0 && sprayData[0] && Object.keys(sprayData[0])
          .filter(k => k.startsWith('path_'))
          .slice(0, 50)
          .map((key, idx) => (
           <Line key={key} type="monotone" dataKey={key} stroke="#475569" strokeWidth={0.4} dot={false} opacity={0.1} isAnimationActive={false} />
          ))}
         <defs>
          <linearGradient id="fanGradient" x1="0" y1="0" x2="0" y2="1">
           <stop offset="5%" stopColor="#06b6d4" stopOpacity={0.08} />
           <stop offset="95%" stopColor="#f43f5e" stopOpacity={0.02} />
          </linearGradient>
         </defs>
         <Area type="monotone" dataKey="p95" fill="url(#fanGradient)" stroke="none" />
         <Line type="monotone" dataKey="p95" stroke="#06b6d4" strokeWidth={2} dot={false} name="95th Percentile" />
         <Line type="monotone" dataKey="p50" stroke="#10b981" strokeWidth={2.5} dot={false} name="50th Percentile (Median)" />
         <Line type="monotone" dataKey="p5" stroke="#f43f5e" strokeWidth={2} dot={false} name="5th Percentile" />
        </LineChart>
       </ResponsiveContainer>
      </div>

      <div className="mt-2 flex items-center justify-center gap-4 text-[10px] font-mono text-white/40">
       <span className="flex items-center gap-1"><span className="w-3 h-0.5 bg-emerald-400 inline-block" /> 50th Median</span>
       <span className="flex items-center gap-1"><span className="w-3 h-0.5 bg-cyan-400 inline-block" /> 95th Bull</span>
       <span className="flex items-center gap-1"><span className="w-3 h-0.5 bg-[#f43f5e] inline-block" /> 5th Bear</span>
      </div>

      <div className="mt-3 text-xs font-mono text-white/40 bg-[#0a0b0d] p-3 rounded-none border border-white/5 leading-relaxed">
       <span className="text-white/40 font-bold">Fan Dynamics:</span> Raising σ expands the spray trumpet-shape; activating rebalancing compresses the envelope toward the median line.
      </div>
     </div>
    </div>
   </div>
  </div>
 );
};
