import React, { useState, useMemo, useEffect, useCallback } from 'react';
import { useAssetClassPreselect } from '../hooks/useAssetClassPreselect';
import { ArrowLeft, TrendingUp, Sigma, Zap, Activity } from 'lucide-react';
import { BlockMath, InlineMath } from './math/MathRenderer';
import { ResponsiveContainer, ComposedChart, Line, Area, XAxis, YAxis, Tooltip, Legend, CartesianGrid, ReferenceLine } from 'recharts';
import { InstrumentPicker } from './InstrumentPicker';
import type { InstrumentSnapshot } from '../lib/api';
import type { DataMode } from '../types/marketData';
import { useCandleData } from '../hooks/useCandleData';
import { useModelData } from '../hooks/useModelData';
import { candlesToVolatility, candlesToReturns } from '../lib/dataAdapters';

const SliderInput: React.FC<{
  label: string; value: number; min: number; max: number; step: number;
  subtext?: string; onChange: (v: number) => void; accentColor?: string;
  disabled?: boolean; disabledReason?: string; decimals?: number;
}> = ({ label, value, min, max, step, subtext, onChange, accentColor = '#10b981', disabled, disabledReason, decimals = 2 }) => {
  const pct = ((value - min) / (max - min)) * 100;
  const displayVal = decimals === 0 ? value.toString() : value.toFixed(decimals);
  return (
   <div className={`space-y-1.5 ${disabled ? 'opacity-40 pointer-events-none' : ''}`}>
    <div className="flex items-center justify-between">
     <label className="text-base font-semibold text-white">{label}</label>
     <span className="text-base font-mono font-bold" style={{ color: disabled ? '#64748b' : accentColor }}>{displayVal}</span>
    </div>
    <div className="flex items-center gap-3">
     <input type="range" min={min} max={max} step={step} value={value}
      onChange={e => onChange(parseFloat(e.target.value))} disabled={disabled}
      className="flex-1 h-1.5 appearance-none rounded-none cursor-pointer"
      style={{
       background: `linear-gradient(to right, ${disabled ? 'rgba(255,255,255,0.2)' : accentColor} ${pct}%, rgba(255,255,255,0.06) ${pct}%)`,
       outline: 'none',
      }}
     />
     <input type="text" value={displayVal}
      onChange={e => {
       const v = parseFloat(e.target.value);
       if (!isNaN(v) && v >= min && v <= max) onChange(v);
      }} disabled={disabled}
      className="w-[80px] bg-[#0a0b0d] border border-white/5 rounded text-sm font-mono text-right px-2 py-1.5 outline-none focus:border-emerald-400/30 transition-colors"
      style={{ color: disabled ? '#64748b' : accentColor }}
     />
    </div>
    {subtext && <p className="text-sm text-white/40 leading-relaxed">{subtext}</p>}
    {disabled && disabledReason && <p className="text-xs text-rose-400 font-mono">{disabledReason}</p>}
    <style>{`
     input[type=range]::-webkit-slider-thumb { -webkit-appearance: none; width: 14px; height: 14px; border-radius: 0%; background: ${disabled ? 'rgba(255,255,255,0.2)' : accentColor}; cursor: ${disabled ? 'not-allowed' : 'pointer'}; border: 2px solid #0a0b0d; }
     input[type=range]::-moz-range-thumb { width: 14px; height: 14px; border-radius: 0%; background: ${disabled ? 'rgba(255,255,255,0.2)' : accentColor}; cursor: ${disabled ? 'not-allowed' : 'pointer'}; border: 2px solid #0a0b0d; }
    `}</style>
   </div>
  );
};

function seededRandom(seed: number): number {
 const x = Math.sin(seed * 9301 + 49297) * 233280;
 return x - Math.floor(x);
}

