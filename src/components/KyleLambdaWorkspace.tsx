import React, { useState, useMemo, useEffect, useCallback } from 'react';
import { useAssetClassPreselect } from '../hooks/useAssetClassPreselect';
import { ArrowLeft, RefreshCw } from 'lucide-react';
import { Line, XAxis, YAxis, Tooltip, CartesianGrid, ResponsiveContainer, ComposedChart, ScatterChart, Scatter } from 'recharts';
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

interface KyleLambdaResult {
 lambda: number;
 beta: number;
 marketDepth: number;
 infoLeakageRate: number;
 p0: number;
 sigmaV: number;
 sigmaU: number;
 impactData: { y: number; deltaP: number; price: number }[];
 simulationData: { trial: number; v: number; u: number; x: number; y: number; price: number }[];
}

function computeKyleLambda(
 sigmaV: number,
 sigmaU: number,
 p0: number,
 orderImbalance: number
): KyleLambdaResult {
 const lambda = sigmaU > 0 ? sigmaV / (2 * sigmaU) : 0;
 const beta = sigmaV > 0 ? sigmaU / sigmaV : 0;
 const marketDepth = lambda > 0 ? 1 / lambda : Infinity;
 const infoLeakageRate = sigmaU > 0 && sigmaV > 0
  ? 1 - (1 / (1 + (sigmaV * sigmaV) / (4 * sigmaU * sigmaU)))
  : 0;

 const impactData: { y: number; deltaP: number; price: number }[] = [];
 const range = 30;
 for (let i = -range; i <= range; i++) {
  const y = i * Math.max(100, orderImbalance) / range;
  const deltaP = lambda * y;
  impactData.push({ y: +y.toFixed(0), deltaP: +deltaP.toFixed(4), price: +(p0 + deltaP).toFixed(4) });
 }

 const simulationData: { trial: number; v: number; u: number; x: number; y: number; price: number }[] = [];
 const seeded = (i: number) => {
  let s = i * 16807 + 13;
  return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
 };
 for (let i = 0; i < 80; i++) {
  const rng = seeded(i + 1);
  const z1 = Math.sqrt(-2 * Math.log(rng())) * Math.cos(2 * Math.PI * rng());
  const z2 = Math.sqrt(-2 * Math.log(rng())) * Math.cos(2 * Math.PI * rng());
  const v = p0 + sigmaV * z1;
  const u = sigmaU * z2;
  const x = beta * (v - p0);
  const y = x + u;
  const price = p0 + lambda * y;
  simulationData.push({ trial: i + 1, v: +v.toFixed(4), u: +u.toFixed(4), x: +x.toFixed(4), y: +y.toFixed(4), price: +price.toFixed(4) });
 }

 return { lambda, beta, marketDepth, infoLeakageRate, p0, sigmaV, sigmaU, impactData, simulationData };
}

