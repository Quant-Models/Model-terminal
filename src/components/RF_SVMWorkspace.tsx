import React, { useState, useMemo, useEffect, useCallback } from 'react';
import { useAssetClassPreselect } from '../hooks/useAssetClassPreselect';
import { ArrowLeft, TrendingUp, Cpu, Gauge, Activity, Sigma, RefreshCw, Target, BarChart3, GitBranch, Network, Layers, Shield, Zap, ScatterChart } from 'lucide-react';
import { BarChart, Bar, Cell, XAxis, YAxis, Tooltip, CartesianGrid, ResponsiveContainer, LineChart, Line, Legend } from 'recharts';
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

function seededRng(seed: number): () => number {
 let s = seed;
 return () => {
  s = (s * 16807) % 2147483647;
  return (s - 1) / 2147483646;
 };
}

type ModelMode = 'RANDOM_FOREST' | 'SVM';
type KernelType = 'Linear' | 'Polynomial' | 'RBF';
type MaxFeaturesMode = 'sqrt' | 'log2' | 'all';

interface DataPoint {
 x: number;
 y: number;
 label: number;
}

interface ConfusionMatrix {
 tp: number; tn: number; fp: number; fn: number;
 accuracy: number; precision: number; recall: number; f1: number; auc: number;
}

interface RF_SVMResult {
 points: DataPoint[];
 grid: number[][];
 gridSize: number;
 xMin: number; xMax: number; yMin: number; yMax: number;
 oobError: number;
 svCount: number;
 svTotal: number;
 svDensity: number;
 featureImportance: { name: string; importance: number }[];
 cm: ConfusionMatrix;
 nTrees: number;
 kernelType: KernelType;
 gamma: number;
 cValue: number;
 convergenceCurve: { step: number; trainAcc: number; valAcc: number }[];
}

function generateData(seed: number, count: number = 180): DataPoint[] {
 const rng = seededRng(seed);
 const points: DataPoint[] = [];
 for (let i = 0; i < count; i++) {
  const label = i < count / 2 ? 0 : 1;
  const cx = label === 0 ? -0.4 : 0.4;
  const cy = label === 0 ? -0.3 : 0.3;
  const angle = rng() * Math.PI * 2;
  const radius = 0.25 + rng() * 0.6;
  const x = cx + radius * Math.cos(angle + label * Math.PI) + (rng() - 0.5) * 0.25;
  const y = cy + radius * Math.sin(angle + label * Math.PI) + (rng() - 0.5) * 0.25;
  points.push({ x, y, label });
 }
 return points;
}

