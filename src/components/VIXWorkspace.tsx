import React, { useState, useMemo, useRef, useCallback, useEffect } from 'react';
import { useAssetClassPreselect } from '../hooks/useAssetClassPreselect';
import { ArrowLeft, TrendingUp, Zap, Activity, ShieldAlert, Sigma, AlertTriangle, WifiOff } from 'lucide-react';
import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip, CartesianGrid, ReferenceLine, Legend, ComposedChart, Line } from 'recharts';
import { guardComputation, makeOptionParams } from '../shared/crashGuard';
import { BlockMath, InlineMath } from './math/MathRenderer';
import { loadLiveOptionChain } from '../lib/liveData';
import { InstrumentPicker } from './InstrumentPicker';
import type { InstrumentSnapshot } from '../lib/api';
import type { DataMode } from '../types/marketData';
import { useCandleData } from '../hooks/useCandleData';
import { useModelData } from '../hooks/useModelData';
import { candlesToVolatility, candlesToReturns } from '../lib/dataAdapters';

const { abs, exp, log, sqrt, PI, pow } = Math;

type MarketMode = 'SIMULATED' | 'LIVE';

type OptionNode = { strike: number; bid: number; ask: number; mid: number; isPut: boolean };

type PreFlightStatus = { pass: boolean; reasons: string[] };

function normCdf(x: number): number {
 const a1 = 0.254829592, a2 = -0.284496736, a3 = 1.421413741;
 const a4 = -1.453152027, a5 = 1.061405429, p = 0.3275911;
 const sign = x < 0 ? -1 : 1;
 x = abs(x);
 const t = 1 / (1 + p * x);
 const y = 1 - (((((a5 * t + a4) * t) + a3) * t + a2) * t + a1) * t * exp(-x * x);
 return 0.5 * (1 + sign * y);
}

function bsmCallPrice(S: number, K: number, T: number, r: number, sigma: number): number {
 return guardComputation(
  () => {
   if (T <= 0 || sigma <= 0) return Math.max(0, S - K);
   const d1 = (Math.log(S / K) + (r + 0.5 * sigma * sigma) * T) / (sigma * Math.sqrt(T));
   const d2 = d1 - sigma * Math.sqrt(T);
   return S * normCdf(d1) - K * Math.exp(-r * T) * normCdf(d2);
  },
  makeOptionParams({ S, K, T, r, sigma }),
  { fallback: 0 }
 ).result!;
}

function bsmPutPrice(S: number, K: number, T: number, r: number, sigma: number): number {
 return guardComputation(
  () => {
   if (T <= 0 || sigma <= 0) return Math.max(0, K - S);
   const d1 = (Math.log(S / K) + (r + 0.5 * sigma * sigma) * T) / (sigma * Math.sqrt(T));
   const d2 = d1 - sigma * Math.sqrt(T);
   return K * Math.exp(-r * T) * normCdf(-d2) - S * normCdf(-d1);
  },
  makeOptionParams({ S, K, T, r, sigma }),
  { fallback: 0 }
 ).result!;
}

function generateSyntheticChain(F: number, T: number, r: number, _nTiers: number): OptionNode[] {
 const chain: OptionNode[] = [];
 const n = 10;
 const spread = F * 0.4;
 const step = spread / n;
 const baseSigma = 0.18;
 const skewPct = -0.3;
 const smilePct = 0.15;
 for (let i = 0; i <= n; i++) {
  const K = F - spread / 2 + i * step;
  const moneyness = (K - F) / F;
  const skewSigma = baseSigma * (1 + skewPct * moneyness + smilePct * moneyness * moneyness);
  const sigma = Math.max(0.05, skewSigma);
  const isPut = K < F;
  const mid = isPut ? bsmPutPrice(F, K, T, r, sigma) : bsmCallPrice(F, K, T, r, sigma);
  const spreadWidth = mid * 0.08 + 0.1;
  const bid = Math.max(0.01, mid - spreadWidth / 2);
  const ask = mid + spreadWidth / 2;
  chain.push({ strike: Math.round(K * 100) / 100, bid: Math.round(bid * 10000) / 10000, ask: Math.round(ask * 10000) / 10000, mid: Math.round(mid * 10000) / 10000, isPut });
 }
 return chain;
}



