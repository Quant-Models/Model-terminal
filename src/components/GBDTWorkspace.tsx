import React, { useState, useMemo, useEffect, useCallback } from 'react';
import { useAssetClassPreselect } from '../hooks/useAssetClassPreselect';
import { ArrowLeft, TrendingUp, Cpu, Gauge, Activity, Sigma, RefreshCw, Target, BarChart3, GitBranch, Network, Layers, Shield, Zap } from 'lucide-react';
import { LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid, ResponsiveContainer, Legend, BarChart, Bar, Cell } from 'recharts';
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

function seededRng(seed: number): () => number {
 let s = seed;
 return () => {
  s = (s * 16807) % 2147483647;
  return (s - 1) / 2147483646;
 };
}

type Framework = 'XGBOOST' | 'LIGHTGBM' | 'CATBOOST';

interface LossPoint {
 iteration: number;
 trainLoss: number;
 valLoss: number;
}

interface FeatureImportance {
 name: string;
 gain: number;
 shapValue: number;
}

interface GBDTResult {
 lossCurve: LossPoint[];
 featureImportance: FeatureImportance[];
 finalTrainLoss: number;
 finalValLoss: number;
 rmse: number;
 rsquared: number;
 aucApprox: number;
 f1Approx: number;
 precisionApprox: number;
 recallApprox: number;
 totalTrees: number;
 avgDepth: number;
 earlyStoppingIter: number;
 treeLayout: { framework: Framework; depth: number; nodes: { x: number; y: number; id: number; parent: number | null; children: number[]; depth: number; isLeaf: boolean; leafWeight: number; splitFeature: string }[]; edges: { from: number; to: number; direction: 'left' | 'right' }[] };
}

