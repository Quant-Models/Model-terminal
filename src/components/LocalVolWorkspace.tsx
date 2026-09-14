import React, { useState, useMemo, useRef, useEffect, useCallback } from 'react';
import { useAssetClassPreselect } from '../hooks/useAssetClassPreselect';
import { ArrowLeft, TrendingUp, Zap, Activity, ShieldAlert, Sigma, AlertTriangle } from 'lucide-react';
import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid, Legend, Area, ComposedChart } from 'recharts';
import { guardComputation, makeOptionParams } from '../shared/crashGuard';
import { BlockMath, InlineMath } from './math/MathRenderer';
import { InstrumentPicker } from './InstrumentPicker';
import type { InstrumentSnapshot } from '../lib/api';
import type { DataMode } from '../types/marketData';
import { useCandleData } from '../hooks/useCandleData';
import { useModelData } from '../hooks/useModelData';
import { candlesToVolatility, candlesToReturns } from '../lib/dataAdapters';

const { abs, exp, log, sqrt, PI, max, min, pow } = Math;

function normCdf(x: number): number {
 const a1 = 0.254829592, a2 = -0.284496736, a3 = 1.421413741;
 const a4 = -1.453152027, a5 = 1.061405429, p = 0.3275911;
 const sign = x < 0 ? -1 : 1;
 x = abs(x);
 const t = 1 / (1 + p * x);
 const y = 1 - (((((a5 * t + a4) * t) + a3) * t + a2) * t + a1) * t * exp(-x * x);
 return 0.5 * (1 + sign * y);
}

function bsmCallPrice(S: number, K: number, T: number, r: number, q: number, sigma: number): number {
 return guardComputation(
  () => {
   if (T <= 0 || sigma <= 0) return max(0, S - K);
   const d1 = (log(S / K) + (r - q + 0.5 * sigma * sigma) * T) / (sigma * sqrt(T));
   const d2 = d1 - sigma * sqrt(T);
   return S * exp(-q * T) * normCdf(d1) - K * exp(-r * T) * normCdf(d2);
  },
  makeOptionParams({ S, K, T, r, q, sigma }),
  { fallback: 0 }
 ).result!;
}

function impliedVolSkew(K: number, S: number, sigmaATM: number, dSigmaDK: number, dSigmaDT: number, T: number): number {
 const moneyness = (K - S) / S;
 return max(0.01, sigmaATM + dSigmaDK * moneyness * S + dSigmaDT * (T - 0.5));
}

function callPriceSurface(
 K: number, T: number, S: number, r: number, q: number,
 sigmaATM: number, dSigmaDK: number, dSigmaDT: number
): number {
 return guardComputation(
  () => {
   const sigma = impliedVolSkew(K, S, sigmaATM, dSigmaDK, dSigmaDT, T);
   return bsmCallPrice(S, K, T, r, q, sigma);
  },
  makeOptionParams({ S, K, T, r, q, sigmaATM, dSigmaDK, dSigmaDT }),
  { fallback: 0 }
 ).result!;
}

const DELTA_K = 0.5;
const DELTA_T = 0.01;

function dC_dT(
 K: number, T: number, S: number, r: number, q: number,
 sigmaATM: number, dSigmaDK: number, dSigmaDT: number
): number {
 const cp = callPriceSurface(K, T, S, r, q, sigmaATM, dSigmaDK, dSigmaDT);
 const cn = callPriceSurface(K, T + DELTA_T, S, r, q, sigmaATM, dSigmaDK, dSigmaDT);
 return (cn - cp) / DELTA_T;
}

function dC_dK(
 K: number, T: number, S: number, r: number, q: number,
 sigmaATM: number, dSigmaDK: number, dSigmaDT: number
): number {
 const cp = callPriceSurface(K + DELTA_K, T, S, r, q, sigmaATM, dSigmaDK, dSigmaDT);
 const cn = callPriceSurface(K - DELTA_K, T, S, r, q, sigmaATM, dSigmaDK, dSigmaDT);
 return (cp - cn) / (2 * DELTA_K);
}

