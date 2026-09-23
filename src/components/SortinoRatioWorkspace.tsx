import React, { useState, useMemo, useCallback } from 'react';
import { useAssetClassPreselect } from '../hooks/useAssetClassPreselect';
import { GitFork, Cpu, Gauge, BarChart3 } from 'lucide-react';
import { AreaChart, Area, XAxis, YAxis, Tooltip, CartesianGrid, ResponsiveContainer, ReferenceLine } from 'recharts';
import { BlockMath } from './math/MathRenderer';
import { InstrumentPicker } from './InstrumentPicker';
import type { InstrumentSnapshot } from '../lib/api';
import type { DataMode } from '../types/marketData';
import { useCandleData } from '../hooks/useCandleData';
import { useModelData } from '../hooks/useModelData';
import { AbstractModelLayout } from './AbstractModelLayout';
import { ParamSlider } from './ParamSlider';
import { useQuantModel } from '../hooks/useQuantModel';

const ASSET_NAMES = ['S&P 500', 'NASDAQ', 'Treasuries', 'Corp Bonds', 'Gold', 'REITs', 'Commodities', 'EM Markets', 'Small Caps', 'TIPS'];
const COLORS = ['#10b981', '#06b6d4', '#f59e0b', '#a855f7', '#3b82f6', '#ef4444', '#10b981', '#f97316', '#ec4899', '#06b6d4'];

function generateReturnSeries(n: number, nDays: number, muBase: number, sigmaBase: number, sigmaAdj: number): number[][] {
 const series: number[][] = [];
 for (let i = 0; i < n; i++) {
  const mu = muBase + (i % 3 - 1) * 0.015 + i * 0.004;
  const sigma = (sigmaBase + (i % 4) * 0.015) * sigmaAdj;
  const s: number[] = [];
  let prev = 0;
  for (let t = 0; t < nDays; t++) {
   const z = ((Math.random() + Math.random() + Math.random() + Math.random() + Math.random() + Math.random()) - 3) / Math.sqrt(1);
   const r = mu + sigma * z * 0.01 + 0.3 * prev;
   prev = r;
   s.push(r);
  }
  series.push(s);
 }
 return series;
}

function computeDownsideSemiCovariance(returns: number[][], R_t: number): number[][] {
 const n = returns.length;
 const nDays = returns[0].length;
 const downsideReturns: number[][] = Array.from({ length: n }, () => []);
 for (let t = 0; t < nDays; t++) {
  for (let i = 0; i < n; i++) {
   if (returns[i][t] < R_t) downsideReturns[i].push(returns[i][t]);
  }
 }
 const Sigma_d: number[][] = Array.from({ length: n }, () => Array(n).fill(0));
 for (let i = 0; i < n; i++) {
  for (let j = 0; j < n; j++) {
   const minLen = Math.min(downsideReturns[i].length, downsideReturns[j].length);
   if (minLen < 2) { Sigma_d[i][j] = 0; continue; }
   const truncI = downsideReturns[i].slice(0, minLen);
   const truncJ = downsideReturns[j].slice(0, minLen);
   const meanI = truncI.reduce((s, v) => s + v, 0) / minLen;
   const meanJ = truncJ.reduce((s, v) => s + v, 0) / minLen;
   let cov = 0;
   for (let k = 0; k < minLen; k++) cov += (truncI[k] - meanI) * (truncJ[k] - meanJ);
   Sigma_d[i][j] = cov / minLen;
  }
 }
 return Sigma_d;
}

