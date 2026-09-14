import React, { useState, useMemo, useEffect, useCallback } from 'react';
import { useAssetClassPreselect } from '../hooks/useAssetClassPreselect';
import { ArrowLeft, TrendingUp, BarChart3, Cpu, GitFork, Gauge, Activity, DollarSign, Layers, Target } from 'lucide-react';
import { AreaChart, Area, XAxis, YAxis, Tooltip, CartesianGrid, ResponsiveContainer, ComposedChart, Line, BarChart, Bar, Legend, ReferenceLine, Scatter } from 'recharts';
import { BlockMath } from './math/MathRenderer';
import { InstrumentPicker } from './InstrumentPicker';
import type { InstrumentSnapshot } from '../lib/api';
import type { DataMode } from '../types/marketData';
import { useCandleData } from '../hooks/useCandleData';
import { useModelData } from '../hooks/useModelData';
import { candlesToVolatility, candlesToReturns } from '../lib/dataAdapters';

type BenchmarkType = 'VWAP' | 'TWAP' | 'Arrival';
type RiskBucket = 'Large Cap' | 'Mid Cap' | 'Small Cap' | 'Illiquid';

const VENUE_COLORS: Record<string, string> = {
 'NYSE': '#3b82f6',
 'NASDAQ': '#10b981',
 'ARCA': '#f59e0b',
 'DARK_POOL': '#8b5cf6',
 'BATS': '#ef4444',
 'EDGX': '#06b6d4',
};

const BUCKET_PARAMS: Record<RiskBucket, { alpha: number; beta: number; spread: number }> = {
 'Large Cap': { alpha: 0.12, beta: 0.45, spread: 0.0003 },
 'Mid Cap': { alpha: 0.25, beta: 0.55, spread: 0.0008 },
 'Small Cap': { alpha: 0.45, beta: 0.65, spread: 0.0020 },
 'Illiquid': { alpha: 0.75, beta: 0.78, spread: 0.0050 },
};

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
     onChange={e => { const v = parseFloat(e.target.value.replace(/[$,%,K,M]/g, '')); if (!isNaN(v) && v >= min && v <= max) onChange(v); }}
     className="w-[80px] bg-[#0a0b0d] border border-white/5 rounded text-sm font-mono text-right px-2 py-1.5 outline-none focus:border-cyan-400/50 transition-colors"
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

const VENUES = ['NYSE', 'NASDAQ', 'ARCA', 'DARK_POOL', 'BATS', 'EDGX'] as const;

function seededRandom(seed: number): () => number {
 let s = seed;
 return () => {
  s = (s * 9301 + 49297) % 233280;
  return s / 233280;
 };
}

function generateMarketTape(
 steps: number, sigma: number, T: number, benchmark: number, seed: number
): { prices: number[]; volumes: number[]; midPrices: number[]; cumulativeVol: number[] } {
 const rng = seededRandom(seed);
 const prices: number[] = [benchmark];
 const vols: number[] = [];
 const dt = T / steps;
 for (let i = 1; i <= steps; i++) {
  const shock = sigma * (rng() - 0.5) * Math.sqrt(dt / 60);
  prices.push(+(prices[i - 1] * (1 + shock)).toFixed(4));
 }
 let cumVol = 0;
 const cumVols: number[] = [];
 for (let i = 0; i < steps; i++) {
  const p = i / (steps - 1);
  const volFactor = 0.5 * Math.exp(-Math.pow((p - 0.0) * 5, 2)) + 0.7 * Math.exp(-Math.pow((p - 0.5) * 2.5, 2)) + 0.8 * Math.exp(-Math.pow((p - 1.0) * 5, 2));
  const v = volFactor * 2500 * (0.8 + 0.4 * rng());
  vols.push(Math.round(v));
  cumVol += vols[i];
  cumVols.push(cumVol);
 }
 return { prices, volumes: vols, midPrices: prices, cumulativeVol: cumVols };
}

interface FillRecord {
 t: number; shares: number; price: number; venue: string; cost: number;
 postTradeMove: number; isOutlier: boolean;
}

