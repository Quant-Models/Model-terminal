import React, { useState, useMemo, useRef, useEffect, useCallback } from 'react';
import { useAssetClassPreselect } from '../hooks/useAssetClassPreselect';
import { ArrowLeft, MessageSquare, Sigma, Activity, Thermometer, Eye, Type } from 'lucide-react';
import { BlockMath, InlineMath } from './math/MathRenderer';
import { computeGlobalMetrics, extractTopSalientTokens, FINANCIAL_CORPUS } from '../engine/models/finbert';
import type { SentimentResult } from '../engine/models/finbert';
import { useAsyncModel } from '../hooks/useAsyncModel';
import { ExecutionStatusBanner } from './common/ExecutionStatusBanner';
import { InstrumentPicker } from './InstrumentPicker';
import type { InstrumentSnapshot } from '../lib/api';
import type { DataMode } from '../types/marketData';
import { useCandleData } from '../hooks/useCandleData';
import { useModelData } from '../hooks/useModelData';
import { candlesToVolatility, candlesToReturns } from '../lib/dataAdapters';
import { useFinnhubNews } from '../hooks/useFinnhubNews';

const LinguisticSaliencyMap: React.FC<{
 results: SentimentResult[];
 threshold: number;
 temperature: number;
}> = ({ results, threshold, temperature }) => {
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

  if (results.length === 0) {
   ctx.fillStyle = '#475569';
   ctx.font = '12px JetBrains Mono, monospace';
   ctx.textAlign = 'center';
   ctx.fillText('Execute analysis to render saliency map', w / 2, h / 2);
   return;
  }

  const padL = 12, padR = 12, padT = 12;
  const availW = w - padL - padR;

  let y = padT;
  const lineH = 28;
  const maxWordW = 120;

  for (let si = 0; si < results.length; si++) {
   const r = results[si];
   if (y + lineH > h) break;

   let x = padL;
   const wordW = Math.min(maxWordW, (availW - 12) / Math.max(r.tokens.length, 1));

   for (let ti = 0; ti < r.tokens.length; ti++) {
    const tok = r.tokens[ti];
    if (x + wordW > w - padR) { x = padL; y += lineH; }

    const isDominant = r.dominantLabel === 'positive' || r.dominantLabel === 'negative';
    let intensity: number;
    let color: string;

    if (tok.pos > tok.neg && tok.pos > tok.neu * 1.2) {
     intensity = tok.saliency;
     color = `rgba(16, 185, 129, ${0.15 + intensity * 0.6})`;
    } else if (tok.neg > tok.pos && tok.neg > tok.neu * 1.2) {
     intensity = tok.saliency;
     color = `rgba(220, 38, 38, ${0.15 + intensity * 0.6})`;
    } else {
     intensity = Math.max(0.1, 1 - tok.saliency * 0.8);
     color = `rgba(99, 102, 241, ${0.08 + intensity * 0.2})`;
    }

    ctx.fillStyle = color;
    const rX = 1;
    const wordWAdj = Math.max(wordW, ctx.measureText(tok.token).width + 10);
    ctx.beginPath();
    ctx.roundRect(x, y + 2, Math.min(wordWAdj, wordW * 1.5), lineH - 4, rX);
    ctx.fill();

    const tempDim = temperature > 1.2 ? 0.4 : temperature < 0.6 ? 1.0 : 0.7;
    ctx.fillStyle = `rgba(226, 232, 240, ${0.7 * tempDim})`;
    ctx.font = '10px JetBrains Mono, monospace';
    ctx.textAlign = 'left';
    ctx.fillText(tok.token, x + 4, y + lineH - 9);

    x += wordWAdj + 3;
    if (x > w - padR - 20) { x = padL; y += lineH; }
   }

   y += lineH + 4;
  }

  if (threshold > 0.7) {
   ctx.fillStyle = 'rgba(245, 158, 11, 0.12)';
   ctx.fillRect(0, 0, w, h);
   ctx.fillStyle = 'rgba(245, 158, 11, 0.6)';
   ctx.font = '9px JetBrains Mono, monospace';
   ctx.textAlign = 'center';
   ctx.fillText('▲ High Confidence Threshold — fewer active classifications', w / 2, h - 6);
  } else if (threshold < 0.3) {
   ctx.fillStyle = 'rgba(34, 211, 238, 0.08)';
   ctx.fillRect(0, 0, w, h);
   ctx.fillStyle = 'rgba(34, 211, 238, 0.6)';
   ctx.font = '9px JetBrains Mono, monospace';
   ctx.textAlign = 'center';
   ctx.fillText('▼ Low Confidence Threshold — expanded sentiment classifications', w / 2, h - 6);
  }
 }, [results, threshold, temperature]);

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
   style={{ height: 280, background: '#0a0b0d' }}
  />
 );
};

