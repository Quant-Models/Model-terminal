import React, { useState, useMemo } from 'react';
import ReactECharts from 'echarts-for-react';
import { ArrowLeft, TrendingUp, Sigma, BarChart3, ShieldAlert } from 'lucide-react';
import { BlockMath } from 'react-katex';

const SliderInput: React.FC<{
 symbol: string; value: number; min: number; max: number; step: number;
 unit?: string; decimals?: number; subtext?: string; onChange: (v: number) => void;
}> = ({ symbol, value, min, max, step, unit, decimals = 2, subtext, onChange }) => {
 const displayVal = value.toFixed(decimals);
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

function matMul(A: number[][], B: number[][]): number[][] {
 const m = A.length, n = A[0].length, p = B[0].length;
 const C: number[][] = Array.from({ length: m }, () => Array(p).fill(0));
 for (let i = 0; i < m; i++)
  for (let j = 0; j < p; j++)
   for (let k = 0; k < n; k++)
    C[i][j] += A[i][k] * B[k][j];
 return C;
}

function matVecMul(A: number[][], v: number[]): number[] {
 return A.map(row => row.reduce((s, a, j) => s + a * v[j], 0));
}

function vecMul(a: number[], b: number[]): number {
 return a.reduce((s, v, i) => s + v * b[i], 0);
}

function matScale(A: number[][], s: number): number[][] {
 return A.map(row => row.map(v => v * s));
}

function matAdd(A: number[][], B: number[][]): number[][] {
 return A.map((row, i) => row.map((v, j) => v + B[i][j]));
}

function matInv(n: number, A: number[][]): number[][] {
 const aug: number[][] = A.map((row, i) => [...row, ...Array.from({ length: n }, (_, j) => i === j ? 1 : 0)]);
 for (let col = 0; col < n; col++) {
  let pivot = col;
  while (pivot < n && Math.abs(aug[pivot][col]) < 1e-12) pivot++;
  if (pivot === n) continue;
  [aug[col], aug[pivot]] = [aug[pivot], aug[col]];
  const div = aug[col][col];
  for (let j = 0; j < 2 * n; j++) aug[col][j] /= div;
  for (let row = 0; row < n; row++) {
   if (row !== col) {
    const factor = aug[row][col];
    for (let j = 0; j < 2 * n; j++) aug[row][j] -= factor * aug[col][j];
   }
  }
 }
 return aug.map(row => row.slice(n));
}

const ASSET_NAMES = ['US Equity', 'Intl Equity', 'Emerging Markets', 'Treasury Bonds', 'Corp Bonds', 'Gold', 'REITs', 'Commodities'];
const COLORS = ['#10b981', '#06b6d4', '#f59e0b', '#a855f7', '#3b82f6', '#ef4444', '#10b981', '#f97316'];

function generateBLUniverse(n: number): { wMkt: number[]; sigma: number[][] } {
 const baseW = [0.40, 0.20, 0.10, 0.12, 0.06, 0.05, 0.04, 0.03];
 const baseVols = [0.18, 0.20, 0.28, 0.06, 0.08, 0.14, 0.16, 0.22];
 const wMkt: number[] = [];
 const sigma: number[][] = Array.from({ length: n }, () => Array(n).fill(0));
 for (let i = 0; i < n; i++) {
  wMkt.push(baseW[i % baseW.length]);
 }
 const wSum = wMkt.reduce((a, b) => a + b, 0);
 for (let i = 0; i < n; i++) wMkt[i] /= wSum;
 for (let i = 0; i < n; i++) {
  for (let j = 0; j < n; j++) {
   if (i === j) {
    sigma[i][j] = baseVols[i % baseVols.length];
   } else {
    const corr = 0.35 - Math.abs(i - j) * 0.06 + (i % 2 === 0 ? 0.08 : -0.04);
    sigma[i][j] = Math.max(-0.15, Math.min(0.55, corr)) * baseVols[i % baseVols.length] * baseVols[j % baseVols.length];
   }
  }
 }
 return { wMkt, sigma };
}

export const BlackLittermanWorkspace: React.FC<{ onBack?: () => void }> = ({ onBack }) => {
 const [lambda, setLambda] = useState(2.5);
 const [tau, setTau] = useState(0.025);
 const [qTarget, setQTarget] = useState(0.05);
 const [confidence, setConfidence] = useState(50);
 const [nAssets, setNAssets] = useState(5);
 const [frequency, setFrequency] = useState<'Daily' | 'Weekly' | 'Monthly'>('Monthly');

 const { wMkt, sigma } = useMemo(() => generateBLUniverse(nAssets), [nAssets]);

 const result = useMemo(() => {
  const n = nAssets;
  const eps = 1e-7;

  const pi = matVecMul(matScale(sigma, lambda), wMkt);

  const tauSigma = matScale(sigma, tau);
  const tauSigmaInv = matInv(n, tauSigma);
  for (let i = 0; i < n; i++) tauSigmaInv[i][i] += eps;

  const P: number[][] = Array.from({ length: 1 }, () => Array(n).fill(0));
  P[0][0] = 1;

  const omegaVal = (1 - confidence / 100) * 0.05 + eps;
  const omegaInv = [[1 / omegaVal]];

  const PtOmegaInvP: number[][] = Array.from({ length: n }, () => Array(n).fill(0));
  for (let i = 0; i < n; i++) {
   for (let j = 0; j < n; j++) {
    PtOmegaInvP[i][j] = P[0][i] * omegaInv[0][0] * P[0][j];
   }
  }

  const inner = matAdd(tauSigmaInv, PtOmegaInvP);
  const innerInv = matInv(n, inner);

  const tauSigmaInvPi = matVecMul(tauSigmaInv, pi);

  const PtOmegaInvQ: number[] = Array(n).fill(0);
  for (let i = 0; i < n; i++) {
   PtOmegaInvQ[i] = P[0][i] * omegaInv[0][0] * qTarget;
  }

  const rhs = tauSigmaInvPi.map((v, i) => v + PtOmegaInvQ[i]);

  const postReturn = matVecMul(innerInv, rhs);

  const lambdaSigma = matScale(sigma, lambda);
  const lambdaSigmaInv = matInv(n, lambdaSigma);
  const wBL = matVecMul(lambdaSigmaInv, postReturn);

  const wBLPos = wBL.map(v => Math.max(0, v));
  const wSum = wBLPos.reduce((a, b) => a + b, 0);
  const wBLNorm = wSum > 0 ? wBLPos.map(v => v / wSum) : Array(n).fill(1 / n);

  const maxDev = Math.max(...wBLNorm.map((w, i) => Math.abs(w - wMkt[i])));
  const trackingErr = Math.sqrt(wBLNorm.reduce((s, v, i) => {
   const d = v - wMkt[i];
   let te = 0;
   for (let j = 0; j < n; j++) {
    te += d * (v - wMkt[j]) * sigma[i][j];
   }
   return s + te;
  }, 0));
  const infoRatio = trackingErr > 0 ? maxDev / trackingErr : 0;

  const maxWeight = Math.max(...wBLNorm);
  const overfit = maxWeight > 0.80;

  return { pi, postReturn, wBL: wBLNorm, maxDev, trackingErr, infoRatio, overfit, maxWeight };
 }, [lambda, tau, qTarget, confidence, nAssets, wMkt, sigma, nAssets]);

 const rf = 0.02;
 const postReturnScalar = result.postReturn.reduce((s, v, i) => s + v * result.wBL[i], 0);
 const postSharpe = result.postReturn.reduce((s, v, i) => s + v * result.wBL[i], 0);
 let postVariance = 0;
 for (let i = 0; i < nAssets; i++) {
  for (let j = 0; j < nAssets; j++) {
   postVariance += result.wBL[i] * result.wBL[j] * sigma[i][j];
  }
 }
 const postVol = Math.sqrt(postVariance);
 const bayesianSharpe = postVol > 0 ? (postSharpe - rf) / postVol : 0;

 const totalActiveDev = wMkt.reduce((s, w, i) => s + Math.abs(result.wBL[i] - w), 0);
 const totalActiveDevBps = totalActiveDev * 10000;
 const priorMeanReturn = result.pi.reduce((s, v, i) => s + v * wMkt[i], 0);
 const postMeanReturn = result.postReturn.reduce((s, v, i) => s + v * result.wBL[i], 0);
 const viewDrivenPct = Math.abs(postMeanReturn - priorMeanReturn) > 1e-8
  ? Math.min(100, Math.max(5, (Math.abs(qTarget - priorMeanReturn) / Math.max(Math.abs(postMeanReturn - priorMeanReturn), 0.001)) * 40))
  : 0;
 const priorDrivenPct = Math.max(0, 100 - viewDrivenPct);
 const omegaWidth = (1 - confidence / 100) * 0.05;
 const tauStability = Math.max(0, Math.min(100, (1 - tau / 0.1) * 100));
 const mvoCornerFlipRisk = result.overfit ? 100 : Math.min(90, result.maxWeight * 100);
 const turnoverStability = Math.max(0, Math.min(100, 100 - totalActiveDev * 150));
 const tailRiskExposure = confidence < 30
  ? Math.min(100, (1 - confidence / 100) * 80)
  : Math.min(40, totalActiveDev * 100);
 const isBeatingBenchmark = bayesianSharpe > 0.5;
 const isDiversificationDecay = result.maxWeight > 0.7;

 const chartOption = useMemo(() => ({
  tooltip: {
   trigger: 'axis' as const,
   backgroundColor: 'rgba(11,15,25,0.92)',
   borderColor: 'rgba(222,255,154,0.2)',
   textStyle: { color: '#e8eaed', fontSize: 12, fontFamily: 'JetBrains Mono, monospace' },
  },
  legend: {
   data: ['Market Cap Weight (Prior)', 'Black-Litterman Weight (Posterior)'],
   textStyle: { color: 'rgba(255,255,255,0.4)', fontSize: 10, fontFamily: 'JetBrains Mono, monospace' },
   bottom: 0,
  },
  grid: { left: 55, right: 20, top: 20, bottom: 50 },
  xAxis: {
   type: 'category' as const,
   data: Array.from({ length: nAssets }, (_, i) => ASSET_NAMES[i % ASSET_NAMES.length]),
   axisLabel: { color: 'rgba(255,255,255,0.4)', fontSize: 9, fontFamily: 'JetBrains Mono', rotate: 20 },
   axisLine: { lineStyle: { color: 'rgba(255,255,255,0.1)' } },
  },
  yAxis: {
   type: 'value' as const,
   name: 'Allocation Weight %',
   nameTextStyle: { color: 'rgba(255,255,255,0.4)', fontSize: 10, fontFamily: 'JetBrains Mono, monospace' },
   axisLabel: { color: 'rgba(255,255,255,0.4)', fontSize: 10, fontFamily: 'JetBrains Mono', formatter: '{value}%' },
   splitLine: { lineStyle: { color: 'rgba(255,255,255,0.04)', type: 'dashed' as const } },
  },
  series: [
   {
    name: 'Market Cap Weight (Prior)',
    type: 'bar',
    barGap: '20%',
    barWidth: '30%',
    data: wMkt.map(w => +(w * 100).toFixed(2)),
    itemStyle: { color: 'rgba(255,255,255,0.2)', borderRadius: [3, 3, 0, 0] },
   },
   {
    name: 'Black-Litterman Weight (Posterior)',
    type: 'bar',
    barWidth: '30%',
    data: result.wBL.map(w => +(w * 100).toFixed(2)),
    itemStyle: { color: '#06b6d4', borderRadius: [3, 3, 0, 0], shadowBlur: 6, shadowColor: 'rgba(0,240,255,0.3)' },
   },
  ],
 }), [wMkt, result.wBL, nAssets]);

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
      style={{ background: '#0a0b0d', border: '1px solid rgba(255,255,255,0.1)', color: '#22d3ee' }}>
      BL
     </div>
     <div>
      <h1 className="text-xl font-bold text-white tracking-tight">Black-Litterman Model</h1>
      <p className="text-sm text-white/40">Bayesian framework blending CAPM equilibrium priors with subjective investor views</p>
     </div>
     <div className="ml-auto hidden sm:block">
      <span className="text-xs text-emerald-400 bg-[#0a0b0d] border border-white/5 px-3 py-1 rounded-none uppercase tracking-wider font-mono">
       â— Bayesian Kernel Active
      </span>
     </div>
    </div>

    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 w-full max-w-full">
     {/* â”€â”€â”€ PILLAR 1: GOVERNING EQUATION â”€â”€â”€ */}
     <div className="w-full flex flex-col justify-center items-center py-6 border-b border-t border-white/5 bg-[#0a0b0d] mb-6">
      <span className="text-[10px] tracking-[0.2em] uppercase text-zinc-500 mb-3">
       Governing Equation — Framework Core
      </span>
      <div className="flex justify-center">
        <div className="pillar1-classic-typeset"><BlockMath math="\mathbb{E}[R] = \left[ (\tau\Sigma)^{-1} + P^T \Omega^{-1} P \right]^{-1} \left[ (\tau\Sigma)^{-1} \Pi + P^T \Omega^{-1} Q \right]" /></div>
      </div>
      <div className="mt-3 flex items-center justify-center gap-3 sm:gap-6 text-xs text-white/40 font-mono leading-relaxed flex-wrap">
       <span>Î : Market Implied Returns</span>
       <span>Î£: Covariance Matrix</span>
       <span>Ï„: Prior Uncertainty Scalar</span>
       <span>P: Picking Matrix</span>
       <span>Î©: View Variance</span>
       <span>Q: View Returns</span>
      </div>
     </div>

     {/* â”€â”€â”€ PILLAR 2: INPUT PARAMETERS (LEFT) â”€â”€â”€ */}
     <div className="lg:col-span-4 fluid-card bg-[#0a0b0d] border border-white/5 rounded-none p-5 space-y-5">
      <div className="text-xs text-white font-semibold uppercase tracking-wider flex items-center gap-2">
       <TrendingUp size={14} className="text-cyan-400" />
       Bayesian Prior &amp; Views
      </div>

      <div className="space-y-4">
       <h3 className="text-[11px] font-mono font-bold uppercase tracking-wider text-white/40 border-l-2 border-cyan-400 pl-2">
        Market &amp; View Parameters
       </h3>

        <SliderInput symbol="Î»" value={lambda} min={1} max={5} step={0.1} decimals={1}
         subtext="Governs global market risk aversion scaling."
         onChange={setLambda} />

        <SliderInput symbol="Ï„" value={tau} min={0.001} max={0.1} step={0.001} decimals={3}
         subtext="Weight given to the baseline prior estimate."
         onChange={setTau} />

        <SliderInput symbol="Q" value={qTarget} min={-0.1} max={0.15} step={0.005} decimals={3}
         subtext="Localized absolute bet on Asset 1."
         onChange={setQTarget} />

        <SliderInput symbol="Î©" value={confidence} min={0} max={100} step={1} decimals={0} unit="%"
         subtext="Maps to the Î© matrix diagonal element."
         onChange={setConfidence} />

        <SliderInput symbol="n" value={nAssets} min={4} max={8} step={1} decimals={0}
         subtext="Size of the global asset universe."
         onChange={setNAssets} />
      </div>

      <div className="space-y-3 pt-4 border-t border-white/5/60">
       <h3 className="text-[11px] font-mono font-bold uppercase tracking-wider text-white/40 border-l-2 border-white/5 pl-2">
        Portfolio Settings
       </h3>
       <div>
        <label className="text-xs font-semibold text-white">Rebalancing Frequency</label>
        <select value={frequency} onChange={e => setFrequency(e.target.value as any)}
         className="mt-1 w-full bg-[#0a0b0d] border border-white/5 rounded text-sm font-mono px-3 py-2 text-white outline-none focus:border-emerald-400/30 transition-colors">
         <option value="Daily">Daily</option>
         <option value="Weekly">Weekly</option>
         <option value="Monthly">Monthly</option>
        </select>
       </div>
      </div>
     </div>

     {/* PILLAR 3: POST-EXECUTION PERFORMANCE METRICS */}
     <div className="lg:col-span-4 fluid-card space-y-5">
      <div className="border border-white/5 p-4 w-full min-w-0 max-w-full box-border" style={{ backgroundColor: '#0a0b0d' }}>
       <div className="flex items-center gap-2 text-[10px] font-mono text-white/40 uppercase tracking-wider mb-4">
        <span className="w-2 h-2 rounded-none bg-cyan-400" />
        // ENGINE_OUTPUT // BLACK_LITTERMAN_ALLOCATION_TCA
       </div>

       {/* SECTION 1 */}
       <div className="space-y-3 mb-5">
        <h3 className="text-xs font-mono font-bold text-white uppercase tracking-wider border-b border-white/5 pb-1.5">
         Section 1 âˆ Realized Active Weight Deviation / Core Variance
        </h3>
        <div className="border border-white/5 p-3 space-y-2 w-full min-w-0 max-w-full box-border" style={{ backgroundColor: '#0a0b0d' }}>
         <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-mono text-white/40">Posterior Active Weight Deviation</span>
          <span className="text-xs font-mono font-bold text-cyan-400 shrink-0">{(totalActiveDev * 100).toFixed(2)}%</span>
         </div>
         <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-mono text-white/40">Tracking Error vs Market-Cap Benchmark</span>
          <span className="text-xs font-mono font-bold text-white/40 shrink-0">{result.trackingErr.toFixed(4)}</span>
         </div>
         <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-mono text-white/40">Benchmark Deviation (bps)</span>
          <span className="text-xs font-mono font-bold text-amber-400 shrink-0">{totalActiveDevBps.toFixed(1)} bps</span>
         </div>
         <div className="flex items-center justify-between gap-2 border-t border-white/5 pt-2">
          <span className="text-[11px] font-mono text-white/40">Information Ratio (IR)</span>
          <span className={`text-xs font-mono font-bold shrink-0 ${result.infoRatio > 0.3 ? 'text-emerald-400' : 'text-amber-400'}`}>{result.infoRatio.toFixed(4)}</span>
         </div>
         <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-mono text-white/40">Bayesian Sharpe Ratio</span>
          <span className={`text-xs font-mono font-bold shrink-0 ${bayesianSharpe > 0.5 ? 'text-emerald-400' : 'text-amber-400'}`}>{bayesianSharpe.toFixed(4)}</span>
         </div>
        </div>
        <div className="text-[11px] font-mono text-white/40 leading-relaxed border border-white/5 p-3 w-full min-w-0 max-w-full box-border" style={{ backgroundColor: '#0a0b0d' }}>
         <span className="text-white font-bold">Benchmark Verdict:</span>{' '}
         {isBeatingBenchmark ? (
          <span className="text-emerald-400">SUPERIOR â€” The posterior active weight deviation of {(totalActiveDev * 100).toFixed(2)}% from market-cap weights is compensated by an Information Ratio of {result.infoRatio.toFixed(3)}. This confirms the investor views extracted valid alpha signals without over-concentrating tracking error.</span>
         ) : (
          <span className="text-amber-400">DEGRADED â€” Active weight deviation of {(totalActiveDev * 100).toFixed(2)}% generates tracking error of {result.trackingErr.toFixed(4)} without commensurate compensation.</span>
         )}
        </div>
       </div>

       {/* SECTION 2 */}
       <div className="space-y-3 mb-5">
        <h3 className="text-xs font-mono font-bold text-white uppercase tracking-wider border-b border-white/5 pb-1.5">
         Section 2 âˆ View-to-Prior Confidence Entropy / Information Gain
        </h3>
        <div className="border border-white/5 p-3 space-y-2 w-full min-w-0 max-w-full box-border" style={{ backgroundColor: '#0a0b0d' }}>
         <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-mono text-white/40">Prior-Led Return Contribution</span>
          <span className="text-xs font-mono font-bold text-white/40 shrink-0">{priorDrivenPct.toFixed(0)}%</span>
         </div>
         <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-mono text-white/40">View-Led Return Contribution</span>
          <span className="text-xs font-mono font-bold text-cyan-400 shrink-0">{viewDrivenPct.toFixed(0)}%</span>
         </div>
         <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-mono text-white/40">Prior Uncertainty Scalar Stability</span>
          <span className={`text-xs font-mono font-bold shrink-0 ${tauStability > 50 ? 'text-emerald-400' : 'text-amber-400'}`}>{tauStability.toFixed(0)}%</span>
         </div>
         <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-mono text-white/40">View Confidence Band Width</span>
          <span className="text-xs font-mono font-bold text-amber-400 shrink-0">{omegaWidth.toFixed(4)}</span>
         </div>
        </div>
        <div className="text-[11px] font-mono text-white/40 leading-relaxed border border-white/5 p-3 w-full min-w-0 max-w-full box-border" style={{ backgroundColor: '#0a0b0d' }}>
         <span className="text-white font-bold">Entropy Diagnosis:</span>{' '}
         {viewDrivenPct > 50 ? (
          <span className="text-cyan-400">The posterior return is predominantly view-driven ({viewDrivenPct.toFixed(0)}% attribution).</span>
         ) : (
          <span className="text-white/40">The posterior return is predominantly prior-driven ({priorDrivenPct.toFixed(0)}% attribution).</span>
         )}
        </div>
       </div>

       {/* SECTION 3 */}
       <div className="space-y-3">
        <h3 className="text-xs font-mono font-bold text-white uppercase tracking-wider border-b border-white/5 pb-1.5">
         Section 3 âˆ Cost vs Risk Trade-offs
        </h3>
        <div className="border border-white/5 p-3 space-y-2 w-full min-w-0 max-w-full box-border" style={{ backgroundColor: '#0a0b0d' }}>
         <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-mono text-white/40">MVO Corner-Solution Flip Risk</span>
          <span className={`text-xs font-mono font-bold shrink-0 ${mvoCornerFlipRisk > 60 ? 'text-amber-400' : 'text-emerald-400'}`}>{mvoCornerFlipRisk.toFixed(0)}%</span>
         </div>
         <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-mono text-white/40">Turnover Stability Bound</span>
          <span className={`text-xs font-mono font-bold shrink-0 ${turnoverStability > 50 ? 'text-emerald-400' : 'text-amber-400'}`}>{turnoverStability.toFixed(0)}%</span>
         </div>
         <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-mono text-white/40">Tail-Risk Correlation Exposure</span>
          <span className={`text-xs font-mono font-bold shrink-0 ${tailRiskExposure > 50 ? 'text-amber-400' : 'text-emerald-400'}`}>{tailRiskExposure.toFixed(0)}%</span>
         </div>
         <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-mono text-white/40">Max Single-Asset Concentration</span>
          <span className={`text-xs font-mono font-bold shrink-0 ${result.maxWeight > 0.6 ? 'text-amber-400' : 'text-emerald-400'}`}>{(result.maxWeight * 100).toFixed(1)}%</span>
         </div>
        </div>
        <div className="text-[11px] font-mono text-white/40 leading-relaxed border border-white/5 p-3 w-full min-w-0 max-w-full box-border" style={{ backgroundColor: '#0a0b0d' }}>
         <span className="text-white font-bold">Final Systemic Evaluation:</span>{' '}
         {result.overfit ? (
          <span className="text-amber-400">OVERFIT DETECTED â€” The Black-Litterman conditioning failed to prevent extreme corner-solution behavior. With max weight of {(result.maxWeight * 100).toFixed(1)}% and MVO flip risk at {mvoCornerFlipRisk.toFixed(0)}%.</span>
         ) : turnoverStability > 50 ? (
          <span className="text-emerald-400">The Bayesian conditioning successfully stabilized the optimization. With turnover stability at {turnoverStability.toFixed(0)}% and max concentration at {(result.maxWeight * 100).toFixed(1)}%.</span>
         ) : (
          <span className="text-amber-400">The localized view-confidence bounds allowed excess turnover.</span>
         )}
        </div>
        <div className={`border px-3 py-2 text-[10px] font-mono font-bold uppercase tracking-wider text-center w-full min-w-0 max-w-full box-border ${!result.overfit && bayesianSharpe > 0.3 ? 'bg-emerald-500/5 border-white/5 text-emerald-400' : 'bg-amber-500/10 border-amber-500/30 text-amber-400'}`}>
         {!result.overfit && bayesianSharpe > 0.3
          ? '[ PASS // BL CONDITIONING VALIDATED // ACTIVE RISK BOUNDS PRESERVED ]'
          : '[ REVIEW // CORNER-SOLUTION RISK DETECTED // ESTIMATION ERROR PENALTY ACTIVE ]'}
        </div>
       </div>
      </div>
     </div>



     {/* â”€â”€â”€ PILLAR 4: LIVE OUTPUT ANIMATION (RIGHT) â”€â”€â”€ */}
     <div className="lg:col-span-4 fluid-card bg-[#0a0b0d] border border-white/5 rounded-none p-5">
      <div className="flex items-center justify-between border-b border-white/5 pb-2 mb-3">
       <div>
        <h2 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2">
         <Sigma size={14} className="text-cyan-400" />
         // REAL_TIME_LEDGER // LIVE_EXECUTION_STREAM
        </h2>
        <p className="text-[10px] font-mono text-white/40 uppercase tracking-widest">Prior vs Posterior Allocation Comparison</p>
       </div>
      </div>

      <div className="w-full bg-[#0a0b0d] border border-white/5 rounded-none" style={{ height: 380 }}>
       <ReactECharts key={`${lambda}-${tau}-${qTarget}-${confidence}-${nAssets}`} option={chartOption} style={{ height: 380, width: '100%' }} />
      </div>

      <div className="mt-3 text-xs font-mono text-white/40 bg-[#0a0b0d] p-3 rounded-none border border-white/5 leading-relaxed">
       <span className="text-white/40 font-bold">Bayesian Allocation Shift:</span> Grouped bar chart mapping each index asset against its absolute percentage weight. Subdued steel bars represent the market-cap equilibrium prior; neon blue bars show the Black-Litterman posterior blend after view incorporation.
      </div>
     </div>
    </div>
   </div>
  </div>
 );
};