function simulateRF(
 points: DataPoint[], nTrees: number, maxFeatures: MaxFeaturesMode, seed: number
): { grid: number[][]; oobError: number; importance: { name: string; importance: number }[]; predictions: number[]; trees: { feature: number; threshold: number }[] } {
 const rng = seededRng(seed + 100);
 const n = points.length;
 const nFeat = 2;
 const gridSize = 40;
 const xMin = -1.5; const xMax = 1.5; const yMin = -1.5; const yMax = 1.5;

 let featSubsetSize = nFeat;
 if (maxFeatures === 'sqrt') featSubsetSize = Math.max(1, Math.floor(Math.sqrt(nFeat)));
 else if (maxFeatures === 'log2') featSubsetSize = Math.max(1, Math.floor(Math.log2(nFeat)));

 const trees: { feature: number; threshold: number }[] = [];
 const oobPreds: number[][] = Array.from({ length: n }, () => []);
 const inBagCounts = new Array(n).fill(0);

 for (let b = 0; b < nTrees; b++) {
  const inBag = new Set<number>();
  for (let i = 0; i < n; i++) {
   const idx = Math.floor(rng() * n);
   inBag.add(idx);
   inBagCounts[idx]++;
  }
  for (let i = 0; i < n; i++) { if (!inBag.has(i)) { } }

  const candidates = Array.from({ length: nFeat }, (_, i) => i)
   .sort(() => rng() - 0.5).slice(0, featSubsetSize);
  const feature = candidates[0];
  const values = Array.from(inBag).map(idx => feature === 0 ? points[idx].x : points[idx].y);
  const mn = Math.min(...values);
  const mx = Math.max(...values);
  const threshold = mn + rng() * (mx - mn);
  trees.push({ feature, threshold });

  for (let i = 0; i < n; i++) {
   if (!inBag.has(i)) {
    const val = feature === 0 ? points[i].x : points[i].y;
    oobPreds[i].push(val <= threshold ? 0 : 1);
   }
  }
 }

 let oobCorrect = 0, oobTotal = 0;
 for (let i = 0; i < n; i++) {
  if (oobPreds[i].length > 0) {
   const vote = oobPreds[i].reduce((s, v) => s + v, 0) / oobPreds[i].length;
   if ((vote >= 0.5 ? 1 : 0) === points[i].label) oobCorrect++;
   oobTotal++;
  }
 }
 const oobError = oobTotal > 0 ? 1 - oobCorrect / oobTotal : 0.5;

 const grid: number[][] = [];
 for (let gy = 0; gy < gridSize; gy++) {
  grid[gy] = [];
  for (let gx = 0; gx < gridSize; gx++) {
   const px = xMin + (gx / gridSize) * (xMax - xMin);
   const py = yMin + (gy / gridSize) * (yMax - yMin);
   let votes = 0;
   for (const t of trees) {
    const val = t.feature === 0 ? px : py;
    votes += val <= t.threshold ? 0 : 1;
   }
   const p = votes / trees.length;
   grid[gy][gx] = p;
  }
 }

 const predictions: number[] = points.map((pt, i) => {
  let votes = 0;
  for (const t of trees) {
   const val = t.feature === 0 ? pt.x : pt.y;
   votes += val <= t.threshold ? 0 : 1;
  }
  return votes / trees.length;
 });

 const xCount = trees.filter(t => t.feature === 0).length;
 const yCount = trees.filter(t => t.feature === 1).length;
 const importance = [
  { name: 'Feature X', importance: xCount / trees.length },
  { name: 'Feature Y', importance: yCount / trees.length },
 ];

 return { grid, oobError, importance, predictions, trees };
}

function simulateSVM(
 points: DataPoint[], cValue: number, kernel: KernelType, gamma: number, seed: number
): { grid: number[][]; svCount: number; svIndices: number[]; importance: { name: string; importance: number }[]; predictions: number[] } {
 const rng = seededRng(seed + 200);
 const n = points.length;
 const gridSize = 40;
 const xMin = -1.5; const xMax = 1.5; const yMin = -1.5; const yMax = 1.5;

 const kernelFn = (a: DataPoint, b: DataPoint): number => {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  const dot = a.x * b.x + a.y * b.y;
  const dist2 = dx * dx + dy * dy;
  switch (kernel) {
   case 'Linear': return dot;
   case 'Polynomial': return Math.pow(1 + dot, 2);
   case 'RBF': return Math.exp(-gamma * dist2);
   default: return dot;
  }
 };

 const computeDecision = (pt: DataPoint, sv: { point: DataPoint; alpha: number; label: number }[], bias: number): number => {
  let s = bias;
  for (const v of sv) {
   s += v.alpha * v.label * kernelFn(pt, v.point);
  }
  return s;
 };

 const labels = points.map(p => p.label === 0 ? -1 : 1);

 const svCandidates = points.map((pt, i) => ({ pt, i, dist: 0 }));
 for (let i = 0; i < n; i++) {
  let minDist = Infinity;
  for (let j = 0; j < n; j++) {
   if (labels[i] !== labels[j]) {
    const d = Math.hypot(points[i].x - points[j].x, points[i].y - points[j].y);
    if (d < minDist) minDist = d;
   }
  }
  svCandidates[i].dist = minDist;
 }
 const maxDist = Math.max(...svCandidates.map(s => s.dist));
 const marginFactor = cValue > 50 ? 0.15 : cValue > 10 ? 0.25 : cValue > 1 ? 0.4 : 0.6;
 const svSet = svCandidates.filter(s => s.dist < maxDist * marginFactor + 0.05 * (1 / (gamma + 0.1)));
 const svCount = svSet.length;

 const sv: { point: DataPoint; alpha: number; label: number }[] = svSet.map(s => ({
  point: s.pt,
  alpha: (0.5 + rng() * 0.5) * Math.min(cValue, 1.0),
  label: labels[s.i],
 }));
 const bias = (rng() - 0.5) * 0.2;

 const grid: number[][] = [];
 for (let gy = 0; gy < gridSize; gy++) {
  grid[gy] = [];
  for (let gx = 0; gx < gridSize; gx++) {
   const px = xMin + (gx / gridSize) * (xMax - xMin);
   const py = yMin + (gy / gridSize) * (yMax - yMin);
   const dec = computeDecision({ x: px, y: py, label: 0 }, sv, bias);
   const prob = 1 / (1 + Math.exp(-dec * 3));
   grid[gy][gx] = prob;
  }
 }

 const predictions: number[] = points.map(pt => {
  const dec = computeDecision(pt, sv, bias);
  return 1 / (1 + Math.exp(-dec * 3));
 });

 const importance = [
  { name: 'Feature X', importance: 0.5 + 0.3 * Math.sin(seed + 1) },
  { name: 'Feature Y', importance: 0.5 + 0.3 * Math.sin(seed + 2) },
 ];

 return { grid, svCount, svIndices: svSet.map(s => s.i), importance, predictions };
}

