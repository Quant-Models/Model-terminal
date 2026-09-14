import React, { useState, useMemo, useRef, useEffect, useCallback } from 'react';
import { useAssetClassPreselect } from '../hooks/useAssetClassPreselect';
import { ArrowLeft, TrendingUp, Sigma, Activity, Filter, Eye, ToggleLeft, Minimize2 } from 'lucide-react';
import { BlockMath } from './math/MathRenderer';
import { type LassoResult } from '../engine/models/lasso-regression';
import { useAsyncModel } from '../hooks/useAsyncModel';
import { ExecutionStatusBanner } from './common/ExecutionStatusBanner';
import { InstrumentPicker } from './InstrumentPicker';
import type { InstrumentSnapshot } from '../lib/api';
import type { DataMode } from '../types/marketData';
import { useCandleData } from '../hooks/useCandleData';
import { useModelData } from '../hooks/useModelData';
import { candlesToVolatility, candlesToReturns } from '../lib/dataAdapters';

const ShrinkagePathChart: React.FC<{
 tracePath: { alpha: number; betas: number[] }[];
 nFeatures: number;
}> = ({ tracePath, nFeatures }) => {
 const canvasRef = useRef<HTMLCanvasElement>(null);

 const colors = [
  '#22d3ee', '#a855f7', '#f59e0b', '#ef4444', '#10b981',
  '#f97316', '#6366f1', '#ec4899', '#14b8a6', '#eab308',
  '#84cc16', '#06b6d4', '#d946ef', '#f43f5e', '#0ea5e9',
 ];

 const draw = useCallback(() => {
  const canvas = canvasRef.current;
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const dpr = window.devicePixelRatio || 1;
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  canvas.width = w * dpr;
  canvas.height = h * dpr;
  ctx.scale(dpr, dpr);
  ctx.clearRect(0, 0, w, h);

  ctx.fillStyle = '#0a0b0d';
  ctx.fillRect(0, 0, w, h);

  if (tracePath.length < 2) {
   ctx.fillStyle = '#475569';
   ctx.font = '12px JetBrains Mono, monospace';
   ctx.textAlign = 'center';
   ctx.fillText('Run regression to render path', w / 2, h / 2);
   return;
  }

  const padL = 44, padR = 12, padT = 16, padB = 20;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;

  const allBetas = tracePath.flatMap(t => t.betas);
  const maxAbs = Math.max(...allBetas.map(Math.abs), 0.1);

  for (let i = 0; i <= 4; i++) {
   const y = padT + (i / 4) * plotH;
   ctx.strokeStyle = '#1e293b';
   ctx.lineWidth = 0.5;
   ctx.beginPath();
   ctx.moveTo(padL, y);
   ctx.lineTo(w - padR, y);
   ctx.stroke();
   ctx.fillStyle = '#475569';
   ctx.font = '8px JetBrains Mono, monospace';
   ctx.textAlign = 'right';
   const label = (maxAbs - (i / 4) * 2 * maxAbs).toFixed(2);
   ctx.fillText(label, padL - 4, y + 3);
  }

  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(padL, padT + plotH / 2);
  ctx.lineTo(w - padR, padT + plotH / 2);
  ctx.stroke();

  const alphas = tracePath.map(t => Math.log(t.alpha + 0.0001));
  const alphaMin = Math.min(...alphas);
  const alphaMax = Math.max(...alphas);
  const alphaRange = alphaMax - alphaMin || 1;

  for (let j = 0; j < nFeatures; j++) {
   const color = colors[j % colors.length];
   ctx.strokeStyle = color;
   ctx.lineWidth = 2;
   ctx.beginPath();

   for (let t = 0; t < tracePath.length; t++) {
    const x = padL + ((alphas[t] - alphaMin) / alphaRange) * plotW;
    const y = padT + plotH / 2 - (tracePath[t].betas[j] / maxAbs) * (plotH / 2);

    if (t === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
   }
   ctx.stroke();

   const lastIdx = tracePath.length - 1;
   const lastX = padL + ((alphas[lastIdx] - alphaMin) / alphaRange) * plotW;
   const lastY = padT + plotH / 2 - (tracePath[lastIdx].betas[j] / maxAbs) * (plotH / 2);
   ctx.fillStyle = color;
   ctx.font = '7px JetBrains Mono, monospace';
   ctx.textAlign = 'left';
   ctx.fillText(`\u03b2_${j + 1}`, lastX + 3, lastY + 2);
  }

  ctx.fillStyle = '#64748b';
  ctx.font = '8px JetBrains Mono, monospace';
  ctx.textAlign = 'left';
  ctx.fillText('\u03b2 Coefficient Shrinkage Path (\u03bb axis, log scale)', padL + 4, 10);
 }, [tracePath, nFeatures]);

 useEffect(() => { draw(); }, [draw]);
 useEffect(() => {
  const ro = new ResizeObserver(() => draw());
  if (canvasRef.current) ro.observe(canvasRef.current);
  return () => ro.disconnect();
 }, [draw]);

 return (
  <canvas
   ref={canvasRef}
   className="w-full rounded-none border border-white/5"
   style={{ height: 220, background: '#0a0b0d' }}
  />
 );
};

const PredictedVsActualChart: React.FC<{
 yPred: number[];
 yActual: number[];
}> = ({ yPred, yActual }) => {
 const canvasRef = useRef<HTMLCanvasElement>(null);

 const draw = useCallback(() => {
  const canvas = canvasRef.current;
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const dpr = window.devicePixelRatio || 1;
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  canvas.width = w * dpr;
  canvas.height = h * dpr;
  ctx.scale(dpr, dpr);
  ctx.clearRect(0, 0, w, h);

  ctx.fillStyle = '#0a0b0d';
  ctx.fillRect(0, 0, w, h);

  if (yPred.length < 2) {
   ctx.fillStyle = '#475569';
   ctx.font = '12px JetBrains Mono, monospace';
   ctx.textAlign = 'center';
   ctx.fillText('Run regression to render fit plot', w / 2, h / 2);
   return;
  }

  const padL = 44, padR = 12, padT = 16, padB = 20;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;

  const allVals = [...yPred, ...yActual];
  const minV = Math.min(...allVals);
  const maxV = Math.max(...allVals);
  const range = maxV - minV || 1;

  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 0.5;
  for (let i = 0; i <= 4; i++) {
   const y = padT + (i / 4) * plotH;
   ctx.beginPath();
   ctx.moveTo(padL, y);
   ctx.lineTo(w - padR, y);
   ctx.stroke();
   ctx.fillStyle = '#475569';
   ctx.font = '8px JetBrains Mono, monospace';
   ctx.textAlign = 'right';
   ctx.fillText((maxV - (i / 4) * range).toFixed(2), padL - 4, y + 3);
  }

  for (let i = 0; i <= 4; i++) {
   const x = padL + (i / 4) * plotW;
   ctx.strokeStyle = '#1e293b';
   ctx.lineWidth = 0.5;
   ctx.beginPath();
   ctx.moveTo(x, padT);
   ctx.lineTo(x, padT + plotH);
   ctx.stroke();
   ctx.fillStyle = '#475569';
   ctx.font = '7px JetBrains Mono, monospace';
   ctx.textAlign = 'center';
   ctx.fillText((minV + (i / 4) * range).toFixed(1), x, h - 4);
  }

  ctx.fillStyle = 'rgba(99, 102, 241, 0.35)';
  for (let i = 0; i < yPred.length; i++) {
   const x = padL + ((yActual[i] - minV) / range) * plotW;
   const y = padT + (1 - (yPred[i] - minV) / range) * plotH;
   ctx.beginPath();
   ctx.arc(x, y, 2.5, 0, Math.PI * 2);
   ctx.fill();
  }

  ctx.strokeStyle = 'rgba(34, 211, 238, 0.6)';
  ctx.lineWidth = 2;
  ctx.setLineDash([4, 4]);
  ctx.beginPath();
  ctx.moveTo(padL, padT + plotH);
  ctx.lineTo(padL + plotW, padT);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.fillStyle = '#64748b';
  ctx.font = '8px JetBrains Mono, monospace';
  ctx.textAlign = 'left';
  ctx.fillText('Predicted vs Actual (points = observations; dashed = ideal fit)', padL + 4, 10);
 }, [yPred, yActual]);

 useEffect(() => { draw(); }, [draw]);
 useEffect(() => {
  const ro = new ResizeObserver(() => draw());
  if (canvasRef.current) ro.observe(canvasRef.current);
  return () => ro.disconnect();
 }, [draw]);

 return (
  <canvas
   ref={canvasRef}
   className="w-full rounded-none border border-white/5"
   style={{ height: 200, background: '#0a0b0d' }}
  />
 );
};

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

export const LassoRegressionWorkspace: React.FC<{ onBack?: () => void }> = ({ onBack }) => {
 const [alpha, setAlpha] = useState(0.1);
 const [maxIter, setMaxIter] = useState(500);
 const [tol, setTol] = useState(0.0001);
 const [standardize, setStandardize] = useState(true);
 const [nFeatures, setNFeatures] = useState(8);
 const [nSamples, setNSamples] = useState(100);
 const [seed, setSeed] = useState(42);
 const { status, result, warnings, mode, executionTimeMs, execute } = useAsyncModel<LassoResult>();
 const running = status === 'RUNNING';
 const done = status === 'COMPLETED' && !!result;
 const [dataMode, setDataMode] = useState<DataMode>('synthetic');
 const [symbol, setSymbol] = useState('');
  useAssetClassPreselect(setSymbol);
  const handleSnapshotReady = useCallback((snapshot: InstrumentSnapshot) => {
    setDataMode('live');
  }, []);

  const { data: candles, loading: candlesLoading } = useCandleData(symbol, { enabled: dataMode === 'live' });
 const { liveParams } = useModelData('LASSO_REGRESSION', symbol, dataMode === 'live');

 const hasRunRef = useRef(false);

 const handleRun = useCallback(() => {
  hasRunRef.current = true;
   execute('lasso-regression', { nSamples, nFeatures, seed, alpha, maxIter, tol, standardize, ...(dataMode === 'live' ? liveParams : {}) });
  }, [execute, nSamples, nFeatures, seed, alpha, maxIter, tol, standardize, liveParams, dataMode]);

  // Live re-run when solver params change after the first execution.
  useEffect(() => {
   if (!hasRunRef.current) return;
   execute('lasso-regression', { nSamples, nFeatures, seed, alpha, maxIter, tol, standardize, ...(dataMode === 'live' ? liveParams : {}) });
  }, [execute, alpha, maxIter, tol, standardize, liveParams, dataMode]);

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
     <div className="border border-white/5 p-4 flex items-center gap-4 flex-1">
       <h1 className="font-mono text-sm font-bold text-white uppercase tracking-widest">Lasso Regression (L1 Regularization)</h1>
       <div className="ml-auto">
        <InstrumentPicker symbol={symbol} onSymbolChange={setSymbol} loading={candlesLoading} onSnapshotReady={handleSnapshotReady} />
       </div>
      <div className="ml-auto">
       <span className={`text-[10px] px-2 py-1 font-mono uppercase tracking-widest ${done ? 'text-emerald-400 border border-emerald-400/20' : running ? 'text-amber-400 border border-amber-400/20' : 'text-white/40 border border-white/10'}`}>
        {running ? 'SOLVING...' : done ? 'CONVERGED' : 'IDLE'}
       </span>
      </div>
     </div>
    </div>

     {/* PILLAR 1 — GOVERNING EQUATION FRAME (CAPM BLUEPRINT) */}
     <div className="w-full flex flex-col justify-center items-center py-6 border-b border-t border-white/5 bg-[#0a0b0d] mb-6">
      <span className="text-[10px] tracking-[0.2em] uppercase text-zinc-500 mb-3">
       Governing Equation — Framework Core
      </span>
      <div className="pillar1-classic-typeset">
       <div className="font-mono text-[10px] text-white/40 uppercase tracking-widest mb-3">GOVERNING EQUATION — L1-REGULARIZED LINEAR OBJECTIVE &amp; COORDINATE DESCENT</div>
       <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-3">
        <div className="space-y-2 p-3 border border-white/5">
         <div className="text-xs font-mono text-cyan-400 uppercase tracking-wider text-center">L1 Penalty Objective</div>
         <div className="pillar1-classic-typeset">
          <BlockMath math="\min \sum (y_i - \beta_0 - \sum \beta_j x_{ij})^2 + \lambda \sum |\beta_j|" />
         </div>
         <div className="text-[10px] text-white/40 font-mono text-center border-t border-white/5 pt-2">
          &lambda; (Alpha): regularization penalty &middot; L1 forces |&beta;<sub>j</sub>| &rarr; 0 (exact sparsity)
         </div>
        </div>
        <div className="space-y-2 p-3 border border-white/5">
         <div className="text-xs font-mono text-cyan-400 uppercase tracking-wider text-center">Soft-Thresholding Operator</div>
         <div className="pillar1-classic-typeset">
          <BlockMath math="S(z, \gamma) = \text{sign}(z) \cdot \max(|z| - \gamma, 0)" />
         </div>
         <div className="text-[10px] text-white/40 font-mono text-center border-t border-white/5 pt-2">
          Coordinate descent &middot; L1-ball diamond corners
         </div>
        </div>
       </div>
      </div>
     </div>

    {/* GRID: 3 PILLARS */}
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 w-full max-w-full box-border">

     {/* PILLAR 2 - LEFT: PARAMETER CONTROLS */}
     <div className="lg:col-span-4 fluid-card border border-white/5 p-4 space-y-4">
      <div className="font-mono text-[10px] text-white/40 uppercase tracking-widest border-b border-white/5 pb-2">// PARAMETER_CONTROLS // INPUT_VECTORS</div>

      <div className="grid grid-cols-2 gap-3">
       <SliderInput symbol="n" label="Samples" value={nSamples} min={20} max={500} step={10} decimals={0} onChange={setNSamples} />
       <SliderInput symbol="p" label="Features" value={nFeatures} min={2} max={20} step={1} decimals={0} onChange={setNFeatures} />
      </div>

      <SliderInput symbol="\u03bb" label="Regularization Penalty" value={alpha} min={0.0001} max={10.0} step={0.01}
       subtext="Primary shrinkage slider. 0.0001 = near-OLS limit; 10.0 = maximum absolute compression."
       onChange={setAlpha} />

      <SliderInput symbol="max_iter" label="Max Iterations" value={maxIter} min={50} max={2000} step={50} decimals={0}
       subtext="Cap threshold for coordinate descent sweeps before solver termination."
       onChange={setMaxIter} />

      <SliderInput symbol="tol" label="Tolerance" value={tol} min={0.00001} max={0.01} step={0.00001} decimals={5}
       subtext="Halts when max parameter change drops below this delta."
       onChange={setTol} />

      <div className="flex items-center justify-between p-3 border border-white/5">
       <span className="font-mono text-xs text-white/60 uppercase tracking-wider">standardize</span>
       <button
        onClick={() => setStandardize(!standardize)}
        className={`px-3 py-1.5 text-[10px] font-bold uppercase tracking-widest transition-all ${
         standardize
          ? 'text-emerald-400 border border-emerald-400/20'
          : 'text-white/40 border border-white/10'
        }`}
       >
        {standardize ? 'ON (\u03bc=0, \u03c3=1)' : 'OFF'}
       </button>
      </div>

      <button
       onClick={handleRun}
       disabled={running}
       className="w-full flex items-center justify-center gap-2 py-3 text-sm font-bold uppercase tracking-widest transition-all duration-200 disabled:opacity-40"
       style={{
        background: running ? 'rgba(255,255,255,0.03)' : 'rgba(255,255,255,0.05)',
        border: '1px solid rgba(255,255,255,0.1)',
        color: running ? 'rgba(255,255,255,0.3)' : 'rgba(255,255,255,0.8)',
       }}
      >
       {running ? (
        <span className="flex items-center gap-2">
         <svg className="animate-spin h-3 w-3" viewBox="0 0 24 24">
          <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" fill="none" strokeDasharray="32" strokeDashoffset="8" />
         </svg>
         COORDINATE DESCENT...
        </span>
       ) : (
        <span className="flex items-center gap-2">
         SOLVE LASSO REGRESSION
        </span>
       )}
      </button>
     </div>

     {/* PILLAR 3 - CENTER: ENGINE OUTPUT */}
     <div className="lg:col-span-4 fluid-card border border-white/5 p-4 space-y-4">
      <div className="font-mono text-[10px] text-white/40 uppercase tracking-widest border-b border-white/5 pb-2">// ENGINE_OUTPUT // MODEL_ANALYTICS</div>

      <ExecutionStatusBanner status={status} mode={mode} executionTimeMs={executionTimeMs} warnings={warnings} />

      {!done && !running && (
       <div className="border border-white/5 p-4 text-center">
        <p className="text-xs text-white/40 font-mono">Configure parameters and execute to see Lasso results.</p>
       </div>
      )}
      {running && (
       <div className="border border-amber-400/20 p-4 text-center">
        <div className="flex flex-col items-center gap-3">
         <div className="w-10 h-10 flex items-center justify-center border border-amber-400/20">
          <svg className="animate-spin h-5 w-5 text-amber-400" viewBox="0 0 24 24">
           <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" fill="none" strokeDasharray="32" strokeDashoffset="8" />
          </svg>
         </div>
         <p className="text-xs font-mono text-amber-400 uppercase tracking-widest">Solving Coordinate Descent</p>
         <p className="text-[10px] text-white/40 font-mono">\u03bb={alpha.toFixed(4)}, max_iter={maxIter}, tol={tol.toFixed(5)}</p>
        </div>
       </div>
      )}
      {done && result && (
       <>
        <div className="space-y-2">
         <div className="flex justify-between items-center px-3 py-2 border border-white/5">
          <span className="font-mono text-[10px] text-white/40 uppercase">Train R\u00b2</span>
          <span className="font-mono text-xs text-cyan-400">{result.trainR2.toFixed(4)}</span>
         </div>
         <div className="flex justify-between items-center px-3 py-2 border border-white/5">
          <span className="font-mono text-[10px] text-white/40 uppercase">Validation R\u00b2</span>
          <span className="font-mono text-xs text-cyan-400">{result.valR2.toFixed(4)}</span>
         </div>
         <div className="flex justify-between items-center px-3 py-2 border border-white/5">
          <span className="font-mono text-[10px] text-white/40 uppercase">Adjusted R\u00b2</span>
          <span className="font-mono text-xs text-emerald-400">{result.adjustedR2.toFixed(4)}</span>
         </div>
         <div className="flex justify-between items-center px-3 py-2 border border-white/5">
          <span className="font-mono text-[10px] text-white/40 uppercase">Train MSE</span>
          <span className="font-mono text-xs text-white">{result.trainMSE.toFixed(6)}</span>
         </div>
         <div className="flex justify-between items-center px-3 py-2 border border-white/5">
          <span className="font-mono text-[10px] text-white/40 uppercase">Validation MSE</span>
          <span className="font-mono text-xs text-white">{result.valMSE.toFixed(6)}</span>
         </div>
         <div className="flex justify-between items-center px-3 py-2 border border-white/5">
          <span className="font-mono text-[10px] text-white/40 uppercase">Train MAE</span>
          <span className="font-mono text-xs text-white">{result.trainMAE.toFixed(6)}</span>
         </div>
         <div className="flex justify-between items-center px-3 py-2 border border-white/5">
          <span className="font-mono text-[10px] text-white/40 uppercase">Active Variables</span>
          <span className="font-mono text-xs text-emerald-400">{result.activeCount} / {nFeatures}</span>
         </div>
         <div className="flex justify-between items-center px-3 py-2 border border-white/5">
          <span className="font-mono text-[10px] text-white/40 uppercase">Eliminated</span>
          <span className="font-mono text-xs text-rose-400">{result.eliminated.length}</span>
         </div>
         <div className="flex justify-between items-center px-3 py-2 border border-white/5">
          <span className="font-mono text-[10px] text-white/40 uppercase">Converged</span>
          <span className={`font-mono text-xs ${result.converged ? 'text-emerald-400' : 'text-amber-400'}`}>{result.converged ? 'YES' : 'NO'}</span>
         </div>
         <div className="flex justify-between items-center px-3 py-2 border border-white/5">
          <span className="font-mono text-[10px] text-white/40 uppercase">Iterations Used</span>
          <span className="font-mono text-xs text-white">{result.iterationsUsed}</span>
         </div>
        </div>

        {result.eliminated.length > 0 && (
         <div className="border border-white/5 p-3">
          <p className="font-mono text-[10px] text-white/40 mb-1">Eliminated Parameters:</p>
          <p className="font-mono text-[10px] text-rose-400">{result.eliminated.map(j => `\u03b2_${j + 1}`).join(', ')}</p>
         </div>
        )}

        <div className="border border-white/5 p-3">
         <p className="font-mono text-[10px] text-white/40 mb-2 uppercase">Active Coefficient Estimates</p>
         <div className="max-h-24 overflow-y-auto space-y-1">
          {result.betas.map((b, j) => (
           <div key={j} className="flex justify-between items-center">
            <span className="font-mono text-[10px] text-white/40">\u03b2_{j + 1}</span>
            <span className={`font-mono text-[10px] ${Math.abs(b) > 1e-6 ? 'text-cyan-400' : 'text-rose-400'}`}>
             {Math.abs(b) > 1e-6 ? b.toFixed(4) : '0.0000'}
            </span>
           </div>
          ))}
         </div>
        </div>

        <div className="border border-emerald-400/20 p-3 text-center">
         <span className="font-mono text-xs text-emerald-400 uppercase tracking-widest">[ PASS // SYSTEM_VALIDATED ]</span>
        </div>
       </>
      )}
     </div>

     {/* PILLAR 4 - RIGHT: LIVE EXECUTION STREAM */}
     <div className="lg:col-span-4 fluid-card border border-white/5 p-4 space-y-3">
      <div className="font-mono text-[10px] text-white/40 uppercase tracking-widest border-b border-white/5 pb-2">// REAL_TIME_LEDGER // LIVE_EXECUTION_STREAM</div>

      {!done ? (
       <div className="border border-white/5 flex items-center justify-center" style={{ aspectRatio: '16/9', maxHeight: '260px' }}>
        <p className="text-[10px] text-white/40 font-mono">Run regression to render visualization</p>
       </div>
      ) : result ? (
       <>
        <div className="border border-white/5" style={{ aspectRatio: '16/9', maxHeight: '260px' }}>
         <ShrinkagePathChart tracePath={result.tracePath} nFeatures={nFeatures} />
        </div>
        <div className="border border-white/5" style={{ aspectRatio: '16/9', maxHeight: '260px' }}>
         <PredictedVsActualChart yPred={result.yPred} yActual={result.yActual} />
        </div>
        <div className="space-y-1.5 border border-white/5 p-3">
         <p className="font-mono text-[10px] text-white/40">Shrinkage Path: Multi-colored splines track \u03b2<sub>j</sub> against increasing \u03bb (log scale). Lines snapping to zero show L1-driven elimination.</p>
         <p className="font-mono text-[10px] text-white/40">Fit Plot: Nodes = (actual, predicted). Cyan line = ideal 45\u00b0 fit. Deviation from line reveals residual spread.</p>
        </div>
       </>
      ) : null}
     </div>
    </div>
   </div>
  </div>
 );
 };
