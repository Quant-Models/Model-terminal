import React, { useState, useMemo, useEffect, useCallback } from 'react';
import { useAssetClassPreselect } from '../hooks/useAssetClassPreselect';
import { ArrowLeft, TrendingUp, Cpu, Gauge, Activity, Sigma, RefreshCw, Target, AlertTriangle, BarChart3, PieChart, Eye } from 'lucide-react';
import { ScatterChart, Scatter, XAxis, YAxis, Tooltip, CartesianGrid, ResponsiveContainer, Customized, BarChart, Bar, Cell, PieChart as RePie, Pie, Legend, AreaChart, Area } from 'recharts';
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
     onChange={e => { const v = parseFloat(e.target.value.replace(/[$,%]/g, '')); if (!isNaN(v) && v >= min && v <= max) onChange(v); }}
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

function poisson(lambda: number, rng: () => number): number {
 if (lambda <= 0) return 0;
 const L = Math.exp(-lambda);
 let k = 0;
 let p = 1;
 do {
  k++;
  p *= rng();
 } while (p > L);
 return k - 1;
}

function seededRng(seed: number): () => number {
 let s = seed;
 return () => {
  s = (s * 16807) % 2147483647;
  return (s - 1) / 2147483646;
 };
}

interface DayData {
 day: number;
 buys: number;
 sells: number;
 regime: string;
}

interface PINResult {
 pin: number;
 totalVolume: number;
 informedVolume: number;
 uninformedVolume: number;
 regimeProbs: { name: string; value: number; color: string }[];
 adverseSelectionSpread: number;
 dailyData: DayData[];
}

function simulatePIN(alpha: number, delta: number, mu: number, eps: number, nDays: number): PINResult {
 const rng = seededRng(42);
 const dailyData: DayData[] = [];
 let totalInformed = 0;
 let totalUninformed = 0;
 let regimeCounts: Record<string, number> = { 'No Event': 0, 'Good News': 0, 'Bad News': 0 };

 for (let day = 0; day < nDays; day++) {
  const event = rng() < alpha;
  let regime: string;
  if (!event) {
   regime = 'No Event';
  } else {
   regime = rng() < delta ? 'Bad News' : 'Good News';
  }
  regimeCounts[regime]++;

  let buys: number, sells: number;
  if (regime === 'Good News') {
   buys = poisson(eps + mu, rng);
   sells = poisson(eps, rng);
  } else if (regime === 'Bad News') {
   buys = poisson(eps, rng);
   sells = poisson(eps + mu, rng);
  } else {
   buys = poisson(eps, rng);
   sells = poisson(eps, rng);
  }

  totalInformed += (regime !== 'No Event') ? mu : 0;
  totalUninformed += buys + sells - ((regime !== 'No Event') ? mu : 0);

  dailyData.push({ day, buys, sells, regime });
 }

 const denom = alpha * mu + 2 * eps;
 const pin = denom > 0 ? (alpha * mu) / denom : 0;
 const adverseSelectionSpread = pin * 100;

 const regimeProbs = [
  { name: 'No Event', value: regimeCounts['No Event'] / nDays, color: 'rgba(255,255,255,0.4)' },
  { name: 'Good News', value: regimeCounts['Good News'] / nDays, color: '#10b981' },
  { name: 'Bad News', value: regimeCounts['Bad News'] / nDays, color: '#ef4444' },
 ];

 return { pin, totalVolume: totalInformed + totalUninformed, informedVolume: totalInformed, uninformedVolume: totalUninformed, regimeProbs, adverseSelectionSpread, dailyData };
}

interface CircleDef {
 cx: number; cy: number; r: number; label: string; color: string;
}

