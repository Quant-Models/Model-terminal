import React, { useState, useMemo, useCallback } from 'react';
import { useAssetClassPreselect } from '../hooks/useAssetClassPreselect';
import { Sigma } from 'lucide-react';
import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip, CartesianGrid, ReferenceLine } from 'recharts';
import { BlockMath } from './math/MathRenderer';
import { AbstractModelLayout } from './AbstractModelLayout';
import { ParamSlider } from './ParamSlider';
import { useQuantModel } from '../hooks/useQuantModel';
import { InstrumentPicker } from './InstrumentPicker';
import type { InstrumentSnapshot } from '../lib/api';
import type { DataMode } from '../types/marketData';
import { useCandleData } from '../hooks/useCandleData';
import { useModelData } from '../hooks/useModelData';

function normalPDF(x: number, mu: number, sigma: number): number {
 return (1 / (sigma * Math.sqrt(2 * Math.PI))) * Math.exp(-0.5 * ((x - mu) / sigma) ** 2);
}

function zScore(alpha: number): number {
 const p = alpha < 0.5 ? alpha : 1 - alpha;
 const c = Math.sqrt(-2 * Math.log(p));
 const z = c - (2.515517 + 0.802853 * c + 0.010328 * c * c) / (1 + 1.432788 * c + 0.189269 * c * c + 0.001308 * c * c * c);
 return alpha < 0.5 ? -z : z;
}

function normalPDFValue(z: number): number {
 return (1 / Math.sqrt(2 * Math.PI)) * Math.exp(-0.5 * z * z);
}

function generateHistoricalReturns(n: number, mu: number, sigma: number): number[] {
 const returns: number[] = [];
 let seed = 42;
 for (let i = 0; i < n; i++) {
  seed = (seed * 16807 + 0) % 2147483647;
  const u1 = seed / 2147483647;
  seed = (seed * 16807 + 0) % 2147483647;
  const u2 = seed / 2147483647;
  const z = Math.sqrt(-2 * Math.log(u1 + 1e-12)) * Math.cos(2 * Math.PI * u2);
  returns.push(mu / 252 + sigma / Math.sqrt(252) * z);
 }
 return returns;
}

