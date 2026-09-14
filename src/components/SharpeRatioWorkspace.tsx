import React, { useState, useMemo, useEffect, useCallback } from 'react';
import { useAssetClassPreselect } from '../hooks/useAssetClassPreselect';
import { ArrowLeft, TrendingUp, Sigma, BarChart3, AlertTriangle, Cpu, GitFork } from 'lucide-react';
import { LineChart, Line, ScatterChart, Scatter, XAxis, YAxis, Tooltip, CartesianGrid, ResponsiveContainer, ComposedChart, BarChart, Bar, Legend } from 'recharts';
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

const ASSET_NAMES = ['S&P 500', 'NASDAQ', 'Treasuries', 'Corporate Bonds', 'Gold', 'REITs', 'Commodities', 'Emerging Markets', 'Small Caps', 'TIPS'];
const COLORS = ['#10b981', '#06b6d4', '#f59e0b', '#a855f7', '#3b82f6', '#ef4444', '#10b981', '#f97316', '#ec4899', '#06b6d4'];

function matInv(n: number, A: number[][]): number[][] {
 const aug = A.map((row, i) => [...row, ...Array.from({ length: n }, (_, j) => i === j ? 1 : 0)]);
 for (let col = 0; col < n; col++) {
  let pivot = col;
  while (pivot < n && Math.abs(aug[pivot][col]) < 1e-12) pivot++;
  if (pivot === n) continue;
  [aug[col], aug[pivot]] = [aug[pivot], aug[col]];
  const div = aug[col][col];
  for (let j = 0; j < 2 * n; j++) aug[col][j] /= div;
  for (let row = 0; row < n; row++) {
   if (row !== col) { const factor = aug[row][col]; for (let j = 0; j < 2 * n; j++) aug[row][j] -= factor * aug[col][j]; }
  }
 }
 return aug.map(row => row.slice(n));
}

function computeSharpeOptimization(
 n: number,
 muBase: number,
 sigmaBase: number,
 rhoBase: number,
 rf: number,
 maxWeight: number,
 sigmaAdj: number,
 rhoAdj: number,
 longOnly: boolean
) {
 const eps = 1e-6;
 const mu: number[] = [];
 for (let i = 0; i < n; i++) {
  mu.push(muBase + (i % 3 - 1) * 0.015 + i * 0.004);
 }
 const Sigma: number[][] = Array.from({ length: n }, () => Array(n).fill(0));
 for (let i = 0; i < n; i++) {
  for (let j = 0; j < n; j++) {
   if (i === j) {
    Sigma[i][j] = (sigmaBase + (i % 4) * 0.015) * sigmaAdj;
   } else {
    const corr = rhoBase * rhoAdj + 0.05 * (Math.abs(i - j) % 2 === 0 ? 1 : -1);
    const clampedRho = Math.max(-0.1, Math.min(0.9, corr));
    const si = (sigmaBase + (i % 4) * 0.015) * sigmaAdj;
    const sj = (sigmaBase + (j % 4) * 0.015) * sigmaAdj;
    Sigma[i][j] = clampedRho * si * sj;
   }
  }
 }
 const muReg = mu.map(m => m);
 const SigmaReg = Sigma.map((row, i) => row.map((v, j) => i === j ? v + eps : v));
 const SigmaInv = matInv(n, SigmaReg);

 const excessReturns = mu.map(m => m - rf);
 const rawTangency = matVecMul(SigmaInv, excessReturns);
 const absSum = rawTangency.reduce((s, v) => s + Math.abs(v), 0);
 const sumRaw = rawTangency.reduce((s, v) => s + v, 0);

 let optimalWeights: number[];
 if (longOnly) {
  let ws = rawTangency.map(v => Math.max(0, v));
  const wSum = ws.reduce((s, v) => s + v, 0);
  if (wSum > 0) ws = ws.map(v => v / wSum);
  const cap = maxWeight;
  let iter = 0;
  while (iter < 100) {
   let totalAbove = 0;
   let totalBelow = 0;
   let capActive = false;
   for (let i = 0; i < n; i++) {
    if (ws[i] > cap) {
     totalAbove += ws[i] - cap;
     ws[i] = cap;
     capActive = true;
    }
   }
   if (!capActive) break;
   const belowIndices = ws.map((v, i) => v < cap ? i : -1).filter(i => i >= 0);
   const belowSum = belowIndices.reduce((s, i) => s + ws[i], 0);
   if (belowSum > 0) {
    for (const i of belowIndices) {
     ws[i] += totalAbove * (ws[i] / belowSum);
    }
   }
   iter++;
  }
  optimalWeights = ws;
 } else {
  const wSum = sumRaw;
  if (Math.abs(wSum) > 1e-12) {
   optimalWeights = rawTangency.map(v => v / wSum);
  } else {
   optimalWeights = Array(n).fill(1 / n);
  }
  for (let i = 0; i < n; i++) {
   optimalWeights[i] = Math.max(-maxWeight * 2, Math.min(maxWeight * 2, optimalWeights[i]));
  }
 }

 const portReturn = dot(optimalWeights, mu);
 const portVar = dot(optimalWeights, matVecMul(Sigma, optimalWeights));
 const portVol = Math.sqrt(portVar);
 const sharpe = portVol > 1e-12 ? (portReturn - rf) / portVol : 0;

 const randPortfolios: { vol: number; ret: number }[] = [];
 for (let i = 0; i < 800; i++) {
  let rw: number[];
  if (longOnly) {
   const raw = Array.from({ length: n }, () => Math.random());
   const s = raw.reduce((a, b) => a + b, 0);
   rw = raw.map(v => v / s);
  } else {
   rw = Array.from({ length: n }, () => (Math.random() - 0.5) * 2);
   const s = rw.reduce((a, b) => a + b, 0);
   if (Math.abs(s) > 1e-12) rw = rw.map(v => v / s);
  }
  const r = dot(rw, mu);
  const v = Math.sqrt(dot(rw, matVecMul(Sigma, rw)));
  randPortfolios.push({ vol: v, ret: r });
 }

 const frontierPoints: { vol: number; ret: number }[] = [];
 const volSteps = 60;
 const maxVol = Math.max(...randPortfolios.map(p => p.vol));
 const minVol = Math.min(...randPortfolios.map(p => p.vol));
 for (let i = 0; i <= volSteps; i++) {
  const targetVol = minVol + (maxVol - minVol) * i / volSteps;
  let bestRet = -Infinity;
  for (const p of randPortfolios) {
   if (Math.abs(p.vol - targetVol) < 0.005 && p.ret > bestRet) {
    bestRet = p.ret;
   }
  }
  if (bestRet > -Infinity) {
   frontierPoints.push({ vol: targetVol, ret: bestRet });
  }
 }
 frontierPoints.sort((a, b) => a.vol - b.vol);

 const calPoints: { vol: number; ret: number }[] = [];
 for (let i = 0; i <= 60; i++) {
  const vol = (maxVol * 1.3) * i / 60;
  const ret = rf + sharpe * vol;
  calPoints.push({ vol, ret });
 }

 const concentration = Math.max(...optimalWeights);

 return { mu, Sigma, optimalWeights, portReturn, portVol, sharpe, randPortfolios, frontierPoints, calPoints, concentration };
}

