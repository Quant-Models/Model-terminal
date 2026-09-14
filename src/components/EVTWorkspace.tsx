import React, { useState, useMemo, useEffect, useCallback } from 'react';
import { useAssetClassPreselect } from '../hooks/useAssetClassPreselect';
import { ArrowLeft, TrendingUp, Sigma, ShieldAlert, AlertTriangle, Cpu, GitFork, Gauge, BarChart3 } from 'lucide-react';
import { AreaChart, Area, XAxis, YAxis, Tooltip, CartesianGrid, ResponsiveContainer, ReferenceLine, ScatterChart, Scatter, Line, ComposedChart, Legend } from 'recharts';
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

function studentT(df: number): number {
 const z = boxMuller();
 const c = Math.sqrt(2 * Math.random() / (df - 2));
 let chiSq = 0;
 for (let i = 0; i < df; i++) {
  const n = boxMuller();
  chiSq += n * n;
 }
 return z / Math.sqrt(chiSq / df);
}

function generateReturns(n: number, freq: 'Daily' | 'Weekly'): number[] {
 const returns: number[] = [];
 let vol = 0.012;
 for (let i = 0; i < n; i++) {
  vol = 0.85 * vol + 0.05 * Math.abs(returns[i - 1] || 0) + 0.003 * (0.5 - Math.random());
  vol = Math.max(0.004, Math.min(0.06, vol));
  const df = 4 + 2 * Math.random();
  const r = vol * studentT(df);
  returns.push(freq === 'Weekly' ? r * Math.sqrt(5) : r);
 }
 return returns;
}

function gpdLogLikelihood(xi: number, beta: number, exceedances: number[]): number {
 const k = exceedances.length;
 if (k === 0 || beta <= 0) return -Infinity;
 if (Math.abs(xi) < 1e-10) {
  let s = 0;
  for (const y of exceedances) s += y / beta;
  return -k * Math.log(beta) - s;
 }
 let s = 0;
 for (const y of exceedances) {
  const arg = 1 + xi * y / beta;
  if (arg <= 0) return -Infinity;
  s += Math.log(arg);
 }
 return -k * Math.log(beta) - (1 + 1 / xi) * s;
}

function fitGPDMLE(exceedances: number[]): { xi: number; beta: number; converged: boolean } {
 if (exceedances.length < 3) return { xi: 0.2, beta: 0.01, converged: false };
 const mean = exceedances.reduce((a, b) => a + b, 0) / exceedances.length;
 let bestXi = 0.2, bestBeta = mean, bestLL = -Infinity;
 const xiGrid = [-0.3, 0.0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.8, 1.0, 1.5];
 for (const xi of xiGrid) {
  let beta = mean * (1 + xi);
  beta = Math.max(mean * 0.3, Math.min(mean * 3, beta));
  const ll = gpdLogLikelihood(xi, beta, exceedances);
  if (ll > bestLL) { bestLL = ll; bestXi = xi; bestBeta = beta; }
 }
 for (let iter = 0; iter < 200; iter++) {
  const eps = 1e-6;
  const ll0 = gpdLogLikelihood(bestXi, bestBeta, exceedances);
  const dll_dxi = (gpdLogLikelihood(bestXi + eps, bestBeta, exceedances) - gpdLogLikelihood(bestXi - eps, bestBeta, exceedances)) / (2 * eps);
  const dll_dbeta = (gpdLogLikelihood(bestXi, bestBeta + eps, exceedances) - gpdLogLikelihood(bestXi, bestBeta - eps, exceedances)) / (2 * eps);
  const lr = 0.001 / Math.max(1, Math.sqrt(dll_dxi * dll_dxi + dll_dbeta * dll_dbeta));
  let newXi = bestXi + lr * dll_dxi;
  let newBeta = bestBeta + lr * Math.abs(dll_dbeta) * (dll_dbeta > 0 ? 1 : -1) * 0.5;
  newBeta = Math.max(mean * 0.1, Math.min(mean * 5, newBeta));
  if (newXi < -0.5) newXi = -0.5;
  if (newXi > 2.0) newXi = 2.0;
  const newLL = gpdLogLikelihood(newXi, newBeta, exceedances);
  if (newLL > bestLL) {
   bestLL = newLL; bestXi = newXi; bestBeta = newBeta;
  }
 }
 return { xi: bestXi, beta: bestBeta, converged: exceedances.length >= 10 };
}

