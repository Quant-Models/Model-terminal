import React, { useState, useMemo, useEffect, useCallback } from 'react';
import { useAssetClassPreselect } from '../hooks/useAssetClassPreselect';
import { ArrowLeft, TrendingUp, BarChart3, Cpu, Gauge, Activity, Sigma, ShieldAlert, GitBranch, RefreshCw, DollarSign } from 'lucide-react';
import { LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid, ResponsiveContainer, ComposedChart, Bar, Legend, AreaChart, Area } from 'recharts';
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
}> = ({ label, symbol, value, min, max, step, unit, decimals = 2, subtext, onChange }) => {
 const displayVal = decimals > 0 ? value.toFixed(decimals) : Math.round(value).toString();
 return (
  <div className="space-y-1.5">
   <div className="flex items-center justify-between">
    <span className="font-mono text-xs text-white/60 uppercase tracking-wider">{symbol}</span>
    <span className="font-mono text-sm text-white">{displayVal}{unit || ''}</span>
   </div>
   <input type="range" min={min} max={max} step={step} value={value}
    onChange={e => onChange(parseFloat(e.target.value))}
    className="w-full h-1 appearance-none cursor-pointer"
    style={{ background: 'rgba(255,255,255,0.08)', outline: 'none' }}
   />
   {subtext && <div className="font-mono text-[10px] text-white/40 leading-relaxed">{subtext}</div>}
   <style>{`
    input[type=range]::-webkit-slider-thumb { -webkit-appearance: none; width: 10px; height: 10px; background: rgba(255,255,255,0.5); cursor: pointer; border: none; }
    input[type=range]::-moz-range-thumb { width: 10px; height: 10px; background: rgba(255,255,255,0.5); cursor: pointer; border: none; }
    input[type=range] { -webkit-appearance: none; appearance: none; }
   `}</style>
  </div>
 );
};

interface AsymmetricAmihudResult {
 iPlus: number;
 iMinus: number;
 divergenceSpread: number;
 nonLinearThreshold: number;
 convexityRisk: number;
 tailDrainPenalty: number;
 priceHistory: { t: number; price: number; dv: number; dvPlus: number; dvMinus: number; ret: number; direction: string }[];
}