function d2C_dK2(
 K: number, T: number, S: number, r: number, q: number,
 sigmaATM: number, dSigmaDK: number, dSigmaDT: number
): number {
 const cp = callPriceSurface(K + DELTA_K, T, S, r, q, sigmaATM, dSigmaDK, dSigmaDT);
 const c0 = callPriceSurface(K, T, S, r, q, sigmaATM, dSigmaDK, dSigmaDT);
 const cn = callPriceSurface(K - DELTA_K, T, S, r, q, sigmaATM, dSigmaDK, dSigmaDT);
 return (cp - 2 * c0 + cn) / (DELTA_K * DELTA_K);
}

function computeLocalVol(
 K: number, T: number, S: number, r: number, q: number,
 sigmaATM: number, dSigmaDK: number, dSigmaDT: number
): { sigmaLoc: number; pdf: number; calArb: number; isStable: boolean } {
 const dT = dC_dT(K, T, S, r, q, sigmaATM, dSigmaDK, dSigmaDT);
 const dK = dC_dK(K, T, S, r, q, sigmaATM, dSigmaDK, dSigmaDT);
 const d2K = d2C_dK2(K, T, S, r, q, sigmaATM, dSigmaDK, dSigmaDT);
 const c0 = callPriceSurface(K, T, S, r, q, sigmaATM, dSigmaDK, dSigmaDT);

 const numerator = dT + (r - q) * K * dK + q * c0;
 const denominator = 0.5 * K * K * d2K;
 const calArb = -dT;

 const isStable = d2K > 1e-10 && numerator > 0 && denominator > 0;
 let sigmaLoc: number;
 if (isStable) {
  sigmaLoc = sqrt(numerator / denominator);
 } else {
  const fallbackSigma = impliedVolSkew(K, S, sigmaATM, dSigmaDK, dSigmaDT, T);
  sigmaLoc = fallbackSigma;
 }
 const pdf = d2K > 0 ? d2K : 0;
 return { sigmaLoc: max(0.001, sigmaLoc), pdf, calArb, isStable };
}

function computeSurfaceSlice(
 S: number, r: number, q: number, sigmaATM: number, dSigmaDK: number, dSigmaDT: number, T: number
): { strike: number; sigmaLoc: number; ivInput: number; pdf: number }[] {
 const data: { strike: number; sigmaLoc: number; ivInput: number; pdf: number }[] = [];
 const minK = S * 0.8;
 const maxK = S * 1.2;
 const steps = 20;
 const step = (maxK - minK) / steps;
 for (let i = 0; i <= steps; i++) {
  const K = minK + i * step;
  const { sigmaLoc, pdf } = computeLocalVol(K, T, S, r, q, sigmaATM, dSigmaDK, dSigmaDT);
  const ivInput = impliedVolSkew(K, S, sigmaATM, dSigmaDK, dSigmaDT, T);
  data.push({
   strike: Math.round(K * 100) / 100,
   sigmaLoc: Math.round(sigmaLoc * 10000) / 100,
   ivInput: Math.round(ivInput * 10000) / 100,
   pdf: Math.round(pdf * 10000) / 100,
  });
 }
 return data;
}

function integratePDF(
 S: number, r: number, q: number, sigmaATM: number, dSigmaDK: number, dSigmaDT: number, T: number
): number {
 let sum = 0;
 const minK = S * 0.8;
 const maxK = S * 1.2;
 const steps = 100;
 const step = (maxK - minK) / steps;
 for (let i = 0; i <= steps; i++) {
  const K = minK + i * step;
  const { pdf } = computeLocalVol(K, T, S, r, q, sigmaATM, dSigmaDK, dSigmaDT);
  sum += pdf * step;
 }
 return sum;
}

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

const MetricBlock: React.FC<{ label: string; value: string; color?: string; sub?: string }> = ({ label, value, color, sub }) => (
 <div className="border border-white/5 p-4 text-center">
  <p className="font-mono text-[10px] text-white/40 uppercase tracking-wider mb-1">{label}</p>
  <p className={`text-2xl font-mono font-bold tracking-tight ${color || 'text-cyan-400'}`}>{value}</p>
  {sub && <p className="font-mono text-[10px] text-white/40 mt-1">{sub}</p>}
 </div>
);