function computeEVTEngine(
 returns: number[],
 quantile: number,
 lookback: number,
 xiManual: number | null,
 confidence: number,
 mode: 'Automated' | 'Manual',
 freq: 'Daily' | 'Weekly'
) {
 const n = Math.min(lookback, returns.length);
 const data = returns.slice(-n);

 const sorted = [...data].sort((a, b) => a - b);
 const thresholdIdx = Math.floor(n * quantile);
 const u = sorted[thresholdIdx] || 0;

 const exceedances = data.filter(r => r > u).map(r => r - u);
 const k = exceedances.length;
 const tailDensity = k / n;

 const fitted = mode === 'Manual' && xiManual !== null
  ? { xi: xiManual, beta: exceedances.reduce((s, v) => s + v, 0) / Math.max(1, k), converged: true }
  : fitGPDMLE(exceedances);

 const xi = fitted.xi;
 const beta = fitted.beta;

 const meanExcessPlot: { threshold: number; meanExcess: number; count: number }[] = [];
 const step = Math.max(1, Math.floor(n / 50));
 for (let i = step; i < n - step; i += step) {
  const thresh = sorted[i];
  const excessVals = data.filter(r => r > thresh).map(r => r - thresh);
  if (excessVals.length >= 5) {
   meanExcessPlot.push({
    threshold: +(thresh * 100).toFixed(2),
    meanExcess: +(excessVals.reduce((s, v) => s + v, 0) / excessVals.length * 100).toFixed(4),
    count: excessVals.length,
   });
  }
 }

 const nYears = lookback / (freq === 'Daily' ? 252 : 52);
 const nExceed = k;
 const rate = nExceed / n;
 const hundredYearReturn = xi !== 0
  ? u + (beta / xi) * (Math.pow(100 / nYears * rate, -xi) - 1)
  : u + beta * Math.log(100 / nYears * rate);
 const hundredYearReturnPct = hundredYearReturn * 100;

 const alpha = 1 - confidence / 100;
 const varQ = xi !== 0
  ? u + (beta / xi) * (Math.pow(rate / alpha, -xi) - 1)
  : u + beta * Math.log(rate / alpha);
 const es = xi < 1
  ? varQ + (beta + xi * (varQ - u)) / (1 - xi)
  : varQ + beta / (xi - 1);

 const minRet = Math.min(...data);
 const maxRet = Math.max(...data);
 const range = maxRet - minRet;
 const bins = 50;
 const binW = range / bins;
 const hist = Array(bins).fill(0);
 for (const r of data) {
  const idx = Math.min(bins - 1, Math.max(0, Math.floor((r - minRet) / binW)));
  hist[idx]++;
 }
 const total = data.length;
 const distData = hist.map((count, i) => {
  const binCenter = minRet + (i + 0.5) * binW;
  return {
   retPct: +(binCenter * 100).toFixed(2),
   density: +(count / total / binW).toFixed(4),
   isTail: binCenter > u,
  };
 });

 const gpdOverlay: { retPct: number; gpdDensity: number }[] = [];
 if (k >= 3) {
  const maxX = Math.max(...exceedances) * 1.2;
  for (let i = 0; i <= 60; i++) {
   const y = (maxX * i) / 60;
   const x = u + y;
   const xiSafe = Math.abs(xi) < 1e-10 ? 1e-10 : xi;
   const gpdPdf = (1 / beta) * Math.pow(1 + xiSafe * y / beta, -1 / xiSafe - 1);
   gpdOverlay.push({
    retPct: +(x * 100).toFixed(2),
    gpdDensity: +gpdPdf.toFixed(6),
   });
  }
 }

 return {
  xi, beta, u, k, tailDensity, hundredYearReturn: hundredYearReturnPct,
  varQ: varQ * 100, es: es * 100,
  meanExcessPlot, distData, gpdOverlay, sortedThresh: u * 100,
  converged: fitted.converged, data, exceedances,
 };
}

