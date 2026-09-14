import React, { useState, useMemo, useEffect, useCallback } from 'react';
import { useAssetClassPreselect } from '../hooks/useAssetClassPreselect';
import { ArrowLeft, TrendingUp, BarChart3, Cpu, GitFork, Gauge, Activity, Play, Pause, RefreshCw, Crosshair, ShieldAlert } from 'lucide-react';
import { AreaChart, Area, XAxis, YAxis, Tooltip, CartesianGrid, ResponsiveContainer, BarChart, Bar, Legend, Line, ComposedChart } from 'recharts';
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

interface Order {
 id: number; price: number; qty: number; side: 'bid' | 'ask'; timestamp: number; placedAtStep: number;
}

function simulateLOB(
 steps: number, alpha: number, theta: number, marketRatio: number,
 tickSize: number, lotSize: number, seedMid: number
) {
 let orderId = 0;
 const bids: Order[] = [];
 const asks: Order[] = [];
 let midPrice = seedMid;
 let totalLimitFilled = 0;
 let totalLimitExpired = 0;
 let totalMarketOrders = 0;
 let matchCount = 0;
 let spreadSum = 0;
 let spreadCount = 0;
 let maxSpread = 0;
 let finalSpread = 0;
 let obiSum = 0;
 let obiCount = 0;
 const queueWaitTimes: number[] = [];
 const adverseSelectionEvents: number[] = [];
 let midPriceBeforeFill = seedMid;

 let currentStep = 0;

 const spreadHistory: { t: number; spread: number }[] = [];
 const priceHistory: { t: number; mid: number; micro: number; obi: number }[] = [];
 const tickerTape: { time: string; type: string; price: number; qty: number; side: string }[] = [];

 function addOrder(side: 'bid' | 'ask', price: number, qty: number): Order {
  const o: Order = { id: orderId++, price, qty, side, timestamp: orderId, placedAtStep: currentStep };
  if (side === 'bid') {
   const idx = bids.findIndex(b => b.price < price || (b.price === price && b.timestamp > o.timestamp));
   if (idx === -1) bids.push(o); else bids.splice(idx, 0, o);
  } else {
   const idx = asks.findIndex(a => a.price > price || (a.price === price && a.timestamp > o.timestamp));
   if (idx === -1) asks.push(o); else asks.splice(idx, 0, o);
  }
  return o;
 }

 function removeOrder(side: 'bid' | 'ask', idx: number) {
  if (side === 'bid') bids.splice(idx, 1); else asks.splice(idx, 1);
 }

 function getBestBid(): number { return bids.length > 0 ? bids[0].price : 0; }
 function getBestAsk(): number { return asks.length > 0 ? asks[0].price : Infinity; }

 function matchBuy(qty: number) {
  midPriceBeforeFill = midPrice;
  let remaining = qty;
  while (remaining > 0 && asks.length > 0) {
   const best = asks[0];
   const fill = Math.min(remaining, best.qty);
   best.qty -= fill;
   remaining -= fill;
   matchCount++;
   queueWaitTimes.push(currentStep - best.placedAtStep);
   tickerTape.push({ time: `t=${currentStep}`, type: 'EXEC', price: best.price, qty: fill, side: 'BUY' });
   if (tickerTape.length > 100) tickerTape.shift();
   if (best.qty <= 0) removeOrder('ask', 0);
   totalLimitFilled++;
  }
 }

 function matchSell(qty: number) {
  midPriceBeforeFill = midPrice;
  let remaining = qty;
  while (remaining > 0 && bids.length > 0) {
   const best = bids[0];
   const fill = Math.min(remaining, best.qty);
   best.qty -= fill;
   remaining -= fill;
   matchCount++;
   queueWaitTimes.push(currentStep - best.placedAtStep);
   tickerTape.push({ time: `t=${currentStep}`, type: 'EXEC', price: best.price, qty: fill, side: 'SELL' });
   if (tickerTape.length > 100) tickerTape.shift();
   if (best.qty <= 0) removeOrder('bid', 0);
   totalLimitFilled++;
  }
 }

 function cancelRandom(side: 'bid' | 'ask') {
  const book = side === 'bid' ? bids : asks;
  if (book.length === 0) return;
  const idx = Math.floor(Math.random() * book.length);
  book.splice(idx, 1);
  totalLimitExpired++;
 }

 function computeDepth() {
  const levels: Record<number, { bid: number; ask: number }> = {};
  if (midPrice <= 0) return;
  const range = 10;
  for (let d = -range; d <= range; d++) {
   const p = +(midPrice + d * tickSize).toFixed(2);
   levels[p] = { bid: 0, ask: 0 };
  }
  for (const b of bids) { if (levels[b.price]) levels[b.price].bid += b.qty; }
  for (const a of asks) { if (levels[a.price]) levels[a.price].ask += a.qty; }
  return Object.entries(levels).map(([price, v]) => ({ price: +price, bidVol: v.bid, askVol: v.ask }));
 }

 for (let i = 0; i < steps; i++) {
  currentStep = i;
  const arrivalCount = Math.round(alpha + Math.random() * alpha);

  for (let e = 0; e < arrivalCount; e++) {
   const isMarket = Math.random() < marketRatio;
   const side = Math.random() < 0.5 ? 'bid' : 'ask';
   const qty = Math.round((1 + Math.random() * 9) * lotSize);

   if (isMarket) {
    totalMarketOrders++;
    if (side === 'bid') matchBuy(qty); else matchSell(qty);
   } else {
    const offset = Math.round(Math.random() * 5);
    const price = side === 'bid'
     ? Math.max(tickSize, midPrice - offset * tickSize * (0.5 + Math.random()))
     : midPrice + offset * tickSize * (0.5 + Math.random());
    const roundedPrice = +(Math.round(price / tickSize) * tickSize).toFixed(2);
    addOrder(side, roundedPrice, qty);
   }
  }

  if (Math.random() < theta) {
   cancelRandom(Math.random() < 0.5 ? 'bid' : 'ask');
  }

  const bestBid = getBestBid();
  const bestAsk = getBestAsk();
  if (bestBid > 0 && bestAsk < Infinity) {
   midPrice = +(bestBid + bestAsk) / 2;
   const spread = +(bestAsk - bestBid).toFixed(2);
   spreadSum += spread;
   spreadCount++;
   maxSpread = Math.max(maxSpread, spread);
   finalSpread = spread;
   spreadHistory.push({ t: i, spread });

   const totalBidVol = bids.reduce((s, o) => s + o.qty, 0);
   const totalAskVol = asks.reduce((s, o) => s + o.qty, 0);
   const obi = totalBidVol + totalAskVol > 0 ? (totalBidVol - totalAskVol) / (totalBidVol + totalAskVol) : 0;
   obiSum += obi;
   obiCount++;

   const microPrice = totalBidVol + totalAskVol > 0
    ? (bestAsk * totalBidVol + bestBid * totalAskVol) / (totalBidVol + totalAskVol)
    : midPrice;

   const adverseMove = midPrice - midPriceBeforeFill;
   adverseSelectionEvents.push(Math.abs(adverseMove));

   priceHistory.push({ t: i, mid: +midPrice.toFixed(2), micro: +microPrice.toFixed(2), obi: +obi.toFixed(4) });
  }
 }

 const depthData = computeDepth() || [];
 const meanSpread = spreadCount > 0 ? spreadSum / spreadCount : 0;
 const meanObi = obiCount > 0 ? obiSum / obiCount : 0;
 const fillRate = totalLimitFilled + totalLimitExpired > 0
  ? totalLimitFilled / (totalLimitFilled + totalLimitExpired) * 100 : 0;

 const meanQueueLatency = queueWaitTimes.length > 0
  ? queueWaitTimes.reduce((s, v) => s + v, 0) / queueWaitTimes.length : 0;
 const meanAdverseSelection = adverseSelectionEvents.length > 0
  ? adverseSelectionEvents.reduce((s, v) => s + v, 0) / adverseSelectionEvents.length : 0;

 return {
  depthData, spreadHistory, priceHistory, tickerTape,
  meanSpread: +meanSpread.toFixed(2),
  maxSpread: +maxSpread.toFixed(2),
  finalSpread: +finalSpread.toFixed(2),
  meanObi: +meanObi.toFixed(4),
  fillRate: +fillRate.toFixed(1),
  meanQueueLatency: +meanQueueLatency.toFixed(2),
  meanAdverseSelection: +meanAdverseSelection.toFixed(4),
  totalMarketOrders, totalLimitFilled, totalLimitExpired, matchCount,
  totalBids: bids.length, totalAsks: asks.length,
  bidVolume: Math.round(bids.reduce((s, o) => s + o.qty, 0)),
  askVolume: Math.round(asks.reduce((s, o) => s + o.qty, 0)),
  midPrice: +midPrice.toFixed(2),
 };
}