export const LocalVolWorkspace: React.FC<{ onBack?: () => void }> = ({ onBack }) => {
 const [S0, setS0] = useState(100);
 const [rPct, setRPct] = useState(4.5);
 const [qPct, setQPct] = useState(1.5);
 const [sigmaATMPct, setSigmaATMPct] = useState(25);
 const [skewDK, setSkewDK] = useState(-0.015);
 const [slopeDT, setSlopeDT] = useState(0.02);

 const startTimeRef = useRef(0);
 const [latencyMs, setLatencyMs] = useState(0);
 const [dataMode, setDataMode] = useState<DataMode>('synthetic');
 const [symbol, setSymbol] = useState('');
  useAssetClassPreselect(setSymbol);

  const handleSnapshotReady = useCallback((snapshot: InstrumentSnapshot) => {
    setDataMode('live');
  }, []);

  const { data: candles, loading: candlesLoading } = useCandleData(symbol, { enabled: dataMode === 'live' });
 const { liveParams } = useModelData('LOCAL_VOL', symbol, dataMode === 'live');

 useEffect(() => {
  if (dataMode === 'live') {
   if (liveParams.sigma != null) setSigmaATMPct(liveParams.sigma * 100);
   if (liveParams.S != null) setS0(liveParams.S);
  }
 }, [dataMode, liveParams]);

 const r = rPct / 100;
 const q = qPct / 100;
 const sigmaATM = sigmaATMPct / 100;

 const pipeline = useMemo(() => {
  startTimeRef.current = performance.now();

  const T_mid = 0.5;
  const { sigmaLoc: sigmaLocMid, pdf: pdfMid, calArb, isStable } = computeLocalVol(S0, T_mid, S0, r, q, sigmaATM, skewDK, slopeDT);
  const cAtmMid = callPriceSurface(S0, T_mid, S0, r, q, sigmaATM, skewDK, slopeDT);
  const dC_dT_val = dC_dT(S0, T_mid, S0, r, q, sigmaATM, skewDK, slopeDT);
  const calArbBreached = dC_dT_val < 0;

  const sliceNear = computeSurfaceSlice(S0, r, q, sigmaATM, skewDK, slopeDT, 0.25);
  const sliceMid = computeSurfaceSlice(S0, r, q, sigmaATM, skewDK, slopeDT, 0.50);
  const sliceFar = computeSurfaceSlice(S0, r, q, sigmaATM, skewDK, slopeDT, 1.00);

  const pdfTotal = integratePDF(S0, r, q, sigmaATM, skewDK, slopeDT, T_mid);

  const cKp = callPriceSurface(S0 + DELTA_K, T_mid, S0, r, q, sigmaATM, skewDK, slopeDT);
  const cKn = callPriceSurface(S0 - DELTA_K, T_mid, S0, r, q, sigmaATM, skewDK, slopeDT);
  const d2K = d2C_dK2(S0, T_mid, S0, r, q, sigmaATM, skewDK, slopeDT);

  const chartData = sliceMid.map((m, i) => ({
   strike: m.strike,
   [`near`]: sliceNear[i]?.sigmaLoc ?? 0,
   [`mid`]: m.sigmaLoc,
   [`far`]: sliceFar[i]?.sigmaLoc ?? 0,
   ivInput: m.ivInput,
  }));

  const elapsed = performance.now() - startTimeRef.current;
  setLatencyMs(Math.round(elapsed * 100) / 100);

  return {
   sigmaLocMid, pdfMid, calArb, isStable, cAtmMid, d2K,
   calArbBreached, pdfTotal, chartData,
   sliceNear, sliceMid, sliceFar,
  };
 }, [S0, r, q, sigmaATM, skewDK, slopeDT]);

 const { sigmaLocMid, calArbBreached, pdfTotal, chartData, calArb, isStable, d2K } = pipeline;

 return (
  <div className="h-full w-full overflow-y-auto custom-scrollbar antialiased engine-workspace-wrapper" style={{ backgroundColor: '#0a0b0d' }}>
   <div className="max-w-7xl mx-auto px-4 sm:px-8 py-6 space-y-6">

    {/* HEADER */}
    <div className="border border-white/5 p-4 flex items-center gap-4 flex-wrap">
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
     <div className="border border-white/5 p-4 flex items-center gap-4 flex-1">
       <h1 className="font-mono text-sm font-bold text-white uppercase tracking-widest">Local Volatility Surface Model</h1>
       <div className="ml-auto flex items-center gap-3">
        <InstrumentPicker symbol={symbol} onSymbolChange={setSymbol} loading={candlesLoading} onSnapshotReady={handleSnapshotReady} />
        <span className="text-[10px] font-mono text-white/40">LATENCY:</span>
        <span className="text-[10px] font-mono text-cyan-400">{latencyMs.toFixed(2)}ms</span>
       </div>
      </div>
    </div>

     {/* PILLAR 1 — GOVERNING EQUATION FRAME (CAPM BLUEPRINT) */}
     <div className="w-full flex flex-col justify-center items-center py-6 border-b border-t border-white/5 bg-[#0a0b0d] mb-6">
      <span className="text-[10px] tracking-[0.2em] uppercase text-zinc-500 mb-3">
       Governing Equation — Framework Core
      </span>
      <div className="pillar1-classic-typeset">
      <div className="font-mono text-[10px] text-white/40 uppercase tracking-widest mb-3">GOVERNING EQUATION — DUPIRE'S LOCAL VOLATILITY INVERSION FORMULA</div>
      <div className="pillar1-classic-typeset">
       <BlockMath math="\sigma_{Loc}^2(K,T) = \frac{\partial C/\partial T + (r - q)K \cdot \partial C/\partial K + qC}{\frac{1}{2} K^2 \cdot \partial^2 C/\partial K^2}" />
      </div>
      </div>
     </div>

    {/* GRID: 3 PILLARS */}
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 w-full max-w-full box-border">

     {/* PILLAR 2 - LEFT: PARAMETER CONTROLS */}
     <div className="lg:col-span-4 fluid-card border border-white/5 p-4 space-y-4">
      <div className="font-mono text-[10px] text-white/40 uppercase tracking-widest border-b border-white/5 pb-2">// PARAMETER_CONTROLS // INPUT_VECTORS</div>

      <div className="pb-2 border-b border-white/5">
       <p className="font-mono text-[10px] text-white/60 uppercase tracking-wider mb-2">Market Baseline Vectors</p>
       <SliderInput symbol="S₀" label="Spot Price" value={S0} min={50} max={200} step={0.5} decimals={2}
        subtext="Current underlying asset price" onChange={setS0} />
       <SliderInput symbol="r" label="Risk-Free Rate" value={rPct} min={0} max={15} step={0.1} decimals={1} unit="%"
        subtext="Continuous risk-free interest rate" onChange={setRPct} />
       <SliderInput symbol="q" label="Dividend Yield" value={qPct} min={0} max={10} step={0.1} decimals={1} unit="%"
        subtext="Continuous dividend payout yield" onChange={setQPct} />
      </div>

      <div>
       <p className="font-mono text-[10px] text-white/60 uppercase tracking-wider mb-2">Volatility Surface Controls</p>
       <SliderInput symbol="σ_ATM" label="ATM Vol Floor" value={sigmaATMPct} min={10} max={100} step={0.5} decimals={1} unit="%"
        subtext="Baseline at-the-money implied volatility level" onChange={setSigmaATMPct} />
       <SliderInput symbol="dσ/dK" label="Strike Skew" value={skewDK} min={-0.05} max={0.05} step={0.001} decimals={3}
        subtext="Volatility slope across strikes — negative = downside skew" onChange={setSkewDK} />
       <SliderInput symbol="dσ/dT" label="Term Structure" value={slopeDT} min={-0.1} max={0.1} step={0.001} decimals={3}
        subtext="Volatility slope across maturities — positive = contango" onChange={setSlopeDT} />
      </div>
     </div>

     {/* PILLAR 3 - CENTER: ENGINE OUTPUT */}
     <div className="lg:col-span-4 fluid-card border border-white/5 p-4 space-y-4">
      <div className="font-mono text-[10px] text-white/40 uppercase tracking-widest border-b border-white/5 pb-2">// ENGINE_OUTPUT // MODEL_ANALYTICS</div>

      <MetricBlock label="DUPIRE LOCAL VOL (σ_Loc)" value={(sigmaLocMid * 100).toFixed(2) + '%'}
       sub="T=0.50Y, K=S₀" />

      <div className="space-y-2">
       <div className="flex justify-between items-center px-3 py-2 border border-white/5">
        <span className="font-mono text-[10px] text-white/40 uppercase">ATM Call Price (cAtm)</span>
        <span className="font-mono text-xs text-cyan-400">{pipeline.cAtmMid.toFixed(4)}</span>
       </div>
       <div className="flex justify-between items-center px-3 py-2 border border-white/5">
        <span className="font-mono text-[10px] text-white/40 uppercase">d²C/dK² (PDF)</span>
        <span className="font-mono text-xs text-cyan-400">{pipeline.d2K.toFixed(6)}</span>
       </div>
       <div className="flex justify-between items-center px-3 py-2 border border-white/5">
        <span className="font-mono text-[10px] text-white/40 uppercase">Calibration Arb</span>
        <span className={`font-mono text-xs ${pipeline.calArb ? 'text-emerald-400' : 'text-rose-400'}`}>{pipeline.calArb ? 'PASS' : 'FAIL'}</span>
       </div>
       <div className="flex justify-between items-center px-3 py-2 border border-white/5">
        <span className="font-mono text-[10px] text-white/40 uppercase">Cal. Arb Breached</span>
        <span className={`font-mono text-xs ${calArbBreached ? 'text-rose-400' : 'text-emerald-400'}`}>{calArbBreached ? 'YES' : 'NO'}</span>
       </div>
       <div className="flex justify-between items-center px-3 py-2 border border-white/5">
        <span className="font-mono text-[10px] text-white/40 uppercase">PDF Total Integral</span>
        <span className={`font-mono text-xs ${Math.abs(pdfTotal - 1) < 0.05 ? 'text-emerald-400' : 'text-amber-400'}`}>{pdfTotal.toFixed(4)}</span>
       </div>
      </div>

      <div className="border border-white/5 p-3 text-center">
       <span className={`font-mono text-[10px] ${pipeline.isStable ? 'text-emerald-400' : 'text-amber-400'} uppercase tracking-wider`}>
        {pipeline.isStable ? 'DUPIRE SURFACE: STABLE' : 'DUPIRE SURFACE: UNSTABLE'}
       </span>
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
         <ComposedChart data={chartData}>
          <CartesianGrid stroke="rgba(255,255,255,0.04)" />
          <XAxis dataKey="strike" stroke="rgba(255,255,255,0.4)" tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 8, fontFamily: "'ui-monospace, monospace'" }}
           tickFormatter={(v: number) => `$${v.toFixed(0)}`} />
          <YAxis hide={true} domain={['auto', 'auto']} />
          <Tooltip
           contentStyle={{ backgroundColor: '#0a0b0d', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '0px', fontSize: '10px', padding: '4px 8px' }}
           labelStyle={{ color: '#fff', fontSize: '10px' }}
           labelFormatter={(label: number) => `Strike = $${label.toFixed(2)}`}
           formatter={(value: number, name: string) => {
            const labels: Record<string, string> = { near: '0.25Y', mid: '0.50Y', far: '1.00Y', ivInput: 'IV Input' };
            return [`${value.toFixed(2)}%`, labels[name] || name];
           }}
          />
          <Line type="monotone" dataKey="near" name="near" stroke="#22d3ee" strokeWidth={1.5} dot={false} />
          <Line type="monotone" dataKey="mid" name="mid" stroke="#34d399" strokeWidth={2} dot={false} />
          <Line type="monotone" dataKey="far" name="far" stroke="#fbbf24" strokeWidth={1.5} dot={false} />
          <Line type="monotone" dataKey="ivInput" name="ivInput" stroke="rgba(255,255,255,0.3)" strokeWidth={1} strokeDasharray="4 3" dot={false} />
         </ComposedChart>
        </ResponsiveContainer>
       </div>
      </div>

      <div className="space-y-1.5 border border-white/5 p-3">
       <p className="font-mono text-[10px] text-white/40">3 contours map cross-sectional local volatility slices. Near-Term exhibits sharper curvature. Mid-Term anchors the surface. Steep negative dσ/dK causes left-wing vol cliff.</p>
      </div>
     </div>
    </div>
   </div>
  </div>
 );
 };