interface TCAOutput {
 fills: FillRecord[];
 marketPrices: number[];
 marketVolumes: number[];
 benchmarkValue: number;
 benchmarkType: BenchmarkType;
 avgExecPrice: number;
 totalAlphaBps: number;
 totalAlphaDollars: number;
 valueAdded: number;
 timingCost: number;
 liquidityCost: number;
 adv: number;
 volatility: number;
 participationRate: number;
 orderSize: number;
 expectedImpact: number;
 isBuy: boolean;
 chartData: { t: number; marketPrice: number; benchmark: number; execPrice: number | null; cumFills: number }[];
 histogramData: { t: number; shares: number; venue: string; fillPrice: number }[];
 adverseSelection: number;
 outlierPct: number;
}

function computeTCAEngine(
 benchmarkType: BenchmarkType,
 participationRate: number,
 riskBucket: RiskBucket,
 volatility: number,
 adv: number,
 spread: number,
 orderSize: number,
 isBuy: boolean,
 seed: number,
): TCAOutput {
 const steps = 78;
 const T = 390;
 const { prices, volumes, cumulativeVol } = generateMarketTape(steps, volatility, T, 100, seed);
 const bucket = BUCKET_PARAMS[riskBucket];
 const actualSpread = spread > 0 ? spread : bucket.spread;
 const totalMarketVol = cumulativeVol[cumulativeVol.length - 1];
 const targetExecVol = totalMarketVol * (participationRate / 100);
 const actualOrderSize = Math.min(orderSize, Math.round(targetExecVol));
 const avgPrice = prices.reduce((a, b) => a + b, 0) / prices.length;

 const expectedImpact = bucket.alpha * volatility * Math.pow(actualOrderSize / Math.max(adv, 1), bucket.beta) + actualSpread / 2;

 let cumExecuted = 0;
 const fills: FillRecord[] = [];
 const rng = seededRandom(seed + 1);

 for (let i = 1; i < steps; i++) {
  if (cumExecuted >= actualOrderSize) break;
  const sliceTarget = (volumes[i] / totalMarketVol) * actualOrderSize;
  const marketVolSlice = volumes[i];
  const maxSlice = Math.round(marketVolSlice * (participationRate / 100));
  const sliceSize = Math.max(1, Math.min(Math.round(sliceTarget * (0.7 + 0.6 * rng())), maxSlice, actualOrderSize - cumExecuted));
  if (sliceSize <= 0) continue;

  const slippage = (rng() - 0.5) * 2 * actualSpread * prices[i];
  const fillPrice = isBuy
   ? prices[i] + Math.abs(slippage) + prices[i] * expectedImpact * 0.3 * rng()
   : prices[i] - Math.abs(slippage) - prices[i] * expectedImpact * 0.3 * rng();

  const venue = VENUES[Math.floor(rng() * VENUES.length)];
  const refPrice = benchmarkType === 'Arrival' ? prices[0] : avgPrice;
  const baseCost = isBuy ? (fillPrice - refPrice) : (refPrice - fillPrice);
  const cost = baseCost / refPrice * 10000;

  const postTradeLookahead = Math.min(i + 5, steps - 1);
  const postTradeMove = prices[postTradeLookahead] - prices[i];
  const adverseMove = isBuy ? -postTradeMove : postTradeMove;

  fills.push({
   t: i * (T / steps),
   shares: sliceSize,
   price: fillPrice,
   venue,
   cost: +cost.toFixed(2),
   postTradeMove: +adverseMove.toFixed(4),
   isOutlier: false,
  });
  cumExecuted += sliceSize;
 }

 const costs = fills.map(f => f.cost);
 const mean = costs.reduce((a, b) => a + b, 0) / costs.length;
 const std = Math.sqrt(costs.reduce((s, c) => s + (c - mean) ** 2, 0) / costs.length);
 const outlierThreshold = 2;
 fills.forEach(f => { f.isOutlier = Math.abs(f.cost - mean) / (std || 1) > outlierThreshold; });

 const weightedFillPrice = fills.reduce((s, f) => s + f.shares * f.price, 0) / fills.reduce((s, f) => s + f.shares, 0);

 let benchmarkValue: number;
 if (benchmarkType === 'VWAP') {
  const volTimesPrice = prices.reduce((s, p, i) => s + p * volumes[Math.min(i, volumes.length - 1)], 0);
  benchmarkValue = volTimesPrice / totalMarketVol;
 } else if (benchmarkType === 'TWAP') {
  benchmarkValue = avgPrice;
 } else {
  benchmarkValue = prices[0];
 }

 const side = isBuy ? 1 : -1;
 const totalAlphaBps = side * ((weightedFillPrice - benchmarkValue) / benchmarkValue) * 10000;
 const totalAlphaDollars = totalAlphaBps / 10000 * benchmarkValue * actualOrderSize;

 const passiveExecPrice = isBuy
  ? prices.reduce((s, p, i) => s + p * volumes[Math.min(i, volumes.length - 1)], 0) / totalMarketVol
  : avgPrice;
 const passiveCost = side * ((passiveExecPrice - benchmarkValue) / benchmarkValue) * 10000;
 const valueAdded = totalAlphaBps - passiveCost;

 const drift = prices[prices.length - 1] - prices[0];
 const driftCost = side * (drift / prices[0]) * 10000;
 const timingCost = driftCost * (cumExecuted / totalMarketVol);
 const liquidityCost = totalAlphaBps - timingCost;

 const adverseFills = fills.filter(f => f.postTradeMove > 0);
 const adverseSelection = adverseFills.length > 0
  ? adverseFills.reduce((s, f) => s + f.postTradeMove, 0) / adverseFills.length
  : 0;

 const outlierPct = fills.filter(f => f.isOutlier).length / fills.length * 100;

 const chartData: TCAOutput['chartData'] = [];
 let cumFills = 0;
 let cumCost = 0;
 let cumShares = 0;

 for (let i = 0; i < steps; i++) {
  const t = i * (T / steps);
  const fillSlice = fills.filter(f => Math.abs(f.t - t) < (T / steps) / 2);
  if (fillSlice.length > 0) {
   cumFills += fillSlice.reduce((s, f) => s + f.shares, 0);
   cumCost += fillSlice.reduce((s, f) => s + f.shares * f.price, 0);
   cumShares += fillSlice.reduce((s, f) => s + f.shares, 0);
  }
  const benchAtT = benchmarkType === 'VWAP'
   ? (cumulativeVol[i] > 0 ? prices.slice(0, i + 1).reduce((s, p, j) => s + p * volumes[Math.min(j, volumes.length - 1)], 0) / cumulativeVol[i] : 0)
   : benchmarkType === 'TWAP'
   ? prices.slice(0, i + 1).reduce((s, p) => s + p, 0) / (i + 1)
   : prices[0];

  chartData.push({
   t: +t.toFixed(0),
   marketPrice: prices[i] || 0,
   benchmark: +benchAtT.toFixed(4),
   execPrice: cumShares > 0 ? +(cumCost / cumShares).toFixed(4) : null,
   cumFills: cumFills,
  });
 }

 const histogramData: TCAOutput['histogramData'] = fills.map(f => ({
  t: f.t,
  shares: f.shares,
  venue: f.venue,
  fillPrice: f.price,
 }));

 return {
  fills,
  marketPrices: prices,
  marketVolumes: volumes,
  benchmarkValue: +benchmarkValue.toFixed(4),
  benchmarkType,
  avgExecPrice: +weightedFillPrice.toFixed(4),
  totalAlphaBps: +totalAlphaBps.toFixed(2),
  totalAlphaDollars: +totalAlphaDollars.toFixed(2),
  valueAdded: +valueAdded.toFixed(2),
  timingCost: +timingCost.toFixed(2),
  liquidityCost: +liquidityCost.toFixed(2),
  adv: Math.round(adv),
  volatility,
  participationRate,
  orderSize: actualOrderSize,
  expectedImpact: +expectedImpact.toFixed(6),
  isBuy,
  chartData,
  histogramData,
  adverseSelection: +adverseSelection.toFixed(6),
  outlierPct: +outlierPct.toFixed(1),
 };
}

