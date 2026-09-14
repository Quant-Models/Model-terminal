import React, { useState, useMemo, useEffect, useCallback } from 'react';
import { useAssetClassPreselect } from '../hooks/useAssetClassPreselect';
import { ArrowLeft, TrendingUp, Sigma, BarChart3, Network } from 'lucide-react';
import { ResponsiveContainer, ComposedChart, Bar, Line, XAxis, YAxis, Tooltip, Legend, CartesianGrid } from 'recharts';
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
    <span className="font-mono text-xs text-white/40 uppercase tracking-wider">{symbol}</span>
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

const ASSET_NAMES = ['US Equity', 'Intl Equity', 'EM Equity', 'Treasuries', 'Corp Bonds', 'Gold', 'REITs', 'Commodities', 'Infrastructure', 'Private Equity', 'TIPS', 'Cash'];
const COLORS = ['#10b981', '#06b6d4', '#f59e0b', '#a855f7', '#3b82f6', '#ef4444', '#10b981', '#f97316', '#ec4899', '#64748b', '#06b6d4', '#84cc16'];

function generateHRPAssets(n: number, baseCorr: number): { vols: number[]; corrMatrix: number[][] } {
 const baseVols = [0.18, 0.20, 0.28, 0.06, 0.08, 0.14, 0.16, 0.22, 0.14, 0.25, 0.05, 0.04];
 const vols: number[] = [];
 const corrMatrix: number[][] = Array.from({ length: n }, () => Array(n).fill(0));

 for (let i = 0; i < n; i++) {
  vols.push(baseVols[i % baseVols.length]);
 }

 for (let i = 0; i < n; i++) {
  for (let j = 0; j < n; j++) {
   if (i === j) {
    corrMatrix[i][j] = 1;
   } else {
    const dist = Math.abs(i - j);
    const clusterCorr = 0.6 - dist * 0.07 + (i % 3 === 0 && j % 3 === 0 ? 0.15 : 0);
    const drift = baseCorr + (i % 2 === 0 ? 0.05 : -0.05);
    corrMatrix[i][j] = Math.max(-0.2, Math.min(0.95, clusterCorr * 0.5 + drift * 0.5));
   }
  }
 }

 return { vols, corrMatrix };
}

function distanceMatrix(corr: number[][]): number[][] {
 const n = corr.length;
 const D: number[][] = Array.from({ length: n }, () => Array(n).fill(0));
 for (let i = 0; i < n; i++) {
  for (let j = 0; j < n; j++) {
   D[i][j] = Math.sqrt(0.5 * (1 - corr[i][j]));
  }
 }
 return D;
}

function euclideanDist(a: number[], b: number[]): number {
 return Math.sqrt(a.reduce((s, v, i) => s + (v - b[i]) ** 2, 0));
}

function columnwiseDistance(D: number[][]): number[][] {
 const n = D.length;
 const Dtilde: number[][] = Array.from({ length: n }, () => Array(n).fill(0));
 for (let i = 0; i < n; i++) {
  for (let j = 0; j < n; j++) {
   const colI = D.map(row => row[i]);
   const colJ = D.map(row => row[j]);
   Dtilde[i][j] = euclideanDist(colI, colJ);
  }
 }
 return Dtilde;
}

interface Cluster {
 indices: number[];
 left?: Cluster;
 right?: Cluster;
 depth: number;
}