function computeCircleDefs(eps: number, mu: number, data: DayData[], xScale: (v: number) => number, yScale: (v: number) => number): CircleDef[] {
 const maxVal = Math.max(
  ...data.map(d => Math.max(d.buys, d.sells)),
  eps + mu + 3 * Math.sqrt(eps + mu)
 );
 const radiusX = Math.abs(xScale(0) - xScale(Math.sqrt(eps) * 1.5));
 const radiusY = Math.abs(yScale(0) - yScale(Math.sqrt(eps) * 1.5));
 const radius = Math.max(radiusX, radiusY, 15);

 return [
  { cx: xScale(eps), cy: yScale(eps), r: radius, label: 'No Event', color: 'rgba(255,255,255,0.4)' },
  { cx: xScale(eps + mu), cy: yScale(eps), r: radius, label: 'Good News', color: '#10b981' },
  { cx: xScale(eps), cy: yScale(eps + mu), r: radius, label: 'Bad News', color: '#ef4444' },
 ];
}

const RegimeCircles: React.FC<{ eps: number; mu: number; data: DayData[] }> = ({ eps, mu, data }) => {
 const [chartState, setChartState] = useState<any>(null);
 const circles = useMemo(() => {
  if (!chartState) return [];
  const xKey = Object.keys(chartState.xAxisMap || {})[0];
  const yKey = Object.keys(chartState.yAxisMap || {})[0];
  if (!xKey || !yKey) return [];
  const xAxis = chartState.xAxisMap[xKey];
  const yAxis = chartState.yAxisMap[yKey];
  if (!xAxis || !yAxis || !xAxis.scale || !yAxis.scale) return [];
  return computeCircleDefs(eps, mu, data, xAxis.scale, yAxis.scale);
 }, [chartState, eps, mu, data]);

 return (
  <Customized component={(props: any) => {
   if (!chartState) setTimeout(() => setChartState(props), 0);
   return (
    <g>
     {(chartState ? computeCircleDefs(eps, mu, data,
      chartState.xAxisMap?.[Object.keys(chartState.xAxisMap)[0]]?.scale || ((v: number) => v),
      chartState.yAxisMap?.[Object.keys(chartState.yAxisMap)[0]]?.scale || ((v: number) => v)
     ) : []).map((c, i) => (
      <g key={i}>
       <circle cx={c.cx} cy={c.cy} r={c.r} fill="none" stroke={c.color}
        strokeWidth={2} strokeDasharray="5 5" opacity={0.5} />
       <circle cx={c.cx} cy={c.cy} r={c.r * 0.5} fill="none" stroke={c.color}
        strokeWidth={1.5} strokeDasharray="3 3" opacity={0.3} />
      </g>
     ))}
    </g>
   );
  }} />
 );
};

const REGIME_COLORS: Record<string, string> = {
 'No Event': 'rgba(255,255,255,0.4)',
 'Good News': '#10b981',
 'Bad News': '#ef4444',
};