export const TCAWorkspace: React.FC<{ onBack?: () => void }> = ({ onBack }) => {
 const [benchmarkType, setBenchmarkType] = useState<BenchmarkType>('VWAP');
 const [participationRate, setParticipationRate] = useState(15);
 const [riskBucket, setRiskBucket] = useState<RiskBucket>('Large Cap');
 const [volatility, setVolatility] = useState(0.015);
 const [adv, setAdv] = useState(5000000);
 const [spread, setSpread] = useState(0.0005);
 const [orderSize, setOrderSize] = useState(250000);
 const [isBuy, setIsBuy] = useState(true);
 const [latencyMs, setLatencyMs] = useState(0);
 const [dataMode, setDataMode] = useState<DataMode>('synthetic');
 const [symbol, setSymbol] = useState('');
  useAssetClassPreselect(setSymbol);

 const seed = 42;

 const engineResult = useMemo(() => {
  const t0 = performance.now();
  const result = computeTCAEngine(benchmarkType, participationRate, riskBucket, volatility, adv, spread, orderSize, isBuy, seed);
  const t1 = performance.now();
  setLatencyMs(Math.round((t1 - t0) * 10) / 10);
  return result;
 }, [benchmarkType, participationRate, riskBucket, volatility, adv, spread, orderSize, isBuy, seed]);

  const handleSnapshotReady = useCallback((snapshot: InstrumentSnapshot) => {
    setDataMode('live');
  }, []);

  const { data: candles, loading: candlesLoading } = useCandleData(symbol, { enabled: dataMode === 'live' });
 const { liveParams } = useModelData('TCA', symbol, dataMode === 'live');

 useEffect(() => {
  if (dataMode === 'live') {
   if (liveParams.returns != null) { /* set returns state */ }
   if (liveParams.volumes != null) { /* set volumes state */ }
   if (liveParams.prices != null) { /* set prices state */ }
  }
 }, [dataMode, liveParams]);

 const venueShareData = useMemo(() => {
  const counts: Record<string, number> = {};
  engineResult.fills.forEach(f => { counts[f.venue] = (counts[f.venue] || 0) + f.shares; });
  return Object.entries(counts).map(([v, s]) => ({ venue: v, shares: s }));
 }, [engineResult.fills]);

 const venueColorKeys = Object.keys(VENUE_COLORS);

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
      TCA
     </div>
      <div>
       <h1 className="text-xl font-bold text-white tracking-tight">Transaction Cost Analysis</h1>
       <p className="text-sm text-white/40">Multi-benchmark post-trade TCA with pre-trade impact estimation</p>
      </div>
      <div className="ml-auto">
        <InstrumentPicker symbol={symbol} onSymbolChange={setSymbol} loading={candlesLoading} onSnapshotReady={handleSnapshotReady} />
      </div>
      <div className="ml-auto hidden sm:flex items-center gap-3">
      <div className="flex items-center gap-1.5 text-xs font-mono text-white/40 bg-[#0a0b0d]/60 px-3 py-1.5 rounded-none border border-white/5">
       <Cpu size={12} className="text-cyan-400" />
       <span className="text-emerald-400">TCA ENGINE ACTIVE</span>
       <span className="text-white/40 mx-1">|</span>
       <span className="text-white/40">{engineResult.fills.length} fills</span>
      </div>
      <div className="flex items-center gap-1.5 text-xs font-mono text-white/40 bg-[#0a0b0d]/60 px-3 py-1.5 rounded-none border border-white/5">
       <Gauge size={12} className="text-cyan-400" />
       <span className="text-cyan-400">{latencyMs}ms</span>
      </div>
     </div>
    </div>

     {/* PILLAR 1 — GOVERNING EQUATION FRAME (CAPM BLUEPRINT) */}
     <div className="w-full flex flex-col justify-center items-center py-6 border-b border-t border-white/5 bg-[#0a0b0d] mb-6">
      <span className="text-[10px] tracking-[0.2em] uppercase text-zinc-500 mb-3">
       Governing Equation — Framework Core
      </span>
      <div className="latex-scroll-container flex flex-wrap items-center justify-center gap-x-6 gap-y-2 px-4">
        <div className="pillar1-classic-typeset"><BlockMath math="\bar{P} = \frac{\sum_{i=1}^{N} q_i p_i}{\sum_{i=1}^{N} q_i}" /></div>
        <div className="pillar1-classic-typeset"><BlockMath math="C_{\text{BM}} = \text{Side} \times \left( \frac{\bar{P} - P_{\text{BM}}}{P_{\text{BM}}} \right) \times 10{,}000" /></div>
        <div className="pillar1-classic-typeset"><BlockMath math={`
\\begin{aligned}
P_{\\text{VWAP}} &= \\frac{\\sum_{k} V_k P_k}{\\sum_{k} V_k} \\\\
P_{\\text{TWAP}} &= \\frac{1}{M}\\sum_{m=1}^{M} P_m
\\end{aligned}
`} /></div>
       </div>
       <div className="latex-scroll-container flex flex-wrap items-center justify-center gap-x-6 gap-y-2 mt-3 pt-3 border-t border-white/5 px-4">
        <div className="pillar1-classic-typeset"><BlockMath math="I_{\text{Expected}} = \alpha \cdot \sigma_{\text{Daily}} \cdot \left( \frac{X}{\text{ADV}} \right)^\beta + \frac{\text{Spread}_0}{2}" /></div>
      </div>
      <div className="mt-3 flex items-center justify-center gap-3 sm:gap-6 text-xs text-white/40 font-mono leading-relaxed flex-wrap">
       <span>P̄: Volume-weighted avg execution price</span>
       <span>C_BM: Benchmark-relative cost in basis points</span>
       <span>Side = +1 Buy, −1 Sell</span>
       <span>I_Expected: Pre-trade power-law impact estimate</span>
       <span>α, β: Microstructure regression coefficients</span>
      </div>
     </div>

     <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 w-full max-w-full">

     {/* PILLAR 2: INPUT PARAMETERS (LEFT) */}
     <div className="lg:col-span-4 fluid-card bg-[#0a0b0d] border border-white/5 rounded-none p-5 space-y-4">
      <div className="text-xs text-white font-semibold uppercase tracking-wider flex items-center gap-2">
       <GitFork size={14} className="text-cyan-400" />
       TCA ENGINE CONFIGURATION
      </div>
      <div className="space-y-4">
       <h3 className="text-[11px] font-mono font-bold uppercase tracking-wider text-white/40 border-l-2 border-cyan-400 pl-2">
        Order Profile
       </h3>
       <div className="flex gap-2">
        <button onClick={() => setIsBuy(true)}
         className={`flex-1 text-xs font-mono font-bold py-2 rounded-none border transition-all ${isBuy ? 'bg-emerald-500/20 border-emerald-400 text-emerald-400' : 'bg-[#0a0b0d] border-white/5 text-white/40'}`}>
         BUY
        </button>
        <button onClick={() => setIsBuy(false)}
         className={`flex-1 text-xs font-mono font-bold py-2 rounded-none border transition-all ${!isBuy ? 'bg-amber-500/20 border-amber-400 text-amber-400' : 'bg-[#0a0b0d] border-white/5 text-white/40'}`}>
         SELL
        </button>
       </div>
       <SliderInput label="Order Size (X)" value={orderSize} min={10000} max={5000000} step={10000} decimals={0}
        subtext="Parent order block size in shares."
        formatValue={v => v >= 1000000 ? `${(v / 1000000).toFixed(1)}M` : `${(v / 1000).toFixed(0)}K`}
        onChange={setOrderSize} accentColor="#10b981" />

       <SliderInput label="Participation Rate Cap" value={participationRate} min={1} max={50} step={1} decimals={0}
        subtext="Max % of market volume the order may consume."
        formatValue={v => `${v}%`}
        onChange={setParticipationRate} accentColor="#06b6d4" />

       <h3 className="text-[11px] font-mono font-bold uppercase tracking-wider text-white/40 border-l-2 border-cyan-400 pl-2 pt-3">
        Market Context
       </h3>

       <div>
        <label className="text-xs font-semibold text-white mb-1.5 block">Benchmark Type</label>
        <div className="flex gap-1.5">
         {(['VWAP', 'TWAP', 'Arrival'] as BenchmarkType[]).map(bt => (
          <button key={bt} onClick={() => setBenchmarkType(bt)}
           className={`flex-1 text-[11px] font-mono font-bold py-2 rounded-none border transition-all ${benchmarkType === bt ? 'bg-white/5 border-white/10 text-white/40' : 'bg-[#0a0b0d] border-white/5 text-white/40 hover:text-white'}`}>
           {bt}
          </button>
         ))}
        </div>
       </div>

       <SliderInput label="Daily Volatility (σ)" value={volatility} min={0.005} max={0.05} step={0.001} decimals={3}
        subtext="Historical daily price variance."
        formatValue={v => `${(v * 100).toFixed(1)}%`}
        onChange={setVolatility} accentColor="#3b82f6" />

       <SliderInput label="Avg Daily Volume (ADV)" value={adv} min={500000} max={50000000} step={500000} decimals={0}
        subtext="Average liquidity depth."
        formatValue={v => v >= 1000000 ? `${(v / 1000000).toFixed(1)}M` : `${(v / 1000).toFixed(0)}K`}
        onChange={setAdv} accentColor="#f59e0b" /> 

       <SliderInput label="Bid-Ask Spread" value={spread * 10000} min={0.5} max={50} step={0.5} decimals={1}
        subtext="Representative spread in basis points."
        formatValue={v => `${v.toFixed(1)} bps`}
        onChange={v => setSpread(v / 10000)} accentColor="#ef4444" />

       <div>
        <label className="text-xs font-semibold text-white mb-1.5 block">Peer Risk Bucket</label>
        <div className="grid grid-cols-2 gap-1.5">
         {(['Large Cap', 'Mid Cap', 'Small Cap', 'Illiquid'] as RiskBucket[]).map(b => (
          <button key={b} onClick={() => setRiskBucket(b)}
           className={`text-[10px] font-mono font-bold py-1.5 px-2 rounded-none border transition-all ${riskBucket === b ? 'bg-white/5 border-white/10 text-emerald-400' : 'bg-[#0a0b0d] border-white/5 text-white/40 hover:text-white'}`}>
           {b}
          </button>
         ))}
        </div>
       </div>
      </div>
     </div>

      {/* ---- PILLAR 3: DETAILED OUTPUT MATRIX (CENTER) ---- */}
      <div className="lg:col-span-4 fluid-card bg-[#0a0b0d] border border-white/5 rounded-none p-5 flex flex-col gap-4">

       {/* A) Normalized Slippage Scoreboards */}
       <div>
        <div className="text-[11px] font-mono font-bold uppercase tracking-wider text-white/40 border-l-2 border-emerald-400/30 pl-2 mb-2.5">
         Normalized Slippage Scoreboards
        </div>
        <div className="bg-[#0a0b0d] border border-white/5 rounded-none p-3 text-center">
         <p className="text-[10px] font-mono text-white/40 uppercase tracking-widest mb-1">Total Alpha Leakage</p>
         <p className="text-3xl font-bold font-mono tracking-tight" style={{ color: '#10b981', textShadow: '0 0 20px rgba(222,255,154,0.3), 0 0 40px rgba(222,255,154,0.15)' }}>
          {engineResult.totalAlphaBps.toFixed(2)} bps
         </p>
         <div className="flex justify-center gap-6 mt-2 text-xs font-mono">
          <div>
           <p className="text-white/40">Dollar Cost</p>
           <p className="text-lg font-bold text-cyan-400">
            {Math.abs(engineResult.totalAlphaDollars) >= 1000 ? `$${(engineResult.totalAlphaDollars / 1000).toFixed(1)}K` : `$${engineResult.totalAlphaDollars.toFixed(2)}`}
           </p>
          </div>
          <div>
           <p className="text-white/40">Value Added (+/-)</p>
           <p className={`text-lg font-bold font-mono ${engineResult.valueAdded >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>{engineResult.valueAdded.toFixed(2)} bps</p>
          </div>
         </div>
        </div>
       </div>

       {/* B) Cost Attribution Matrix */}
       <div>
        <div className="text-[11px] font-mono font-bold uppercase tracking-wider text-white/40 border-l-2 border-amber-400 pl-2 mb-2.5">
         Cost Attribution Matrix
        </div>
        <div className="bg-[#0a0b0d] border border-white/5 rounded-none divide-y divide-white/5">
         <div className="flex items-center justify-between px-3 py-1.5">
          <span className="text-[10px] font-mono text-white/40">Market Timing Cost (Drift)</span>
          <span className="text-[11px] font-mono font-bold text-amber-400">{engineResult.timingCost.toFixed(2)} bps</span>
         </div>
         <div className="flex items-center justify-between px-3 py-1.5">
          <span className="text-[10px] font-mono text-white/40">Liquidity Premium (Impact)</span>
          <span className="text-[11px] font-mono font-bold text-cyan-400">{engineResult.liquidityCost.toFixed(2)} bps</span>
         </div>
         <div className="flex items-center justify-between px-3 py-1.5">
          <span className="text-[10px] font-mono text-white/40">Pre-Trade Expected Impact</span>
          <span className="text-[11px] font-mono font-bold text-white/70">{(engineResult.expectedImpact * 10000).toFixed(2)} bps</span>
         </div>
        </div>
       </div>

       {/* C) Micro-Venue & Toxic Flow Profile */}
       <div>
        <div className="text-[11px] font-mono font-bold uppercase tracking-wider text-white/40 border-l-2 border-rose-400 pl-2 mb-2.5">
         Venue &amp; Toxic Flow Profile
        </div>
        <div className="grid grid-cols-2 gap-1.5">
         <div className="bg-[#0a0b0d] border border-white/5 rounded-none p-2 text-center">
          <p className="text-[9px] font-mono text-white/40 uppercase tracking-wider">Adverse Selection</p>
          <p className="text-sm font-bold font-mono text-rose-400">${engineResult.adverseSelection.toFixed(4)}</p>
         </div>
         <div className="bg-[#0a0b0d] border border-white/5 rounded-none p-2 text-center">
          <p className="text-[9px] font-mono text-white/40 uppercase tracking-wider">Outlier Fills</p>
          <p className="text-sm font-bold font-mono text-cyan-400">{engineResult.outlierPct.toFixed(1)}%</p>
         </div>
        </div>
       </div>

       {/* D) Execution Sentinel */}
       <div>
        <div className="text-[11px] font-mono font-bold uppercase tracking-wider text-white/40 border-l-2 border-amber-400 pl-2 mb-2.5">
         Execution Sentinel
        </div>
        <div className="bg-[#0a0b0d] border border-white/5 rounded-none p-3 text-center">
         {engineResult.outlierPct > 20 || Math.abs(engineResult.totalAlphaBps) > 25 ? (
          <p className="text-xs font-mono font-bold text-rose-400" style={{ animation: 'tcaBlink 1s step-end infinite' }}>
           [ WARNING // EXECUTION QUALITY DEGRADED // HIGH OUTLIER CONCENTRATION // REVIEW ROUTING ]
          </p>
         ) : (
          <p className="text-xs font-mono font-bold text-emerald-400">
           EXECUTION QUALITY: VALIDATED
          </p>
         )}
        </div>
       </div>

       <style>{`@keyframes tcaBlink { 50% { opacity: 0; } }`}</style>
      </div>

     {/* PILLAR 4: LIVE OUTPUT ANIMATION (RIGHT) */}
     <div className="lg:col-span-4 fluid-card space-y-5">
      <div className="bg-[#0a0b0d] border border-white/5 rounded-none p-5">
       <div className="flex items-center justify-between border-b border-white/5 pb-2 mb-3">
        <div>
         <h2 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2">
          <TrendingUp size={14} className="text-cyan-400" />
          Intraday Benchmark Tracking
         </h2>
         <p className="text-[10px] font-mono text-white/40 uppercase tracking-widest">Market price, benchmark accumulation & cumulative exec price</p>
        </div>
       </div>

       <div className="w-full bg-[#0a0b0d] border border-white/5 rounded-none" style={{ height: 280 }}>
        <ResponsiveContainer width="100%" height={280}>
         <ComposedChart data={engineResult.chartData} margin={{ top: 12, right: 14, bottom: 8, left: 10 }}>
          <defs>
           <linearGradient id="priceArea" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#ffffff" stopOpacity={0.08} />
            <stop offset="100%" stopColor="#ffffff" stopOpacity={0.01} />
           </linearGradient>
           <linearGradient id="benchmarkArea" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#a855f7" stopOpacity={0.12} />
            <stop offset="100%" stopColor="#a855f7" stopOpacity={0.01} />
           </linearGradient>
          </defs>
          <CartesianGrid stroke="#1e293b" opacity={0.12} strokeDasharray="3 3" />
          <XAxis dataKey="t" stroke="rgba(255,255,255,0.4)" tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 8, fontFamily: 'JetBrains Mono' }}
           label={{ value: 'Time (minutes)', position: 'bottom', fill: 'rgba(255,255,255,0.4)', fontSize: 9 }} />
          <YAxis yAxisId="price" orientation="right" stroke="rgba(255,255,255,0.4)" tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 8, fontFamily: 'JetBrains Mono' }}
           tickFormatter={(v: number) => `$${v.toFixed(1)}`} domain={['auto', 'auto']} />
          <Tooltip contentStyle={{ backgroundColor: '#090d16', borderColor: 'rgba(255,255,255,0.2)', borderRadius: '0px', fontSize: '10px', fontFamily: 'JetBrains Mono' }} />
          <Legend wrapperStyle={{ fontSize: '9px', fontFamily: 'JetBrains Mono', color: 'rgba(255,255,255,0.4)' }} />

          <Area yAxisId="price" type="monotone" dataKey="marketPrice" stroke="#ffffff" strokeWidth={1.5} fill="url(#priceArea)" isAnimationActive={false} name="Market Price" dot={false} />
          <Line yAxisId="price" type="monotone" dataKey="benchmark" stroke="#a855f7" strokeWidth={2} strokeDasharray="6 3" isAnimationActive={false} name={`${engineResult.benchmarkType} Benchmark`} dot={false} />
          <Line yAxisId="price" type="stepAfter" dataKey="execPrice" stroke="#10b981" strokeWidth={2.5} isAnimationActive={false} name="Cumulative Exec Price" dot={false} connectNulls />
         </ComposedChart>
        </ResponsiveContainer>
       </div>

       <div className="mt-3 text-xs font-mono text-white/40 bg-[#0a0b0d] p-3 rounded-none border border-white/5 leading-relaxed">
        <span className="text-white/40 font-bold">Interaction Physics:</span> Switching to TWAP snaps the violet benchmark from a volume-sensitive curve into a linear diagonal. Lowering the Participation Rate flattens the green execution steps toward the mid-price, reducing temporary impact while the white price path expands its variance field.
       </div>
      </div>

      {/* Lower histogram: child-fill sizes color-coded by venue */}
      <div className="bg-[#0a0b0d] border border-white/5 rounded-none p-5">
       <h3 className="text-xs text-white font-semibold uppercase tracking-wider flex items-center gap-2 mb-3">
        <BarChart3 size={12} className="text-cyan-400" />
        Fill Execution Histogram — Size × Venue
       </h3>
       <div className="w-full bg-[#0a0b0d] border border-white/5 rounded-none" style={{ height: 160 }}>
        <ResponsiveContainer width="100%" height={160}>
         <BarChart data={engineResult.histogramData} margin={{ top: 8, right: 14, bottom: 8, left: 10 }}>
          <CartesianGrid stroke="#1e293b" opacity={0.08} strokeDasharray="3 3" />
          <XAxis dataKey="t" stroke="rgba(255,255,255,0.4)" tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 7, fontFamily: 'JetBrains Mono' }}
           tickFormatter={(v: number) => `${Math.round(v)}m`} />
          <YAxis stroke="rgba(255,255,255,0.4)" tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 7, fontFamily: 'JetBrains Mono' }}
           tickFormatter={(v: number) => `${(v / 1000).toFixed(0)}K`} />
          <Tooltip contentStyle={{ backgroundColor: '#090d16', borderColor: 'rgba(255,255,255,0.2)', borderRadius: '0px', fontSize: '10px', fontFamily: 'JetBrains Mono' }}
           formatter={(value: number, name: string) => [value.toLocaleString(), name]} />
          {VENUES.map(venue => (
           <Bar key={venue} dataKey={(d: { venue: string; shares: number }) => d.venue === venue ? d.shares : 0}
            stackId="venue" fill={VENUE_COLORS[venue]} stroke="none" isAnimationActive={false}
            name={venue} maxBarSize={12} />
          ))}
         </BarChart>
        </ResponsiveContainer>
       </div>
       <div className="mt-2 flex items-center justify-center gap-2.5 text-[9px] font-mono text-white/40 flex-wrap">
        {VENUES.map(v => (
         <span key={v} className="flex items-center gap-1">
          <span className="w-2 h-2 rounded-none inline-block" style={{ backgroundColor: VENUE_COLORS[v] }} />
          {v}
         </span>
        ))}
       </div>
      </div>
     </div>
    </div>
   </div>
  </div>
 );
};