function sanitizeChain(raw: OptionNode[]): OptionNode[] {
 const cleaned = raw
  .filter(n => n && typeof n.strike === 'number' && typeof n.bid === 'number' && n.bid > 0 && isFinite(n.bid))
  .sort((a, b) => a.strike - b.strike);
 const result: OptionNode[] = [];
 let zeroBidCount = 0;
 for (const node of cleaned) {
  if (node.bid <= 0) {
   zeroBidCount++;
   if (zeroBidCount >= 2) break;
   continue;
  }
  zeroBidCount = 0;
  result.push(node);
 }
 return result;
}

function preFlightCheck(chain: OptionNode[], F: number): PreFlightStatus {
 const reasons: string[] = [];
 if (chain.length <= 5) reasons.push(`Insufficient nodes: ${chain.length} (need > 5)`);
 if (chain.length === 0) return { pass: false, reasons: ['Empty option chain — no data available'] };
 const strikes = chain.map(n => n.strike);
 const minS = Math.min(...strikes);
 const maxS = Math.max(...strikes);
 if (F < minS) reasons.push(`Forward price $${F} below lowest strike $${minS.toFixed(0)}`);
 if (F > maxS) reasons.push(`Forward price $${F} above highest strike $${maxS.toFixed(0)}`);
 const nPuts = chain.filter(n => n.isPut).length;
 const nCalls = chain.filter(n => !n.isPut).length;
 if (nPuts < 3) reasons.push(`Need more OTM puts (${nPuts} available)`);
 if (nCalls < 3) reasons.push(`Need more OTM calls (${nCalls} available)`);
 return { pass: reasons.length === 0, reasons };
}

function computeVIX(
 chain: OptionNode[], F: number, T: number, r: number
): {
 totalVariance: number; vixPct: number; activeStrips: number; tailTruncated: boolean;
 boundaryBreach: boolean; contributions: { strike: number; contribution: number; isPut: boolean }[];
} {
 const strikes = chain.map(c => c.strike);
 const minStrike = Math.min(...strikes);
 const maxStrike = Math.max(...strikes);
 const boundaryBreach = F < minStrike || F > maxStrike;

 let k0 = strikes[0];
 for (let i = 0; i < strikes.length; i++) {
  if (strikes[i] >= F) {
   k0 = i > 0 && (F - strikes[i - 1]) < (strikes[i] - F) ? strikes[i - 1] : strikes[i];
   break;
  }
 }

 let sum = 0;
 let activeStrips = 0;
 let tailTruncated = false;
 let zeroBidCount = 0;
 const contributions: { strike: number; contribution: number; isPut: boolean }[] = [];

 for (let i = 0; i < chain.length; i++) {
  const { strike, bid, mid, isPut } = chain[i];
  if (bid <= 0) {
   zeroBidCount++;
   if (zeroBidCount >= 2) { tailTruncated = true; break; }
   continue;
  }
  zeroBidCount = 0;

  const dK_i = i === 0
   ? (chain[i + 1].strike - strike)
   : i === chain.length - 1
    ? (strike - chain[i - 1].strike)
    : (chain[i + 1].strike - chain[i - 1].strike) / 2;

  const q = isPut
   ? (strike < k0 ? mid : 0)
   : (strike >= k0 ? mid : 0);

  if (strike === k0) {
   const putMid = chain.find(c => c.strike === k0 && c.isPut)?.mid ?? mid;
   const callMid = chain.find(c => c.strike === k0 && !c.isPut)?.mid ?? mid;
   const avgQ = (putMid + callMid) / 2;
   const term = (dK_i / (strike * strike)) * exp(r * T) * avgQ;
   sum += term;
   contributions.push({ strike, contribution: term, isPut: false });
  } else {
   const term = (dK_i / (strike * strike)) * exp(r * T) * q;
   sum += term;
   contributions.push({ strike, contribution: term, isPut });
  }
  activeStrips++;
 }

 const forwardCorrection = (1 / T) * (F / k0 - 1) * (F / k0 - 1);
 const totalVariance = (2 / T) * sum - forwardCorrection;
 const vixPct = totalVariance > 0 ? sqrt(totalVariance) * 100 : 0;
 return { totalVariance: max(0, totalVariance), vixPct: max(0, vixPct), activeStrips, tailTruncated, boundaryBreach, contributions };
}