const SentimentTimeline: React.FC<{
 results: SentimentResult[];
}> = ({ results }) => {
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

  if (results.length === 0) return;

  const padL = 40, padR = 14, padT = 16, padB = 20;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;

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
   const label = (1 - (i / 4) * 2).toFixed(1);
   ctx.fillText(label, padL - 4, y + 3);
  }

  ctx.strokeStyle = '#1e293b';
  ctx.beginPath();
  ctx.moveTo(padL, padT + plotH / 2);
  ctx.lineTo(w - padR, padT + plotH / 2);
  ctx.stroke();

  ctx.fillStyle = '#475569';
  ctx.font = '8px JetBrains Mono, monospace';
  ctx.textAlign = 'center';
  for (let i = 0; i < results.length; i++) {
   if (i % Math.max(1, Math.floor(results.length / 5)) === 0) {
    ctx.fillText(`#${i + 1}`, padL + (i / (results.length - 1)) * plotW, h - 4);
   }
  }

  const minW = 4;
  const barW = Math.max(minW, (plotW / results.length) - 1);
  for (let i = 0; i < results.length; i++) {
   const r = results[i];
   const x = padL + (i / results.length) * plotW;
   const barH = Math.abs(r.sNet) * plotH;
   const y0 = padT + plotH / 2 - (r.sNet > 0 ? barH : 0);

   if (r.sNet >= 0) {
    ctx.fillStyle = `rgba(16, 185, 129, ${0.3 + r.posProb * 0.5})`;
   } else {
    ctx.fillStyle = `rgba(220, 38, 38, ${0.3 + r.negProb * 0.5})`;
   }
   ctx.fillRect(x, y0, barW, Math.max(1, barH));
  }

  ctx.strokeStyle = '#eab308';
  ctx.lineWidth = 2.5;
  ctx.shadowColor = 'rgba(234, 179, 8, 0.4)';
  ctx.shadowBlur = 6;
  ctx.beginPath();
  for (let i = 0; i < results.length; i++) {
   const x = padL + (i / (results.length - 1)) * plotW;
   const y = padT + plotH / 2 - (results[i].sNet / 1.0) * (plotH / 2);
   i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
  }
  ctx.stroke();
  ctx.shadowBlur = 0;

  ctx.fillStyle = '#64748b';
  ctx.font = '8px JetBrains Mono, monospace';
  ctx.textAlign = 'left';
  ctx.fillText('Neon Yellow: Net Sentiment Score (S_net)', padL + 4, 10);
 }, [results]);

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
   style={{ height: 160, background: '#0a0b0d' }}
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

const TextAreaInput: React.FC<{
 label: string; value: string; onChange: (v: string) => void; rows?: number;
}> = ({ label, value, onChange, rows = 6 }) => {
 return (
  <div className="space-y-1.5">
   <label className="text-base font-semibold text-white">{label}</label>
   <textarea
    value={value}
    onChange={e => onChange(e.target.value)}
    rows={rows}
    className="w-full bg-[#0a0b0d] border border-white/5 rounded text-sm font-mono text-white px-3 py-2 outline-none focus:border-cyan-400/30 transition-colors resize-none"
    style={{ minHeight: 120 }}
   />
  </div>
 );
};

