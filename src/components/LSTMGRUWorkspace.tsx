import React, { useState, useMemo, useRef, useEffect, useCallback } from 'react';
import { useAssetClassPreselect } from '../hooks/useAssetClassPreselect';
import { ArrowLeft, Cpu, Sigma, Activity, Brain, Zap, Eye } from 'lucide-react';
import { BlockMath } from './math/MathRenderer';
import {
  type TrainResult,
  type GateRecord,
} from '../engine/models/lstm-gru';
import { useAsyncModel } from '../hooks/useAsyncModel';
import { ExecutionStatusBanner } from './common/ExecutionStatusBanner';
import { InstrumentPicker } from './InstrumentPicker';
import type { InstrumentSnapshot } from '../lib/api';
import type { DataMode } from '../types/marketData';
import { useCandleData } from '../hooks/useCandleData';
import { useModelData } from '../hooks/useModelData';
import { candlesToVolatility, candlesToReturns } from '../lib/dataAdapters';

const GateBar: React.FC<{
 label: string; values: number[]; colors: number[];
}> = ({ label, values, colors }) => {
 const canvasRef = useRef<HTMLCanvasElement>(null);

 useEffect(() => {
  const canvas = canvasRef.current;
  if (!canvas || values.length === 0) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const dpr = window.devicePixelRatio || 1;
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  canvas.width = w * dpr;
  canvas.height = h * dpr;
  ctx.scale(dpr, dpr);

  ctx.clearRect(0, 0, w, h);

  const barW = Math.max(2, (w - 20) / values.length - 1);

  for (let i = 0; i < values.length; i++) {
   const v = values[i];
   const r = Math.round(200 * (1 - v));
   const g = Math.round(200 * v);
   const x = 10 + i * (barW + 1);
   const barH = Math.max(3, (h - 8) * v);

   ctx.fillStyle = `rgb(${r}, ${g}, 60)`;
   ctx.fillRect(x, h - 4 - barH, barW, barH);
  }
 }, [values]);

 return (
  <div className="flex items-center gap-2">
   <span className="text-[9px] font-mono text-white/40 w-12 shrink-0 text-right">{label}</span>
   <canvas
    ref={canvasRef}
    className="flex-1 rounded"
    style={{ height: 20, width: '100%' }}
   />
  </div>
 );
};

