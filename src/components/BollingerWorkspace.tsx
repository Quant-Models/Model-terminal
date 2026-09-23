import React, { useState, useMemo, useCallback } from 'react';
import { useAssetClassPreselect } from '../hooks/useAssetClassPreselect';
import { TrendingUp, Zap, Activity, AlertTriangle } from 'lucide-react';
import { ResponsiveContainer, ComposedChart, Line, Area, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';
import { BlockMath, InlineMath } from './math/MathRenderer';
import { InstrumentPicker } from './InstrumentPicker';
import type { InstrumentSnapshot } from '../lib/api';
import type { DataMode } from '../types/marketData';
import { useCandleData } from '../hooks/useCandleData';
import { useModelData } from '../hooks/useModelData';
import { AbstractModelLayout } from './AbstractModelLayout';
import { ParamSlider } from './ParamSlider';
import { useQuantModel } from '../hooks/useQuantModel';

function generateSyntheticSeries(count = 200): number[] {
 const series: number[] = [];
 let price = 100;
 const drift = 0.2;
 const vol = 2.0;
 let s = 42;
 for (let i = 0; i < count; i++) {
  s = (s * 1664525 + 1013904223) & 0x7fffffff;
  const u1 = s / 0x7fffffff;
  s = (s * 1664525 + 1013904223) & 0x7fffffff;
  const u2 = s / 0x7fffffff;
  const noise = Math.sqrt(-2.0 * Math.log(u1 + 1e-10)) * Math.cos(2.0 * Math.PI * u2);
  price = price + drift + noise * vol;
  series.push(parseFloat(price.toFixed(4)));
 }
 return series;
}

export const BollingerWorkspace: React.FC<{ onBack?: () => void }> = ({ onBack }) => {
 const [prices, setPrices] = useState<number[]>(() => generateSyntheticSeries(200));
 const [isEma, setIsEma] = useState(false);
 const [dataMode, setDataMode] = useState<DataMode>('synthetic');
 const [symbol, setSymbol] = useState('');
 useAssetClassPreselect(setSymbol);

 const compute = useCallback((p: Record<string, number>) => {
  const n = p.lookbackN;
  const k = p.multiplierK;
  const steps = prices.length;
  const muArr: (number | null)[] = [];
  const sigmaArr: (number | null)[] = [];
  const upperArr: (number | null)[] = [];
  const lowerArr: (number | null)[] = [];
  const zArr: (number | null)[] = [];
  const bandwidthArr: (number | null)[] = [];
  const pctBArr: (number | null)[] = [];

  for (let i = 0; i < steps; i++) {
   if (i < n - 1) {
    muArr.push(null); sigmaArr.push(null); upperArr.push(null);
    lowerArr.push(null); zArr.push(null); bandwidthArr.push(null); pctBArr.push(null);
    continue;
   }
   const window = prices.slice(i - n + 1, i + 1);
   let mean: number;
   if (isEma) {
    const alpha = 2 / (n + 1);
    let ema = window[0];
    for (let j = 1; j < window.length; j++) ema = alpha * window[j] + (1 - alpha) * ema;
    mean = ema;
   } else {
    mean = window.reduce((a, b) => a + b, 0) / n;
   }
   const sqDiffs = window.map(v => (v - mean) ** 2);
   const std = Math.sqrt(sqDiffs.reduce((a, b) => a + b, 0) / n);
   const mu = parseFloat(mean.toFixed(4));
   const sigma = parseFloat(std.toFixed(4));
   const upper = parseFloat((mean + k * std).toFixed(4));
   const lower = parseFloat((mean - k * std).toFixed(4));
   const z = std > 1e-8 ? parseFloat(((prices[i] - mean) / std).toFixed(4)) : 0;
   const bw = Math.abs(mu) > 1e-8 ? (upper - lower) / Math.abs(mu) : 0;
   const pb = upper !== lower ? (prices[i] - lower) / (upper - lower) : 0.5;
   muArr.push(mu); sigmaArr.push(sigma); upperArr.push(upper);
   lowerArr.push(lower); zArr.push(z); bandwidthArr.push(parseFloat(bw.toFixed(4))); pctBArr.push(parseFloat(pb.toFixed(4)));
  }

  const chartData: any[] = [];
  for (let i = 0; i < steps; i++) {
   chartData.push({ t: i - steps, price: prices[i], mu: muArr[i], upper: upperArr[i], lower: lowerArr[i], zScore: zArr[i] });
  }

  const last = steps - 1;
  const currentZ = zArr[last] ?? 0;
  const currentPrice = prices[last];
  const currentMu = muArr[last] ?? 0;
  const currentUpper = upperArr[last] ?? 0;
  const currentLower = lowerArr[last] ?? 0;
  const bandwidth = bandwidthArr[last] ?? 0;
  const pctB = pctBArr[last] ?? 0.5;
  const isSqueeze = bandwidth > 0 && bandwidth < 0.04;
  const isZBreach = Math.abs(currentZ) >= p.zCrit;
  const isOutsideBand = currentPrice > currentUpper || currentPrice < currentLower;
  const isRegimeShift = isOutsideBand && bandwidth > 0.08;

  return {
   outputs: {
    zScore: { label: 'Z-Score', value: currentZ.toFixed(4), color: isZBreach ? 'text-emerald-400' : 'text-cyan-400' },
    bandwidth: { label: 'Bandwidth', value: bandwidth.toFixed(2), color: isSqueeze ? 'text-amber-400' : 'text-cyan-400' },
    pctB: { label: '%B', value: pctB.toFixed(2), color: 'text-emerald-400' },
   },
   status: isRegimeShift ? 'error' as const : isZBreach ? 'nominal' as const : 'nominal' as const,
   errors: [],
   warnings: isRegimeShift ? ['Regime shift — high volatility trend breakout'] : [],
   chartData, currentZ, currentPrice, currentMu, currentUpper, currentLower, bandwidth, pctB,
   isSqueeze, isZBreach, isOutsideBand, isRegimeShift,
  };
 }, [prices, isEma]);

 const { params, result, wrapParamChange } = useQuantModel({
  modelId: 'BOLLINGER_BANDS',
  defaultParams: { lookbackN: 47, multiplierK: 2.0, zCrit: 2.0 },
  compute,
 });

 const handleSnapshotReady = useCallback((snapshot: InstrumentSnapshot) => {
  setDataMode('live');
 }, []);

 const { data: candles, loading: candlesLoading } = useCandleData(symbol, { enabled: dataMode === 'live' });
 const { liveParams } = useModelData('BOLLINGER_BANDS', symbol, dataMode === 'live');

 const parameterControls = (
  <div className="space-y-4">
   <div>
    <label className="text-base font-semibold text-slate-100 block mb-2">Smoothing Architecture Toggle</label>
    <div className="flex rounded-none overflow-hidden border border-white/5">
     {[{ key: false, label: 'SMA' }, { key: true, label: 'EMA' }].map((opt) => (
      <button key={String(opt.key)} onClick={() => setIsEma(opt.key)}
       className={`flex-1 py-2.5 text-sm font-bold uppercase tracking-wider transition-all duration-200 ${
        isEma === opt.key ? 'text-cyan-400' : 'text-white/40 hover:text-slate-100'
       }`}
       style={isEma === opt.key ? { background: 'rgba(0,240,255,0.1)', border: '1px solid rgba(0,240,255,0.3)' } : { background: 'rgba(255,255,255,0.04)', border: '1px solid transparent' }}>
       {opt.label}
      </button>
     ))}
    </div>
   </div>
   <ParamSlider modelId="BOLLINGER_BANDS" symbol="n" value={params.lookbackN} min={5} max={200} step={1} decimals={0}
    subtext="The historical moving window depth used to extract the rolling mean and local sample standard deviation."
    onChange={wrapParamChange('lookbackN')} />
   <ParamSlider modelId="BOLLINGER_BANDS" symbol="k" value={params.multiplierK} min={1.0} max={4.0} step={0.1} decimals={1}
    subtext="The standard deviation scaling factor adjusting the width and compression of the outer Bollinger bands."
    onChange={wrapParamChange('multiplierK')} />
   <ParamSlider modelId="BOLLINGER_BANDS" symbol="±Z_crit" value={params.zCrit} min={1.0} max={3.5} step={0.1} decimals={1}
    subtext="The strict normalized statistical limits triggering algorithmic mean-reversion entries or breakout execution lines."
    onChange={wrapParamChange('zCrit')} />
  </div>
 );

 const governingEquation = (
  <div className="pillar1-classic-typeset">
   <div className="latex-scroll-container flex flex-wrap items-center justify-center gap-x-6 gap-y-2 px-4">
    <div>
     <p className="text-xs text-cyan-400 font-mono uppercase tracking-wider mb-2">Rolling Central Tendency & Volatility Baselines</p>
     <BlockMath math={`\\begin{aligned}\n\\mu_t &= \\frac{1}{n} \\sum_{i=1}^n P_{t-i} \\\\\n\\sigma_t &= \\sqrt{\\frac{1}{n} \\sum_{i=1}^n (P_{t-i} - \\mu_t)^2}\n\\end{aligned}`} />
    </div>
    <div>
     <p className="text-xs text-cyan-400 font-mono uppercase tracking-wider mb-2">Parametric Volatility Envelope Channels</p>
     <BlockMath math={`\\begin{aligned}\n\\text{Upper}_t &= \\mu_t + k \\cdot \\sigma_t \\\\\n\\text{Lower}_t &= \\mu_t - k \\cdot \\sigma_t\n\\end{aligned}`} />
    </div>
    <div>
     <p className="text-xs text-white/40 font-mono uppercase tracking-wider mb-2">Rolling Z-Score Normalization Engine</p>
     <BlockMath math="Z_t = \\frac{P_t - \\mu_t}{\\sigma_t}" />
    </div>
   </div>
   <div className="mt-3 flex items-center justify-center gap-2 sm:gap-4 text-xs text-white/40 font-mono leading-relaxed flex-wrap">
    <span><InlineMath math="P_t" />: Spot Price</span>
    <span><InlineMath math="\mu_t" />: Rolling Localized Mean</span>
    <span><InlineMath math="\sigma_t" />: Local Sample Deviation</span>
    <span><InlineMath math="k" />: Volatility Scaling Multiplier</span>
    <span><InlineMath math="Z_t" />: Dimensionless Relative Z-Score</span>
   </div>
  </div>
 );

 const outputPanel = (
  <div className="space-y-4">
   {result.isZBreach && (
    <div className="border border-emerald-400/30 rounded-none p-4 text-center"
     style={{ background: 'rgba(222,255,154,0.08)', boxShadow: '0 0 20px rgba(222,255,154,0.15), inset 0 0 20px rgba(222,255,154,0.04)' }}>
     <div className="flex items-center justify-center gap-2 mb-2">
      <Zap size={16} className="text-emerald-400" />
      <span className="text-sm font-mono font-bold text-emerald-400 uppercase tracking-widest">
       [ ALGORITHMIC SIGNAL BREACH // TAIL EXTREME DETECTED ]
      </span>
     </div>
     <p className="text-xs font-mono text-white/40 leading-relaxed">
      |Z<sub>t</sub>| = {Math.abs(result.currentZ).toFixed(2)} ≥ Z<sub>crit</sub> = {params.zCrit.toFixed(1)}. Price has breached the {params.zCrit.toFixed(1)}σ threshold.
     </p>
    </div>
   )}

   {result.isRegimeShift && (
    <div className="bg-rose-500/10 border border-white/5 rounded-none p-4 text-center">
     <div className="flex items-center justify-center gap-2 mb-2">
      <AlertTriangle size={16} className="text-rose-400" />
      <span className="text-sm font-mono font-bold text-rose-400 uppercase tracking-widest animate-pulse">
       [ REGIME SHIFT UNLEASHED // HIGH VOLATILITY TREND BREAKOUT ]
      </span>
     </div>
    </div>
   )}

   <div className="space-y-3">
    <div className="font-mono text-[10px] text-white/40 uppercase tracking-wider">Real-Time Normalized Z-Score Status</div>
    <div className="border border-white/5 p-4">
     <div className="text-center">
      <div className="text-4xl sm:text-5xl font-mono font-bold" style={{ color: '#10b981' }}>
       {result.currentZ >= 0 ? '+' : ''}{result.currentZ.toFixed(4)}
      </div>
      <div className="text-[11px] font-mono mt-2" style={{ color: result.isZBreach ? '#10b981' : 'rgba(255,255,255,0.4)' }}>
       {result.isZBreach ? '✦ BREACH ACTIVE' : 'Within normal range'}
      </div>
     </div>
    </div>
   </div>

   <div className="space-y-3">
    <div className="font-mono text-[10px] text-white/40 uppercase tracking-wider">Dynamic Volatility Scaling Ledger</div>
    <div className="border border-white/5">
     <div className="grid grid-cols-2 gap-0 text-xs font-mono">
      <div className="p-2.5 border-r border-b border-white/5 text-white/40">Bandwidth Compression</div>
      <div className="p-2.5 border-b border-white/5 font-bold text-right" style={{ color: result.isSqueeze ? '#f59e0b' : '#06b6d4' }}>{result.bandwidth.toFixed(2)}</div>
      <div className="p-2.5 border-r border-b border-white/5 text-white/40">%B Position</div>
      <div className="p-2.5 border-b border-white/5 font-bold text-right" style={{ color: '#10b981' }}>{result.pctB.toFixed(2)}</div>
      <div className="p-2.5 border-r border-b border-white/5 text-white/40">Spot Price</div>
      <div className="p-2.5 border-b border-white/5 font-bold text-right text-white/80">{result.currentPrice.toFixed(2)}</div>
      <div className="p-2.5 border-r border-b border-white/5 text-white/40">Center Baseline</div>
      <div className="p-2.5 border-b border-white/5 font-bold text-right text-white/80">{result.currentMu.toFixed(2)}</div>
      <div className="p-2.5 border-r border-white/5 text-white/40">Upper Band</div>
      <div className="p-2.5 font-bold text-right text-cyan-400">{result.currentUpper.toFixed(2)}</div>
      <div className="p-2.5 border-r border-white/5 text-white/40">Lower Band</div>
      <div className="p-2.5 font-bold text-right text-cyan-400">{result.currentLower.toFixed(2)}</div>
     </div>
    </div>
   </div>

   <div className={`border px-3 py-2 text-[10px] font-mono font-bold uppercase tracking-wider text-center ${result.isZBreach ? 'border-emerald-800/80 text-emerald-400' : result.isRegimeShift ? 'border-white/5 text-rose-400' : 'border-amber-800/80 text-amber-400'}`}>
    {result.isZBreach ? '[ PASS // TAIL_SIGNAL_BREACH ]' : result.isRegimeShift ? '[ FAULT // REGIME_SHIFT_ACTIVE ]' : '[ STANDBY // NORMAL_VOLATILITY_REGIME ]'}
   </div>
  </div>
 );

 const chartSection = (
  <div className="space-y-2">
   <div className="bg-transparent border border-white/5 rounded-none p-2">
    <p className="text-[10px] font-mono text-white/40 mb-1 text-center">Price Envelope & Volatility Channels</p>
    <div style={{ height: 150 }}>
     <ResponsiveContainer width="100%" height={150}>
      <ComposedChart data={result.chartData || []} margin={{ top: 4, right: 4, bottom: 2, left: 0 }}>
       <CartesianGrid stroke="#1e293b" opacity={0.2} strokeDasharray="3 3" />
       <XAxis dataKey="t" tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 8 }} axisLine={false} tickFormatter={(v: number) => `${v}`} />
       <YAxis hide={true} domain={['auto', 'auto']} />
       <Tooltip contentStyle={{ backgroundColor: '#0a0b0d', borderColor: 'rgba(255,255,255,0.06)', borderRadius: '0px', fontSize: '11px', padding: '6px 10px' }}
        labelStyle={{ fontWeight: 'bold', color: '#f1f5f9', fontSize: '11px' }} formatter={(value: number) => [value.toFixed(2)]} />
       <Area type="monotone" dataKey="upper" fill="#1e3a5f" stroke="none" fillOpacity={0.25} />
       <Area type="monotone" dataKey="lower" fill="#0a0b0d" stroke="none" />
       <Line type="monotone" dataKey="upper" stroke="#06b6d4" strokeWidth={1.5} dot={false} connectNulls={true} />
       <Line type="monotone" dataKey="lower" stroke="#06b6d4" strokeWidth={1.5} dot={false} connectNulls={true} />
       <Line type="monotone" dataKey="mu" stroke="#64748b" strokeWidth={1.2} dot={false} connectNulls={true} strokeDasharray="5 3" />
       <Line type="monotone" dataKey="price" stroke="rgba(255,255,255,0.4)" strokeWidth={1.8} dot={false} connectNulls={true} />
      </ComposedChart>
     </ResponsiveContainer>
    </div>
   </div>

   <div className="bg-transparent border border-white/5 rounded-none p-2">
    <p className="text-[10px] font-mono text-white/40 mb-1 text-center">Rolling Z-Score Normalization Track</p>
    <div style={{ height: 150 }}>
     <ResponsiveContainer width="100%" height={150}>
      <ComposedChart data={result.chartData || []} margin={{ top: 4, right: 4, bottom: 2, left: 0 }}>
       <CartesianGrid stroke="#1e293b" opacity={0.2} strokeDasharray="3 3" />
       <XAxis dataKey="t" tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 8 }} axisLine={false} tickFormatter={(v: number) => `${v}`} />
       <YAxis hide={true} domain={['auto', 'auto']} />
       <Tooltip contentStyle={{ backgroundColor: '#0a0b0d', borderColor: 'rgba(255,255,255,0.06)', borderRadius: '0px', fontSize: '11px', padding: '6px 10px' }}
        labelStyle={{ fontWeight: 'bold', color: '#f1f5f9', fontSize: '11px' }} formatter={(value: number) => [value.toFixed(4)]} />
       <CartesianGrid stroke="#1e293b" opacity={0.2} strokeDasharray="3 3" />
       <Line type="monotone" dataKey="zScore" stroke="#06b6d4" strokeWidth={2} dot={false} connectNulls={true} />
      </ComposedChart>
     </ResponsiveContainer>
    </div>
   </div>

   <div className="mt-2 text-xs font-mono text-white/40 bg-transparent p-3 rounded-none border border-white/5 leading-relaxed text-center">
    <span className="text-slate-100 font-bold">Volatility Envelope Dynamics:</span> Canvas A plots the raw price vector within the rolling Bollinger Bands and center baseline. Canvas B isolates the dimensionless Z-score with ±Z<sub>crit</sub> thresholds.
   </div>
  </div>
 );

 return (
  <AbstractModelLayout
   title="Bollinger Bands & Rolling Z-Score"
   description="Dynamic Volatility Normalization Engine — Adaptive volatility channel mapping"
   icon="BB"
   onBack={onBack}
   modelId="BOLLINGER_BANDS"
   parameterControls={parameterControls}
   governingEquation={governingEquation}
   outputPanel={outputPanel}
   chartSection={chartSection}
   chartHeader={<Activity size={14} className="text-cyan-400" />}
   status={result.status}
   errors={result.errors}
   warnings={result.warnings}
   headerExtra={<InstrumentPicker symbol={symbol} onSymbolChange={setSymbol} loading={candlesLoading} onSnapshotReady={handleSnapshotReady} />}
  />
 );
};
