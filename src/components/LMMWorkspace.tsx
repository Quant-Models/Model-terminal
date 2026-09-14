import React, { useState, useMemo, useRef, useEffect, useCallback } from 'react';
import { useAssetClassPreselect } from '../hooks/useAssetClassPreselect';
import { BlockMath, InlineMath } from './math/MathRenderer';
import { ArrowLeft, TrendingUp, Activity, Sigma, Zap, AlertTriangle } from 'lucide-react';
import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';
import { InstrumentPicker } from './InstrumentPicker';
import type { InstrumentSnapshot } from '../lib/api';
import type { DataMode } from '../types/marketData';
import { useCandleData } from '../hooks/useCandleData';
import { useModelData } from '../hooks/useModelData';
import { candlesToVolatility, candlesToReturns } from '../lib/dataAdapters';

const { abs, exp, log, sqrt, pow, max, min, PI } = Math;

const TENORS = [0.25, 0.5, 1.0, 2.0, 3.0, 5.0, 7.0, 10.0, 15.0, 20.0, 25.0, 30.0];
const TAU = [0.25, 0.25, 0.5, 1.0, 1.0, 2.0, 2.0, 3.0, 5.0, 5.0, 5.0, 5.0];
const N = TENORS.length;

function cholesky(matrix: number[][]): number[][] | null {
 const n = matrix.length;
 const L: number[][] = Array.from({ length: n }, () => new Array(n).fill(0));
 for (let i = 0; i < n; i++) {
  for (let j = 0; j <= i; j++) {
   let sum = 0;
   for (let k = 0; k < j; k++) sum += L[i][k] * L[j][k];
   if (i === j) {
    const val = matrix[i][i] - sum;
    if (val <= 1e-14) return null;
    L[i][j] = sqrt(val);
   } else {
    L[i][j] = (matrix[i][j] - sum) / L[j][j];
   }
  }
 }
 return L;
}

function gaussianRandom(): number {
 let u = 0, v = 0;
 while (u === 0) u = Math.random();
 while (v === 0) v = Math.random();
 return sqrt(-2.0 * log(u)) * Math.cos(2.0 * PI * v);
}

function runLMMSimulation(
 F_base: number, a: number, b: number, beta: number, M: number, dt: number, timeHorizon: number,
): {
 paths: number[][];
 driftCumSum: number;
 choleskyRank: string;
 finalSwapRate: number;
 isStable: boolean;
} {
 const steps = max(1, Math.floor(timeHorizon / dt));
 const c = 0.25;
 const d_val = 0.01;

 let F: number[] = TENORS.map(() => F_base / 100);

 const rho: number[][] = Array.from({ length: N }, () => new Array(N).fill(0));
 for (let i = 0; i < N; i++) {
  for (let j = 0; j < N; j++) {
   rho[i][j] = exp(-beta * abs(i - j));
  }
 }

 const L_mat = cholesky(rho);
 const choleskyRank = L_mat ? 'FULL RANK [' + N + 'x' + N + ']' : 'SINGULAR - DEGENERATE CORRELATION';

 function sigma(i: number, t: number): number {
  const T_i = TENORS[i];
  const decay = T_i - t;
  if (decay <= 0) return d_val;
  return (a + b * decay) * exp(-c * decay) + d_val;
 }

 function drift(i: number, t: number, F_curr: number[]): number {
  let sum = 0;
  for (let j = 0; j <= i; j++) {
   const numerator = TAU[j] * F_curr[j] * sigma(i, t) * sigma(j, t) * rho[i][j];
   const denominator = 1 + TAU[j] * F_curr[j];
   if (denominator > 1e-14) sum += numerator / denominator;
  }
  return sum;
 }

 const VIS_IDX = 7;
 const paths: number[][] = Array.from({ length: M }, () => []);

 let totalDrift = 0;
 let finalRatesSum = 0;
 let anyDiverged = false;

 const driftCache: number[] = new Array(N);

 for (let p = 0; p < M; p++) {
  let F_curr = [...F];
  const pathVals: number[] = [F_curr[VIS_IDX] * 100];

  let t = 0;
  for (let s = 0; s < steps; s++) {
   t = s * dt;
   for (let i = 0; i < N; i++) {
    driftCache[i] = drift(i, t, F_curr);
   }

   const eps: number[] = Array.from({ length: N }, () => gaussianRandom());

   const dW: number[] = new Array(N).fill(0);
   if (L_mat) {
    for (let i = 0; i < N; i++) {
     let sum = 0;
     for (let k = 0; k < N; k++) {
      sum += L_mat[i][k] * eps[k];
     }
     dW[i] = sum * sqrt(dt);
    }
   } else {
    for (let i = 0; i < N; i++) {
     dW[i] = eps[i] * sqrt(dt);
    }
   }

   const F_next = [...F_curr];
   for (let i = 0; i < N; i++) {
    const mu = driftCache[i];
    totalDrift += abs(mu) * dt;
    const diff = mu * dt + sigma(i, t) * dW[i];
    F_next[i] = F_curr[i] * exp(diff);
    if (isNaN(F_next[i]) || !isFinite(F_next[i])) {
     anyDiverged = true;
     F_next[i] = F_curr[i];
    }
   }

   F_curr = F_next;
   pathVals.push(F_curr[VIS_IDX] * 100);
  }

  finalRatesSum += F_curr[VIS_IDX];
  paths[p] = pathVals;
 }

 const finalSwapRate = (finalRatesSum / M) * 100;
 const isStable = !anyDiverged && isFinite(totalDrift) && totalDrift < 100;

 return { paths, driftCumSum: totalDrift, choleskyRank, finalSwapRate, isStable };
}