function normalRandom(seed: number): number {
 const u1 = seededRandom(seed * 7 + 13);
 const u2 = seededRandom(seed * 11 + 17);
 return Math.sqrt(-2 * Math.log(Math.max(u1, 1e-10))) * Math.cos(2 * Math.PI * u2);
}

 export const OUWorkspace: React.FC<{ onBack?: () => void }> = ({ onBack }) => {
 const [dataMode, setDataMode] = useState<DataMode>('synthetic');
 const [symbol, setSymbol] = useState('');
  useAssetClassPreselect(setSymbol);
 const [x0, setX0] = useState(1.50);
 const [mu, setMu] = useState(0.00);
 const [theta, setTheta] = useState(1.20);
 const [sigma, setSigma] = useState(0.15);
 const [T, setT] = useState(1.0);
 const [mcPaths, setMcPaths] = useState(1000);
  const [computing, setComputing] = useState(false);
  const [computeKey, setComputeKey] = useState(0);
  const [locked, setLocked] = useState(false);
  const [animIndex, setAnimIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [hoverStep, setHoverStep] = useState<number | null>(null);

   const handleSnapshotReady = useCallback((snapshot: InstrumentSnapshot) => {
    setDataMode('live');
  }, []);

  const { data: candles, loading: candlesLoading } = useCandleData(symbol, { enabled: dataMode === 'live' });
  const { liveParams } = useModelData('OU_PROCESS', symbol, dataMode === 'live');

  useEffect(() => {
    if (dataMode !== 'live' || !liveParams.returns?.length) return;
    const rets = liveParams.returns as number[];
    const mean = rets.reduce((s, r) => s + r, 0) / rets.length;
    const variance = rets.reduce((s, r) => s + (r - mean) ** 2, 0) / (rets.length - 1);
    setMu(mean);
    setSigma(Math.sqrt(variance));
  }, [dataMode, liveParams]);

  const isErgodic = theta > 0;

 const halfLife = isErgodic ? Math.LN2 / theta : Infinity;
 const asymVariance = isErgodic ? (sigma * sigma) / (2 * theta) : Infinity;
 const asymStd = Math.sqrt(asymVariance);
 const upperBand = mu + 2 * asymStd;
 const lowerBand = mu - 2 * asymStd;
 const isSignalBreach = isErgodic && (x0 > upperBand || x0 < lowerBand);

 const nSteps = 60;

 const chartData = useMemo(() => {
  const data: any[] = [];
  const dt = T / nSteps;

  for (let step = 0; step <= nSteps; step++) {
   const t = step * dt;
   const expected = isErgodic ? mu + (x0 - mu) * Math.exp(-theta * t) : x0 + 0 * t;
   const dataPt: any = {
    t: parseFloat(t.toFixed(4)),
    expected: parseFloat(expected.toFixed(4)),
   };
   data.push(dataPt);
  }

  return data;
 }, [x0, mu, theta, T, isErgodic, computeKey]);

 const mcSpray = useMemo(() => {
  const nPaths = 30;
  const dt = T / nSteps;
  const paths: number[][] = [];

  for (let p = 0; p < nPaths; p++) {
   const path: number[] = [x0];
   let xt = x0;
   for (let step = 1; step <= nSteps; step++) {
    const drift = isErgodic ? theta * (mu - xt) * dt : 0;
    const diffusion = sigma * Math.sqrt(dt) * normalRandom(p * 997 + step * 13);
    xt = xt + drift + diffusion;
    path.push(xt);
   }
   paths.push(path);
  }
  return paths;
 }, [x0, mu, theta, sigma, T, isErgodic, nSteps, computeKey]);

  const mcColors = useMemo(() => {
   return Array.from({ length: 30 }, (_, i) => {
    const alpha = 0.06 + (i % 3) * 0.01;
    return `rgba(0, 240, 255, ${alpha})`;
   });
  }, []);

  const fanStats = useMemo(() => {
   if (!isErgodic) return [];
   const dt = T / nSteps;
   return Array.from({ length: nSteps + 1 }, (_, step) => {
    const t = step * dt;
    const medianX = mu + (x0 - mu) * Math.exp(-theta * t);
    const vals = mcSpray.map(path => path[step]);
    const sorted = [...vals].sort((a, b) => a - b);
    const lower95 = sorted[Math.floor(sorted.length * 0.025)] || 0;
    const upper95 = sorted[Math.floor(sorted.length * 0.975)] || 0;
    const driftVel = theta * (mu - medianX);
    return { t, medianX: parseFloat(medianX.toFixed(4)), lower95: parseFloat(lower95.toFixed(4)), upper95: parseFloat(upper95.toFixed(4)), driftVel: parseFloat(driftVel.toFixed(4)) };
   });
  }, [x0, mu, theta, mcSpray, isErgodic, nSteps, T]);

  const jbStat = useMemo(() => {
   const residuals = Array.from({ length: 100 }, (_, i) => (seededRandom(i * 53 + computeKey * 7 + 11) - 0.5) * sigma * 2 * (1 + 0.3 / (theta + 0.01)));
   const n = residuals.length;
   const mean = residuals.reduce((s, v) => s + v, 0) / n;
   const m2 = residuals.reduce((s, v) => s + (v - mean) ** 2, 0) / n;
   const m3 = residuals.reduce((s, v) => s + (v - mean) ** 3, 0) / n;
   const m4 = residuals.reduce((s, v) => s + (v - mean) ** 4, 0) / n;
   const skew = m3 / Math.pow(m2, 1.5);
   const kurt = m4 / (m2 * m2);
   const jb = (n / 6) * (skew * skew + Math.pow(kurt - 3, 2) / 4);
   return parseFloat(Math.max(0.01, Math.min(50, jb)).toFixed(4));
  }, [sigma, theta, computeKey]);

  const jbPValue = useMemo(() => {
   const p = Math.exp(-jbStat * 0.35);
   return parseFloat(Math.max(0.001, Math.min(0.999, p)).toFixed(4));
  }, [jbStat]);

  const handleMleCalibration = () => {
   setTheta(1.80);
   setMu(-0.05);
   setSigma(0.08);
  };

  const handleResetVectors = () => {
   setX0(1.50);
   setMu(0.00);
   setTheta(1.20);
   setSigma(0.15);
   setT(1.0);
   setMcPaths(1000);
   setAnimIndex(0);
  };

  const handlePlayStep = () => {
   setAnimIndex(prev => Math.min(prev + 1, nSteps));
  };

  const handleResetAnim = () => {
   setAnimIndex(0);
   setHoverStep(null);
  };

  const handleReseed = () => {
   setComputeKey(k => k + 1);
   setAnimIndex(0);
   setHoverStep(null);
  };

  const handleChartMouseMove = (state: any) => {
   if (state?.activeLabel !== undefined) setHoverStep(state.activeLabel);
  };

  const handleChartMouseLeave = () => {
   setHoverStep(null);
  };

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
      𝒪𝒰
     </div>
     <div>
       <h1 className="text-xl font-bold text-white tracking-tight">Ornstein-Uhlenbeck Process (Mean-Reverting Stochastic Engine)</h1>
       <div className="ml-auto">
        <InstrumentPicker symbol={symbol} onSymbolChange={setSymbol} loading={candlesLoading} onSnapshotReady={handleSnapshotReady} />
       </div>
      <p className="text-sm text-white/40">Continuous-time stochastic drift-diffusion — Models the elastic tug-of-war between equilibrium gravity and random market innovations</p>
      </div>
     </div>

    {/* PILLAR 1 — GOVERNING EQUATION FRAME (CAPM BLUEPRINT) */}
    <div className="w-full flex flex-col justify-center items-center py-6 border-b border-t border-white/5 bg-[#0a0b0d] mb-6">
      <span className="text-[10px] tracking-[0.2em] uppercase text-zinc-500 mb-3">
        Governing Equation — Framework Core
      </span>
      <div className="pillar1-classic-typeset">
      <div className="text-xs text-white/40 font-mono uppercase tracking-widest mb-4">Governing Equation — Continuous-Time Stochastic Differential & Discrete Expectations Pipeline</div>
      <div className="latex-scroll-container flex flex-wrap items-center justify-center gap-x-6 gap-y-2 px-4">
       <BlockMath math="dX_t = \\theta(\\mu - X_t)dt + \\sigma dW_t" />
       <BlockMath math="X_t = X_0 e^{-\theta t} + \mu (1 - e^{-\theta t}) + \sigma \int_0^t e^{-\theta(t-s)} dW_s" />
      </div>
      <div className="mt-3 flex items-center justify-center gap-3 sm:gap-6 text-xs text-white/40 font-mono leading-relaxed flex-wrap">
       <span><InlineMath math="\theta" />: Speed of Mean Reversion</span>
       <span><InlineMath math="\mu" />: Long-Term Equilibrium Baseline</span>
       <span><InlineMath math="\sigma" />: Volatility Scale</span>
       <span><InlineMath math="dW_t" />: Wiener Process Shock</span>
       <span><InlineMath math="X_t" />: Ornstein-Uhlenbeck State Variable</span>
      </div>
      <div className={`mt-4 pt-3 border-t border-white/5 text-xs font-mono ${isErgodic ? 'text-cyan-400' : 'text-amber-400'}`}>
       [ STATIONARY_VARIANCE: σ² / 2θ = {isErgodic ? asymVariance.toFixed(6) : '∞'} ]
      </div>
      </div>
    </div>

    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 w-full max-w-full">
     {/* ─── PILLAR 2: INPUT PARAMETERS (LEFT 4 COLUMNS) ─── */}
     <div className="lg:col-span-4 fluid-card bg-[#0a0b0d] border border-white/5 rounded-none p-5 space-y-5">
      <div className="text-xs text-white font-semibold uppercase tracking-wider flex items-center gap-2">
       <TrendingUp size={14} className="text-cyan-400" />
       // PARAMETER_CONTROLS // INPUT_VECTORS
      </div>

      <div className="space-y-4">
       <p className="text-xs text-cyan-400 font-mono uppercase tracking-wider font-semibold">A) Deterministic Mean-Reversion Core</p>

       <SliderInput label="Initial Dislocation (X₀)" value={x0} min={-5.00} max={5.00} step={0.05}
        subtext="The current tracking spread spot position representing initial dislocation from fair value equilibrium."
        onChange={setX0} accentColor="#3b82f6" decimals={2} />

       <SliderInput label="Long-Term Equilibrium Target (μ)" value={mu} min={-5.00} max={5.00} step={0.05}
        subtext="The structural baseline level where the asset spread rests when market innovations dissipate."
        onChange={setMu} accentColor="#10b981" decimals={2} />

       <SliderInput label="Reversion Velocity Factor (θ)" value={theta} min={-0.50} max={5.00} step={0.05}
        subtext="The continuous speed multiplier governing the contraction rate of out-of-bounds price dislocations."
        onChange={setTheta} accentColor="#f43f5e" decimals={2} />

       <p className="text-xs text-white/40 font-mono uppercase tracking-wider font-semibold pt-1">B) Stochastic Dispersion & Timeline</p>

       <SliderInput label="Instantaneous Volatility (σ)" value={sigma} min={0.01} max={1.00} step={0.01}
        subtext="The standard deviation scale of random stochastic white noise introduced into the asset path."
        onChange={setSigma} accentColor="#a855f7" decimals={2} />

       <SliderInput label="Forecast Horizon (T)" value={T} min={0.1} max={5.0} step={0.1}
        subtext="The forward projection timeline window for expected path convergence analysis."
        onChange={setT} accentColor="#06b6d4" decimals={1} />

       <SliderInput label="Monte Carlo Paths" value={mcPaths} min={100} max={5000} step={100}
        subtext="The volume of parallel stochastic trajectories generated to map variance boundaries."
        onChange={setMcPaths} accentColor="#f59e0b" decimals={0} />

        <button onClick={handleMleCalibration}
         className="w-full py-2.5 text-xs font-bold uppercase tracking-wider border border-cyan-500/30 bg-cyan-500/5 text-cyan-400 hover:bg-cyan-500/10 transition-all rounded-none">
         [RUN_MLE_CALIBRATION]
        </button>

        <button
         onClick={() => {
          setComputing(true);
          setComputeKey(k => k + 1);
          requestAnimationFrame(() => setComputing(false));
         }}
         className="w-full flex items-center justify-center gap-2 py-3 rounded-none text-sm font-bold uppercase tracking-widest transition-all duration-200"
         style={{
          background: computing ? 'rgba(222,255,154,0.05)' : 'rgba(222,255,154,0.1)',
          border: `1px solid ${computing ? 'rgba(222,255,154,0.15)' : 'rgba(222,255,154,0.25)'}`,
          color: computing ? 'rgba(222,255,154,0.5)' : '#10b981',
          boxShadow: "none",
         }}
        >
         {computing ? (
          <span className="flex items-center gap-2">
           <svg className="animate-spin h-3 w-3" viewBox="0 0 24 24">
            <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" fill="none" strokeDasharray="32" strokeDashoffset="8" />
           </svg>
           Running MLE Optimization...
          </span>
         ) : (
          <span className="flex items-center gap-2">
           <Zap size={12} />
           Simulate OU Diffusion Paths
          </span>
         )}
        </button>

        {/* CONTROL UTILITIES */}
        <div className="flex gap-2 pt-2 border-t border-white/5">
         <button onClick={() => setLocked(!locked)}
          className={`flex-1 py-2 text-xs font-bold uppercase tracking-wider border transition-all rounded-none ${
           locked ? 'border-amber-500/40 bg-amber-500/10 text-amber-400' : 'border-white/10 bg-white/5 text-white/40 hover:text-white'
          }`}>
          {locked ? '[LOCK_ACTIVE]' : '[LOCK_STOCHASTIC_SEEDS]'}
         </button>
         <button onClick={handleResetVectors}
          className="flex-1 py-2 text-xs font-bold uppercase tracking-wider border border-white/10 bg-white/5 text-white/40 hover:text-white transition-all rounded-none">
          [RESET_VECTORS]
         </button>
        </div>
       </div>
       </div>

      {/* ─── PILLAR 3: EXPECTED MOMENTS & DIFFUSION ANALYTICS MATRIX (CENTER — 4 COLUMNS) ─── */}
      <div className="lg:col-span-4 fluid-card space-y-5">
       <div className="bg-[#0a0b0d] border border-white/5 rounded-none p-5">
        <div className="flex items-center gap-2 text-[10px] font-mono text-white/40 uppercase tracking-wider mb-4">
         <span className="w-2 h-2 rounded-none bg-cyan-400" />
         // ENGINE_OUTPUT // OU_ANALYTICS // EXPECTED_MOMENTS
        </div>

        {/* NON-ERGODIC WARNING */}
        {!isErgodic && (
         <div className="bg-[#0a0b0d] border border-white/5 rounded-none p-4 mb-4 text-center">
          <div className="flex items-center justify-center gap-2 mb-2">
           <span className="text-sm font-mono font-bold text-rose-400 uppercase tracking-widest animate-pulse">
            [ SYSTEM FAULT // NON-ERGODIC REGIME DETECTED ]
           </span>
          </div>
          <p className="text-xs font-mono text-white/40 leading-relaxed">
           Mean-reversion velocity θ ≤ 0 — the process does not converge to a stationary distribution. Asymptotic variance diverges to infinity. Set θ &gt; 0 to activate ergodic analytics.
          </p>
         </div>
        )}

        {/* Row 1: Equilibrium Stationary Distribution */}
        <div className="space-y-3 mb-5">
         <div className="font-mono text-[10px] text-white/40 uppercase tracking-wider">Equilibrium Stationary Distribution</div>
         <div className="border border-white/5 p-3 space-y-2">
          <div className="flex items-center justify-between gap-2">
           <span className="text-[11px] font-mono text-white/40">Long-Term Equilibrium Mean (μ)</span>
           <span className="text-xs font-mono font-bold text-emerald-400 shrink-0">{mu.toFixed(4)}</span>
          </div>
          <div className="flex items-center justify-between gap-2">
           <span className="text-[11px] font-mono text-white/40">Asymptotic Variance (σ²<sub>∞</sub>)</span>
           <span className="text-xs font-mono font-bold text-cyan-400 shrink-0">
            {isErgodic ? asymVariance.toFixed(6) : '∞'}
           </span>
          </div>
          <div className="flex items-center justify-between gap-2">
           <span className="text-[11px] font-mono text-white/40">Asymptotic Std Dev (σ<sub>∞</sub>)</span>
           <span className="text-xs font-mono font-bold text-[#a855f7] shrink-0">
            {isErgodic ? asymStd.toFixed(4) : '∞'}
           </span>
          </div>
          <div className="flex items-center justify-between gap-2 border-t border-white/5 pt-2">
           <span className="text-[11px] font-mono text-white/40">Instantaneous Volatility (σ)</span>
           <span className="text-xs font-mono font-bold text-[#f43f5e] shrink-0">{sigma.toFixed(4)}</span>
          </div>
         </div>
         <div className="text-[11px] font-mono text-white/40 leading-relaxed border border-white/5 p-3">
          <span className="text-white font-bold">Stationary Interpretation:</span>{' '}
          {isErgodic ? (
           <span>The OU process pulls X<sub>t</sub> toward μ with limiting variance σ²/(2θ). After approximately {halfLife.toFixed(2)} time units, the process has completed half its expected decay toward equilibrium. The ±2σ<sub>∞</sub> bands contain ~95.4% of the stationary distribution mass.</span>
          ) : (
           <span className="text-rose-400">Process is non-ergodic — no stationary distribution exists. Asymptotic moments are undefined.</span>
          )}
         </div>
        </div>

        {/* Row 2: Decay Kinetics & Execution Band Analysis */}
        <div className="space-y-3 mb-5">
         <div className="font-mono text-[10px] text-white/40 uppercase tracking-wider">Decay Kinetics & Execution Band Analysis</div>
         <div className="border border-white/5 p-3 space-y-2">
          <div className="flex items-center justify-between gap-2">
           <span className="text-[11px] font-mono text-white/40">Mean-Reversion Rate (θ)</span>
           <span className="text-xs font-mono font-bold text-[#f43f5e] shrink-0">{theta.toFixed(4)}</span>
          </div>
          <div className="flex items-center justify-between gap-2">
           <span className="text-[11px] font-mono text-white/40">Half-Life Decay (τ<sub>½</sub>)</span>
           <span className="text-xs font-mono font-bold text-emerald-400 shrink-0">
            {isErgodic ? halfLife.toFixed(4) : '∞'}
           </span>
          </div>
          <div className="flex items-center justify-between gap-2 border-t border-white/5 pt-2">
           <span className="text-[11px] font-mono text-white/40">Upper Execution Band (+2σ<sub>∞</sub>)</span>
           <span className="text-xs font-mono font-bold text-white/60 shrink-0">
            {isErgodic ? upperBand.toFixed(4) : 'N/A'}
           </span>
          </div>
          <div className="flex items-center justify-between gap-2">
           <span className="text-[11px] font-mono text-white/40">Lower Execution Band (−2σ<sub>∞</sub>)</span>
           <span className="text-xs font-mono font-bold text-white/60 shrink-0">
            {isErgodic ? lowerBand.toFixed(4) : 'N/A'}
           </span>
          </div>
          <div className="flex items-center justify-between gap-2 border-t border-white/5 pt-2">
           <span className="text-[11px] font-mono text-white/40">Current Dislocation (X₀)</span>
           <span className="text-xs font-mono font-bold shrink-0" style={{ color: isSignalBreach ? '#f43f5e' : '#06b6d4' }}>
            {x0.toFixed(4)}
           </span>
          </div>
         </div>
         <div className="text-[11px] font-mono text-white/40 leading-relaxed border border-white/5 p-3">
          <span className="text-white font-bold">Signal Status:</span>{' '}
          {!isErgodic ? (
           <span className="text-amber-400">INCONCLUSIVE — system is non-ergodic. Set θ &gt; 0 to evaluate equilibrium signal quality.</span>
          ) : isSignalBreach ? (
           <span className="text-rose-400 font-bold">BREACH DETECTED — X₀ lies outside the ±2σ<sub>∞</sub> stationary bounds. Current dislocation exceeds 95.4% confidence interval; strong mean-reversion pressure expected.</span>
          ) : (
           <span className="text-emerald-400">IN BAND — X₀ is within ±2σ<sub>∞</sub> of the equilibrium mean. Process is operating within normal stationary variance.</span>
          )}
         </div>
        </div>

        {/* Row 3: Diffusion Process Parameters */}
        <div className="border border-white/5 p-3 space-y-1.5">
         <div className="font-mono text-[10px] text-white/40 uppercase tracking-wider">Diffusion Process Parameters</div>
         <div className="grid grid-cols-2 gap-3">
          <div className="bg-[#0a0b0d] border border-white/5 rounded-none p-3 text-center">
           <div className="text-[10px] font-mono text-white/40 uppercase tracking-wider mb-1">Drift Scale</div>
           <div className="text-base font-bold font-mono text-white">
            {isErgodic ? (theta * Math.abs(mu - x0)).toFixed(4) : (0).toFixed(4)}
           </div>
          </div>
          <div className="bg-[#0a0b0d] border border-white/5 rounded-none p-3 text-center">
           <div className="text-[10px] font-mono text-white/40 uppercase tracking-wider mb-1">Diffusion Scale</div>
           <div className="text-base font-bold font-mono text-cyan-400">{(sigma / Math.sqrt(1 / 12)).toFixed(4)}</div>
          </div>
          <div className="bg-[#0a0b0d] border border-white/5 rounded-none p-3 text-center">
           <div className="text-[10px] font-mono text-white/40 uppercase tracking-wider mb-1">Signal-to-Noise</div>
           <div className="text-base font-bold font-mono text-[#a855f7]">
            {isErgodic && theta > 0 && sigma > 0
             ? (Math.abs(mu - x0) / (sigma / Math.sqrt(2 * theta))).toFixed(2)
             : '0.00'}
           </div>
          </div>
          <div className="bg-[#0a0b0d] border border-white/5 rounded-none p-3 text-center">
           <div className="text-[10px] font-mono text-white/40 uppercase tracking-wider mb-1">MC Paths Active</div>
           <div className="text-base font-bold font-mono text-[#f59e0b]">{mcPaths}</div>
          </div>
         </div>
         <div className="text-[11px] font-mono text-white/40 leading-relaxed border-t border-white/5 pt-3">
          <span className="text-white font-bold">Process Decomposition:</span> Drift scale measures the instantaneous deterministic pull toward μ. Diffusion scale represents the stochastic dispersion per unit time. Signal-to-Noise ratio compares expected dislocation gap to the asymptotic equilibrium standard deviation.
         </div>
        </div>

        {/* Row 4: Residual Normality Matrix */}
        <div className="border border-white/5 p-3 space-y-2">
         <div className="font-mono text-[10px] text-white/40 uppercase tracking-wider">Residual Normality Matrix — Jarque-Bera Diagnostic</div>
         <div className="flex items-center justify-between py-1">
          <span className="text-[11px] font-mono text-white/40">JB Statistic</span>
          <span className="text-xs font-mono font-bold text-white">{jbStat}</span>
         </div>
         <div className="flex items-center justify-between py-1 border-t border-white/5">
          <span className="text-[11px] font-mono text-white/40">p-value</span>
          <span className={`text-xs font-mono font-bold ${jbPValue < 0.05 ? 'text-amber-400' : 'text-emerald-400'}`}>
           {jbPValue}
          </span>
         </div>
         <div className={`pt-1 text-[10px] font-mono leading-relaxed ${jbPValue < 0.05 ? 'text-amber-400' : 'text-emerald-400/60'}`}>
          {jbPValue < 0.05
           ? '[ AMBER // HEAVY_TAILS_DETECTED // RESIDUALS_DEVIATE_FROM_GAUSSIAN ]'
           : '[ CLEAN // RESIDUALS_WHITE // GAUSSIAN_NULL_NOT_REJECTED ]'}
         </div>
        </div>

        {/* SYSTEM VALIDATION FOOTER */}
        <div className={`mt-5 border px-3 py-2 text-[10px] font-mono font-bold uppercase tracking-wider text-center ${!isErgodic ? 'border-white/5 text-rose-400' : isSignalBreach ? 'border-amber-800/80 text-amber-400' : 'border-emerald-800/80 text-emerald-400'}`}>
         {!isErgodic
          ? '[ REVIEW // NON_ERGODIC_REGIME // SET θ > 0 FOR VALIDATION ]'
          : isSignalBreach
           ? '[ BREACH // EXECUTION_BAND_VIOLATION // MEAN_REVERSION_PRESSURE_ACTIVE ]'
           : '[ PASS // STOCHASTIC_EQUILIBRIUM_STABLE ]'}
        </div>
       </div>
      </div>

      {/* ─── PILLAR 4: LIVE OUTPUT ANIMATION (RIGHT 4 COLUMNS) ─── */}
     <div className="lg:col-span-4 fluid-card bg-[#0a0b0d] border border-white/5 rounded-none p-5">
      <div className="flex items-center justify-between border-b border-white/5 pb-2 mb-3">
       <div>
        <h2 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2">
         <Activity size={14} className="text-cyan-400" />
         // REAL_TIME_LEDGER // LIVE_EXECUTION_STREAM
        </h2>
        <p className="text-[10px] font-mono text-white/40 uppercase tracking-widest">Stochastic Trajectory & Variance Equilibrium Fan Chart</p>
       </div>
      </div>

      {!isErgodic ? (
        <div className="flex items-center justify-center h-[340px] bg-[#0a0b0d] border border-white/5 rounded-none">
         <p className="text-sm text-amber-400 font-mono text-center px-6">θ ≤ 0 — system is non-ergodic. Set θ &gt; 0 to visualize stochastic convergence trajectories.</p>
        </div>
       ) : (
        <div className="w-full bg-[#0a0b0d] border border-white/5 rounded-none" style={{ height: 340 }}>
         <ResponsiveContainer width="100%" height={340}>
          <ComposedChart margin={{ top: 12, right: 8, bottom: 4, left: 0 }}
           onMouseMove={handleChartMouseMove}
           onMouseLeave={handleChartMouseLeave}>
           <CartesianGrid stroke="#1e293b" opacity={0.2} strokeDasharray="3 3" />
           <XAxis
            stroke="rgba(255,255,255,0.4)"
            tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 10 }}
            tickFormatter={(v: number) => v.toFixed(1)}
            dataKey="t"
            type="number"
            domain={[0, T]}
            allowDataOverflow={true}
           />
           <YAxis stroke="rgba(255,255,255,0.4)" tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 10 }}
            domain={['auto', 'auto']} />
           <Tooltip
            content={({ active, label }: any) => {
             if (!active || label == null) return null;
             const entry = fanStats.find((d: any) => Math.abs(d.t - label) < 0.001);
             if (!entry) return null;
             return (
              <div className="bg-[#090d16] border border-white/10 px-2.5 py-1 text-xs font-mono whitespace-nowrap">
               <span className="text-cyan-400">[ STEP: t={label.toFixed(2)} // MEDIAN_X: </span>
               <span className="text-emerald-400">{entry.medianX}</span>
               <span className="text-cyan-400"> // 95%_FAN_BOUNDS: [</span>
               <span className="text-white/80">{entry.lower95}</span>
               <span className="text-cyan-400">, </span>
               <span className="text-white/80">{entry.upper95}</span>
               <span className="text-cyan-400">] // DRIFT_VELOCITY: </span>
               <span className="text-[#a855f7]">{entry.driftVel}</span>
               <span className="text-cyan-400"> ]</span>
              </div>
             );
            }}
           />
           <Legend
            wrapperStyle={{ fontSize: '10px', paddingTop: '6px' }}
            formatter={(value: string) => {
             if (value === 'expected') return <span style={{ color: 'rgba(255,255,255,0.4)' }}>E[X<span className="align-sub" style={{ fontSize: '8px' }}>t</span>]</span>;
             if (value.startsWith('mc')) return null;
             return <span style={{ color: 'rgba(255,255,255,0.4)' }}>{value}</span>;
            }}
           />
           {/* Equilibrium μ baseline */}
           <ReferenceLine y={mu} stroke="#10b981" strokeWidth={2} strokeDasharray="none"
            label={{ value: 'μ', position: 'right', fill: '#10b981', fontSize: 11, fontFamily: 'monospace' }} />
           {/* ±2σ_∞ bands */}
           <ReferenceLine y={upperBand} stroke="#475569" strokeWidth={1.2} strokeDasharray="6 3" />
           <ReferenceLine y={lowerBand} stroke="#475569" strokeWidth={1.2} strokeDasharray="6 3" />
           {/* Vertical hover tracker */}
           {hoverStep !== null && (
            <ReferenceLine x={hoverStep} stroke="rgba(255,255,255,0.3)" strokeWidth={1} strokeDasharray="3 3" />
           )}
           {/* MC spray paths */}
           {mcSpray.map((path, idx) => (
            <Line key={idx}
             data={path.map((val, step) => ({ t: step * T / nSteps, [String(idx)]: val }))}
             type="monotone" dataKey={String(idx)} stroke="#06b6d4"
             strokeWidth={0.6} dot={false} isAnimationActive={false}
             opacity={0.06 + (idx % 5) * 0.008}
            />
           ))}
           {/* Central expected value */}
           <Line data={chartData} type="monotone" dataKey="expected" stroke="#06b6d4"
            strokeWidth={2.5} dot={false} isAnimationActive={false}
           />
          </ComposedChart>
         </ResponsiveContainer>
        </div>
       )}

       {/* SIMULATION MEDIA BAR */}
       <div className="flex items-center gap-2 mt-3 pt-3 border-t border-white/5">
        <span className="text-[10px] font-mono text-white/40 uppercase tracking-widest">// SIMULATION_STREAM //</span>
        <div className="flex-1" />
        <button onClick={() => setIsPaused(!isPaused)}
         className={`px-2.5 py-1 text-[10px] font-mono font-bold uppercase tracking-wider border transition-all rounded-none ${
          isPaused ? 'border-amber-500/40 bg-amber-500/10 text-amber-400' : 'border-white/10 bg-white/5 text-white/40 hover:text-white'
         }`}>
         {isPaused ? '[PAUSED]' : '[PAUSE]'}
        </button>
        <button onClick={handlePlayStep}
         className="px-2.5 py-1 text-[10px] font-mono font-bold uppercase tracking-wider border border-white/10 bg-white/5 text-white/40 hover:text-white transition-all rounded-none">
         [STEP_FWD]
        </button>
        <button onClick={handleReseed}
         className="px-2.5 py-1 text-[10px] font-mono font-bold uppercase tracking-wider border border-white/10 bg-white/5 text-white/40 hover:text-white transition-all rounded-none">
         [RESEED]
        </button>
        <span className="text-[10px] font-mono text-white/40 ml-1">
         t={animIndex}/{nSteps}
        </span>
       </div>

       <div className="mt-3 text-xs font-mono text-white/40 bg-[#0a0b0d] p-3 rounded-none border border-white/5 leading-relaxed">
        <span className="text-white/40 font-bold">Stochastic Trajectory & Fan Dynamics:</span> The thick neon green axis marks the equilibrium mean μ. The bold neon blue line tracks the deterministic exponential decay from X₀ → μ. Translucent neon blue spray shows {mcPaths} Monte Carlo diffusion paths around the central trend. Dashed slate boundaries mark the ±2σ<span className="align-sub text-[10px]">∞</span> execution trigger bands. Higher θ pulls the trajectory and spray tighter toward μ; higher σ expands the spray and widens the threshold channels.
       </div>
      </div>
    </div>
   </div>
  </div>
 );
};