function dot(a: number[], b: number[]): number {
 return a.reduce((s, v, i) => s + v * b[i], 0);
}

function matVecMul(A: number[][], v: number[]): number[] {
 return A.map(row => row.reduce((s, a, j) => s + a * v[j], 0));
}

export const SharpeRatioWorkspace: React.FC<{ onBack?: () => void }> = ({ onBack }) => {
 const [rf, setRf] = useState(0.045);
 const [maxWeight, setMaxWeight] = useState(0.35);
 const [sigmaAdj, setSigmaAdj] = useState(1.0);
 const [rhoAdj, setRhoAdj] = useState(0.30);
 const [nAssets, setNAssets] = useState(5);
 const [longOnly, setLongOnly] = useState(true);
 const [dataMode, setDataMode] = useState<DataMode>('synthetic');
 const [symbol, setSymbol] = useState('');
  useAssetClassPreselect(setSymbol);

 const { optimalWeights, portReturn, portVol, sharpe, randPortfolios, frontierPoints, calPoints, concentration } = useMemo(
  () => computeSharpeOptimization(nAssets, 0.12, 0.18, 0.30, rf, maxWeight, sigmaAdj, rhoAdj, longOnly),
  [nAssets, rf, maxWeight, sigmaAdj, rhoAdj, longOnly]
  );

  const handleSnapshotReady = useCallback((snapshot: InstrumentSnapshot) => {
    setDataMode('live');
  }, []);

  const { data: candles, loading: candlesLoading } = useCandleData(symbol, { enabled: dataMode === 'live' });
 const { liveParams } = useModelData('SHARPE_RATIO', symbol, dataMode === 'live');

 useEffect(() => {
  if (dataMode !== 'live' || !liveParams.returns?.length) return;
 }, [dataMode, liveParams]);

 const isDegenerate = sharpe < 0.5 || concentration > 0.80;

 const chartData = useMemo(() => {
  const frontier = frontierPoints.map(p => ({ vol: +(p.vol * 100).toFixed(2), ret: +(p.ret * 100).toFixed(2), type: 'frontier' }));
  const cal = calPoints.map(p => ({ vol: +(p.vol * 100).toFixed(2), ret: +(p.ret * 100).toFixed(2), type: 'cal' }));
  const scatter = randPortfolios.map(p => ({ vol: +(p.vol * 100).toFixed(2), ret: +(p.ret * 100).toFixed(2), type: 'random' }));
  const tangency = [{ vol: +(portVol * 100).toFixed(2), ret: +(portReturn * 100).toFixed(2), type: 'tangency' }];
  return { frontier, cal, scatter, tangency };
 }, [frontierPoints, calPoints, randPortfolios, portVol, portReturn]);

 const weightData = useMemo(() => {
  return Array.from({ length: nAssets }, (_, i) => ({
   name: ASSET_NAMES[i % ASSET_NAMES.length],
   weight: +(optimalWeights[i] * 100).toFixed(1),
   fill: COLORS[i % COLORS.length],
  }));
 }, [optimalWeights, nAssets]);

  return (
   <div className="h-full w-full overflow-y-auto custom-scrollbar antialiased engine-workspace-wrapper" style={{ backgroundColor: '#0a0b0d' }}>
    <div className="max-w-7xl mx-auto px-4 sm:px-8 py-6 space-y-6">
     <div className="border border-white/5 p-4 flex items-center gap-4">
      {onBack && <button onClick={onBack} className="flex items-center gap-1.5 px-3 py-2 rounded-none text-sm font-bold uppercase tracking-wider text-white/40 hover:text-cyan-400 transition-all" style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)' }}><ArrowLeft size={14} /> Back</button>}
      <div className="border border-white/10 p-2 flex items-center justify-center text-cyan-400"><Sigma size={20} /></div>
      <h1 className="font-mono text-sm font-bold text-white uppercase tracking-widest">Sharpe Ratio Optimization — Tangency Portfolio Solver</h1>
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
      
      <div className="latex-scroll-container flex flex-wrap items-center justify-center gap-x-6 gap-y-2 px-4">
        <div className="pillar1-classic-typeset"><BlockMath math={`
\\begin{aligned}
\\max_w \\quad &\\frac{w^T \\mu - R_f}{\\sqrt{w^T \\Sigma w}} \\\\
\\text{s.t.} \\quad &w^T \\mathbf{1} = 1, \\quad w_i \\ge 0
\\end{aligned}
`} /></div>
      </div>
      <div className="mt-3 flex items-center justify-center gap-3 sm:gap-6 text-xs text-white/40 font-mono leading-relaxed flex-wrap">
       <span>Sharpe Ratio Objective</span>
       <span>Full Investment Constraint</span>
       <span>Long-Only Boundary</span>
       <span>Tangency: w* ∝ Σ⁻¹(μ − R_f)</span>
      </div>
     </div>
    </div>

     <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 w-full max-w-full box-border">
      <div className="lg:col-span-4 fluid-card border border-white/5 p-4 space-y-4">
       <div className="font-mono text-[10px] text-white/60 uppercase tracking-widest">// PARAMETER_CONTROLS // INPUT_VECTORS</div>

        <SliderInput label="Risk-Free Rate (R_f)" symbol="R_f" value={rf} min={0} max={0.10} step={0.005} decimals={3}
         subtext="Baseline hurdle yield (3-Month Treasury proxy)."
         onChange={setRf} />

        <SliderInput label="Max Asset Concentration" symbol="w_max" value={maxWeight} min={0.10} max={1.0} step={0.05} decimals={2}
         subtext="Caps single-position dominance."
         onChange={setMaxWeight} />

        <SliderInput label="Volatility Scaling" symbol="σ_adj" value={sigmaAdj} min={0.5} max={2.0} step={0.1} decimals={1}
         subtext="Scales all asset volatilities."
         onChange={setSigmaAdj} />

        <SliderInput label="Correlation Sensitivity" symbol="ρ_adj" value={rhoAdj} min={0} max={1.0} step={0.05} decimals={2}
         subtext="Diversification multiplier."
         onChange={setRhoAdj} />

        <SliderInput label="Asset Channels (n)" symbol="n" value={nAssets} min={3} max={10} step={1} decimals={0}
         subtext="Number of asset classes in the universe."
         onChange={setNAssets} />

       <div className="space-y-1.5">
        <label className="text-xs font-semibold text-white">Execution Mode</label>
        <div className="flex gap-1.5">
         <button onClick={() => setLongOnly(true)}
          className={`px-3 py-1.5 rounded-none text-xs font-mono font-bold uppercase tracking-wider transition-all ${
           longOnly
            ? 'bg-emerald-400/20 border border-emerald-400/30 text-cyan-400'
            : 'bg-[#0a0b0d]/60 border border-white/5/60 text-white/40 hover:text-white'
          }`}>
          Long-Only
         </button>
         <button onClick={() => setLongOnly(false)}
          className={`px-3 py-1.5 rounded-none text-xs font-mono font-bold uppercase tracking-wider transition-all ${
           !longOnly
            ? 'bg-amber-500/10 border border-amber-500/40 text-emerald-400'
            : 'bg-[#0a0b0d]/60 border border-white/5/60 text-white/40 hover:text-white'
          }`}>
          Long/Short
         </button>
        </div>
        <p className="text-[11px] text-white/40 font-mono">{longOnly ? 'No short-selling allowed (wᵢ ≥ 0).' : 'Unconstrained weights (short-selling permitted).'}</p>
       </div>
       </div>

       <div className="lg:col-span-4 fluid-card border border-white/5 p-4 space-y-4">
       <div className="font-mono text-[10px] text-white/60 uppercase tracking-widest">// ENGINE_OUTPUT // MODEL_ANALYTICS</div>

       <div className="divide-y divide-white/5">
        <div className="flex justify-between items-center py-2">
         <span className="font-mono text-xs text-white/60">Expected Return</span>
         <span className="font-mono text-sm text-cyan-400">{(portReturn * 100).toFixed(2)}%</span>
        </div>
        <div className="flex justify-between items-center py-2">
         <span className="font-mono text-xs text-white/60">Systemic Volatility</span>
         <span className="font-mono text-sm text-emerald-400">{(portVol * 100).toFixed(2)}%</span>
        </div>
        <div className="flex justify-between items-center py-2">
         <span className="font-mono text-xs text-white/60">Assets (n)</span>
         <span className="font-mono text-sm text-white">{nAssets}</span>
        </div>
       </div>

       <div className="border border-emerald-400/20 p-3 text-center">
        <span className={`font-mono text-xs ${isDegenerate ? 'text-rose-400' : 'text-emerald-400'} uppercase tracking-widest`}>
         {isDegenerate
          ? '[ WARNING // FRONTIER COLLAPSE // DIVERSIFICATION FAILURE ]'
          : '[ PASS // SYSTEM_VALIDATED ]'}
        </span>
       </div>
      </div>

      <div className="lg:col-span-4 fluid-card border border-white/5 p-3 space-y-3">
       <div className="font-mono text-[10px] text-white/60 uppercase tracking-widest">// REAL_TIME_LEDGER // LIVE_EXECUTION_STREAM</div>

       <div className="border border-white/5" style={{ aspectRatio: '16/9', maxHeight: '260px' }}>
        <ResponsiveContainer width="100%" height="100%">
         <ComposedChart margin={{ top: 4, right: 6, bottom: 2, left: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" />
          <XAxis dataKey="vol" stroke="rgba(255,255,255,0.4)" tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 9, fontFamily: 'ui-monospace, monospace' }} type="number" domain={[0, 'auto']} />
          <YAxis stroke="rgba(255,255,255,0.4)" tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 9, fontFamily: 'ui-monospace, monospace' }}
           tickFormatter={(v: number) => `${v.toFixed(1)}%`} domain={[0, 'auto']} />
          <Tooltip contentStyle={{ backgroundColor: '#0a0b0d', border: '1px solid rgba(255,255,255,0.1)', fontSize: '10px', fontFamily: 'ui-monospace, monospace' }}
           formatter={(value: number) => [`${value.toFixed(2)}%`]}
          />
          <Scatter data={chartData.scatter} dataKey="ret" xAxisId={0} yAxisId={0} fill="#475569" opacity={0.25} isAnimationActive={false} name="Random Portfolios" />
          <Line data={chartData.frontier} dataKey="ret" xAxisId={0} yAxisId={0} stroke="#06b6d4" strokeWidth={2} dot={false} name="Efficient Frontier" isAnimationActive={false} />
          <Line data={chartData.cal} dataKey="ret" xAxisId={0} yAxisId={0} stroke="#10b981" strokeWidth={2} strokeDasharray="6 3" dot={false} name="Capital Allocation Line" isAnimationActive={false} />
          <Scatter data={chartData.tangency} dataKey="ret" xAxisId={0} yAxisId={0} fill="#10b981" stroke="#0a0b0d" strokeWidth={2} name="Tangency Portfolio" />
         </ComposedChart>
        </ResponsiveContainer>
       </div>

       <div className="space-y-1.5 border border-white/5 p-3">
        <div className="font-mono text-[10px] text-white/40 leading-relaxed">
         <span className="text-white/60">Efficient Frontier (cyan):</span> Optimal risk-return trade-off across the portfolio universe. CAL (green): Capital Allocation Line at tangency. Raising R<sub>f</sub> pivots the CAL upward. Increasing ρ<sub>adj</sub> collapses the frontier inward.
        </div>
       </div>
      </div>
    </div>
   </div>
  </div>
 );
};