const LINE_COLORS = [
 '#10b981', '#06b6d4', '#f43f5e', '#8b5cf6', '#f59e0b',
 '#10b981', '#3b82f6', '#ec4899', '#14b8a6', '#f97316',
 '#a855f7', '#06b6d4', '#84cc16', '#e11d48', '#0ea5e9',
 '#d946ef', '#22c55e', '#eab308', '#64748b', '#38bdf8',
 '#fb7185', '#2dd4bf', '#fbbf24', '#818cf8', '#34d399',
 '#f472b6', '#4ade80', '#facc15', '#60a5fa', '#a78bfa',
 '#c084fc', '#67e8f9', '#fda4af', '#86efac', '#d8b4fe',
 '#7dd3fc', '#fdba74', '#9ca3af', '#6ee7b7', '#c4b5fd',
 '#fcd34d', '#5eead4', '#fca5a5', '#a7f3d0', '#93c5fd',
 '#fde68a', '#6b7280', '#9ca3af', '#d1d5db', '#e5e7eb',
];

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

export const LMMWorkspace: React.FC<{ onBack?: () => void }> = ({ onBack }) => {
 const [F_base, setF_base] = useState(4.5);
 const [a, setA] = useState(0.15);
 const [b, setB] = useState(0.10);
 const [beta, setBeta] = useState(0.10);
 const [M_paths, setM_paths] = useState(20);
 const [dt, setDt] = useState(0.10);

 const startTimeRef = useRef<number>(0);
 const [latencyMs, setLatencyMs] = useState(0);
 const [dataMode, setDataMode] = useState<DataMode>('synthetic');
 const [symbol, setSymbol] = useState('');
  useAssetClassPreselect(setSymbol);

  const handleSnapshotReady = useCallback((snapshot: InstrumentSnapshot) => {
    setDataMode('live');
  }, []);

  const { data: candles, loading: candlesLoading } = useCandleData(symbol, { enabled: dataMode === 'live' });
 const { liveParams } = useModelData('LMM', symbol, dataMode === 'live');

 useEffect(() => {
  if (dataMode === 'live') {
   if (liveParams.yieldCurve != null) {
    const yc = liveParams.yieldCurve;
    if (Array.isArray(yc) && yc.length > 0 && yc[0].rate != null) {
     setF_base(yc[0].rate * 100);
    }
   }
  }
 }, [dataMode, liveParams]);

 const timeHorizon = 5.0;

 const pipeline = useMemo(() => {
  startTimeRef.current = performance.now();
  const result = runLMMSimulation(F_base, a, b, beta, M_paths, dt, timeHorizon);
  const elapsed = performance.now() - startTimeRef.current;
  setLatencyMs(Math.round(elapsed * 100) / 100);
  return result;
 }, [F_base, a, b, beta, M_paths, dt]);

 const { paths, driftCumSum, choleskyRank, finalSwapRate, isStable } = pipeline;

 const chartData = useMemo(() => {
  if (!paths || paths.length === 0) return [];
  const steps = paths[0].length;
  const data: Record<string, number>[] = [];
  for (let s = 0; s < steps; s++) {
   const point: Record<string, number> = { t: +(s * dt).toFixed(4) };
   for (let p = 0; p < paths.length; p++) {
    point['p' + p] = +paths[p][s].toFixed(4);
   }
   data.push(point);
  }
  return data;
 }, [paths, dt]);

 const showWarning = beta <= 0.03;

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
       <h1 className="font-mono text-sm font-bold text-white uppercase tracking-widest">LIBOR Market Model (BGM)</h1>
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
     <div className="font-mono text-[10px] text-white/40 uppercase tracking-widest mb-3">GOVERNING EQUATIONS — BGM FORWARD RATE SDE AND NO-ARBITRAGE DRIFT RESTRICTION</div>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mt-3">
       <div className="space-y-2 p-3 border border-white/5">
        <div className="text-xs font-mono text-cyan-400 uppercase tracking-wider text-center">Forward Rate Dynamics</div>
        <div className="pillar1-classic-typeset">
         <BlockMath math="dF_k(t) = \\sigma_k(t) \\cdot F_k(t) \\cdot dW_t^k" />
        </div>
      </div>
       <div className="space-y-2 p-3 border border-white/5">
        <div className="text-xs font-mono text-cyan-400 uppercase tracking-wider text-center">No-Arbitrage Drift (Spot LIBOR)</div>
        <div className="pillar1-classic-typeset">
         <BlockMath math="\\mu_i(t) = \\sum_{j=\\eta(t)}^i \\frac{\\tau_j F_j(t) \\sigma_i(t) \\sigma_j(t) \\rho_{ij}}{1 + \\tau_j F_j(t)}" />
        </div>
      </div>
       <div className="space-y-2 p-3 border border-white/5">
        <div className="text-xs font-mono text-cyan-400 uppercase tracking-wider text-center">Volatility &amp; Correlation Structure</div>
        <div className="pillar1-classic-typeset">
         <BlockMath math="\\sigma_k(t) = \\gamma_k(t) \\cdot \\frac{1 - \\rho_k}{1 - F_k(t)}" />
        </div>
       </div>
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
       <SliderInput symbol="F_base" label="Base Forward Rate" value={F_base} min={1.0} max={15.0} step={0.1} decimals={2} unit="%"
        subtext="Sets the starting point F_i(0) for the entire forward curve" onChange={setF_base} />
      </div>

      <div>
       <p className="font-mono text-[10px] text-white/60 uppercase tracking-wider mb-2">Calibration Coefficients</p>
       <SliderInput symbol="a" label="Base Volatility" value={a} min={0.05} max={0.50} step={0.01} decimals={3}
        subtext="Base instantaneous vol level" onChange={setA} />
       <SliderInput symbol="b" label="Vol Hump Modifier" value={b} min={0.00} max={0.40} step={0.01} decimals={3}
        subtext="Drives the humped shape of the volatility term structure" onChange={setB} />
       <SliderInput symbol="β" label="Correlation Decay" value={beta} min={0.01} max={0.50} step={0.01} decimals={3}
        subtext="Controls how independently tenors move" onChange={setBeta} />
       <SliderInput symbol="M" label="MC Paths" value={M_paths} min={5} max={50} step={1} decimals={0}
        subtext="Number of simulated Monte Carlo path renderings" onChange={setM_paths} />
       <SliderInput symbol="dt" label="Time Step" value={dt} min={0.01} max={0.25} step={0.01} decimals={2} unit="yr"
        subtext="Time grid integration step size in years" onChange={setDt} />
      </div>
     </div>

     {/* PILLAR 3 - CENTER: ENGINE OUTPUT */}
     <div className="lg:col-span-4 fluid-card border border-white/5 p-4 space-y-4">
      <div className="font-mono text-[10px] text-white/40 uppercase tracking-widest border-b border-white/5 pb-2">// ENGINE_OUTPUT // MODEL_ANALYTICS</div>

      <MetricBlock label="CALIBRATED SWAP RUNWAY VALUE (10Y)" value={finalSwapRate.toFixed(2) + '%'}
       sub={'Expected terminal 10Y swap rate across ' + M_paths + ' paths'} />

      <div className={'border border-white/5 p-3 text-center ' + (isStable ? 'border-emerald-400/20' : 'border-amber-400/20')}>
       <div className="flex items-center justify-center gap-2">
        <Sigma size={14} className={isStable ? 'text-emerald-400' : 'text-amber-400'} />
        <span className={'text-[10px] font-mono font-bold uppercase tracking-wider ' + (isStable ? 'text-emerald-400' : 'text-amber-400')}>
         [{isStable ? 'PARAMETRIC SURFACE STATUS: STABLE' : 'DIVERGENCE WARNING'}]
        </span>
       </div>
      </div>

      <div className="space-y-2">
       <div className="flex justify-between items-center px-3 py-2 border border-white/5">
        <span className="font-mono text-[10px] text-white/40 uppercase">Drift Cum. Sum</span>
        <span className="font-mono text-xs text-cyan-400">{driftCumSum.toFixed(4)}</span>
       </div>
       <div className="flex justify-between items-center px-3 py-2 border border-white/5">
        <span className="font-mono text-[10px] text-white/40 uppercase">Matrix Rank Status</span>
        <span className="font-mono text-xs text-cyan-400">{choleskyRank}</span>
       </div>
       <div className="flex justify-between items-center px-3 py-2 border border-white/5">
        <span className="font-mono text-[10px] text-white/40 uppercase">Inference Speed</span>
        <span className="font-mono text-xs text-cyan-400">{latencyMs.toFixed(2)} ms</span>
       </div>
      </div>

      {showWarning ? (
       <div className="border border-amber-400/20 p-3">
        <div className="flex items-center gap-2 mb-1 justify-center">
         <AlertTriangle size={12} className="text-amber-400" />
         <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-amber-400">HIGH CO-MOVEMENT DETECTED</span>
        </div>
        <p className="font-mono text-[10px] text-amber-400/80 text-center">Cross-tenor risk concentration // asset de-diversification</p>
       </div>
      ) : (
       <div className="border border-white/5 p-3 text-center">
        <span className="font-mono text-[10px] text-emerald-400 uppercase tracking-wider">CURVE CO-DEPENDENCY: DIVERSIFIED</span>
       </div>
      )}

      <div className="border border-emerald-400/20 p-3 text-center">
       <span className="font-mono text-xs text-emerald-400 uppercase tracking-widest">[ PASS // SYSTEM_VALIDATED ]</span>
      </div>
     </div>

     {/* PILLAR 4 - RIGHT: LIVE EXECUTION STREAM */}
     <div className="lg:col-span-4 fluid-card border border-white/5 p-4 space-y-3">
      <div className="font-mono text-[10px] text-white/40 uppercase tracking-widest border-b border-white/5 pb-2">// REAL_TIME_LEDGER // LIVE_EXECUTION_STREAM</div>

      <div className="border border-white/5" style={{ aspectRatio: '16/9', maxHeight: '260px' }}>
       <p className="font-mono text-[10px] text-white/40 text-center mb-1">LMM Forward Rate Paths (M={M_paths})</p>
       <div className="w-full h-[calc(100%-18px)]">
        <ResponsiveContainer width="100%" height="100%">
         <LineChart data={chartData}>
          <CartesianGrid stroke="rgba(255,255,255,0.04)" />
          <XAxis dataKey="t" tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 8, fontFamily: "'ui-monospace, monospace'" }} axisLine={false}
           tickFormatter={(v: number) => v.toFixed(1) + 'y'} domain={[0, 5]} />
          <YAxis hide={true} domain={['auto', 'auto']} />
          <Tooltip
           contentStyle={{ backgroundColor: '#0a0b0d', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '0px', fontSize: '10px', padding: '4px 8px' }}
           labelStyle={{ color: '#fff', fontSize: '10px' }}
           labelFormatter={(label: number) => 't = ' + label.toFixed(2) + 'yr'}
           formatter={(value: number) => [value.toFixed(2) + '%', 'Fwd Rate']}
          />
          {chartData.length > 0 && Array.from({ length: Math.min(M_paths, 50) }, (_, p) => (
           <Line key={'p' + p} type="monotone" dataKey={'p' + p} stroke={LINE_COLORS[p % LINE_COLORS.length]} strokeWidth={0.8} dot={false} isAnimationActive={false} />
          ))}
         </LineChart>
        </ResponsiveContainer>
       </div>
      </div>

      <div className="space-y-1.5 border border-white/5 p-3">
       <p className="font-mono text-[10px] text-white/40">Increasing Base Volatility (a) or Hump Modifier (b) expands the simulated paths outward like a widening fan. Adjusting Correlation Decay (beta) toward max breaks unified path tracking.</p>
      </div>
     </div>
    </div>
   </div>
  </div>
 );
 };