function computeWeightsGradient(
 mu: number[], Sigma_d: number[][], R_t: number, nDays: number, returns: number[][],
 downsideDevCap: number, skewnessPenalty: number, longOnly: boolean
): { weights: number[]; sortino: number; portReturn: number; downsideDev: number } {
 const n = mu.length;
 let w = Array(n).fill(1 / n);
 const lr = 0.05;
 const maxIter = 3000;
 let bestW = [...w];
 let bestSortino = -Infinity;

 for (let iter = 0; iter < maxIter; iter++) {
  const portMean = w.reduce((s, v, i) => s + v * mu[i], 0);
  const portfolioReturns: number[] = [];
  for (let t = 0; t < nDays; t++) {
   let r = 0;
   for (let i = 0; i < n; i++) r += w[i] * returns[i][t];
   portfolioReturns.push(r);
  }
  const downsideDev = Math.sqrt(portfolioReturns.reduce((s, r) => s + Math.pow(Math.min(0, r - R_t), 2), 0) / nDays);
  let sortino = downsideDev > 1e-12 ? (portMean - R_t) / downsideDev : 0;
  let skewnessTerm = 0;
  if (skewnessPenalty > 0) {
   const m3 = portfolioReturns.reduce((s, r) => s + Math.pow(r - portMean, 3), 0) / nDays;
   skewnessTerm = skewnessPenalty * Math.max(0, -m3) * 10;
  }
  sortino -= skewnessTerm;
  if (sortino > bestSortino) { bestSortino = sortino; bestW = [...w]; }

  const grad = Array(n).fill(0);
  const eps = 1e-6;
  for (let i = 0; i < n; i++) {
   w[i] += eps;
   const pMeanUp = w.reduce((s, v, idx) => s + v * mu[idx], 0);
   const pRetUp: number[] = [];
   for (let t = 0; t < nDays; t++) { let r = 0; for (let idx = 0; idx < n; idx++) r += w[idx] * returns[idx][t]; pRetUp.push(r); }
   const ddUp = Math.sqrt(pRetUp.reduce((s, r) => s + Math.pow(Math.min(0, r - R_t), 2), 0) / nDays);
   const sortinoUp = ddUp > 1e-12 ? (pMeanUp - R_t) / ddUp : 0;
   let skUp = 0;
   if (skewnessPenalty > 0) { const m3up = pRetUp.reduce((s, r) => s + Math.pow(r - pMeanUp, 3), 0) / nDays; skUp = skewnessPenalty * Math.max(0, -m3up) * 10; }
   const objUp = sortinoUp - skUp;
   w[i] -= 2 * eps;
   const pMeanDown = w.reduce((s, v, idx) => s + v * mu[idx], 0);
   const pRetDown: number[] = [];
   for (let t = 0; t < nDays; t++) { let r = 0; for (let idx = 0; idx < n; idx++) r += w[idx] * returns[idx][t]; pRetDown.push(r); }
   const ddDown = Math.sqrt(pRetDown.reduce((s, r) => s + Math.pow(Math.min(0, r - R_t), 2), 0) / nDays);
   const sortinoDown = ddDown > 1e-12 ? (pMeanDown - R_t) / ddDown : 0;
   let skDown = 0;
   if (skewnessPenalty > 0) { const m3down = pRetDown.reduce((s, r) => s + Math.pow(r - pMeanDown, 3), 0) / nDays; skDown = skewnessPenalty * Math.max(0, -m3down) * 10; }
   const objDown = sortinoDown - skDown;
   grad[i] = (objUp - objDown) / (2 * eps);
   w[i] += eps;
  }

  const gradNorm = Math.sqrt(grad.reduce((s, v) => s + v * v, 0));
  if (gradNorm > 1e-10) { for (let i = 0; i < n; i++) w[i] += lr * grad[i] / gradNorm; }
  if (longOnly) w = w.map(v => Math.max(0, v));
  const wSum = w.reduce((s, v) => s + v, 0);
  if (wSum > 1e-12) w = w.map(v => v / wSum); else w = Array(n).fill(1 / n);
  const cap = 0.45;
  let capIter = 0;
  while (capIter < 50) {
   let adjusted = false;
   let redist = 0;
   for (let i = 0; i < n; i++) { if (w[i] > cap) { redist += w[i] - cap; w[i] = cap; adjusted = true; } }
   if (!adjusted) break;
   const below = w.map((v, i) => v < cap ? i : -1).filter(i => i >= 0);
   const belowSum = below.reduce((s, i) => s + w[i], 0);
   if (belowSum > 0) { for (const i of below) w[i] += redist * (w[i] / belowSum); }
   capIter++;
  }
 }

 const finalPortMean = bestW.reduce((s, v, i) => s + v * mu[i], 0);
 const finalPortReturns: number[] = [];
 for (let t = 0; t < nDays; t++) { let r = 0; for (let i = 0; i < n; i++) r += bestW[i] * returns[i][t]; finalPortReturns.push(r); }
 const finalDownsideDev = Math.sqrt(finalPortReturns.reduce((s, r) => s + Math.pow(Math.min(0, r - R_t), 2), 0) / nDays);
 const finalSortino = finalDownsideDev > 1e-12 ? (finalPortMean - R_t) / finalDownsideDev : 0;

 return { weights: bestW, sortino: finalSortino, portReturn: finalPortMean, downsideDev: finalDownsideDev };
}

