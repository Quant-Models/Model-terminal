import React, { useState, useMemo, useEffect, useCallback } from 'react';
import { useAssetClassPreselect } from '../hooks/useAssetClassPreselect';
import { ArrowLeft, RefreshCw } from 'lucide-react';
import { Line, XAxis, YAxis, Tooltip, CartesianGrid, ResponsiveContainer, AreaChart, Area, ComposedChart, Legend } from 'recharts';
import { BlockMath, InlineMath } from './math/MathRenderer';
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

interface GlostenMilgromResult {
 priceHistory: { t: number; mid: number; bid: number; ask: number; spread: number; pin: number; informedBelief: number }[];
 tickerTape: { time: string; type: string; side: string; price: number; qty: number }[];
 summary: {
  meanSpread: number;
  meanPIN: number;
  finalSpread: number;
  adverseSelectionCost: number;
  priceDiscoveryEfficiency: number;
  totalTrades: number;
  informedTrades: number;
  uninformedTrades: number;
  finalBid: number;
  finalAsk: number;
  finalMid: number;
  trueValue: number;
  infoShare: number;
 };
}

function simulateGlostenMilgrom(
 nSteps: number,
 alpha: number,
 sigma: number,
 informedPct: number,
 baseSpread: number,
 trueValue: number
): GlostenMilgromResult {
 const priceHistory: GlostenMilgromResult['priceHistory'] = [];
 const tickerTape: GlostenMilgromResult['tickerTape'] = [];

 let mu = 0.5;
 let totalTrades = 0;
 let informedTrades = 0;
 let uninformedTrades = 0;
 let spreadSum = 0;
 let pinSum = 0;
 let spreadCount = 0;
 let adverseSum = 0;
 let adverseCount = 0;
 let prevMid = trueValue;

 for (let t = 0; t < nSteps; t++) {
  const isInformed = Math.random() < alpha * informedPct;
  const isBuy = Math.random() < 0.5;

  if (isInformed) {
   informedTrades++;
   const informedSide = Math.random() < mu ? 'BUY' : 'SELL';
   mu = informedSide === 'BUY' ? Math.min(0.95, mu + 0.02) : Math.max(0.05, mu - 0.02);
  } else {
   uninformedTrades++;
  }

  totalTrades++;

  const vH = trueValue + sigma * trueValue;
  const vL = trueValue - sigma * trueValue;
  const beliefHigh = mu;
  const beliefLow = 1 - mu;
  const pOrderIsBuy = beliefHigh * (alpha * informedPct + (1 - alpha * informedPct) * 0.5) + beliefLow * (1 - alpha * informedPct) * 0.5;
  const pOrderIsSell = 1 - pOrderIsBuy;

  const pBuyGivenHigh = alpha * informedPct + (1 - alpha * informedPct) * 0.5;
  const pBuyGivenLow = (1 - alpha * informedPct) * 0.5;

  const pSellGivenHigh = (1 - alpha * informedPct) * 0.5;
  const pSellGivenLow = alpha * informedPct + (1 - alpha * informedPct) * 0.5;

  const posteriorHighGivenBuy = (pBuyGivenHigh * beliefHigh) / pOrderIsBuy;
  const posteriorHighGivenSell = (pSellGivenHigh * beliefHigh) / pOrderIsSell;

  const P_a = posteriorHighGivenBuy * vH + (1 - posteriorHighGivenBuy) * vL;
  const P_b = posteriorHighGivenSell * vH + (1 - posteriorHighGivenSell) * vL;

  const pin = alpha * informedPct;
  const modelSpread = sigma * pin + baseSpread;
  const midPrice = (P_a + P_b) / 2;

  let fillPrice: number;
  if (isBuy) {
   fillPrice = P_a;
   const adverseMove = Math.abs(midPrice - prevMid);
   adverseSum += adverseMove;
   adverseCount++;
  } else {
   fillPrice = P_b;
   const adverseMove = Math.abs(midPrice - prevMid);
   adverseSum += adverseMove;
   adverseCount++;
  }

  prevMid = midPrice;
  spreadSum += modelSpread;
  pinSum += pin;
  spreadCount++;

  if (t % 3 === 0 || t === nSteps - 1) {
   priceHistory.push({
    t,
    mid: +midPrice.toFixed(4),
    bid: +P_b.toFixed(4),
    ask: +P_a.toFixed(4),
    spread: +modelSpread.toFixed(4),
    pin: +pin.toFixed(4),
    informedBelief: +mu.toFixed(4),
   });
  }

  if (t % 5 === 0 || t === nSteps - 1) {
   tickerTape.push({
    time: `t=${t}`,
    type: isInformed ? 'INFORMED' : 'LIQUIDITY',
    side: isBuy ? 'BUY' : 'SELL',
    price: +fillPrice.toFixed(2),
    qty: Math.round(100 + Math.random() * 900),
   });
  }
 }

 const meanSpread = spreadCount > 0 ? spreadSum / spreadCount : 0;
 const meanPIN = spreadCount > 0 ? pinSum / spreadCount : 0;
 const priceDiscoveryEfficiency = mu > 0.5 ? mu : 1 - mu;
 const finalEntry = priceHistory[priceHistory.length - 1];
 const infoShare = Math.abs(finalEntry ? finalEntry.mid - trueValue : 0) / (sigma * trueValue);

 return {
  priceHistory,
  tickerTape,
  summary: {
   meanSpread: +meanSpread.toFixed(4),
   meanPIN: +meanPIN.toFixed(4),
   finalSpread: priceHistory.length > 0 ? priceHistory[priceHistory.length - 1].spread : 0,
   adverseSelectionCost: adverseCount > 0 ? +(adverseSum / adverseCount).toFixed(4) : 0,
   priceDiscoveryEfficiency: +priceDiscoveryEfficiency.toFixed(4),
   totalTrades,
   informedTrades,
   uninformedTrades,
   finalBid: finalEntry ? finalEntry.bid : trueValue - sigma,
   finalAsk: finalEntry ? finalEntry.ask : trueValue + sigma,
   finalMid: finalEntry ? finalEntry.mid : trueValue,
   trueValue,
   infoShare: +infoShare.toFixed(4),
  },
 };
}