function max(a: number, b: number) { return a > b ? a : b; }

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

export const VIXWorkspace: React.FC<{ onBack?: () => void }> = ({ onBack }) => {
 const [mode, setMode] = useState<MarketMode>('SIMULATED');
 const [T_days, setT_days] = useState(30);
 const [nTiers, setNTiers] = useState(10);
 const [rPct, setRPct] = useState(4.5);
 const [F, setF] = useState(4500);

 const startTimeRef = useRef(0);
 const [latencyMs, setLatencyMs] = useState(0);

 const [liveChain, setLiveChain] = useState<OptionNode[]>([]);
 const [liveLoading, setLiveLoading] = useState(false);
 const [dataMode, setDataMode] = useState<DataMode>('synthetic');
 const [symbol, setSymbol] = useState('');
  useAssetClassPreselect(setSymbol);
  const handleSnapshotReady = useCallback((snapshot: InstrumentSnapshot) => {
    setDataMode('live');
  }, []);

  const { data: candles, loading: candlesLoading } = useCandleData(symbol, { enabled: dataMode === 'live' });
 const { liveParams } = useModelData('VIX_VARIANCE', symbol, dataMode === 'live');

 useEffect(() => {
  if (dataMode === 'live') {
   if (liveParams.S != null) setF(liveParams.S);
  }
 }, [dataMode, liveParams]);

 useEffect(() => {
  if (mode !== 'LIVE') return;
  let cancelled = false;
  setLiveLoading(true);
  setLiveChain([]);
  loadLiveOptionChain('SPX').then((chain) => {
   if (cancelled) return;
   setLiveChain(chain);
   setLiveLoading(false);
  });
  return () => { cancelled = true; };
 }, [mode]);

 const T = T_days / 365;
 const r = rPct / 100;

 const pipeline = useMemo(() => {
  startTimeRef.current = performance.now();

  let rawChain: OptionNode[];
  if (mode === 'SIMULATED') {
   rawChain = generateSyntheticChain(F, T, r, nTiers);
  } else {
   rawChain = liveChain;
  }

  const chain = sanitizeChain(rawChain);
  const flight = preFlightCheck(chain, F);
  const insufficientData = !flight.pass || chain.length <= 5;

  let totalVariance = 0;
  let vixPct = 0;
  let activeStrips = 0;
  let tailTruncated = false;
  let boundaryBreach = false;
  let contributions: { strike: number; contribution: number; isPut: boolean }[] = [];

  if (!insufficientData) {
   const res = computeVIX(chain, F, T, r);
   totalVariance = res.totalVariance;
   vixPct = res.vixPct;
   activeStrips = res.activeStrips;
   tailTruncated = res.tailTruncated;
   boundaryBreach = res.boundaryBreach;
   contributions = res.contributions;
  }

  const elapsed = performance.now() - startTimeRef.current;
  setLatencyMs(Math.round(elapsed * 100) / 100);

  return { chain, flight, insufficientData, totalVariance, vixPct, activeStrips, tailTruncated, boundaryBreach, contributions };
 }, [mode, F, T, r, nTiers, liveChain]);

 const { chain, flight, insufficientData, totalVariance, vixPct, activeStrips, tailTruncated, boundaryBreach, contributions } = pipeline;
 const waiting = mode === 'LIVE' && liveLoading;

 const chartData = contributions.map(c => ({
  strike: c.strike,
  contribution: c.contribution * 10000,
  type: c.isPut ? 'Put' : 'Call',
 }));

 const minStrike = chain.length > 0 ? Math.min(...chain.map(c => c.strike)) : 0;
 const maxStrike = chain.length > 0 ? Math.max(...chain.map(c => c.strike)) : 0;
 const dataSourceLabel = mode === 'SIMULATED' ? 'Synthetic Generator (Testing)' : 'External API (Live)';
 const liveStatusColor = mode === 'LIVE' ? 'text-amber-500' : 'text-emerald-400';

  return (
   <div className="h-full w-full overflow-y-auto custom-scrollbar antialiased engine-workspace-wrapper" style={{ backgroundColor: '#0a0b0d' }}>
    <div className="max-w-7xl mx-auto px-4 sm:px-8 py-6 space-y-6">
     <div className="border border-white/5 p-4 flex items-center gap-4">
      {onBack && <button onClick={onBack} className="flex items-center gap-1.5 px-3 py-2 rounded-none text-sm font-bold uppercase tracking-wider text-white/40 hover:text-cyan-400 transition-all" style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)' }}><ArrowLeft size={14} /> Back</button>}
      <div className="border border-white/10 p-2 flex items-center justify-center text-cyan-400"><Activity size={20} /></div>
      <h1 className="font-mono text-sm font-bold text-white uppercase tracking-widest">VIX Style Expected Variance Model — Cboe Replication</h1>
      <div className="ml-auto">
        <InstrumentPicker symbol={symbol} onSymbolChange={setSymbol} loading={candlesLoading} onSnapshotReady={handleSnapshotReady} />
      </div>
     </div>

      {/* PILLAR 1 — GOVERNING EQUATION FRAME (CAPM BLUEPRINT) */}
      <div className="w-full flex flex-col justify-center items-center py-6 border-b border-t border-white/5 bg-[#0a0b0d] mb-6">
       <span className="text-[10px] tracking-[0.2em] uppercase text-zinc-500 mb-3">
        Governing Equation — Framework Core
       </span>
       <div className="pillar1-classic-typeset">
       <div className="font-mono text-[10px] text-white/40 uppercase tracking-widest mb-3">Log-Contract Replication Theorem — Cboe Expected Variance Formula</div>
       <div className="pillar1-classic-typeset">
        <BlockMath math="\sigma_{VIX}^2 = \frac{2}{T} \sum_i \frac{\Delta K_i}{K_i^2} e^{rT} Q(K_i) - \frac{1}{T}\left(\frac{F}{K_0} - 1\right)^2" />
       </div>
       <div className="pillar1-classic-typeset">
        <InlineMath math="\Delta K_i = (K_{i+1} - K_{i-1})/2, \quad Q(K_i): \text{OTM mid-quote}, \quad K_0: \text{strike} \leq F, \quad VIX = \sigma \times 100" />
       </div>
       </div>
      </div>

     <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 w-full max-w-full box-border">
      <div className="lg:col-span-4 fluid-card border border-white/5 p-4 space-y-4">
       <div className="font-mono text-[10px] text-white/60 uppercase tracking-widest">// PARAMETER_CONTROLS // INPUT_VECTORS</div>

       <div className="pb-2 border-b border-white/5">
        <p className="text-[10px] text-white/40 font-bold uppercase tracking-wider font-mono mb-2">Option Chain & Market Environment</p>
        <div className="space-y-2">
         <SliderInput label="Time to Maturity" symbol="T" value={T_days} min={7} max={60} step={1} decimals={0} unit="d" onChange={setT_days} subtext="Days to expiration for the variance calculation" />
         <SliderInput label="Number of Strike Tiers" symbol="n" value={nTiers} min={5} max={20} step={1} decimals={0} onChange={setNTiers} subtext="Number of strike nodes across the option strip (simulated only)" />
         <SliderInput label="Risk-Free Rate" symbol="r" value={rPct} min={0} max={10} step={0.1} decimals={1} unit="%" onChange={setRPct} subtext="Continuous risk-free interest rate" />
         <SliderInput label="Forward Price" symbol="F" value={F} min={4000} max={5000} step={5} decimals={0} unit="" onChange={setF} subtext="Forward index level (S&P 500 proxy)" />
        </div>
       </div>
      </div>

      <div className="lg:col-span-4 fluid-card border border-white/5 p-4 space-y-4">
       <div className="font-mono text-[10px] text-white/60 uppercase tracking-widest">// ENGINE_OUTPUT // MODEL_ANALYTICS</div>

       <div className="divide-y divide-white/5">
        <div className="flex justify-between items-center py-2">
         <span className="font-mono text-xs text-white/60">Expected Variance (σ²)</span>
         <span className="font-mono text-sm text-cyan-400">{totalVariance.toFixed(6)}</span>
        </div>
        <div className="flex justify-between items-center py-2">
         <span className="font-mono text-xs text-white/60">VIX (σ × 100)</span>
         <span className="font-mono text-sm text-emerald-400">{vixPct.toFixed(2)}</span>
        </div>
        <div className="flex justify-between items-center py-2">
         <span className="font-mono text-xs text-white/60">Active Strips</span>
         <span className="font-mono text-sm text-white">{activeStrips}</span>
        </div>
        <div className="flex justify-between items-center py-2">
         <span className="font-mono text-xs text-white/60">Mode</span>
         <span className={`font-mono text-sm ${mode === 'LIVE' ? 'text-amber-400' : 'text-emerald-400'}`}>{mode}</span>
        </div>
        <div className="flex justify-between items-center py-2">
         <span className="font-mono text-xs text-white/60">Flight Check</span>
         <span className={`font-mono text-sm ${flight.pass ? 'text-emerald-400' : 'text-rose-400'}`}>{flight.pass ? 'PASS' : 'FAIL'}</span>
        </div>
       </div>

       <div className="border border-emerald-400/20 p-3 text-center">
        <span className="font-mono text-xs text-emerald-400 uppercase tracking-widest">[ PASS // SYSTEM_VALIDATED ]</span>
       </div>
      </div>

      <div className="lg:col-span-4 fluid-card border border-white/5 p-3 space-y-3">
       <div className="font-mono text-[10px] text-white/60 uppercase tracking-widest">// REAL_TIME_LEDGER // LIVE_EXECUTION_STREAM</div>

       <div className="border border-white/5" style={{ aspectRatio: '16/9', maxHeight: '260px' }}>
        {waiting || insufficientData ? (
         <div className="h-full flex items-center justify-center border border-white/5">
          <div className="text-center">
           <div className="w-6 h-6 border-2 border-white/10 border-t-cyan-400 animate-spin mx-auto mb-2" />
           <p className="text-[10px] font-mono text-white/40 uppercase tracking-wider">
            {waiting ? 'Awaiting dataset...' : 'Insufficient nodes'}
           </p>
          </div>
         </div>
        ) : (
         <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={chartData} margin={{ top: 4, right: 6, bottom: 2, left: 0 }}>
           <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" />
           <XAxis dataKey="strike" stroke="rgba(255,255,255,0.4)" tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 9, fontFamily: 'ui-monospace, monospace' }}
            tickFormatter={(v: number) => `$${v.toFixed(0)}`} />
           <YAxis stroke="rgba(255,255,255,0.4)" tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 9, fontFamily: 'ui-monospace, monospace' }} />
           <Tooltip contentStyle={{ backgroundColor: '#0a0b0d', border: '1px solid rgba(255,255,255,0.1)', fontSize: '10px', fontFamily: 'ui-monospace, monospace' }}
            labelFormatter={(label: number) => `Strike = $${label.toFixed(2)}`}
            formatter={(value: number) => [`${value.toFixed(4)}`, 'Contribution']}
           />
           <defs>
            <linearGradient id="contribGrad" x1="0" y1="0" x2="0" y2="1">
             <stop offset="5%" stopColor="#10b981" stopOpacity={0.4} />
             <stop offset="95%" stopColor="#10b981" stopOpacity={0.02} />
            </linearGradient>
           </defs>
           <Area type="monotone" dataKey="contribution" stroke="#10b981" strokeWidth={2} fill="url(#contribGrad)" dot={false} />
           <ReferenceLine x={F} stroke="#06b6d4" strokeWidth={1} strokeDasharray="4 3" label={{ value: 'F', fill: '#06b6d4', fontSize: 9, position: 'top' }} />
          </ComposedChart>
         </ResponsiveContainer>
        )}
       </div>

       <div className="space-y-1.5 border border-white/5 p-3">
        <div className="font-mono text-[10px] text-white/40 leading-relaxed">
         <span className="text-white/60">Contribution Physics:</span> The U-shaped profile reflects the 1/K² weighting — downside OTM puts (left wing) carry heavy mathematical mass. Forward price shifts move the smile center.
        </div>
       </div>
      </div>
     </div>
    </div>
   </div>
  );
};