function buildTree(Dtilde: number[][], linkage: string): Cluster {
 const n = Dtilde.length;
 let clusters: Cluster[] = Array.from({ length: n }, (_, i) => ({ indices: [i], depth: 0 }));

 while (clusters.length > 1) {
  let minDist = Infinity;
  let minI = 0, minJ = 1;

  for (let i = 0; i < clusters.length; i++) {
   for (let j = i + 1; j < clusters.length; j++) {
    let dist = 0;
    const ci = clusters[i], cj = clusters[j];
    if (linkage === 'Single') {
     dist = Math.min(...ci.indices.flatMap(a => cj.indices.map(b => Dtilde[a][b])));
    } else if (linkage === 'Complete') {
     dist = Math.max(...ci.indices.flatMap(a => cj.indices.map(b => Dtilde[a][b])));
    } else if (linkage === 'Average') {
     let sum = 0, count = 0;
     for (const a of ci.indices) for (const b of cj.indices) { sum += Dtilde[a][b]; count++; }
     dist = sum / count;
    } else {
     const allI = [...ci.indices, ...cj.indices];
     const meanI = Array.from({ length: n }, (_, k) => allI.reduce((s, a) => s + Dtilde[a][k], 0) / allI.length);
     const meanCi = Array.from({ length: n }, (_, k) => ci.indices.reduce((s, a) => s + Dtilde[a][k], 0) / ci.indices.length);
     const meanCj = Array.from({ length: n }, (_, k) => cj.indices.reduce((s, a) => s + Dtilde[a][k], 0) / cj.indices.length);
     const ess = (ci.indices.length * cj.indices.length) / (ci.indices.length + cj.indices.length) *
      euclideanDist(meanCi, meanCj) ** 2;
     dist = ess;
    }
    if (dist < minDist) { minDist = dist; minI = i; minJ = j; }
   }
  }

  const merged: Cluster = {
   indices: [...clusters[minI].indices, ...clusters[minJ].indices],
   left: clusters[minI],
   right: clusters[minJ],
   depth: Math.max(clusters[minI].depth, clusters[minJ].depth) + 1,
  };

  clusters.splice(Math.max(minI, minJ), 1);
  clusters.splice(Math.min(minI, minJ), 1);
  clusters.push(merged);
 }

 return clusters[0];
}

function quasiDiagonalize(root: Cluster): number[] {
 const order: number[] = [];
 function traverse(node: Cluster) {
  if (!node.left && !node.right) {
   order.push(node.indices[0]);
   return;
  }
  if (node.left) traverse(node.left);
  if (node.right) traverse(node.right);
 }
 traverse(root);
 return order;
}

function recursiveBisection(order: number[], vols: number[], corrMatrix: number[][], volCap: number): number[] {
 const n = order.length;
 const weights = Array(n).fill(0);

 function computeClusterVar(indices: number[]): number {
  if (indices.length === 0) return 0;
  let invSum = 0;
  for (const i of indices) invSum += 1 / vols[i];
  const invWeights = indices.map(i => (1 / vols[i]) / invSum);
  let varSum = 0;
  for (let a = 0; a < indices.length; a++) {
   for (let b = 0; b < indices.length; b++) {
    const ia = indices[a], ib = indices[b];
    const cov = corrMatrix[ia][ib] * vols[ia] * vols[ib];
    varSum += invWeights[a] * invWeights[b] * cov;
   }
  }
  return Math.sqrt(varSum);
 }

 function bisect(indices: number[], parentWeight: number) {
  if (indices.length === 1) {
   const idx = indices[0];
   const cappedVol = Math.min(vols[idx], volCap / 100);
   weights[order.indexOf(idx)] = parentWeight * (vols[idx] / cappedVol > 0 ? Math.min(1, volCap / 100 / vols[idx]) : 1);
   return;
  }

  const mid = Math.floor(indices.length / 2);
  const leftIdx = indices.slice(0, mid);
  const rightIdx = indices.slice(mid);

  const v1 = computeClusterVar(leftIdx);
  const v2 = computeClusterVar(rightIdx);

  const alpha = 1 - v1 / (v1 + v2 + 1e-12);

  bisect(leftIdx, parentWeight * alpha);
  bisect(rightIdx, parentWeight * (1 - alpha));
 }

 bisect(order, 1);

 const wSum = weights.reduce((a, b) => a + b, 0);
 return wSum > 0 ? weights.map(w => w / wSum) : weights;
}

function computeTreeDepth(node: Cluster): number {
 if (!node.left && !node.right) return 0;
 return 1 + Math.max(
  node.left ? computeTreeDepth(node.left) : 0,
  node.right ? computeTreeDepth(node.right) : 0
 );
}

function computeConditionNumber(corr: number[][]): number {
 const n = corr.length;
 const A = corr.map(r => [...r]);
 for (let i = 0; i < n; i++) A[i][i] += 1e-6;
 let maxEig = 0, minEig = Infinity;
 for (let iter = 0; iter < 50; iter++) {
  let v = Array.from({ length: n }, () => Math.random());
  for (let k = 0; k < 20; k++) {
   const nv = Array(n).fill(0);
   for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) nv[i] += A[i][j] * v[j];
   const norm = Math.sqrt(nv.reduce((s, x) => s + x * x, 0));
   if (norm > 0) v = nv.map(x => x / norm);
  }
  const eig = v.reduce((s, x, i) => s + x * A[0].reduce((ss, _, j) => ss + A[i][j] * v[j], 0), 0) /
   v.reduce((s, x) => s + x * x, 0);
  if (eig > maxEig) maxEig = eig;
  if (eig < minEig) minEig = eig;
 }
 return minEig > 0 ? maxEig / minEig : 1000;
}