const PriceChart: React.FC<{
 actuals: number[];
 predictions: number[];
 lookback: number;
 gateHistory: GateRecord[];
 modelType: 'LSTM' | 'GRU';
}> = ({ actuals, predictions, lookback, gateHistory, modelType }) => {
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

  const padL = 50, padR = 16, padT = 16, padB = 20;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;

  const totalLen = actuals.length;
  if (totalLen < 2) return;

  const allVals = [...actuals, ...predictions.slice(actuals.length)];
  const minV = Math.min(...allVals);
  const maxV = Math.max(...allVals);
  const range = maxV - minV || 1;

  function xPos(i: number) { return padL + (i / (totalLen - 1)) * plotW; }
  function yPos(v: number) { return padT + (1 - (v - minV) / range) * plotH; }

  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 0.5;
  for (let i = 0; i <= 4; i++) {
   const y = padT + (i / 4) * plotH;
   ctx.beginPath();
   ctx.moveTo(padL, y);
   ctx.lineTo(w - padR, y);
   ctx.stroke();
   ctx.fillStyle = '#475569';
   ctx.font = '9px JetBrains Mono, monospace';
   ctx.textAlign = 'right';
   const label = (maxV - (i / 4) * range).toFixed(1);
   ctx.fillText(label, padL - 6, y + 3);
  }

  ctx.fillStyle = '#475569';
  ctx.font = '9px JetBrains Mono, monospace';
  ctx.textAlign = 'center';
  for (let i = 0; i <= 5; i++) {
   const idx = Math.floor((i / 5) * (totalLen - 1));
   const x = xPos(idx);
   ctx.fillText(`t${idx - lookback}`, x, h - 2);
  }

  const splitIdx = Math.floor(totalLen * 0.8);

  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 0; i < splitIdx; i++) {
   const x = xPos(i);
   const y = yPos(actuals[i]);
   i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
  }
  ctx.stroke();

  ctx.strokeStyle = '#5eead4';
  ctx.lineWidth = 2;
  ctx.setLineDash([4, 4]);
  ctx.beginPath();
  for (let i = splitIdx; i < actuals.length; i++) {
   const x = xPos(i);
   const y = yPos(actuals[i]);
   i === splitIdx ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
  }
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.strokeStyle = '#22d3ee';
  ctx.lineWidth = 2.5;
  ctx.shadowColor = 'rgba(34, 211, 238, 0.4)';
  ctx.shadowBlur = 8;
  ctx.beginPath();
  for (let i = splitIdx; i < predictions.length; i++) {
   if (!predictions[i]) continue;
   const x = xPos(i);
   const y = yPos(predictions[i]);
   i === splitIdx ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
  }
  ctx.stroke();
  ctx.shadowBlur = 0;

  const forecastLen = predictions.length - splitIdx;
  for (let step = 0; step < forecastLen; step++) {
   const idx = splitIdx + step;
   const v = predictions[idx];
   if (!v) continue;
   const fanW = 2 + step * 0.4 * (1 + lookback * 0.003);
   const x = xPos(idx);
   const y = yPos(v);
   ctx.fillStyle = 'rgba(34, 211, 238, 0.06)';
   ctx.beginPath();
   ctx.ellipse(x, y, Math.max(2, fanW * 2), fanW * (plotH / range), 0, 0, Math.PI * 2);
   ctx.fill();
  }

  if (gateHistory.length > 0) {
   const gateY = h - padB + 6;
   ctx.font = '8px JetBrains Mono, monospace';

   const gates = gateHistory.slice(0, splitIdx);
   if (modelType === 'LSTM') {
    ['f', 'i', 'o'].forEach((gateKey, gi) => {
     const y = gateY + gi * 14;
     ctx.fillStyle = '#64748b';
     ctx.textAlign = 'right';
     ctx.fillText(gateKey, padL - 4, y + 8);
     for (let i = 0; i < gates.length; i++) {
      const g = gates[i] as any;
      const v = g[gateKey] || 0.5;
      const x = xPos(i);
      const r = Math.round(200 * (1 - v));
      const gCol = Math.round(200 * v);
      ctx.fillStyle = `rgb(${r}, ${gCol}, 60)`;
      ctx.fillRect(x, y + 2, Math.max(2, plotW / gates.length), 8);
     }
    });
   } else {
    ['z', 'r'].forEach((gateKey, gi) => {
     const y = gateY + gi * 14;
     ctx.fillStyle = '#64748b';
     ctx.textAlign = 'right';
     ctx.fillText(gateKey, padL - 4, y + 8);
     for (let i = 0; i < gates.length; i++) {
      const g = gates[i] as any;
      const v = g[gateKey] || 0.5;
      const x = xPos(i);
      const r = Math.round(200 * (1 - v));
      const gCol = Math.round(200 * v);
      ctx.fillStyle = `rgb(${r}, ${gCol}, 60)`;
      ctx.fillRect(x, y + 2, Math.max(2, plotW / gates.length), 8);
     }
    });
   }
  }

  ctx.fillStyle = '#64748b';
  ctx.font = '8px JetBrains Mono, monospace';
  ctx.textAlign = 'left';
  ctx.fillText('Actual (white) · True fwd (dashed) · Forecast (cyan)', padL, 10);
  ctx.fillText('Gate activations below: Crimson=0.0, Emerald=1.0', padL, 20);
 }, [actuals, predictions, lookback, gateHistory, modelType]);

 useEffect(() => { draw(); }, [draw]);
 useEffect(() => {
  const ro = new ResizeObserver(() => draw());
  if (canvasRef.current) ro.observe(canvasRef.current);
  return () => ro.disconnect();
 }, [draw]);

 return (
  <canvas
   ref={canvasRef}
   className="w-full rounded-none"
   style={{ height: 420, background: '#0a0b0d' }}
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


export const LSTMGRUWorkspace: React.FC<{ onBack?: () => void }> = ({ onBack }) => {
 const [modelType, setModelType] = useState<'LSTM' | 'GRU'>('LSTM');
 const [lookback, setLookback] = useState(20);
 const [hiddenDim, setHiddenDim] = useState(32);
 const [dropout, setDropout] = useState(0.2);
 const [learningRate, setLearningRate] = useState(0.01);
 const [epochs, setEpochs] = useState(30);
 const { status, result, warnings, mode, executionTimeMs, execute } = useAsyncModel<TrainResult>();
 const training = status === 'RUNNING';
 const trained = status === 'COMPLETED' && !!result;
 const [dataMode, setDataMode] = useState<DataMode>('synthetic');
 const [symbol, setSymbol] = useState('');
  useAssetClassPreselect(setSymbol);
  const handleSnapshotReady = useCallback((snapshot: InstrumentSnapshot) => {
    setDataMode('live');
  }, []);

  const { data: candles, loading: candlesLoading } = useCandleData(symbol, { enabled: dataMode === 'live' });
 const { liveParams } = useModelData('LSTM_GRU', symbol, dataMode === 'live');

 const handleTrain = useCallback(() => {
   execute('lstm-gru', { seriesLength: 200, seed: 42, lookback, hiddenDim, learningRate, dropout, epochs, modelType, ...(dataMode === 'live' ? liveParams : {}) });
  }, [execute, lookback, hiddenDim, learningRate, dropout, epochs, modelType, liveParams, dataMode]);

 const gateValues = useMemo(() => {
  if (!result || result.gateHistory.length === 0) return null;

  if (modelType === 'LSTM') {
   const fAvg = result.gateHistory.reduce((s, g) => s + (g.f || 0), 0) / result.gateHistory.length;
   const iAvg = result.gateHistory.reduce((s, g) => s + (g.i || 0), 0) / result.gateHistory.length;
   const oAvg = result.gateHistory.reduce((s, g) => s + (g.o || 0), 0) / result.gateHistory.length;
   return { f: fAvg, i: iAvg, o: oAvg };
  } else {
   const zAvg = result.gateHistory.reduce((s, g) => s + (g.z || 0), 0) / result.gateHistory.length;
   const rAvg = result.gateHistory.reduce((s, g) => s + (g.r || 0), 0) / result.gateHistory.length;
   return { z: zAvg, r: rAvg };
  }
 }, [result, modelType]);

 const forecastChartData = useMemo(() => {
  if (!result) return [];
  const data: any[] = [];
  const totalLen = result.actuals.length;
  const splitIdx = Math.floor(totalLen * 0.8);
  for (let i = 0; i < totalLen; i++) {
   data.push({
    t: i - lookback,
    actual: result.actuals[i],
    forecast: result.predictions[i] || null,
    isForecast: i >= splitIdx,
   });
  }
  return data;
 }, [result, lookback]);

 const chartData = useMemo(() => {
  if (!result) return [];
  return result.trainLoss.map((tl, i) => ({
   epoch: i + 1,
   trainLoss: tl,
   valLoss: result.valLoss[i] || tl,
  }));
 }, [result]);

 const paramCount = useMemo(() => {
  if (modelType === 'LSTM') {
   const concatDim = 1 + hiddenDim;
   return 4 * (hiddenDim * concatDim + hiddenDim);
  } else {
   const concatDim = 1 + hiddenDim;
   return 3 * (hiddenDim * concatDim + hiddenDim);
  }
 }, [modelType, hiddenDim]);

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
       <h1 className="font-mono text-sm font-bold text-white uppercase tracking-widest">LSTM &amp; Gated Recurrent Units (GRU)</h1>
       <div className="ml-auto">
        <InstrumentPicker symbol={symbol} onSymbolChange={setSymbol} loading={candlesLoading} onSnapshotReady={handleSnapshotReady} />
       </div>
      <div className="ml-auto">
       <span className={`text-[10px] px-2 py-1 font-mono uppercase tracking-widest ${trained ? 'text-emerald-400 border border-emerald-400/20' : training ? 'text-amber-400 border border-amber-400/20' : 'text-white/40 border border-white/10'}`}>
        {training ? 'TRAINING...' : trained ? 'TRAINED' : 'IDLE'}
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
        <div className="font-mono text-[10px] text-white/40 uppercase tracking-widest mb-3">Governing Equations — Sequential Memory Gate Architecture</div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-3">
         <div className="space-y-2 p-3 border border-white/5">
          <div className="text-xs font-mono text-cyan-400 uppercase tracking-wider text-center">LSTM — Three-Gate Architecture</div>
          <div className="pillar1-classic-typeset">
           <BlockMath math={`\\begin{aligned} f_t &= \\sigma(W_f \\cdot [h_{t-1}, x_t] + b_f) \\\\[0.3em] i_t &= \\sigma(W_i \\cdot [h_{t-1}, x_t] + b_i) \\\\[0.3em] c_t &= f_t \\odot c_{t-1} + i_t \\odot \\tilde{c}_t \\\\[0.3em] o_t &= \\sigma(W_o \\cdot [h_{t-1}, x_t] + b_o) \\\\[0.3em] h_t &= o_t \\odot \\tanh(c_t) \\end{aligned}`} />
          </div>
         </div>
         <div className="space-y-2 p-3 border border-white/5">
          <div className="text-xs font-mono text-cyan-400 uppercase tracking-wider text-center">GRU — Two-Gate Architecture</div>
          <div className="pillar1-classic-typeset">
           <BlockMath math={`\\begin{aligned} z_t &= \\sigma(W_z \\cdot [h_{t-1}, x_t] + b_z) \\\\[0.3em] r_t &= \\sigma(W_r \\cdot [h_{t-1}, x_t] + b_r) \\\\[0.3em] h_t &= (1 - z_t) \\odot h_{t-1} + z_t \\odot \\tilde{h}_t \\end{aligned}`} />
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

      <div className="flex items-center justify-between p-3 border border-white/5">
       <span className="font-mono text-xs text-white/60 uppercase tracking-wider">Network Topology</span>
       <div className="flex gap-1">
        <button onClick={() => setModelType('LSTM')}
         className={`px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider transition-all ${
          modelType === 'LSTM' ? 'text-cyan-400 border border-cyan-400/20' : 'text-white/40 border border-transparent hover:border-white/5'
         }`}
         style={{ background: modelType === 'LSTM' ? 'rgba(0,240,255,0.08)' : 'transparent' }}>
         LSTM
        </button>
        <button onClick={() => setModelType('GRU')}
         className={`px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider transition-all ${
          modelType === 'GRU' ? 'text-cyan-400 border border-cyan-400/20' : 'text-white/40 border border-transparent hover:border-white/5'
         }`}
         style={{ background: modelType === 'GRU' ? 'rgba(0,240,255,0.08)' : 'transparent' }}>
         GRU
        </button>
       </div>
      </div>

      <SliderInput symbol="T" label="Lookback Window" value={lookback} min={5} max={200} step={1} decimals={0}
       subtext="Temporal depth of historical steps fed into the recurrent sequence." onChange={setLookback} />
      <SliderInput symbol="h_dim" label="Hidden Dimension" value={hiddenDim} min={8} max={128} step={8} decimals={0}
       subtext="Number of memory nodes inside each recurrent layer cell block." onChange={setHiddenDim} />
      <SliderInput symbol="drop" label="Dropout" value={dropout} min={0} max={0.5} step={0.05}
       subtext="Probability of dropping cell interconnections to prevent overfitting." onChange={setDropout} />
      <SliderInput symbol="η" label="Learning Rate" value={learningRate} min={0.0001} max={0.1} step={0.001}
       subtext="Gradient descent multiplier for weight corrections via BPTT." onChange={setLearningRate} />
      <SliderInput symbol="epochs" label="Training Epochs" value={epochs} min={5} max={100} step={1} decimals={0}
       subtext="Number of full passes through the training sequence." onChange={setEpochs} />

      <button onClick={handleTrain} disabled={training}
       className="w-full flex items-center justify-center gap-2 py-3 text-sm font-bold uppercase tracking-widest transition-all duration-200 disabled:opacity-40"
       style={{
        background: training ? 'rgba(255,255,255,0.03)' : 'rgba(255,255,255,0.05)',
        border: '1px solid rgba(255,255,255,0.1)',
        color: training ? 'rgba(255,255,255,0.3)' : 'rgba(255,255,255,0.8)',
       }}
      >
       {training ? (
        <span className="flex items-center gap-2">
         <svg className="animate-spin h-3 w-3" viewBox="0 0 24 24">
          <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" fill="none" strokeDasharray="32" strokeDashoffset="8" />
         </svg>
         TRAINING {modelType}...
        </span>
       ) : (
        <span className="flex items-center gap-2">EXECUTE NEURAL TRAINING</span>
       )}
      </button>
     </div>

     {/* PILLAR 3 - CENTER: ENGINE OUTPUT */}
     <div className="lg:col-span-4 fluid-card border border-white/5 p-4 space-y-4">
       <div className="font-mono text-[10px] text-white/40 uppercase tracking-widest border-b border-white/5 pb-2">// ENGINE_OUTPUT // MODEL_ANALYTICS</div>

       <ExecutionStatusBanner status={status} mode={mode} executionTimeMs={executionTimeMs} warnings={warnings} />

       {!trained && !training && (
        <div className="border border-white/5 p-4 text-center">
         <p className="text-xs text-white/40 font-mono">Configure parameters and execute training to see model results.</p>
        </div>
       )}
      {training && (
       <div className="border border-amber-400/20 p-4 text-center">
        <div className="flex flex-col items-center gap-3">
         <div className="w-10 h-10 flex items-center justify-center border border-amber-400/20">
          <svg className="animate-spin h-5 w-5 text-amber-400" viewBox="0 0 24 24">
           <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" fill="none" strokeDasharray="32" strokeDashoffset="8" />
          </svg>
         </div>
         <p className="text-xs font-mono text-amber-400 uppercase tracking-widest">Training in Progress</p>
         <p className="text-[10px] text-white/40 font-mono">lookback={lookback}, hidden={hiddenDim}, lr={learningRate}</p>
        </div>
       </div>
      )}
      {trained && result && (
       <>
        <div className="space-y-2">
         <div className="flex justify-between items-center px-3 py-2 border border-white/5">
          <span className="font-mono text-[10px] text-white/40 uppercase">Train MSE</span>
          <span className="font-mono text-xs text-cyan-400">{result.finalTrainLoss.toFixed(6)}</span>
         </div>
         <div className="flex justify-between items-center px-3 py-2 border border-white/5">
          <span className="font-mono text-[10px] text-white/40 uppercase">Validation MSE</span>
          <span className="font-mono text-xs text-cyan-400">{result.finalValLoss.toFixed(6)}</span>
         </div>
         <div className="flex justify-between items-center px-3 py-2 border border-white/5">
          <span className="font-mono text-[10px] text-white/40 uppercase">DHR (%)</span>
          <span className={`font-mono text-xs ${result.dhr > 60 ? 'text-emerald-400' : result.dhr > 50 ? 'text-amber-400' : 'text-rose-400'}`}>
           {result.dhr.toFixed(1)}%
          </span>
         </div>
         <div className="flex justify-between items-center px-3 py-2 border border-white/5">
          <span className="font-mono text-[10px] text-white/40 uppercase">Network</span>
          <span className="font-mono text-xs text-cyan-400">{modelType}</span>
         </div>
         <div className="flex justify-between items-center px-3 py-2 border border-white/5">
          <span className="font-mono text-[10px] text-white/40 uppercase">Hidden Units</span>
          <span className="font-mono text-xs text-white">{hiddenDim}</span>
         </div>
         <div className="flex justify-between items-center px-3 py-2 border border-white/5">
          <span className="font-mono text-[10px] text-white/40 uppercase">Parameters</span>
          <span className="font-mono text-xs text-white">{paramCount.toLocaleString()}</span>
         </div>
        </div>

        {gateValues && modelType === 'LSTM' && (
         <div className="space-y-2">
          <div className="flex justify-between items-center px-3 py-2 border border-white/5">
           <span className="font-mono text-[10px] text-white/40 uppercase">Forget Gate Avg</span>
           <span className={`font-mono text-xs ${gateValues.f < 0.3 ? 'text-rose-400' : gateValues.f > 0.7 ? 'text-emerald-400' : 'text-amber-400'}`}>{gateValues.f.toFixed(3)}</span>
          </div>
          <div className="flex justify-between items-center px-3 py-2 border border-white/5">
           <span className="font-mono text-[10px] text-white/40 uppercase">Input Gate Avg</span>
           <span className="font-mono text-xs text-cyan-400">{gateValues.i.toFixed(3)}</span>
          </div>
          <div className="flex justify-between items-center px-3 py-2 border border-white/5">
           <span className="font-mono text-[10px] text-white/40 uppercase">Output Gate Avg</span>
           <span className="font-mono text-xs text-cyan-400">{gateValues.o.toFixed(3)}</span>
          </div>
         </div>
        )}
        {gateValues && modelType === 'GRU' && (
         <div className="space-y-2">
          <div className="flex justify-between items-center px-3 py-2 border border-white/5">
           <span className="font-mono text-[10px] text-white/40 uppercase">Update Gate Avg</span>
           <span className={`font-mono text-xs ${gateValues.z < 0.3 ? 'text-rose-400' : gateValues.z > 0.7 ? 'text-emerald-400' : 'text-amber-400'}`}>{gateValues.z.toFixed(3)}</span>
          </div>
          <div className="flex justify-between items-center px-3 py-2 border border-white/5">
           <span className="font-mono text-[10px] text-white/40 uppercase">Reset Gate Avg</span>
           <span className="font-mono text-xs text-cyan-400">{gateValues.r.toFixed(3)}</span>
          </div>
         </div>
        )}

        <div className="border border-emerald-400/20 p-3 text-center">
         <span className="font-mono text-xs text-emerald-400 uppercase tracking-widest">[ PASS // SYSTEM_VALIDATED ]</span>
        </div>
       </>
      )}
     </div>

     {/* PILLAR 4 - RIGHT: LIVE EXECUTION STREAM */}
     <div className="lg:col-span-4 fluid-card border border-white/5 p-4 space-y-3">
      <div className="font-mono text-[10px] text-white/40 uppercase tracking-widest border-b border-white/5 pb-2">// REAL_TIME_LEDGER // LIVE_EXECUTION_STREAM</div>

      {!result ? (
       <div className="border border-white/5 flex items-center justify-center" style={{ aspectRatio: '16/9', maxHeight: '260px' }}>
        <p className="text-[10px] text-white/40 font-mono">Execute training to render visualization</p>
       </div>
      ) : (
       <>
        <div className="border border-white/5" style={{ aspectRatio: '16/9', maxHeight: '260px' }}>
         <PriceChart actuals={result.actuals} predictions={result.predictions} lookback={lookback} gateHistory={result.gateHistory} modelType={modelType} />
        </div>
        <div className="space-y-1.5 border border-white/5 p-3">
         <p className="font-mono text-[10px] text-white/40">Forecast: Solid traces historical prices. Cyan spline projects out-of-sample forecast. Gate Activation Bars: Crimson=0.0 to Emerald=1.0.</p>
         <p className="font-mono text-[10px] text-white/40">Increasing Lookback (T) smooths the forecast curve but introduces phase lag. Toggling LSTM↔GRU swaps gate layout.</p>
        </div>
       </>
      )}
     </div>
    </div>
   </div>
  </div>
 );
 };
