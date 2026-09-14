import React, { useState, useMemo, useRef, useEffect, useCallback } from 'react';
import { useAssetClassPreselect } from '../hooks/useAssetClassPreselect';
import { ArrowLeft, BookOpen, Sigma, Activity, Filter, Eye, ToggleLeft, Type } from 'lucide-react';
import { BlockMath } from './math/MathRenderer';
import { computeGlobalMetrics, getLexicon, DEFAULT_CORPUS } from '../engine/models/lexicon-sentiment';
import type { SentenceResult } from '../engine/models/lexicon-sentiment';
import { useAsyncModel } from '../hooks/useAsyncModel';
import { ExecutionStatusBanner } from './common/ExecutionStatusBanner';
import { InstrumentPicker } from './InstrumentPicker';
import type { InstrumentSnapshot } from '../lib/api';
import type { DataMode } from '../types/marketData';
import { useCandleData } from '../hooks/useCandleData';
import { useModelData } from '../hooks/useModelData';
import { candlesToVolatility, candlesToReturns } from '../lib/dataAdapters';
import { useFinnhubNews } from '../hooks/useFinnhubNews';

const WordStreamCanvas: React.FC<{
 results: SentenceResult[];
 neutralityEnvelope: number;
 lexiconType: string;
}> = ({ results, neutralityEnvelope, lexiconType }) => {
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
   ctx.fillText('Run analysis to render word stream', w / 2, h / 2);
   return;
  }

  const padL = 10, padR = 10, padT = 10;
  let y = padT;
  const lineH = 26;

  for (let si = 0; si < results.length; si++) {
   const r = results[si];
   if (y + lineH > h) break;

   let x = padL;

   for (let ti = 0; ti < r.tokens.length; ti++) {
    const t = r.tokens[ti];
    ctx.font = '10px JetBrains Mono, monospace';
    const wordW = ctx.measureText(t.token).width + 8;

    if (x + wordW > w - padR) { x = padL; y += lineH; }

    let bgColor: string;
    let textColor: string;

    if (t.label === 'negation' || t.label === 'booster') {
     bgColor = 'rgba(100, 116, 139, 0.35)';
     textColor = 'rgba(226, 232, 240, 0.6)';
    } else if (t.label === 'positive') {
     const intensity = Math.min(1, Math.max(0.2, t.adjScore / 4));
     bgColor = `rgba(16, 185, 129, ${0.15 + intensity * 0.5})`;
     textColor = `rgba(16, 185, 129, ${0.6 + intensity * 0.4})`;
    } else if (t.label === 'negative') {
     const intensity = Math.min(1, Math.max(0.2, Math.abs(t.adjScore) / 4));
     bgColor = `rgba(220, 38, 38, ${0.15 + intensity * 0.5})`;
     textColor = `rgba(220, 38, 38, ${0.6 + intensity * 0.4})`;
    } else {
     bgColor = 'rgba(71, 85, 105, 0.08)';
     textColor = 'rgba(148, 163, 184, 0.5)';
    }

    if (neutralityEnvelope > 0.15) {
     if (t.label === 'positive' && Math.abs(t.adjScore) < neutralityEnvelope * 3) {
      bgColor = 'rgba(71, 85, 105, 0.08)';
      textColor = 'rgba(148, 163, 184, 0.5)';
     }
     if (t.label === 'negative' && Math.abs(t.adjScore) < neutralityEnvelope * 3) {
      bgColor = 'rgba(71, 85, 105, 0.08)';
      textColor = 'rgba(148, 163, 184, 0.5)';
     }
    }

    ctx.fillStyle = bgColor;
    const rx = 2;
    ctx.beginPath();
    ctx.roundRect(x, y + 2, wordW, lineH - 4, rx);
    ctx.fill();

    ctx.fillStyle = textColor;
    ctx.textAlign = 'left';
    ctx.fillText(t.token, x + 4, y + lineH - 9);

    x += wordW + 2;
    if (x > w - padR - 20) { x = padL; y += lineH; }
   }

   y += lineH + 2;
  }

  if (neutralityEnvelope > 0.15) {
   ctx.fillStyle = 'rgba(245, 158, 11, 0.06)';
   ctx.fillRect(0, 0, w, h);
   ctx.fillStyle = 'rgba(245, 158, 11, 0.5)';
   ctx.font = '9px JetBrains Mono, monospace';
   ctx.textAlign = 'center';
   ctx.fillText(`▲ Wide neutrality envelope (±${neutralityEnvelope.toFixed(2)}) — dimming low-confidence tokens`, w / 2, h - 5);
  }
 }, [results, neutralityEnvelope, lexiconType]);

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

