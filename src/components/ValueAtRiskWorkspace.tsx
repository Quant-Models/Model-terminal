import React, { useState, useMemo, useRef, useCallback, Suspense, useEffect } from 'react';
import { useAssetClassPreselect } from '../hooks/useAssetClassPreselect';
import { ArrowLeft, TrendingUp, Sigma, ShieldAlert, Brain } from 'lucide-react';
import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip, CartesianGrid, ReferenceLine } from 'recharts';
import { BlockMath } from './math/MathRenderer';
import { explainResult, type ExplainResult } from '../math/explainResultEngine';
import { VAR_CONFIG, explainVaR, VAR_INSIGHT } from '../math/modelExplanations';
import { InstrumentPicker } from './InstrumentPicker';
import type { InstrumentSnapshot } from '../lib/api';
import type { DataMode } from '../types/marketData';
import { useCandleData } from '../hooks/useCandleData';
import { useModelData } from '../hooks/useModelData';
import { candlesToVolatility, candlesToReturns } from '../lib/dataAdapters';

const ExplainResultModal = React.lazy(() => import('./ExplainResultModal').then(m => ({ default: m.ExplainResultModal })));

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
     style={{
      background: `linear-gradient(to right, ${accentColor} ${pct}%, rgba(255,255,255,0.06) ${pct}%)`,
      outline: 'none',
     }}
    />
    <input type="text" value={typeof value === 'number' ? (formatValue ? formatValue(value) : value.toFixed(decimals)) : value}
     onChange={e => {
      const v = parseFloat(e.target.value.replace(/[$,%]/g, ''));
      if (!isNaN(v) && v >= min && v <= max) onChange(v);
     }}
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

function normalPDF(x: number, mu: number, sigma: number): number {
 return (1 / (sigma * Math.sqrt(2 * Math.PI))) * Math.exp(-0.5 * ((x - mu) / sigma) ** 2);
}

function zScore(alpha: number): number {
 const p = alpha < 0.5 ? alpha : 1 - alpha;
 const c = Math.sqrt(-2 * Math.log(p));
 const z = c - (2.515517 + 0.802853 * c + 0.010328 * c * c) / (1 + 1.432788 * c + 0.189269 * c * c + 0.001308 * c * c * c);
 return alpha < 0.5 ? -z : z;
}

function normalPDFValue(z: number): number {
 return (1 / Math.sqrt(2 * Math.PI)) * Math.exp(-0.5 * z * z);
}

function generateHistoricalReturns(n: number, mu: number, sigma: number): number[] {
 const returns: number[] = [];
 let seed = 42;
 for (let i = 0; i < n; i++) {
  seed = (seed * 16807 + 0) % 2147483647;
  const u1 = seed / 2147483647;
  seed = (seed * 16807 + 0) % 2147483647;
  const u2 = seed / 2147483647;
  const z = Math.sqrt(-2 * Math.log(u1 + 1e-12)) * Math.cos(2 * Math.PI * u2);
  returns.push(mu / 252 + sigma / Math.sqrt(252) * z);
 }
 return returns;
}

const formatCash = (v: number) =>
 v >= 1000000 ? `$${(v / 1000000).toFixed(2)}M` : v >= 1000 ? `$${(v / 1000).toFixed(1)}K` : `$${v.toFixed(0)}`;