function simulateAsymmetricAmihud(
 p0: number,
 sigma: number,
 xi: number,
 gammaRatio: number,
 replenishRate: number,
 nSteps: number
): AsymmetricAmihudResult {
 const priceHistory: AsymmetricAmihudResult['priceHistory'] = [];
 let price = p0;
 const seeded = (i: number) => {
  let s = i * 7919 + 31;
  return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
 };
 const rng = seeded(42);
 const gammaPlus = gammaRatio;
 const gammaMinus = 1.0;
 const alpha1 = 0.7;
 const alpha2 = 0.7;

 let sumIPlus = 0;
 let sumIMinus = 0;
 let countPlus = 0;
 let countMinus = 0;
 let maxImpact = 0;

 for (let t = 0; t < nSteps; t++) {
  const z = Math.sqrt(-2 * Math.log(rng())) * Math.cos(2 * Math.PI * rng());
  const baseVolume = 500000 + rng() * 1000000;
  const dvPlus = baseVolume * (1 + xi) / 2;
  const dvMinus = baseVolume * (1 - xi) / 2;
  const dv = dvPlus + dvMinus;

  const impactPlus = gammaPlus * Math.pow(dvPlus / 1e6, alpha1);
  const impactMinus = gammaMinus * Math.pow(dvMinus / 1e6, alpha2);
  const drift = sigma * z;
  const dailyRet = drift + impactPlus - impactMinus;

  const trendRecovery = Math.exp(-replenishRate * t / nSteps);
  const netRet = dailyRet * (1 + trendRecovery * 0.5);

  price = price * (1 + netRet);

  if (dvPlus > dvMinus) {
   countPlus++;
   sumIPlus += Math.abs(netRet) / Math.max(dvPlus, 1);
  } else {
   countMinus++;
   sumIMinus += Math.abs(netRet) / Math.max(dvMinus, 1);
  }

  const totalImpact = Math.abs(impactPlus - impactMinus);
  if (totalImpact > maxImpact) maxImpact = totalImpact;

  priceHistory.push({
   t,
   price: +price.toFixed(4),
   dv: +dv.toFixed(0),
   dvPlus: +dvPlus.toFixed(0),
   dvMinus: +dvMinus.toFixed(0),
   ret: +(netRet * 100).toFixed(4),
   direction: xi > 0.1 ? 'BUY' : xi < -0.1 ? 'SELL' : 'NEUTRAL',
  });
 }

 const iPlus = countPlus > 0 ? sumIPlus * 1e6 / countPlus : 0;
 const iMinus = countMinus > 0 ? sumIMinus * 1e6 / countMinus : 0;
 const divergenceSpread = Math.abs(iPlus - iMinus);
 const nonLinearThreshold = maxImpact > 0 ? gammaPlus * Math.pow(0.5 / gammaPlus, 1 / alpha1) : 0;
 const convexityRisk = Math.abs(xi) * (gammaRatio > 1 ? gammaRatio - 1 : 0) * (1 - replenishRate);
 const tailDrainPenalty = Math.abs(xi) * sigma * 10000 * (1 + divergenceSpread);

 return { iPlus, iMinus, divergenceSpread, nonLinearThreshold, convexityRisk, tailDrainPenalty, priceHistory };
}

 export const AsymmetricAmihudWorkspace: React.FC<{ onBack?: () => void }> = ({ onBack }) => {
 const [dataMode, setDataMode] = useState<DataMode>('synthetic');
 const [symbol, setSymbol] = useState('');
  useAssetClassPreselect(setSymbol);
 const [p0, setP0] = useState(100);
 const [sigma, setSigma] = useState(0.02);
 const [xi, setXi] = useState(0.0);
 const [gammaRatio, setGammaRatio] = useState(1.0);
 const [replenishRate, setReplenishRate] = useState(0.3);
 const [nSteps, setNSteps] = useState(100);
 const [simKey, setSimKey] = useState(0);

  const handleSnapshotReady = useCallback((snapshot: InstrumentSnapshot) => {
    setDataMode('live');
  }, []);

  const { data: candles, loading: candlesLoading } = useCandleData(symbol, { enabled: dataMode === 'live' });
 const { liveParams } = useModelData('ASYMMETRIC_AMIHUD', symbol, dataMode === 'live');

 useEffect(() => {
  if (dataMode === 'live') {
   if (liveParams.returns != null) { /* set returns state */ }
   if (liveParams.volumes != null) { /* set volumes state */ }
   if (liveParams.prices != null) { /* set prices state */ }
  }
 }, [dataMode, liveParams]);

 const result = useMemo(() => {
  return simulateAsymmetricAmihud(p0, sigma, xi, gammaRatio, replenishRate, nSteps);
 }, [simKey, p0, sigma, xi, gammaRatio, replenishRate, nSteps]);

 const { iPlus, iMinus, divergenceSpread, nonLinearThreshold, convexityRisk, tailDrainPenalty, priceHistory } = result;

 return (
  <div className="h-full w-full overflow-y-auto custom-scrollbar antialiased engine-workspace-wrapper" style={{ backgroundColor: '#0a0b0d' }}>
    <div className="max-w-7xl mx-auto px-4 sm:px-8 py-6 space-y-5">
     <div className="border border-white/5 p-4 flex items-center gap-4">
      {onBack && (
      <button onClick={onBack}
        className="flex items-center gap-1.5 px-3 py-2 text-sm font-bold uppercase tracking-wider text-white/40 hover:text-white transition-all"
        style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)' }}>
       <ArrowLeft size={14} /> Back
      </button>
     )}
      <div className="w-10 h-10 flex items-center justify-center text-base font-bold"
       style={{ background: '#0a0b0d', border: '1px solid rgba(255,255,255,0.1)', color: '#06b6d4' }}>
       A²
     </div>
     <div>
       <h1 className="text-xl font-bold text-white tracking-tight">Asymmetric Amihud Illiquidity Ratio</h1>
       <div className="ml-auto">
        <InstrumentPicker symbol={symbol} onSymbolChange={setSymbol} loading={candlesLoading} onSnapshotReady={handleSnapshotReady} />
       </div>
      <p className="text-sm text-white/40">Directional volume decomposition — non-linear price impact under structural skew</p>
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
DV_i^+ &= \\frac{1+\\xi}{2} DV_i \\\\
DV_i^- &= \\frac{1-\\xi}{2} DV_i
\\end{aligned}
`} /></div>
        <div className="pillar1-classic-typeset"><BlockMath math={`
\\begin{aligned}
R_i &= \\gamma^+ (DV_i^+)^{\\alpha_1} - \\gamma^- (DV_i^-)^{\\alpha_2} + \\varepsilon_i \\\\
\\bar{I}^+ &= \\frac{1}{N^+}\\sum \\frac{R_i}{DV_i^+}
\\end{aligned}
`} /></div>
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2 text-[11px] text-white/40 font-mono leading-relaxed max-w-2xl mx-auto">
        <div className="bg-[#0a0b0d] p-2 rounded border border-white/10">
          <span className="text-emerald-400 font-bold">Buy-Side Impact ({'\u03be'} {'>'} 0):</span>
         <br />DV{'\u207a'} = (1+{'\u03be'})/2 {'\u00d7'} DV
         <br />Impact = {'\u03b3'}{'\u207a'} {'\u00d7'} (DV{'\u207a'})^{'\u03b1'}{'\u2081'}
        </div>
        <div className="bg-[#0a0b0d] p-2 rounded border border-white/10">
          <span className="text-rose-400 font-bold">Sell-Side Impact ({'\u03be'} {'<'} 0):</span>
         <br />DV{'\u207b'} = (1-{'\u03be'})/2 {'\u00d7'} DV
         <br />Impact = {'\u03b3'}{'\u207b'} {'\u00d7'} (DV{'\u207b'})^{'\u03b1'}{'\u2082'}
        </div>
        <div className="bg-[#0a0b0d] p-2 rounded border border-white/10">
         <span className="text-cyan-400 font-bold">Divergence Spread:</span>
         <br />{'\u0394'}I = |I{'\u207a'} {'\u2212'} I{'\u207b'}|
         <br />Wide spread = state-dependent liquidity
        </div>
        <div className="bg-[#0a0b0d] p-2 rounded border border-white/10">
         <span className="text-[#f59e0b] font-bold">Convexity Risk:</span>
         <br />CR = |{'\u03be'}| {'\u00b7'} ({'\u03b3'}{'\u207a'}/{'\u03b3'}{'\u207b'} {'\u2212'} 1) {'\u00b7'} (1 {'\u2212'} {'\u03c1'})
         <br />High CR = permanent price displacement
        </div>
       </div>
     </div>

    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">

     <div className="lg:col-span-4 fluid-card bg-[#0a0b0d] border border-white/5 rounded-none p-5 space-y-5">
      <div className="text-xs text-white font-semibold uppercase tracking-wider flex items-center gap-2">
       <DollarSign size={14} className="text-[#10b981]" />
       ASYMMETRIC AMIHUD CONTROLS
      </div>
      <div className="space-y-4">
       <h3 className="text-[11px] font-mono font-bold uppercase tracking-wider text-white/40 border-l-2 border-[#10b981] pl-2">
        Market Structure Parameters
       </h3>

        <SliderInput label="Order Imbalance" symbol="ξ" value={xi} min={-1} max={1} step={0.05} decimals={2}
         subtext="-1 = pure selling, 0 = symmetric, +1 = pure buying."
         onChange={setXi} />

        <SliderInput label="Gamma Ratio" symbol="γ⁺/γ⁻" value={gammaRatio} min={0.2} max={3.0} step={0.1} decimals={1}
         subtext="Relative slope resistance: buys vs sells."
         onChange={setGammaRatio} />

        <SliderInput label="Replenish Rate" symbol="ρ" value={replenishRate} min={0} max={1} step={0.05} decimals={2}
         subtext="Speed of LOB queue healing post-exhaustion."
         onChange={setReplenishRate} />

        <SliderInput label="Initial Price" symbol="P₀" value={p0} min={20} max={500} step={1} decimals={2}
         subtext="Initial pricing anchor."
         onChange={setP0} />

        <SliderInput label="Volatility" symbol="σ" value={sigma} min={0.001} max={0.15} step={0.001} decimals={3}
         subtext="Background variance of asset returns."
         onChange={setSigma} />

        <SliderInput label="Intervals" symbol="N" value={nSteps} min={20} max={500} step={10} decimals={0}
         subtext="Discrete intervals along the testing horizon."
         onChange={setNSteps} />

       <div className="flex items-center justify-between pt-2 border-t border-white/10">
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
       <div className="text-[10px] text-white/40 font-mono uppercase tracking-widest mb-2 text-center">Directional Volume Decomposition — Non-Linear Elasticity Protocol</div>
       <div className="flex justify-center text-[10px] font-mono">
        <span className="text-white/40">Decompose DV → DV⁺, DV⁻ via ξ → apply power-law scaling with directional multipliers → aggregate directional Ī coefficients</span>
       </div>
      </div>

      <div className="bg-[#0a0b0d] border border-white/5 rounded-none p-6 text-center">
       <p className="text-xs text-white/40 font-mono uppercase tracking-wider mb-2">Directional Illiquidity</p>
       <div className="flex items-center justify-center gap-6">
        <div>
         <p className="text-xs text-emerald-400 font-mono">Ī⁺ (Buy)</p>
         <p className="text-2xl font-extrabold font-mono text-emerald-400">
          {iPlus.toFixed(4)}
         </p>
        </div>
        <div className="text-2xl text-white/40 font-mono">|</div>
        <div>
         <p className="text-xs text-rose-400 font-mono">Ī⁻ (Sell)</p>
         <p className="text-2xl font-extrabold font-mono text-rose-400">
          {iMinus.toFixed(4)}
         </p>
        </div>
       </div>
       <div className="flex justify-center gap-6 mt-4 text-xs font-mono">
        <div>
         <p className="text-white/40">Divergence Spread (ΔĪ)</p>
         <p className="text-lg font-bold text-[#10b981]">{divergenceSpread.toFixed(4)}</p>
        </div>
        <div>
         <p className="text-white/40">Convexity Risk</p>
         <p className={`text-lg font-bold ${convexityRisk > 0.3 ? 'text-rose-400' : 'text-emerald-400'}`}>
          {convexityRisk.toFixed(4)}
         </p>
        </div>
        <div>
         <p className="text-white/40">Tail Drain (bps)</p>
         <p className="text-lg font-bold text-[#f59e0b]">{tailDrainPenalty.toFixed(1)}</p>
        </div>
       </div>
      </div>

      <div className="bg-[#0a0b0d] border border-white/5 rounded-none p-5 space-y-3">
       <h3 className="text-xs text-white font-semibold uppercase tracking-wider flex items-center gap-2">
        <Activity size={12} className="text-[#10b981]" />
        Non-Linear Liquidity &amp; Tail Risk Profiles
       </h3>
       <div className="border border-white/5 rounded-none overflow-hidden bg-[#0a0b0d] divide-y divide-slate-800/60">
        <div className="flex justify-between items-center px-4 py-3">
         <div>
          <span className="text-sm text-white/40 font-medium">Buy-Side Illiquidity (Ī⁺)</span>
          <p className="text-[10px] text-white/40 font-mono">Price impact per unit buy volume (×10⁶)</p>
         </div>
         <span className="font-mono text-sm font-bold text-emerald-400">{iPlus.toFixed(4)}</span>
        </div>
        <div className="flex justify-between items-center px-4 py-3">
         <div>
          <span className="text-sm text-white/40 font-medium">Sell-Side Illiquidity (Ī⁻)</span>
          <p className="text-[10px] text-white/40 font-mono">Price impact per unit sell volume (×10⁶)</p>
         </div>
         <span className="font-mono text-sm font-bold text-rose-400">{iMinus.toFixed(4)}</span>
        </div>
        <div className="flex justify-between items-center px-4 py-3">
         <div>
          <span className="text-sm text-white/40 font-medium">Elasticity Divergence Spread (ΔĪ)</span>
          <p className="text-[10px] text-white/40 font-mono">Variance between buy and sell impact</p>
         </div>
         <span className={`font-mono text-sm font-bold ${divergenceSpread > 0.5 ? 'text-rose-400' : 'text-emerald-400'}`}>
          {divergenceSpread.toFixed(4)}
         </span>
        </div>
        <div className="flex justify-between items-center px-4 py-3">
         <div>
          <span className="text-sm text-white/40 font-medium">Non-Linear Impact Threshold</span>
          <p className="text-[10px] text-white/40 font-mono">Saturation point where convex impact → linear</p>
         </div>
         <span className="font-mono text-sm font-bold text-cyan-400">{nonLinearThreshold.toFixed(4)}</span>
        </div>
        <div className="flex justify-between items-center px-4 py-3">
         <div>
          <span className="text-sm text-white/40 font-medium">Permanent Convexity Risk Score</span>
          <p className="text-[10px] text-white/40 font-mono">Likelihood of structural price displacement</p>
         </div>
         <span className={`font-mono text-sm font-bold ${convexityRisk > 0.3 ? 'text-rose-400' : 'text-emerald-400'}`}>
          {convexityRisk.toFixed(4)}
         </span>
        </div>
        <div className="flex justify-between items-center px-4 py-3">
         <div>
          <span className="text-sm text-white/40 font-medium">Tail Liquidity Drain Penalty</span>
          <p className="text-[10px] text-white/40 font-mono">bps slippage under extreme stress execution</p>
         </div>
         <span className={`font-mono text-sm font-bold ${tailDrainPenalty > 100 ? 'text-rose-400' : 'text-emerald-400'}`}>
          {tailDrainPenalty.toFixed(1)} bps
         </span>
        </div>
       </div>
      </div>

      <div className={`border rounded-none px-4 py-3 text-xs font-mono font-bold uppercase tracking-wider ${
       divergenceSpread > 0.5
        ? 'bg-rose-500/10 border-rose-500/30 text-rose-400 animate-pulse'
        : convexityRisk > 0.3
        ? 'bg-amber-500/10 border-amber-500/30 text-amber-400 animate-pulse'
        : 'bg-emerald-500/5 border-emerald-500/20 text-emerald-400'
      }`}>
       {divergenceSpread > 0.5
        ? '[ CRITICAL // SEVERE DIRECTIONAL ASYMMETRY // STRUCTURAL IMBALANCE DETECTED ]'
        : convexityRisk > 0.3
        ? '[ ADVISORY // ELEVATED CONVEXITY RISK // PERMANENT PRICE DISPLACEMENT POSSIBLE ]'
        : 'MARKET: SYMMETRIC — DIRECTIONAL IMBALANCE WITHIN ACCEPTABLE BOUNDS'}
      </div>
     </div>

     <div className="lg:col-span-4 fluid-card bg-[#0a0b0d] border border-white/5 rounded-none p-5">
      <div className="flex items-center justify-between border-b border-white/5 pb-2 mb-3">
       <div>
        <h2 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2">
         <TrendingUp size={14} className="text-[#10b981]" />
         Directional Yield &amp; Elasticity Spline
        </h2>
        <p className="text-[10px] font-mono text-white/40 uppercase tracking-widest">Asymmetric skew effects on price trajectory and volume decomposition</p>
       </div>
      </div>

      <div className="text-[10px] text-white/40 font-mono mb-1 uppercase tracking-wider">Price Trajectory — Convex Skew Under Asymmetric Volume Injection</div>
      <div className="w-full bg-[#0a0b0d] border border-white/5 rounded-none mb-3" style={{ height: 200 }}>
       <ResponsiveContainer width="100%" height={200}>
        <ComposedChart data={priceHistory} margin={{ top: 8, right: 10, bottom: 6, left: 6 }}>
         <CartesianGrid stroke="#1e293b" opacity={0.08} strokeDasharray="3 3" />
         <XAxis dataKey="t" stroke="rgba(255,255,255,0.4)" tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 7, fontFamily: 'JetBrains Mono' }}
          label={{ value: 'Interval (t)', position: 'bottom', fill: 'rgba(255,255,255,0.4)', fontSize: 8 }} />
         <YAxis stroke="rgba(255,255,255,0.4)" tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 7, fontFamily: 'JetBrains Mono' }}
          tickFormatter={(v: number) => `$${v.toFixed(0)}`} />
         <Tooltip contentStyle={{ backgroundColor: '#090d16', borderColor: 'rgba(255,255,255,0.2)', borderRadius: '8px', fontSize: '10px', fontFamily: 'JetBrains Mono' }} />
         <Legend wrapperStyle={{ fontSize: '9px', fontFamily: 'JetBrains Mono', color: 'rgba(255,255,255,0.4)' }} />
         <Line type="monotone" dataKey="price" stroke="#06b6d4" strokeWidth={2.5} dot={false} isAnimationActive={false} name="Price Path" />
        </ComposedChart>
       </ResponsiveContainer>
      </div>

      <div className="text-[10px] text-white/40 font-mono mb-1 uppercase tracking-wider">Volume Decomposition — Emerald (DV⁺) / Crimson (DV⁻) with Skew Offset</div>
      <div className="w-full bg-[#0a0b0d] border border-white/5 rounded-none mb-3" style={{ height: 130 }}>
       <ResponsiveContainer width="100%" height={130}>
        <ComposedChart data={priceHistory} margin={{ top: 4, right: 10, bottom: 2, left: 6 }}>
         <CartesianGrid stroke="#1e293b" opacity={0.08} strokeDasharray="3 3" />
         <XAxis dataKey="t" stroke="rgba(255,255,255,0.4)" tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 7, fontFamily: 'JetBrains Mono' }} hide />
         <YAxis stroke="rgba(255,255,255,0.4)" tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 7, fontFamily: 'JetBrains Mono' }}
          tickFormatter={(v: number) => `${(v / 1e6).toFixed(1)}M`} />
         <Tooltip contentStyle={{ backgroundColor: '#090d16', borderColor: 'rgba(255,255,255,0.2)', borderRadius: '8px', fontSize: '10px', fontFamily: 'JetBrains Mono' }} />
         <Legend wrapperStyle={{ fontSize: '9px', fontFamily: 'JetBrains Mono', color: 'rgba(255,255,255,0.4)' }} />
         <Bar dataKey="dvPlus" stackId="vol" fill="#10b981" opacity={0.7} name="DV⁺ (Buy)" />
         <Bar dataKey="dvMinus" stackId="vol" fill="#ef4444" opacity={0.7} name="DV⁻ (Sell)" />
        </ComposedChart>
       </ResponsiveContainer>
      </div>

      <div className="text-[10px] text-white/40 font-mono mb-1 uppercase tracking-wider">Return Profile — Directional Volatility Signature</div>
      <div className="w-full bg-[#0a0b0d] border border-white/5 rounded-none mb-3" style={{ height: 80 }}>
       <ResponsiveContainer width="100%" height={80}>
        <AreaChart data={priceHistory} margin={{ top: 2, right: 10, bottom: 2, left: 6 }}>
         <defs>
          <linearGradient id="retFillAsym" x1="0" y1="0" x2="0" y2="1">
           <stop offset="0%" stopColor="#10b981" stopOpacity={0.2} />
           <stop offset="100%" stopColor="#10b981" stopOpacity={0.02} />
          </linearGradient>
         </defs>
         <CartesianGrid stroke="#1e293b" opacity={0.08} strokeDasharray="3 3" />
         <XAxis dataKey="t" stroke="rgba(255,255,255,0.4)" tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 7, fontFamily: 'JetBrains Mono' }} hide />
         <YAxis stroke="rgba(255,255,255,0.4)" tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 7, fontFamily: 'JetBrains Mono' }} hide />
         <Tooltip contentStyle={{ backgroundColor: '#090d16', borderColor: 'rgba(255,255,255,0.2)', borderRadius: '8px', fontSize: '10px', fontFamily: 'JetBrains Mono' }} />
         <Area type="monotone" dataKey="ret" stroke="#10b981" strokeWidth={1} fill="url(#retFillAsym)" isAnimationActive={false} name="Return %" />
        </AreaChart>
       </ResponsiveContainer>
      </div>

      <div className="mt-2 flex items-center justify-center gap-4 text-[10px] font-mono text-white/40">
       <span className="flex items-center gap-1"><span className="w-3 h-0.5 bg-cyan-400 inline-block" /> Price</span>
       <span className="flex items-center gap-1"><span className="w-3 h-2 bg-[#10b981] rounded inline-block" /> DV⁺</span>
       <span className="flex items-center gap-1"><span className="w-3 h-2 bg-[#ef4444] rounded inline-block" /> DV⁻</span>
      </div>

      <div className="mt-3 text-xs font-mono text-white/40 bg-[#0a0b0d] p-3 rounded-none border border-white/5 leading-relaxed">
       <span className="text-white/40 font-bold">Interaction Physics:</span> Sliding ξ toward +1.0 (Heavy Buying Bias) color-shifts volume bars to emerald green. The cyan price line warps from random walk into a convex upward trajectory — overhead liquidity evaporation accelerates alpha leakage. Increasing the Elasticity Asymmetry Ratio (γ⁺/γ⁻) steepens the buy-side impact curve. The price spline visibly bends as non-linear liquidity layers absorb or yield to institutional blocks.
      </div>
     </div>
    </div>
   </div>
  </div>
 );
};