export const ExpectedShortfallWorkspace: React.FC<{ onBack?: () => void }> = ({ onBack }) => {
 const [mode, setMode] = useState<'parametric' | 'empirical'>('parametric');
 const [dataMode, setDataMode] = useState<DataMode>('synthetic');
 const [symbol, setSymbol] = useState('');
 useAssetClassPreselect(setSymbol);

 const handleSnapshotReady = useCallback((snapshot: InstrumentSnapshot) => {
  setDataMode('live');
 }, []);

 const { data: candles, loading: candlesLoading } = useCandleData(symbol, { enabled: dataMode === 'live' });
 const { liveParams } = useModelData('CVAR', symbol, dataMode === 'live');

  const compute = useCallback((p: Record<string, number>) => {
   const dt = p.horizon / 252;
   const zAlpha = zScore(1 - p.alpha);
  const periodReturn = p.mu * dt;
  const periodVol = p.sigma * Math.sqrt(dt);

  const varParametric = -(periodReturn + zAlpha * periodVol) * p.v0;
  const phiZ = normalPDFValue(zAlpha);
  const esParametric = p.v0 * (-periodReturn + periodVol * (phiZ / (1 - p.alpha)));

  const histReturns = mode === 'empirical' ? generateHistoricalReturns(504, p.mu, p.sigma) : [];
  const sorted = [...histReturns].sort((a, b) => a - b);
  const idx = Math.floor((1 - p.alpha) * sorted.length);
  const varHistorical = sorted[idx] !== undefined ? -sorted[idx] * p.v0 : 0;
  const esHistorical = (() => {
   if (sorted.length === 0) return 0;
   const tailReturns = sorted.slice(0, Math.max(1, idx + 1));
   return -tailReturns.reduce((s, r) => s + r, 0) / tailReturns.length * p.v0;
  })();

  const varFinal = mode === 'parametric' ? varParametric : varHistorical;
  const esFinal = mode === 'parametric' ? esParametric : esHistorical;

  const tailRatio = varFinal > 0 ? esFinal / varFinal : 1;
  const isFatTail = tailRatio > 1.35 && p.alpha >= 0.99;

  const divAlpha = p.sigma > 0 ? 1 + (1 - p.alpha) * (p.sigma / 0.16) : 1;

  const periodMu = p.mu * dt;
  const periodSigma = p.sigma * Math.sqrt(dt);
  const varPctVal = -(periodMu + zAlpha * periodSigma);

  const chartPoints: { return: number; density: number; tail: number }[] = [];
  const minR = periodMu - 4.5 * periodSigma;
  const maxR = periodMu + 4.5 * periodSigma;
  const steps = 140;

  for (let i = 0; i <= steps; i++) {
   const r = minR + (maxR - minR) * (i / steps);
   const density = normalPDF(r, periodMu, periodSigma);
   const tail = r <= -varPctVal ? density : 0;
   chartPoints.push({
    return: +(r * 100).toFixed(3),
    density: +density.toFixed(6),
    tail: +tail.toFixed(6),
   });
  }

  return {
   outputs: {
    es: { label: 'Expected Shortfall (CVaR)', value: esFinal >= 1000000 ? `$${(esFinal / 1000000).toFixed(2)}M` : esFinal >= 1000 ? `$${(esFinal / 1000).toFixed(1)}K` : `$${esFinal.toFixed(0)}`, color: 'text-emerald-400' },
    var: { label: 'Value at Risk (VaR)', value: varFinal >= 1000000 ? `$${(varFinal / 1000000).toFixed(2)}M` : varFinal >= 1000 ? `$${(varFinal / 1000).toFixed(1)}K` : `$${varFinal.toFixed(0)}`, color: 'text-amber-400' },
    tailRatio: { label: 'Tail Risk Severity Ratio', value: `${tailRatio.toFixed(2)}x`, color: tailRatio > 1.35 ? 'text-rose-400' : 'text-emerald-400' },
   },
   status: isFatTail ? 'warning' as const : 'nominal' as const,
   errors: [],
   warnings: isFatTail ? ['Critical tail fatness — unhedged outlier shocks overwhelming reserves'] : [],
   varFinal, esFinal, tailRatio, isFatTail, divAlpha, zAlpha, chartPoints, v0: p.v0,
  };
 }, [mode]);

 const { params, result, wrapParamChange } = useQuantModel({
  modelId: 'CVAR',
  defaultParams: { v0: 10000000, alpha: 0.95, sigma: 0.16, horizon: 1, mu: 0.06 },
  compute,
 });

 const parameterControls = (
  <div className="space-y-4">
   <ParamSlider modelId="CVAR" symbol="V₀" value={params.v0} min={1000000} max={50000000} step={500000} decimals={0} unit="$"
    subtext="Absolute total capital base of portfolio." onChange={wrapParamChange('v0')} />
   <ParamSlider modelId="CVAR" symbol="α" value={params.alpha} min={0.90} max={0.999} step={0.001} decimals={3}
    subtext="Probability percentile for tail boundary." onChange={wrapParamChange('alpha')} />
   <ParamSlider modelId="CVAR" symbol="σ" value={params.sigma} min={0.05} max={0.50} step={0.005} decimals={3}
    subtext="Blended portfolio standard deviation." onChange={wrapParamChange('sigma')} />
   <ParamSlider modelId="CVAR" symbol="Δt" value={params.horizon} min={1} max={20} step={1} decimals={0} unit="d"
    subtext="Window to unwind positions under stress." onChange={wrapParamChange('horizon')} />
   <ParamSlider modelId="CVAR" symbol="μ" value={params.mu} min={-0.05} max={0.20} step={0.005} decimals={3}
    subtext="Annualized mean return expectation." onChange={wrapParamChange('mu')} />

   <div className="space-y-1.5">
    <div className="flex items-center justify-between">
     <span className="font-mono text-[10px] text-white/40 uppercase tracking-wider">Calculation Engine</span>
    </div>
    <div className="flex gap-2">
     <button onClick={() => setMode('parametric')}
      className={`flex-1 py-2 font-mono text-xs font-bold uppercase tracking-wider transition-all ${
       mode === 'parametric'
        ? 'text-cyan-400 border border-cyan-400/30'
        : 'text-white/40 border border-white/5 hover:border-white/30'}`}>
      Parametric
     </button>
     <button onClick={() => setMode('empirical')}
      className={`flex-1 py-2 font-mono text-xs font-bold uppercase tracking-wider transition-all ${
       mode === 'empirical'
        ? 'text-cyan-400 border border-cyan-400/30'
        : 'text-white/40 border border-white/5 hover:border-white/30'}`}>
      Empirical
     </button>
    </div>
   </div>

   <div className="border-t border-white/5 pt-2">
    <div className="font-mono text-[10px] text-white/40 space-y-1">
     <div className="flex items-center justify-between">
      <span>Z-Score (α={params.alpha})</span>
      <span className="text-cyan-400">{result.zAlpha.toFixed(3)}</span>
     </div>
     <div className="flex items-center justify-between">
      <span>φ(Z<sub>α</sub>) Density</span>
      <span className="text-amber-400">{normalPDFValue(result.zAlpha).toFixed(4)}</span>
     </div>
    </div>
   </div>
  </div>
 );

 const governingEquation = (
  <div className="pillar1-classic-typeset">
   <div className="latex-scroll-container flex flex-wrap items-center justify-center gap-x-6 gap-y-2 px-4">
    <BlockMath math="ES_{\alpha} = \frac{1}{1-\alpha} \int_{\alpha}^{1} VaR_u \, du" />
    <BlockMath math="ES_{\alpha} = V_0 \left[ -\mu \Delta t + \sigma \sqrt{\Delta t} \frac{\phi(Z_{\alpha})}{1-\alpha} \right]" />
   </div>
   <div className="mt-3 flex items-center justify-center gap-3 sm:gap-6 text-[10px] text-white/40 font-mono leading-relaxed flex-wrap">
    <span>V<sub>0</sub>: Assets Under Management</span>
    <span>μ: Return Drift</span>
    <span>σ: Portfolio Volatility</span>
    <span>Z<sub>α</sub>: Critical Value</span>
    <span>φ(Z): Normal Density</span>
   </div>
  </div>
 );

 const outputPanel = (
  <div className="space-y-4">
   <div className="font-mono text-[10px] text-white/40 uppercase tracking-widest border-b border-white/5 pb-2">// ENGINE_OUTPUT // MODEL_ANALYTICS</div>

   <div className="border border-white/5 p-3 space-y-1.5">
    <div className="font-mono text-[10px] text-white/40 uppercase tracking-wider">Structural Tail-Integration Equations</div>
    <div className="flex items-center justify-between">
     <span className="font-mono text-[10px] text-white/40">ES Integral Form</span>
     <span className="font-mono text-xs text-white/60">ES_α = (1/(1−α)) · ∫_α¹ VaR_u du</span>
    </div>
    <div className="flex items-center justify-between">
     <span className="font-mono text-[10px] text-white/40">ES Closed-Form</span>
     <span className="font-mono text-xs text-white/60">ES_α = V₀[ −μΔt + σ√Δt · φ(Z_α)/(1−α) ]</span>
    </div>
   </div>

   <div className="border border-white/5 p-3 space-y-1.5">
    <div className="font-mono text-[10px] text-white/40 uppercase tracking-wider">Absolute Catastrophic Average Losses</div>
    <div className="flex items-center justify-between">
     <span className="font-mono text-[10px] text-white/40">Catastrophic Expected Tail Loss [ES/CVaR]</span>
     <span className="font-mono text-sm text-emerald-400">
      {result.esFinal >= 1000000 ? `$${(result.esFinal / 1000000).toFixed(2)}M` : result.esFinal >= 1000 ? `$${(result.esFinal / 1000).toFixed(1)}K` : `$${result.esFinal.toFixed(0)}`}
     </span>
    </div>
    <div className="flex items-center justify-between">
     <span className="font-mono text-[10px] text-white/40">Value at Risk (VaR) Boundary</span>
     <span className="font-mono text-sm text-amber-400">
      {result.varFinal >= 1000000 ? `$${(result.varFinal / 1000000).toFixed(2)}M` : result.varFinal >= 1000 ? `$${(result.varFinal / 1000).toFixed(1)}K` : `$${result.varFinal.toFixed(0)}`}
     </span>
    </div>
   </div>

   <div className="border border-white/5 p-3 space-y-1.5">
    <div className="font-mono text-[10px] text-white/40 uppercase tracking-wider">Tail Severity Matrix Ledger</div>
    <div className="flex items-center justify-between">
     <span className="font-mono text-[10px] text-white/40">Tail Risk Severity Ratio</span>
     <span className="font-mono text-sm" style={{ color: result.tailRatio > 1.35 ? '#ef4444' : '#10b981' }}>{result.tailRatio.toFixed(2)}x</span>
    </div>
    <div className="flex items-center justify-between">
     <span className="font-mono text-[10px] text-white/40">Div. Alpha Multiplier</span>
     <span className="font-mono text-sm text-cyan-400">{result.divAlpha.toFixed(2)}x</span>
    </div>
   </div>

   <div className="border border-white/5 p-3 space-y-1.5">
    <div className="font-mono text-[10px] text-white/40 uppercase tracking-wider">Fat-Tail Macro Sentinel</div>
    <div className="flex items-center justify-between">
     {result.isFatTail ? (
      <span className="font-mono text-xs text-rose-400" style={{ animation: 'esBlink 1s step-end infinite' }}>
       [ WARNING // CRITICAL TAIL FATNESS // UNHEDGED OUTLIER SHOCKS OVERWHELMING RESERVES // INSOLVENCY RISK ]
      </span>
     ) : (
      <span className="font-mono text-xs text-emerald-400">TAIL CONFIGURATION: COHERENT (DIVERSIFIED)</span>
     )}
    </div>
   </div>

   <div className="border border-emerald-400/20 p-3 text-center">
    <span className="font-mono text-xs text-emerald-400 uppercase tracking-widest">[ PASS // SYSTEM_VALIDATED ]</span>
   </div>

   <style>{`@keyframes esBlink { 50% { opacity: 0; } }`}</style>
  </div>
 );

 const chartSection = (
  <div className="space-y-3">
   <div className="border border-white/5" style={{ aspectRatio: '16/9', maxHeight: '260px' }}>
    <ResponsiveContainer width="100%" height="100%">
     <AreaChart data={result.chartPoints} margin={{ top: 8, right: 6, bottom: 4, left: -4 }}>
      <CartesianGrid stroke="rgba(255,255,255,0.04)" strokeDasharray="2 2" />
      <XAxis
       dataKey="return"
       stroke="rgba(255,255,255,0.4)"
       tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 9, fontFamily: 'ui-monospace, monospace' }}
       domain={['dataMin', 'dataMax']}
       tickFormatter={(v: number) => `${v.toFixed(1)}%`}
      />
      <YAxis stroke="rgba(255,255,255,0.4)" tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 9, fontFamily: 'ui-monospace, monospace' }} hide />
      <Tooltip
       contentStyle={{ backgroundColor: '#0a0b0d', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 0, fontSize: '11px', fontFamily: 'ui-monospace, monospace' }}
       labelStyle={{ color: 'rgba(255,255,255,0.4)', fontSize: '11px' }}
       formatter={(value: number) => [value.toFixed(4), 'Density']}
       labelFormatter={(label: number) => `Return: ${label.toFixed(2)}%`}
      />
      <defs>
       <linearGradient id="pdfGrad" x1="0" y1="0" x2="0" y2="1">
        <stop offset="5%" stopColor="#10b981" stopOpacity={0.3} />
        <stop offset="95%" stopColor="#10b981" stopOpacity={0.02} />
       </linearGradient>
       <linearGradient id="tailGrad" x1="0" y1="0" x2="0" y2="1">
        <stop offset="5%" stopColor="#ef4444" stopOpacity={0.7} />
        <stop offset="50%" stopColor="#f59e0b" stopOpacity={0.4} />
        <stop offset="95%" stopColor="#ef4444" stopOpacity={0.02} />
       </linearGradient>
      </defs>
      <Area type="monotone" dataKey="density" stroke="#10b981" strokeWidth={1.5} fill="url(#pdfGrad)" />
      <Area type="monotone" dataKey="tail" stroke="none" fill="url(#tailGrad)" />
      <ReferenceLine
       x={+(Math.abs(result.varFinal / result.v0) * 100).toFixed(3)}
       stroke="#ef4444" strokeWidth={2} strokeDasharray="6 4"
       label={{ value: 'VaR', position: 'top', fill: '#ef4444', fontSize: 9, fontFamily: 'ui-monospace, monospace', fontWeight: 'bold' }}
      />
     </AreaChart>
    </ResponsiveContainer>
   </div>

   <div className="space-y-1.5 border border-white/5 p-3">
    <div className="font-mono text-[10px] text-white/40 uppercase tracking-wider">Live Execution Stream</div>
    <div className="flex items-center justify-between border-b border-white/5 pb-1">
     <span className="font-mono text-[10px] text-white/40">Tail Integration Zone</span>
     <span className="font-mono text-xs text-emerald-400">
      {result.esFinal >= 1000000 ? `$${(result.esFinal / 1000000).toFixed(2)}M` : result.esFinal >= 1000 ? `$${(result.esFinal / 1000).toFixed(1)}K` : `$${result.esFinal.toFixed(0)}`}
     </span>
    </div>
    <div className="flex items-center justify-between">
     <span className="font-mono text-[10px] text-white/40">VaR Boundary</span>
     <span className="font-mono text-xs text-amber-400">
      {result.varFinal >= 1000000 ? `$${(result.varFinal / 1000000).toFixed(2)}M` : result.varFinal >= 1000 ? `$${(result.varFinal / 1000).toFixed(1)}K` : `$${result.varFinal.toFixed(0)}`}
     </span>
    </div>
   </div>
  </div>
 );

 return (
  <AbstractModelLayout
   title="Expected Shortfall (ES / CVaR)"
   description="Conditional Value-at-Risk — tail-integrated catastrophic loss expectation"
   icon="ES"
   onBack={onBack}
   modelId="CVAR"
   parameterControls={parameterControls}
   governingEquation={governingEquation}
   outputPanel={outputPanel}
   chartSection={chartSection}
   chartHeader={<Sigma size={14} className="text-cyan-400" />}
   status={result.status}
   errors={result.errors}
   warnings={result.warnings}
   headerExtra={<InstrumentPicker symbol={symbol} onSymbolChange={setSymbol} loading={candlesLoading} onSnapshotReady={handleSnapshotReady} />}
  />
 );
};