export const ValueAtRiskWorkspace: React.FC<{ onBack?: () => void }> = ({ onBack }) => {
 const [v0, setV0] = useState(10000000);
 const [alpha, setAlpha] = useState(0.99);
 const [horizon, setHorizon] = useState(1);
 const [sigma, setSigmaVal] = useState(0.18);
 const [mu, setMu] = useState(0.08);
 const [mode, setMode] = useState<'parametric' | 'historical'>('parametric');
 const [dataMode, setDataMode] = useState<DataMode>('synthetic');
 const [symbol, setSymbol] = useState('');
  useAssetClassPreselect(setSymbol);

 const prevParamsRef = useRef({ v0, alpha, horizon, sigma, mu });
 const [explainOpen, setExplainOpen] = useState(false);
 const [explainResultData, setExplainResultData] = useState<ExplainResult | null>(null);
  const handleSnapshotReady = useCallback((snapshot: InstrumentSnapshot) => {
    setDataMode('live');
  }, []);

  const { data: candles, loading: candlesLoading } = useCandleData(symbol, { enabled: dataMode === 'live' });
 const { liveParams } = useModelData('VAR', symbol, dataMode === 'live');

 useEffect(() => {
  if (dataMode !== 'live' || !liveParams.returns) return;
  const v = liveParams.returns as { returns: number[]; currentPrice: number };
  if (v.currentPrice) setV0(v.currentPrice * 100);
  if (v.returns?.length) {
    const mean = v.returns.reduce((s, r) => s + r, 0) / v.returns.length;
    const variance = v.returns.reduce((s, r) => s + (r - mean) ** 2, 0) / (v.returns.length - 1);
    setMu(mean * 252);
    setSigmaVal(Math.sqrt(variance) * Math.sqrt(252));
  }
 }, [dataMode, liveParams]);

 const handleExplain = useCallback(() => {
  const modelFn = (p: Record<string, number>) => {
   const dt = p.horizon / 252;
   const z = zScore(p.alpha);
   const pReturn = p.mu * dt;
   const pVol = p.sigma * Math.sqrt(dt);
   const varP = -(pReturn + z * pVol) * p.v0;
   const phiZ = normalPDFValue(z);
   const cvarP = p.v0 * (-pReturn + pVol * (phiZ / (1 - p.alpha)));
   return { varFinal: varP, cvarFinal: cvarP };
  };

  const r = explainResult({
   modelId: 'VALUE_AT_RISK',
   domain: 'Risk Management',
   previousParams: prevParamsRef.current,
   currentParams: { v0, alpha, horizon, sigma, mu },
   modelFn,
   outputKeys: ['varFinal'],
   outputLabels: { varFinal: 'Value-at-Risk', cvarFinal: 'Expected Shortfall (CVaR)' },
   paramLabels: VAR_CONFIG.paramLabels,
  }, explainVaR, () => VAR_INSIGHT);

  setExplainResultData(r);
  setExplainOpen(true);
  prevParamsRef.current = { v0, alpha, horizon, sigma, mu };
 }, [v0, alpha, horizon, sigma, mu]);

 const result = useMemo(() => {
  const dt = horizon / 252;
  const zAlpha = zScore(alpha);

  const portfolioReturn = mu * dt;
  const portfolioVol = sigma * Math.sqrt(dt);

  const varParametric = -(portfolioReturn + zAlpha * portfolioVol) * v0;
  const varPct = -(portfolioReturn + zAlpha * portfolioVol);

  const phiZ = normalPDFValue(zAlpha);
  const cvarParametric = v0 * (-portfolioReturn + portfolioVol * (phiZ / (1 - alpha)));

  const histReturns = mode === 'historical' ? generateHistoricalReturns(504, mu, sigma) : [];
  const sorted = [...histReturns].sort((a, b) => a - b);
  const idx = Math.floor((1 - alpha) * sorted.length);
  const varHistorical = sorted[idx] !== undefined ? -sorted[idx] * v0 : 0;

  const varFinal = mode === 'parametric' ? varParametric : varHistorical;
  const cvarFinal = mode === 'parametric' ? cvarParametric : (() => {
   const tailReturns = sorted.slice(0, Math.max(1, idx + 1));
   return -tailReturns.reduce((s, r) => s + r, 0) / tailReturns.length * v0;
  })();

  const exceptions = Math.round((1 - alpha) * 252);
  const isGreen = exceptions <= 4;
  const isAmber = exceptions > 4 && exceptions <= 10;
  const isRed = exceptions > 10;

  return { varFinal, cvarFinal, varPct, zAlpha, portfolioVol, exceptions, isGreen, isAmber, isRed };
 }, [v0, alpha, horizon, sigma, mu, mode]);

 const chartData = useMemo(() => {
  const dt = horizon / 252;
  const periodMu = mu * dt;
  const periodSigma = sigma * Math.sqrt(dt);

  const points: { return: number; density: number; tail: number }[] = [];
  const minR = periodMu - 4 * periodSigma;
  const maxR = periodMu + 4 * periodSigma;
  const steps = 120;

  const varPctVal = -(periodMu + result.zAlpha * periodSigma);

  for (let i = 0; i <= steps; i++) {
   const r = minR + (maxR - minR) * (i / steps);
   const density = normalPDF(r, periodMu, periodSigma);
   const tail = r <= -varPctVal ? density : 0;
   points.push({
    return: +(r * 100).toFixed(3),
    density: +density.toFixed(6),
    tail: +tail.toFixed(6),
   });
  }
  return points;
 }, [mu, sigma, horizon, result.zAlpha]);

  return (
  <>
   <div className="h-full w-full overflow-y-auto custom-scrollbar antialiased engine-workspace-wrapper" style={{ backgroundColor: '#0a0b0d' }}>
   <div className="max-w-7xl mx-auto px-4 sm:px-8 py-6 space-y-5">
    {/* HEADER */}
     <div className="border border-white/5 p-4 flex items-center gap-4">
     {onBack && (
      <button onClick={onBack}
       className="flex items-center gap-1.5 px-3 py-2 rounded-none text-sm font-bold uppercase tracking-wider text-white/40 hover:text-amber-400 transition-all"
       style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)' }}>
       <ArrowLeft size={14} /> Back
      </button>
     )}
     <div className="w-11 h-11 rounded-none flex items-center justify-center text-lg font-bold"
      style={{ background: '#0a0b0d', border: '1px solid rgba(255,255,255,0.1)', color: '#fbbf24' }}>
      VaR
     </div>
     <div>
      <h1 className="text-xl font-bold text-white tracking-tight">Value at Risk (VaR)</h1>
      <p className="text-sm text-white/40">Parametric &amp; historical tail-risk measurement — Delta-Normal &amp; Expected Shortfall</p>
      </div>
      <div className="ml-auto">
        <InstrumentPicker symbol={symbol} onSymbolChange={setSymbol} loading={candlesLoading} onSnapshotReady={handleSnapshotReady} />
      </div>
      <div className="ml-auto hidden sm:block">
      <span className="text-xs text-emerald-400 bg-[#0a0b0d] border border-white/5 px-3 py-1 rounded-none uppercase tracking-wider font-mono">
       ● Risk Kernel Active
      </span>
     </div>
    </div>

    {/* PILLAR 1 — GOVERNING EQUATION FRAME (CAPM BLUEPRINT) */}
    <div className="w-full flex flex-col justify-center items-center py-6 border-b border-t border-white/5 bg-[#0a0b0d] mb-6">
     <span className="text-[10px] tracking-[0.2em] uppercase text-zinc-500 mb-3">
      Governing Equation — Framework Core
     </span>
     <div className="pillar1-classic-typeset">
      <div className="mx-auto max-w-3xl flex flex-wrap items-center justify-center gap-x-8 gap-y-2">
       <div className="pillar1-classic-typeset"><BlockMath math="VaR_{\alpha} = -(\mu \Delta t + Z_{\alpha} \sigma \sqrt{\Delta t}) V_0" /></div>
       <div className="pillar1-classic-typeset"><BlockMath math="CVaR_{\alpha} = V_0 \left[ -\mu \Delta t + \sigma \sqrt{\Delta t} \frac{\phi(Z_{\alpha})}{1-\alpha} \right]" /></div>
      </div>
      <div className="mt-3 flex items-center justify-center gap-3 sm:gap-6 text-[10px] text-white/40 font-mono leading-relaxed flex-wrap">
       <span>V<sub>0</sub>: Portfolio Value</span>
        <span>μ: Mean Return</span>
       <span>σ: Portfolio Volatility</span>
       <span>Z<sub>α</sub>: Normal Critical Value</span>
       <span>Δt: Holding Horizon</span>
       <span>φ: Normal Density</span>
      </div>
     </div>
    </div>

    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 w-full max-w-full">
     {/* ——— PILLAR 2: INPUT PARAMETERS (LEFT) ─── */}
     <div className="lg:col-span-4 fluid-card bg-[#0a0b0d] border border-white/5 rounded-none p-5 space-y-5">
      <div className="text-xs text-white font-semibold uppercase tracking-wider flex items-center gap-2">
       <TrendingUp size={14} className="text-cyan-400" />
       Portfolio Risk Profile
      </div>

      <div className="space-y-4">
       <h3 className="text-[11px] font-mono font-bold uppercase tracking-wider text-white/40 border-l-2 border-amber-400 pl-2">
        Exposure &amp; Horizon Configuration
       </h3>

       <SliderInput label="Total Portfolio Valuation (V₀)" symbol="V₀" value={v0} min={1000000} max={50000000} step={500000} decimals={0}
        subtext="Current total cash valuation of the asset basket."
        formatValue={v => formatCash(v)}
        onChange={setV0} accentColor="#06b6d4" />

       <SliderInput label="Statistical Confidence Level (α)" symbol="α" value={alpha} min={0.90} max={0.999} step={0.001} decimals={3}
        subtext="Probability ceiling defining risk boundaries."
        formatValue={v => `${(v * 100).toFixed(1)}%`}
        onChange={setAlpha} accentColor="#10b981" />

       <SliderInput label="Holding Horizon (Δt)" symbol="Δt" value={horizon} min={1} max={20} step={1} decimals={0} unit="d"
        subtext="Liquidation window under market stress."
        onChange={setHorizon} accentColor="#f59e0b" />

       <SliderInput label="Portfolio Annual Volatility (σ)" symbol="σ" value={sigma} min={0.05} max={0.50} step={0.005} decimals={3}
        subtext="Blended portfolio standard deviation."
        formatValue={v => `${(v * 100).toFixed(1)}%`}
        onChange={setSigmaVal} accentColor="#a855f7" />

       <SliderInput label="Expected Annual Return (μ)" symbol="μ" value={mu} min={-0.05} max={0.20} step={0.005} decimals={3}
        subtext="Annualized mean return expectation."
        formatValue={v => `${(v * 100).toFixed(1)}%`}
        onChange={setMu} accentColor="#3b82f6" />

       <div className="space-y-1.5">
        <div className="flex items-center justify-between">
         <label className="text-xs font-semibold text-white">Pricing Methodology</label>
        </div>
        <div className="flex gap-2">
         <button onClick={() => setMode('parametric')}
          className={`flex-1 py-2 rounded text-xs font-mono font-bold uppercase tracking-wider transition-all ${
           mode === 'parametric'
            ? 'text-cyan-400 bg-emerald-400/20 border border-emerald-400/30'
            : 'text-white/40 bg-transparent border border-white/5/60 hover:border-slate-600'}`}>
          Parametric
         </button>
         <button onClick={() => setMode('historical')}
          className={`flex-1 py-2 rounded text-xs font-mono font-bold uppercase tracking-wider transition-all ${
           mode === 'historical'
            ? 'text-cyan-400 bg-cyan-400/20 border border-cyan-400/30'
            : 'text-white/40 bg-transparent border border-white/5/60 hover:border-slate-600'}`}>
          Historical
         </button>
        </div>
       </div>
      </div>

       <div className="pt-4 border-t border-white/5/60">
       <div className="text-xs text-white/40 font-mono space-y-1">
        <div className="flex justify-between">
         <span>Z-Score (α={alpha})</span>
         <span className="text-cyan-400 font-bold">{result.zAlpha.toFixed(3)}</span>
        </div>
        <div className="flex justify-between">
         <span>Horizon σ·√Δt</span>
         <span className="text-amber-400 font-bold">{(sigma * Math.sqrt(horizon / 252) * 100).toFixed(2)}%</span>
        </div>
       </div>
      </div>

      <button onClick={handleExplain}
       className="w-full flex items-center justify-center gap-2 py-2.5 px-3 text-[10px] font-mono font-bold uppercase tracking-widest transition-all duration-200 mt-3"
       style={{ background: 'rgba(139,92,246,0.06)', border: '1px solid rgba(139,92,246,0.2)', color: '#8b5cf6' }}>
       <Brain size={13} /> Explain This Result
      </button>
     </div>

     {/* ─── PILLAR 3: DETAILED OUTPUT MATRIX (CENTER) ─── */}
     <div className="lg:col-span-4 fluid-card bg-[#0a0b0d] border border-white/5 rounded-none p-5 flex flex-col gap-4">

      {/* A) Governing Parametric & Tail-Loss Equations */}
      <div>
       <div className="text-[11px] font-mono font-bold uppercase tracking-wider text-white/40 border-l-2 border-amber-400 pl-2 mb-2.5">
        Parametric &amp; Tail-Loss Equations
       </div>
       <div className="bg-[#0a0b0d] border border-white/5 rounded-none divide-y divide-white/5">
        <div className="flex items-center justify-center px-3 py-2.5">
         <span className="text-[11px] font-mono text-white/50">VaR_α = −(μΔt + Z_α·σ·√Δt)·V₀</span>
        </div>
        <div className="flex items-center justify-center px-3 py-2.5">
         <span className="text-[11px] font-mono text-white/50">CVaR_α = V₀[ −μΔt + σ√Δt · φ(Z_α)/(1−α) ]</span>
        </div>
       </div>
      </div>

      {/* B) Absolute Cash Risk Thresholds */}
      <div>
       <div className="text-[11px] font-mono font-bold uppercase tracking-wider text-white/40 border-l-2 border-emerald-400/30 pl-2 mb-2.5">
        Absolute Cash Risk Thresholds
       </div>
       <div className="grid grid-cols-2 gap-2">
        <div className="bg-[#0a0b0d] border border-white/5 rounded-none p-3 text-center flex flex-col gap-1">
         <p className="text-[10px] font-mono text-white/40 uppercase tracking-widest">Portfolio Cash VaR</p>
         <p className="text-3xl font-bold font-mono tracking-tight" style={{ color: '#10b981', textShadow: '0 0 20px rgba(222,255,154,0.3), 0 0 40px rgba(222,255,154,0.15)' }}>
          {result.varFinal >= 1000000 ? `$${(result.varFinal / 1000000).toFixed(2)}M` : result.varFinal >= 1000 ? `$${(result.varFinal / 1000).toFixed(1)}K` : `$${result.varFinal.toFixed(0)}`}
         </p>
        </div>
        <div className="bg-[#0a0b0d] border border-white/5 rounded-none p-3 text-center flex flex-col gap-1">
         <p className="text-[10px] font-mono text-white/40 uppercase tracking-widest">Expected Shortfall (CVaR)</p>
         <p className="text-lg font-bold font-mono text-amber-400">
          {result.cvarFinal >= 1000000 ? `$${(result.cvarFinal / 1000000).toFixed(2)}M` : result.cvarFinal >= 1000 ? `$${(result.cvarFinal / 1000).toFixed(1)}K` : `$${result.cvarFinal.toFixed(0)}`}
         </p>
        </div>
       </div>
      </div>

      {/* C) Backtesting and Exception Validation Ledger */}
      <div>
       <div className="text-[11px] font-mono font-bold uppercase tracking-wider text-white/40 border-l-2 border-purple-400 pl-2 mb-2.5">
        Backtesting &amp; Exception Validation
       </div>
       <div className="grid grid-cols-2 gap-2">
        <div className="bg-[#0a0b0d] border border-white/5 rounded-none p-3 flex flex-col gap-0.5">
         <p className="text-[10px] font-mono text-white/40 uppercase tracking-wider">VaR Exposure</p>
         <p className="text-lg font-bold font-mono text-cyan-400">{(Math.abs(result.varPct) * 100).toFixed(2)}%</p>
         <p className="text-[10px] font-mono text-white/30">cash VaR / total valuation</p>
        </div>
        <div className="bg-[#0a0b0d] border border-white/5 rounded-none p-3 flex flex-col gap-0.5">
         <p className="text-[10px] font-mono text-white/40 uppercase tracking-wider">Annual Exceptions</p>
         <p className="text-lg font-bold font-mono" style={{ color: result.isRed ? '#ef4444' : result.isAmber ? '#f59e0b' : '#10b981' }}>{result.exceptions} days</p>
         <p className="text-[10px] font-mono text-white/30">breaches / 252 trading days</p>
        </div>
       </div>
      </div>

      {/* D) Basel Regulatory Traffic Light Sentinel */}
      <div>
       <div className="text-[11px] font-mono font-bold uppercase tracking-wider text-white/40 border-l-2 border-amber-400 pl-2 mb-2.5">
        Basel Regulatory Sentinel
       </div>
       <div className="bg-[#0a0b0d] border border-white/5 rounded-none p-3 text-center">
        {result.isRed ? (
         <p className="text-xs font-mono font-bold text-rose-400" style={{ animation: 'varBlink 1s step-end infinite' }}>
          [ RED ZONE // MODEL UNRELIABLE ]
         </p>
        ) : result.isAmber ? (
         <p className="text-xs font-mono font-bold text-rose-400" style={{ animation: 'varBlink 1s step-end infinite' }}>
          [ BASEL CAPITAL REQUIREMENT BREACH // AMBER REGIME // MULTIPLIER PENALTY APPLIED ]
         </p>
        ) : (
         <p className="text-xs font-mono font-bold text-emerald-400">
          BASEL COMPLIANCE REGIME: GREEN (VALIDATED)
         </p>
        )}
       </div>
      </div>

      <style>{`@keyframes varBlink { 50% { opacity: 0; } }`}</style>
     </div>

     {/* ─── PILLAR 4: LIVE OUTPUT ANIMATION (RIGHT) ─── */}
     <div className="lg:col-span-4 fluid-card bg-[#0a0b0d] border border-white/5 rounded-none p-5">
      <div className="flex items-center justify-between border-b border-white/5 pb-2 mb-3">
       <div>
        <h2 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2">
         <ShieldAlert size={14} className="text-amber-400" />
         // REAL_TIME_LEDGER // LIVE_EXECUTION_STREAM
        </h2>
        <p className="text-[10px] font-mono text-white/40 uppercase tracking-widest">Return Distribution — Tail Exception Zone</p>
       </div>
      </div>

      <div className="w-full bg-[#0a0b0d] border border-white/5 rounded-none" style={{ height: 380 }}>
       <ResponsiveContainer width="100%" height={380}>
        <AreaChart data={chartData} margin={{ top: 12, right: 8, bottom: 20, left: 4 }}>
         <CartesianGrid stroke="#1e293b" opacity={0.25} strokeDasharray="3 3" />
         <XAxis
          dataKey="return"
          stroke="rgba(255,255,255,0.4)"
          tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 9, fontFamily: 'JetBrains Mono' }}
          domain={['dataMin', 'dataMax']}
          tickFormatter={(v: number) => `${v.toFixed(1)}%`}
         />
         <YAxis stroke="rgba(255,255,255,0.4)" tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 9, fontFamily: 'JetBrains Mono' }} hide />
         <Tooltip
          contentStyle={{ backgroundColor: '#090d16', borderColor: 'rgba(255,255,255,0.2)', borderRadius: '0px', fontSize: '12px' }}
          labelStyle={{ fontWeight: 'bold', color: '#fff', fontSize: '11px' }}
          formatter={(value: number) => [value.toFixed(4), 'Density']}
          labelFormatter={(label: number) => `Return: ${label.toFixed(2)}%`}
         />
         <defs>
          <linearGradient id="pdfGrad" x1="0" y1="0" x2="0" y2="1">
           <stop offset="5%" stopColor="#10b981" stopOpacity={0.3} />
           <stop offset="95%" stopColor="#10b981" stopOpacity={0.02} />
          </linearGradient>
          <linearGradient id="tailGrad" x1="0" y1="0" x2="0" y2="1">
           <stop offset="5%" stopColor="#ef4444" stopOpacity={0.6} />
           <stop offset="95%" stopColor="#ef4444" stopOpacity={0.05} />
          </linearGradient>
         </defs>
         <Area type="monotone" dataKey="density" stroke="#10b981" strokeWidth={2} fill="url(#pdfGrad)" />
         <Area type="monotone" dataKey="tail" stroke="none" fill="url(#tailGrad)" />
         <ReferenceLine
          x={+(Math.abs(result.varPct) * 100).toFixed(3)}
          stroke="#ef4444"
          strokeWidth={3}
          strokeDasharray="6 4"
          label={{
           value: 'VaR',
           position: 'top',
           fill: '#ef4444',
           fontSize: 10,
           fontFamily: 'JetBrains Mono',
           fontWeight: 'bold',
          }}
         />
        </AreaChart>
       </ResponsiveContainer>
      </div>

      <div className="mt-3 text-xs font-mono text-white/40 bg-[#0a0b0d] p-3 rounded-none border border-white/5 leading-relaxed">
       <span className="text-white/40 font-bold">Tail Exception Zone:</span> Glowing red vertical line marks the VaR threshold. Crimson-shaded area to its left represents extreme tail-loss region captured by Expected Shortfall (CVaR). The bell curve flattens and widens as the holding horizon (Δt) increases, modeling the √Δt volatility scaling rule.
      </div>
     </div>
    </div>
    </div>
  </div>
  <Suspense>
  <ExplainResultModal isOpen={explainOpen} onClose={() => setExplainOpen(false)} result={explainResultData} />
  </Suspense>
  </>
 );
};