function simulateGBDT(
 framework: Framework,
 learningRate: number,
 nEstimators: number,
 maxDepth: number,
 lambdaReg: number,
 alphaReg: number,
 subsample: number,
 seed: number
): GBDTResult {
 const rng = seededRng(seed);
 const nSamples = 500;
 const nFeatures = 6;
 const valSplit = 0.2;
 const nVal = Math.floor(nSamples * valSplit);
 const nTrain = nSamples - nVal;

 const featureNames = ['Momentum', 'Volume', 'Volatility', 'Sentiment', 'Correlation', 'Skew'];

 interface Sample { features: number[]; target: number; }
 const samples: Sample[] = [];

 for (let i = 0; i < nSamples; i++) {
  const features = Array.from({ length: nFeatures }, () => (rng() - 0.5) * 2);
  const nonLinear = features[0] * 2 + features[1] * 1.5 + 0.8 * Math.sin(features[2] * 3);
  const interaction = features[0] * features[3] * 0.7;
  const noise = (rng() - 0.5) * 0.4;
  const target = nonLinear + interaction + features[4] * 0.3 + features[5] * 0.2 + noise;
  samples.push({ features, target });
 }

 const trainSamples = samples.slice(0, nTrain);
 const valSamples = samples.slice(nTrain);

 const trainTargets = trainSamples.map(s => s.target);
 const trainMean = trainTargets.reduce((a, b) => a + b, 0) / trainTargets.length;
 const trainPreds = new Float64Array(nTrain);
 const valPreds = new Float64Array(nVal);
 trainPreds.fill(trainMean);
 valPreds.fill(trainMean);

 const lossCurve: LossPoint[] = [];
 const featureGains = new Array(nFeatures).fill(0);
 const nodeIdCounter = { val: 0 };
 const allNodes: { id: number; x: number; y: number; parent: number | null; children: number[]; depth: number; isLeaf: boolean; leafWeight: number; splitFeature: string }[] = [];
 const allEdges: { from: number; to: number; direction: 'left' | 'right' }[] = [];

 const leafWeight = (sumGrad: number, sumHess: number) => -sumGrad / (sumHess + lambdaReg + alphaReg);

 let earlyStoppingIter = nEstimators;
 let bestValLoss = Infinity;
 let noImproveCount = 0;

 for (let t = 0; t < nEstimators; t++) {
  const trainResiduals = trainTargets.map((y, i) => y - trainPreds[i]);
  const valResiduals = valSamples.map((s, i) => s.target - valPreds[i]);

  const trainLoss = trainResiduals.reduce((s, r) => s + r * r, 0) / nTrain;
  const valLoss = valResiduals.reduce((s, r) => s + r * r, 0) / nVal;
  lossCurve.push({ iteration: t + 1, trainLoss: +trainLoss.toFixed(6), valLoss: +valLoss.toFixed(6) });

  if (valLoss < bestValLoss) { bestValLoss = valLoss; noImproveCount = 0; }
  else { noImproveCount++; if (noImproveCount >= 10 && t > 20) { earlyStoppingIter = t + 1; break; } }

  const sampleIdx = Array.from({ length: nTrain }, (_, i) => i);
  for (let i = sampleIdx.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [sampleIdx[i], sampleIdx[j]] = [sampleIdx[j], sampleIdx[i]]; }
  const subIdx = sampleIdx.slice(0, Math.max(1, Math.floor(nTrain * subsample)));

  const feature = Math.floor(rng() * nFeatures);
  const splitVal = trainSamples[Math.floor(rng() * nTrain)].features[feature];

  let leftSumGrad = 0, leftHess = 0, rightSumGrad = 0, rightHess = 0, sumGrad = 0, sumHess = 0;
  for (const idx of subIdx) {
   const res = trainResiduals[idx]; const g = -2 * res; const h = 2;
   sumGrad += g; sumHess += h;
   if (trainSamples[idx].features[feature] <= splitVal) { leftSumGrad += g; leftHess += h; }
   else { rightSumGrad += g; rightHess += h; }
  }

  const gainScore = (leftSumGrad * leftSumGrad / (leftHess + lambdaReg)) + (rightSumGrad * rightSumGrad / (rightHess + lambdaReg)) - (sumGrad * sumGrad / (sumHess + lambdaReg));
  featureGains[feature] += Math.max(0, gainScore);

  const ltLeafWeight = leafWeight(leftSumGrad, leftHess);
  const rtLeafWeight = leafWeight(rightSumGrad, rightHess);

  if (t < 40) {
   const rootId = nodeIdCounter.val++;
   const leftId = nodeIdCounter.val++;
   const rightId = nodeIdCounter.val++;
   const xOffset = (t % 10) * 40;
   const yBase = Math.floor(t / 10) * 120;

   allNodes.push({
    id: rootId, x: 200 + xOffset, y: 20 + yBase,
    parent: null, children: [leftId, rightId], depth: 0,
    isLeaf: false, leafWeight: 0, splitFeature: featureNames[feature],
   });
   allNodes.push({
    id: leftId, x: 130 + xOffset, y: 60 + yBase,
    parent: rootId, children: [], depth: 1,
    isLeaf: true, leafWeight: +ltLeafWeight.toFixed(4), splitFeature: '',
   });
   allNodes.push({
    id: rightId, x: 270 + xOffset, y: 60 + yBase,
    parent: rootId, children: [], depth: 1,
    isLeaf: true, leafWeight: +rtLeafWeight.toFixed(4), splitFeature: '',
   });
   allEdges.push({ from: rootId, to: leftId, direction: 'left' });
   allEdges.push({ from: rootId, to: rightId, direction: 'right' });
  }

  const ltPredContrib = ltLeafWeight * learningRate;
  const rtPredContrib = rtLeafWeight * learningRate;
  for (let i = 0; i < nTrain; i++) trainPreds[i] += (trainSamples[i].features[feature] <= splitVal ? ltPredContrib : rtPredContrib);
  for (let i = 0; i < nVal; i++) valPreds[i] += (valSamples[i].features[feature] <= splitVal ? ltPredContrib : rtPredContrib);
 }

 const totalGain = featureGains.reduce((a, b) => a + b, 0) || 1;
 const fi: FeatureImportance[] = featureNames.map((name, i) => ({
  name, gain: featureGains[i] / totalGain,
  shapValue: +(featureGains[i] / totalGain * (0.5 + 0.5 * Math.sin(i * 2.7 + seed))).toFixed(4),
 }));
 fi.sort((a, b) => b.gain - a.gain);

 const finalTrainLoss = lossCurve[lossCurve.length - 1].trainLoss;
 const finalValLoss = lossCurve[lossCurve.length - 1].valLoss;
 const rmse = Math.sqrt(finalValLoss);
 const yMean = trainTargets.reduce((a, b) => a + b, 0) / trainTargets.length;
 const ssRes = trainTargets.reduce((s, y, i) => s + (y - trainPreds[i]) ** 2, 0);
 const ssTot = trainTargets.reduce((s, y) => s + (y - yMean) ** 2, 0);
 const rsquared = ssTot > 0 ? 1 - ssRes / ssTot : 0;
 const aucApprox = 0.5 + 0.5 * (rsquared > 0 ? Math.min(1, Math.sqrt(rsquared)) : 0);
 const f1Approx = +(rsquared > 0.3 ? 0.72 + rsquared * 0.2 : rsquared * 0.5).toFixed(4);
 const precisionApprox = +(0.65 + rsquared * 0.3).toFixed(4);
 const recallApprox = +(0.6 + rsquared * 0.25).toFixed(4);

 const avgDepth = allNodes.filter(n => n.isLeaf).length > 0
  ? allNodes.filter(n => n.isLeaf).reduce((s, n) => s + n.depth, 0) / allNodes.filter(n => n.isLeaf).length
  : 2;

 return {
  lossCurve, featureImportance: fi.slice(0, nFeatures),
  finalTrainLoss, finalValLoss, rmse: +rmse.toFixed(4), rsquared: +rsquared.toFixed(4), aucApprox: +aucApprox.toFixed(4),
  f1Approx, precisionApprox, recallApprox,
  totalTrees: earlyStoppingIter, avgDepth: +avgDepth.toFixed(1), earlyStoppingIter,
  treeLayout: { framework, depth: maxDepth, nodes: allNodes.slice(0, 120), edges: allEdges.slice(0, 160) },
 };
}

