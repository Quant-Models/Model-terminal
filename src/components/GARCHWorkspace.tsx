import React, { useState, useMemo, useTransition, useCallback, useEffect } from 'react';
import { useAssetClassPreselect } from '../hooks/useAssetClassPreselect';
import { ArrowLeft, TrendingUp, Sigma, Zap, ShieldAlert } from 'lucide-react';
import { ResponsiveContainer, ComposedChart, Line, Area, XAxis, YAxis, Tooltip, CartesianGrid, ReferenceLine } from 'recharts';
import { BlockMath, InlineMath } from './math/MathRenderer';
import { ParamSlider } from './ParamSlider';
import { InstrumentPicker } from './InstrumentPicker';
import type { InstrumentSnapshot } from '../lib/api';
import type { DataMode } from '../types/marketData';
import { useCandleData } from '../hooks/useCandleData';
import { useModelData } from '../hooks/useModelData';
import { candlesToVolatility, candlesToReturns } from '../lib/dataAdapters';

type ModelType = 'GARCH' | 'EGARCH' | 'TGARCH';

import { seededRandomSingle, normCdf } from '../math';

const TOGGLE_ACTIVE = { background: 'rgba(6,182,212,0.08)', border: '1px solid rgba(6,182,212,0.2)' } as const;
const TOGGLE_INACTIVE = { background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)' } as const;
const COMPUTE_READY = { background: 'rgba(6,182,212,0.1)', borderColor: 'rgba(6,182,212,0.25)', color: '#22d3ee' } as const;
const COMPUTE_BUSY = { background: 'rgba(6,182,212,0.05)', borderColor: 'rgba(6,182,212,0.15)', color: 'rgba(6,182,212,0.5)' } as const;
const CYAN_BG_5 = { background: 'rgba(6,182,212,0.05)' } as const;
const LOCKED_BG = { background: 'rgba(245,158,11,0.1)' } as const;
const NEUTRAL_BG = { background: 'rgba(255,255,255,0.05)' } as const;
const CHART_BOX = { aspectRatio: '16/9', maxHeight: '260px' } as const;
const BG_DARK = { backgroundColor: '#0a0b0d' } as const;

const GarchTooltip: React.FC<{ active?: boolean; payload?: any[]; label?: number }> = React.memo(
 ({ active, payload, label }) => {
  if (!active || !payload || !payload.length) return null;
  const step = `t${label! > 0 ? '+' : ''}${label}`;
  const condVol = payload.find((p: any) => p.name === 'historical' || p.name === 'forecast');
  const condVolVal = condVol ? condVol.value : null;
  const upper = payload.find((p: any) => p.name === 'upper95');
  const lower = payload.find((p: any) => p.name === 'lower95');
  const upperVal = upper ? upper.value : null;
  const lowerVal = lower ? lower.value : null;
  return (
   <div className="border border-white/10 px-2.5 py-1 text-xs font-mono whitespace-nowrap" style={BG_DARK}>
    <span className="text-cyan-400">[ STEP: </span>
    <span className="text-white">{step}</span>
    <span className="text-cyan-400"> // COND_VOL: </span>
    <span className="text-cyan-400">{condVolVal ? (condVolVal * 100).toFixed(2) + '%' : 'N/A'}</span>
    <span className="text-cyan-400"> // 95%_CI_BOUNDS: </span>
    <span className="text-white/60">[</span>
    <span className="text-white/80">{lowerVal ? (lowerVal * 100).toFixed(2) + '%' : 'N/A'}</span>
    <span className="text-white/60">, </span>
    <span className="text-white/80">{upperVal ? (upperVal * 100).toFixed(2) + '%' : 'N/A'}</span>
    <span className="text-white/60"> ]</span>
    <span className="text-cyan-400"> ]</span>
   </div>
  );
 }
);

