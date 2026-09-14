import React, { useState, useMemo, useRef, useEffect, useCallback } from 'react';
import { useAssetClassPreselect } from '../hooks/useAssetClassPreselect';
import { ArrowLeft, TrendingUp, Activity, Sigma, Zap, AlertTriangle } from 'lucide-react';
import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';
import { BlockMath, InlineMath } from './math/MathRenderer';
import { InstrumentPicker } from './InstrumentPicker';
import type { InstrumentSnapshot } from '../lib/api';
import type { DataMode } from '../types/marketData';
import { useCandleData } from '../hooks/useCandleData';
import { useModelData } from '../hooks/useModelData';
import { candlesToVolatility, candlesToReturns } from '../lib/dataAdapters';

const { abs, exp, log, sqrt, pow, max, min, PI } = Math;

function gaussianRandom(): number {
 let u = 0, v = 0;
 while (u === 0) u = Math.random();
 while (v === 0) v = Math.random();
 return sqrt(-2.0 * log(u)) * Math.cos(2.0 * PI * v);
}

function thetaBK(t: number, a: number, sigma: number, R_flat: number): number {
 const lnR = log(R_flat);
 if (t < 1e-12) return a * lnR;
 return a * lnR + (sigma * sigma / a) * (1 - exp(-a * t));
}

function runBKSimulation(
 r0: number, R_flat: number, a: number, sigma: number, T_years: number, M: number,
): {
 paths: number[][];
 expectedTerminalRate: number;
 terminalRates: number[];
 negativeBreachCount: number;
 skewnessIndex: number;
 deterministicPath: number[];
 steps: number;
 dt: number;
} {
 const steps = max(10, Math.floor(T_years * 12));
 const h = T_years / steps;
 const lnr0 = log(r0);

 const paths: number[][] = Array.from({ length: M }, () => []);
 const terminalRates: number[] = [];
 let negBreach = 0;

 for (let p = 0; p < M; p++) {
  let lnr = lnr0;
  const pathVals: number[] = [exp(lnr) * 100];
  for (let s = 0; s < steps; s++) {
   const t = s * h;
   const theta_t = thetaBK(t, a, sigma, R_flat);
   const drift = theta_t - a * lnr;
   const dW = gaussianRandom() * sqrt(h);
   lnr = lnr + drift * h + sigma * dW;
   const rt = exp(lnr);
   pathVals.push(rt * 100);
  }
  paths[p] = pathVals;
  const finalR = exp(lnr);
  terminalRates.push(finalR);
  if (finalR <= 0) negBreach++;
 }

 const expectedTerminalRate = terminalRates.reduce((s, v) => s + v, 0) / M * 100;

 const detPath: number[] = [];
 {
  let lnr = lnr0;
  detPath.push(exp(lnr) * 100);
  for (let s = 0; s < steps; s++) {
   const t = s * h;
   const theta_t = thetaBK(t, a, sigma, R_flat);
   const drift = theta_t - a * lnr;
   lnr = lnr + drift * h;
   detPath.push(exp(lnr) * 100);
  }
 }

 const meanLn = terminalRates.map(v => log(v)).reduce((s, v) => s + v, 0) / M;
 let variance = 0;
 for (const v of terminalRates) {
  const d = log(v) - meanLn;
  variance += d * d;
 }
 variance /= M;
 const sigma_ln = sqrt(variance);
 const skewnessIndex = (exp(sigma_ln * sigma_ln) + 2) * sqrt(exp(sigma_ln * sigma_ln) - 1);

 return { paths, expectedTerminalRate, terminalRates, negativeBreachCount: negBreach, skewnessIndex, deterministicPath: detPath, steps, dt: h };
}