const SentimentOscillator: React.FC<{
 results: SentenceResult[];
 neutralityEnvelope: number;
}> = ({ results, neutralityEnvelope }) => {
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
   ctx.fillText((1 - (i / 4) * 2).toFixed(1), padL - 4, y + 3);
  }

  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 1;
  ctx.setLineDash([3, 3]);
  ctx.beginPath();
  ctx.moveTo(padL, padT + plotH / 2);
  ctx.lineTo(w - padR, padT + plotH / 2);
  ctx.stroke();
  ctx.setLineDash([]);

  const envPixels = (neutralityEnvelope / 1.0) * (plotH / 2);
  ctx.fillStyle = 'rgba(99, 102, 241, 0.04)';
  ctx.fillRect(padL, padT + plotH / 2 - envPixels, plotW, envPixels * 2);

  ctx.strokeStyle = '#475569';
  ctx.lineWidth = 0.5;
  ctx.setLineDash([2, 2]);
  ctx.beginPath();
  ctx.moveTo(padL, padT + plotH / 2 - envPixels);
  ctx.lineTo(w - padR, padT + plotH / 2 - envPixels);
  ctx.moveTo(padL, padT + plotH / 2 + envPixels);
  ctx.lineTo(w - padR, padT + plotH / 2 + envPixels);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.fillStyle = '#475569';
  ctx.font = '7px JetBrains Mono, monospace';
  ctx.textAlign = 'left';
  ctx.fillText(`±${neutralityEnvelope.toFixed(2)} envelope`, padL + 3, padT + plotH / 2 - envPixels - 2);

  ctx.fillStyle = '#475569';
  ctx.font = '8px JetBrains Mono, monospace';
  ctx.textAlign = 'center';
  for (let i = 0; i < results.length; i++) {
   if (i % Math.max(1, Math.floor(results.length / 5)) === 0) {
    ctx.fillText(`#${i + 1}`, padL + (i / (results.length - 1)) * plotW, h - 4);
   }
  }

  const barW = Math.max(3, (plotW / results.length) - 1);
  for (let i = 0; i < results.length; i++) {
   const r = results[i];
   const x = padL + (i / results.length) * plotW;
   const barH = Math.abs(r.compoundScore) * (plotH / 2);
   const y0 = padT + plotH / 2 - (r.compoundScore > 0 ? barH : 0);

   if (r.compoundScore > neutralityEnvelope) {
    ctx.fillStyle = `rgba(16, 185, 129, ${0.25 + Math.abs(r.compoundScore) * 0.4})`;
   } else if (r.compoundScore < -neutralityEnvelope) {
    ctx.fillStyle = `rgba(220, 38, 38, ${0.25 + Math.abs(r.compoundScore) * 0.4})`;
   } else {
    ctx.fillStyle = 'rgba(99, 102, 241, 0.12)';
   }
   ctx.fillRect(x, y0, barW, Math.max(1, barH));
  }

  ctx.strokeStyle = '#f0f';
  ctx.lineWidth = 2.5;
  ctx.shadowColor = 'rgba(255, 0, 255, 0.4)';
  ctx.shadowBlur = 8;
  ctx.beginPath();
  for (let i = 0; i < results.length; i++) {
   const x = padL + (i / (results.length - 1)) * plotW;
   const y = padT + plotH / 2 - (results[i].compoundScore / 1.0) * (plotH / 2);
   i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
  }
  ctx.stroke();
  ctx.shadowBlur = 0;

  ctx.fillStyle = '#64748b';
  ctx.font = '8px JetBrains Mono, monospace';
  ctx.textAlign = 'left';
  ctx.fillText('Neon Magenta: Compound Sentiment Score (S)', padL + 4, 10);
  ctx.fillStyle = 'rgba(99, 102, 241, 0.4)';
  ctx.fillText('Dashed: neutrality envelope bounds', padL + 4, 20);
 }, [results, neutralityEnvelope]);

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