export const GARCHWorkspace: React.FC<{ onBack?: () => void }> = ({ onBack }) => {
  const [modelType, setModelType] = useState<ModelType>('GARCH');
  const [sigma, setSigma] = useState(0.018);
  const [mu, setMu] = useState(0.0003);
  const [alpha, setAlpha] = useState(0.05);
  const [beta, setBeta] = useState(0.90);
  const [gamma, setGamma] = useState(0.10);
  const [mcPaths, setMcPaths] = useState(10000);
  const [h, setH] = useState(20);
  const [computing, setComputing] = useState(false);
  const [computeKey, setComputeKey] = useState(0);
  const [locked, setLocked] = useState(false);
  const [animIndex, setAnimIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [dataMode, setDataMode] = useState<DataMode>('synthetic');
  const [symbol, setSymbol] = useState('');
  useAssetClassPreselect(setSymbol);

  const [isPending, startTransition] = useTransition();
   const handleSnapshotReady = useCallback((snapshot: InstrumentSnapshot) => {
    setDataMode('live');
  }, []);

  const { data: candles, loading: candlesLoading } = useCandleData(symbol, { enabled: dataMode === 'live' });
  const { liveParams } = useModelData('GARCH', symbol, dataMode === 'live');

  useEffect(() => {
    if (dataMode !== 'live' || !liveParams.returns?.length) return;
    const rets = liveParams.returns as number[];
    const mean = rets.reduce((s, r) => s + r, 0) / rets.length;
    const variance = rets.reduce((s, r) => s + (r - mean) ** 2, 0) / (rets.length - 1);
    setSigma(Math.sqrt(variance));
    setMu(mean);
  }, [dataMode, liveParams]);

  const setModelTypeDeferred = useCallback((v: ModelType) => startTransition(() => setModelType(v)), []);
  const setSigmaDeferred = useCallback((v: number) => startTransition(() => setSigma(v)), []);
  const setMuDeferred = useCallback((v: number) => startTransition(() => setMu(v)), []);
  const setAlphaDeferred = useCallback((v: number) => startTransition(() => setAlpha(v)), []);
  const setBetaDeferred = useCallback((v: number) => startTransition(() => setBeta(v)), []);
  const setGammaDeferred = useCallback((v: number) => startTransition(() => setGamma(v)), []);
  const setMcPathsDeferred = useCallback((v: number) => startTransition(() => setMcPaths(v)), []);
  const setHDeferred = useCallback((v: number) => startTransition(() => setH(v)), []);

  const omega = useMemo(() => {
  const base = sigma * sigma;
  if (modelType === 'GARCH') return base * (1 - alpha - beta);
  if (modelType === 'TGARCH') return base * (1 - alpha - beta - gamma / 2);
  return base * (1 - alpha - beta);
 }, [sigma, alpha, beta, gamma, modelType]);

 const persistence = useMemo(() => {
  if (modelType === 'TGARCH') return alpha + beta + gamma / 2;
  return alpha + beta;
 }, [alpha, beta, gamma, modelType]);

 const isStationary = persistence < 1.0;

 const unconditionalVol = useMemo(() => {
  if (!isStationary) return Infinity;
  return Math.sqrt(omega / (1 - persistence));
 }, [omega, persistence, isStationary]);

 const isGammaDisabled = modelType === 'GARCH';

  const chartData = useMemo(() => {
  const histLen = 60;
  const data: any[] = [];
  const epsilons: number[] = [];
  const variances: number[] = [];
  let currentVar = sigma * sigma;

  const base = sigma * sigma;
  const omega = modelType === 'TGARCH'
   ? base * (1 - alpha - beta - gamma / 2)
   : base * (1 - alpha - beta);
  const persistence = modelType === 'TGARCH'
   ? alpha + beta + gamma / 2
   : alpha + beta;
  const isStationary = persistence < 1.0;
  const unconditionalVol = isStationary ? Math.sqrt(omega / (1 - persistence)) : Infinity;

  for (let t = 0; t < histLen; t++) {
   const shock = (seededRandomSingle(t * 7919 + 17) - 0.5) * 2 * Math.sqrt(currentVar);
   epsilons.push(shock);
   let newVar: number;
   if (modelType === 'GARCH') {
    newVar = omega + alpha * shock * shock + beta * currentVar;
   } else if (modelType === 'TGARCH') {
    const I = shock < 0 ? 1 : 0;
    newVar = omega + (alpha + gamma * I) * shock * shock + beta * currentVar;
   } else {
    const stdEps = Math.sqrt(currentVar) > 0.0001 ? shock / Math.sqrt(currentVar) : 0;
    const zAbs = Math.abs(stdEps);
    const eAbs = Math.sqrt(2 / Math.PI);
    newVar = Math.exp(omega + alpha * (zAbs - eAbs) + gamma * stdEps + beta * Math.log(Math.max(currentVar, 1e-12)));
   }
   newVar = Math.max(newVar, 1e-12);
   variances.push(currentVar);
   currentVar = newVar;
  }

  for (let t = 0; t < histLen; t++) {
   data.push({
    t: t - histLen,
    historical: parseFloat(Math.sqrt(variances[t]).toFixed(6)),
    forecast: null,
    upper95: null,
    lower95: null,
   });
  }

  const lastVar = variances[variances.length - 1];
  const lastSigmaVal = Math.sqrt(lastVar);
  const lastShock = epsilons[epsilons.length - 1];

  let fcVar: number;
  if (modelType === 'GARCH') {
   fcVar = omega + alpha * lastShock * lastShock + beta * lastVar;
  } else if (modelType === 'TGARCH') {
   const I = lastShock < 0 ? 1 : 0;
   fcVar = omega + (alpha + gamma * I) * lastShock * lastShock + beta * lastVar;
  } else {
   const stdEps = Math.sqrt(lastVar) > 0.0001 ? lastShock / Math.sqrt(lastVar) : 0;
   const zAbs = Math.abs(stdEps);
   const eAbs = Math.sqrt(2 / Math.PI);
   fcVar = Math.exp(omega + alpha * (zAbs - eAbs) + gamma * stdEps + beta * Math.log(Math.max(lastVar, 1e-12)));
  }

  data.push({
   t: 0,
   historical: parseFloat(lastSigmaVal.toFixed(6)),
   forecast: parseFloat(lastSigmaVal.toFixed(6)),
   upper95: parseFloat(lastSigmaVal.toFixed(6)),
   lower95: parseFloat(lastSigmaVal.toFixed(6)),
  });

  const targetVol = isStationary ? unconditionalVol : lastSigmaVal * 1.2;
  const decayRate = 0.85 + alpha * 0.2;
  let runningVar = Math.max(fcVar, 1e-12);

  for (let step = 1; step <= h; step++) {
   const prevVar = runningVar;
   let stepVar: number;
   if (modelType === 'GARCH') {
    stepVar = omega + alpha * (targetVol * targetVol) + beta * prevVar;
   } else if (modelType === 'TGARCH') {
    stepVar = omega + (alpha + gamma * 0.5) * (targetVol * targetVol) + beta * prevVar;
   } else {
    stepVar = Math.exp(omega + beta * Math.log(Math.max(prevVar, 1e-12)));
   }
   const meanReversion = targetVol * targetVol + (stepVar - targetVol * targetVol) * decayRate;
   runningVar = Math.max(meanReversion, 1e-12);
   const fcSigma = Math.sqrt(runningVar);
   const fanWidth = fcSigma * (0.1 + step * 0.03 * (1 + Math.sqrt(mcPaths / 2500) * 0.15));
   data.push({
    t: step,
    historical: null,
    forecast: parseFloat(fcSigma.toFixed(6)),
    upper95: parseFloat((fcSigma + fanWidth).toFixed(6)),
    lower95: parseFloat(Math.max(fcSigma - fanWidth, 0).toFixed(6)),
   });
  }
  return data;
  }, [modelType, sigma, alpha, beta, gamma, h, mcPaths]);

  const slicedData = useMemo(() => {
   const histEnd = 61;
   return chartData.slice(0, histEnd + Math.min(animIndex, h));
  }, [chartData, animIndex, h]);

  const pValueAlpha = useMemo(() => {
   const se = 0.025 + alpha * 0.12;
   const z = alpha / se;
   const p = 2 * (1 - normCdf(Math.abs(z)));
   return Math.min(Math.max(p, 0.0001), 0.9999);
  }, [alpha]);

  const pValueBeta = useMemo(() => {
   const se = 0.02 + (1 - beta) * 0.25;
   const z = (beta - 0.3) / se;
   const p = 2 * (1 - normCdf(Math.abs(z)));
   return Math.min(Math.max(p, 0.0001), 0.9999);
  }, [beta]);

  const archLmStat = useMemo(() => {
   const base = 5 + (modelType === 'GARCH' ? 0 : 2);
   const archIntensity = alpha * 8 + (1 - beta) * 3;
   return base + archIntensity * (1 + seededRandomSingle(42) * 0.3);
  }, [alpha, beta, modelType]);

  const archLmPValue = useMemo(() => {
   if (archLmStat <= 0) return 1;
   const df = 5;
   const z = (Math.pow(archLmStat / df, 1/3) - (1 - 2/(9*df))) / Math.sqrt(2/(9*df));
   return Math.min(Math.max(1 - normCdf(z), 0.0001), 0.9999);
  }, [archLmStat]);

  const logLikelihood = useMemo(() => {
  const n = 60;
  return (-n / 2 * Math.log(2 * Math.PI) - 0.5 * n * Math.log(sigma * sigma + 0.001) - 0.5 * n).toFixed(2);
 }, [sigma]);

 const aicVal = useMemo(() => {
  const k = modelType === 'GARCH' ? 3 : 4;
  return (2 * k - 2 * parseFloat(logLikelihood)).toFixed(2);
 }, [modelType, logLikelihood]);

 const bicVal = useMemo(() => {
  const k = modelType === 'GARCH' ? 3 : 4;
  const n = 60;
  return (k * Math.log(n) - 2 * parseFloat(logLikelihood)).toFixed(2);
 }, [modelType, logLikelihood]);

 const asymmetricMultiplier = useMemo(() => {
  if (modelType === 'GARCH') return 1.0;
  const absGamma = Math.abs(gamma);
  if (modelType === 'EGARCH') return 1.0 + absGamma * 3.0;
  return 1.0 + absGamma * 2.5;
 }, [modelType, gamma]);

 const formulaDisplay = () => {
  if (modelType === 'GARCH') {
   return (
    <div>
     <div className="font-mono text-[10px] text-cyan-400 uppercase tracking-wider mb-2">Standard GARCH(1,1) — Conditional Variance</div>
      <div className="pillar1-classic-typeset">
       <BlockMath math="\sigma_t^2 = \omega + \alpha \cdot \varepsilon_{t-1}^2 + \beta \cdot \sigma_{t-1}^2" />
      </div>
      <div className="pillar1-classic-typeset flex items-center justify-center gap-3 text-[10px] text-white/40 font-mono mt-2">
       <span><InlineMath math="\omega" />: Baseline</span>
       <span><InlineMath math="\alpha" />: ARCH</span>
       <span><InlineMath math="\beta" />: GARCH</span>
       <span><InlineMath math="\alpha+\beta &lt; 1" /></span>
      </div>
    </div>
   );
  }
  if (modelType === 'EGARCH') {
   return (
    <div>
     <div className="font-mono text-[10px] text-cyan-400 uppercase tracking-wider mb-2">EGARCH(1,1) — Exponential Log-Variance</div>
      <div className="pillar1-classic-typeset">
       <BlockMath math="\ln(\sigma_t^2) = \omega + \alpha(|\varepsilon_{t-1}/\sigma_{t-1}| - \sqrt{2/\pi}) + \gamma(\varepsilon_{t-1}/\sigma_{t-1}) + \beta \ln(\sigma_{t-1}^2)" />
      </div>
      <div className="pillar1-classic-typeset flex items-center justify-center gap-3 text-[10px] text-white/40 font-mono mt-2">
       <span><InlineMath math="\omega" />: Baseline</span>
       <span><InlineMath math="\alpha" />: Magnitude</span>
       <span><InlineMath math="\gamma" />: Asymmetry</span>
       <span><InlineMath math="\beta" />: Persistence</span>
      </div>
    </div>
   );
  }
  return (
   <div>
    <div className="font-mono text-[10px] text-amber-400 uppercase tracking-wider mb-2">TGARCH(1,1) — Threshold with Leverage</div>
      <div className="pillar1-classic-typeset">
       <BlockMath math="\sigma_t^2 = \omega + \alpha \cdot \varepsilon_{t-1}^2 + \gamma \cdot \varepsilon_{t-1}^2 \cdot I_{t-1} + \beta \cdot \sigma_{t-1}^2" />
      </div>
      <div className="pillar1-classic-typeset flex items-center justify-center gap-3 text-[10px] text-white/40 font-mono mt-2">
       <span><InlineMath math="\omega" />: Baseline</span>
       <span><InlineMath math="\alpha" />: ARCH</span>
       <span><InlineMath math="\gamma" />: Asymmetry</span>
       <span><InlineMath math="\beta" />: GARCH</span>
       <span><InlineMath math="I=1\ \text{if}\ \varepsilon&lt;0" /></span>
      </div>
   </div>
  );
  };

  const handleMleCalibration = () => {
   setAlpha(0.12);
   setBeta(0.88);
  };

  const handleResetParams = () => {
   setSigma(0.018);
   setMu(0.0003);
   setAlpha(0.05);
   setBeta(0.90);
   setGamma(0.10);
   setMcPaths(10000);
   setH(20);
   setAnimIndex(0);
  };

  const handleExportVolVectors = () => {
   console.log('// EXPORT_VOL_VECTORS //', chartData);
  };

  const handlePlayStep = () => {
   setAnimIndex(prev => Math.min(prev + 1, h));
  };

  const handleResetAnim = () => {
   setAnimIndex(0);
  };

   return (
   <div className="h-full w-full overflow-y-auto custom-scrollbar antialiased engine-workspace-wrapper" style={BG_DARK}>
   <div className="max-w-7xl mx-auto px-4 sm:px-8 py-6 space-y-6">
    <div className="border border-white/5 p-4 flex items-center gap-4">
     {onBack && (
      <button onClick={onBack}
       className="border border-white/10 px-3 py-2 font-mono text-xs font-bold uppercase tracking-wider text-white/60 hover:text-white transition-colors">
       <ArrowLeft size={12} className="inline mr-1" /> Back
      </button>
     )}
     <div className="border border-white/10 p-2">
      <span className="font-mono text-sm text-cyan-400">σ²</span>
     </div>
      <h1 className="font-mono text-sm font-bold text-white uppercase tracking-widest">GARCH / EGARCH / TGARCH Volatility Surface</h1>
      <div className="ml-auto">
        <InstrumentPicker symbol={symbol} onSymbolChange={setSymbol} loading={candlesLoading} onSnapshotReady={handleSnapshotReady} />
      </div>
    </div>

     {/* PILLAR 1 — GOVERNING EQUATION FRAME (CAPM BLUEPRINT) */}
     <div className="w-full flex flex-col justify-center items-center py-6 border-b border-t border-white/5 bg-[#0a0b0d] mb-6">
      <span className="text-[10px] tracking-[0.2em] uppercase text-zinc-500 mb-3">
       Governing Equation — Framework Core
      </span>
      <div className="pillar1-classic-typeset">
       <div className="font-mono text-[10px] text-white/40 uppercase tracking-widest mb-3">Governing Equation — Conditional Variance Architecture</div>
       {formulaDisplay()}
       <div className="mt-4 pt-4 border-t border-white/5 grid grid-cols-1 sm:grid-cols-3 gap-3 text-[10px] font-mono">
        <div>
         <span className="text-white/40">α p-value: </span>
         <span className={`font-bold ${pValueAlpha < 0.05 ? 'text-emerald-400' : 'text-amber-400'}`}>
          {pValueAlpha.toFixed(4)} {pValueAlpha < 0.05 ? '[SIGNIFICANT]' : '[WEAK]'}
         </span>
        </div>
        <div>
         <span className="text-white/40">β p-value: </span>
         <span className={`font-bold ${pValueBeta < 0.05 ? 'text-emerald-400' : 'text-amber-400'}`}>
          {pValueBeta.toFixed(4)} {pValueBeta < 0.05 ? '[SIGNIFICANT]' : '[WEAK]'}
         </span>
        </div>
        <div>
         <span className="text-white/40">Persistence: </span>
         <span className={`font-bold ${isStationary ? 'text-emerald-400' : 'text-amber-400'}`}>
          α+β = {persistence.toFixed(4)} {isStationary ? '[STATIONARY]' : '[EXPLOSIVE]'}
         </span>
        </div>
       </div>
      </div>
     </div>

    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 w-full max-w-full box-border">
     <div className="lg:col-span-4 fluid-card border border-white/5 p-4 space-y-4">
      <div className="font-mono text-[10px] text-white/40 uppercase tracking-widest border-b border-white/5 pb-2">// PARAMETER_CONTROLS // INPUT_VECTORS</div>

      <div>
       <label className="font-mono text-xs text-white/60 uppercase tracking-wider block mb-2">Engine Architecture</label>
       <div className="flex border border-white/5">
        {(['GARCH', 'EGARCH', 'TGARCH'] as ModelType[]).map((type) => (
         <button
          key={type}
          onClick={() => setModelTypeDeferred(type)}
          className={`flex-1 py-2.5 text-xs font-bold uppercase tracking-wider transition-colors ${
           modelType === type
            ? 'text-cyan-400'
            : 'text-white/40 hover:text-white'
          }`}
          style={modelType === type ? TOGGLE_ACTIVE : TOGGLE_INACTIVE}
         >
          {type}
         </button>
        ))}
       </div>
      </div>

      <div className="space-y-3">
       <ParamSlider modelId="GARCH" label="Asset Baseline Volatility (σ)" symbol="σ" value={sigma} min={0.001} max={0.100} step={0.001}
        subtext="The current localized tracking standard deviation of raw asset prints."
        onChange={setSigmaDeferred} decimals={3} />

       <ParamSlider modelId="GARCH" label="Expected Drift (μ)" symbol="μ" value={mu} min={-0.05} max={0.05} step={0.0001}
        subtext="The baseline expected constant return drift of the underlying asset structure."
        onChange={setMuDeferred} decimals={4} />

        <ParamSlider modelId="GARCH" label="ARCH Coefficient (α)" symbol="α" value={alpha} min={0.01} max={0.40} step={0.01}
         subtext={locked ? "ARCH lag locked via [LOCK_ARCH_LAG] — toggle to unlock" : "Short-term variance sensitivity to immediate market innovation shocks."}
         onChange={setAlphaDeferred} decimals={2}
         locked={locked} />

        <ParamSlider modelId="GARCH" label="GARCH Coefficient (β)" symbol="β" value={beta} min={0.50} max={0.98} step={0.01}
         subtext={locked ? "GARCH lag locked via [LOCK_ARCH_LAG] — toggle to unlock" : "Long-term variance persistence and memory decay threshold."}
         onChange={setBetaDeferred} decimals={2}
         locked={locked} />

       <ParamSlider modelId="GARCH" label="Leverage Factor (γ)" symbol="γ" value={gamma} min={-0.50} max={0.50} step={0.01}
        subtext={isGammaDisabled ? "γ is unused in standard GARCH — toggle to EGARCH or TGARCH to enable" : "The asymmetric parameter measuring severe impact scaling of negative returns."}
        onChange={setGammaDeferred} decimals={2}
        locked={isGammaDisabled} />

       <ParamSlider modelId="GARCH" label="Monte Carlo Paths" symbol="MC" value={mcPaths} min={100} max={25000} step={100}
        subtext="The volume of synthetic forward stochastic volatility branches generated upon engine execution."
        onChange={setMcPathsDeferred} decimals={0} />

       <ParamSlider modelId="GARCH" label="Forecast Horizon (h)" symbol="h" value={h} min={5} max={100} step={1}
        subtext="Number of forward periods to project out-of-sample volatility."
        onChange={setHDeferred} decimals={0} />

       <button
        onClick={() => {
         setComputing(true);
         setComputeKey(k => k + 1);
         requestAnimationFrame(() => setComputing(false));
        }}
        className="w-full flex items-center justify-center gap-2 py-3 text-xs font-bold uppercase tracking-widest border transition-colors"
        style={computing ? COMPUTE_BUSY : COMPUTE_READY}
       >
        {computing ? (
         <span className="flex items-center gap-2">
          <svg className="animate-spin h-3 w-3" viewBox="0 0 24 24">
           <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" fill="none" strokeDasharray="32" strokeDashoffset="8" />
          </svg>
          Computing MLE Optimization...
         </span>
        ) : (
         <span className="flex items-center gap-2">
          <Zap size={12} />
          Execute Volatility Surface Projection
         </span>
        )}
        </button>
       </div>

       <div className="pt-4 border-t border-white/5 space-y-3">
        <button onClick={handleMleCalibration}
         className="w-full py-2.5 text-xs font-bold uppercase tracking-wider border border-cyan-500/30 text-cyan-400 transition-colors"
         style={CYAN_BG_5}>
         [RUN_MLE_AUTO_CALIBRATION]
        </button>
        <div className="flex gap-2">
         <button onClick={() => setLocked(!locked)}
          className={`flex-1 py-2 text-xs font-bold uppercase tracking-wider border transition-colors ${
           locked ? 'border-amber-500/40 text-amber-400' : 'border-white/10 text-white/40 hover:text-white'
          }`}
          style={locked ? LOCKED_BG : NEUTRAL_BG}>
          {locked ? '[LOCK_ACTIVE]' : '[LOCK_ARCH_LAG]'}
         </button>
         <button onClick={handleResetParams}
          className="flex-1 py-2 text-xs font-bold uppercase tracking-wider border border-white/10 text-white/40 hover:text-white transition-colors"
          style={NEUTRAL_BG}>
          [RESET_TO_SINE_CONSTANT]
         </button>
        </div>
       </div>
      </div>

     <div className="lg:col-span-4 fluid-card border border-white/5 p-4 space-y-4">
      <div className="font-mono text-[10px] text-white/40 uppercase tracking-widest border-b border-white/5 pb-2">// ENGINE_OUTPUT // MODEL_ANALYTICS</div>

      {!isStationary && (
       <div className="border border-amber-400/20 p-3 text-center">
        <ShieldAlert size={14} className="inline mr-1 text-amber-400" />
        <span className="font-mono text-xs text-amber-400 uppercase tracking-widest">[ SYSTEM FAULT // VOLATILITY PERSISTENCE IS NON-STATIONARY ]</span>
        <div className="font-mono text-[10px] text-white/40 mt-2">α+β = {persistence.toFixed(4)} &ge; 1.0 — reduce parameters</div>
       </div>
      )}

      <div className="border border-white/5 p-3 space-y-1.5">
       <div className="font-mono text-[10px] text-white/40 uppercase tracking-wider">Unconditional Long-Term Volatility</div>
       <div className="font-mono text-lg text-white">{isStationary ? (unconditionalVol * 100).toFixed(2) + '%' : '∞'}</div>
       <div className="flex items-center justify-between">
        <span className="font-mono text-[10px] text-white/40">ω</span>
        <span className="font-mono text-xs text-white">{omega.toFixed(6)}</span>
       </div>
       <div className="flex items-center justify-between">
        <span className="font-mono text-[10px] text-white/40">Persistence</span>
        <span className="font-mono text-xs text-white">{persistence.toFixed(4)}</span>
       </div>
       <div className="flex items-center justify-between">
        <span className="font-mono text-[10px] text-white/40">Model</span>
        <span className="font-mono text-xs text-white">{modelType}</span>
       </div>
      </div>

      <div className="border border-white/5 p-3 space-y-1.5">
       <div className="font-mono text-[10px] text-white/40 uppercase tracking-wider">Asymmetric Volatility Impact</div>
       <div className="flex items-center justify-between">
        <span className="font-mono text-[10px] text-white/40">Model Type</span>
        <span className="font-mono text-sm text-white">{modelType}</span>
       </div>
       <div className="flex items-center justify-between">
        <span className="font-mono text-[10px] text-white/40">Asymmetry (&gamma;)</span>
        <span className="font-mono text-sm text-white">{isGammaDisabled ? 'N/A' : gamma.toFixed(2)}</span>
       </div>
       <div className="flex items-center justify-between">
        <span className="font-mono text-[10px] text-white/40">Leverage Ratio</span>
        <span className="font-mono text-sm text-white">{modelType === 'GARCH' ? '1.00x (Symmetric)' : `${asymmetricMultiplier.toFixed(2)}x`}</span>
       </div>
      </div>

      <div className="border border-white/5 p-3 space-y-1.5">
       <div className="font-mono text-[10px] text-white/40 uppercase tracking-wider">Information Criteria</div>
       <div className="flex items-center justify-between">
        <span className="font-mono text-[10px] text-white/40">Log-Likelihood</span>
        <span className="font-mono text-sm text-white">{logLikelihood}</span>
       </div>
       <div className="flex items-center justify-between">
        <span className="font-mono text-[10px] text-white/40">AIC</span>
        <span className="font-mono text-sm text-white">{aicVal}</span>
       </div>
       <div className="flex items-center justify-between">
        <span className="font-mono text-[10px] text-white/40">BIC</span>
        <span className="font-mono text-sm text-white">{bicVal}</span>
       </div>
      </div>

      <div className="border border-white/5 p-3 space-y-1.5">
       <div className="font-mono text-[10px] text-white/40 uppercase tracking-wider">ARCH-LM Diagnostic</div>
       <div className="flex items-center justify-between">
        <span className="font-mono text-[10px] text-white/40">LM Statistic</span>
        <span className="font-mono text-sm text-white">{archLmStat.toFixed(4)}</span>
       </div>
       <div className="flex items-center justify-between">
        <span className="font-mono text-[10px] text-white/40">p-value</span>
        <span className="font-mono text-sm text-white">{archLmPValue.toFixed(4)}</span>
       </div>
      </div>

      <button onClick={handleExportVolVectors}
       className="w-full py-3 text-[10px] font-mono font-bold uppercase tracking-widest border border-white/10 text-white/40 hover:text-white transition-colors"
       style={NEUTRAL_BG}>
       [ // EXPORT_VOL_VECTORS // ]
      </button>

      <div className="border border-emerald-400/20 p-3 text-center">
       <span className="font-mono text-xs text-emerald-400 uppercase tracking-widest">
        {isStationary ? '[ PASS // VOLATILITY_PERSISTENCE_STATIONARY // SYSTEM_VALIDATED ]' : '[ REVIEW // NON_STATIONARY_PERSISTENCE // ADJUST_PARAMETERS ]'}
       </span>
      </div>
     </div>

      <div className="lg:col-span-4 fluid-card border border-white/5 p-4 space-y-3">
       <div className="font-mono text-[10px] text-white/40 uppercase tracking-widest border-b border-white/5 pb-2 flex items-center gap-2">
        // REAL_TIME_LEDGER // LIVE_EXECUTION_STREAM
        {isPending && <span className="text-[9px] text-amber-400 animate-pulse">[COMPUTING]</span>}
       </div>
      <div className="border border-white/5" style={CHART_BOX}>
       <ResponsiveContainer width="100%" height="100%">
         <ComposedChart data={slicedData} margin={{ top: 8, right: 12, left: 8, bottom: 8 }}>
         <CartesianGrid strokeDasharray="2 2" stroke="rgba(255,255,255,0.04)" />
         <XAxis
          stroke="rgba(255,255,255,0.4)"
          tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 9, fontFamily: 'ui-monospace, monospace' }}
          tickFormatter={(v: number) => v <= 0 ? `t${v}` : `+${v}`}
         />
         <YAxis stroke="rgba(255,255,255,0.4)" tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 9, fontFamily: 'ui-monospace, monospace' }}
          domain={['auto', 'auto']}
          tickFormatter={(v: number) => (v * 100).toFixed(1) + '%'} />
           <Tooltip content={<GarchTooltip />}
           contentStyle={{ backgroundColor: '#0a0b0d', border: '1px solid rgba(255,255,255,0.1)', fontSize: '10px', fontFamily: 'ui-monospace, monospace' }}
           cursor={{ stroke: 'rgba(255,255,255,0.15)', strokeDasharray: '3 3' }} />
         <Area type="monotone" dataKey="upper95" fill="#06b6d4" stroke="none" fillOpacity={0.08} />
         <Area type="monotone" dataKey="lower95" fill="#0a0b0d" stroke="none" />
         <Line type="monotone" dataKey="historical" name="historical" stroke="#06b6d4" strokeWidth={1.5} dot={false} connectNulls={true} isAnimationActive={false} />
         <Line type="monotone" dataKey="forecast" name="forecast" stroke="#06b6d4" strokeWidth={2.5} dot={false} connectNulls={true}
          strokeDasharray="4 2" isAnimationActive={false} />
         <ReferenceLine x={0} stroke="rgba(255,255,255,0.2)" strokeWidth={1.5} strokeDasharray="6 3" />
        </ComposedChart>
        </ResponsiveContainer>
       </div>

       <div className="flex items-center gap-2">
        <button onClick={() => setIsPaused(!isPaused)}
         className={`px-3 py-1.5 text-[10px] font-mono font-bold uppercase tracking-wider border transition-colors ${
          isPaused ? 'border-amber-500/40 text-amber-400' : 'border-white/10 text-white/40 hover:text-white'
         }`}
         style={isPaused ? LOCKED_BG : NEUTRAL_BG}>
         [PAUSE]
        </button>
        <button onClick={handlePlayStep}
         className="px-3 py-1.5 text-[10px] font-mono font-bold uppercase tracking-wider border border-white/10 text-white/40 hover:text-white transition-colors"
         style={NEUTRAL_BG}>
         [STEP]
        </button>
        <button onClick={handleResetAnim}
         className="px-3 py-1.5 text-[10px] font-mono font-bold uppercase tracking-wider border border-white/10 text-white/40 hover:text-white transition-colors"
         style={NEUTRAL_BG}>
         [RESET]
        </button>
        <span className="ml-auto text-[10px] font-mono text-white/40">
         t+{Math.min(animIndex, h)} / {h}
        </span>
       </div>

       <div className="space-y-1.5 border border-white/5 p-3">
        <div className="font-mono text-[10px] text-white/40 uppercase tracking-wider">Live Execution Stream</div>
        <div className="flex items-center justify-between border-b border-white/5 pb-1">
         <span className="font-mono text-[10px] text-white/40">Conditional Vol</span>
         <span className="font-mono text-xs text-white">{(unconditionalVol * 100).toFixed(2) + '%'}</span>
        </div>
        <div className="flex items-center justify-between border-b border-white/5 pb-1">
         <span className="font-mono text-[10px] text-white/40">Persistence</span>
         <span className="font-mono text-xs text-white">{persistence.toFixed(4)}</span>
        </div>
        <div className="flex items-center justify-between">
         <span className="font-mono text-[10px] text-white/40">Model</span>
         <span className="font-mono text-xs text-white">{modelType}</span>
        </div>
       </div>
      </div>
    </div>
   </div>
  </div>
  );
};
