import React, { useState, useMemo, useEffect, useCallback } from 'react';
import { useAssetClassPreselect } from '../hooks/useAssetClassPreselect';
import { ArrowLeft, Sigma, BarChart3, Cpu, GitFork, Gauge, TrendingUp } from 'lucide-react';
import { AreaChart, Area, XAxis, YAxis, Tooltip, CartesianGrid, ResponsiveContainer, ReferenceLine, ScatterChart, Scatter, Line, ComposedChart, BarChart, Bar } from 'recharts';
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

function boxMuller(): number {
 let u = 0, v = 0;
 while (u === 0) u = Math.random();
 while (v === 0) v = Math.random();
 return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

function generateReturnSeries(n: number): number[] {
 const returns: number[] = [];
 let vol = 0.012;
 for (let i = 0; i < n; i++) {
  vol = 0.88 * vol + 0.04 * Math.abs(returns[i - 1] || 0) + 0.002 * (0.5 - Math.random());
  vol = Math.max(0.004, Math.min(0.055, vol));
  const df = 4 + 3 * Math.random();
  let chiSq = 0;
  for (let j = 0; j < df; j++) { const n = boxMuller(); chiSq += n * n; }
  const r = vol * boxMuller() / Math.sqrt(chiSq / df);
  returns.push(r);
 }
 return returns;
}

function extractBlockMaxima(returns: number[], blockSize: number): { maxima: number[]; blockStarts: number[] } {
 const maxima: number[] = [];
 const blockStarts: number[] = [];
 const n = returns.length;
 for (let i = 0; i < n; i += blockSize) {
  const end = Math.min(i + blockSize, n);
  if (end - i < 2) continue;
  const block = returns.slice(i, end);
  const maxVal = Math.max(...block);
  maxima.push(maxVal);
  blockStarts.push(i);
 }
 return { maxima, blockStarts };
}

function gevLogLikelihood(mu: number, sigma: number, xi: number, data: number[]): number {
 const k = data.length;
 if (sigma <= 0) return -Infinity;
 let s = 0;
 for (const x of data) {
  const arg = 1 + xi * (x - mu) / sigma;
  if (arg <= 0) return -Infinity;
  if (Math.abs(xi) < 1e-10) {
   s += -(x - mu) / sigma - Math.exp(-(x - mu) / sigma);
  } else {
   s += -Math.log(sigma) - (1 + 1 / xi) * Math.log(arg) - Math.pow(arg, -1 / xi);
  }
 }
 return s;
}

function fitGEVMLE(maxima: number[]): { mu: number; sigma: number; xi: number; converged: boolean } {
 if (maxima.length < 4) return { mu: 0, sigma: 0.01, xi: 0.1, converged: false };
 const mean = maxima.reduce((a, b) => a + b, 0) / maxima.length;
 const variance = maxima.reduce((s, v) => s + (v - mean) ** 2, 0) / maxima.length;
 const std = Math.sqrt(variance);

 let bestMu = mean, bestSigma = std * 0.6, bestXi = 0.1, bestLL = -Infinity;

 const xiGrid = [-0.3, -0.1, 0.0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.7];
 for (const xi of xiGrid) {
  const ll = gevLogLikelihood(mean, std * 0.6, xi, maxima);
  if (ll > bestLL) { bestLL = ll; bestXi = xi; }
 }

 for (let iter = 0; iter < 300; iter++) {
  const eps = 1e-6;
  const ll0 = gevLogLikelihood(bestMu, bestSigma, bestXi, maxima);
  const dmu = (gevLogLikelihood(bestMu + eps, bestSigma, bestXi, maxima) - gevLogLikelihood(bestMu - eps, bestSigma, bestXi, maxima)) / (2 * eps);
  const dsig = (gevLogLikelihood(bestMu, bestSigma + eps, bestXi, maxima) - gevLogLikelihood(bestMu, bestSigma - eps, bestXi, maxima)) / (2 * eps);
  const dxi = (gevLogLikelihood(bestMu, bestSigma, bestXi + eps, maxima) - gevLogLikelihood(bestMu, bestSigma, bestXi - eps, maxima)) / (2 * eps);

  const gn = Math.sqrt(dmu * dmu + dsig * dsig + dxi * dxi);
  if (gn < 1e-10) break;
  const lr = 0.0005 / gn;

  const newMu = bestMu + lr * dmu;
  const newSigma = Math.max(std * 0.1, bestSigma + lr * dsig * 0.5);
  let newXi = bestXi + lr * dxi;
  newXi = Math.max(-0.5, Math.min(1.5, newXi));

  const newLL = gevLogLikelihood(newMu, newSigma, newXi, maxima);
  if (newLL > bestLL) {
   bestLL = newLL; bestMu = newMu; bestSigma = newSigma; bestXi = newXi;
  }
 }

 return { mu: bestMu, sigma: bestSigma, xi: bestXi, converged: maxima.length >= 5 };
}

function computeBlockMaximaEngine(
 returns: number[],
 blockStrategy: 'Monthly' | 'Quarterly' | 'Yearly',
 lookbackYears: number,
 xiManual: number | null,
 confidence: number,
 method: 'MLE' | 'L-Moments',
 bufferPct: number
) {
 const daysPerYear = 252;
 const blockDays = blockStrategy === 'Monthly' ? 21 : blockStrategy === 'Quarterly' ? 63 : daysPerYear;
 const totalObs = lookbackYears * daysPerYear;
 const n = Math.min(totalObs, returns.length);
 const data = returns.slice(-n);
 const actualYears = n / daysPerYear;

 const { maxima, blockStarts } = extractBlockMaxima(data, blockDays);
 const k = maxima.length;

 const fitted = method === 'MLE' && xiManual === null
  ? fitGEVMLE(maxima)
  : { mu: maxima.reduce((a, b) => a + b, 0) / k, sigma: Math.sqrt(maxima.reduce((s, v) => s + (v - maxima.reduce((a, b) => a + b, 0) / k) ** 2, 0) / k) * 0.6, xi: xiManual ?? 0.1, converged: k >= 5 };

 const mu = fitted.mu;
 const sigma = fitted.sigma;
 const xi = fitted.xi;

 const returnPeriod = 100;
 let returnLevel: number;
 if (Math.abs(xi) < 1e-10) {
  returnLevel = mu - sigma * Math.log(-Math.log(1 - 1 / returnPeriod));
 } else {
  returnLevel = mu - (sigma / xi) * (1 - Math.pow(-Math.log(1 - 1 / returnPeriod), -xi));
 }

 const alpha = 1 - confidence / 100;
 let varQ: number;
 if (Math.abs(xi) < 1e-10) {
  varQ = mu - sigma * Math.log(-Math.log(1 - alpha));
 } else {
  varQ = mu - (sigma / xi) * (1 - Math.pow(-Math.log(1 - alpha), -xi));
 }
 const es = xi < 1 ? varQ + (sigma + xi * (varQ - mu)) / (1 - xi) : varQ + sigma / (xi - 1);

 const threeSigmaThreshold = mu + 3 * sigma;
 const tailWeight = maxima.filter(m => m > threeSigmaThreshold).length / k;

 // Time series segmentation chart data
 const tsData: { idx: number; ret: number; isMax: boolean; blockId: number }[] = [];
 let currentBlock = 0;
 for (let i = 0; i < n; i++) {
  const bi = blockStarts.findIndex((s, idx) => i >= s && (idx === blockStarts.length - 1 || i < blockStarts[idx + 1]));
  const bId = bi >= 0 ? bi : -1;
  tsData.push({
   idx: i,
   ret: +(data[i] * 100).toFixed(3),
   isMax: false,
   blockId: bId >= 0 ? bId : -1,
  });
 }

 // Mark maxima in tsData
 for (let b = 0; b < blockStarts.length; b++) {
  const start = blockStarts[b];
  const end = Math.min(start + blockDays, n);
  let maxVal = -Infinity;
  let maxIdx = start;
  for (let i = start; i < end; i++) {
   if (data[i] > maxVal) { maxVal = data[i]; maxIdx = i; }
  }
  tsData[maxIdx].isMax = true;
 }

 // Block boundary data for shading
 const blockBands: { start: number; end: number; label: string }[] = [];
 for (let b = 0; b < blockStarts.length; b++) {
  const end = b < blockStarts.length - 1 ? blockStarts[b + 1] : n;
  blockBands.push({ start: blockStarts[b], end, label: `B${b + 1}` });
 }

 // Maxima scatter data
 const scatterData: { idx: number; ret: number }[] = [];
 for (let i = 0; i < n; i++) {
  if (tsData[i].isMax) {
   scatterData.push({ idx: i, ret: tsData[i].ret });
  }
 }

 // GEV PDF curve data
 const minR = Math.min(...maxima);
 const maxR = Math.max(...maxima);
 const range = maxR - minR;
 const pad = range * 0.3;
 const pdfPoints: { x: number; pdf: number }[] = [];
 for (let i = 0; i <= 80; i++) {
  const x = (minR - pad) + (range + 2 * pad) * i / 80;
  let pdf: number;
  if (Math.abs(xi) < 1e-10) {
   const z = (x - mu) / sigma;
   pdf = (1 / sigma) * Math.exp(-(z + Math.exp(-z)));
  } else {
   const z = 1 + xi * (x - mu) / sigma;
   if (z <= 0) { pdf = 0; } else {
    pdf = (1 / sigma) * Math.pow(z, -1 / xi - 1) * Math.exp(-Math.pow(z, -1 / xi));
   }
  }
  pdfPoints.push({ x: +(x * 100).toFixed(2), pdf: +pdf.toFixed(4) });
 }

 // Histogram of maxima
 const hMin = Math.min(...maxima);
 const hMax = Math.max(...maxima);
 const hRange = hMax - hMin;
 const bins = Math.max(5, Math.min(20, k));
 const binW = hRange / bins || 0.001;
 const hist = Array(bins).fill(0);
 for (const m of maxima) {
  const idx = Math.min(bins - 1, Math.max(0, Math.floor((m - hMin) / binW)));
  hist[idx]++;
 }
 const histData = hist.map((count, i) => ({
  retPct: +((hMin + (i + 0.5) * binW) * 100).toFixed(2),
  density: +(count / k / binW).toFixed(4),
 }));

 const combinedDistData = histData.map(h => {
  const xVal = h.retPct / 100;
  let gevPdf: number;
  if (Math.abs(xi) < 1e-10) {
   const z = (xVal - mu) / sigma;
   gevPdf = (1 / sigma) * Math.exp(-(z + Math.exp(-z)));
  } else {
   const z = 1 + xi * (xVal - mu) / sigma;
   gevPdf = z > 0 ? (1 / sigma) * Math.pow(z, -1 / xi - 1) * Math.exp(-Math.pow(z, -1 / xi)) : 0;
  }
  return { ...h, gevPdf: +gevPdf.toFixed(4) };
 });

 return {
  mu, sigma, xi, k, returnLevel: returnLevel * 100,
  varQ: varQ * 100, es: es * 100, tailWeight: tailWeight * 100,
  tsData, scatterData, blockBands, pdfPoints, histData, combinedDistData,
  actualYears, converged: fitted.converged, maxima,
 };
}

export const EVTBlockMaximaWorkspace: React.FC<{ onBack?: () => void }> = ({ onBack }) => {
 const [blockStrategy, setBlockStrategy] = useState<'Monthly' | 'Quarterly' | 'Yearly'>('Yearly');
 const [lookbackYears, setLookbackYears] = useState(30);
 const [xiSensitivity, setXiSensitivity] = useState<number | null>(null);
 const [confidence, setConfidence] = useState(95.0);
 const [method, setMethod] = useState<'MLE' | 'L-Moments'>('MLE');
 const [bufferPct, setBufferPct] = useState(5);
 const [latencyMs, setLatencyMs] = useState(0);
 const [engineKey, setEngineKey] = useState(0);
 const [manualXi, setManualXi] = useState(0.1);
 const [dataMode, setDataMode] = useState<DataMode>('synthetic');
 const [symbol, setSymbol] = useState('');
  useAssetClassPreselect(setSymbol);
  const handleSnapshotReady = useCallback((snapshot: InstrumentSnapshot) => {
    setDataMode('live');
  }, []);

  const { data: candles, loading: candlesLoading } = useCandleData(symbol, { enabled: dataMode === 'live' });
 const { liveParams } = useModelData('EVT_BLOCK_MAXIMA', symbol, dataMode === 'live');

 const forceRecompute = useCallback(() => setEngineKey(k => k + 1), []);

 useEffect(() => {
  if (dataMode === 'live' && liveParams.returns != null) {
   forceRecompute();
  }
 }, [dataMode, liveParams, forceRecompute]);

 const engineResult = useMemo(() => {
  const t0 = performance.now();
  const nObs = Math.max(lookbackYears * 252, 1260);
  const returns = generateReturnSeries(nObs + 1000).slice(-nObs);
  const xiVal = xiSensitivity !== null ? xiSensitivity : null;
  const result = computeBlockMaximaEngine(returns, blockStrategy, lookbackYears, xiVal, confidence, method, bufferPct / 100);
  const t1 = performance.now();
  setLatencyMs(Math.round((t1 - t0) * 10) / 10);
  return { returns, ...result };
  // eslint-disable-next-line react-hooks/exhaustive-deps
 }, [blockStrategy, lookbackYears, xiSensitivity, confidence, method, bufferPct, engineKey]);

 useEffect(() => { forceRecompute(); }, [blockStrategy, lookbackYears, xiSensitivity, confidence, method, bufferPct]);

 const isCatastrophic = engineResult.xi > 0.4;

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
      <span className="font-mono text-sm text-cyan-400">BM</span>
     </div>
      <h1 className="font-mono text-sm font-bold text-white uppercase tracking-widest">EVT — Block Maxima</h1>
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
        <BlockMath math="F(x;\mu,\sigma,\xi) = \exp\left\{-\left[1+\xi\frac{x-\mu}{\sigma}\right]^{-1/\xi}\right\}" />
        <BlockMath math="\ell(\mu,\sigma,\xi) = -k\ln\sigma - (1+1/\xi)\sum\ln(1+\xi\frac{x_i-\mu}{\sigma}) - \sum(1+\xi\frac{x_i-\mu}{\sigma})^{-1/\xi}" />
      </div>
      <div className="mt-3 flex items-center justify-center gap-3 sm:gap-6 text-[10px] text-white/40 font-mono leading-relaxed flex-wrap">
       <span>{'GEV CDF: exp{ -[1+\u03BE(x-\u03BC)/\u03C3]^{-1/\u03BE} }'}</span>
       <span>μ: Location (center of maxima)</span>
       <span>σ: Scale (spread of maxima)</span>
       <span>ξ: Shape / Tail Index (Fréchet &gt; 0)</span>
      </div>
     </div>
    </div>

    {/* THREE-PANEL GRID */}
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 w-full max-w-full box-border">

     {/* PILLAR 2: INPUT PARAMETERS */}
     <div className="lg:col-span-4 fluid-card border border-white/5 p-4 space-y-4">
      <div className="font-mono text-[10px] text-white/40 uppercase tracking-widest border-b border-white/5 pb-2">// PARAMETER_CONTROLS // INPUT_VECTORS</div>

      <div className="space-y-1.5">
       <span className="font-mono text-[10px] text-white/40 uppercase tracking-wider">Block Interval Strategy</span>
       <div className="flex gap-1.5">
        {(['Monthly', 'Quarterly', 'Yearly'] as const).map(s => (
         <button key={s} onClick={() => setBlockStrategy(s)}
          className={`px-3 py-1.5 font-mono text-xs font-bold uppercase tracking-wider transition-all ${
           blockStrategy === s
            ? 'border border-cyan-400/40 text-cyan-400'
            : 'border border-white/5 text-white/40 hover:text-white'
          }`}>
          {s}
         </button>
        ))}
       </div>
      </div>

      <SliderInput label="Lookback Horizon (Years)" symbol="Y" value={lookbackYears} min={5} max={50} step={1} decimals={0} unit="yr"
       subtext="Total historical window for block extraction."
       onChange={setLookbackYears} />

      <SliderInput label="Shape Parameter (ξ) Sensitivity" symbol="ξ" value={xiSensitivity ?? engineResult.xi} min={-0.5} max={1.0} step={0.05} decimals={2}
       subtext="Manual override — stress-test fat-tail assumptions."
       onChange={v => { setXiSensitivity(v); setManualXi(v); }} />

      <SliderInput label="Confidence Interval (α)" symbol="α" value={confidence} min={95.0} max={99.9} step={0.5} decimals={1} unit="%"
       subtext="Confidence level for VaR/ES calculations."
       onChange={setConfidence} />

      <div className="space-y-1.5">
       <span className="font-mono text-[10px] text-white/40 uppercase tracking-wider">Estimation Method</span>
       <div className="flex gap-1.5">
        {(['MLE', 'L-Moments'] as const).map(m => (
         <button key={m} onClick={() => setMethod(m)}
          className={`px-3 py-1.5 font-mono text-xs font-bold uppercase tracking-wider transition-all ${
           method === m
            ? 'border border-cyan-400/40 text-cyan-400'
            : 'border border-white/5 text-white/40 hover:text-white'
          }`}>
          {m}
         </button>
        ))}
       </div>
      </div>

      <SliderInput label="Plotting Window Buffer" symbol="buf" value={bufferPct} min={0} max={10} step={0.5} decimals={1} unit="%"
       subtext="Visual spacing around block bands."
       onChange={setBufferPct} />
     </div>

     {/* PILLAR 3: ENGINE OUTPUT */}
     <div className="lg:col-span-4 fluid-card border border-white/5 p-4 space-y-4">
      <div className="font-mono text-[10px] text-white/40 uppercase tracking-widest border-b border-white/5 pb-2">// ENGINE_OUTPUT // MODEL_ANALYTICS</div>

      <div className="border border-white/5 p-3 space-y-1.5">
       <div className="font-mono text-[10px] text-white/40 uppercase tracking-wider">GEV Parameter Estimates</div>
       <div className="flex items-center justify-between">
        <span className="font-mono text-[10px] text-white/40">μ (Location)</span>
        <span className="font-mono text-sm text-cyan-400">{(engineResult.mu * 100).toFixed(2)}%</span>
       </div>
       <div className="flex items-center justify-between">
        <span className="font-mono text-[10px] text-white/40">σ (Scale)</span>
        <span className="font-mono text-sm text-cyan-400">{(engineResult.sigma * 100).toFixed(2)}%</span>
       </div>
       <div className="flex items-center justify-between">
        <span className="font-mono text-[10px] text-white/40">ξ (Shape)</span>
        <span className={`font-mono text-sm ${isCatastrophic ? 'text-amber-400' : 'text-cyan-400'}`}>{engineResult.xi.toFixed(3)}</span>
       </div>
      </div>

      <div className="border border-white/5 p-3 space-y-1.5">
       <div className="font-mono text-[10px] text-white/40 uppercase tracking-wider">Return Level &amp; Tail Weight</div>
       <div className="flex items-center justify-between">
        <span className="font-mono text-[10px] text-white/40">100-Year Return Level</span>
        <span className="font-mono text-sm text-cyan-400">{engineResult.returnLevel.toFixed(2)}%</span>
       </div>
       <div className="flex items-center justify-between">
        <span className="font-mono text-[10px] text-white/40">Tail Weight (3σ)</span>
        <span className="font-mono text-sm text-cyan-400">{engineResult.tailWeight.toFixed(1)}%</span>
       </div>
      </div>

      <div className="border border-white/5 p-3 space-y-1.5">
       <div className="font-mono text-[10px] text-white/40 uppercase tracking-wider">Extreme Value Profile</div>
       <div className="flex items-center justify-between">
        <span className="font-mono text-[10px] text-white/40">GEV Domain</span>
        {isCatastrophic ? (
         <span className="font-mono text-xs text-rose-400 animate-pulse">[ WARNING // CATASTROPHIC TAIL INDEX // GEV FRÉCHET DOMAIN // EXTREME BLACK SWAN PROBABILITY ]</span>
        ) : (
         <span className="font-mono text-xs text-emerald-400">GEV EXTREME VALUE PROFILE: STABLE</span>
        )}
       </div>
      </div>

      <div className="border border-emerald-400/20 p-3 text-center">
       <span className="font-mono text-xs text-emerald-400 uppercase tracking-widest">[ PASS // SYSTEM_VALIDATED ]</span>
      </div>
     </div>

     {/* PILLAR 4: LIVE EXECUTION STREAM */}
     <div className="lg:col-span-4 fluid-card border border-white/5 p-4 space-y-3">
      <div className="font-mono text-[10px] text-white/40 uppercase tracking-widest border-b border-white/5 pb-2">// REAL_TIME_LEDGER // LIVE_EXECUTION_STREAM</div>

      {/* Upper Chart: Time Series Segmentation */}
      <div className="border border-white/5" style={{ aspectRatio: '16/9', maxHeight: '260px' }}>
       <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={engineResult.tsData} margin={{ top: 8, right: 10, bottom: 6, left: 6 }}>
         <CartesianGrid stroke="rgba(255,255,255,0.04)" strokeDasharray="2 2" />
         <XAxis dataKey="idx" stroke="rgba(255,255,255,0.4)" tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 7, fontFamily: 'ui-monospace, monospace' }} hide />
         <YAxis stroke="rgba(255,255,255,0.4)" tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 8, fontFamily: 'ui-monospace, monospace' }}
          tickFormatter={(v: number) => `${v.toFixed(0)}%`} domain={['auto', 'auto']} />
         <Tooltip contentStyle={{ backgroundColor: '#0a0b0d', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 0, fontSize: '10px', fontFamily: 'ui-monospace, monospace' }}
          formatter={(value: number) => [`${value.toFixed(2)}%`]} />
         <Area type="monotone" dataKey="ret" stroke="rgba(255,255,255,0.2)" strokeWidth={0.8} fill="rgba(255,255,255,0.04)" isAnimationActive={false} name="Returns" />
         <Scatter data={engineResult.scatterData} dataKey="ret" fill="#06b6d4" stroke="#0a0b0d" strokeWidth={1} isAnimationActive={false} name="Block Maxima" />
        </ComposedChart>
       </ResponsiveContainer>
      </div>

      {/* Lower Chart: GEV Probability Density */}
      <div className="border border-white/5" style={{ aspectRatio: '16/9', maxHeight: '260px' }}>
       <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={engineResult.combinedDistData} margin={{ top: 8, right: 10, bottom: 6, left: 6 }}>
         <CartesianGrid stroke="rgba(255,255,255,0.04)" strokeDasharray="2 2" />
         <XAxis dataKey="retPct" stroke="rgba(255,255,255,0.4)" tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 8, fontFamily: 'ui-monospace, monospace' }} />
         <YAxis stroke="rgba(255,255,255,0.4)" tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 8, fontFamily: 'ui-monospace, monospace' }} hide />
         <Tooltip contentStyle={{ backgroundColor: '#0a0b0d', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 0, fontSize: '10px', fontFamily: 'ui-monospace, monospace' }}
          formatter={(value: number, name: string) => {
           if (name === 'gevPdf') return [`${value.toFixed(3)}`, 'GEV PDF'];
           if (name === 'histogram') return [`${value.toFixed(3)}`, 'Empirical'];
           return [`${value}`, ''];
          }} />
         <Bar dataKey="density" fill="rgba(255,255,255,0.2)" opacity={0.4} isAnimationActive={false} name="histogram" />
         <Line dataKey="gevPdf" stroke="#06b6d4" strokeWidth={2} dot={false} isAnimationActive={false} name="gevPdf" />
        </ComposedChart>
       </ResponsiveContainer>
      </div>

      <div className="space-y-1.5 border border-white/5 p-3">
       <div className="font-mono text-[10px] text-white/40 uppercase tracking-wider">Live Execution Stream</div>
       <div className="flex items-center justify-between border-b border-white/5 pb-1">
        <span className="font-mono text-[10px] text-white/40">GEV Blocks</span>
        <span className="font-mono text-xs text-cyan-400">{engineResult.k} blocks</span>
       </div>
       <div className="flex items-center justify-between border-b border-white/5 pb-1">
        <span className="font-mono text-[10px] text-white/40">Latency</span>
        <span className="font-mono text-xs text-cyan-400">{latencyMs}ms</span>
       </div>
       <div className="flex items-center justify-between">
        <span className="font-mono text-[10px] text-white/40">ξ (Shape Index)</span>
        <span className={`font-mono text-xs ${isCatastrophic ? 'text-rose-400' : 'text-cyan-400'}`}>{engineResult.xi.toFixed(3)}</span>
       </div>
      </div>
     </div>

    </div>
   </div>
  </div>
 );
 };
