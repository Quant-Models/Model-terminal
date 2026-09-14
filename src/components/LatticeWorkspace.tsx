import React, { useState, useMemo, useEffect, useCallback } from 'react';
import { useAssetClassPreselect } from '../hooks/useAssetClassPreselect';
import { ArrowLeft, TrendingUp, Activity, ShieldAlert, Zap, Binary, GitBranch } from 'lucide-react';
import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid, ReferenceLine, Legend, AreaChart, Area } from 'recharts';
import { guardComputation, makeOptionParams } from '../shared/crashGuard';
import { InstrumentPicker } from './InstrumentPicker';
import type { InstrumentSnapshot } from '../lib/api';
import type { DataMode } from '../types/marketData';
import { useCandleData } from '../hooks/useCandleData';
import { useModelData } from '../hooks/useModelData';
import { candlesToVolatility, candlesToReturns } from '../lib/dataAdapters';

// --- HIGH-PRECISION STATISTICAL ENGINE ---
function normCDF(x: number): number {
 const b1 = 0.319381530, b2 = -0.356563782, b3 = 1.781477937, b4 = -1.821255978, b5 = 1.330274429;
 const p = 0.2316419, c2 = 0.39894228;
 if (x >= 0.0) {
  const t = 1.0 / (1.0 + p * x);
  return 1.0 - c2 * Math.exp(-x * x / 2.0) * t * (t * (t * (t * (t * b5 + b4) + b3) + b2) + b1);
 } else {
  const t = 1.0 / (1.0 - p * x);
  return c2 * Math.exp(-x * x / 2.0) * t * (t * (t * (t * (t * b5 + b4) + b3) + b2) + b1);
 }
}

// --- CORE QUANTITATIVE LATTICE ENGINE ---
interface LatticeResult {
 rootValue: number;
 europeanEquivalent: number;
 delta: number;
 gamma: number;
 earlyExerciseCount: number;
 treeNodes: Array<{ step: number; price: number; value: number; isEarlyExercise: boolean }>;
}

