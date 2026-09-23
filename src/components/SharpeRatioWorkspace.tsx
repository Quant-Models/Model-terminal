import React, { useState, useMemo, useCallback } from 'react';
import { useAssetClassPreselect } from '../hooks/useAssetClassPreselect';
import { Sigma } from 'lucide-react';
import { LineChart, Line, ScatterChart, Scatter, XAxis, YAxis, Tooltip, CartesianGrid, ResponsiveContainer, ComposedChart } from 'recharts';
import { BlockMath } from './math/MathRenderer';
import { InstrumentPicker } from './InstrumentPicker';
import type { InstrumentSnapshot } from '../lib/api';
import type { DataMode } from '../types/marketData';
import { useCandleData } from '../hooks/useCandleData';
import { useModelData } from '../hooks/useModelData';
import { AbstractModelLayout } from './AbstractModelLayout';
import { ParamSlider } from './ParamSlider';
import { useQuantModel } from '../hooks/useQuantModel';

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

function dot(a: number[], b: number[]): number {
 return a.reduce((s, v, i) => s + v * b[i], 0);
}

function matVecMul(A: number[][], v: number[]): number[] {
 return A.map(row => row.reduce((s, a, j) => s + a * v[j], 0));
}

function computeSharpeOptimization(
 n: number, muBase: number, sigmaBase: number, rhoBase: number,
 rf: number, maxWeight: number, sigmaAdj: number, rhoAdj: number, longOnly: boolean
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
 const SigmaReg = Sigma.map((row, i) => row.map((v, j) => i === j ? v + eps : v));
 const SigmaInv = matInv(n, SigmaReg);
 const excessReturns = mu.map(m => m - rf);
 const rawTangency = matVecMul(SigmaInv, excessReturns);

 let optimalWeights: number[];
 if (longOnly) {
  let ws = rawTangency.map(v => Math.max(0, v));
  const wSum = ws.reduce((s, v) => s + v, 0);
  if (wSum > 0) ws = ws.map(v => v / wSum);
  const cap = maxWeight;
  let iter = 0;
  while (iter < 100) {
   let totalAbove = 0;
   let capActive = false;
   for (let i = 0; i < n; i++) {
    if (ws[i] > cap) { totalAbove += ws[i] - cap; ws[i] = cap; capActive = true; }
   }
   if (!capActive) break;
   const belowIndices = ws.map((v, i) => v < cap ? i : -1).filter(i => i >= 0);
   const belowSum = belowIndices.reduce((s, i) => s + ws[i], 0);
   if (belowSum > 0) { for (const i of belowIndices) ws[i] += totalAbove * (ws[i] / belowSum); }
   iter++;
  }
  optimalWeights = ws;
 } else {
  const wSum = rawTangency.reduce((s, v) => s + v, 0);
  optimalWeights = Math.abs(wSum) > 1e-12 ? rawTangency.map(v => v / wSum) : Array(n).fill(1 / n);
  for (let i = 0; i < n; i++) optimalWeights[i] = Math.max(-maxWeight * 2, Math.min(maxWeight * 2, optimalWeights[i]));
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
  randPortfolios.push({ vol: Math.sqrt(dot(rw, matVecMul(Sigma, rw))), ret: dot(rw, mu) });
 }

 const frontierPoints: { vol: number; ret: number }[] = [];
 const volSteps = 60;
 const maxVol = Math.max(...randPortfolios.map(p => p.vol));
 const minVol = Math.min(...randPortfolios.map(p => p.vol));
 for (let i = 0; i <= volSteps; i++) {
  const targetVol = minVol + (maxVol - minVol) * i / volSteps;
  let bestRet = -Infinity;
  for (const p of randPortfolios) {
   if (Math.abs(p.vol - targetVol) < 0.005 && p.ret > bestRet) bestRet = p.ret;
  }
  if (bestRet > -Infinity) frontierPoints.push({ vol: targetVol, ret: bestRet });
 }
 frontierPoints.sort((a, b) => a.vol - b.vol);

 const calPoints: { vol: number; ret: number }[] = [];
 for (let i = 0; i <= 60; i++) {
  const vol = (maxVol * 1.3) * i / 60;
  calPoints.push({ vol, ret: rf + sharpe * vol });
 }

 return { optimalWeights, portReturn, portVol, sharpe, randPortfolios, frontierPoints, calPoints, concentration: Math.max(...optimalWeights) };
}