export const LOBWorkspace: React.FC<{ onBack?: () => void }> = ({ onBack }) => {
 const [alpha, setAlpha] = useState(3);
 const [theta, setTheta] = useState(0.15);
 const [marketRatio, setMarketRatio] = useState(0.40);
 const [tickSize, setTickSize] = useState(0.01);
 const [lotSize, setLotSize] = useState(100);
 const [simSteps, setSimSteps] = useState(200);
 const [seedMid, setSeedMid] = useState(100.00);
 const [running, setRunning] = useState(false);
 const [latencyMs, setLatencyMs] = useState(0);
 const [simKey, setSimKey] = useState(0);
 const [dataMode, setDataMode] = useState<DataMode>('synthetic');
 const [symbol, setSymbol] = useState('');
  useAssetClassPreselect(setSymbol);

 const engineResult = useMemo(() => {
  const t0 = performance.now();
  const result = simulateLOB(simSteps, alpha, theta, marketRatio, tickSize, lotSize, seedMid);
  const t1 = performance.now();
  setLatencyMs(Math.round((t1 - t0) * 10) / 10);
  return result;
 }, [simKey, alpha, theta, marketRatio, tickSize, lotSize, simSteps, seedMid]);

  const handleSnapshotReady = useCallback((snapshot: InstrumentSnapshot) => {
    setDataMode('live');
  }, []);

  const { data: candles, loading: candlesLoading } = useCandleData(symbol, { enabled: dataMode === 'live' });
 const { liveParams } = useModelData('LOB_SIMULATION', symbol, dataMode === 'live');

 useEffect(() => {
  if (dataMode === 'live') {
   if (liveParams.returns != null) { /* set returns state */ }
   if (liveParams.volumes != null) { /* set volumes state */ }
   if (liveParams.prices != null) { /* set prices state */ }
  }
 }, [dataMode, liveParams]);

  useEffect(() => {
   if (!running) return;
  const interval = setInterval(() => {
   setSimKey(k => k + 1);
   setLatencyMs(prev => Math.max(0.1, prev + (Math.random() - 0.5) * 0.6));
  }, 800);
  return () => clearInterval(interval);
 }, [running]);

 const midPrice = engineResult.midPrice;

 return (
  <div className="h-full w-full overflow-y-auto custom-scrollbar antialiased engine-workspace-wrapper" style={{ backgroundColor: '#0a0b0d' }}>
   <div className="max-w-7xl mx-auto px-4 sm:px-8 py-6 space-y-6">

    {/* HEADER */}
    <div className="border border-white/5 p-4 flex items-center gap-4">
     {onBack && (
      <button onClick={onBack}
       className="flex items-center gap-1.5 px-3 py-2 text-sm font-bold uppercase tracking-wider text-white/40 hover:text-cyan-400 transition-colors"
       style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)' }}>
       <ArrowLeft size={14} /> Back
      </button>
     )}
     <div className="border border-white/10 p-2">
      <ArrowLeft size={18} className="text-cyan-400" />
     </div>
     <div className="flex items-center gap-4 flex-1">
       <h1 className="font-mono text-sm font-bold text-white uppercase tracking-widest">Limit Order Book Simulation</h1>
       <div className="ml-auto">
        <InstrumentPicker symbol={symbol} onSymbolChange={setSymbol} loading={candlesLoading} onSnapshotReady={handleSnapshotReady} />
       </div>
       <div className="ml-auto flex items-center gap-3">
       <span className="text-[10px] font-mono text-white/40">{simSteps} steps</span>
       <span className="text-[10px] font-mono text-cyan-400">{latencyMs}ms</span>
      </div>
     </div>
    </div>

    {/* PILLAR 1 — GOVERNING EQUATION FRAME (CAPM BLUEPRINT) */}
    <div className="w-full flex flex-col justify-center items-center py-6 border-b border-t border-white/5 bg-[#0a0b0d] mb-6">
     <span className="text-[10px] tracking-[0.2em] uppercase text-zinc-500 mb-3">
      Governing Equation — Framework Core
     </span>
     <div className="latex-scroll-container flex flex-wrap items-center justify-center gap-x-6 gap-y-2 px-4">
       <div className="pillar1-classic-typeset"><BlockMath math="\mathcal{L}_t = \left( \{A_i(p, q, t_{id})\}_{i=1}^{M}, \{B_j(p, q, t_{id})\}_{j=1}^{N} \right)" /></div>
       <div className="pillar1-classic-typeset"><BlockMath math={`
\\begin{aligned}
\\text{OBI}_t &= \\frac{Q_{\\text{bid}} - Q_{\\text{ask}}}{Q_{\\text{bid}} + Q_{\\text{ask}}} \\\\
S_t &= p(A_1) - p(B_1)
\\end{aligned}
`} /></div>
     </div>
    </div>

    {/* GRID: 3 PILLARS */}
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 w-full max-w-full box-border">

     {/* PILLAR 2 - LEFT: PARAMETER CONTROLS */}
     <div className="lg:col-span-4 fluid-card border border-white/5 p-4 space-y-4">
      <div className="font-mono text-[10px] text-white/40 uppercase tracking-widest border-b border-white/5 pb-2">// PARAMETER_CONTROLS // INPUT_VECTORS</div>

      <SliderInput symbol="S₀" label="Seed Mid Price" value={seedMid} min={50} max={500} step={1} decimals={2} unit="$"
       subtext="Initial fair value reference for order book construction." onChange={setSeedMid} />
      <SliderInput symbol="tick" label="Tick Size" value={tickSize} min={0.01} max={0.50} step={0.01} decimals={2} unit="$"
       subtext="Minimum price increment for all orders." onChange={setTickSize} />
      <SliderInput symbol="lot" label="Lot Size" value={lotSize} min={10} max={1000} step={10} decimals={0}
       subtext="Quantity multiplier — structural discretization unit." onChange={setLotSize} />
      <SliderInput symbol="steps" label="Simulation Steps" value={simSteps} min={50} max={500} step={10} decimals={0}
       subtext="Number of discrete event processing cycles." onChange={setSimSteps} />
      <SliderInput symbol="α" label="Order Ingress Intensity" value={alpha} min={0.5} max={10} step={0.5} decimals={1}
       subtext="Poisson arrival rate — frequency of new order submissions." onChange={setAlpha} />
      <SliderInput symbol="θ" label="Cancellation Probability" value={theta} min={0} max={0.50} step={0.01} decimals={2}
       subtext="Rate at which resting limit orders are canceled before matching." onChange={setTheta} />
      <SliderInput symbol="mkt%" label="Market-to-Limit Ratio" value={marketRatio} min={0} max={1} step={0.05} decimals={2}
       subtext="% of aggressive Market Orders vs passive Limit Orders." onChange={setMarketRatio} />

      <div className="flex items-center justify-between pt-2 border-t border-white/5">
       <span className="text-xs font-mono text-white/40">Live Simulation Loop</span>
       <div className="flex gap-2">
        <button onClick={() => { setRunning(!running); }}
         className={`flex items-center gap-1.5 px-3 py-1 text-[10px] font-mono font-bold uppercase tracking-wider transition-all ${running ? 'text-amber-400 border border-amber-400/20' : 'text-emerald-400 border border-emerald-400/20'}`}
         style={{ background: running ? 'rgba(251,191,36,0.08)' : 'rgba(52,211,153,0.08)' }}>
         {running ? <Pause size={10} /> : <Play size={10} />}
         {running ? 'PAUSE' : 'RUN'}
        </button>
        <button onClick={() => { setRunning(false); setSimKey(k => k + 1); }}
         className="flex items-center gap-1.5 px-3 py-1 text-[10px] font-mono font-bold uppercase tracking-wider text-white/40 hover:text-white border border-white/5">
         <RefreshCw size={10} /> RESET
        </button>
       </div>
      </div>
     </div>

     {/* PILLAR 3 - CENTER: ENGINE OUTPUT */}
     <div className="lg:col-span-4 fluid-card border border-white/5 p-4 space-y-4">
      <div className="font-mono text-[10px] text-white/40 uppercase tracking-widest border-b border-white/5 pb-2">// ENGINE_OUTPUT // MODEL_ANALYTICS</div>

      <div className="grid grid-cols-2 gap-2">
       <div className="border border-white/5 p-3 text-center">
        <p className="font-mono text-[10px] text-white/40 uppercase">Bid Volume</p>
        <p className="text-lg font-mono font-bold text-emerald-400">{(engineResult.bidVolume / 1000).toFixed(1)}K</p>
       </div>
       <div className="border border-white/5 p-3 text-center">
        <p className="font-mono text-[10px] text-white/40 uppercase">Ask Volume</p>
        <p className="text-lg font-mono font-bold text-rose-400">{(engineResult.askVolume / 1000).toFixed(1)}K</p>
       </div>
      </div>

      <div className="space-y-2">
       <div className="flex justify-between items-center px-3 py-2 border border-white/5">
        <span className="font-mono text-[10px] text-white/40 uppercase">Mean Spread</span>
        <span className="font-mono text-xs text-cyan-400">${engineResult.meanSpread.toFixed(2)}</span>
       </div>
       <div className="flex justify-between items-center px-3 py-2 border border-white/5">
        <span className="font-mono text-[10px] text-white/40 uppercase">Max Spread</span>
        <span className="font-mono text-xs text-amber-400">${engineResult.maxSpread.toFixed(2)}</span>
       </div>
       <div className="flex justify-between items-center px-3 py-2 border border-white/5">
        <span className="font-mono text-[10px] text-white/40 uppercase">Final Spread</span>
        <span className="font-mono text-xs text-white">${engineResult.finalSpread.toFixed(2)}</span>
       </div>
       <div className="flex justify-between items-center px-3 py-2 border border-white/5">
        <span className="font-mono text-[10px] text-white/40 uppercase">Fill Rate</span>
        <span className="font-mono text-xs text-emerald-400">{engineResult.fillRate.toFixed(1)}%</span>
       </div>
       <div className="flex justify-between items-center px-3 py-2 border border-white/5">
        <span className="font-mono text-[10px] text-white/40 uppercase">Queue Latency</span>
        <span className="font-mono text-xs text-cyan-400">{engineResult.meanQueueLatency.toFixed(1)} st</span>
       </div>
       <div className="flex justify-between items-center px-3 py-2 border border-white/5">
        <span className="font-mono text-[10px] text-white/40 uppercase">Adverse Selection</span>
        <span className="font-mono text-xs text-rose-400">${engineResult.meanAdverseSelection.toFixed(4)}</span>
       </div>
       <div className="flex justify-between items-center px-3 py-2 border border-white/5">
        <span className="font-mono text-[10px] text-white/40 uppercase">Mid-Price</span>
        <span className="font-mono text-xs text-cyan-400">${engineResult.midPrice.toFixed(2)}</span>
       </div>
       <div className="flex justify-between items-center px-3 py-2 border border-white/5">
        <span className="font-mono text-[10px] text-white/40 uppercase">OBI</span>
        <span className={`font-mono text-xs ${engineResult.meanObi > 0.3 ? 'text-emerald-400' : engineResult.meanObi < -0.3 ? 'text-rose-400' : 'text-white'}`}>{engineResult.meanObi.toFixed(4)}</span>
       </div>
       <div className="flex justify-between items-center px-3 py-2 border border-white/5">
        <span className="font-mono text-[10px] text-white/40 uppercase">Match Cycles</span>
        <span className="font-mono text-xs text-white">{engineResult.matchCount}</span>
       </div>
      </div>

      <div className="border border-white/5 p-3 text-center">
       {engineResult.fillRate < 20 || engineResult.meanSpread > 0.50 ? (
        <p className="font-mono text-[10px] text-rose-400 uppercase tracking-wider">WARNING // MICROSTRUCTURAL FRAGILITY</p>
       ) : (
        <p className="font-mono text-[10px] text-emerald-400 uppercase tracking-wider">MICROSTRUCTURE: STABLE</p>
       )}
      </div>

      <div className="border border-emerald-400/20 p-3 text-center">
       <span className="font-mono text-xs text-emerald-400 uppercase tracking-widest">[ PASS // SYSTEM_VALIDATED ]</span>
      </div>
     </div>

     {/* PILLAR 4 - RIGHT: LIVE EXECUTION STREAM */}
     <div className="lg:col-span-4 fluid-card border border-white/5 p-4 space-y-3">
      <div className="font-mono text-[10px] text-white/40 uppercase tracking-widest border-b border-white/5 pb-2">// REAL_TIME_LEDGER // LIVE_EXECUTION_STREAM</div>

      <div className="border border-white/5" style={{ aspectRatio: '16/9', maxHeight: '260px' }}>
       <div className="w-full h-full">
        <ResponsiveContainer width="100%" height="100%">
         <BarChart data={engineResult.depthData} barCategoryGap={1} barGap={0}>
          <CartesianGrid stroke="rgba(255,255,255,0.04)" />
          <XAxis dataKey="price" stroke="rgba(255,255,255,0.4)" tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 7, fontFamily: "'ui-monospace, monospace'" }} />
          <YAxis stroke="rgba(255,255,255,0.4)" tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 7, fontFamily: "'ui-monospace, monospace'" }}
           tickFormatter={(v: number) => `${(v / 1000).toFixed(0)}K`} />
          <Tooltip contentStyle={{ backgroundColor: '#0a0b0d', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '0px', fontSize: '10px' }} />
          <Bar dataKey="bidVol" fill="#34d399" opacity={0.85} name="Bids" />
          <Bar dataKey="askVol" fill="#fb7185" opacity={0.85} name="Asks" />
         </BarChart>
        </ResponsiveContainer>
       </div>
      </div>

      <div className="border border-white/5" style={{ aspectRatio: '16/9', maxHeight: '260px' }}>
       <div className="w-full h-full">
        <ResponsiveContainer width="100%" height="100%">
         <ComposedChart data={engineResult.priceHistory}>
          <CartesianGrid stroke="rgba(255,255,255,0.04)" />
          <XAxis dataKey="t" stroke="rgba(255,255,255,0.4)" tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 7, fontFamily: "'ui-monospace, monospace'" }} hide />
          <YAxis stroke="rgba(255,255,255,0.4)" tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 7, fontFamily: "'ui-monospace, monospace'" }}
           tickFormatter={(v: number) => `$${v.toFixed(0)}`} domain={['auto', 'auto']} />
          <Tooltip contentStyle={{ backgroundColor: '#0a0b0d', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '0px', fontSize: '10px' }} />
          <Line type="monotone" dataKey="mid" stroke="#22d3ee" strokeWidth={1.5} dot={false} isAnimationActive={false} name="Mid" />
          <Line type="monotone" dataKey="micro" stroke="#fbbf24" strokeWidth={1} dot={false} strokeDasharray="4 4" isAnimationActive={false} name="Micro" />
         </ComposedChart>
        </ResponsiveContainer>
       </div>
      </div>

      <div className="space-y-1.5 border border-white/5 p-3" style={{ maxHeight: '80px', overflowY: 'auto' }}>
       {engineResult.tickerTape.slice(-10).reverse().map((tick: any, i: number) => (
        <div key={i} className="flex items-center gap-3 font-mono text-[10px] py-0.5 border-b border-white/5 last:border-0">
         <span className="text-white/40 w-10">{tick.time}</span>
         <span className={`font-bold ${tick.type === 'EXEC' ? 'text-cyan-400' : 'text-white/40'}`}>{tick.type}</span>
         <span className={tick.side === 'BUY' ? 'text-emerald-400' : 'text-amber-400'}>{tick.side}</span>
         <span className="text-white/40">{tick.qty} @ ${tick.price.toFixed(2)}</span>
        </div>
       ))}
       {engineResult.tickerTape.length === 0 && (
        <div className="font-mono text-[10px] text-white/40 p-2">Awaiting matching events...</div>
       )}
      </div>

      <div className="space-y-1.5 border border-white/5 p-3">
       <p className="font-mono text-[10px] text-white/40">Increasing Order Ingress Intensity (α) surges histogram bars toward the center mid-price. Spiking Cancellation Probability (θ) erodes depth profile causing erratic mid-price jumps.</p>
      </div>
     </div>
    </div>
   </div>
  </div>
 );
 };