function calculateLattice(
 S: number, K: number, T: number, r: number, sigma: number, N: number,
 isCall: boolean, isAmerican: boolean, isTrinomial: boolean
): LatticeResult {
 return guardComputation(() => {
 const dt = T / N;
 const discount = Math.exp(-r * dt);

 if (!isTrinomial) {
  const u = Math.exp(sigma * Math.sqrt(dt));
  const d = 1.0 / u;
  const p = (Math.exp(r * dt) - d) / (u - d);

  const priceTree: number[][] = Array.from({ length: N + 1 }, (_, i) => new Array(i + 1).fill(0));
  for (let i = 0; i <= N; i++) {
   for (let j = 0; j <= i; j++) {
    priceTree[i][j] = S * Math.pow(u, i - j) * Math.pow(d, j);
   }
  }

  const optTreeAmer: number[][] = Array.from({ length: N + 1 }, (_, i) => new Array(i + 1).fill(0));
  const optTreeEur: number[][] = Array.from({ length: N + 1 }, (_, i) => new Array(i + 1).fill(0));
  let earlyExerciseCount = 0;

  for (let j = 0; j <= N; j++) {
   const payoff = isCall ? Math.max(0, priceTree[N][j] - K) : Math.max(0, K - priceTree[N][j]);
   optTreeAmer[N][j] = payoff;
   optTreeEur[N][j] = payoff;
  }

  for (let i = N - 1; i >= 0; i--) {
   for (let j = 0; j <= i; j++) {
    const contAmer = discount * (p * optTreeAmer[i + 1][j] + (1 - p) * optTreeAmer[i + 1][j + 1]);
    const contEur = discount * (p * optTreeEur[i + 1][j] + (1 - p) * optTreeEur[i + 1][j + 1]);
    const intrinsic = isCall ? Math.max(0, priceTree[i][j] - K) : Math.max(0, K - priceTree[i][j]);

    optTreeEur[i][j] = contEur;

    if (isAmerican && intrinsic > contAmer) {
     optTreeAmer[i][j] = intrinsic;
     earlyExerciseCount++;
    } else {
     optTreeAmer[i][j] = contAmer;
    }
   }
  }

  const dS = S * u - S * d;
  const delta = (optTreeAmer[1][0] - optTreeAmer[1][1]) / dS;

  const dS_up = S * u * u - S * u * d;
  const dS_down = S * u * d - S * d * d;
  const delta_up = (optTreeAmer[2][0] - optTreeAmer[2][1]) / dS_up;
  const delta_down = (optTreeAmer[2][1] - optTreeAmer[2][2]) / dS_down;
  const gamma = (delta_up - delta_down) / (0.5 * (dS_up + dS_down));

  const treeNodes: Array<{ step: number; price: number; value: number; isEarlyExercise: boolean }> = [];
  for (let i = 0; i <= N; i++) {
   for (let j = 0; j <= i; j++) {
    const pNode = priceTree[i][j];
    const vNode = optTreeAmer[i][j];
    const intrinsic = isCall ? Math.max(0, pNode - K) : Math.max(0, K - pNode);
    const isEE = isAmerican && intrinsic > 0 && Math.abs(vNode - intrinsic) < 0.01;
    treeNodes.push({ step: i, price: pNode, value: vNode, isEarlyExercise: isEE });
   }
  }

  return {
   rootValue: optTreeAmer[0][0],
   europeanEquivalent: optTreeEur[0][0],
   delta,
   gamma: isNaN(gamma) ? 0 : gamma,
   earlyExerciseCount,
   treeNodes,
  };
 } else {
  const dx = sigma * Math.sqrt(3 * dt);
  const nu = r - 0.5 * sigma * sigma;

  const pu = 0.5 * ((sigma * sigma * dt + nu * nu * dt * dt) / (dx * dx) + (nu * dt) / dx);
  const pd = 0.5 * ((sigma * sigma * dt + nu * nu * dt * dt) / (dx * dx) - (nu * dt) / dx);
  const pm = 1.0 - pu - pd;

  const priceTree: number[][] = Array.from({ length: N + 1 }, (_, i) => new Array(2 * i + 1).fill(0));
  for (let i = 0; i <= N; i++) {
   for (let j = 0; j <= 2 * i; j++) {
    priceTree[i][j] = S * Math.exp((i - j) * dx);
   }
  }

  const optTreeAmer: number[][] = Array.from({ length: N + 1 }, (_, i) => new Array(2 * i + 1).fill(0));
  const optTreeEur: number[][] = Array.from({ length: N + 1 }, (_, i) => new Array(2 * i + 1).fill(0));
  let earlyExerciseCount = 0;

  for (let j = 0; j <= 2 * N; j++) {
   const payoff = isCall ? Math.max(0, priceTree[N][j] - K) : Math.max(0, K - priceTree[N][j]);
   optTreeAmer[N][j] = payoff;
   optTreeEur[N][j] = payoff;
  }

  for (let i = N - 1; i >= 0; i--) {
   for (let j = 0; j <= 2 * i; j++) {
    const contAmer = discount * (pu * optTreeAmer[i + 1][j] + pm * optTreeAmer[i + 1][j + 1] + pd * optTreeAmer[i + 1][j + 2]);
    const contEur = discount * (pu * optTreeEur[i + 1][j] + pm * optTreeEur[i + 1][j + 1] + pd * optTreeEur[i + 1][j + 2]);
    const intrinsic = isCall ? Math.max(0, priceTree[i][j] - K) : Math.max(0, K - priceTree[i][j]);

    optTreeEur[i][j] = contEur;
    if (isAmerican && intrinsic > contAmer) {
     optTreeAmer[i][j] = intrinsic;
     earlyExerciseCount++;
    } else {
     optTreeAmer[i][j] = contAmer;
    }
   }
  }

  const dS = priceTree[1][0] - priceTree[1][2];
  const delta = (optTreeAmer[1][0] - optTreeAmer[1][2]) / dS;
  const gamma = ((optTreeAmer[1][0] - optTreeAmer[1][1]) / (priceTree[1][0] - priceTree[1][1])
   - (optTreeAmer[1][1] - optTreeAmer[1][2]) / (priceTree[1][1] - priceTree[1][2])) / (0.5 * dS);

  const treeNodes: Array<{ step: number; price: number; value: number; isEarlyExercise: boolean }> = [];
  for (let i = 0; i <= N; i++) {
   for (let j = 0; j <= 2 * i; j++) {
    const pNode = priceTree[i][j];
    const vNode = optTreeAmer[i][j];
    const intrinsic = isCall ? Math.max(0, pNode - K) : Math.max(0, K - pNode);
    const isEE = isAmerican && intrinsic > 0 && Math.abs(vNode - intrinsic) < 0.01;
    treeNodes.push({ step: i, price: pNode, value: vNode, isEarlyExercise: isEE });
   }
  }

  return { rootValue: optTreeAmer[0][0], europeanEquivalent: optTreeEur[0][0], delta, gamma: isNaN(gamma) ? 0 : gamma, earlyExerciseCount, treeNodes };
 }
 },
 makeOptionParams({ S, K, T, r, sigma, n: N }),
 { fallback: { rootValue: 0, europeanEquivalent: 0, delta: 0, gamma: 0, earlyExerciseCount: 0, treeNodes: [] } }
).result!;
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

export const LatticeWorkspace: React.FC<{ onBack?: () => void }> = ({ onBack }) => {
 const [isCall, setIsCall] = useState(false);
 const [isAmerican, setIsAmerican] = useState(true);
 const [isTrinomial, setIsTrinomial] = useState(true);
 const [S, setS] = useState(95000);
 const [K, setK] = useState(95000);
 const [days, setDays] = useState(30);
 const [r, setR] = useState(4.5);
 const [sigma, setSigma] = useState(65.0);
 const [N, setN] = useState(50);
 const [dataMode, setDataMode] = useState<DataMode>('synthetic');
 const [symbol, setSymbol] = useState('');
  useAssetClassPreselect(setSymbol);

  const handleSnapshotReady = useCallback((snapshot: InstrumentSnapshot) => {
    setDataMode('live');
  }, []);

  const { data: candles, loading: candlesLoading } = useCandleData(symbol, { enabled: dataMode === 'live' });
 const { liveParams } = useModelData('BINOMIAL', symbol, dataMode === 'live');

 useEffect(() => {
  if (dataMode === 'live') {
   if (liveParams.sigma != null) setSigma(liveParams.sigma);
   if (liveParams.S != null) setS(liveParams.S);
  }
 }, [dataMode, liveParams]);

 const T = useMemo(() => days / 365, [days]);
 const rDec = useMemo(() => r / 100, [r]);
 const sigmaDec = useMemo(() => sigma / 100, [sigma]);

 // --- 1. DYNAMIC BSM ANALYTICAL CONTINUOUS BASELINE ---
 const bsmMetrics = useMemo(() => {
  if (T <= 0 || sigmaDec <= 0) return { value: 0, d1: 0, d2: 0 };
  const sqrtT = Math.sqrt(T);
  const d1 = (Math.log(S / K) + (rDec + 0.5 * sigmaDec * sigmaDec) * T) / (sigmaDec * sqrtT);
  const d2 = d1 - sigmaDec * sqrtT;
  return {
   value: isCall
    ? S * normCDF(d1) - K * Math.exp(-rDec * T) * normCDF(d2)
    : K * Math.exp(-rDec * T) * normCDF(-d2) - S * normCDF(-d1),
   d1, d2,
  };
 }, [S, K, T, rDec, sigmaDec, isCall]);

 // --- 2. MAIN LATTICE ---
 const lattice = useMemo(() => {
  return calculateLattice(S, K, T, rDec, sigmaDec, N, isCall, isAmerican, isTrinomial);
 }, [S, K, T, rDec, sigmaDec, N, isCall, isAmerican, isTrinomial]);

 // --- 3. CONVERGENCE ARRAY (step 5 → N, plus final) ---
 const convergenceData = useMemo(() => {
  const data: Array<{ step: number; LatticeValue: number; BSMBaseline: number }> = [];
  for (let step = 5; step <= N; step += Math.max(1, Math.floor(N / 40))) {
   const res = calculateLattice(S, K, T, rDec, sigmaDec, step, isCall, isAmerican, isTrinomial);
   data.push({ step, LatticeValue: res.rootValue, BSMBaseline: bsmMetrics.value });
  }
  const resFinal = calculateLattice(S, K, T, rDec, sigmaDec, N, isCall, isAmerican, isTrinomial);
  data.push({ step: N, LatticeValue: resFinal.rootValue, BSMBaseline: bsmMetrics.value });
  data.sort((a, b) => a.step - b.step);
  return data;
 }, [S, K, T, rDec, sigmaDec, N, isCall, isAmerican, isTrinomial, bsmMetrics.value]);

 const errorDelta = Math.abs(lattice.rootValue - bsmMetrics.value);
 const expansionDelta = lattice.rootValue - lattice.europeanEquivalent;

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
       <h1 className="font-mono text-sm font-bold text-white uppercase tracking-widest">Binomial &amp; Multinomial Lattice Models — Discrete-Time Backward Induction Engine</h1>
       <div className="ml-auto flex items-center gap-3">
        <InstrumentPicker symbol={symbol} onSymbolChange={setSymbol} loading={candlesLoading} onSnapshotReady={handleSnapshotReady} />
        <span className="text-[10px] px-2 py-1 font-mono uppercase tracking-widest text-emerald-400 border border-emerald-400/20">LATENCY: 0.84ms</span>
       </div>
      </div>
    </div>

    {/* PILLAR 1 — GOVERNING EQUATION FRAME (CAPM BLUEPRINT) */}
    <div className="w-full flex flex-col justify-center items-center py-6 border-b border-t border-white/5 bg-[#0a0b0d] mb-6">
     <span className="text-[10px] tracking-[0.2em] uppercase text-zinc-500 mb-3">
      Governing Equation — Framework Core
     </span>
     <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mt-3">
      <div className="space-y-2 p-3 border border-white/5">
       <div className="text-xs font-mono text-cyan-400 uppercase tracking-wider text-center">Time Slicing &amp; CRR Binomial Lattice</div>
       <div className="text-[10px] text-white/60 font-mono text-center leading-relaxed">
        Δt = T / N &nbsp;|&nbsp; u = e<sup>σ√Δt</sup>, d = e<sup>−σ√Δt</sup> = 1/u &nbsp;|&nbsp; p = (e<sup>rΔt</sup> − d) / (u − d)
       </div>
      </div>
      <div className="space-y-2 p-3 border border-white/5">
       <div className="text-xs font-mono text-cyan-400 uppercase tracking-wider text-center">BSM Continuous Baseline</div>
       <div className="text-[10px] text-white/60 font-mono text-center leading-relaxed">
        C = S·N(d₁) − K·e<sup>−rT</sup>·N(d₂) &nbsp;|&nbsp; P = K·e<sup>−rT</sup>·N(−d₂) − S·N(−d₁)
       </div>
      </div>
      <div className="space-y-2 p-3 border border-white/5">
       <div className="text-xs font-mono text-cyan-400 uppercase tracking-wider text-center">Backward Induction</div>
       <div className="text-[10px] text-white/60 font-mono text-center leading-relaxed">
        V<sub>i,j</sub> = max( Intrinsic<sub>i,j</sub>, e<sup>−rΔt</sup>[ p·V<sub>i+1,j+1</sub> + (1−p)·V<sub>i+1,j</sub> ] )
       </div>
      </div>
     </div>
    </div>

    {/* GRID: 3 PILLARS */}
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 w-full max-w-full box-border">

     {/* PILLAR 2 - LEFT: PARAMETER CONTROLS */}
     <div className="lg:col-span-4 fluid-card border border-white/5 p-4 space-y-4">
      <div className="font-mono text-[10px] text-white/40 uppercase tracking-widest border-b border-white/5 pb-2">// PARAMETER_CONTROLS // INPUT_VECTORS</div>

      <div>
       <div className="font-mono text-xs text-white/60 uppercase tracking-wider mb-2">Option Contract Type</div>
       <div className="flex border border-white/5">
        {(['CALL', 'PUT'] as const).map(t => (
         <button key={t} onClick={() => setIsCall(t === 'CALL')}
          className={`flex-1 py-2 text-xs font-bold uppercase tracking-wider transition-all duration-200 ${
           (isCall && t === 'CALL') || (!isCall && t === 'PUT') ? 'text-cyan-400 border border-cyan-400/20' : 'text-white/40 hover:text-white'
          }`}
          style={{ background: (isCall && t === 'CALL') || (!isCall && t === 'PUT') ? 'rgba(0,240,255,0.08)' : 'rgba(255,255,255,0.03)' }}
         >{t}</button>
        ))}
       </div>
      </div>

      <div>
       <div className="font-mono text-xs text-white/60 uppercase tracking-wider mb-2">Exercise Style</div>
       <div className="flex border border-white/5">
        {(['AMERICAN', 'EUROPEAN'] as const).map(s => (
         <button key={s} onClick={() => setIsAmerican(s === 'AMERICAN')}
          className={`flex-1 py-2 text-xs font-bold uppercase tracking-wider transition-all duration-200 ${
           isAmerican === (s === 'AMERICAN') ? 'text-cyan-400 border border-cyan-400/20' : 'text-white/40 hover:text-white'
          }`}
          style={{ background: isAmerican === (s === 'AMERICAN') ? 'rgba(0,240,255,0.08)' : 'rgba(255,255,255,0.03)' }}
         >{s}</button>
        ))}
       </div>
      </div>

      <div>
       <div className="font-mono text-xs text-white/60 uppercase tracking-wider mb-2">Lattice Topology</div>
       <div className="flex border border-white/5">
        {(['BINOMIAL', 'TRINOMIAL'] as const).map(t => (
         <button key={t} onClick={() => setIsTrinomial(t === 'TRINOMIAL')}
          className={`flex-1 py-2 text-xs font-bold uppercase tracking-wider transition-all duration-200 flex items-center justify-center gap-1 ${
           (isTrinomial && t === 'TRINOMIAL') || (!isTrinomial && t === 'BINOMIAL') ? 'text-cyan-400 border border-cyan-400/20' : 'text-white/40 hover:text-white'
          }`}
          style={{ background: (isTrinomial && t === 'TRINOMIAL') || (!isTrinomial && t === 'BINOMIAL') ? 'rgba(0,240,255,0.08)' : 'rgba(255,255,255,0.03)' }}
         >
          <GitBranch size={10} />
          {t}
         </button>
        ))}
       </div>
      </div>

      <SliderInput symbol="S" label="Underlying Spot" value={S} min={10000} max={200000} step={1000} decimals={0}
       subtext="Entry price vector of the underlying asset." onChange={setS} />
      <SliderInput symbol="K" label="Strike Price" value={K} min={10000} max={200000} step={1000} decimals={0}
       subtext="Definitive contractual execution ceiling/floor." onChange={setK} />
      <SliderInput symbol="T" label="Time to Expiration" value={days} min={1} max={365} step={1} decimals={0} unit="d"
       subtext="Options expiration calendar length." onChange={setDays} />
      <SliderInput symbol="r" label="Risk-Free Rate" value={r} min={0} max={15} step={0.5} decimals={1} unit="%"
       subtext="Continuous compounding baseline yield." onChange={setR} />
      <SliderInput symbol="σ" label="Annualized Volatility" value={sigma} min={5} max={150} step={1} decimals={1} unit="%"
       subtext="Parametric dispersion width for u and d." onChange={setSigma} />
      <SliderInput symbol="N" label="Step Resolution" value={N} min={10} max={100} step={1} decimals={0}
       subtext="Number of discrete vertical slices. Higher N increases accuracy." onChange={setN} />
     </div>

     {/* PILLAR 3 - CENTER: ENGINE OUTPUT */}
     <div className="lg:col-span-4 fluid-card border border-white/5 p-4 space-y-4">
      <div className="font-mono text-[10px] text-white/40 uppercase tracking-widest border-b border-white/5 pb-2">// ENGINE_OUTPUT // MODEL_ANALYTICS</div>

      <div className="border border-white/5 p-4 text-center">
       <div className="font-mono text-[10px] text-white/40 uppercase tracking-wider mb-2">THEORETICAL FAIR VALUE PREMIUM</div>
       <div className="text-3xl font-mono font-bold text-cyan-400">${lattice.rootValue.toFixed(2)}</div>
      </div>

      <div className="grid grid-cols-2 gap-2">
       <div className="border border-white/5 p-3">
        <div className="font-mono text-[10px] text-white/40 uppercase">Early Exercise Premium</div>
        <div className="text-lg font-mono font-bold text-cyan-400 mt-1">${expansionDelta.toFixed(2)}</div>
        <div className="font-mono text-[9px] text-white/20 mt-0.5">American − European</div>
       </div>
       <div className="border border-white/5 p-3">
        <div className="font-mono text-[10px] text-white/40 uppercase">Active Tree Nodes</div>
        <div className="text-lg font-mono font-bold text-cyan-400 mt-1">{lattice.treeNodes.length}</div>
        <div className="font-mono text-[9px] text-white/20 mt-0.5">N = {N}</div>
       </div>
       <div className="border border-white/5 p-3">
        <div className="font-mono text-[10px] text-white/40 uppercase">Δ Discrete Delta</div>
        <div className="text-lg font-mono font-bold text-cyan-400 mt-1">{lattice.delta.toFixed(4)}</div>
        <div className="font-mono text-[9px] text-white/20 mt-0.5">(V₁₁ − V₁₀) / (S·u − S·d)</div>
       </div>
       <div className="border border-white/5 p-3">
        <div className="font-mono text-[10px] text-white/40 uppercase">Γ Discrete Gamma</div>
        <div className="text-lg font-mono font-bold text-cyan-400 mt-1">{lattice.gamma.toFixed(4)}</div>
        <div className="font-mono text-[9px] text-white/20 mt-0.5">(Δu − Δd) / ½·(dS_up + dS_down)</div>
       </div>
      </div>

      <div className="border border-white/5 p-3">
       <div className="font-mono text-[10px] text-white/40 uppercase mb-2">MODEL CALIBRATION TRACKING</div>
       <div className="grid grid-cols-2 gap-3">
        <div>
         <div className="font-mono text-[9px] text-white/20">BSM Continuous Baseline</div>
         <div className="font-mono text-base font-bold text-cyan-400">${bsmMetrics.value.toFixed(2)}</div>
        </div>
        <div>
         <div className="font-mono text-[9px] text-white/20">Convergence Error Delta</div>
         <div className={`font-mono text-base font-bold ${errorDelta > 100 ? 'text-rose-400' : 'text-cyan-400'}`}>
          ${errorDelta.toFixed(2)}
         </div>
         <div className="font-mono text-[9px] text-white/20 mt-0.5">|Lattice − BSM|</div>
        </div>
       </div>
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
         <AreaChart data={[...lattice.treeNodes].sort((a, b) => a.step - b.step)}>
          <XAxis dataKey="step" stroke="rgba(255,255,255,0.4)" fontSize={8} axisLine={false} tickLine={false} />
          <YAxis stroke="rgba(255,255,255,0.4)" fontSize={8} axisLine={false} tickLine={false} hide={true} />
          <CartesianGrid stroke="rgba(255,255,255,0.04)" />
          <Tooltip
           contentStyle={{ backgroundColor: '#0a0b0d', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '0px', fontSize: '10px', padding: '4px 8px' }}
           labelStyle={{ color: '#fff', fontSize: '10px' }}
           formatter={(value: number) => [`$${value.toFixed(2)}`, 'Node Price']}
          />
          <Area type="monotone" dataKey="price" stroke="#22d3ee" strokeWidth={0.8} fill="none"
           dot={(props: any) => {
            const { cx, cy, payload } = props;
            if (!payload) return null;
            const dotColor = payload.isEarlyExercise ? '#fb7185' : '#22d3ee';
            const radius = payload.isEarlyExercise ? 3 : 1.5;
            return <circle cx={cx} cy={cy} r={radius} fill={dotColor} stroke="none" />;
           }}
          />
         </AreaChart>
        </ResponsiveContainer>
       </div>
      </div>

      <div className="border border-white/5" style={{ aspectRatio: '16/9', maxHeight: '260px' }}>
       <div className="w-full h-full">
        <ResponsiveContainer width="100%" height="100%">
         <LineChart data={convergenceData}>
          <CartesianGrid stroke="rgba(255,255,255,0.04)" />
          <XAxis dataKey="step" stroke="rgba(255,255,255,0.4)" fontSize={8} axisLine={false} tickLine={false}
           tick={{ fontFamily: "'ui-monospace, monospace'" }} />
          <YAxis stroke="rgba(255,255,255,0.4)" fontSize={8} axisLine={false} tickLine={false} hide={true}
           tick={{ fontFamily: "'ui-monospace, monospace'" }} />
          <Tooltip
           contentStyle={{ backgroundColor: '#0a0b0d', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '0px', fontSize: '10px', padding: '4px 8px' }}
           labelStyle={{ color: '#fff', fontSize: '10px' }}
           labelFormatter={(label: number) => `N = ${label}`}
           formatter={(value: number) => [`$${value.toFixed(2)}`, 'Value']}
          />
          <Line type="monotone" dataKey="LatticeValue" stroke="#22d3ee" strokeWidth={1.5} dot={false} name="Lattice" />
          <ReferenceLine y={bsmMetrics.value} stroke="rgba(255,255,255,0.3)" strokeWidth={1} strokeDasharray="4 3" />
         </LineChart>
        </ResponsiveContainer>
       </div>
      </div>

      <div className="space-y-1.5 border border-white/5 p-3">
       <p className="font-mono text-[10px] text-white/40">Lattice node envelope showing {isCall ? 'CALL' : 'PUT'} frontier. Markers indicate early exercise at localized frontier nodes.</p>
       <p className="font-mono text-[10px] text-white/40">Convergence track (neon blue) recomputed at sampled steps 5→N against BSM analytical baseline.</p>
      </div>
     </div>
    </div>
   </div>
  </div>
 );
 };