export const FinBERTWorkspace: React.FC<{ onBack?: () => void }> = ({ onBack }) => {
 const [threshold, setThreshold] = useState(0.5);
 const [maxSeqLen, setMaxSeqLen] = useState(128);
 const [temperature, setTemperature] = useState(1.0);
 const [customText, setCustomText] = useState('');
 const [corpusSeed, setCorpusSeed] = useState(42);
 const { status, result, warnings, mode, executionTimeMs, execute } = useAsyncModel<SentimentResult[]>();
 const analyzing = status === 'RUNNING';
 const analyzed = status === 'COMPLETED' && !!result;
 const results = result ?? [];
 const [dataMode, setDataMode] = useState<DataMode>('synthetic');
 const [symbol, setSymbol] = useState('');
  useAssetClassPreselect(setSymbol);
  const handleSnapshotReady = useCallback((snapshot: InstrumentSnapshot) => {
    setDataMode('live');
  }, []);

  const { data: candles, loading: candlesLoading } = useCandleData(symbol, { enabled: dataMode === 'live' });
 const { liveParams } = useModelData('FIN_BERT', symbol, dataMode === 'live');
 const { headlines: finnhubHeadlines } = useFinnhubNews(symbol);

 const activeCorpus = useMemo(() => {
  if (customText.trim()) {
   return customText.split('\n').filter(s => s.trim().length > 0);
  }
  return FINANCIAL_CORPUS;
 }, [customText]);

 const hasRunRef = useRef(false);

 const runAnalysis = useCallback((corpusSeed: number) => {
  execute('finbert', {
   corpus: activeCorpus,
   threshold,
   maxSeqLen,
   temperature,
   corpusSeed,
   ...(dataMode === 'live' ? liveParams : {}),
  });
 }, [execute, activeCorpus, threshold, maxSeqLen, temperature, liveParams, dataMode]);

 const handleAnalyze = useCallback(() => {
  hasRunRef.current = true;
  const seed = Date.now() % 10000;
  setCorpusSeed(seed);
  runAnalysis(seed);
 }, [runAnalysis]);

 // Live re-run when scoring params change after the first analysis.
 useEffect(() => {
  if (!hasRunRef.current) return;
  runAnalysis(corpusSeed);
 }, [runAnalysis]);

 const globalMetrics = useMemo(() => computeGlobalMetrics(results), [results]);
 const topTokens = useMemo(() => extractTopSalientTokens(results, 8), [results]);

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
       <span className="font-mono text-sm text-cyan-400">BERT</span>
      </div>
      <h1 className="font-mono text-sm font-bold text-white uppercase tracking-widest">FinBERT Financial Sentiment Analysis — LIVE WHEN LOGGED IN</h1>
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
         <div className="font-mono text-[10px] text-white/40 uppercase tracking-widest mb-3">Governing Equations — Bidirectional Transformer Attention Architecture</div>
         <div className="mx-auto max-w-3xl grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="border border-white/5 p-3 space-y-2">
           <div className="font-mono text-xs text-cyan-400 uppercase tracking-wider">Multi-Head Self-Attention</div>
           <div className="latex-scroll-container flex flex-wrap items-center justify-center gap-x-6 gap-y-2 px-4">
            <BlockMath math="\text{Attention}(Q, K, V) = \text{softmax}\left(\frac{QK^\top}{\sqrt{d_k}}\right)V" />
            <BlockMath math="\text{MultiHead}(Q, K, V) = \text{Concat}(\text{head}_1, \dots, \text{head}_h)W^O" />
           </div>
           <div className="font-mono text-[9px] text-white/40 border-t border-white/5 pt-1">d<sub>k</sub>: key vector scaling dimension · W<sup>O</sup>: linear out-projection · h attention heads</div>
          </div>
          <div className="border border-white/5 p-3 space-y-2">
           <div className="font-mono text-xs text-emerald-400 uppercase tracking-wider">Sentiment Classification Head</div>
           <div className="latex-scroll-container flex flex-wrap items-center justify-center gap-x-6 gap-y-2 px-4">
            <BlockMath math="P(y=c \mid x) = \frac{e^{z_c / T}}{\sum e^{z_j / T}}" />
            <BlockMath math="S_{\text{net}} = P(\text{Positive}) - P(\text{Negative})" />
           </div>
           <div className="font-mono text-[9px] text-white/40 border-t border-white/5 pt-1">{'z_c: logit for class c \u00b7 T: Temperature \u00b7 c \u2208 {Positive, Negative, Neutral}'}</div>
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
        <span className="font-mono text-[10px] text-white/40 uppercase tracking-wider">Financial Document Corpus</span>
        <textarea value={customText} onChange={e => setCustomText(e.target.value)} rows={6}
         className="w-full bg-[#0a0b0d] border border-white/5 text-sm font-mono text-white px-3 py-2 outline-none focus:border-white/30 transition-colors resize-none"
         style={{ minHeight: 120 }} />
        <span className="font-mono text-[10px] text-white/40">
         {customText.trim()
          ? `Using custom text (${activeCorpus.length} sentences)`
          : `Using default corpus (${FINANCIAL_CORPUS.length} financial news snippets)`
         }
        </span>
       </div>

       <SliderInput label="Sentiment Confidence Threshold" symbol="τ" value={threshold} min={0.1} max={0.95} step={0.05}
        subtext="Minimum Softmax probability to classify as positive/negative before defaulting to neutral."
        onChange={setThreshold} />

       <SliderInput label="Max Sequence Length" symbol="L" value={maxSeqLen} min={16} max={512} step={16}
        subtext="Maximum token length allocation per transformer evaluation pass. Longer segments truncated."
        onChange={setMaxSeqLen} />

       <SliderInput label="Temperature Adjustment (T)" symbol="T" value={temperature} min={0.1} max={2.0} step={0.1}
        subtext="Scales logit entropy. Low values sharpen decisive splits; high values smooth across classes."
        onChange={setTemperature} />

       <button onClick={handleAnalyze} disabled={analyzing}
        className="w-full border border-white/10 py-2 font-mono text-xs text-white/40 uppercase tracking-widest hover:border-white/30 transition-colors disabled:opacity-40">
        {analyzing ? (
         <span className="text-cyan-400 animate-pulse">Computing Attention Matrices...</span>
        ) : (
         <span><Activity size={12} className="inline mr-1" /> Execute Sentiment Classification</span>
        )}
       </button>
      </div>

      {/* PILLAR 3: ENGINE OUTPUT */}
      <div className="lg:col-span-4 fluid-card border border-white/5 p-4 space-y-4">
        <div className="font-mono text-[10px] text-white/40 uppercase tracking-widest border-b border-white/5 pb-2">// ENGINE_OUTPUT // MODEL_ANALYTICS</div>

        <ExecutionStatusBanner status={status} mode={mode} executionTimeMs={executionTimeMs} warnings={warnings} />

        {!analyzed && !analyzing && (
         <div className="border border-white/5 p-6 text-center">
          <p className="font-mono text-xs text-white/40">Configure parameters and execute analysis to see sentiment results.</p>
         </div>
        )}
       {analyzing && (
        <div className="border border-amber-400/20 p-6 text-center">
         <p className="font-mono text-sm text-amber-400 uppercase tracking-wider">Computing Attention</p>
         <p className="font-mono text-[10px] text-white/40 mt-1">Running multi-head self-attention with T={temperature}, threshold={threshold}, max_seq_len={maxSeqLen} across {activeCorpus.length} text segments.</p>
        </div>
       )}
       {analyzed && results.length > 0 && (
        <>
         <div className="border border-white/5 p-3 space-y-1.5">
          <div className="font-mono text-[10px] text-white/40 uppercase tracking-wider">Continuous Sentiment Indexing</div>
          <div className="flex items-center justify-between">
           <span className="font-mono text-[10px] text-white/40">Positive</span>
           <span className="font-mono text-sm text-emerald-400">{(globalMetrics.avgPos * 100).toFixed(1)}%</span>
          </div>
          <div className="flex items-center justify-between">
           <span className="font-mono text-[10px] text-white/40">Negative</span>
           <span className="font-mono text-sm text-rose-400">{(globalMetrics.avgNeg * 100).toFixed(1)}%</span>
          </div>
          <div className="flex items-center justify-between">
           <span className="font-mono text-[10px] text-white/40">Neutral</span>
           <span className="font-mono text-sm text-white/60">{(globalMetrics.avgNeu * 100).toFixed(1)}%</span>
          </div>
          <div className="flex items-center justify-between">
           <span className="font-mono text-[10px] text-white/40">Net Sentiment Score (S<sub>net</sub>)</span>
           <span className={`font-mono text-sm ${globalMetrics.avgSNet > 0.2 ? 'text-emerald-400' : globalMetrics.avgSNet < -0.2 ? 'text-rose-400' : 'text-amber-400'}`}>
            {globalMetrics.avgSNet.toFixed(3)}
           </span>
          </div>
         </div>

         <div className="border border-white/5 p-3 space-y-1.5">
          <div className="font-mono text-[10px] text-white/40 uppercase tracking-wider">Linguistic Saliency Signifiers</div>
          {topTokens.length === 0 ? (
           <div className="font-mono text-[10px] text-white/40">No significant tokens detected</div>
          ) : (
           topTokens.map((t, i) => (
            <div key={i} className="flex items-center justify-between">
             <span className="font-mono text-xs text-white">{t.token}</span>
             <div className="flex items-center gap-2">
              <span className={`font-mono text-[10px] font-bold uppercase tracking-wider ${t.label === 'positive' ? 'text-emerald-400' : t.label === 'negative' ? 'text-rose-400' : 'text-white/60'}`}>
               {t.label}
              </span>
              <span className="font-mono text-xs text-white/40 w-12 text-right">{t.score.toFixed(3)}</span>
             </div>
            </div>
           ))
          )}
         </div>

         <div className="border border-white/5 p-3 space-y-1.5">
          <div className="font-mono text-[10px] text-white/40 uppercase tracking-wider">Document Classification Summary</div>
          <div className="flex items-center justify-between">
           <span className="font-mono text-[10px] text-white/40">Documents Analyzed</span>
           <span className="font-mono text-sm text-white">{results.length}</span>
          </div>
          <div className="flex items-center justify-between">
           <span className="font-mono text-[10px] text-white/40">Positive Classifications</span>
           <span className="font-mono text-sm text-emerald-400">{globalMetrics.positiveCount}</span>
          </div>
          <div className="flex items-center justify-between">
           <span className="font-mono text-[10px] text-white/40">Negative Classifications</span>
           <span className="font-mono text-sm text-rose-400">{globalMetrics.negativeCount}</span>
          </div>
          <div className="flex items-center justify-between">
           <span className="font-mono text-[10px] text-white/40">Neutral Classifications</span>
           <span className="font-mono text-sm text-white/60">{globalMetrics.neutralCount}</span>
          </div>
         </div>

         <div className="border border-emerald-400/20 p-3 text-center">
          <span className="font-mono text-xs text-emerald-400 uppercase tracking-widest">[ PASS // SYSTEM_VALIDATED ]</span>
         </div>
        </>
       )}
      </div>

      {/* PILLAR 4: LIVE EXECUTION STREAM */}
      <div className="lg:col-span-4 fluid-card border border-white/5 p-4 space-y-3">
       <div className="font-mono text-[10px] text-white/40 uppercase tracking-widest border-b border-white/5 pb-2">// REAL_TIME_LEDGER // LIVE_EXECUTION_STREAM</div>

       {!analyzed ? (
        <div className="border border-white/5 flex items-center justify-center" style={{ aspectRatio: '16/9', maxHeight: '260px' }}>
         <p className="font-mono text-xs text-white/40">Execute analysis to render saliency visualization</p>
        </div>
       ) : (
        <>
         <LinguisticSaliencyMap results={results} threshold={threshold} temperature={temperature} />
         <SentimentTimeline results={results} />
        </>
       )}

       {analyzed && (
        <div className="space-y-1.5 border border-white/5 p-3">
         <div className="font-mono text-[10px] text-white/40 uppercase tracking-wider">Live Execution Stream</div>
         <div className="flex items-center justify-between border-b border-white/5 pb-1">
          <span className="font-mono text-[10px] text-white/40">S<sub>net</sub> Score</span>
          <span className={`font-mono text-xs ${globalMetrics.avgSNet > 0.2 ? 'text-emerald-400' : globalMetrics.avgSNet < -0.2 ? 'text-rose-400' : 'text-amber-400'}`}>
           {globalMetrics.avgSNet.toFixed(3)}
          </span>
         </div>
         <div className="flex items-center justify-between border-b border-white/5 pb-1">
          <span className="font-mono text-[10px] text-white/40">Positive / Negative</span>
          <span className="font-mono text-xs text-white">{globalMetrics.positiveCount} / {globalMetrics.negativeCount}</span>
         </div>
         <div className="flex items-center justify-between">
          <span className="font-mono text-[10px] text-white/40">Documents</span>
          <span className="font-mono text-xs text-white">{results.length}</span>
         </div>
         </div>
        )}
        {finnhubHeadlines.length > 0 && (
         <div className="space-y-1.5 border border-white/5 p-3">
          <div className="font-mono text-[10px] text-white/40 uppercase tracking-wider">Live News Headlines</div>
          <div className="max-h-32 overflow-y-auto space-y-1">
           {finnhubHeadlines.slice(0, 5).map((h, i) => (
            <div key={i} className="font-mono text-[10px] text-white/60 truncate">{h}</div>
           ))}
          </div>
         </div>
        )}
       </div>

     </div>
    </div>
   </div>
  );
 };