const LINE_COLORS = [
 '#10b981', '#06b6d4', '#f43f5e', '#8b5cf6', '#f59e0b',
 '#10b981', '#3b82f6', '#ec4899', '#14b8a6', '#f97316',
 '#a855f7', '#06b6d4', '#84cc16', '#e11d48', '#0ea5e9',
 '#d946ef', '#22c55e', '#eab308', '#64748b', '#38bdf8',
 '#fb7185', '#2dd4bf', '#fbbf24', '#818cf8', '#34d399',
 '#f472b6', '#4ade80', '#facc15', '#60a5fa', '#a78bfa',
 '#c084fc', '#67e8f9', '#fda4af', '#86efac', '#d8b4fe',
 '#7dd3fc', '#fdba74', '#9ca3af', '#6ee7b7', '#c4b5fd',
 '#fcd34d', '#5eead4', '#fca5a5', '#a7f3d0', '#93c5fd',
 '#fde68a', '#6b7280', '#9ca3af', '#d1d5db', '#e5e7eb',
];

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
 <div className="bg-[#0a0b0d] border border-white/5 rounded-none p-4 text-center">
  <p className="text-xs text-white/40 font-mono uppercase tracking-wider mb-1">{label}</p>
  <p className="text-2xl font-extrabold font-mono tracking-tight" style={{ color, textShadow: '0 0 20px ' + color + '33' }}>
   {value}
  </p>
  {sub && <p className="text-[10px] text-white/40 font-mono mt-1">{sub}</p>}
 </div>
);