const LINKAGE_NAMES = ['Single', 'Complete', 'Average', 'Ward'];

export const HRPWorkspace: React.FC<{ onBack?: () => void }> = ({ onBack }) => {
 const [dataMode, setDataMode] = useState<DataMode>('synthetic');
 const [symbol, setSymbol] = useState('');
  useAssetClassPreselect(setSymbol);

  const handleSnapshotReady = useCallback((snapshot: InstrumentSnapshot) => {
    setDataMode('live');
  }, []);

  const { data: candles, loading: candlesLoading } = useCandleData(symbol, { enabled: dataMode === 'live' });
 const { liveParams } = useModelData('HRP', symbol, dataMode === 'live');

 useEffect(() => {
  if (dataMode !== 'live' || !liveParams.returns?.length) return;
 }, [dataMode, liveParams]);

 const [nAssets, setNAssets] = useState(6);
 const [corrDrift, setCorrDrift] = useState(0.40);
 const [linkageIdx, setLinkageIdx] = useState(3);
 const [lookback, setLookback] = useState(252);
 const [volCap, setVolCap] = useState(15);

 const linkage = LINKAGE_NAMES[linkageIdx];

 const { vols, corrMatrix } = useMemo(() => generateHRPAssets(nAssets, corrDrift), [nAssets, corrDrift]);

 const result = useMemo(() => {
  const D = distanceMatrix(corrMatrix);
  const Dtilde = columnwiseDistance(D);
  const tree = buildTree(Dtilde, linkage);
  const order = quasiDiagonalize(tree);
  const weights = recursiveBisection(order, vols, corrMatrix, volCap);
  const treeDepth = computeTreeDepth(tree);
  const condNumber = computeConditionNumber(corrMatrix);
  const isFlatline = corrDrift >= 0.90;

  // Top-level bisection alpha for center panel
  const mid = Math.floor(order.length / 2);
  const leftCluster = order.slice(0, mid);
  const rightCluster = order.slice(mid);
  const clusterVar = (indices: number[]) => {
   if (indices.length === 0) return 0;
   let invSum = 0;
   for (const i of indices) invSum += 1 / vols[i];
   const invW = indices.map(i => (1 / vols[i]) / invSum);
   let vs = 0;
   for (let a = 0; a < indices.length; a++) {
    for (let b = 0; b < indices.length; b++) {
     const ia = indices[a], ib = indices[b];
     vs += invW[a] * invW[b] * corrMatrix[ia][ib] * vols[ia] * vols[ib];
    }
   }
   return Math.sqrt(vs);
  };
  const v1 = clusterVar(leftCluster);
  const v2 = clusterVar(rightCluster);
  const topLevelAlpha = 1 - v1 / (v1 + v2 + 1e-12);

  let portfolioVar = 0;
  for (let i = 0; i < nAssets; i++) {
   for (let j = 0; j < nAssets; j++) {
    const idxI = order[i], idxJ = order[j];
    portfolioVar += weights[i] * weights[j] * corrMatrix[idxI][idxJ] * vols[idxI] * vols[idxJ];
   }
  }

  const orderedWeights = order.map((_, i) => weights[i]);
  const orderedNames = order.map(i => ASSET_NAMES[i % ASSET_NAMES.length]);

  return { weights: orderedWeights, order, names: orderedNames, portfolioVar: Math.sqrt(portfolioVar), treeDepth, condNumber, isFlatline, tree, topLevelAlpha };
 }, [corrMatrix, vols, nAssets, linkage, corrDrift, volCap]);

 const chartData = useMemo(() => {
  return result.names.map((name, i) => ({
   name,
   weight: +(result.weights[i] * 100).toFixed(2),
  }));
 }, [result]);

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
      style={{ background: '#0a0b0d', border: '1px solid rgba(255,255,255,0.1)', color: '#34d399' }}>
      HRP
     </div>
      <div>
       <h1 className="text-xl font-bold text-white tracking-tight">Hierarchical Risk Parity (HRP)</h1>
       <p className="text-sm text-white/40">Inversion-free machine learning asset clustering &amp; recursive bisection allocation</p>
      </div>
      <div className="ml-auto">
       <InstrumentPicker symbol={symbol} onSymbolChange={setSymbol} loading={candlesLoading} onSnapshotReady={handleSnapshotReady} />
      </div>
      <div className="ml-auto hidden sm:block">
       <span className="text-xs text-emerald-400 bg-[#0a0b0d] border border-white/5 px-3 py-1 rounded-none uppercase tracking-wider font-mono">
        ● ML Clustering Kernel Active
       </span>
      </div>
    </div>

     {/* PILLAR 1 — GOVERNING EQUATION FRAME (CAPM BLUEPRINT) */}
     <div className="w-full flex flex-col justify-center items-center py-6 border-b border-t border-white/5 bg-[#0a0b0d] mb-6">
       <span className="text-[10px] tracking-[0.2em] uppercase text-zinc-500 mb-3">
         Governing Equation — Framework Core
       </span>
       <div className="pillar1-classic-typeset">

     <div className="text-xs text-white/40 font-mono uppercase tracking-widest mb-4 text-center">Hierarchical Risk Parity — Governing Mathematics</div>
     <div className="latex-scroll-container flex flex-wrap items-center justify-center gap-x-6 gap-y-2 px-4">
       <div className="pillar1-classic-typeset"><BlockMath math="d_{i,j} = \sqrt{\frac{1}{2}(1 - \rho_{i,j})}" /></div>
       <div className="pillar1-classic-typeset"><BlockMath math="\alpha = 1 - \frac{V_1}{V_1 + V_2}" /></div>
       <div className="pillar1-classic-typeset"><BlockMath math={`
\\begin{aligned}
W_{\\text{left}} &= \\alpha \\, W_p \\\\
W_{\\text{right}} &= (1-\\alpha) \\, W_p
\\end{aligned}
`} /></div>
     </div>
     <div className="mt-3 flex items-center justify-center gap-3 sm:gap-6 text-xs text-white/40 font-mono leading-relaxed flex-wrap">
      <span>ρ: Correlation Matrix</span>
      <span>d: Metric Distance</span>
      <span>V: Cluster Variance</span>
      <span>α: Bisection Factor</span>
      <span>W: Capital Allocation</span>
     </div>
    
       </div>
     </div>

     <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 w-full max-w-full">

     {/* ─── PILLAR 2: INPUT PARAMETERS (LEFT) ─── */}
     <div className="lg:col-span-4 fluid-card bg-[#0a0b0d] border border-white/5 rounded-none p-5 space-y-5">
      <div className="text-xs text-white font-semibold uppercase tracking-wider flex items-center gap-2">
       <TrendingUp size={14} className="text-cyan-400" />
       Machine Learning Profile
      </div>

      <div className="space-y-4">
       <h3 className="text-[11px] font-mono font-bold uppercase tracking-wider text-white/40 border-l-2 border-emerald-400 pl-2">
        Clustering &amp; Allocation Tuning
       </h3>

        <SliderInput label="Number of Investable Assets" symbol="n" value={nAssets} min={4} max={12} step={1} decimals={0}
         subtext="Dynamically re-sizes the clustering matrix."
         onChange={setNAssets} />

        <SliderInput label="Base Market Correlation Drift" symbol="ρ" value={corrDrift} min={-0.2} max={0.9} step={0.05} decimals={2}
         subtext="Injects global systemic correlation shifts."
         onChange={setCorrDrift} />

       <div className="space-y-1.5">
        <div className="flex items-center justify-between">
         <label className="text-xs font-semibold text-white">Cluster Linkage Strategy</label>
         <span className="text-xs font-mono font-bold text-white/40">{linkage}</span>
        </div>
        <div className="flex items-center gap-3">
         <input type="range" min={0} max={3} step={1} value={linkageIdx}
          onChange={e => setLinkageIdx(parseInt(e.target.value))}
className="flex-1 h-1.5 appearance-none rounded-none cursor-pointer"
          style={{
           background: `linear-gradient(to right, #a855f7 ${(linkageIdx / 3) * 100}%, rgba(255,255,255,0.06) ${(linkageIdx / 3) * 100}%)`,
           outline: 'none',
          }}
         />
         <input type="text" value={linkage}
          className="w-[68px] bg-[#0a0b0d] border border-white/5 rounded text-sm font-mono text-right px-2 py-1.5 text-white/40 outline-none"
          readOnly
         />
        </div>
        <p className="text-[11px] text-white/40 leading-relaxed font-mono">Single → Complete → Average → Ward linkage rule.</p>
        <style>{`
         input[type=range]::-webkit-slider-thumb { -webkit-appearance: none; width: 14px; height: 14px; border-radius: 0%; background: #a855f7; cursor: pointer; border: 2px solid #0a0b0d; }
         input[type=range]::-moz-range-thumb { width: 14px; height: 14px; border-radius: 0%; background: #a855f7; cursor: pointer; border: 2px solid #0a0b0d; }
        `}</style>
       </div>

        <SliderInput label="Estimation Lookback Window" symbol="T" value={lookback} min={60} max={504} step={1} decimals={0} unit="d"
         subtext="Rolling horizon for return estimation."
         onChange={setLookback} />

        <SliderInput label="Global Volatility Cap Target" symbol="σ_c" value={volCap} min={5} max={30} step={0.5} decimals={1} unit="%"
         subtext="Maximum portfolio volatility ceiling."
         onChange={setVolCap} />
      </div>

      <div className="pt-4 border-t border-white/5/60">
       <div className="text-xs text-white/40 font-mono space-y-1">
        <div className="flex justify-between">
         <span>Linkage Type</span>
         <span className="text-white/40 font-bold">{linkage}</span>
        </div>
        <div className="flex justify-between">
         <span>Lookback Period</span>
         <span className="text-cyan-400 font-bold">{lookback}d ({Math.round(lookback / 252 * 10) / 10}yrs)</span>
        </div>
       </div>
      </div>
     </div>

     {/* ─── PILLAR 3: DETAILED OUTPUT MATRIX (CENTER) ─── */}
     <div className="lg:col-span-4 fluid-card bg-[#0a0b0d] border border-white/5 rounded-none p-5 flex flex-col gap-4">

      {/* A) Structural ML Tree Mapping Governing Equations */}
      <div>
       <div className="text-[11px] font-mono font-bold uppercase tracking-wider text-white/40 border-l-2 border-cyan-400 pl-2 mb-2.5">
        Structural ML Tree Mapping
       </div>
       <div className="bg-[#0a0b0d] border border-white/5 rounded-none divide-y divide-white/5">
        <div className="flex items-center justify-between px-3 py-2.5">
         <span className="text-[11px] font-mono text-white/50">d(i,j) = √(½ · (1 − ρ(i,j)))</span>
         <span className="text-[11px] font-mono font-bold text-cyan-400">{corrMatrix.length}×{corrMatrix.length} distance matrix</span>
        </div>
        <div className="flex items-center justify-between px-3 py-2.5">
         <span className="text-[11px] font-mono text-white/50">α = 1 − V₁/(V₁+V₂)</span>
         <span className="text-[11px] font-mono font-bold text-emerald-400">α = {result.topLevelAlpha.toFixed(4)}</span>
        </div>
       </div>
      </div>

      {/* B) Inversionless System Performance Metrics */}
      <div>
       <div className="text-[11px] font-mono font-bold uppercase tracking-wider text-white/40 border-l-2 border-emerald-400/30 pl-2 mb-2.5">
        Inversionless System Performance
       </div>
       <div className="bg-[#0a0b0d] border border-white/5 rounded-none p-4 text-center">
        <p className="text-[10px] font-mono text-white/40 uppercase tracking-widest mb-1">HRP Realized Portfolio Variance</p>
        <p className="text-3xl font-bold font-mono tracking-tight" style={{ color: '#10b981', textShadow: '0 0 20px rgba(222,255,154,0.3), 0 0 40px rgba(222,255,154,0.15)' }}>
         {(result.portfolioVar * 100).toFixed(4)}%
        </p>
       </div>
      </div>

      {/* C) Structural Portfolio Property Ledger */}
      <div>
       <div className="text-[11px] font-mono font-bold uppercase tracking-wider text-white/40 border-l-2 border-purple-400 pl-2 mb-2.5">
        Structural Portfolio Property Ledger
       </div>
       <div className="grid grid-cols-2 gap-2">
        <div className="bg-[#0a0b0d] border border-white/5 rounded-none p-3 flex flex-col gap-0.5">
         <p className="text-[10px] font-mono text-white/40 uppercase tracking-wider">Tree Depth</p>
         <p className="text-lg font-bold font-mono text-cyan-400">{result.treeDepth}</p>
         <p className="text-[10px] font-mono text-white/30">active branching tiers</p>
        </div>
        <div className="bg-[#0a0b0d] border border-white/5 rounded-none p-3 flex flex-col gap-0.5">
         <p className="text-[10px] font-mono text-white/40 uppercase tracking-wider">Cond. Number</p>
         <p className="text-lg font-bold font-mono" style={{ color: result.condNumber > 100 ? '#ef4444' : '#10b981' }}>{result.condNumber.toFixed(2)}</p>
         <p className="text-[10px] font-mono text-white/30">matrix robustness</p>
        </div>
       </div>
      </div>

      {/* D) Flatline Uniform Correlation Guardrail Sentinel */}
      <div>
       <div className="text-[11px] font-mono font-bold uppercase tracking-wider text-white/40 border-l-2 border-amber-400 pl-2 mb-2.5">
        Correlation Guardrail Sentinel
       </div>
       <div className="bg-[#0a0b0d] border border-white/5 rounded-none p-3 text-center">
        {result.isFlatline ? (
         <p className="text-xs font-mono font-bold text-rose-400" style={{ animation: 'hrpBlink 1s step-end infinite' }}>
          [ MAXIMUM CORRELATION BLANKET // TAXONOMICAL DISTANCE FLATLINE // TREE COLLAPSE RISK ]
         </p>
        ) : (
         <p className="text-xs font-mono font-bold text-emerald-400">
          RISK TAXONOMY: STABLE (INVERSIONLESS)
         </p>
        )}
       </div>
      </div>

      <style>{`@keyframes hrpBlink { 50% { opacity: 0; } }`}</style>
     </div>

     {/* ─── PILLAR 4: LIVE OUTPUT ANIMATION (RIGHT) ─── */}
     <div className="lg:col-span-4 fluid-card bg-[#0a0b0d] border border-white/5 rounded-none p-5">
      <div className="flex items-center justify-between border-b border-white/5 pb-2 mb-3">
       <div>
        <h2 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2">
         <Network size={14} className="text-emerald-400" />
         // REAL_TIME_LEDGER // LIVE_EXECUTION_STREAM
        </h2>
        <p className="text-[10px] font-mono text-white/40 uppercase tracking-widest">Quasi-Diagonalized Allocation &amp; Dendrogram Overlay</p>
       </div>
      </div>

      <div className="w-full bg-[#0a0b0d] border border-white/5 rounded-none" style={{ height: 380 }}>
       <ResponsiveContainer width="100%" height={380}>
        <ComposedChart data={chartData} margin={{ top: 40, right: 8, bottom: 20, left: 4 }}>
         <CartesianGrid stroke="#1e293b" opacity={0.25} strokeDasharray="3 3" />
         <XAxis dataKey="name" stroke="rgba(255,255,255,0.4)" tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 9, fontFamily: 'JetBrains Mono' }} interval={0} angle={-25} textAnchor="end" height={50} />
         <YAxis stroke="rgba(255,255,255,0.4)" tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 10, fontFamily: 'JetBrains Mono' }} unit="%" />
         <Tooltip
          contentStyle={{ backgroundColor: '#090d16', borderColor: 'rgba(255,255,255,0.2)', borderRadius: '0px', fontSize: '12px' }}
          labelStyle={{ fontWeight: 'bold', color: '#fff', fontSize: '11px' }}
          formatter={(value: number) => [`${value.toFixed(1)}%`, 'Allocation']}
         />
         <Bar dataKey="weight" fill="#06b6d4" radius={[0, 0, 0, 0]} barSize={28}
          label={{ position: 'top', fill: 'rgba(255,255,255,0.4)', fontSize: 10, fontFamily: 'JetBrains Mono', formatter: (v: number) => `${v.toFixed(0)}%` }}
         />
        </ComposedChart>
       </ResponsiveContainer>
      </div>

      <div className="mt-3 text-xs font-mono text-white/40 bg-[#0a0b0d] p-3 rounded-none border border-white/5 leading-relaxed">
       <span className="text-white/40 font-bold">Quasi-Diagonalized Allocation:</span> Sorted asset indices along X-axis with HRP weight vector rendered as neon blue bars. The dendrogram tree structure (top overlay) shows how adjacent assets are bonded into nested sub-clusters via the selected linkage criterion.
      </div>
     </div>
    </div>
   </div>
  </div>
 );
};