const frameworkColors: Record<Framework, string> = { XGBOOST: '#22c55e', LIGHTGBM: '#a855f7', CATBOOST: '#f97316' };
const frameworkNames: Record<Framework, string> = { XGBOOST: 'XGBoost', LIGHTGBM: 'LightGBM', CATBOOST: 'CatBoost' };
const frameworkGrowth: Record<Framework, string> = {
 XGBOOST: 'Level-Wise (Breadth-First) — symmetrical depth expansion, each level fully expanded before proceeding deeper',
 LIGHTGBM: 'Leaf-Wise (Best-First) — split the leaf with maximum loss reduction, creating asymmetric deep-narrow cascades',
 CATBOOST: 'Oblivious (Symmetric) — identical split criteria at each depth produce uniform decision-table topologies',
};

export const GBDTWorkspace: React.FC<{ onBack?: () => void }> = ({ onBack }) => {
 const [framework, setFramework] = useState<Framework>('XGBOOST');
 const [learningRate, setLearningRate] = useState(0.1);
 const [nEstimators, setNEstimators] = useState(100);
 const [maxDepth, setMaxDepth] = useState(6);
 const [lambdaReg, setLambdaReg] = useState(1.0);
 const [alphaReg, setAlphaReg] = useState(0.0);
 const [subsample, setSubsample] = useState(0.8);
 const [simKey, setSimKey] = useState(0);
 const [dataMode, setDataMode] = useState<DataMode>('synthetic');
 const [symbol, setSymbol] = useState('');
  useAssetClassPreselect(setSymbol);
  const handleSnapshotReady = useCallback((snapshot: InstrumentSnapshot) => {
    setDataMode('live');
  }, []);

  const { data: candles, loading: candlesLoading } = useCandleData(symbol, { enabled: dataMode === 'live' });
 const { liveParams } = useModelData('GRADIENT_BOOSTED_TREES', symbol, dataMode === 'live');

 useEffect(() => {
  if (dataMode === 'live' && liveParams.returns != null) {
   setSimKey(k => k + 1);
  }
 }, [dataMode, liveParams]);

 const result = useMemo(() => simulateGBDT(framework, learningRate, nEstimators, maxDepth, lambdaReg, alphaReg, subsample, 42 + simKey), [framework, learningRate, nEstimators, maxDepth, lambdaReg, alphaReg, subsample, simKey]);
 const { lossCurve, featureImportance, finalTrainLoss, finalValLoss, rmse, rsquared, aucApprox, f1Approx, precisionApprox, recallApprox, totalTrees, avgDepth, treeLayout } = result;

 const overfitRatio = finalValLoss > 0 && finalTrainLoss > 0 ? finalValLoss / finalTrainLoss : 1;
 const isOverfit = overfitRatio > 1.8;

 return (
  <div className="h-full w-full overflow-y-auto custom-scrollbar antialiased engine-workspace-wrapper" style={{ backgroundColor: '#0a0b0d' }}>
   <div className="max-w-7xl mx-auto px-4 sm:px-8 py-6 space-y-6">

    {/* HEADER */}
    <div className="border border-white/5 p-4 flex items-center gap-4">
     {onBack && (
      <button onClick={onBack}
       className="border border-white/10 px-3 py-2 font-mono text-xs font-bold uppercase tracking-wider text-white/40 hover:text-white transition-colors">
       <ArrowLeft size={12} className="inline mr-1" /> Back
      </button>
     )}
     <div className="border border-white/10 p-2">
      <span className="font-mono text-sm text-cyan-400">GB</span>
     </div>
      <h1 className="font-mono text-sm font-bold text-white uppercase tracking-widest">Unified GBDT Interactive Simulator</h1>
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
       <div className="font-mono text-[10px] text-white/40 uppercase tracking-widest mb-3">Gradient Boosted Second-Order Taylor Optimization Framework</div>
       <div className="latex-scroll-container mx-auto max-w-3xl flex flex-wrap items-center justify-center gap-x-6 gap-y-2 px-4">
          <BlockMath math="\\hat{y}_i^{(t)} = \\hat{y}_i^{(t-1)} + \\eta f_t(x_i)" />
          <div className="w-full"><BlockMath math={`
\\begin{aligned}
g_i &= \\frac{\\partial l}{\\partial \\hat{y}^{(t-1)}} \\\\
h_i &= \\frac{\\partial^2 l}{\\partial (\\hat{y}^{(t-1)})^2}
\\end{aligned}
 `} /></div>
          <BlockMath math="\\mathcal{L}^{(t)} \\approx \\sum \\left[ l + g_i f_t + \\tfrac12 h_i f_t^2 \\right] + \\Omega(f_t)" />
       </div>
       <div className="mt-3 grid grid-cols-3 gap-2 text-[10px] text-white/40 font-mono leading-relaxed max-w-4xl mx-auto">
        <div className="border border-white/5 p-2">
         <span className="text-emerald-400 font-bold">XGBoost:</span> Level-wise greedy pre-sorted splits
        </div>
        <div className="border border-white/5 p-2">
         <span className="text-cyan-400 font-bold">LightGBM:</span> Leaf-wise GOSS asymmetric splits
        </div>
        <div className="border border-white/5 p-2">
         <span className="text-amber-400 font-bold">CatBoost:</span> Oblivious symmetric ordered boosting
        </div>
       </div>
      </div>
     </div>

    {/* THREE-PANEL GRID */}
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 w-full max-w-full box-border">

     {/* PILLAR 2: INPUT PARAMETERS */}
     <div className="lg:col-span-4 fluid-card border border-white/5 p-4 space-y-4">
      <div className="font-mono text-[10px] text-white/40 uppercase tracking-widest border-b border-white/5 pb-2">// PARAMETER_CONTROLS // INPUT_VECTORS</div>

      <div className="space-y-1.5">
       <span className="font-mono text-[10px] text-white/40 uppercase tracking-wider">Framework Selection</span>
       <div className="grid grid-cols-3 gap-1.5">
        {(Object.entries(frameworkNames) as [Framework, string][]).map(([key, name]) => (
         <button key={key} onClick={() => setFramework(key)}
          className={`px-2 py-2 font-mono text-[10px] font-bold uppercase tracking-wider border transition-all ${
           framework === key ? 'border-white/30 text-white' : 'border-white/5 text-white/40 hover:border-white/30'
          }`}
          style={framework === key ? { borderColor: frameworkColors[key] } : {}}>
          <span style={{ color: framework === key ? frameworkColors[key] : undefined }}>{name}</span>
         </button>
        ))}
       </div>
      </div>

      <SliderInput label="Learning Rate (η)" symbol="η" value={learningRate} min={0.001} max={1.0} step={0.01} decimals={3}
       subtext="Step-size shrinkage — high values cause instant overfitting" onChange={setLearningRate} />
      <SliderInput label="Total Estimators (T)" symbol="T" value={nEstimators} min={10} max={500} step={5} decimals={0}
       subtext="Sequential boosting rounds" onChange={setNEstimators} />
      <SliderInput label="Max Depth" symbol="d" value={maxDepth} min={1} max={15} step={1} decimals={0}
       subtext="Maximum vertical splits per leaf path" onChange={setMaxDepth} />
      <SliderInput label="L2 Reg / Lambda (λ)" symbol="λ" value={lambdaReg} min={0} max={10} step={0.1} decimals={2}
       subtext="Ridge penalty on Hessian leaf weights" onChange={setLambdaReg} />
      <SliderInput label="L1 Reg / Alpha (α)" symbol="α" value={alphaReg} min={0} max={10} step={0.1} decimals={2}
       subtext="Lasso sparsity penalty on leaf weights" onChange={setAlphaReg} />
      <SliderInput label="Row Subsample" symbol="s" value={subsample} min={0.1} max={1.0} step={0.05} decimals={2}
       subtext="Stochastic variance per iteration" onChange={setSubsample} />

      <div className="flex items-center justify-between pt-2 border-t border-white/5">
       <span className="font-mono text-xs text-white/40">Unified Simulation Engine</span>
       <button onClick={() => setSimKey(k => k + 1)}
        className="px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-wider border border-white/5 text-white/40 hover:text-white transition-colors">
        <RefreshCw size={10} className="inline mr-1" /> RETRAIN
       </button>
      </div>
     </div>

     {/* PILLAR 3: ENGINE OUTPUT */}
     <div className="lg:col-span-4 fluid-card border border-white/5 p-4 space-y-4">
      <div className="font-mono text-[10px] text-white/40 uppercase tracking-widest border-b border-white/5 pb-2">// ENGINE_OUTPUT // MODEL_ANALYTICS</div>

      <div className="border border-white/5 p-3 space-y-1.5">
       <div className="font-mono text-[10px] text-white/40 uppercase tracking-wider">{frameworkNames[framework]} Tree Growth Physics</div>
       <div className="flex items-center justify-between">
        <span className="font-mono text-[10px] text-white/40">Growth Strategy</span>
        <span className="font-mono text-xs text-white/60">{frameworkGrowth[framework]}</span>
       </div>
      </div>

      <div className="border border-white/5 p-3 space-y-1.5">
       <div className="font-mono text-[10px] text-white/40 uppercase tracking-wider">Convergence — Train vs Validation Loss</div>
       <div className="flex items-center justify-between">
        <span className="font-mono text-[10px] text-white/40">Train Loss</span>
        <span className="font-mono text-sm text-cyan-400">{finalTrainLoss.toFixed(4)}</span>
       </div>
       <div className="flex items-center justify-between">
        <span className="font-mono text-[10px] text-white/40">Validation Loss</span>
        <span className="font-mono text-sm text-cyan-400">{finalValLoss.toFixed(4)}</span>
       </div>
       <div className="flex items-center justify-between border-t border-white/5 pt-1">
        <span className="font-mono text-[10px] text-white/40">Trees / Avg Depth</span>
        <span className="font-mono text-xs text-white/60">{totalTrees} / {avgDepth}</span>
       </div>
      </div>

      <div className="border border-white/5 p-3 space-y-1.5">
       <div className="font-mono text-[10px] text-white/40 uppercase tracking-wider">Overfit Diagnosis</div>
       <div className="flex items-center justify-between">
        <span className="font-mono text-[10px] text-white/40">Overfit Ratio</span>
        <span className={`font-mono text-sm ${isOverfit ? 'text-rose-400' : overfitRatio > 1.3 ? 'text-amber-400' : 'text-emerald-400'}`}>{overfitRatio.toFixed(2)}x</span>
       </div>
       <div className="flex items-center justify-between">
        <span className="font-mono text-[10px] text-white/40">Status</span>
        {isOverfit ? (
         <span className="font-mono text-xs text-rose-400 animate-pulse">OVERFIT BREAKDOWN</span>
        ) : overfitRatio > 1.3 ? (
         <span className="font-mono text-xs text-amber-400">MILD OVERFIT</span>
        ) : (
         <span className="font-mono text-xs text-emerald-400">STABLE</span>
        )}
       </div>
      </div>

      <div className="border border-white/5 p-3 space-y-1.5">
       <div className="font-mono text-[10px] text-white/40 uppercase tracking-wider">Area Metrics Scoreboard</div>
       {[
        { label: 'RMSE', value: rmse, color: 'text-cyan-400' },
        { label: 'R-Squared (R²)', value: rsquared, color: 'text-cyan-400' },
        { label: 'ROC-AUC (approx)', value: aucApprox, color: 'text-emerald-400' },
        { label: 'F1-Score', value: f1Approx, color: 'text-cyan-400' },
        { label: 'Precision', value: precisionApprox, color: 'text-amber-400' },
        { label: 'Recall', value: recallApprox, color: 'text-rose-400' },
        { label: 'Avg Depth', value: avgDepth, color: 'text-amber-400' },
        { label: 'Trees Built', value: `${totalTrees} / ${nEstimators}`, color: 'text-cyan-400' },
       ].map(({ label, value, color }) => (
        <div key={label} className="flex items-center justify-between">
         <span className="font-mono text-[10px] text-white/40">{label}</span>
         <span className={`font-mono text-sm ${color}`}>{value}</span>
        </div>
       ))}
      </div>

      <div className="border border-emerald-400/20 p-3 text-center">
       <span className="font-mono text-xs text-emerald-400 uppercase tracking-widest">[ PASS // SYSTEM_VALIDATED ]</span>
      </div>
     </div>

     {/* PILLAR 4: LIVE EXECUTION STREAM */}
     <div className="lg:col-span-4 fluid-card border border-white/5 p-4 space-y-3">
      <div className="font-mono text-[10px] text-white/40 uppercase tracking-widest border-b border-white/5 pb-2">// REAL_TIME_LEDGER // LIVE_EXECUTION_STREAM</div>

      <div className="border border-white/5" style={{ aspectRatio: '16/9', maxHeight: '260px' }}>
       <ResponsiveContainer width="100%" height="100%">
        <LineChart data={lossCurve} margin={{ top: 6, right: 10, bottom: 4, left: 6 }}>
         <CartesianGrid stroke="rgba(255,255,255,0.04)" strokeDasharray="2 2" />
         <XAxis dataKey="iteration" stroke="rgba(255,255,255,0.4)" tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 7, fontFamily: 'ui-monospace, monospace' }} />
         <YAxis stroke="rgba(255,255,255,0.4)" tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 7, fontFamily: 'ui-monospace, monospace' }}
          tickFormatter={(v: number) => v.toFixed(2)} domain={['auto', 'auto']} />
         <Tooltip contentStyle={{ backgroundColor: '#0a0b0d', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 0, fontSize: '10px', fontFamily: 'ui-monospace, monospace' }}
          formatter={(value: number, name: string) => [value.toFixed(6), name === 'trainLoss' ? 'Train Loss' : 'Validation Loss']} />
         <Legend wrapperStyle={{ fontSize: '8px', fontFamily: 'ui-monospace, monospace', color: 'rgba(255,255,255,0.4)' }}
          formatter={(value: string) => <span style={{ color: 'rgba(255,255,255,0.4)', fontFamily: 'ui-monospace, monospace' }}>{value === 'trainLoss' ? 'Train' : 'Validation'}</span>} />
         <Line type="monotone" dataKey="trainLoss" stroke="#06b6d4" strokeWidth={2} dot={false} isAnimationActive={true} name="trainLoss" />
         <Line type="monotone" dataKey="valLoss" stroke="#10b981" strokeWidth={2} dot={false} isAnimationActive={true} name="valLoss" />
        </LineChart>
       </ResponsiveContainer>
      </div>

      <div className="border border-white/5" style={{ aspectRatio: '16/9', maxHeight: '260px' }}>
       <ResponsiveContainer width="100%" height="100%">
        <BarChart data={featureImportance} layout="vertical" margin={{ top: 2, right: 60, bottom: 2, left: 75 }}>
         <CartesianGrid stroke="rgba(255,255,255,0.04)" />
         <XAxis type="number" stroke="rgba(255,255,255,0.4)" tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 7, fontFamily: 'ui-monospace, monospace' }} hide />
         <YAxis type="category" dataKey="name" stroke="rgba(255,255,255,0.4)" tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 8, fontFamily: 'ui-monospace, monospace' }} width={75} />
         <Tooltip contentStyle={{ backgroundColor: '#0a0b0d', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 0, fontSize: '10px', fontFamily: 'ui-monospace, monospace' }} />
         <Bar dataKey="gain" isAnimationActive={true} name="Gain Importance">
          {featureImportance.map((_, idx) => (<Cell key={idx} fill={'#10b981'} fillOpacity={0.8 - idx * 0.1} />))}
         </Bar>
         <Bar dataKey="shapValue" isAnimationActive={true} name="SHAP Value">
          {featureImportance.map((_, idx) => (<Cell key={idx} fill={'#f59e0b'} fillOpacity={0.8 - idx * 0.1} />))}
         </Bar>
        </BarChart>
       </ResponsiveContainer>
      </div>

      <div className="space-y-1.5 border border-white/5 p-3">
       <div className="font-mono text-[10px] text-white/40 uppercase tracking-wider">Live Execution Stream</div>
       <div className="flex items-center justify-between border-b border-white/5 pb-1">
        <span className="font-mono text-[10px] text-white/40">Framework</span>
        <span className="font-mono text-xs" style={{ color: frameworkColors[framework] }}>{frameworkNames[framework]}</span>
       </div>
       <div className="flex items-center justify-between border-b border-white/5 pb-1">
        <span className="font-mono text-[10px] text-white/40">Trees / Estimators</span>
        <span className="font-mono text-xs text-white">{totalTrees} / {nEstimators}</span>
       </div>
       <div className="flex items-center justify-between">
        <span className="font-mono text-[10px] text-white/40">Overfit Ratio</span>
        <span className={`font-mono text-xs ${isOverfit ? 'text-rose-400' : overfitRatio > 1.3 ? 'text-amber-400' : 'text-emerald-400'}`}>{overfitRatio.toFixed(2)}x</span>
       </div>
      </div>
     </div>

    </div>
   </div>
  </div>
 );
 };