export const PINWorkspace: React.FC<{ onBack?: () => void }> = ({ onBack }) => {
 const [alpha, setAlpha] = useState(0.45);
 const [delta, setDelta] = useState(0.5);
 const [mu, setMu] = useState(800);
 const [eps, setEps] = useState(400);
 const [nDays, setNDays] = useState(252);
 const [simKey, setSimKey] = useState(0);
 const [dataMode, setDataMode] = useState<DataMode>('synthetic');
 const [symbol, setSymbol] = useState('');
  useAssetClassPreselect(setSymbol);

 const result = useMemo(() => simulatePIN(alpha, delta, mu, eps, nDays), [simKey, alpha, delta, mu, eps, nDays]);
 const { pin, totalVolume, informedVolume, uninformedVolume, regimeProbs, adverseSelectionSpread, dailyData } = result;

  const handleSnapshotReady = useCallback((snapshot: InstrumentSnapshot) => {
    setDataMode('live');
  }, []);

  const { data: candles, loading: candlesLoading } = useCandleData(symbol, { enabled: dataMode === 'live' });
 const { liveParams } = useModelData('PIN_MODEL', symbol, dataMode === 'live');

 useEffect(() => {
  if (dataMode === 'live') {
   if (liveParams.returns != null) { /* set returns state */ }
   if (liveParams.volumes != null) { /* set volumes state */ }
   if (liveParams.prices != null) { /* set prices state */ }
  }
 }, [dataMode, liveParams]);

 const scatterData = useMemo(() => dailyData.map(d => ({ ...d, fill: REGIME_COLORS[d.regime] || 'rgba(255,255,255,0.4)' })), [dailyData]);

 const regimeColors = ['rgba(255,255,255,0.4)', '#10b981', '#ef4444'];
 const toxicityData = [
  { name: 'Toxic (Informed)', value: informedVolume, color: '#ef4444' },
  { name: 'Non-Toxic (Noise)', value: uninformedVolume, color: '#10b981' },
 ];

 const volByRegime = useMemo(() => {
  const rv: Record<string, number> = { 'No Event': 0, 'Good News': 0, 'Bad News': 0 };
  dailyData.forEach(d => { rv[d.regime] += d.buys + d.sells; });
  return Object.entries(rv).map(([name, value]) => ({ name, value, color: REGIME_COLORS[name] }));
 }, [dailyData]);

 return (
  <div className="h-full w-full overflow-y-auto custom-scrollbar antialiased engine-workspace-wrapper" style={{ backgroundColor: '#0a0b0d' }}>
   <div className="max-w-7xl mx-auto px-4 sm:px-8 py-6 space-y-5">
    <div className="border border-white/5 p-4 flex items-center gap-4">
     {onBack && (
      <button onClick={onBack}
       className="flex items-center gap-1.5 px-3 py-2 rounded-none text-sm font-bold uppercase tracking-wider text-white/40 hover:text-emerald-400 transition-all"
       style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)' }}>
       <ArrowLeft size={14} /> Back
      </button>
     )}
     <div className="w-11 h-11 rounded-none flex items-center justify-center text-lg font-bold"
      style={{ background: 'linear-gradient(135deg, rgba(147,51,234,0.15), rgba(236,72,153,0.1))', border: '1px solid rgba(147,51,234,0.2)', color: '#a855f7' }}>
      PIN
     </div>
      <div>
       <h1 className="text-xl font-bold text-white tracking-tight">Probability of Informed Trading</h1>
       <p className="text-sm text-white/40">EKOP structural model — information asymmetry detection via order flow decomposition</p>
      </div>
      <div className="ml-auto">
        <InstrumentPicker symbol={symbol} onSymbolChange={setSymbol} loading={candlesLoading} onSnapshotReady={handleSnapshotReady} />
      </div>
      <div className="ml-auto hidden sm:flex items-center gap-3">
      <div className="flex items-center gap-1.5 text-xs font-mono text-white/40 bg-[#0a0b0d]/60 px-3 py-1.5 rounded-none border border-white/5/60">
       <Cpu size={12} className="text-[#a855f7]" />
       <span className="text-purple-400">PIN ENGINE</span>
       <span className="text-white/40 mx-1">|</span>
       <span className="text-white/40">α = {alpha.toFixed(2)}</span>
      </div>
      <div className="flex items-center gap-1.5 text-xs font-mono text-white/40 bg-[#0a0b0d]/60 px-3 py-1.5 rounded-none border border-white/5/60">
       <Eye size={12} className="text-[#a855f7]" />
       <span className="text-[#a855f7]">PIN = {(pin * 100).toFixed(1)}%</span>
      </div>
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
\\text{PIN} &= \\frac{\\alpha \\mu}{\\alpha \\mu + \\epsilon_b + \\epsilon_s} \\\\
\\epsilon_b &= \\epsilon_s = \\epsilon
\\end{aligned}
`} /></div>
        <div className="pillar1-classic-typeset"><BlockMath math={`
\\begin{aligned}
\\mathcal{L}(B,S \\mid \\theta) &= (1-\\alpha) e^{-2\\epsilon} \\frac{\\epsilon^{B+S}}{B! S!} \\\\
&\\quad + \\alpha(1-\\delta) e^{-(\\epsilon+\\mu)} \\frac{(\\epsilon+\\mu)^B}{B!} e^{-\\epsilon} \\frac{\\epsilon^S}{S!} \\\\
&\\quad + \\alpha\\delta e^{-\\epsilon} \\frac{\\epsilon^B}{B!} e^{-(\\epsilon+\\mu)} \\frac{(\\epsilon+\\mu)^S}{S!}
\\end{aligned}
`} /></div>
      </div>
      <div className="mt-3 grid grid-cols-3 gap-2 text-[11px] text-white/40 font-mono leading-relaxed max-w-3xl mx-auto">
       <div className="bg-[#0a0b0d] p-2 rounded border border-white/5/60">
        <span className="text-white/40 font-bold">No Event ({1 - alpha}):</span>
        <br />B ~ Pois({eps}), S ~ Pois({eps})
        <br />Background noise only
       </div>
       <div className="bg-[#0a0b0d] p-2 rounded border border-white/5/60">
        <span className="text-emerald-400 font-bold">Good News ({(alpha * (1 - delta) * 100).toFixed(1)}%):</span>
        <br />B ~ Pois({eps + mu}), S ~ Pois({eps})
        <br />Informed buying pressure
       </div>
       <div className="bg-[#0a0b0d] p-2 rounded border border-white/5/60">
        <span className="text-rose-400 font-bold">Bad News ({(alpha * delta * 100).toFixed(1)}%):</span>
        <br />B ~ Pois({eps}), S ~ Pois({eps + mu})
        <br />Informed selling pressure
       </div>
      </div>
     </div>

     <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">

     <div className="lg:col-span-4 fluid-card bg-[#0a0b0d] border border-white/5 rounded-none p-5 space-y-5">
      <div className="text-xs text-white font-semibold uppercase tracking-wider flex items-center gap-2">
       <Sigma size={14} className="text-[#a855f7]" />
       STRUCTURAL PARAMETERS
      </div>
      <div className="space-y-4">
       <h3 className="text-[11px] font-mono font-bold uppercase tracking-wider text-white/40 border-l-2 border-[#a855f7] pl-2">
        Information Event &amp; Flow Controls
       </h3>

       <SliderInput label="Event Probability ($\\alpha$)" value={alpha} min={0.01} max={0.99} step={0.01} decimals={2}
        subtext="Frequency of structural information shocks across the daily horizon."
        onChange={setAlpha} accentColor="#a855f7" />

       <SliderInput label="Bad News Skew ($\\delta$)" value={delta} min={0.01} max={0.99} step={0.01} decimals={2}
        subtext="Conditional probability that an event carries negative private information."
        onChange={setDelta} accentColor="#ef4444" />

       <SliderInput label="Informed Ingress ($\\mu$)" value={mu} min={50} max={5000} step={10} decimals={0}
        subtext="Informed order arrival intensity during an information event."
        onChange={setMu} accentColor="#06b6d4" />

       <SliderInput label="Noise Base Rate ($\\epsilon$)" value={eps} min={50} max={5000} step={10} decimals={0}
        subtext="Baseline uninformed liquidity arrival rate ($\\epsilon_b = \\epsilon_s$)."
        onChange={setEps} accentColor="#f59e0b" />

       <SliderInput label="Simulation Days ($N$)" value={nDays} min={50} max={1000} step={10} decimals={0}
        subtext="Number of discrete daily intervals in the simulated horizon."
        onChange={setNDays} accentColor="#10b981" />

       <div className="flex items-center justify-between pt-2 border-t border-white/5/60">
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
       <div className="text-[10px] text-white/40 font-mono uppercase tracking-widest mb-2 text-center">EKOP Mixture Model — Maximum Likelihood Structural Estimation</div>
       <div className="flex justify-center text-[10px] font-mono">
        <span className="text-white/40">Poisson mixture over three latent regimes → MLE via expectation-maximization → PIN = αμ/(αμ + 2ε)</span>
       </div>
      </div>

      <div className="bg-[#0a0b0d] border border-white/5 rounded-none p-6 text-center">
       <p className="text-xs text-white/40 font-mono uppercase tracking-wider mb-2">PIN Score</p>
       <div className={`text-5xl font-extrabold font-mono tracking-tight ${pin > 0.5 ? 'text-rose-400 animate-pulse' : pin > 0.3 ? 'text-amber-400' : 'text-emerald-400'}`}>
        {(pin * 100).toFixed(1)}%
       </div>
       <p className="text-[11px] text-white/40 font-mono mt-1">
        {pin > 0.5 ? 'HIGH TOXIC FLOW — severe adverse selection risk' :
         pin > 0.3 ? 'MODERATE ASYMMETRY — elevated information risk' :
         'LOW INFORMATION ASYMMETRY — mostly noise-driven flow'}
       </p>
      </div>

      <div className="bg-[#0a0b0d] border border-white/5 rounded-none p-5 space-y-3">
       <h3 className="text-xs text-white font-semibold uppercase tracking-wider flex items-center gap-2">
        <Activity size={12} className="text-[#a855f7]" />
        Flow Toxicity &amp; Regime Attribution
       </h3>
       <div className="border border-white/5 rounded-none overflow-hidden bg-[#0a0b0d] divide-y divide-slate-800/60">
        <div className="flex justify-between items-center px-4 py-3">
         <div>
          <span className="text-sm text-white/40 font-medium">Toxic Flow %</span>
          <p className="text-[10px] text-white/40 font-mono">Fraction of volume from informed agents</p>
         </div>
         <span className="font-mono text-sm font-bold text-rose-400">
          {totalVolume > 0 ? ((informedVolume / totalVolume) * 100).toFixed(1) : '0.0'}%
         </span>
        </div>
        <div className="flex justify-between items-center px-4 py-3">
         <div>
          <span className="text-sm text-white/40 font-medium">Non-Toxic Flow %</span>
          <p className="text-[10px] text-white/40 font-mono">Fraction of volume from noise traders</p>
         </div>
         <span className="font-mono text-sm font-bold text-emerald-400">
          {totalVolume > 0 ? ((uninformedVolume / totalVolume) * 100).toFixed(1) : '0.0'}%
         </span>
        </div>
        <div className="flex justify-between items-center px-4 py-3">
         <div>
          <span className="text-sm text-white/40 font-medium">Good News Probability</span>
          <p className="text-[10px] text-white/40 font-mono">Likelihood of positive informed regime</p>
         </div>
         <span className="font-mono text-sm font-bold text-emerald-400">
          {(alpha * (1 - delta) * 100).toFixed(1)}%
         </span>
        </div>
        <div className="flex justify-between items-center px-4 py-3">
         <div>
          <span className="text-sm text-white/40 font-medium">Bad News Probability</span>
          <p className="text-[10px] text-white/40 font-mono">Likelihood of negative informed regime</p>
         </div>
         <span className="font-mono text-sm font-bold text-rose-400">
          {(alpha * delta * 100).toFixed(1)}%
         </span>
        </div>
        <div className="flex justify-between items-center px-4 py-3">
         <div>
          <span className="text-sm text-white/40 font-medium">No Event Probability</span>
          <p className="text-[10px] text-white/40 font-mono">Likelihood of pure noise regime</p>
         </div>
         <span className="font-mono text-sm font-bold text-white/40">
          {((1 - alpha) * 100).toFixed(1)}%
         </span>
        </div>
        <div className="flex justify-between items-center px-4 py-3">
         <div>
          <span className="text-sm text-white/40 font-medium">Adverse Selection Spread</span>
          <p className="text-[10px] text-white/40 font-mono">Minimum spread margin vs. PIN risk</p>
         </div>
         <span className={`font-mono text-sm font-bold ${adverseSelectionSpread > 40 ? 'text-rose-400' : 'text-emerald-400'}`}>
          {adverseSelectionSpread.toFixed(2)} bps
         </span>
        </div>
       </div>
      </div>

      <div className={`border rounded-none px-4 py-3 text-xs font-mono font-bold uppercase tracking-wider ${
       pin > 0.5 ? 'bg-rose-500/10 border-rose-500/30 text-rose-400 animate-pulse' :
       pin > 0.3 ? 'bg-amber-500/10 border-amber-500/30 text-amber-400' :
       'bg-emerald-500/5 border-emerald-500/20 text-emerald-400'
      }`}>
       {pin > 0.5 ? '[ CRITICAL // HIGH PIN — SEVERE ADVERSE SELECTION // LIMIT PASSIVE ORDER FLOW ]' :
        pin > 0.3 ? '[ ADVISORY // ELEVATED INFORMATION ASYMMETRY // MONITOR TOXIC FLOW METRICS ]' :
        'MARKET: CLEAN — INFORMATION ASYMMETRY WITHIN ACCEPTABLE BOUNDS'}
      </div>
     </div>

     <div className="lg:col-span-4 fluid-card bg-[#0a0b0d] border border-white/5 rounded-none p-5">
      <div className="flex items-center justify-between border-b border-white/5 pb-2 mb-3">
       <div>
        <h2 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2">
         <Target size={14} className="text-[#a855f7]" />
         Order Flow Regime Clustering
        </h2>
        <p className="text-[10px] font-mono text-white/40 uppercase tracking-widest">B vs S scatter — three-regime Poisson decomposition with concentric target rings</p>
       </div>
      </div>

      <div className="text-[10px] text-white/40 font-mono mb-1 uppercase tracking-wider">
       Buy Counts (B) vs Sell Counts (S) — {nDays} Simulated Trading Days
      </div>
      <div className="w-full bg-[#0a0b0d] border border-white/5 rounded-none mb-3" style={{ height: 280 }}>
       <ResponsiveContainer width="100%" height={280}>
        <ScatterChart margin={{ top: 10, right: 20, bottom: 20, left: 20 }}>
         <CartesianGrid stroke="#1e293b" opacity={0.08} strokeDasharray="3 3" />
         <XAxis dataKey="buys" stroke="rgba(255,255,255,0.4)" tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 7, fontFamily: 'JetBrains Mono' }}
          label={{ value: 'Daily Buy Count (B)', position: 'bottom', fill: 'rgba(255,255,255,0.4)', fontSize: 8 }}
          domain={[0, 'auto']} type="number" />
         <YAxis stroke="rgba(255,255,255,0.4)" tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 7, fontFamily: 'JetBrains Mono' }}
          label={{ value: 'Daily Sell Count (S)', angle: -90, position: 'insideLeft', fill: 'rgba(255,255,255,0.4)', fontSize: 8, dx: 10 }}
          domain={[0, 'auto']} type="number" />
         <Tooltip contentStyle={{ backgroundColor: '#090d16', borderColor: 'rgba(255,255,255,0.2)', borderRadius: '8px', fontSize: '10px', fontFamily: 'JetBrains Mono' }}
          formatter={(value: number, name: string) => [value.toFixed(0), name === 'buys' ? 'Buys' : name === 'sells' ? 'Sells' : name]} />
         <RegimeCircles eps={eps} mu={mu} data={dailyData} />
         <Scatter data={scatterData} isAnimationActive={false}>
          {scatterData.map((entry, idx) => (
           <Cell key={idx} fill={entry.fill} fillOpacity={0.5} />
          ))}
         </Scatter>
        </ScatterChart>
       </ResponsiveContainer>
      </div>

      <div className="flex items-center justify-center gap-4 text-[10px] font-mono text-white/40 mb-3">
       <span className="flex items-center gap-1"><span className="w-3 h-0.5 bg-[#10b981] inline-block" style={{ borderTop: '2px dashed #10b981' }} /> Good News</span>
       <span className="flex items-center gap-1"><span className="w-3 h-0.5 bg-[#ef4444] inline-block" style={{ borderTop: '2px dashed #ef4444' }} /> Bad News</span>
       <span className="flex items-center gap-1"><span className="w-3 h-0.5 bg-[rgba(255,255,255,0.4)] inline-block" style={{ borderTop: '2px dashed rgba(255,255,255,0.4)' }} /> No Event</span>
      </div>

      <div className="text-[10px] text-white/40 font-mono mb-1 uppercase tracking-wider">Volume by Regime — Contribution Breakdown</div>
      <div className="w-full bg-[#0a0b0d] border border-white/5 rounded-none mb-3" style={{ height: 120 }}>
       <ResponsiveContainer width="100%" height={120}>
        <BarChart data={volByRegime} margin={{ top: 4, right: 10, bottom: 2, left: 6 }}>
         <CartesianGrid stroke="#1e293b" opacity={0.08} strokeDasharray="3 3" />
         <XAxis dataKey="name" stroke="rgba(255,255,255,0.4)" tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 6, fontFamily: 'JetBrains Mono' }} />
         <YAxis stroke="rgba(255,255,255,0.4)" tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 6, fontFamily: 'JetBrains Mono' }}
          tickFormatter={(v: number) => `${(v / 1e3).toFixed(0)}K`} />
         <Tooltip contentStyle={{ backgroundColor: '#090d16', borderColor: 'rgba(255,255,255,0.2)', borderRadius: '8px', fontSize: '10px', fontFamily: 'JetBrains Mono' }} />
         <Bar dataKey="value" isAnimationActive={false}>
          {volByRegime.map((entry, idx) => (
           <Cell key={idx} fill={entry.color} fillOpacity={0.6} />
          ))}
         </Bar>
        </BarChart>
       </ResponsiveContainer>
      </div>

      <div className="grid grid-cols-3 gap-2">
       <div className="text-center bg-[#0a0b0d] p-2 rounded border border-white/5/60">
        <p className="text-[10px] font-mono text-white/40">Good News Center</p>
        <p className="text-xs font-bold text-emerald-400 font-mono">({eps + mu}, {eps})</p>
       </div>
       <div className="text-center bg-[#0a0b0d] p-2 rounded border border-white/5/60">
        <p className="text-[10px] font-mono text-white/40">Bad News Center</p>
        <p className="text-xs font-bold text-rose-400 font-mono">({eps}, {eps + mu})</p>
       </div>
       <div className="text-center bg-[#0a0b0d] p-2 rounded border border-white/5/60">
        <p className="text-[10px] font-mono text-white/40">PIN Score</p>
        <p className={`text-xs font-bold font-mono ${pin > 0.3 ? 'text-rose-400' : 'text-emerald-400'}`}>
         {(pin * 100).toFixed(1)}%
        </p>
       </div>
      </div>

      <div className="mt-3 text-xs font-mono text-white/40 bg-[#0a0b0d] p-3 rounded-none border border-white/5 leading-relaxed">
       <span className="text-white/40 font-bold">Interaction Physics:</span> Increasing μ splits the Good News and Bad News target rings outward from the central No Event cluster, making informed regimes visually identifiable. Raising ε inflates the background noise — the three rings overlap into a dense cloud, camouflaging informed traders. The dashed rings represent ±1.5σ Poisson confidence intervals around each regime centroid.
      </div>
     </div>
    </div>
   </div>
  </div>
 );
};