export const BlackKarasinskiWorkspace: React.FC<{ onBack?: () => void }> = ({ onBack }) => {
 const [r0_pct, setR0] = useState(4.0);
 const [R_flat_pct, setR_flat] = useState(4.5);
 const [a, setA] = useState(0.15);
 const [sigma, setSigma] = useState(0.20);
 const [T_years, setT_years] = useState(5.0);
 const [M_paths, setM_paths] = useState(20);
 const [dataMode, setDataMode] = useState<DataMode>('synthetic');
 const [symbol, setSymbol] = useState('');
  useAssetClassPreselect(setSymbol);

 const startTimeRef = useRef<number>(0);
 const [latencyMs, setLatencyMs] = useState(0);

  const handleSnapshotReady = useCallback((snapshot: InstrumentSnapshot) => {
    setDataMode('live');
  }, []);

  const { data: candles, loading: candlesLoading } = useCandleData(symbol, { enabled: dataMode === 'live' });
 const { liveParams } = useModelData('BLACK_KARASINSKI', symbol, dataMode === 'live');

 useEffect(() => {
  if (dataMode === 'live') {
   if (liveParams.yieldCurve != null) {
    const yc = liveParams.yieldCurve;
    if (Array.isArray(yc) && yc.length > 0 && yc[0].rate != null) {
     setSigma(yc[0].rate * 100);
    }
   }
  }
 }, [dataMode, liveParams]);

 const r0 = r0_pct / 100;
 const R_flat = R_flat_pct / 100;

 const pipeline = useMemo(() => {
  startTimeRef.current = performance.now();
  const result = runBKSimulation(r0, R_flat, a, sigma, T_years, M_paths);
  const elapsed = performance.now() - startTimeRef.current;
  setLatencyMs(Math.round(elapsed * 100) / 100);
  return result;
 }, [r0, R_flat, a, sigma, T_years, M_paths]);

 const { paths, expectedTerminalRate, terminalRates, negativeBreachCount, skewnessIndex, deterministicPath, dt } = pipeline;

 const chartData = useMemo(() => {
  if (!paths || paths.length === 0) return [];
  const steps = paths[0].length;
  const data: Record<string, number>[] = [];
  for (let s = 0; s < steps; s++) {
   const point: Record<string, number> = { t: +(s * dt).toFixed(4) };
   for (let p = 0; p < paths.length; p++) {
    point['p' + p] = +paths[p][s].toFixed(4);
   }
   point['deterministic'] = +(deterministicPath[s] ?? 0).toFixed(4);
   data.push(point);
  }
  return data;
 }, [paths, deterministicPath, dt]);

 const showSpikeWarning = sigma >= 0.40;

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
      style={{ background: '#0a0b0d', border: '1px solid rgba(255,255,255,0.1)', color: '#10b981' }}>
      BK
     </div>
     <div>
      <h1 className="text-xl font-bold text-white tracking-tight flex items-center gap-2 flex-wrap">
       Black-Karasinski Model
       <span className="text-xs bg-[#0a0b0d] border border-white/5 text-white/40 px-1.5 py-0.5 rounded-none uppercase tracking-widest font-mono" style={{ color: '#10b981', borderColor: 'rgba(222,255,154,0.15)' }}>
        LOG-NORMAL SHORT RATE MC
       </span>
      </h1>
      <p className="text-sm text-white/40">Log-normal mean-reverting short rate model with positivity guarantee and exponential spike dynamics</p>
     </div>
     <div className="ml-auto hidden sm:flex items-center gap-3">
       <InstrumentPicker symbol={symbol} onSymbolChange={setSymbol} loading={candlesLoading} onSnapshotReady={handleSnapshotReady} />
       <div className="w-1.5 h-1.5 rounded-none bg-emerald-400" style={{}} />
       <span className="text-[10px] font-mono text-white/40">ENGINE LATENCY:</span>
      <span className="text-xs font-mono font-bold text-cyan-400">{latencyMs.toFixed(2)}ms</span>
     </div>
    </div>

    {/* PILLAR 1 — GOVERNING EQUATION FRAME (CAPM BLUEPRINT) */}
    <div className="w-full flex flex-col justify-center items-center py-6 border-b border-t border-white/5 bg-[#0a0b0d] mb-6">
      <span className="text-[10px] tracking-[0.2em] uppercase text-zinc-500 mb-3">
        Governing Equation — Framework Core
      </span>
      <div className="pillar1-classic-typeset">
      <div className="text-xs text-white/40 font-mono uppercase tracking-widest mb-4">
       Governing Equations - Black-Karasinski Log-Normal Short Rate SDE
      </div>
      <div className="latex-scroll-container flex flex-wrap items-center justify-center gap-x-6 gap-y-2 px-4">
        <div>
         <p className="text-xs text-cyan-400 font-mono uppercase tracking-wider mb-2">Log-Short Rate Process (SDE)</p>
         <BlockMath math="d\ln(r_t) = [\theta(t) - a \ln(r_t)]dt + \sigma dW_t" />
        </div>
        <div>
         <p className="text-xs text-cyan-400 font-mono uppercase tracking-wider mb-2">Positivity Transformation</p>
         <BlockMath math="r_t = \exp(\ln(r_t)) > 0 \quad (\text{Positivity Guaranteed})" />
        </div>
        <div>
         <p className="text-xs text-[#8b5cf6] font-mono uppercase tracking-wider mb-2">Time-Dependent Drift Calibration</p>
         <BlockMath math="\theta(t) = a \ln(f(0,t)) + \frac{\sigma^2}{a}(1 - e^{-a t})" />
        </div>
       </div>
     <div className="mt-3 flex items-center justify-center gap-2 sm:gap-4 text-xs text-white/40 font-mono leading-relaxed flex-wrap">
      <span>ln(r_t): Log Short Rate</span>
      <span>r_t: Actual Short Rate (always &gt; 0)</span>
      <span>theta(t): Time-Dependent Drift</span>
      <span>a: Mean Reversion Speed</span>
      <span>sigma: Log-Rate Volatility</span>
     </div>
      </div>
    </div>

    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 w-full max-w-full">

     <div className="lg:col-span-4 fluid-card bg-[#0a0b0d] border border-white/5 rounded-none p-5 space-y-4">
      <div className="text-xs text-white font-semibold uppercase tracking-wider flex items-center gap-2">
       <TrendingUp size={14} className="text-cyan-400" />
       // PARAMETER_CONTROLS // INPUT_VECTORS
      </div>

      <div className="pb-2 border-b border-white/5">
       <p className="text-[10px] text-white/40 font-bold uppercase tracking-wider font-mono mb-2">Market Curve Layer</p>
       <div className="space-y-2">
        <SliderInput symbol="r₀" value={r0_pct} min={0.5} max={15.0} step={0.1} decimals={2} suffix="%" onChange={setR0} desc="Starting instantaneous short rate baseline" />
        <SliderInput symbol="R_flat" value={R_flat_pct} min={1.0} max={12.0} step={0.1} decimals={2} suffix="%" onChange={setR_flat} desc="Target forward curve for theta(t) calibration" />
       </div>
      </div>

      <div>
       <p className="text-[10px] text-white/40 font-bold uppercase tracking-wider font-mono mb-2">Structural Coefficients</p>
       <div className="space-y-2">
        <SliderInput symbol="a" value={a} min={0.01} max={0.80} step={0.01} decimals={3} onChange={setA} desc="Velocity of pull-back toward the forward curve" />
        <SliderInput symbol="σ" value={sigma} min={0.05} max={0.50} step={0.01} decimals={3} onChange={setSigma} desc="Amplitude of exponential rate shocks" />
        <SliderInput symbol="T" value={T_years} min={1.0} max={10.0} step={0.5} decimals={1} suffix="yr" onChange={setT_years} desc="Total Monte Carlo timeline in years" />
        <SliderInput symbol="M_paths" value={M_paths} min={5} max={50} step={1} decimals={0} onChange={setM_paths} desc="Number of simulated short-rate path tracks" />
       </div>
      </div>
     </div>

     <div className="lg:col-span-4 fluid-card space-y-5">
      <MetricBlock label="NUMERICAL ESTIMATED TERMINAL RATE E[r_T]" value={expectedTerminalRate.toFixed(2) + '%'} color="#10b981"
       sub={'Expected short rate at t = ' + T_years.toFixed(1) + 'yr across ' + M_paths + ' paths'} />

      <div className="grid grid-cols-2 gap-3">
       <MetricBlock label="Right-Skewness Asymmetry Index" value={skewnessIndex.toFixed(3)} color="#06b6d4"
        sub={'Log-normal skew (positive = right tail heavy)'} />
       <MetricBlock label="Negative Rate Breach Count" value={negativeBreachCount.toString() + ' / ' + M_paths} color="#10b981"
        sub={'Guaranteed positivity boundary (all rt > 0)'} />
      </div>

      {showSpikeWarning ? (
       <div className="bg-[#0a0b0d] border border-rose-500/40 rounded-none p-4">
        <div className="flex items-center gap-2 mb-1">
         <AlertTriangle size={14} className="text-amber-400" />
         <span className="text-xs font-mono font-bold uppercase tracking-wider text-amber-400">
          EXPONENTIAL SPIKE REGIME
         </span>
        </div>
        <p className="text-xs font-mono text-amber-400/80 text-center blink">
         [ HIGH ASYMMETRIC TAIL RISK // EXPONENTIAL RATE SPIKE HAZARD // UPPER REGIME DIVERGENCE WARNING ]
        </p>
       </div>
      ) : (
       <div className="bg-[#0a0b0d] border border-emerald-500/30 rounded-none p-3 text-center">
        <span className="text-xs font-mono font-bold uppercase tracking-wider text-emerald-400">
         POSITIVITY STATUS: GUARANTEED (LOG-NORMAL)
        </span>
       </div>
      )}

      <div className="bg-[#0a0b0d] border border-white/5 rounded-none p-4 space-y-2">
       <div className="flex items-center gap-1.5">
        <Sigma size={12} className="text-cyan-400" />
        <span className="text-[10px] font-mono text-white/40 uppercase tracking-wider">Log-Normal Distribution Ledger</span>
       </div>
       <div className="grid grid-cols-2 gap-2">
        <div className="border border-white/5 rounded-none bg-[#0a0b0d] p-2.5">
         <p className="text-[10px] font-mono text-white/40 uppercase tracking-wider">Mean Reversion Half-Life</p>
         <p className="text-sm font-extrabold font-mono text-cyan-400">{a > 0.001 ? (log(2) / a).toFixed(2) + 'yr' : 'INF'}</p>
        </div>
        <div className="border border-white/5 rounded-none bg-[#0a0b0d] p-2.5">
         <p className="text-[10px] font-mono text-white/40 uppercase tracking-wider">Median Terminal Rate</p>
         <p className="text-sm font-extrabold font-mono text-cyan-400">{(expectedTerminalRate / exp(skewnessIndex > 0 ? skewnessIndex * 0.1 : 0)).toFixed(2) + '%'}</p>
        </div>
       </div>
      </div>

      <div className="flex items-center justify-between pt-2 border-t border-white/5">
       <div className="flex items-center gap-1.5">
        <Zap size={10} className="text-cyan-400" />
        <span className="text-xs font-mono font-semibold text-cyan-400 uppercase tracking-wider">INFERENCE SPEED</span>
       </div>
       <span className="text-xs font-mono text-white/40">{latencyMs.toFixed(2)} ms</span>
      </div>
     </div>

     <div className="lg:col-span-4 fluid-card bg-[#0a0b0d] border border-white/5 rounded-none p-5">
      <div className="flex items-center justify-between border-b border-white/5 pb-2 mb-3">
       <div>
        <h2 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2">
         <Activity size={14} className="text-cyan-400" />
         // REAL_TIME_LEDGER // LIVE_EXECUTION_STREAM
        </h2>
        <p className="text-[10px] font-mono text-white/40 uppercase tracking-widest">Log-Normal Short-Rate Path Simulation</p>
       </div>
      </div>

      <div className="bg-[#0a0b0d] border border-white/5 rounded-none p-2">
       <p className="text-[10px] font-mono text-white/40 mb-1 text-center">
        Black-Karasinski Simulated Short Rate - {M_paths} Paths (T = {T_years.toFixed(1)}yr)
       </p>
       <div style={{ height: 260 }}>
        <ResponsiveContainer width="100%" height={260}>
         <LineChart data={chartData} margin={{ top: 4, right: 6, bottom: 2, left: 0 }}>
          <CartesianGrid stroke="#1e293b" opacity={0.2} strokeDasharray="3 3" />
          <XAxis dataKey="t" tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 8 }} axisLine={false}
           tickFormatter={(v: number) => v.toFixed(1) + 'y'} domain={[0, T_years]} />
          <YAxis hide={true} domain={['auto', 'auto']} />
          <Tooltip
           contentStyle={{ backgroundColor: '#090d16', borderColor: 'rgba(255,255,255,0.2)', borderRadius: '0px', fontSize: '11px', padding: '6px 10px' }}
           labelStyle={{ fontWeight: 'bold', color: '#fff', fontSize: '11px' }}
           labelFormatter={(label: number) => 't = ' + label.toFixed(2) + 'yr'}
           formatter={(value: number) => [value.toFixed(2) + '%', 'Short Rate']}
          />
          {chartData.length > 0 && Array.from({ length: Math.min(M_paths, 50) }, (_, p) => (
           <Line key={'p' + p} type="monotone" dataKey={'p' + p} stroke={LINE_COLORS[p % LINE_COLORS.length]} strokeWidth={1} dot={false} isAnimationActive={false} opacity={0.6} />
          ))}
          {chartData.length > 0 && (
           <Line type="monotone" dataKey="deterministic" stroke="#fbbf24" strokeWidth={2.5} dot={false} isAnimationActive={false} strokeDasharray="6 3" opacity={1} />
          )}
          {chartData.length > 0 && (
           <Line type="monotone" dataKey="zeroLine" stroke="#ef4444" strokeWidth={1} dot={false} isAnimationActive={false} strokeDasharray="2 2" opacity={0.4} data={chartData.map((d: Record<string, number>) => ({ ...d, zeroLine: 0 }))} />
          )}
         </LineChart>
        </ResponsiveContainer>
       </div>
      </div>

      <div className="mt-2 text-xs font-mono text-white/40 bg-[#0a0b0d] p-3 rounded-none border border-white/5 leading-relaxed text-center">
       <span className="text-white/40 font-bold">Interactive Physics:</span> Increasing Log-Rate Volatility (sigma) flares the upper path boundaries exponentially upward into intense spikes while lower paths compress asymptotically toward the 0% line but never cross it. Increasing Mean Reversion Speed (a) flattens the exponential spikes, pinning paths into a dense stream around the dashed yellow baseline.
      </div>
     </div>
    </div>
   </div>

   <style>{'.blink { animation: blinkWarning 1.2s ease-in-out infinite; } @keyframes blinkWarning { 0%, 100% { opacity: 1; } 50% { opacity: 0.4; } }'}</style>
  </div>
 );
};