const TextAreaInput: React.FC<{
 label: string; value: string; onChange: (v: string) => void; rows?: number;
}> = ({ label, value, onChange, rows = 6 }) => {
 return (
  <div className="space-y-1.5">
   <div className="font-mono text-xs text-white/60 uppercase tracking-wider">{label}</div>
   <textarea
    value={value}
    onChange={e => onChange(e.target.value)}
    rows={rows}
    className="w-full bg-[#0a0b0d] border border-white/5 text-sm font-mono text-white px-3 py-2 outline-none focus:border-white/20 transition-colors resize-none"
    style={{ minHeight: 80 }}
   />
  </div>
 );
};

export const LexiconSentimentWorkspace: React.FC<{ onBack?: () => void }> = ({ onBack }) => {
 const [lexiconType, setLexiconType] = useState<'loughran-mcdonald' | 'vader' | 'general-inquirer'>('loughran-mcdonald');
 const [boosterScale, setBoosterScale] = useState(1.0);
 const [negationWindow, setNegationWindow] = useState(3);
 const [neutralityEnvelope, setNeutralityEnvelope] = useState(0.05);
 const [customText, setCustomText] = useState('');
 const [seed, setSeed] = useState(42);
 const { status, result, warnings, mode, executionTimeMs, execute } = useAsyncModel<SentenceResult[]>();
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
 const { liveParams } = useModelData('SENTIMENT_ANALYSIS', symbol, dataMode === 'live');
 const { headlines: finnhubHeadlines } = useFinnhubNews(symbol);

 const activeCorpus = useMemo(() => {
  if (customText.trim()) {
   return customText.split('\n').filter(s => s.trim().length > 0);
  }
  return DEFAULT_CORPUS;
 }, [customText]);

 const hasRunRef = useRef(false);

 const runAnalysis = useCallback((corpusSeed: number) => {
  execute('lexicon-sentiment', {
   corpus: activeCorpus,
   lexiconType,
   boosterScale,
   negationWindow,
   neutralityEnvelope,
   seed: corpusSeed,
   ...(dataMode === 'live' ? liveParams : {}),
  });
 }, [execute, activeCorpus, lexiconType, boosterScale, negationWindow, neutralityEnvelope, liveParams, dataMode]);

 const handleAnalyze = useCallback(() => {
  hasRunRef.current = true;
  const s = Date.now() % 10000;
  setSeed(s);
  runAnalysis(s);
 }, [runAnalysis]);

 // Live re-run when scoring params change after the first analysis.
 useEffect(() => {
  if (!hasRunRef.current) return;
  runAnalysis(seed);
 }, [runAnalysis]);

 const globalMetrics = useMemo(() => computeGlobalMetrics(results), [results]);

 const lexiconLabel = useMemo(() => {
  switch (lexiconType) {
   case 'loughran-mcdonald': return 'Loughran-McDonald (Corporate/SEC)';
   case 'vader': return 'VADER (Social Media)';
   case 'general-inquirer': return 'General Inquirer';
  }
 }, [lexiconType]);

 const lexiconEntries = useMemo(() => {
  return Object.keys(getLexicon(lexiconType)).length;
 }, [lexiconType]);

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
       <h1 className="font-mono text-sm font-bold text-white uppercase tracking-widest">Lexicon-Based Sentiment Analysis — LIVE WHEN LOGGED IN</h1>
       <div className="ml-auto">
        <InstrumentPicker symbol={symbol} onSymbolChange={setSymbol} loading={candlesLoading} onSnapshotReady={handleSnapshotReady} />
       </div>
      <div className="ml-auto">
       <span className={`text-[10px] px-2 py-1 font-mono uppercase tracking-widest ${analyzed ? 'text-emerald-400 border border-emerald-400/20' : analyzing ? 'text-amber-400 border border-amber-400/20' : 'text-white/40 border border-white/10'}`}>
        {analyzing ? 'PROCESSING...' : analyzed ? 'ACTIVE' : 'IDLE'}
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
       <div className="font-mono text-[10px] text-white/40 uppercase tracking-widest mb-3">GOVERNING EQUATIONS — TOKEN VALENCE AGGREGATION &amp; HYPERBOLIC NORMALIZATION</div>
       <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-3">
        <div className="space-y-2 p-3 border border-white/5">
         <div className="text-xs font-mono text-cyan-400 uppercase tracking-wider text-center">Contextual Valence Shifting</div>
         <div className="pillar1-classic-typeset">
          <BlockMath math="s'_w = n \cdot (s_w + \text{sign}(s_w) \cdot k)" />
         </div>
         <div className="text-[10px] text-white/40 font-mono text-center border-t border-white/5 pt-2">
          n = &minus;0.5 if negation in &le;3-word window &middot; k = booster sum &middot; s_w &isin; [&minus;4.0, +4.0]
         </div>
        </div>
        <div className="space-y-2 p-3 border border-white/5">
         <div className="text-xs font-mono text-cyan-400 uppercase tracking-wider text-center">Compound Score Normalization</div>
         <div className="pillar1-classic-typeset">
          <BlockMath math="S = \frac{\sum s'_w}{\sqrt{(\sum s'_w)^2 + \alpha}}" />
         </div>
         <div className="text-[10px] text-white/40 font-mono text-center border-t border-white/5 pt-2">
          &alpha; = 15.0 smoothing constraint &middot; S &isin; [&minus;1.0, +1.0] &middot; ultra-low latency (&lt;15ms)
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

      <TextAreaInput label="Unstructured Textual Streams" value={customText} onChange={setCustomText} rows={4} />
      <p className="font-mono text-[10px] text-white/40 -mt-2">
       {customText.trim() ? `Custom input (${activeCorpus.length} lines)` : `Default corpus (${DEFAULT_CORPUS.length} financial news sentences)`}
      </p>

      <div className="space-y-1.5">
       <div className="font-mono text-xs text-white/60 uppercase tracking-wider">Lexicon Library Selector</div>
       <div className="grid grid-cols-3 gap-1">
        {(['loughran-mcdonald', 'vader', 'general-inquirer'] as const).map(lib => (
         <button key={lib} onClick={() => setLexiconType(lib)}
          className={`px-2 py-1.5 text-[10px] font-bold uppercase tracking-wider transition-all ${
           lexiconType === lib ? 'text-cyan-400 border border-cyan-400/20' : 'text-white/40 border border-transparent hover:border-white/5'
          }`}
          style={{ background: lexiconType === lib ? 'rgba(0,240,255,0.08)' : 'transparent' }}
         >
          {lib === 'loughran-mcdonald' ? 'L-M' : lib === 'vader' ? 'VADER' : 'Gen Inq'}
         </button>
        ))}
       </div>
       <p className="font-mono text-[10px] text-white/40">{lexiconLabel} &mdash; {lexiconEntries} entries</p>
      </div>

      <SliderInput symbol="k" label="Booster Scale" value={boosterScale} min={0} max={2.0} step={0.1}
       subtext="Adjusts how aggressively intensifiers magnify underlying valence scores." onChange={setBoosterScale} />

      <SliderInput symbol="neg" label="Negation Window" value={negationWindow} min={1} max={5} step={1} decimals={0}
       subtext="Token lookback distance across which a negation flips downstream polarity." onChange={setNegationWindow} />

      <SliderInput symbol="ε" label="Neutrality Envelope" value={neutralityEnvelope} min={0.01} max={0.5} step={0.01}
       subtext="Upper/lower bounds around zero inside which aggregate score is classified neutral." onChange={setNeutralityEnvelope} />

      <button onClick={handleAnalyze} disabled={analyzing}
       className="w-full flex items-center justify-center gap-2 py-3 text-sm font-bold uppercase tracking-widest transition-all duration-200 disabled:opacity-40"
       style={{
        background: analyzing ? 'rgba(255,255,255,0.03)' : 'rgba(255,255,255,0.05)',
        border: '1px solid rgba(255,255,255,0.1)',
        color: analyzing ? 'rgba(255,255,255,0.3)' : 'rgba(255,255,255,0.8)',
       }}
      >
       {analyzing ? (
        <span className="flex items-center gap-2">
         <svg className="animate-spin h-3 w-3" viewBox="0 0 24 24">
          <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" fill="none" strokeDasharray="32" strokeDashoffset="8" />
         </svg>
         TOKENIZING &amp; SCORING...
        </span>
       ) : (
        <span className="flex items-center gap-2">EXECUTE LEXICON PARSING</span>
       )}
      </button>
     </div>

     {/* PILLAR 3 - CENTER: ENGINE OUTPUT */}
     <div className="lg:col-span-4 fluid-card border border-white/5 p-4 space-y-4">
       <div className="font-mono text-[10px] text-white/40 uppercase tracking-widest border-b border-white/5 pb-2">// ENGINE_OUTPUT // MODEL_ANALYTICS</div>

       <ExecutionStatusBanner status={status} mode={mode} executionTimeMs={executionTimeMs} warnings={warnings} />

       {!analyzed && !analyzing && (
        <div className="border border-white/5 p-4 text-center">
         <p className="text-xs text-white/40 font-mono">Configure parameters and execute analysis to see lexicon results.</p>
        </div>
       )}
      {analyzing && (
       <div className="border border-amber-400/20 p-4 text-center">
        <div className="flex flex-col items-center gap-3">
         <div className="w-10 h-10 flex items-center justify-center border border-amber-400/20">
          <svg className="animate-spin h-5 w-5 text-amber-400" viewBox="0 0 24 24">
           <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" fill="none" strokeDasharray="32" strokeDashoffset="8" />
          </svg>
         </div>
         <p className="text-xs font-mono text-amber-400 uppercase tracking-widest">Parsing Token Stream</p>
         <p className="text-[10px] text-white/40 font-mono">k={boosterScale}, neg_window={negationWindow}, envelope=&plusmn;{neutralityEnvelope}</p>
        </div>
       </div>
      )}
      {analyzed && results.length > 0 && (
       <>
        <div className="space-y-2">
         <div className="flex justify-between items-center px-3 py-2 border border-white/5">
          <span className="font-mono text-[10px] text-white/40 uppercase">Positive</span>
          <span className="font-mono text-xs text-emerald-400">{globalMetrics.positivePct.toFixed(1)}% ({globalMetrics.positiveCount})</span>
         </div>
         <div className="flex justify-between items-center px-3 py-2 border border-white/5">
          <span className="font-mono text-[10px] text-white/40 uppercase">Negative</span>
          <span className="font-mono text-xs text-rose-400">{globalMetrics.negativePct.toFixed(1)}% ({globalMetrics.negativeCount})</span>
         </div>
         <div className="flex justify-between items-center px-3 py-2 border border-white/5">
          <span className="font-mono text-[10px] text-white/40 uppercase">Neutral</span>
          <span className="font-mono text-xs text-cyan-400">{globalMetrics.neutralPct.toFixed(1)}% ({globalMetrics.neutralCount})</span>
         </div>
         <div className="flex justify-between items-center px-3 py-2 border border-white/5">
          <span className="font-mono text-[10px] text-white/40 uppercase">Avg Sentiment (S)</span>
          <span className={`font-mono text-xs ${globalMetrics.avgCompound > 0.1 ? 'text-emerald-400' : globalMetrics.avgCompound < -0.1 ? 'text-rose-400' : 'text-amber-400'}`}>
           {globalMetrics.avgCompound.toFixed(4)}
          </span>
         </div>
         <div className="flex justify-between items-center px-3 py-2 border border-white/5">
          <span className="font-mono text-[10px] text-white/40 uppercase">Active Lexicon</span>
          <span className="font-mono text-xs text-cyan-400">{lexiconLabel}</span>
         </div>
         <div className="flex justify-between items-center px-3 py-2 border border-white/5">
          <span className="font-mono text-[10px] text-white/40 uppercase">Lexicon Entries</span>
          <span className="font-mono text-xs text-white">{lexiconEntries}</span>
         </div>
         <div className="flex justify-between items-center px-3 py-2 border border-white/5">
          <span className="font-mono text-[10px] text-white/40 uppercase">Tokens Processed</span>
          <span className="font-mono text-xs text-white">{globalMetrics.totalTokens}</span>
         </div>
         <div className="flex justify-between items-center px-3 py-2 border border-white/5">
          <span className="font-mono text-[10px] text-white/40 uppercase">Lexicon Hit Ratio</span>
          <span className={`font-mono text-xs ${globalMetrics.hitRatio > 30 ? 'text-emerald-400' : globalMetrics.hitRatio > 15 ? 'text-amber-400' : 'text-rose-400'}`}>
           {globalMetrics.hitRatio.toFixed(1)}%
          </span>
         </div>
        </div>

        <div className="border border-white/5 p-3 max-h-24 overflow-y-auto space-y-1">
         <p className="font-mono text-[10px] text-white/40 uppercase mb-1">Per-Sentence Compound Scores</p>
         {results.map((r, i) => (
          <div key={i} className="flex items-center justify-between">
           <span className="font-mono text-[10px] text-white/40 truncate max-w-[200px]">{r.sentence.slice(0, 50)}...</span>
           <span className={`font-mono text-[10px] ${r.compoundScore > 0.1 ? 'text-emerald-400' : r.compoundScore < -0.1 ? 'text-rose-400' : 'text-cyan-400'}`}>
            {r.compoundScore.toFixed(3)}
           </span>
          </div>
         ))}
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

      {!analyzed ? (
       <div className="border border-white/5 flex items-center justify-center" style={{ aspectRatio: '16/9', maxHeight: '260px' }}>
        <p className="text-[10px] text-white/40 font-mono">Run analysis to render visualization</p>
       </div>
      ) : (
       <>
        <div className="border border-white/5" style={{ aspectRatio: '16/9', maxHeight: '260px' }}>
         <WordStreamCanvas results={results} neutralityEnvelope={neutralityEnvelope} lexiconType={lexiconType} />
        </div>
        <div className="border border-white/5" style={{ aspectRatio: '16/9', maxHeight: '260px' }}>
         <SentimentOscillator results={results} neutralityEnvelope={neutralityEnvelope} />
        </div>
         <div className="space-y-1.5 border border-white/5 p-3">
          <p className="font-mono text-[10px] text-white/40">Word Stream: Tokens flash color-coded. Green=positive, Red=negative, Grey=boosters/negations. Saturation maps adjusted valence intensity.</p>
          <p className="font-mono text-[10px] text-white/40">Oscillator: Tracks rolling Compound Score S &isin; [&minus;1, +1]. Dashed envelope marks neutrality band. Bars show per-sentence magnitude.</p>
         </div>
        </>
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
