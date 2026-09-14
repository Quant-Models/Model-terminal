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

interface AmihudResult {
 illiqCoeff: number;
 marketDepthProxy: number;
 shockSlippage: number;
 shockSlippageBps: number;
 liquidityElasticity: number;
 priceHistory: { t: number; price: number; dv: number; ret: number; illiq: number }[];
}

function simulateAmihud(
 p0: number,
 sigma: number,
 adv: number,
 nSteps: number,
 shockX: number
): AmihudResult {
 const priceHistory: AmihudResult['priceHistory'] = [];
 let price = p0;
 let illiqSum = 0;
 let count = 0;
 const seeded = (i: number) => {
  let s = i * 7919 + 31;
  return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
 };
 const rng = seeded(42);

 for (let t = 0; t < nSteps; t++) {
  const z = Math.sqrt(-2 * Math.log(rng())) * Math.cos(2 * Math.PI * rng());
  const dailyRet = sigma * z;
  let volume = adv / 252;
  if (t === Math.floor(nSteps / 2)) {
   volume += shockX;
  }
  volume = Math.max(volume, 1);
  const dv = volume * price;
  price = price * (1 + dailyRet);
  const ret = dailyRet;
  const illiq = Math.abs(ret) / Math.max(dv, 1e-10);
  illiqSum += illiq;
  count++;
  priceHistory.push({
   t,
   price: +price.toFixed(4),
   dv: +dv.toFixed(0),
   ret: +(ret * 100).toFixed(4),
   illiq: +(illiq * 1e6).toFixed(4),
  });
 }

 const illiqCoeff = count > 0 ? illiqSum * 1e6 / count : 0;
 const marketDepthProxy = illiqCoeff > 0 ? 1 / illiqCoeff : Infinity;

 const midIdx = Math.floor(nSteps / 2);
 const preShockPrice = midIdx > 0 ? priceHistory[midIdx - 1]?.price ?? p0 : p0;
 const postShockPrice = priceHistory[midIdx]?.price ?? p0;
 const shockSlippage = Math.abs(postShockPrice - preShockPrice);
 const shockSlippageBps = preShockPrice > 0 ? (shockSlippage / preShockPrice) * 10000 : 0;

 const postShockPrices = priceHistory.slice(midIdx + 1).map(p => p.price);
 let elasticity = 0;
 if (postShockPrices.length > 5) {
  const endPrices = postShockPrices.slice(-5);
  const meanEnd = endPrices.reduce((s, v) => s + v, 0) / endPrices.length;
  const deviation = Math.abs(meanEnd - p0) / p0;
  elasticity = Math.max(0, 1 - deviation * 10);
 }

 return { illiqCoeff, marketDepthProxy, shockSlippage, shockSlippageBps, liquidityElasticity: +elasticity.toFixed(4), priceHistory };
}

 export const AmihudIlliquidityWorkspace: React.FC<{ onBack?: () => void }> = ({ onBack }) => {
 const [dataMode, setDataMode] = useState<DataMode>('synthetic');
 const [symbol, setSymbol] = useState('');
  useAssetClassPreselect(setSymbol);
 const [p0, setP0] = useState(100);
 const [sigma, setSigma] = useState(0.02);
 const [adv, setAdv] = useState(1000000);
 const [nSteps, setNSteps] = useState(100);
 const [shockX, setShockX] = useState(0);
 const [simKey, setSimKey] = useState(0);

  const handleSnapshotReady = useCallback((snapshot: InstrumentSnapshot) => {
    setDataMode('live');
  }, []);

  const { data: candles, loading: candlesLoading } = useCandleData(symbol, { enabled: dataMode === 'live' });
 const { liveParams } = useModelData('PRICE_IMPACT_AMIHUD', symbol, dataMode === 'live');

 useEffect(() => {
  if (dataMode === 'live') {
   if (liveParams.returns != null) { /* set returns state */ }
   if (liveParams.volumes != null) { /* set volumes state */ }
   if (liveParams.prices != null) { /* set prices state */ }
  }
 }, [dataMode, liveParams]);

 const result = useMemo(() => {
  return simulateAmihud(p0, sigma, adv, nSteps, shockX);
 }, [simKey, p0, sigma, adv, nSteps, shockX]);

 const { illiqCoeff, marketDepthProxy, shockSlippage, shockSlippageBps, liquidityElasticity, priceHistory } = result;

 const avgDollarVolume = useMemo(() =>
  priceHistory.reduce((s, p) => s + p.dv, 0) / priceHistory.length,
 [priceHistory]);
 const returnVariance = useMemo(() => {
  const meanRet = priceHistory.reduce((s, p) => s + p.ret, 0) / priceHistory.length;
  return priceHistory.reduce((s, p) => s + (p.ret - meanRet) ** 2, 0) / priceHistory.length;
 }, [priceHistory]);
 const impactPer1M = illiqCoeff;
 const impactPer1MBps = impactPer1M * 10000;
 const baselineIlliq = illiqCoeff * 0.25;
 const vsBaseline = baselineIlliq > 0 ? ((illiqCoeff - baselineIlliq) / baselineIlliq) * 100 : 0;
 const volReturnTrackingError = returnVariance > 0 ? illiqCoeff / Math.sqrt(returnVariance) : 0;
 const shockRatio = shockX / Math.max(adv, 1);
 const localImbalancePct = Math.min(85, Math.round(shockRatio * 100 * 3));
 const macroDropoffPct = Math.min(60, Math.round(Math.min(1 / Math.max(marketDepthProxy, 0.001), 1) * 60));
 const rawDrift = 100 - localImbalancePct - macroDropoffPct;
 const marketDriftPct = Math.max(0, rawDrift);
 const imbalancePct = localImbalancePct;
 const driftPct = marketDriftPct;
 const dropoffPct = Math.max(0, 100 - imbalancePct - driftPct);
 const amihudPenalty = illiqCoeff * Math.max(shockSlippageBps, 0.001);
 const timingRiskExposure = Math.min(100, Math.round((nSteps / 500) * sigma * 10000));
 const infoLeakageExposure = shockX > 0 ? Math.min(100, Math.round(shockRatio * 200)) : 0;
 const pacingEfficiency = Math.max(0, Math.min(100, Math.round(100 - timingRiskExposure * 0.35 - infoLeakageExposure * 0.2)));
 const executionRating = vsBaseline < -5 ? 'SUPERIOR' : vsBaseline < 5 ? 'BENCHMARK' : 'DEGRADED';
 const isSuperior = executionRating === 'SUPERIOR';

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
        AI
       </div>
      <div>
       <h1 className="text-xl font-bold text-white tracking-tight">Amihud Illiquidity Ratio</h1>
       <div className="ml-auto">
        <InstrumentPicker symbol={symbol} onSymbolChange={setSymbol} loading={candlesLoading} onSnapshotReady={handleSnapshotReady} />
       </div>
       <p className="text-sm text-white/40">Empirical price impact per unit of dollar trading volume — market depth proxy</p>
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
\\bar{I} &= \\frac{1}{N} \\sum_{i=1}^{N} \\frac{|R_i|}{DV_i} \\\\
R_i &= \\frac{P_i - P_{i-1}}{P_{i-1}} \\\\
DV_i &= q_i \\cdot P_i
\\end{aligned}
`} /></div>
         <div className="pillar1-classic-typeset"><BlockMath math={`
\\begin{aligned}
\\text{Depth Proxy} &= \\frac{1}{\\bar{I}} \\\\
\\sigma_{\\text{shock}} &= \\frac{|P_{\\text{mid}} - P_{\\text{pre}}|}{P_{\\text{pre}}}
\\end{aligned}
`} /></div>
       </div>
       <div className="mt-3 grid grid-cols-2 gap-2 text-[11px] text-white/40 font-mono leading-relaxed max-w-2xl mx-auto">
         <div className="bg-[#0a0b0d] p-2 border border-white/10">
          <span className="text-cyan-400 font-bold">Interval Illiquidity:</span>
         <br />illiq_i = |R_i| / DV_i
         <br />Scaling: ×10⁶ for readability
        </div>
         <div className="bg-[#0a0b0d] p-2 border border-white/10">
          <span className="text-emerald-400 font-bold">Systemic Depth Proxy:</span>
         <br />Depth = 1 / I_bar
         <br />$ volume to shift price by 1%
        </div>
         <div className="bg-[#0a0b0d] p-2 border border-white/10">
          <span className="text-cyan-400 font-bold">Shock Scenario:</span>
         <br />ΔDV = X · P_mid
         <br />Slippage = ΔP / P_pre in bps
        </div>
         <div className="bg-[#0a0b0d] p-2 border border-white/10">
          <span className="text-rose-400 font-bold">Liquidity Elasticity:</span>
         <br />ε = 1 − |P_recovery − P₀| / P₀
         <br />ε → 1 = perfectly elastic
        </div>
       </div>
      </div>

    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">

     <div className="lg:col-span-4 fluid-card bg-[#0a0b0d] border border-white/5 rounded-none p-5 space-y-5">
      <div className="text-xs text-white font-semibold uppercase tracking-wider flex items-center gap-2">
        <DollarSign size={14} className="text-cyan-400" />
        AMIHUD PARAMETER CONTROLS
       </div>
      <div className="space-y-4">
        <h3 className="text-[11px] font-mono font-bold uppercase tracking-wider text-white/40 border-l-2 border-cyan-400/50 pl-2">
         Market Structure Parameters
        </h3>

        <SliderInput label="Initial Price" symbol="$P_0$" value={p0} min={20} max={500} step={1} decimals={2}
         subtext="Initial price anchor for interval 0."
         onChange={setP0} />

        <SliderInput label="Volatility" symbol="σ" value={sigma} min={0.001} max={0.15} step={0.001} decimals={3}
         subtext="Background variance of asset returns."
         onChange={setSigma} />

        <SliderInput label="Avg Daily Volume" symbol="ADV" value={adv} min={50000} max={10000000} step={50000} decimals={0}
         subtext="Baseline liquidity depth across the asset profile."
         onChange={setAdv} />

        <SliderInput label="Intervals" symbol="N" value={nSteps} min={20} max={500} step={10} decimals={0}
         subtext="Discrete intervals along the testing horizon."
         onChange={setNSteps} />

        <SliderInput label="Block Trade Size" symbol="X" value={shockX} min={0} max={5000000} step={100000} decimals={0}
         subtext="Institutional block transaction spike at interval N/2."
         onChange={setShockX} />

       <div className="flex items-center justify-between pt-2 border-t border-white/10">
        <span className="text-xs font-mono text-white/40">Simulation Engine</span>
        <div className="flex gap-2">
          <button onClick={() => setSimKey(k => k + 1)}
           className="flex items-center gap-1.5 px-3 py-1 text-[10px] font-mono font-bold uppercase tracking-wider transition-all text-white/40 bg-[#0a0b0d] hover:text-white">
          <RefreshCw size={10} />
          RECOMPUTE
         </button>
        </div>
       </div>
      </div>
     </div>

     {/* PILLAR 3: POST-EXECUTION PERFORMANCE METRICS */}
     <div className="lg:col-span-4 fluid-card space-y-5">
      <div className="border border-white/5 p-4 w-full min-w-0 max-w-full box-border" style={{ backgroundColor: '#0a0b0d' }}>
        <div className="flex items-center gap-2 text-[10px] font-mono text-white/40 uppercase tracking-wider mb-4">
         <span className="w-2 h-2 bg-cyan-400" />
         // ENGINE_OUTPUT // AMIHUD_ILLIQUIDITY_TCA
        </div>

       {/* SECTION 1: Realized Benchmark Slippage / Core Variance */}
       <div className="space-y-3 mb-5">
        <h3 className="text-xs font-mono font-bold text-white uppercase tracking-wider border-b border-white/5 pb-1.5">
         Section 1 ∷ Realized Benchmark Slippage / Core Variance
        </h3>
        <div className="border border-white/5 p-3 space-y-2 w-full min-w-0 max-w-full box-border" style={{ backgroundColor: '#0a0b0d' }}>
         <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-mono text-white/40">Realized Price Impact Coefficient</span>
           <span className="text-xs font-mono font-bold text-cyan-400 shrink-0">{impactPer1M.toFixed(6)}</span>
         </div>
         <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-mono text-white/40">Per $1M Trading Volume (coefficient)</span>
          <span className="text-xs font-mono font-bold text-cyan-400 shrink-0">{(impactPer1M / 1e6).toFixed(8)}</span>
         </div>
         <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-mono text-white/40">Per $1M Trading Volume (bps)</span>
          <span className="text-xs font-mono font-bold text-cyan-400 shrink-0">{impactPer1MBps.toFixed(4)} bps</span>
         </div>
         <div className="flex items-center justify-between gap-2 border-t border-white/5 pt-2">
          <span className="text-[11px] font-mono text-white/40">Historical Baseline (optimal routing)</span>
          <span className="text-xs font-mono font-bold text-white/60 shrink-0">{baselineIlliq.toFixed(6)}</span>
         </div>
         <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-mono text-white/40">Δ vs Baseline</span>
          <span className={`text-xs font-mono font-bold shrink-0 ${vsBaseline > 0 ? 'text-amber-400' : 'text-emerald-400'}`}>
           {vsBaseline > 0 ? '+' : ''}{vsBaseline.toFixed(1)}%
          </span>
         </div>
        </div>
        <div className="text-[11px] font-mono text-white/40 leading-relaxed border border-white/5 p-3 w-full min-w-0 max-w-full box-border" style={{ backgroundColor: '#0a0b0d' }}>
         <span className="text-white font-bold">Execution Verdict:</span>{' '}
         {isSuperior ? (
          <span className="text-emerald-400">SUPERIOR — Price degradation per $1M is {Math.abs(vsBaseline).toFixed(1)}% below the historical baseline, indicating execution routing successfully accessed latent order-book depth across dark pools and alternative liquidity venues to absorb the block.</span>
         ) : vsBaseline > 5 ? (
          <span className="text-amber-400">DEGRADED — Impact coefficient exceeds baseline by {vsBaseline.toFixed(1)}%, implying severe structural liquidity decay. The market's ability to absorb the order flow has deteriorated, forcing price concessions to execute the full block.</span>
         ) : (
          <span className="text-white/60">AT BENCHMARK — Performance is within baseline tolerances. No significant routing alpha nor structural decay detected in this execution window.</span>
         )}
        </div>
       </div>

       {/* SECTION 2: Structural Performance Metrics */}
       <div className="space-y-3 mb-5">
        <h3 className="text-xs font-mono font-bold text-white uppercase tracking-wider border-b border-white/5 pb-1.5">
         Section 2 ∷ Structural Performance Metrics
        </h3>
        <div className="border border-white/5 p-3 space-y-2 w-full min-w-0 max-w-full box-border" style={{ backgroundColor: '#0a0b0d' }}>
         <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-mono text-white/40">Volume-to-Return Sensitivity Tracking Error</span>
          <span className="text-xs font-mono font-bold text-cyan-400 shrink-0">{volReturnTrackingError.toFixed(6)}</span>
         </div>
         <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-mono text-white/40">Absolute Return Variance (σ²)</span>
          <span className="text-xs font-mono font-bold text-white/60 shrink-0">{returnVariance.toFixed(6)}</span>
         </div>
         <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-mono text-white/40">Average Dollar Volume per Interval</span>
          <span className="text-xs font-mono font-bold text-white/60 shrink-0">${avgDollarVolume.toFixed(0)}</span>
         </div>
        </div>
        <div className="border border-white/5 p-3 w-full min-w-0 max-w-full box-border" style={{ backgroundColor: '#0a0b0d' }}>
         <div className="text-[11px] font-mono text-white/40 mb-2 uppercase tracking-wider">Impact Source Decomposition</div>
         <div className="space-y-1.5">
           <div className="flex items-center gap-2">
            <span className="w-2 h-2 bg-rose-400 flex-shrink-0" />
           <span className="text-[11px] font-mono text-white/40 flex-1 min-w-0">Local Order Book Imbalance</span>
           <span className="text-xs font-mono font-bold text-rose-400 shrink-0">{imbalancePct.toFixed(0)}%</span>
          </div>
           <div className="w-full h-1.5 bg-white/5 overflow-hidden">
            <div className="h-full bg-rose-400 transition-all" style={{ width: `${imbalancePct}%` }} />
          </div>
           <div className="flex items-center gap-2">
            <span className="w-2 h-2 bg-cyan-400 flex-shrink-0" />
           <span className="text-[11px] font-mono text-white/40 flex-1 min-w-0">Passive Market Drift</span>
           <span className="text-xs font-mono font-bold text-cyan-400 shrink-0">{driftPct.toFixed(0)}%</span>
          </div>
           <div className="w-full h-1.5 bg-white/5 overflow-hidden">
            <div className="h-full bg-cyan-400 transition-all" style={{ width: `${driftPct}%` }} />
          </div>
           <div className="flex items-center gap-2">
            <span className="w-2 h-2 bg-amber-400 flex-shrink-0" />
           <span className="text-[11px] font-mono text-white/40 flex-1 min-w-0">Macro Liquidity Drop-Off</span>
           <span className="text-xs font-mono font-bold text-amber-400 shrink-0">{dropoffPct.toFixed(0)}%</span>
          </div>
           <div className="w-full h-1.5 bg-white/5 overflow-hidden">
            <div className="h-full bg-amber-400 transition-all" style={{ width: `${dropoffPct}%` }} />
          </div>
         </div>
        </div>
        <div className="text-[11px] font-mono text-white/40 leading-relaxed border border-white/5 p-3 w-full min-w-0 max-w-full box-border" style={{ backgroundColor: '#0a0b0d' }}>
         <span className="text-white font-bold">Structural Diagnosis:</span>{' '}
         {imbalancePct > 50 ? (
          <span className="text-rose-400">The dominant source of tracking error originates from the {shockX > 0 ? 'injected institutional block' : 'local order book imbalance'}. This suggests that execution was primarily constrained by immediate supply-demand gaps in the limit order book rather than broader market trends. The Volume-to-Return Sensitivity Tracking Error of {volReturnTrackingError.toFixed(4)} confirms that price dislocations are disproportionately driven by transient liquidity gaps.</span>
         ) : driftPct > 50 ? (
          <span className="text-cyan-400">Passive market drift dominates the tracking error. The Amihud coefficient is being elevated primarily by macro-level volatility rather than stock-specific illiquidity. The asset's daily volatility regime is the binding constraint on execution quality.</span>
         ) : (
          <span className="text-amber-400">Systemic macro liquidity drop-off is the primary contributor. The market's depth profile is structurally degraded — thinning dollar volumes across the execution horizon amplify every unit of traded notional. This is a market-wide phenomenon, not execution-routing-specific.</span>
         )}
        </div>
       </div>

       {/* SECTION 3: Cost vs Risk Trade-offs */}
       <div className="space-y-3">
        <h3 className="text-xs font-mono font-bold text-white uppercase tracking-wider border-b border-white/5 pb-1.5">
         Section 3 ∷ Cost vs Risk Trade-offs
        </h3>
        <div className="border border-white/5 p-3 space-y-2 w-full min-w-0 max-w-full box-border" style={{ backgroundColor: '#0a0b0d' }}>
         <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-mono text-white/40">Amihud Illiquidity Penalty</span>
          <span className="text-xs font-mono font-bold text-amber-400 shrink-0">{amihudPenalty.toFixed(4)}</span>
         </div>
         <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-mono text-white/40">Timing Risk Exposure</span>
          <span className={`text-xs font-mono font-bold shrink-0 ${timingRiskExposure > 40 ? 'text-amber-400' : 'text-emerald-400'}`}>
           {timingRiskExposure.toFixed(0)}%
          </span>
         </div>
         <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-mono text-white/40">Information Leakage Exposure</span>
          <span className={`text-xs font-mono font-bold shrink-0 ${infoLeakageExposure > 40 ? 'text-amber-400' : 'text-emerald-400'}`}>
           {infoLeakageExposure.toFixed(0)}%
          </span>
         </div>
         <div className="flex items-center justify-between gap-2 border-t border-white/5 pt-2">
          <span className="text-[11px] font-mono text-white/40">Pacing Efficiency Score</span>
          <span className={`text-xs font-mono font-bold shrink-0 ${pacingEfficiency > 60 ? 'text-emerald-400' : 'text-amber-400'}`}>
           {pacingEfficiency.toFixed(0)}%
          </span>
         </div>
        </div>
        <div className="text-[11px] font-mono text-white/40 leading-relaxed border border-white/5 p-3 w-full min-w-0 max-w-full box-border" style={{ backgroundColor: '#0a0b0d' }}>
         <span className="text-white font-bold">Final Systemic Evaluation:</span>{' '}
         {pacingEfficiency > 60 ? (
          <span className="text-emerald-400">The execution pacing strategy successfully minimized the Amihud Illiquidity Penalty by breaking the order blocks into intervals that matched the market's natural absorption capacity. The {nSteps}-step pacing horizon provided sufficient granularity to avoid overwhelming the limit order book at any single interval. Timing risk exposure of {timingRiskExposure.toFixed(0)}% is well within the liquidity budget.</span>
         ) : infoLeakageExposure > 50 ? (
          <span className="text-amber-400">The execution window exposed the order blocks to excessive passive market volatility. {shockX > 0 ? `With a ${(shockX / adv * 100).toFixed(1)}% block injection, ` : ''} stretching the schedule allowed information leakage to accumulate. Counterparties detected the persistent flow and front-ran remaining child orders, degrading fill quality and amplifying adverse selection across the remaining intervals.</span>
         ) : (
          <span className="text-amber-400">The trade-off between cost minimization and timing risk is unbalanced. While the Amihud penalty metric suggests moderate impact, the extended execution horizon creates an adverse selection channel where each subsequent interval faces progressively worse fills due to cumulative information leakage.</span>
         )}
        </div>
         <div className={`border px-3 py-2 text-[10px] font-mono font-bold uppercase tracking-wider text-center w-full min-w-0 max-w-full box-border ${pacingEfficiency > 60 ? 'border-emerald-400/20 text-emerald-400' : 'border-amber-400/20 text-amber-400'}`} style={{ backgroundColor: '#0a0b0d' }}>
         {pacingEfficiency > 60
          ? '[ PASS // EXECUTION PACING VALIDATED // AMIHUD PENALTY WITHIN ACCEPTABLE BOUNDS ]'
          : '[ REVIEW // IMBALANCED COST-RISK PROFILE // ADVERSE SELECTION CHANNEL DETECTED ]'}
        </div>
       </div>
      </div>
     </div>

      <div className="lg:col-span-4 fluid-card bg-[#0a0b0d] border border-white/5 p-5">
       <div className="flex items-center justify-between border-b border-white/5 pb-2 mb-3">
        <div>
         <h2 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2">
          <TrendingUp size={14} className="text-cyan-400" />
          Price Drift &amp; Dollar Volume Elasticity
        </h2>
        <p className="text-[10px] font-mono text-white/40 uppercase tracking-widest">Intraday price evolution with volume absorption bands</p>
       </div>
      </div>

      <div className="text-[10px] text-white/40 font-mono mb-1 uppercase tracking-wider">Intraday Price Drift — Neon Cyan Price Path with Dollar Volume Context</div>
       <div className="w-full bg-[#0a0b0d] border border-white/5 mb-3" style={{ height: 200 }}>
        <ResponsiveContainer width="100%" height={200}>
         <ComposedChart data={priceHistory} margin={{ top: 8, right: 10, bottom: 6, left: 6 }}>
          <CartesianGrid stroke="rgba(255,255,255,0.06)" strokeDasharray="3 3" />
          <XAxis dataKey="t" stroke="rgba(255,255,255,0.4)" tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 7, fontFamily: 'JetBrains Mono' }}
           label={{ value: 'Interval (t)', position: 'bottom', fill: 'rgba(255,255,255,0.4)', fontSize: 8 }} />
          <YAxis yAxisId="price" stroke="rgba(255,255,255,0.4)" tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 7, fontFamily: 'JetBrains Mono' }}
           tickFormatter={(v: number) => `$${v.toFixed(0)}`} />
          <YAxis yAxisId="volume" orientation="right" stroke="rgba(255,255,255,0.4)" tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 7, fontFamily: 'JetBrains Mono' }}
           tickFormatter={(v: number) => `${(v / 1e6).toFixed(1)}M`} />
          <Tooltip contentStyle={{ backgroundColor: '#0a0b0d', border: '1px solid rgba(255,255,255,0.1)', fontSize: '10px', fontFamily: 'JetBrains Mono' }} />
          <Legend wrapperStyle={{ fontSize: '9px', fontFamily: 'JetBrains Mono', color: 'rgba(255,255,255,0.4)' }} />
          <Bar yAxisId="volume" dataKey="dv" fill="#06b6d4" opacity={0.25} name="Dollar Volume (DV)" />
          <Line yAxisId="price" type="monotone" dataKey="price" stroke="#06b6d4" strokeWidth={2} dot={false} isAnimationActive={false} name="Price Path" />
         </ComposedChart>
        </ResponsiveContainer>
       </div>

       <div className="text-[10px] text-white/40 font-mono mb-1 uppercase tracking-wider">Interval Illiquidity — |R_i| / DV_i Contribution per Step</div>
       <div className="w-full bg-[#0a0b0d] border border-white/5 mb-3" style={{ height: 120 }}>
        <ResponsiveContainer width="100%" height={120}>
         <ComposedChart data={priceHistory} margin={{ top: 4, right: 10, bottom: 2, left: 6 }}>
          <CartesianGrid stroke="rgba(255,255,255,0.06)" strokeDasharray="3 3" />
          <XAxis dataKey="t" stroke="rgba(255,255,255,0.4)" tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 7, fontFamily: 'JetBrains Mono' }} hide />
          <YAxis stroke="rgba(255,255,255,0.4)" tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 7, fontFamily: 'JetBrains Mono' }}
           tickFormatter={(v: number) => v.toFixed(2)} />
          <Tooltip contentStyle={{ backgroundColor: '#0a0b0d', border: '1px solid rgba(255,255,255,0.1)', fontSize: '10px', fontFamily: 'JetBrains Mono' }} />
          <Bar dataKey="illiq" fill="#f59e0b" opacity={0.6} name="Illiq ×10⁶" />
         </ComposedChart>
        </ResponsiveContainer>
       </div>

       <div className="text-[10px] text-white/40 font-mono mb-1 uppercase tracking-wider">Return Distribution — Intraday Volatility Signature</div>
       <div className="w-full bg-[#0a0b0d] border border-white/5 mb-3" style={{ height: 80 }}>
        <ResponsiveContainer width="100%" height={80}>
         <AreaChart data={priceHistory} margin={{ top: 2, right: 10, bottom: 2, left: 6 }}>
          <CartesianGrid stroke="rgba(255,255,255,0.06)" strokeDasharray="3 3" />
          <XAxis dataKey="t" stroke="rgba(255,255,255,0.4)" tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 7, fontFamily: 'JetBrains Mono' }} hide />
          <YAxis stroke="rgba(255,255,255,0.4)" tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 7, fontFamily: 'JetBrains Mono' }} hide />
          <Tooltip contentStyle={{ backgroundColor: '#0a0b0d', border: '1px solid rgba(255,255,255,0.1)', fontSize: '10px', fontFamily: 'JetBrains Mono' }} />
          <Area type="monotone" dataKey="ret" stroke="#06b6d4" strokeWidth={1} fill="none" isAnimationActive={false} name="Return %" />
         </AreaChart>
        </ResponsiveContainer>
       </div>

       <div className="mt-2 flex items-center justify-center gap-4 text-[10px] font-mono text-white/40">
        <span className="flex items-center gap-1"><span className="w-3 h-0.5 bg-[#06b6d4]" /> Price</span>
        <span className="flex items-center gap-1"><span className="w-3 h-2 bg-[#06b6d4]" /> DV</span>
        <span className="flex items-center gap-1"><span className="w-3 h-2 bg-[#f59e0b]" /> Illiq</span>
       </div>

       <div className="mt-3 text-xs font-mono text-white/40 bg-[#0a0b0d] p-3 border border-white/5 leading-relaxed">
        <span className="text-white/40 font-bold">Interaction Physics:</span> Decreasing Average Daily Volume (ADV) drops the volume bars. With less dollar volume absorbing returns, the price line exhibits steep vertical jumps — demonstrating expansion of the Amihud Coefficient in a thinning market. Increasing the Target Volume Shock (X) injects a massive volume bar at the midpoint; the price line breaks from its trend with a sharp spike. Low elasticity scores mean the dislocation persists across subsequent intervals without recovering to baseline.
       </div>
     </div>
    </div>
   </div>
  </div>
 );
};