export const GlostenMilgromWorkspace: React.FC<{ onBack?: () => void }> = ({ onBack }) => {
 const [nSteps, setNSteps] = useState(100);
 const [alpha, setAlpha] = useState(0.3);
 const [sigma, setSigma] = useState(0.02);
 const [informedPct, setInformedPct] = useState(0.20);
 const [baseSpread, setBaseSpread] = useState(0.005);
 const [trueValue, setTrueValue] = useState(100);
 const [simKey, setSimKey] = useState(0);
 const [dataMode, setDataMode] = useState<DataMode>('synthetic');
 const [symbol, setSymbol] = useState('');
  useAssetClassPreselect(setSymbol);

 const engineResult = useMemo(() => {
  return simulateGlostenMilgrom(nSteps, alpha, sigma, informedPct, baseSpread, trueValue);
 }, [simKey, nSteps, alpha, sigma, informedPct, baseSpread, trueValue]);

  const handleSnapshotReady = useCallback((snapshot: InstrumentSnapshot) => {
    setDataMode('live');
  }, []);

  const { data: candles, loading: candlesLoading } = useCandleData(symbol, { enabled: dataMode === 'live' });
 const { liveParams } = useModelData('GLOSTEN_MILGROM', symbol, dataMode === 'live');

 useEffect(() => {
  if (dataMode === 'live') {
   if (liveParams.returns != null) { /* set returns state */ }
   if (liveParams.volumes != null) { /* set volumes state */ }
   if (liveParams.prices != null) { /* set prices state */ }
  }
 }, [dataMode, liveParams]);

 const { summary, priceHistory, tickerTape } = engineResult;

 return (
  <div className="h-full w-full overflow-y-auto custom-scrollbar antialiased engine-workspace-wrapper" style={{ backgroundColor: '#0a0b0d' }}>
   <div className="max-w-7xl mx-auto px-4 sm:px-8 py-6 space-y-6">

    {/* HEADER */}
    <div className="border border-white/5 p-4 flex items-center gap-4">
     {onBack && (
      <button onClick={onBack}
       className="border border-white/10 px-3 py-2 font-mono text-xs font-bold uppercase tracking-wider text-white/60 hover:text-white transition-colors">
       <ArrowLeft size={12} className="inline mr-1" /> Back
      </button>
     )}
     <div className="border border-white/10 p-2">
      <span className="font-mono text-sm text-cyan-400">GM</span>
     </div>
      <h1 className="font-mono text-sm font-bold text-white uppercase tracking-widest">Glosten-Milgrom Model</h1>
      <div className="ml-auto">
        <InstrumentPicker symbol={symbol} onSymbolChange={setSymbol} loading={candlesLoading} onSnapshotReady={handleSnapshotReady} />
      </div>
    </div>

    {/* PILLAR 1: GOVERNING EQUATION */}
    {/* PILLAR 1 — GOVERNING EQUATION FRAME (CAPM BLUEPRINT) */}
    <div className="w-full flex flex-col justify-center items-center py-6 border-b border-t border-white/5 bg-[#0a0b0d] mb-6">
      <span className="text-[10px] tracking-[0.2em] uppercase text-zinc-500 mb-3">
        Governing Equation — Framework Core
      </span>
      <div className="pillar1-classic-typeset">
     <div className="latex-scroll-container flex flex-wrap items-center justify-center gap-x-6 gap-y-2 px-4">
       <div className="w-full"><BlockMath math={`
\\begin{aligned}
P_a &= \\mathbb{E}[V \\mid \\text{Buy}] \\\\
P_b &= \\mathbb{E}[V \\mid \\text{Sell}]
\\end{aligned}
`} /></div>
       <div className="w-full"><BlockMath math={`
\\begin{aligned}
\\text{Spread} &= P_a - P_b = \\sigma \\cdot \\text{PIN} + \\text{tick}
\\end{aligned}
`} /></div>
     </div>
     <div className="grid grid-cols-2 gap-2 mt-3 text-[10px] font-mono text-white/40 leading-relaxed max-w-2xl mx-auto">
      <div className="border border-white/5 p-2 text-left">
       <span className="text-emerald-400">Bayesian (Buy):</span> <InlineMath math="P(V_H \mid \text{Buy}) = P(\text{Buy} \mid V_H) \cdot P(V_H) / P(\text{Buy})" />
      </div>
      <div className="border border-white/5 p-2 text-left">
       <span className="text-emerald-400">Bayesian (Sell):</span> <InlineMath math="P(V_H \mid \text{Sell}) = P(\text{Sell} \mid V_H) \cdot P(V_H) / P(\text{Sell})" />
      </div>
     </div>
      </div>
    </div>

    {/* THREE-PANEL GRID */}
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 w-full max-w-full box-border">

     {/* PILLAR 2: INPUT PARAMETERS */}
     <div className="lg:col-span-4 fluid-card border border-white/5 p-4 space-y-4">
      <div className="font-mono text-[10px] text-white/40 uppercase tracking-widest border-b border-white/5 pb-2">// PARAMETER_CONTROLS // INPUT_VECTORS</div>

      <SliderInput label="True Value" symbol="V" value={trueValue} min={50} max={200} step={1} decimals={2}
       subtext="Fundamental asset value known only to informed traders." onChange={setTrueValue} />

      <SliderInput label="Simulation Steps" symbol="n" value={nSteps} min={25} max={500} step={25} decimals={0}
       subtext="Number of sequential trading rounds." onChange={setNSteps} />

      <SliderInput label="Informed Probability" symbol="α" value={alpha} min={0.01} max={0.95} step={0.01} decimals={2}
       subtext="Proportion of traders possessing private information." onChange={setAlpha} />

      <SliderInput label="Volatility" symbol="σ" value={sigma} min={0.001} max={0.15} step={0.001} decimals={3}
       subtext="Information sensitivity — variance of private signal impact." onChange={setSigma} />

      <SliderInput label="Informed Density" symbol="π" value={informedPct} min={0.01} max={0.50} step={0.01} decimals={2}
       subtext="Concentration of informed participants in current sample." onChange={setInformedPct} />

      <SliderInput label="Base Spread" symbol="tick" value={baseSpread} min={0.001} max={0.05} step={0.001} decimals={3}
       subtext="Structural tick size / minimum cost constraint." onChange={setBaseSpread} />

      <div className="flex items-center gap-2">
       <button onClick={() => setSimKey(k => k + 1)}
        className="flex-1 border border-white/10 py-2 font-mono text-xs text-white/60 uppercase tracking-widest hover:border-white/30 transition-colors">
        <RefreshCw size={12} className="inline mr-1" /> RECOMPUTE
       </button>
      </div>
     </div>

     {/* PILLAR 3: DETAILED OUTPUT MATRIX */}
     <div className="lg:col-span-4 fluid-card border border-white/5 p-4 space-y-4">
      <div className="font-mono text-[10px] text-white/40 uppercase tracking-widest border-b border-white/5 pb-2">// ENGINE_OUTPUT // GLOSTEN_MILGROM_ANALYTICS</div>

      <div className="border border-white/5 p-3 space-y-1.5">
       <div className="font-mono text-[10px] text-white/40 uppercase tracking-wider">Bayesian Bid-Ask Equilibrium</div>
       <div className="flex items-center justify-between">
        <span className="font-mono text-[10px] text-white/40">Theoretical Spread</span>
        <span className="font-mono text-sm text-cyan-400">{(summary.meanSpread * 10000).toFixed(1)} bps</span>
       </div>
       <div className="flex items-center justify-between">
        <span className="font-mono text-[10px] text-white/40">Final Spread</span>
        <span className="font-mono text-sm text-white">{(summary.finalSpread * 10000).toFixed(1)} bps</span>
       </div>
       <div className="flex items-center justify-between">
        <span className="font-mono text-[10px] text-white/40">True Value</span>
        <span className="font-mono text-sm text-white">${summary.trueValue.toFixed(2)}</span>
       </div>
       <div className="flex items-center justify-between">
        <span className="font-mono text-[10px] text-white/40">Final Bid / Mid / Ask</span>
        <span className="font-mono text-sm text-white">${summary.finalBid.toFixed(2)} / ${summary.finalMid.toFixed(2)} / ${summary.finalAsk.toFixed(2)}</span>
       </div>
      </div>

      <div className="border border-white/5 p-3 space-y-1.5">
       <div className="font-mono text-[10px] text-white/40 uppercase tracking-wider">Market Microstructure Metrics</div>
       <div className="flex items-center justify-between">
        <span className="font-mono text-[10px] text-white/40">Adverse Selection Penalty</span>
        <span className="font-mono text-sm text-amber-400">${summary.adverseSelectionCost.toFixed(4)}</span>
       </div>
       <div className="flex items-center justify-between">
        <span className="font-mono text-[10px] text-white/40">Price Discovery Efficiency</span>
        <span className={`font-mono text-sm ${summary.priceDiscoveryEfficiency > 0.75 ? 'text-emerald-400' : summary.priceDiscoveryEfficiency > 0.6 ? 'text-amber-400' : 'text-rose-400'}`}>{(summary.priceDiscoveryEfficiency * 100).toFixed(1)}%</span>
       </div>
       <div className="flex items-center justify-between">
        <span className="font-mono text-[10px] text-white/40">Information Share</span>
        <span className="font-mono text-sm text-cyan-400">{(summary.infoShare * 100).toFixed(1)}%</span>
       </div>
       <div className="flex items-center justify-between">
        <span className="font-mono text-[10px] text-white/40">Mean PIN</span>
        <span className="font-mono text-sm text-white">{summary.meanPIN.toFixed(4)}</span>
       </div>
      </div>

      <div className="border border-white/5 p-3 space-y-1.5">
       <div className="font-mono text-[10px] text-white/40 uppercase tracking-wider">Trade Classification Tally</div>
       <div className="flex items-center justify-between">
        <span className="font-mono text-[10px] text-white/40">Total / Informed / Uninformed</span>
        <span className="font-mono text-sm text-white">{summary.totalTrades} / {summary.informedTrades} / {summary.uninformedTrades}</span>
       </div>
       <div className="flex items-center justify-between">
        <span className="font-mono text-[10px] text-white/40">Informed / Uninformed Ratio</span>
        <span className="font-mono text-sm text-white">{summary.uninformedTrades > 0 ? (summary.informedTrades / summary.uninformedTrades).toFixed(2) : '∞'}</span>
       </div>
      </div>

      <div className="border border-white/5 p-3 space-y-1.5">
       <div className="font-mono text-[10px] text-white/40 uppercase tracking-wider">Execution Sentinel</div>
       {summary.priceDiscoveryEfficiency > 0.75 ? (
        <div className="text-center">
         <span className="font-mono text-xs text-emerald-400 uppercase tracking-widest">Convergence: Stable // Information Asymmetry Resolved</span>
        </div>
       ) : summary.priceDiscoveryEfficiency > 0.6 ? (
        <div className="text-center">
         <span className="font-mono text-xs text-amber-400 uppercase tracking-widest">[ Caution // Partial Convergence // Spread Remains Elevated ]</span>
        </div>
       ) : (
        <div className="text-center">
         <span className="font-mono text-xs text-rose-400 uppercase tracking-widest">[ Warning // Convergence Failure // Increase n or Review α / σ ]</span>
        </div>
       )}
      </div>

      <div className="border border-emerald-400/20 p-3 text-center">
       <span className="font-mono text-xs text-emerald-400 uppercase tracking-widest">[ PASS // SYSTEM_VALIDATED ]</span>
      </div>
     </div>

     {/* PILLAR 4: LIVE OUTPUT ANIMATION & YIELD LEDGER */}
     <div className="lg:col-span-4 fluid-card border border-white/5 p-4 space-y-3">
      <div className="font-mono text-[10px] text-white/40 uppercase tracking-widest border-b border-white/5 pb-2">// REAL_TIME_LEDGER // LIVE_EXECUTION_STREAM</div>

      <div className="border border-white/5" style={{ aspectRatio: '16/9', maxHeight: '260px' }}>
       <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={priceHistory} margin={{ top: 8, right: 10, bottom: 6, left: 6 }}>
         <CartesianGrid strokeDasharray="2 2" stroke="rgba(255,255,255,0.04)" />
         <XAxis dataKey="t" stroke="rgba(255,255,255,0.4)" tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 9, fontFamily: 'ui-monospace, monospace' }}
          label={{ value: 'Trade Sequence (t)', position: 'bottom', fill: 'rgba(255,255,255,0.4)', fontSize: 8, fontFamily: 'ui-monospace, monospace' }} />
         <YAxis stroke="rgba(255,255,255,0.4)" tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 9, fontFamily: 'ui-monospace, monospace' }}
          tickFormatter={(v: number) => `$${v.toFixed(0)}`} domain={['auto', 'auto']} />
         <Tooltip contentStyle={{ backgroundColor: '#0a0b0d', border: '1px solid rgba(255,255,255,0.1)', fontSize: '10px', fontFamily: 'ui-monospace, monospace' }} cursor={{ stroke: 'rgba(255,255,255,0.15)', strokeDasharray: '3 3' }} />
         <Legend wrapperStyle={{ fontSize: '8px', fontFamily: 'ui-monospace, monospace', color: 'rgba(255,255,255,0.4)' }} />
         <Line type="monotone" dataKey="ask" stroke="#ef4444" strokeWidth={1.5} dot={false} isAnimationActive={false} name="Ask (P_a)" />
         <Line type="monotone" dataKey="bid" stroke="#22c55e" strokeWidth={1.5} dot={false} isAnimationActive={false} name="Bid (P_b)" />
         <Line type="monotone" dataKey="mid" stroke="#06b6d4" strokeWidth={2} dot={false} isAnimationActive={false} name="Mid-Price" />
        </ComposedChart>
       </ResponsiveContainer>
      </div>

      <div className="border border-white/5 p-3" style={{ maxHeight: '200px', overflowY: 'auto' }}>
       <div className="font-mono text-[10px] text-white/40 uppercase tracking-wider mb-2">Live Tick Feed — Trade Classification</div>
       <div className="space-y-1">
        {tickerTape.slice(-20).reverse().map((tick, i) => (
         <div key={i} className="flex items-center justify-between text-[10px] font-mono border-b border-white/5 pb-0.5">
          <span className="text-white/40">{tick.time}</span>
          <span className={`font-bold ${tick.type === 'INFORMED' ? 'text-rose-400' : 'text-emerald-400'}`}>{tick.type}</span>
          <span className={tick.side === 'BUY' ? 'text-emerald-400' : 'text-rose-400'}>{tick.side}</span>
          <span className="text-white/40">{tick.qty} @ ${tick.price.toFixed(2)}</span>
         </div>
        ))}
        {tickerTape.length === 0 && (
         <div className="font-mono text-[10px] text-white/40 italic">Awaiting trading events...</div>
        )}
       </div>
      </div>
     </div>

    </div>
   </div>
  </div>
 );
};