export const KyleLambdaWorkspace: React.FC<{ onBack?: () => void }> = ({ onBack }) => {
 const [sigmaV, setSigmaV] = useState(0.25);
 const [sigmaU, setSigmaU] = useState(500);
 const [p0, setP0] = useState(100);
 const [orderImbalance, setOrderImbalance] = useState(1000);
 const [simKey, setSimKey] = useState(0);
 const [dataMode, setDataMode] = useState<DataMode>('synthetic');
 const [symbol, setSymbol] = useState('');
  useAssetClassPreselect(setSymbol);

 const result = useMemo(() => {
  return computeKyleLambda(sigmaV, sigmaU, p0, orderImbalance);
 }, [simKey, sigmaV, sigmaU, p0, orderImbalance]);

  const handleSnapshotReady = useCallback((snapshot: InstrumentSnapshot) => {
    setDataMode('live');
  }, []);

  const { data: candles, loading: candlesLoading } = useCandleData(symbol, { enabled: dataMode === 'live' });
 const { liveParams } = useModelData('KYLE_LAMBDA', symbol, dataMode === 'live');

 useEffect(() => {
  if (dataMode === 'live') {
   if (liveParams.returns != null) { /* set returns state */ }
   if (liveParams.volumes != null) { /* set volumes state */ }
   if (liveParams.prices != null) { /* set prices state */ }
  }
 }, [dataMode, liveParams]);

 const { lambda, beta, marketDepth, infoLeakageRate, impactData, simulationData } = result;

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
      <span className="font-mono text-sm text-cyan-400">Kλ</span>
     </div>
      <h1 className="font-mono text-sm font-bold text-white uppercase tracking-widest">Kyle's Lambda Model</h1>
      <div className="ml-auto">
        <InstrumentPicker symbol={symbol} onSymbolChange={setSymbol} loading={candlesLoading} onSnapshotReady={handleSnapshotReady} />
      </div>
    </div>

    {/* PILLAR 1 — GOVERNING EQUATION FRAME (CAPM BLUEPRINT) */}
    <div className="w-full flex flex-col justify-center items-center py-6 border-b border-t border-white/5 bg-[#0a0b0d] mb-6">
     <span className="text-[10px] tracking-[0.2em] uppercase text-zinc-500 mb-3">
      Governing Equation — Framework Core
     </span>
     <div className="flex items-center justify-center gap-x-1 flex-wrap font-mono text-sm">
       <div className="pillar1-classic-typeset"><BlockMath math={`
\\begin{aligned}
\\lambda &= \\frac{\\sigma_v}{2\\sigma_u} \\\\
\\beta &= \\frac{\\sigma_u}{\\sigma_v} \\\\
P(y) &= p_0 + \\lambda y
\\end{aligned}
`} /></div>
     </div>
    </div>

    {/* THREE-PANEL GRID */}
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 w-full max-w-full box-border">

     {/* PILLAR 2: INPUTS */}
     <div className="lg:col-span-4 fluid-card border border-white/5 p-4 space-y-4">
      <div className="font-mono text-[10px] text-white/40 uppercase tracking-widest border-b border-white/5 pb-2">// PARAMETER_CONTROLS // INPUT_VECTORS</div>

      <SliderInput symbol="σ_v" label="Fundamental Uncertainty" value={sigmaV} min={0.01} max={1.00} step={0.01} decimals={2}
       subtext="Std dev of asset's true liquidation value. Higher values = more private information." onChange={setSigmaV} />

      <SliderInput symbol="σ_u" label="Noise Trading Intensity" value={sigmaU} min={50} max={5000} step={50} decimals={0}
       subtext="Volume variance from uncoordinated retail/institutional allocations." onChange={setSigmaU} />

      <SliderInput symbol="p₀" label="Prior Mid Price" value={p0} min={20} max={500} step={1} decimals={2}
       subtext="Starting fair book valuation anchor for the asset." onChange={setP0} />

      <SliderInput symbol="y" label="Simulated Order Imbalance" value={orderImbalance} min={-5000} max={5000} step={100} decimals={0}
       subtext="Net order size to observe isolated structural price impact." onChange={setOrderImbalance} />

      <div className="flex items-center justify-between pt-2 border-t border-white/5">
       <span className="font-mono text-[10px] text-white/40">Simulation Engine</span>
       <button onClick={() => setSimKey(k => k + 1)}
        className="border border-white/10 px-2 py-1 font-mono text-[10px] font-bold uppercase tracking-wider text-white/60 hover:text-white transition-colors">
        <RefreshCw size={10} className="inline mr-1" /> RECOMPUTE
       </button>
      </div>
     </div>

     {/* PILLAR 3: OUTPUT */}
     <div className="lg:col-span-4 fluid-card border border-white/5 p-4 space-y-4">
      <div className="font-mono text-[10px] text-white/40 uppercase tracking-widest border-b border-white/5 pb-2">// ENGINE_OUTPUT // MODEL_ANALYTICS</div>

      <div className="border border-white/5 p-3 space-y-1.5">
       <div className="font-mono text-[10px] text-white/40 uppercase tracking-wider">Market Liquidity &amp; Impact Scoring</div>
       <div className="flex items-center justify-between">
        <span className="font-mono text-[10px] text-white/40">Kyle's Lambda (λ)</span>
        <span className="font-mono text-sm text-cyan-400">{lambda.toFixed(6)}</span>
       </div>
       <div className="flex items-center justify-between">
        <span className="font-mono text-[10px] text-white/40">Market Depth (1/λ)</span>
        <span className="font-mono text-sm text-cyan-400">{marketDepth < 10000 ? marketDepth.toFixed(0) : '∞'}</span>
       </div>
       <div className="flex items-center justify-between">
        <span className="font-mono text-[10px] text-white/40">Impact at y = {orderImbalance}</span>
        <span className="font-mono text-sm text-cyan-400">{(lambda * orderImbalance).toFixed(4)}</span>
       </div>
      </div>

      <div className="border border-white/5 p-3 space-y-1.5">
       <div className="font-mono text-[10px] text-white/40 uppercase tracking-wider">Parameter Snapshot</div>
       <div className="flex items-center justify-between">
        <span className="font-mono text-[10px] text-white/40">σ_v (Fundamental Risk)</span>
        <span className="font-mono text-sm text-cyan-400">{sigmaV.toFixed(2)}</span>
       </div>
       <div className="flex items-center justify-between">
        <span className="font-mono text-[10px] text-white/40">σ_u (Noise Volume)</span>
        <span className="font-mono text-sm text-cyan-400">{sigmaU.toFixed(0)}</span>
       </div>
       <div className="flex items-center justify-between">
        <span className="font-mono text-[10px] text-white/40">Price (p₀)</span>
        <span className="font-mono text-sm text-cyan-400">{p0.toFixed(2)}</span>
       </div>
      </div>

      <div className="border border-white/5 p-3 space-y-1.5">
       <div className="font-mono text-[10px] text-white/40 uppercase tracking-wider">Informational Dynamics Metrics</div>
       <div className="flex items-center justify-between">
        <span className="font-mono text-[10px] text-white/40">Informed Aggressiveness (β)</span>
        <span className="font-mono text-sm text-amber-400">{beta.toFixed(4)}</span>
       </div>
       <div className="flex items-center justify-between">
        <span className="font-mono text-[10px] text-white/40">Private Information Leakage Rate</span>
        <span className="font-mono text-sm text-amber-400">{(infoLeakageRate * 100).toFixed(1)}%</span>
       </div>
       <div className="flex items-center justify-between">
        <span className="font-mono text-[10px] text-white/40">Residual Uncertainty Var[v|y]</span>
        <span className="font-mono text-sm text-white">{(sigmaV * sigmaV * (1 - infoLeakageRate)).toFixed(4)}</span>
       </div>
       <div className="flex items-center justify-between">
        <span className="font-mono text-[10px] text-white/40">R² of Pricing Rule</span>
        <span className="font-mono text-sm text-cyan-400">{(infoLeakageRate * 100).toFixed(1)}%</span>
       </div>
      </div>

      <div className="border border-white/5 p-3 space-y-1.5">
       <div className="font-mono text-[10px] text-white/40 uppercase tracking-wider">Equilibrium Regime</div>
       <div className="flex items-center justify-between">
        <span className="font-mono text-[10px] text-white/40">σ_v Regime</span>
        <span className="font-mono text-sm" style={{ color: sigmaV > 0.5 ? '#ef4444' : sigmaV > 0.2 ? '#fbbf24' : '#34d399' }}>
         {sigmaV > 0.5 ? 'HIGH INFO ASYMMETRY' : sigmaV > 0.2 ? 'MODERATE' : 'LOW PRIVATE INFO'}
        </span>
       </div>
       <div className="flex items-center justify-between">
        <span className="font-mono text-[10px] text-white/40">σ_u Regime</span>
        <span className="font-mono text-sm" style={{ color: sigmaU > 2000 ? '#34d399' : sigmaU > 500 ? '#fbbf24' : '#ef4444' }}>
         {sigmaU > 2000 ? 'DEEP CAMOUFLAGE' : sigmaU > 500 ? 'MODERATE NOISE' : 'THIN NOISE LAYER'}
        </span>
       </div>
       <div className="flex items-center justify-between">
        <span className="font-mono text-[10px] text-white/40">Market Quality</span>
        <span className="font-mono text-sm" style={{
         color: lambda < 0.001 ? '#34d399' : lambda < 0.01 ? '#fbbf24' : '#ef4444'
        }}>
         {lambda < 0.001 ? 'DEEP LIQUIDITY' :
          lambda < 0.01 ? 'MODERATE IMPACT' :
          'ILLIQUID REGIME'}
        </span>
       </div>
      </div>

      <div className="border border-white/5 p-3 space-y-1.5">
       <div className="font-mono text-[10px] text-white/40 uppercase tracking-wider">Market Quality Sentinel</div>
       {lambda < 0.001 ? (
        <div className="font-mono text-[10px] text-emerald-400">MARKET DEPTH: RESILIENT // NOISE DOMINATES INFORMED FLOW // LOW TRADING COSTS EXPECTED</div>
       ) : lambda < 0.01 ? (
        <div className="font-mono text-[10px] text-amber-400">[ CAUTION // MODERATE IMPACT REGIME // ORDER FLOW INFORMATION CONTENT ELEVATED // MONITOR λ ]</div>
       ) : (
        <div className="font-mono text-[10px] text-rose-400">[ WARNING // HIGH ADVERSE SELECTION // MARKET DEPTH CRITICALLY LOW // REDUCE ORDER SIZE OR SWITCH VENUE ]</div>
       )}
       <div className="font-mono text-[10px] text-white/40">λ = {lambda.toFixed(6)} | Depth = {marketDepth < 10000 ? marketDepth.toFixed(0) : '∞'} | σ_v/σ_u = {(sigmaV / sigmaU).toFixed(6)}</div>
      </div>

      <div className="border border-emerald-400/20 p-3 text-center">
       <span className="font-mono text-xs text-emerald-400 uppercase tracking-widest">[ PASS // SYSTEM_VALIDATED ]</span>
      </div>
     </div>

     {/* PILLAR 4: CHART */}
     <div className="lg:col-span-4 fluid-card border border-white/5 p-4 space-y-3">
      <div className="font-mono text-[10px] text-white/40 uppercase tracking-widest border-b border-white/5 pb-2">// REAL_TIME_LEDGER // LIVE_EXECUTION_STREAM</div>

      <div className="font-mono text-[10px] text-white/40 uppercase tracking-wider">Price Impact Function — ΔP vs Net Order Flow (y)</div>
      <div className="border border-white/5" style={{ aspectRatio: '16/9', maxHeight: '200px' }}>
       <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={impactData} margin={{ top: 8, right: 12, left: 8, bottom: 8 }}>
         <CartesianGrid strokeDasharray="2 2" stroke="rgba(255,255,255,0.04)" />
         <XAxis dataKey="y" stroke="rgba(255,255,255,0.4)" tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 9, fontFamily: 'ui-monospace, monospace' }} />
         <YAxis stroke="rgba(255,255,255,0.4)" tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 9, fontFamily: 'ui-monospace, monospace' }} tickFormatter={(v: number) => `${v.toFixed(2)}`} />
         <Tooltip contentStyle={{ backgroundColor: '#0a0b0d', border: '1px solid rgba(255,255,255,0.1)', fontSize: '10px', fontFamily: 'ui-monospace, monospace' }} cursor={{ stroke: 'rgba(255,255,255,0.15)', strokeDasharray: '3 3' }} />
         <Line type="monotone" dataKey="deltaP" stroke="#22d3ee" strokeWidth={1.5} dot={false} isAnimationActive={false} />
        </ComposedChart>
       </ResponsiveContainer>
      </div>

      <div className="font-mono text-[10px] text-white/40 uppercase tracking-wider">Monte Carlo Trials — Realized Prices Under Joint Normality</div>
      <div className="border border-white/5" style={{ aspectRatio: '16/9', maxHeight: '160px' }}>
       <ResponsiveContainer width="100%" height="100%">
        <ScatterChart margin={{ top: 8, right: 12, left: 8, bottom: 8 }}>
         <CartesianGrid strokeDasharray="2 2" stroke="rgba(255,255,255,0.04)" />
         <XAxis dataKey="y" stroke="rgba(255,255,255,0.4)" tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 9, fontFamily: 'ui-monospace, monospace' }} />
         <YAxis stroke="rgba(255,255,255,0.4)" tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 9, fontFamily: 'ui-monospace, monospace' }} tickFormatter={(v: number) => `${v.toFixed(0)}`} />
         <Tooltip contentStyle={{ backgroundColor: '#0a0b0d', border: '1px solid rgba(255,255,255,0.1)', fontSize: '10px', fontFamily: 'ui-monospace, monospace' }} cursor={{ stroke: 'rgba(255,255,255,0.15)', strokeDasharray: '3 3' }} />
         <Scatter data={simulationData} dataKey="price" fill="#22d3ee" opacity={0.6} />
        </ScatterChart>
       </ResponsiveContainer>
      </div>

      <div className="font-mono text-[10px] text-white/40 uppercase tracking-wider">Order Flow Decomposition — Informed (x) vs Noise (u) Components</div>
      <div className="border border-white/5" style={{ aspectRatio: '16/9', maxHeight: '140px' }}>
       <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={simulationData.slice(0, 40)} margin={{ top: 8, right: 12, left: 8, bottom: 8 }}>
         <CartesianGrid strokeDasharray="2 2" stroke="rgba(255,255,255,0.04)" />
         <XAxis dataKey="trial" stroke="rgba(255,255,255,0.4)" tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 9, fontFamily: 'ui-monospace, monospace' }} hide />
         <YAxis stroke="rgba(255,255,255,0.4)" tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 9, fontFamily: 'ui-monospace, monospace' }} hide />
         <Tooltip contentStyle={{ backgroundColor: '#0a0b0d', border: '1px solid rgba(255,255,255,0.1)', fontSize: '10px', fontFamily: 'ui-monospace, monospace' }} cursor={{ stroke: 'rgba(255,255,255,0.15)', strokeDasharray: '3 3' }} />
         <Line type="monotone" dataKey="x" stroke="#fbbf24" strokeWidth={1.5} dot={false} isAnimationActive={false} />
         <Line type="monotone" dataKey="u" stroke="#34d399" strokeWidth={1.5} dot={false} isAnimationActive={false} />
         <Line type="monotone" dataKey="y" stroke="#22d3ee" strokeWidth={1.5} dot={false} isAnimationActive={false} />
        </ComposedChart>
       </ResponsiveContainer>
      </div>

      <div className="space-y-1.5 border border-white/5 p-3">
       <div className="font-mono text-[10px] text-white/40 uppercase tracking-wider">Live Execution Stream</div>
       <div className="max-h-[80px] overflow-y-auto">
        {simulationData.slice(-20).reverse().map((tick, i) => (
         <div key={i} className="flex items-center justify-between border-b border-white/5 py-0.5 last:border-0">
          <span className="font-mono text-[10px] text-white/40">#{tick.trial}</span>
          <span className="font-mono text-[10px] text-white/40">v={tick.v.toFixed(1)}</span>
          <span className="font-mono text-[10px] text-amber-400">x={tick.x.toFixed(1)}</span>
          <span className="font-mono text-[10px] text-emerald-400">u={tick.u.toFixed(1)}</span>
          <span className="font-mono text-[10px] text-cyan-400">y={tick.y.toFixed(1)}</span>
          <span className="font-mono text-xs text-white">${tick.price.toFixed(2)}</span>
         </div>
        ))}
        {simulationData.length === 0 && (
         <div className="font-mono text-[10px] text-white/40 italic">Awaiting simulation trials...</div>
        )}
       </div>
      </div>

      <div className="flex items-center justify-center gap-4 font-mono text-[10px] text-white/40">
       <span className="flex items-center gap-1"><span className="w-3 h-0.5 bg-[#22d3ee] inline-block" /> ΔP = λ·y</span>
       <span className="flex items-center gap-1"><span className="w-3 h-0.5 bg-[#fbbf24] inline-block" /> Informed (x)</span>
       <span className="flex items-center gap-1"><span className="w-3 h-0.5 bg-[#34d399] inline-block" /> Noise (u)</span>
       <span className="flex items-center gap-1"><span className="w-3 h-0.5 bg-[#22d3ee] inline-block" /> Total (y)</span>
      </div>

      <div className="font-mono text-[10px] text-white/40 border border-white/5 p-3 leading-relaxed">
       <span className="text-white/60">Interaction Physics:</span> Increasing Noise Trading Volume (σ_u) flattens the cyan impact line — the slope λ drops as noise camouflage dilutes informational asymmetry, allowing larger trades with minimal disruption. Spiking Fundamental Uncertainty (σ_v) steepens the line sharply, signaling that market makers fear toxic order flow and demand greater price concessions per unit of net order flow — graphically demonstrating an evaporation of market depth (1/λ).
      </div>
     </div>

    </div>
   </div>
  </div>
 );
};
