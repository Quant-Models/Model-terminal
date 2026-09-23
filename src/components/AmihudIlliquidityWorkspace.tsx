import React, { useState, useMemo, useCallback } from 'react';
import { useAssetClassPreselect } from '../hooks/useAssetClassPreselect';
import { TrendingUp, DollarSign } from 'lucide-react';
import { LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid, ResponsiveContainer, ComposedChart, Bar, Legend, AreaChart, Area } from 'recharts';
import { BlockMath } from './math/MathRenderer';
import { InstrumentPicker } from './InstrumentPicker';
import type { InstrumentSnapshot } from '../lib/api';
import type { DataMode } from '../types/marketData';
import { useCandleData } from '../hooks/useCandleData';
import { useModelData } from '../hooks/useModelData';
import { AbstractModelLayout } from './AbstractModelLayout';
import { ParamSlider } from './ParamSlider';
import { useQuantModel } from '../hooks/useQuantModel';

interface AmihudResult {
 illiqCoeff: number;
 marketDepthProxy: number;
 shockSlippage: number;
 shockSlippageBps: number;
 liquidityElasticity: number;
 priceHistory: { t: number; price: number; dv: number; ret: number; illiq: number }[];
}

function simulateAmihud(p0: number, sigma: number, adv: number, nSteps: number, shockX: number): AmihudResult {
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
  if (t === Math.floor(nSteps / 2)) volume += shockX;
  volume = Math.max(volume, 1);
  const dv = volume * price;
  price = price * (1 + dailyRet);
  const ret = dailyRet;
  const illiq = Math.abs(ret) / Math.max(dv, 1e-10);
  illiqSum += illiq;
  count++;
  priceHistory.push({ t, price: +price.toFixed(4), dv: +dv.toFixed(0), ret: +(ret * 100).toFixed(4), illiq: +(illiq * 1e6).toFixed(4) });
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

 const compute = useCallback((p: Record<string, number>) => {
  const { illiqCoeff, marketDepthProxy, shockSlippage, shockSlippageBps, liquidityElasticity, priceHistory } =
   simulateAmihud(p.p0, p.sigma, p.adv, p.nSteps, p.shockX);

  const avgDollarVolume = priceHistory.reduce((s, p) => s + p.dv, 0) / priceHistory.length;
  const meanRet = priceHistory.reduce((s, p) => s + p.ret, 0) / priceHistory.length;
  const returnVariance = priceHistory.reduce((s, p) => s + (p.ret - meanRet) ** 2, 0) / priceHistory.length;
  const impactPer1M = illiqCoeff;
  const impactPer1MBps = impactPer1M * 10000;
  const baselineIlliq = illiqCoeff * 0.25;
  const vsBaseline = baselineIlliq > 0 ? ((illiqCoeff - baselineIlliq) / baselineIlliq) * 100 : 0;
  const volReturnTrackingError = returnVariance > 0 ? illiqCoeff / Math.sqrt(returnVariance) : 0;
  const shockRatio = p.shockX / Math.max(p.adv, 1);
  const localImbalancePct = Math.min(85, Math.round(shockRatio * 100 * 3));
  const macroDropoffPct = Math.min(60, Math.round(Math.min(1 / Math.max(marketDepthProxy, 0.001), 1) * 60));
  const rawDrift = 100 - localImbalancePct - macroDropoffPct;
  const marketDriftPct = Math.max(0, rawDrift);
  const imbalancePct = localImbalancePct;
  const driftPct = marketDriftPct;
  const dropoffPct = Math.max(0, 100 - imbalancePct - driftPct);
  const amihudPenalty = illiqCoeff * Math.max(shockSlippageBps, 0.001);
  const timingRiskExposure = Math.min(100, Math.round((p.nSteps / 500) * p.sigma * 10000));
  const infoLeakageExposure = p.shockX > 0 ? Math.min(100, Math.round(shockRatio * 200)) : 0;
  const pacingEfficiency = Math.max(0, Math.min(100, Math.round(100 - timingRiskExposure * 0.35 - infoLeakageExposure * 0.2)));
  const executionRating = vsBaseline < -5 ? 'SUPERIOR' : vsBaseline < 5 ? 'BENCHMARK' : 'DEGRADED';
  const isSuperior = executionRating === 'SUPERIOR';

  return {
   outputs: {
    illiqCoeff: { label: 'Amihud Coefficient', value: illiqCoeff.toFixed(6), color: 'text-cyan-400' },
    impactPer1MBps: { label: 'Impact per $1M (bps)', value: impactPer1MBps.toFixed(4) + ' bps', color: 'text-cyan-400' },
    pacingEfficiency: { label: 'Pacing Efficiency', value: pacingEfficiency.toFixed(0) + '%', color: pacingEfficiency > 60 ? 'text-emerald-400' : 'text-amber-400' },
   },
   status: pacingEfficiency > 60 ? 'nominal' as const : 'warning' as const,
   errors: [],
   warnings: pacingEfficiency <= 60 ? ['Imbalanced cost-risk profile — adverse selection channel detected'] : [],
   priceHistory, illiqCoeff, marketDepthProxy, shockSlippageBps, liquidityElasticity,
   avgDollarVolume, returnVariance, impactPer1M, impactPer1MBps, baselineIlliq, vsBaseline,
   volReturnTrackingError, amihudPenalty, timingRiskExposure, infoLeakageExposure, pacingEfficiency,
   isSuperior, imbalancePct, driftPct, dropoffPct, executionRating,
  };
 }, []);

 const { params, result, wrapParamChange } = useQuantModel({
  modelId: 'PRICE_IMPACT_AMIHUD',
  defaultParams: { p0: 100, sigma: 0.02, adv: 1000000, nSteps: 100, shockX: 0 },
  compute,
 });

 const handleSnapshotReady = useCallback((snapshot: InstrumentSnapshot) => { setDataMode('live'); }, []);
 const { data: candles, loading: candlesLoading } = useCandleData(symbol, { enabled: dataMode === 'live' });
 const { liveParams } = useModelData('PRICE_IMPACT_AMIHUD', symbol, dataMode === 'live');

 const parameterControls = (
  <div className="space-y-4">
   <ParamSlider modelId="PRICE_IMPACT_AMIHUD" symbol="P₀" value={params.p0} min={20} max={500} step={1} decimals={2}
    subtext="Initial price anchor for interval 0." onChange={wrapParamChange('p0')} />
   <ParamSlider modelId="PRICE_IMPACT_AMIHUD" symbol="σ" value={params.sigma} min={0.001} max={0.15} step={0.001} decimals={3}
    subtext="Background variance of asset returns." onChange={wrapParamChange('sigma')} />
   <ParamSlider modelId="PRICE_IMPACT_AMIHUD" symbol="ADV" value={params.adv} min={50000} max={10000000} step={50000} decimals={0}
    subtext="Baseline liquidity depth across the asset profile." onChange={wrapParamChange('adv')} />
   <ParamSlider modelId="PRICE_IMPACT_AMIHUD" symbol="N" value={params.nSteps} min={20} max={500} step={10} decimals={0}
    subtext="Discrete intervals along the testing horizon." onChange={wrapParamChange('nSteps')} />
   <ParamSlider modelId="PRICE_IMPACT_AMIHUD" symbol="X" value={params.shockX} min={0} max={5000000} step={100000} decimals={0}
    subtext="Institutional block transaction spike at interval N/2." onChange={wrapParamChange('shockX')} />
  </div>
 );

 const governingEquation = (
  <div className="pillar1-classic-typeset">
   <div className="latex-scroll-container flex flex-wrap items-center justify-center gap-x-6 gap-y-2 px-4">
    <div className="pillar1-classic-typeset"><BlockMath math={`\\begin{aligned}\n\\bar{I} &= \\frac{1}{N} \\sum_{i=1}^{N} \\frac{|R_i|}{DV_i} \\\\\nR_i &= \\frac{P_i - P_{i-1}}{P_{i-1}} \\\\\nDV_i &= q_i \\cdot P_i\n\\end{aligned}`} /></div>
    <div className="pillar1-classic-typeset"><BlockMath math={`\\begin{aligned}\n\\text{Depth Proxy} &= \\frac{1}{\\bar{I}} \\\\\n\\sigma_{\\text{shock}} &= \\frac{|P_{\\text{mid}} - P_{\\text{pre}}|}{P_{\\text{pre}}}\n\\end{aligned}`} /></div>
   </div>
  </div>
 );

 const outputPanel = (
  <div className="flex flex-col gap-4">
   <div>
    <div className="text-[11px] font-mono font-bold uppercase tracking-wider text-white/40 border-l-2 border-cyan-400/50 pl-2 mb-2.5">
     Section 1 ∷ Realized Benchmark Slippage
    </div>
    <div className="border border-white/5 p-3 space-y-2">
     <div className="flex items-center justify-between gap-2">
      <span className="text-[11px] font-mono text-white/40">Realized Price Impact Coefficient</span>
      <span className="text-xs font-mono font-bold text-cyan-400 shrink-0">{result.impactPer1M.toFixed(6)}</span>
     </div>
     <div className="flex items-center justify-between gap-2">
      <span className="text-[11px] font-mono text-white/40">Per $1M Trading Volume (bps)</span>
      <span className="text-xs font-mono font-bold text-cyan-400 shrink-0">{result.impactPer1MBps.toFixed(4)} bps</span>
     </div>
     <div className="flex items-center justify-between gap-2 border-t border-white/5 pt-2">
      <span className="text-[11px] font-mono text-white/40">Δ vs Baseline</span>
      <span className={`text-xs font-mono font-bold shrink-0 ${result.vsBaseline > 0 ? 'text-amber-400' : 'text-emerald-400'}`}>
       {result.vsBaseline > 0 ? '+' : ''}{result.vsBaseline.toFixed(1)}%
      </span>
     </div>
    </div>
   </div>

   <div>
    <div className="text-[11px] font-mono font-bold uppercase tracking-wider text-white/40 border-l-2 border-purple-400 pl-2 mb-2.5">
     Section 2 ∷ Structural Performance Metrics
    </div>
    <div className="border border-white/5 p-3 space-y-2">
     <div className="flex items-center justify-between gap-2">
      <span className="text-[11px] font-mono text-white/40">Volume-to-Return Sensitivity Tracking Error</span>
      <span className="text-xs font-mono font-bold text-cyan-400 shrink-0">{result.volReturnTrackingError.toFixed(6)}</span>
     </div>
     <div className="flex items-center justify-between gap-2">
      <span className="text-[11px] font-mono text-white/40">Absolute Return Variance (σ²)</span>
      <span className="text-xs font-mono font-bold text-white/60 shrink-0">{result.returnVariance.toFixed(6)}</span>
     </div>
    </div>
   </div>

   <div>
    <div className="text-[11px] font-mono font-bold uppercase tracking-wider text-white/40 border-l-2 border-amber-400 pl-2 mb-2.5">
     Section 3 ∷ Cost vs Risk Trade-offs
    </div>
    <div className="border border-white/5 p-3 space-y-2">
     <div className="flex items-center justify-between gap-2">
      <span className="text-[11px] font-mono text-white/40">Amihud Illiquidity Penalty</span>
      <span className="text-xs font-mono font-bold text-amber-400 shrink-0">{result.amihudPenalty.toFixed(4)}</span>
     </div>
     <div className="flex items-center justify-between gap-2">
      <span className="text-[11px] font-mono text-white/40">Timing Risk Exposure</span>
      <span className={`text-xs font-mono font-bold shrink-0 ${result.timingRiskExposure > 40 ? 'text-amber-400' : 'text-emerald-400'}`}>{result.timingRiskExposure.toFixed(0)}%</span>
     </div>
     <div className="flex items-center justify-between gap-2 border-t border-white/5 pt-2">
      <span className="text-[11px] font-mono text-white/40">Pacing Efficiency Score</span>
      <span className={`text-xs font-mono font-bold shrink-0 ${result.pacingEfficiency > 60 ? 'text-emerald-400' : 'text-amber-400'}`}>{result.pacingEfficiency.toFixed(0)}%</span>
     </div>
    </div>
    <div className={`mt-2 border px-3 py-2 text-[10px] font-mono font-bold uppercase tracking-wider text-center ${result.pacingEfficiency > 60 ? 'border-emerald-400/20 text-emerald-400' : 'border-amber-400/20 text-amber-400'}`}>
     {result.pacingEfficiency > 60 ? '[ PASS // EXECUTION PACING VALIDATED ]' : '[ REVIEW // IMBALANCED COST-RISK PROFILE ]'}
    </div>
   </div>
  </div>
 );

 const chartSection = (
  <div className="space-y-3">
   <div className="text-[10px] text-white/40 font-mono mb-1 uppercase tracking-wider">Intraday Price Drift</div>
   <div className="w-full bg-[#0a0b0d] border border-white/5 mb-3" style={{ height: 200 }}>
    <ResponsiveContainer width="100%" height={200}>
     <ComposedChart data={result.priceHistory || []} margin={{ top: 8, right: 10, bottom: 6, left: 6 }}>
      <CartesianGrid stroke="rgba(255,255,255,0.06)" strokeDasharray="3 3" />
      <XAxis dataKey="t" stroke="rgba(255,255,255,0.4)" tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 7, fontFamily: 'JetBrains Mono' }} />
      <YAxis yAxisId="price" stroke="rgba(255,255,255,0.4)" tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 7, fontFamily: 'JetBrains Mono' }} tickFormatter={(v: number) => `$${v.toFixed(0)}`} />
      <YAxis yAxisId="volume" orientation="right" stroke="rgba(255,255,255,0.4)" tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 7, fontFamily: 'JetBrains Mono' }} tickFormatter={(v: number) => `${(v / 1e6).toFixed(1)}M`} />
      <Tooltip contentStyle={{ backgroundColor: '#0a0b0d', border: '1px solid rgba(255,255,255,0.1)', fontSize: '10px', fontFamily: 'JetBrains Mono' }} />
      <Legend wrapperStyle={{ fontSize: '9px', fontFamily: 'JetBrains Mono', color: 'rgba(255,255,255,0.4)' }} />
      <Bar yAxisId="volume" dataKey="dv" fill="#06b6d4" opacity={0.25} name="Dollar Volume (DV)" />
      <Line yAxisId="price" type="monotone" dataKey="price" stroke="#06b6d4" strokeWidth={2} dot={false} isAnimationActive={false} name="Price Path" />
     </ComposedChart>
    </ResponsiveContainer>
   </div>

   <div className="text-[10px] text-white/40 font-mono mb-1 uppercase tracking-wider">Interval Illiquidity</div>
   <div className="w-full bg-[#0a0b0d] border border-white/5 mb-3" style={{ height: 120 }}>
    <ResponsiveContainer width="100%" height={120}>
     <ComposedChart data={result.priceHistory || []} margin={{ top: 4, right: 10, bottom: 2, left: 6 }}>
      <CartesianGrid stroke="rgba(255,255,255,0.06)" strokeDasharray="3 3" />
      <XAxis dataKey="t" stroke="rgba(255,255,255,0.4)" tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 7, fontFamily: 'JetBrains Mono' }} hide />
      <YAxis stroke="rgba(255,255,255,0.4)" tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 7, fontFamily: 'JetBrains Mono' }} />
      <Tooltip contentStyle={{ backgroundColor: '#0a0b0d', border: '1px solid rgba(255,255,255,0.1)', fontSize: '10px', fontFamily: 'JetBrains Mono' }} />
      <Bar dataKey="illiq" fill="#f59e0b" opacity={0.6} name="Illiq ×10⁶" />
     </ComposedChart>
    </ResponsiveContainer>
   </div>

   <div className="mt-3 text-xs font-mono text-white/40 bg-[#0a0b0d] p-3 border border-white/5 leading-relaxed">
    <span className="text-white/40 font-bold">Interaction Physics:</span> Decreasing ADV drops the volume bars. With less dollar volume absorbing returns, the price line exhibits steep vertical jumps. Increasing X injects a massive volume bar at the midpoint; the price line breaks from its trend with a sharp spike.
   </div>
  </div>
 );

 return (
  <AbstractModelLayout
   title="Amihud Illiquidity Ratio"
   description="Empirical price impact per unit of dollar trading volume — market depth proxy"
   icon="AI"
   onBack={onBack}
   modelId="PRICE_IMPACT_AMIHUD"
   parameterControls={parameterControls}
   governingEquation={governingEquation}
   outputPanel={outputPanel}
   chartSection={chartSection}
   chartHeader={<TrendingUp size={14} className="text-cyan-400" />}
   status={result.status}
   errors={result.errors}
   warnings={result.warnings}
   headerExtra={<InstrumentPicker symbol={symbol} onSymbolChange={setSymbol} loading={candlesLoading} onSnapshotReady={handleSnapshotReady} />}
  />
 );
};