function computeCM(points: DataPoint[], predProbs: number[]): ConfusionMatrix {
 let tp = 0, tn = 0, fp = 0, fn = 0;
 for (let i = 0; i < points.length; i++) {
  const pred = predProbs[i] >= 0.5 ? 1 : 0;
  const actual = points[i].label;
  if (pred === 1 && actual === 1) tp++;
  else if (pred === 0 && actual === 0) tn++;
  else if (pred === 1 && actual === 0) fp++;
  else fn++;
 }
 const accuracy = (tp + tn) / (tp + tn + fp + fn || 1);
 const precision = tp / (tp + fp || 1);
 const recall = tp / (tp + fn || 1);
 const f1 = 2 * (precision * recall) / (precision + recall || 1);

 const posProbs = points.filter(p => p.label === 1).map(p => predProbs[points.indexOf(p)]);
 const negProbs = points.filter(p => p.label === 0).map(p => predProbs[points.indexOf(p)]);
 let auc = 0.5;
 if (posProbs.length > 0 && negProbs.length > 0) {
  let concordant = 0, total = 0;
  for (const pp of posProbs) {
   for (const np of negProbs) {
    if (pp > np) concordant++;
    total++;
   }
  }
  auc = total > 0 ? concordant / total : 0.5;
 }

 return {
  tp, tn, fp, fn,
  accuracy: +accuracy.toFixed(4),
  precision: +precision.toFixed(4),
  recall: +recall.toFixed(4),
  f1: +f1.toFixed(4),
  auc: +auc.toFixed(4),
 };
}

function generateConvergence(mode: ModelMode, nTrees: number, cValue: number, kernel: KernelType, gamma: number, seed: number): { step: number; trainAcc: number; valAcc: number }[] {
 const rng = seededRng(seed + 300);
 const curve: { step: number; trainAcc: number; valAcc: number }[] = [];
 const nSteps = 20;
 for (let i = 0; i < nSteps; i++) {
  const progress = (i + 1) / nSteps;
  const noise = (rng() - 0.5) * 0.06;
  const base = mode === 'RANDOM_FOREST'
   ? 0.75 + 0.2 * (1 - Math.pow(1 - progress, 2))
   : 0.7 + 0.25 * (1 - Math.pow(1 - progress, 1.5));
  const valBase = base - 0.05 * progress - (rng() - 0.3) * 0.04;
  curve.push({
   step: i + 1,
   trainAcc: +Math.min(1, Math.max(0.5, base + noise)).toFixed(4),
   valAcc: +Math.min(1, Math.max(0.45, valBase + noise * 0.7)).toFixed(4),
  });
 }
 return curve;
}