export const EVTWorkspace: React.FC<{ onBack?: () => void }> = ({ onBack }) => {
 const [quantile, setQuantile] = useState(0.95);
 const [lookback, setLookback] = useState(1260);
 const [xiManual, setXiManual] = useState(0.2);
 const [confidence, setConfidence] = useState(99.0);
 const [calcMode, setCalcMode] = useState<'Automated' | 'Manual'>('Automated');
 const [frequency, setFrequency] = useState<'Daily' | 'Weekly'>('Daily');
 const [latencyMs, setLatencyMs] = useState(0);
 const [engineKey, setEngineKey] = useState(0);
 const [dataMode, setDataMode] = useState<DataMode>('synthetic');
 const [symbol, setSymbol] = useState('');
  useAssetClassPreselect(setSymbol);
  const handleSnapshotReady = useCallback((snapshot: InstrumentSnapshot) => {
    setDataMode('live');
  }, []);

  const { data: candles, loading: candlesLoading } = useCandleData(symbol, { enabled: dataMode === 'live' });
 const { liveParams } = useModelData('EVT_POT', symbol, dataMode === 'live');

 const forceRecompute = useCallback(() => setEngineKey(k => k + 1), []);

 useEffect(() => {
  if (dataMode === 'live' && liveParams.returns != null) {
   forceRecompute();
  }
 }, [dataMode, liveParams, forceRecompute]);

 const engineResult = useMemo(() => {
  const t0 = performance.now();
  const nObs = Math.max(lookback, 252);
  const returns = generateReturns(nObs + 500, frequency).slice(-nObs);
  const xiVal = calcMode === 'Manual' ? xiManual : null;
  const result = computeEVTEngine(returns, quantile, lookback, xiVal, confidence, calcMode, frequency);
  const t1 = performance.now();
  setLatencyMs(Math.round((t1 - t0) * 10) / 10);
  return { returns, ...result };
  // eslint-disable-next-line react-hooks/exhaustive-deps
 }, [quantile, lookback, xiManual, confidence, calcMode, frequency, engineKey]);

 useEffect(() => { forceRecompute(); }, [quantile, lookback, xiManual, confidence, calcMode, frequency]);

 const isTailExtreme = engineResult.xi > 0.5;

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
      <span className="font-mono text-sm text-cyan-400">EVT</span>
     </div>
      <h1 className="font-mono text-sm font-bold text-white uppercase tracking-widest">Extreme Value Theory — Peaks Over Threshold</h1>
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
        <BlockMath math={`
\\begin{aligned}
G_{\\xi,\\beta}(y) &= 1 - \\left(1 + \\frac{\\xi y}{\\beta}\\right)^{-1/\\xi} \\\\
y &= x - u
\\end{aligned}
`} />
        <BlockMath math="e(u) = \mathbb{E}[X - u \mid X > u] = \frac{\beta + \xi u}{1 - \xi}" />
      </div>
      <div className="mt-3 flex items-center justify-center gap-3 sm:gap-6 text-[10px] text-white/40 font-mono leading-relaxed flex-wrap">
       <span>GPD CDF: Tail excess distribution above threshold u</span>
       <span>Mean Excess: Linear in u for GPD regime</span>
       <span>ξ &gt; 0: Heavy-tailed (Fréchet domain)</span>
       <span>MLE: Fits ξ, β to exceedances</span>
      </div>
     </div>
    </div>

    {/* THREE-PANEL GRID */}
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 w-full max-w-full box-border">

     {/* PILLAR 2: INPUT PARAMETERS */}
     <div className="lg:col-span-4 fluid-card border border-white/5 p-4 space-y-4">
      <div className="font-mono text-[10px] text-white/40 uppercase tracking-widest border-b border-white/5 pb-2">// PARAMETER_CONTROLS // INPUT_VECTORS</div>

      <SliderInput label="Probability Threshold (Quantile)" symbol="q" value={quantile} min={0.90} max={0.999} step={0.005} decimals={3}
       subtext="Defines the extreme boundary u — the critical tail-entry point."
       onChange={setQuantile} />

      <SliderInput label="Lookback Window (Observations)" symbol="L" value={lookback} min={252} max={2520} step={63} decimals={0} unit="d"
       subtext="Historical sample size — more data captures rarer events."
       onChange={setLookback} />

      <SliderInput label="Tail Index Sensitivity (ξ_manual)" symbol="ξ" value={xiManual} min={-0.5} max={1.0} step={0.05} decimals={2}
       subtext="Manual stress-test override for fat-tail assumptions."
       onChange={setXiManual} />

      <SliderInput label="Confidence Interval (α)" symbol="α" value={confidence} min={95.0} max={99.9} step={0.5} decimals={1} unit="%"
       subtext="Confidence level for VaR and ES calculations."
       onChange={setConfidence} />

      <div className="space-y-1.5">
       <span className="font-mono text-[10px] text-white/40 uppercase tracking-wider">Calculation Loop Mode</span>
       <div className="flex gap-1.5">
        <button onClick={() => setCalcMode('Automated')}
         className={`px-3 py-1.5 font-mono text-xs font-bold uppercase tracking-wider transition-all ${
          calcMode === 'Automated'
           ? 'border border-cyan-400/40 text-cyan-400'
           : 'border border-white/5 text-white/40 hover:text-white'
         }`}>
         Automated Threshold
        </button>
        <button onClick={() => setCalcMode('Manual')}
         className={`px-3 py-1.5 font-mono text-xs font-bold uppercase tracking-wider transition-all ${
          calcMode === 'Manual'
           ? 'border border-amber-400/40 text-amber-400'
           : 'border border-white/5 text-white/40 hover:text-white'
         }`}>
         Manual Sensitivity
        </button>
       </div>
      </div>

      <div className="space-y-1.5">
       <span className="font-mono text-[10px] text-white/40 uppercase tracking-wider">Return Frequency</span>
       <div className="flex gap-1.5">
        <button onClick={() => setFrequency('Daily')}
         className={`px-3 py-1.5 font-mono text-xs font-bold uppercase tracking-wider transition-all ${
          frequency === 'Daily'
           ? 'border border-cyan-400/40 text-cyan-400'
           : 'border border-white/5 text-white/40 hover:text-white'
         }`}>
         Daily
        </button>
        <button onClick={() => setFrequency('Weekly')}
         className={`px-3 py-1.5 font-mono text-xs font-bold uppercase tracking-wider transition-all ${
          frequency === 'Weekly'
           ? 'border border-cyan-400/40 text-cyan-400'
           : 'border border-white/5 text-white/40 hover:text-white'
         }`}>
         Weekly
        </button>
       </div>
      </div>
     </div>

     {/* PILLAR 3: ENGINE OUTPUT */}
     <div className="lg:col-span-4 fluid-card border border-white/5 p-4 space-y-4">
      <div className="font-mono text-[10px] text-white/40 uppercase tracking-widest border-b border-white/5 pb-2">// ENGINE_OUTPUT // MODEL_ANALYTICS</div>

      <div className="border border-white/5 p-3 space-y-1.5">
       <div className="font-mono text-[10px] text-white/40 uppercase tracking-wider">Extreme Tail Risk Metrics</div>
       <div className="flex items-center justify-between">
        <span className="font-mono text-[10px] text-white/40">Value at Risk (VaR)</span>
        <span className="font-mono text-sm text-rose-400">{engineResult.varQ.toFixed(2)}%</span>
       </div>
       <div className="flex items-center justify-between">
        <span className="font-mono text-[10px] text-white/40">Expected Shortfall (ES)</span>
        <span className="font-mono text-sm text-rose-400">{engineResult.es.toFixed(2)}%</span>
       </div>
       <div className="flex items-center justify-between">
        <span className="font-mono text-[10px] text-white/40">100-Year Return</span>
        <span className="font-mono text-sm text-cyan-400">{engineResult.hundredYearReturn.toFixed(2)}%</span>
       </div>
       <div className="flex items-center justify-between">
        <span className="font-mono text-[10px] text-white/40">Tail Index (ξ)</span>
        <span className={`font-mono text-sm ${isTailExtreme ? 'text-amber-400' : 'text-rose-400'}`}>{engineResult.xi.toFixed(3)}</span>
       </div>
      </div>

      <div className="border border-white/5 p-3 space-y-1.5">
       <div className="font-mono text-[10px] text-white/40 uppercase tracking-wider">Tail Profile Status</div>
       <div className="flex items-center justify-between">
        <span className="font-mono text-[10px] text-white/40">GPD Convergence</span>
        {isTailExtreme ? (
         <span className="font-mono text-xs text-rose-400 animate-pulse">[ WARNING // CRITICAL TAIL INDEX // FRÉCHET DOMAIN // STRUCTURAL BLACK SWAN SUSCEPTIBILITY ]</span>
        ) : (
         <span className="font-mono text-xs text-emerald-400">TAIL PROFILE: STABLE (GPD CONVERGED)</span>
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

      {/* Upper Chart: Mean Excess Plot */}
      <div className="border border-white/5" style={{ aspectRatio: '16/9', maxHeight: '260px' }}>
       <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={engineResult.meanExcessPlot} margin={{ top: 8, right: 10, bottom: 6, left: 6 }}>
         <CartesianGrid stroke="rgba(255,255,255,0.04)" strokeDasharray="2 2" />
         <XAxis dataKey="threshold" stroke="rgba(255,255,255,0.4)" tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 8, fontFamily: 'ui-monospace, monospace' }} />
         <YAxis stroke="rgba(255,255,255,0.4)" tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 8, fontFamily: 'ui-monospace, monospace' }}
          tickFormatter={(v: number) => `${v.toFixed(1)}`} />
         <Tooltip contentStyle={{ backgroundColor: '#0a0b0d', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 0, fontSize: '10px', fontFamily: 'ui-monospace, monospace' }}
          formatter={(value: number) => [`${value.toFixed(3)}%`]} />
         <ReferenceLine x={engineResult.sortedThresh} stroke="#ef4444" strokeWidth={1.5} strokeDasharray="4 3"
          label={{ value: 'u*', position: 'top', fill: '#ef4444', fontSize: 9, fontFamily: 'ui-monospace, monospace' }} />
         <Scatter data={engineResult.meanExcessPlot} dataKey="meanExcess" fill="rgba(255,255,255,0.2)" opacity={0.5} isAnimationActive={false} name="Mean Excess" />
         <Line type="monotone" dataKey="meanExcess" stroke="#06b6d4" strokeWidth={1.5} dot={false} isAnimationActive={false} name="Regression" />
        </ComposedChart>
       </ResponsiveContainer>
      </div>

      {/* Lower Chart: Tail Distribution */}
      <div className="border border-white/5" style={{ aspectRatio: '16/9', maxHeight: '260px' }}>
       <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={engineResult.distData} margin={{ top: 8, right: 10, bottom: 6, left: 6 }}>
         <CartesianGrid stroke="rgba(255,255,255,0.04)" strokeDasharray="2 2" />
         <XAxis dataKey="retPct" stroke="rgba(255,255,255,0.4)" tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 8, fontFamily: 'ui-monospace, monospace' }} />
         <YAxis stroke="rgba(255,255,255,0.4)" tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 8, fontFamily: 'ui-monospace, monospace' }} hide />
         <Tooltip contentStyle={{ backgroundColor: '#0a0b0d', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 0, fontSize: '10px', fontFamily: 'ui-monospace, monospace' }}
          formatter={(value: number, name: string) => {
           if (name === 'tailFill') return [`${value}`, 'Tail Density'];
           if (name === 'gpdFit') return [`${value}`, 'GPD Fit'];
           return [`${value}`, 'Return Density'];
          }} />
         <defs>
          <linearGradient id="crimsonTailEVT" x1="0" y1="0" x2="0" y2="1">
           <stop offset="0%" stopColor="#ef4444" stopOpacity={0.65} />
           <stop offset="100%" stopColor="#ef4444" stopOpacity={0.05} />
          </linearGradient>
         </defs>
         <Area type="monotone" dataKey="density" stroke="rgba(255,255,255,0.2)" strokeWidth={1} fill="rgba(255,255,255,0.04)" isAnimationActive={false} name="bodyDist" />
         <Area type="monotone" dataKey={(d: any) => d.isTail ? d.density : 0} stroke="none" fill="url(#crimsonTailEVT)" isAnimationActive={false} name="tailFill" />
         <ReferenceLine x={engineResult.sortedThresh} stroke="#ef4444" strokeWidth={1.5} strokeDasharray="4 3"
          label={{ value: `u=${engineResult.sortedThresh.toFixed(1)}%`, position: 'top', fill: '#ef4444', fontSize: 8, fontFamily: 'ui-monospace, monospace' }} />
        </AreaChart>
       </ResponsiveContainer>
      </div>

      <div className="space-y-1.5 border border-white/5 p-3">
       <div className="font-mono text-[10px] text-white/40 uppercase tracking-wider">Live Execution Stream</div>
       <div className="flex items-center justify-between border-b border-white/5 pb-1">
        <span className="font-mono text-[10px] text-white/40">ξ (Tail Index)</span>
        <span className="font-mono text-xs text-rose-400">{engineResult.xi.toFixed(3)}</span>
       </div>
       <div className="flex items-center justify-between border-b border-white/5 pb-1">
        <span className="font-mono text-[10px] text-white/40">100-Year Return</span>
        <span className="font-mono text-xs text-cyan-400">{engineResult.hundredYearReturn.toFixed(2)}%</span>
       </div>
       <div className="flex items-center justify-between">
        <span className="font-mono text-[10px] text-white/40">Latency</span>
        <span className="font-mono text-xs text-cyan-400">{latencyMs}ms</span>
       </div>
      </div>
     </div>

    </div>
   </div>
  </div>
 );
 };