export const SortinoRatioWorkspace: React.FC<{ onBack?: () => void }> = ({ onBack }) => {
 const [longOnly, setLongOnly] = useState(true);
 const [dataMode, setDataMode] = useState<DataMode>('synthetic');
 const [symbol, setSymbol] = useState('');
 useAssetClassPreselect(setSymbol);
 const nDays = 252;

 const compute = useCallback((p: Record<string, number>) => {
  const t0 = performance.now();
  const returns = generateReturnSeries(p.nAssets, nDays, 0.08, 0.16, p.sigmaAdj);
  const mu = returns.map(r => r.reduce((s, v) => s + v, 0) / r.length);
  const Sigma_d = computeDownsideSemiCovariance(returns, p.R_t);
  const engineResult = computeWeightsGradient(mu, Sigma_d, p.R_t, nDays, returns, p.downsideDevCap, p.skewnessPenalty, longOnly);
  const elapsed = performance.now() - t0;

  const portfolioReturns: number[] = [];
  for (let t = 0; t < nDays; t++) {
   let r = 0;
   for (let i = 0; i < p.nAssets; i++) r += engineResult.weights[i] * returns[i][t];
   portfolioReturns.push(r);
  }
  const minR = Math.min(...portfolioReturns);
  const maxR = Math.max(...portfolioReturns);
  const range = maxR - minR;
  const bins = 40;
  const binWidth = range / bins;
  const histogram = Array(bins).fill(0);
  for (const r of portfolioReturns) { const idx = Math.min(bins - 1, Math.max(0, Math.floor((r - minR) / binWidth))); histogram[idx]++; }
  const total = portfolioReturns.length;
  const densityData = histogram.map((count, i) => {
   const binCenter = minR + (i + 0.5) * binWidth;
   return { returnPct: +(binCenter * 100).toFixed(2), density: +(count / total / binWidth * 100).toFixed(4), isDownside: binCenter < p.R_t };
  });

  const weightData = Array.from({ length: p.nAssets }, (_, i) => ({
   name: ASSET_NAMES[i % ASSET_NAMES.length],
   weight: +(engineResult.weights[i] * 100).toFixed(1),
   fill: COLORS[i % COLORS.length],
  }));

  const isConcentrated = Math.max(...engineResult.weights) > 0.55;
  const isTailRisky = engineResult.sortino < 0.8 && isConcentrated;

  return {
   outputs: {
    sortino: { label: 'Sortino Ratio', value: engineResult.sortino.toFixed(4), color: 'text-emerald-400' },
    excessReturn: { label: 'Return Above MAR', value: ((engineResult.portReturn - p.R_t) * 100).toFixed(2) + '%', color: 'text-cyan-400' },
    downsideDev: { label: 'Downside Deviation', value: (engineResult.downsideDev * 100).toFixed(2) + '%', color: 'text-emerald-400' },
   },
   status: isTailRisky ? 'warning' as const : 'nominal' as const,
   errors: [],
   warnings: isTailRisky ? ['Asymmetric tail risk — defensive fragility'] : [],
   ...engineResult, densityData, weightData, isTailRisky, latencyMs: elapsed,
  };
 }, [longOnly, nDays]);

 const { params, result, wrapParamChange } = useQuantModel({
  modelId: 'SORTINO_RATIO',
  defaultParams: { R_t: 0.0, downsideDevCap: 0.12, sigmaAdj: 1.0, skewnessPenalty: 1.0, nAssets: 5 },
  compute,
 });

 const handleSnapshotReady = useCallback((snapshot: InstrumentSnapshot) => { setDataMode('live'); }, []);
 const { data: candles, loading: candlesLoading } = useCandleData(symbol, { enabled: dataMode === 'live' });
 const { liveParams } = useModelData('SORTINO_RATIO', symbol, dataMode === 'live');

 const excessAboveMar = (result.portReturn - params.R_t) * 100;
 const downsideDevPct = result.downsideDev * 100;

 const parameterControls = (
  <div className="space-y-4">
   <ParamSlider modelId="SORTINO_RATIO" symbol="Rₜ" value={params.R_t} min={-0.02} max={0.10} step={0.005} decimals={3}
    subtext="Hurdle rate: returns below this threshold count as downside risk."
    formatValue={v => `${(v * 100).toFixed(1)}%`} onChange={wrapParamChange('R_t')} />
   <ParamSlider modelId="SORTINO_RATIO" symbol="σ_d max" value={params.downsideDevCap} min={0.05} max={0.30} step={0.005} decimals={3}
    subtext="Structural ceiling on portfolio downside volatility."
    formatValue={v => `${(v * 100).toFixed(1)}%`} onChange={wrapParamChange('downsideDevCap')} />
   <ParamSlider modelId="SORTINO_RATIO" symbol="σ_adj" value={params.sigmaAdj} min={0.5} max={2.0} step={0.1} decimals={1}
    subtext="Scales all asset channel volatilities."
    formatValue={v => `${v.toFixed(1)}x`} onChange={wrapParamChange('sigmaAdj')} />
   <ParamSlider modelId="SORTINO_RATIO" symbol="λ_skew" value={params.skewnessPenalty} min={0} max={2.0} step={0.1} decimals={1}
    subtext="Penalty intensity applied to fat-tail downside events."
    onChange={wrapParamChange('skewnessPenalty')} />
   <ParamSlider modelId="SORTINO_RATIO" symbol="n" value={params.nAssets} min={3} max={10} step={1} decimals={0}
    subtext="Asset universe size for the semi-covariance matrix."
    onChange={wrapParamChange('nAssets')} />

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
      }`}>Short-Sellers Enabled</button>
    </div>
    <p className="text-[11px] text-white/40 font-mono">{longOnly ? 'No short-selling allowed (wᵢ ≥ 0).' : 'Short-selling permitted — higher downside exposure may occur.'}</p>
   </div>
  </div>
 );

 const governingEquation = (
  <div className="pillar1-classic-typeset">
   <div className="latex-scroll-container flex flex-wrap items-center justify-center gap-x-6 gap-y-2 px-4">
    <div className="pillar1-classic-typeset"><BlockMath math={`\\begin{aligned}\n\\max_w \\quad &\\frac{w^\\top \\mu - R_t}{\\sigma_d} \\\\\n\\sigma_d &= \\sqrt{\\frac{1}{N} \\sum_{i=1}^{N} \\min(0, R_{p,i} - R_t)^2} \\\\\nw^\\top \\mathbf{1} &= 1, \\quad w_i \\ge 0\n\\end{aligned}`} /></div>
   </div>
   <div className="mt-3 flex items-center justify-center gap-3 sm:gap-6 text-xs text-white/40 font-mono leading-relaxed flex-wrap">
    <span>Sortino Objective: max_w excess return per unit downside risk</span>
    <span>Semi-Variance: Σ min(0, R_i — R_t)²</span>
    <span>Budget Constraint: wᵀ1 = 1</span>
   </div>
  </div>
 );

 const outputPanel = (
  <div className="flex flex-col gap-4">
   <div>
    <div className="text-[11px] font-mono font-bold uppercase tracking-wider text-white/40 border-l-2 border-rose-400 pl-2 mb-2.5">
     Sortino Governing Equations
    </div>
    <div className="bg-[#0a0b0d] border border-white/5 rounded-none divide-y divide-white/5">
     <div className="flex items-center justify-center px-3 py-2.5">
      <span className="text-[11px] font-mono text-white/50">Sortino = (wᵀ·μ − Rₜ) / σ_d</span>
     </div>
     <div className="flex items-center justify-center px-3 py-2.5">
      <span className="text-[11px] font-mono text-white/50">σ_d² = (1/N) · Σ min(0, R_p,i − Rₜ)²</span>
     </div>
    </div>
   </div>

   <div>
    <div className="text-[11px] font-mono font-bold uppercase tracking-wider text-white/40 border-l-2 border-emerald-400/30 pl-2 mb-2.5">
     Peak Efficiency Metrics
    </div>
    <div className="bg-[#0a0b0d] border border-white/5 rounded-none p-4 text-center">
     <p className="text-[10px] font-mono text-white/40 uppercase tracking-widest mb-1">Optimized Sortino Ratio</p>
     <p className="text-3xl font-bold font-mono tracking-tight" style={{ color: '#10b981', textShadow: '0 0 20px rgba(222,255,154,0.3), 0 0 40px rgba(222,255,154,0.15)' }}>
      {result.sortino.toFixed(2)}
     </p>
     <div className="flex justify-center gap-6 mt-3 text-xs font-mono">
      <div>
       <p className="text-white/40">Expected Return Above MAR</p>
       <p className="text-lg font-bold text-cyan-400">{excessAboveMar.toFixed(2)}%</p>
      </div>
      <div>
       <p className="text-white/40">Downside Deviation (σ_d)</p>
       <p className="text-lg font-bold text-emerald-400">{downsideDevPct.toFixed(2)}%</p>
      </div>
     </div>
    </div>
   </div>

   <div>
    <div className="text-[11px] font-mono font-bold uppercase tracking-wider text-white/40 border-l-2 border-purple-400 pl-2 mb-2.5">
     Defensive Weight Ledger
    </div>
    <div className="bg-[#0a0b0d] border border-white/5 rounded-none overflow-hidden">
     <div className="max-h-[140px] overflow-y-auto custom-scrollbar divide-y divide-white/5">
      {(result.weightData || []).map((d: any, i: number) => (
       <div key={i} className="flex items-center gap-2 px-3 py-1.5">
        <span className="text-[11px] font-mono text-white/60 w-[90px] truncate">{d.name}</span>
        <div className="flex-1 h-2 bg-[#0a0b0d] rounded-none overflow-hidden">
         <div className="h-full rounded-none transition-all duration-300" style={{ width: `${d.weight}%`, background: d.fill }} />
        </div>
        <span className="text-[11px] font-mono font-bold text-white/70 w-[40px] text-right">{d.weight.toFixed(1)}%</span>
       </div>
      ))}
     </div>
    </div>
   </div>

   <div>
    <div className="text-[11px] font-mono font-bold uppercase tracking-wider text-white/40 border-l-2 border-amber-400 pl-2 mb-2.5">
     Tail Fragility Sentinel
    </div>
    <div className="bg-[#0a0b0d] border border-white/5 rounded-none p-3 text-center">
     {result.isTailRisky ? (
      <p className="text-xs font-mono font-bold text-rose-400" style={{ animation: 'srBlink 1s step-end infinite' }}>
       [ WARNING // ASYMMETRIC TAIL RISK // DEFENSIVE FRAGILITY // HEDGE REQUIRED ]
      </p>
     ) : (
      <p className="text-xs font-mono font-bold text-emerald-400">DOWNSIDE RESILIENCE: OPTIMIZED</p>
     )}
    </div>
   </div>
   <style>{`@keyframes srBlink { 50% { opacity: 0; } }`}</style>
  </div>
 );

 const chartSection = (
  <div className="space-y-3">
   <div className="flex items-center justify-between border-b border-white/5 pb-2 mb-3">
    <div>
     <h2 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2">
      <BarChart3 size={14} className="text-cyan-400" /> Downside-Focused Distribution
     </h2>
     <p className="text-[10px] font-mono text-white/40 uppercase tracking-widest">Probability Density — Returns vs Target Hurdle</p>
    </div>
    <div className="flex items-center gap-1.5 text-xs font-mono text-white/40 bg-[#0a0b0d]/60 px-3 py-1.5 rounded-none border border-white/5/60">
     <Gauge size={12} className="text-cyan-400" />
     <span className="text-cyan-400">{result.latencyMs?.toFixed(0) || 0}ms</span>
    </div>
   </div>

   <div className="w-full bg-[#0a0b0d] border border-white/5 rounded-none" style={{ height: 320 }}>
    <ResponsiveContainer width="100%" height={320}>
     <AreaChart data={result.densityData || []} margin={{ top: 10, right: 15, bottom: 10, left: 10 }}>
      <defs>
       <linearGradient id="crimsonTail" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#ef4444" stopOpacity={0.6} />
        <stop offset="100%" stopColor="#ef4444" stopOpacity={0.05} />
       </linearGradient>
       <linearGradient id="growthArea" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#10b981" stopOpacity={0.3} />
        <stop offset="100%" stopColor="#10b981" stopOpacity={0.02} />
       </linearGradient>
      </defs>
      <CartesianGrid stroke="#1e293b" opacity={0.12} strokeDasharray="3 3" />
      <XAxis dataKey="returnPct" stroke="rgba(255,255,255,0.4)" tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 9, fontFamily: 'JetBrains Mono' }}
       label={{ value: 'Portfolio Return (%)', position: 'bottom', fill: 'rgba(255,255,255,0.4)', fontSize: 10 }} type="number" domain={['auto', 'auto']} />
      <YAxis stroke="rgba(255,255,255,0.4)" tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 9, fontFamily: 'JetBrains Mono' }} hide />
      <Tooltip contentStyle={{ backgroundColor: '#090d16', borderColor: 'rgba(255,255,255,0.2)', borderRadius: '0px', fontSize: '11px', fontFamily: 'JetBrains Mono' }}
       formatter={(value: number, name: string) => name === 'downsideTail' ? [`${value.toFixed(2)}%`, 'Downside Tail'] : [`${value.toFixed(2)}%`, 'Return Density']} />
      <Area type="monotone" dataKey="density" stroke="#475569" strokeWidth={1.5} fill="url(#growthArea)" isAnimationActive={false} />
      <Area type="monotone" dataKey={(d: any) => d.isDownside ? d.density : 0} stroke="none" fill="url(#crimsonTail)" isAnimationActive={false} name="downsideTail" />
      <ReferenceLine x={params.R_t * 100} stroke="rgba(255,255,255,0.4)" strokeWidth={2} strokeDasharray="6 4"
       label={{ value: `MAR (${(params.R_t * 100).toFixed(1)}%)`, position: 'top', fill: 'rgba(255,255,255,0.4)', fontSize: 9, fontFamily: 'JetBrains Mono' }} />
     </AreaChart>
    </ResponsiveContainer>
   </div>

   <div className="mt-2 flex items-center justify-center gap-4 text-[10px] font-mono text-white/40">
    <span className="flex items-center gap-1"><span className="w-3 h-3 bg-gradient-to-b from-red-500/60 to-red-500/10 rounded inline-block" /> Downside Tail (σ<sub>d</sub>)</span>
    <span className="flex items-center gap-1"><span className="w-3 h-0.5 bg-emerald-400 inline-block" /> Return Distribution</span>
    <span className="flex items-center gap-1"><span className="w-3 h-0 border-t-2 border-dashed border-slate-400 inline-block" /> MAR Threshold</span>
   </div>

   <div className="mt-3 text-xs font-mono text-white/40 bg-[#0a0b0d] p-3 rounded-none border border-white/5 leading-relaxed">
    <span className="text-white/40 font-bold">Interaction Physics:</span> Raising R<sub>t</sub> shifts the MAR reference line rightward, expanding the crimson downside tail zone. The optimizer prunes volatile allocations immediately. Increasing the skewness penalty intensifies the crimson gradient and penalizes fat-tail assets.
   </div>
  </div>
 );

 return (
  <AbstractModelLayout
   title="Sortino Ratio Optimization"
   description="Downside semi-covariance engine — isolating 'bad' volatility from upside growth"
   icon="SRs"
   onBack={onBack}
   modelId="SORTINO_RATIO"
   parameterControls={parameterControls}
   governingEquation={governingEquation}
   outputPanel={outputPanel}
   chartSection={chartSection}
   chartHeader={<BarChart3 size={14} className="text-cyan-400" />}
   status={result.status}
   errors={result.errors}
   warnings={result.warnings}
   headerExtra={<InstrumentPicker symbol={symbol} onSymbolChange={setSymbol} loading={candlesLoading} onSnapshotReady={handleSnapshotReady} />}
  />
 );
};