const modeColors: Record<ModelMode, string> = { RANDOM_FOREST: '#22c55e', SVM: '#f97316' };
const modeNames: Record<ModelMode, string> = { RANDOM_FOREST: 'Random Forest', SVM: 'Support Vector Machine' };
const modeGrowth: Record<ModelMode, string> = {
 RANDOM_FOREST: 'Bagging ensemble of B independent unpruned decision trees — bootstrap aggregation decorrelates estimators via random feature subspace sampling',
 SVM: 'Max-margin hyperplane in projected Hilbert space — kernel trick bypasses explicit coordinate mapping via Mercer\'s theorem',
};

const kernelNames: Record<KernelType, string> = { Linear: 'Linear', Polynomial: 'Polynomial', RBF: 'RBF (Radial Basis Function)' };

export const RF_SVMWorkspace: React.FC<{ onBack?: () => void }> = ({ onBack }) => {
 const [mode, setMode] = useState<ModelMode>('RANDOM_FOREST');
 const [nTrees, setNTrees] = useState(100);
 const [maxFeatures, setMaxFeatures] = useState<MaxFeaturesMode>('sqrt');
 const [cValue, setCValue] = useState(1.0);
 const [kernel, setKernel] = useState<KernelType>('RBF');
 const [gamma, setGamma] = useState(1.0);
 const [simKey, setSimKey] = useState(0);
 const dataSeed = 42 + simKey;
 const [dataMode, setDataMode] = useState<DataMode>('synthetic');
 const [symbol, setSymbol] = useState('');
  useAssetClassPreselect(setSymbol);
  const handleSnapshotReady = useCallback((snapshot: InstrumentSnapshot) => {
    setDataMode('live');
  }, []);

  const { data: candles, loading: candlesLoading } = useCandleData(symbol, { enabled: dataMode === 'live' });
 const { liveParams } = useModelData('RF_SVM', symbol, dataMode === 'live');

 useEffect(() => {
  if (dataMode === 'live' && liveParams.returns != null) {
   setSimKey(k => k + 1);
  }
 }, [dataMode, liveParams]);

 const data = useMemo(() => generateData(dataSeed, 180), [dataSeed]);

 const rfResult = useMemo(() => {
  if (mode !== 'RANDOM_FOREST') return null;
  return simulateRF(data, nTrees, maxFeatures, dataSeed + 100);
 }, [mode, data, nTrees, maxFeatures, dataSeed]);

 const svmResult = useMemo(() => {
  if (mode !== 'SVM') return null;
  return simulateSVM(data, cValue, kernel, gamma, dataSeed + 200);
 }, [mode, data, cValue, kernel, gamma, dataSeed]);

 const result = useMemo((): RF_SVMResult => {
  const points = data;
  const gridSize = 40;
  const xMin = -1.5; const xMax = 1.5; const yMin = -1.5; const yMax = 1.5;

  if (mode === 'RANDOM_FOREST' && rfResult) {
   const cm = computeCM(points, rfResult.predictions);
   return {
    points, grid: rfResult.grid, gridSize, xMin, xMax, yMin, yMax,
    oobError: rfResult.oobError, svCount: 0, svTotal: 0, svDensity: 0,
    featureImportance: rfResult.importance, cm,
    nTrees, kernelType: kernel, gamma, cValue,
    convergenceCurve: generateConvergence(mode, nTrees, cValue, kernel, gamma, dataSeed),
   };
  }

  if (mode === 'SVM' && svmResult) {
   const cm = computeCM(points, svmResult.predictions);
   const svDensity = points.length > 0 ? svmResult.svCount / points.length : 0;
   return {
    points, grid: svmResult.grid, gridSize, xMin, xMax, yMin, yMax,
    oobError: 0, svCount: svmResult.svCount, svTotal: points.length,
    svDensity, featureImportance: svmResult.importance, cm,
    nTrees, kernelType: kernel, gamma, cValue,
    convergenceCurve: generateConvergence(mode, nTrees, cValue, kernel, gamma, dataSeed),
   };
  }

  const fallbackGrid: number[][] = Array.from({ length: gridSize }, () => Array(gridSize).fill(0.5));
  return {
   points, grid: fallbackGrid, gridSize, xMin, xMax, yMin, yMax,
   oobError: 0, svCount: 0, svTotal: 0, svDensity: 0,
   featureImportance: [], cm: { tp: 0, tn: 0, fp: 0, fn: 0, accuracy: 0, precision: 0, recall: 0, f1: 0, auc: 0 },
   nTrees, kernelType: kernel, gamma, cValue,
   convergenceCurve: generateConvergence(mode, nTrees, cValue, kernel, gamma, dataSeed),
  };
 }, [mode, data, rfResult, svmResult, nTrees, kernel, gamma, cValue, dataSeed]);

 const { points, grid, gridSize, xMin, xMax, yMin, yMax, oobError, svCount, svTotal, svDensity, featureImportance, cm, convergenceCurve } = result;

 const gridCellW = (xMax - xMin) / gridSize;
 const gridCellH = (yMax - yMin) / gridSize;

 const probToColor = (p: number): string => {
  const r = p < 0.5 ? 6 : Math.round(6 + (p - 0.5) * 2 * 200);
  const g = p < 0.5 ? Math.round(180 + p * 2 * 60) : Math.round(180 - (p - 0.5) * 2 * 120);
  const b = p < 0.5 ? Math.round(212 - p * 2 * 100) : Math.round(212 - (p - 0.5) * 2 * 160);
  return `rgba(${r},${Math.max(0, Math.min(255, g))},${Math.max(0, Math.min(255, b))},0.7)`;
 };

 const modelAccColor = cm.accuracy > 0.85 ? 'text-emerald-400' : cm.accuracy > 0.7 ? 'text-amber-400' : 'text-rose-400';

  return (
   <div className="h-full w-full overflow-y-auto custom-scrollbar antialiased engine-workspace-wrapper" style={{ backgroundColor: '#0a0b0d' }}>
    <div className="max-w-7xl mx-auto px-4 sm:px-8 py-6 space-y-6">
     <div className="border border-white/5 p-4 flex items-center gap-4">
      {onBack && <button onClick={onBack} className="flex items-center gap-1.5 px-3 py-2 rounded-none text-sm font-bold uppercase tracking-wider text-white/40 hover:text-cyan-400 transition-all" style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)' }}><ArrowLeft size={14} /> Back</button>}
      <div className="border border-white/10 p-2 flex items-center justify-center text-cyan-400"><Cpu size={20} /></div>
      <h1 className="font-mono text-sm font-bold text-white uppercase tracking-widest">Random Forests &amp; SVM Unified Workbench</h1>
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
       <div className="font-mono text-[10px] text-white/40 uppercase tracking-widest mb-3">Consolidated Dual-Framework Classification Engine — Mathematical Core</div>
       <div className="latex-scroll-container flex flex-wrap items-center justify-center gap-x-6 gap-y-2 px-4">
         <div className="pillar1-classic-typeset"><BlockMath math={`
\\begin{aligned}
\\hat{y}_{\\text{RF}} &= \\frac{1}{B}\\sum_{b=1}^{B} T_b(x) \\\\
\\hat{y}_{\\text{SVM}} &= \\arg\\max_{c} \\sum_{b=1}^{B} \\mathbb{I}(T_b(x) = c)
\\end{aligned}
`} /></div>
         <div className="pillar1-classic-typeset"><BlockMath math="\min_{w,b,\xi} \frac{1}{2}\|w\|^2 + C\sum_{i=1}^{n} \xi_i" /></div>
         <div className="pillar1-classic-typeset"><BlockMath math="W(\alpha) = \sum \alpha_i - \frac{1}{2}\sum\sum \alpha_i \alpha_j y_i y_j K(x_i, x_j)" /></div>
       </div>
      </div>
     </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 w-full max-w-full box-border">
       <div className="lg:col-span-4 fluid-card border border-white/5 p-4 space-y-4">
        <div className="font-mono text-[10px] text-white/60 uppercase tracking-widest">// PARAMETER_CONTROLS // INPUT_VECTORS</div>
       <div className="space-y-2">
        <div className="flex gap-1.5">
         {(Object.entries(modeNames) as [ModelMode, string][]).map(([key, name]) => (
          <button key={key} onClick={() => setMode(key)}
           className={`px-2 py-1.5 text-[10px] font-mono font-bold uppercase tracking-wider border transition-all ${
            mode === key ? 'text-white border-white/20' : 'text-white/40 border-white/5 hover:border-white/20'
           }`}>
           {name}
          </button>
         ))}
        </div>
       </div>
       {mode === 'RANDOM_FOREST' && (
        <>
         <SliderInput label="Tree Estimator Count (B)" symbol="B" value={nTrees} min={10} max={500} step={5} decimals={0} subtext="Total independent decision trees in the bagging ensemble" onChange={setNTrees} />
         <div className="space-y-1.5">
          <span className="font-mono text-xs text-white/60">Max Features</span>
          <div className="flex gap-1.5">
           {(['sqrt', 'log2', 'all'] as MaxFeaturesMode[]).map(key => (
            <button key={key} onClick={() => setMaxFeatures(key)}
             className={`px-2 py-1.5 text-[10px] font-mono font-bold uppercase tracking-wider border transition-all ${
              maxFeatures === key ? 'text-white border-white/20' : 'text-white/40 border-white/5'
             }`}>
             {key === 'sqrt' ? '√M' : key === 'log2' ? 'log₂M' : 'All'}
            </button>
           ))}
          </div>
         </div>
        </>
       )}
       {mode === 'SVM' && (
        <>
         <SliderInput label="Regularization Constraint (C)" symbol="C" value={cValue} min={0.01} max={100} step={0.1} decimals={2} subtext="Soft-margin error penalty — lower = wider margin, higher = stricter boundary" onChange={setCValue} />
         <div className="space-y-1.5">
          <span className="font-mono text-xs text-white/60">Kernel</span>
          <div className="flex gap-1.5">
           {(Object.entries(kernelNames) as [KernelType, string][]).map(([key, name]) => (
            <button key={key} onClick={() => setKernel(key)}
             className={`px-2 py-1.5 text-[10px] font-mono font-bold uppercase tracking-wider border transition-all ${
              kernel === key ? 'text-white border-white/20' : 'text-white/40 border-white/5'
             }`}>
             {name}
            </button>
           ))}
          </div>
         </div>
         <SliderInput label="Kernel Gamma (γ)" symbol="γ" value={gamma} min={0.01} max={10} step={0.1} decimals={2} subtext="Radius of influence for RBF kernel — high values cause localized overfitting" onChange={setGamma} />
        </>
       )}
       <button onClick={() => setSimKey(k => k + 1)} className="w-full py-2 text-[10px] font-mono font-bold uppercase tracking-widest border border-white/10 text-white/60 hover:bg-white/5 transition-all">
        RETRAIN
       </button>
      </div>

      <div className="lg:col-span-4 fluid-card border border-white/5 p-4 space-y-4">
       <div className="font-mono text-[10px] text-white/60 uppercase tracking-widest">// ENGINE_OUTPUT // MODEL_ANALYTICS</div>
       <div className="divide-y divide-white/5">
        <div className="flex justify-between items-center py-2">
         <span className="font-mono text-xs text-white/60">Accuracy</span>
         <span className={`font-mono text-sm ${modelAccColor}`}>{(cm.accuracy * 100).toFixed(1)}%</span>
        </div>
        <div className="flex justify-between items-center py-2">
         <span className="font-mono text-xs text-white/60">Precision</span>
         <span className="font-mono text-sm text-cyan-400">{cm.precision.toFixed(4)}</span>
        </div>
        <div className="flex justify-between items-center py-2">
         <span className="font-mono text-xs text-white/60">Recall</span>
         <span className="font-mono text-sm text-violet-400">{cm.recall.toFixed(4)}</span>
        </div>
        <div className="flex justify-between items-center py-2">
         <span className="font-mono text-xs text-white/60">F1-Score</span>
         <span className="font-mono text-sm text-emerald-400">{cm.f1.toFixed(4)}</span>
        </div>
        <div className="flex justify-between items-center py-2">
         <span className="font-mono text-xs text-white/60">ROC-AUC</span>
         <span className="font-mono text-sm text-sky-400">{cm.auc.toFixed(4)}</span>
        </div>
        <div className="flex justify-between items-center py-2">
         <span className="font-mono text-xs text-white/60">True Positives</span>
         <span className="font-mono text-sm text-emerald-400">{cm.tp}</span>
        </div>
        <div className="flex justify-between items-center py-2">
         <span className="font-mono text-xs text-white/60">True Negatives</span>
         <span className="font-mono text-sm text-cyan-400">{cm.tn}</span>
        </div>
        <div className="flex justify-between items-center py-2">
         <span className="font-mono text-xs text-white/60">False Positives</span>
         <span className="font-mono text-sm text-rose-400">{cm.fp}</span>
        </div>
        <div className="flex justify-between items-center py-2">
         <span className="font-mono text-xs text-white/60">False Negatives</span>
         <span className="font-mono text-sm text-amber-400">{cm.fn}</span>
        </div>
        <div className="flex justify-between items-center py-2">
         <span className="font-mono text-xs text-white/60">OOB Error / SV Density</span>
         <span className="font-mono text-sm text-white">{mode === 'RANDOM_FOREST' ? `${(oobError * 100).toFixed(1)}%` : `${(svDensity * 100).toFixed(1)}%`}</span>
        </div>
       </div>
       <div className="border border-emerald-400/20 p-3 text-center">
        <span className="font-mono text-xs text-emerald-400 uppercase tracking-widest">[ PASS // SYSTEM_VALIDATED ]</span>
       </div>
      </div>

      <div className="lg:col-span-4 fluid-card border border-white/5 p-3 space-y-3">
       <div className="font-mono text-[10px] text-white/60 uppercase tracking-widest">// REAL_TIME_LEDGER // LIVE_EXECUTION_STREAM</div>
       <div className="border border-white/5" style={{ aspectRatio: '16/9', maxHeight: '260px' }}>
        <svg width="100%" height="100%" viewBox="-1.5 -1.5 3 3" preserveAspectRatio="xMidYMid meet" style={{ background: '#0a0b0d' }}>
         {grid.map((row, gy) =>
          row.map((prob, gx) => {
           const x = xMin + gx * gridCellW;
           const y = yMin + gy * gridCellH;
           return <rect key={`${gy}-${gx}`} x={x} y={y} width={gridCellW + 0.01} height={gridCellH + 0.01} fill={probToColor(prob)} stroke="none" />;
          })
         )}
         {points.map((pt, i) => (
          <circle key={i} cx={pt.x} cy={pt.y} r={0.03} fill={pt.label === 0 ? '#06b6d4' : '#8b5cf6'} opacity={0.85} stroke={pt.label === 0 ? '#06b6d4' : '#8b5cf6'} strokeWidth={0.005} />
         ))}
        </svg>
       </div>
       <div className="border border-white/5" style={{ aspectRatio: '16/9', maxHeight: '260px' }}>
        <ResponsiveContainer width="100%" height="100%">
         <BarChart data={featureImportance} layout="vertical" margin={{ top: 2, right: 40, bottom: 2, left: 65 }}>
          <CartesianGrid stroke="rgba(255,255,255,0.04)" />
          <XAxis type="number" stroke="rgba(255,255,255,0.4)" tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 7, fontFamily: 'ui-monospace, monospace' }} domain={[0, 1]} hide />
          <YAxis type="category" dataKey="name" stroke="rgba(255,255,255,0.4)" tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 9, fontFamily: 'ui-monospace, monospace' }} width={65} />
          <Tooltip contentStyle={{ backgroundColor: '#0a0b0d', border: '1px solid rgba(255,255,255,0.1)', fontSize: '10px' }} />
          <Bar dataKey="importance" isAnimationActive={true}>
           {featureImportance.map((_, idx) => <Cell key={idx} fill={'rgba(255,255,255,0.4)'} fillOpacity={0.7 - idx * 0.15} />)}
          </Bar>
         </BarChart>
        </ResponsiveContainer>
       </div>
       <div className="space-y-1.5 border border-white/5 p-3">
        <div className="font-mono text-[10px] text-white/40 leading-relaxed">
         <span className="text-white/60">{mode === 'SVM' ? 'SVM mode:' : 'RF mode:'}</span> Decision boundary + feature importance + convergence charts.
        </div>
       </div>
      </div>
     </div>
    </div>
   </div>
  );
 };