export const SharpeRatioWorkspace: React.FC<{ onBack?: () => void }> = ({ onBack }) => {
 const [longOnly, setLongOnly] = useState(true);
 const [dataMode, setDataMode] = useState<DataMode>('synthetic');
 const [symbol, setSymbol] = useState('');
 useAssetClassPreselect(setSymbol);

 const compute = useCallback((p: Record<string, number>) => {
  const opt = computeSharpeOptimization(p.nAssets, 0.12, 0.18, 0.30, p.rf, p.maxWeight, p.sigmaAdj, p.rhoAdj, longOnly);
  return {
   outputs: {
    sharpe: { label: 'Sharpe Ratio', value: opt.sharpe.toFixed(4), color: 'text-cyan-400' },
    portReturn: { label: 'Expected Return', value: (opt.portReturn * 100).toFixed(2) + '%', color: 'text-emerald-400' },
    portVol: { label: 'Portfolio Volatility', value: (opt.portVol * 100).toFixed(2) + '%', color: 'text-emerald-400' },
   },
   status: (opt.sharpe < 0.5 || opt.concentration > 0.80) ? 'warning' as const : 'nominal' as const,
   errors: [],
   warnings: opt.sharpe < 0.5 || opt.concentration > 0.80 ? ['Frontier collapse — diversification failure'] : [],
   ...opt,
  };
 }, [longOnly]);

 const { params, result, wrapParamChange } = useQuantModel({
  modelId: 'SHARPE_RATIO',
  defaultParams: { rf: 0.045, maxWeight: 0.35, sigmaAdj: 1.0, rhoAdj: 0.30, nAssets: 5 },
  compute,
 });

 const handleSnapshotReady = useCallback((snapshot: InstrumentSnapshot) => { setDataMode('live'); }, []);
 const { data: candles, loading: candlesLoading } = useCandleData(symbol, { enabled: dataMode === 'live' });
 const { liveParams } = useModelData('SHARPE_RATIO', symbol, dataMode === 'live');

 const chartData = useMemo(() => ({
  frontier: result.frontierPoints.map(p => ({ vol: +(p.vol * 100).toFixed(2), ret: +(p.ret * 100).toFixed(2), type: 'frontier' })),
  cal: result.calPoints.map(p => ({ vol: +(p.vol * 100).toFixed(2), ret: +(p.ret * 100).toFixed(2), type: 'cal' })),
  scatter: result.randPortfolios.map(p => ({ vol: +(p.vol * 100).toFixed(2), ret: +(p.ret * 100).toFixed(2), type: 'random' })),
  tangency: [{ vol: +(result.portVol * 100).toFixed(2), ret: +(result.portReturn * 100).toFixed(2), type: 'tangency' }],
 }), [result.frontierPoints, result.calPoints, result.randPortfolios, result.portVol, result.portReturn]);

 const parameterControls = (
  <div className="space-y-4">
   <ParamSlider modelId="SHARPE_RATIO" symbol="R_f" value={params.rf} min={0} max={0.10} step={0.005} decimals={3}
    subtext="Baseline hurdle yield (3-Month Treasury proxy)." onChange={wrapParamChange('rf')} />
   <ParamSlider modelId="SHARPE_RATIO" symbol="w_max" value={params.maxWeight} min={0.10} max={1.0} step={0.05} decimals={2}
    subtext="Caps single-position dominance." onChange={wrapParamChange('maxWeight')} />
   <ParamSlider modelId="SHARPE_RATIO" symbol="σ_adj" value={params.sigmaAdj} min={0.5} max={2.0} step={0.1} decimals={1}
    subtext="Scales all asset volatilities." onChange={wrapParamChange('sigmaAdj')} />
   <ParamSlider modelId="SHARPE_RATIO" symbol="ρ_adj" value={params.rhoAdj} min={0} max={1.0} step={0.05} decimals={2}
    subtext="Diversification multiplier." onChange={wrapParamChange('rhoAdj')} />
   <ParamSlider modelId="SHARPE_RATIO" symbol="n" value={params.nAssets} min={3} max={10} step={1} decimals={0}
    subtext="Number of asset classes in the universe." onChange={wrapParamChange('nAssets')} />

   <div className="space-y-1.5">
    <label className="text-xs font-semibold text-white">Execution Mode</label>
    <div className="flex gap-1.5">
     <button onClick={() => setLongOnly(true)}
      className={`px-3 py-1.5 rounded-none text-xs font-mono font-bold uppercase tracking-wider transition-all ${
       longOnly ? 'bg-emerald-400/20 border border-emerald-400/30 text-cyan-400' : 'bg-[#0a0b0d]/60 border border-white/5/60 text-white/40 hover:text-white'
      }`}>Long-Only</button>
     <button onClick={() => setLongOnly(false)}
      className={`px-3 py-1.5 rounded-none text-xs font-mono font-bold uppercase tracking-wider transition-all ${
       !longOnly ? 'bg-amber-500/10 border border-amber-500/40 text-emerald-400' : 'bg-[#0a0b0d]/60 border border-white/5/60 text-white/40 hover:text-white'
      }`}>Long/Short</button>
    </div>
    <p className="text-[11px] text-white/40 font-mono">{longOnly ? 'No short-selling allowed (wᵢ ≥ 0).' : 'Unconstrained weights (short-selling permitted).'}</p>
   </div>
  </div>
 );

 const governingEquation = (
  <div className="pillar1-classic-typeset">
   <div className="latex-scroll-container flex flex-wrap items-center justify-center gap-x-6 gap-y-2 px-4">
    <div className="pillar1-classic-typeset"><BlockMath math={`\\begin{aligned}\n\\max_w \\quad &\\frac{w^T \\mu - R_f}{\\sqrt{w^T \\Sigma w}} \\\\\n\\text{s.t.} \\quad &w^T \\mathbf{1} = 1, \\quad w_i \\ge 0\n\\end{aligned}`} /></div>
   </div>
   <div className="mt-3 flex items-center justify-center gap-3 sm:gap-6 text-xs text-white/40 font-mono leading-relaxed flex-wrap">
    <span>Sharpe Ratio Objective</span>
    <span>Full Investment Constraint</span>
    <span>Long-Only Boundary</span>
    <span>Tangency: w* ∝ Σ⁻¹(μ − R_f)</span>
   </div>
  </div>
 );

 const outputPanel = (
  <div className="space-y-4">
   <div className="divide-y divide-white/5">
    <div className="flex justify-between items-center py-2">
     <span className="font-mono text-xs text-white/60">Expected Return</span>
     <span className="font-mono text-sm text-cyan-400">{(result.portReturn * 100).toFixed(2)}%</span>
    </div>
    <div className="flex justify-between items-center py-2">
     <span className="font-mono text-xs text-white/60">Systemic Volatility</span>
     <span className="font-mono text-sm text-emerald-400">{(result.portVol * 100).toFixed(2)}%</span>
    </div>
    <div className="flex justify-between items-center py-2">
     <span className="font-mono text-xs text-white/60">Assets (n)</span>
     <span className="font-mono text-sm text-white">{params.nAssets}</span>
    </div>
   </div>
   <div className="border border-emerald-400/20 p-3 text-center">
    <span className={`font-mono text-xs ${result.status === 'warning' ? 'text-rose-400' : 'text-emerald-400'} uppercase tracking-widest`}>
     {result.status === 'warning' ? '[ WARNING // FRONTIER COLLAPSE // DIVERSIFICATION FAILURE ]' : '[ PASS // SYSTEM_VALIDATED ]'}
    </span>
   </div>
  </div>
 );

 const chartSection = (
  <div className="space-y-3">
   <div className="border border-white/5" style={{ aspectRatio: '16/9', maxHeight: '260px' }}>
    <ResponsiveContainer width="100%" height="100%">
     <ComposedChart margin={{ top: 4, right: 6, bottom: 2, left: 0 }}>
      <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" />
      <XAxis dataKey="vol" stroke="rgba(255,255,255,0.4)" tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 9, fontFamily: 'ui-monospace, monospace' }} type="number" domain={[0, 'auto']} />
      <YAxis stroke="rgba(255,255,255,0.4)" tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 9, fontFamily: 'ui-monospace, monospace' }}
       tickFormatter={(v: number) => `${v.toFixed(1)}%`} domain={[0, 'auto']} />
      <Tooltip contentStyle={{ backgroundColor: '#0a0b0d', border: '1px solid rgba(255,255,255,0.1)', fontSize: '10px', fontFamily: 'ui-monospace, monospace' }}
       formatter={(value: number) => [`${value.toFixed(2)}%`]} />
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
 );

 return (
  <AbstractModelLayout
   title="Sharpe Ratio Optimization"
   description="Tangency Portfolio Solver — Maximize risk-adjusted excess return"
   icon="SR"
   onBack={onBack}
   modelId="SHARPE_RATIO"
   parameterControls={parameterControls}
   governingEquation={governingEquation}
   outputPanel={outputPanel}
   chartSection={chartSection}
   chartHeader={<Sigma size={14} className="text-cyan-400" />}
   status={result.status}
   errors={result.errors}
   warnings={result.warnings}
   headerExtra={<InstrumentPicker symbol={symbol} onSymbolChange={setSymbol} loading={candlesLoading} onSnapshotReady={handleSnapshotReady} />}
  />
 );
};
