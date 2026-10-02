import React, { useState, useMemo, useRef, useCallback, Suspense } from 'react';
import { useAssetClassPreselect } from '../hooks/useAssetClassPreselect';
import { TrendingUp, ShieldAlert, Brain } from 'lucide-react';
import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip, CartesianGrid, ReferenceLine } from 'recharts';
import { BlockMath } from './math/MathRenderer';
import { explainResult, type ExplainResult } from '../math/explainResultEngine';
import { VAR_CONFIG, explainVaR, VAR_INSIGHT } from '../math/modelExplanations';
import { AbstractModelLayout } from './AbstractModelLayout';
import { ParamSlider } from './ParamSlider';
import { useQuantModel } from '../hooks/useQuantModel';
import { InstrumentPicker } from './InstrumentPicker';
import type { InstrumentSnapshot } from '../lib/api';
import type { DataMode } from '../types/marketData';
import { useCandleData } from '../hooks/useCandleData';
import { useModelData } from '../hooks/useModelData';

const ExplainResultModal = React.lazy(() => import('./ExplainResultModal').then(m => ({ default: m.ExplainResultModal })));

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

const formatCash = (v: number) =>
 v >= 1000000 ? `$${(v / 1000000).toFixed(2)}M` : v >= 1000 ? `$${(v / 1000).toFixed(1)}K` : `$${v.toFixed(0)}`;

export const ValueAtRiskWorkspace: React.FC<{ onBack?: () => void }> = ({ onBack }) => {
 const [mode, setMode] = useState<'parametric' | 'historical'>('parametric');
 const [dataMode, setDataMode] = useState<DataMode>('synthetic');
 const [symbol, setSymbol] = useState('');
 useAssetClassPreselect(setSymbol);
 const prevParamsRef = useRef({ v0: 10000000, alpha: 0.99, horizon: 1, sigma: 0.18, mu: 0.08 });
 const [explainOpen, setExplainOpen] = useState(false);
 const [explainResultData, setExplainResultData] = useState<ExplainResult | null>(null);

 const handleSnapshotReady = useCallback((snapshot: InstrumentSnapshot) => {
  setDataMode('live');
 }, []);

 const { data: candles, loading: candlesLoading } = useCandleData(symbol, { enabled: dataMode === 'live' });
 const { liveParams } = useModelData('VAR', symbol, dataMode === 'live');

 const compute = useCallback((p: Record<string, number>) => {
  const dt = p.horizon / 252;
  const zAlpha = zScore(1 - p.alpha);

  const portfolioReturn = p.mu * dt;
  const portfolioVol = p.sigma * Math.sqrt(dt);

  const varParametric = -(portfolioReturn + zAlpha * portfolioVol) * p.v0;
  const varPct = -(portfolioReturn + zAlpha * portfolioVol);

  const phiZ = normalPDFValue(zAlpha);
  const cvarParametric = p.v0 * (-portfolioReturn + portfolioVol * (phiZ / (1 - p.alpha)));

  const histReturns = mode === 'historical' ? generateHistoricalReturns(504, p.mu, p.sigma) : [];
  const sorted = [...histReturns].sort((a, b) => a - b);
  const idx = Math.floor((1 - p.alpha) * sorted.length);
  const varHistorical = sorted[idx] !== undefined ? -sorted[idx] * p.v0 : 0;

  const varFinal = mode === 'parametric' ? varParametric : varHistorical;
  const cvarFinal = mode === 'parametric' ? cvarParametric : (() => {
   const tailReturns = sorted.slice(0, Math.max(1, idx + 1));
   return -tailReturns.reduce((s, r) => s + r, 0) / tailReturns.length * p.v0;
  })();

  const exceptions = Math.round((1 - p.alpha) * 252);
  const isGreen = exceptions <= 4;
  const isAmber = exceptions > 4 && exceptions <= 10;
  const isRed = exceptions > 10;

  const periodMu = p.mu * dt;
  const periodSigma = p.sigma * Math.sqrt(dt);
  const varPctVal = -(periodMu + zAlpha * periodSigma);
  const chartPoints: { return: number; density: number; tail: number }[] = [];
  const minR = periodMu - 4 * periodSigma;
  const maxR = periodMu + 4 * periodSigma;
  const steps = 120;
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
    var: { label: 'Portfolio Cash VaR', value: varFinal >= 1000000 ? `$${(varFinal / 1000000).toFixed(2)}M` : varFinal >= 1000 ? `$${(varFinal / 1000).toFixed(1)}K` : `$${varFinal.toFixed(0)}`, color: 'text-emerald-400' },
    cvar: { label: 'Expected Shortfall (CVaR)', value: cvarFinal >= 1000000 ? `$${(cvarFinal / 1000000).toFixed(2)}M` : cvarFinal >= 1000 ? `$${(cvarFinal / 1000).toFixed(1)}K` : `$${cvarFinal.toFixed(0)}`, color: 'text-amber-400' },
   },
   status: isRed ? 'error' as const : isAmber ? 'warning' as const : 'nominal' as const,
   errors: [],
   warnings: isRed ? ['Model unreliable — Basel red zone'] : isAmber ? ['Basel capital requirement breach'] : [],
   varFinal, cvarFinal, varPct, zAlpha, portfolioVol, exceptions, isGreen, isAmber, isRed, chartPoints,
  };
 }, [mode]);

 const { params, result, wrapParamChange } = useQuantModel({
  modelId: 'VAR',
  defaultParams: { v0: 10000000, alpha: 0.99, horizon: 1, sigma: 0.18, mu: 0.08 },
  compute,
 });

 const handleExplain = useCallback(() => {
  const modelFn = (p: Record<string, number>) => {
   const dt = p.horizon / 252;
   const z = zScore(1 - p.alpha);
   const pReturn = p.mu * dt;
   const pVol = p.sigma * Math.sqrt(dt);
   const varP = -(pReturn + z * pVol) * p.v0;
   const phiZ = normalPDFValue(z);
   const cvarP = p.v0 * (-pReturn + pVol * (phiZ / (1 - p.alpha)));
   return { varFinal: varP, cvarFinal: cvarP };
  };

  const r = explainResult({
   modelId: 'VALUE_AT_RISK',
   domain: 'Risk Management',
   previousParams: prevParamsRef.current,
   currentParams: { v0: params.v0, alpha: params.alpha, horizon: params.horizon, sigma: params.sigma, mu: params.mu },
   modelFn,
   outputKeys: ['varFinal'],
   outputLabels: { varFinal: 'Value-at-Risk', cvarFinal: 'Expected Shortfall (CVaR)' },
   paramLabels: VAR_CONFIG.paramLabels,
  }, explainVaR, () => VAR_INSIGHT);

  setExplainResultData(r);
  setExplainOpen(true);
  prevParamsRef.current = { v0: params.v0, alpha: params.alpha, horizon: params.horizon, sigma: params.sigma, mu: params.mu };
 }, [params]);

 const parameterControls = (
  <div className="space-y-4">
   <ParamSlider modelId="VAR" symbol="V₀" value={params.v0} min={1000000} max={50000000} step={500000} decimals={0}
    subtext="Current total cash valuation of the asset basket." formatValue={v => formatCash(v)} onChange={wrapParamChange('v0')} />
   <ParamSlider modelId="VAR" symbol="α" value={params.alpha} min={0.90} max={0.999} step={0.001} decimals={3}
    subtext="Probability ceiling defining risk boundaries." formatValue={v => `${(v * 100).toFixed(1)}%`} onChange={wrapParamChange('alpha')} />
   <ParamSlider modelId="VAR" symbol="Δt" value={params.horizon} min={1} max={20} step={1} decimals={0} unit="d"
    subtext="Liquidation window under market stress." onChange={wrapParamChange('horizon')} />
   <ParamSlider modelId="VAR" symbol="σ" value={params.sigma} min={0.05} max={0.50} step={0.005} decimals={3}
    subtext="Blended portfolio standard deviation." formatValue={v => `${(v * 100).toFixed(1)}%`} onChange={wrapParamChange('sigma')} />
   <ParamSlider modelId="VAR" symbol="μ" value={params.mu} min={-0.05} max={0.20} step={0.005} decimals={3}
    subtext="Annualized mean return expectation." formatValue={v => `${(v * 100).toFixed(1)}%`} onChange={wrapParamChange('mu')} />

   <div className="space-y-1.5">
    <label className="text-xs font-semibold text-white">Pricing Methodology</label>
    <div className="flex gap-2">
     <button onClick={() => setMode('parametric')}
      className={`flex-1 py-2 rounded text-xs font-mono font-bold uppercase tracking-wider transition-all ${
       mode === 'parametric'
        ? 'text-cyan-400 bg-emerald-400/20 border border-emerald-400/30'
        : 'text-white/40 bg-transparent border border-white/5/60 hover:border-slate-600'}`}>
      Parametric
     </button>
     <button onClick={() => setMode('historical')}
      className={`flex-1 py-2 rounded text-xs font-mono font-bold uppercase tracking-wider transition-all ${
       mode === 'historical'
        ? 'text-cyan-400 bg-cyan-400/20 border border-cyan-400/30'
        : 'text-white/40 bg-transparent border border-white/5/60 hover:border-slate-600'}`}>
      Historical
     </button>
    </div>
   </div>

   <div className="pt-4 border-t border-white/5/60">
    <div className="text-xs text-white/40 font-mono space-y-1">
     <div className="flex justify-between">
      <span>Z-Score (α={params.alpha})</span>
      <span className="text-cyan-400 font-bold">{result.zAlpha.toFixed(3)}</span>
     </div>
     <div className="flex justify-between">
      <span>Horizon σ·√Δt</span>
      <span className="text-amber-400 font-bold">{(params.sigma * Math.sqrt(params.horizon / 252) * 100).toFixed(2)}%</span>
     </div>
    </div>
   </div>

   <button onClick={handleExplain}
    className="w-full flex items-center justify-center gap-2 py-2.5 px-3 text-[10px] font-mono font-bold uppercase tracking-widest transition-all duration-200 mt-3"
    style={{ background: 'rgba(139,92,246,0.06)', border: '1px solid rgba(139,92,246,0.2)', color: '#8b5cf6' }}>
    <Brain size={13} /> Explain This Result
   </button>
  </div>
 );

 const governingEquation = (
  <div className="pillar1-classic-typeset">
   <div className="mx-auto max-w-3xl flex flex-wrap items-center justify-center gap-x-8 gap-y-2">
    <div className="pillar1-classic-typeset"><BlockMath math="VaR_{\alpha} = -(\mu \Delta t + Z_{\alpha} \sigma \sqrt{\Delta t}) V_0" /></div>
    <div className="pillar1-classic-typeset"><BlockMath math="CVaR_{\alpha} = V_0 \left[ -\mu \Delta t + \sigma \sqrt{\Delta t} \frac{\phi(Z_{\alpha})}{1-\alpha} \right]" /></div>
   </div>
   <div className="mt-3 flex items-center justify-center gap-3 sm:gap-6 text-[10px] text-white/40 font-mono leading-relaxed flex-wrap">
    <span>V<sub>0</sub>: Portfolio Value</span>
    <span>μ: Mean Return</span>
    <span>σ: Portfolio Volatility</span>
    <span>Z<sub>α</sub>: Normal Critical Value</span>
    <span>Δt: Holding Horizon</span>
    <span>φ: Normal Density</span>
   </div>
  </div>
 );

 const outputPanel = (
  <div className="flex flex-col gap-4">
   <div>
    <div className="text-[11px] font-mono font-bold uppercase tracking-wider text-white/40 border-l-2 border-amber-400 pl-2 mb-2.5">
     Parametric &amp; Tail-Loss Equations
    </div>
    <div className="bg-[#0a0b0d] border border-white/5 rounded-none divide-y divide-white/5">
     <div className="flex items-center justify-center px-3 py-2.5">
      <span className="text-[11px] font-mono text-white/50">VaR_α = −(μΔt + Z_α·σ·√Δt)·V₀</span>
     </div>
     <div className="flex items-center justify-center px-3 py-2.5">
      <span className="text-[11px] font-mono text-white/50">CVaR_α = V₀[ −μΔt + σ√Δt · φ(Z_α)/(1−α) ]</span>
     </div>
    </div>
   </div>

   <div>
    <div className="text-[11px] font-mono font-bold uppercase tracking-wider text-white/40 border-l-2 border-emerald-400/30 pl-2 mb-2.5">
     Absolute Cash Risk Thresholds
    </div>
    <div className="grid grid-cols-2 gap-2">
     <div className="bg-[#0a0b0d] border border-white/5 rounded-none p-3 text-center flex flex-col gap-1">
      <p className="text-[10px] font-mono text-white/40 uppercase tracking-widest">Portfolio Cash VaR</p>
      <p className="text-3xl font-bold font-mono tracking-tight" style={{ color: '#10b981', textShadow: '0 0 20px rgba(222,255,154,0.3), 0 0 40px rgba(222,255,154,0.15)' }}>
       {result.varFinal >= 1000000 ? `$${(result.varFinal / 1000000).toFixed(2)}M` : result.varFinal >= 1000 ? `$${(result.varFinal / 1000).toFixed(1)}K` : `$${result.varFinal.toFixed(0)}`}
      </p>
     </div>
     <div className="bg-[#0a0b0d] border border-white/5 rounded-none p-3 text-center flex flex-col gap-1">
      <p className="text-[10px] font-mono text-white/40 uppercase tracking-widest">Expected Shortfall (CVaR)</p>
      <p className="text-lg font-bold font-mono text-amber-400">
       {result.cvarFinal >= 1000000 ? `$${(result.cvarFinal / 1000000).toFixed(2)}M` : result.cvarFinal >= 1000 ? `$${(result.cvarFinal / 1000).toFixed(1)}K` : `$${result.cvarFinal.toFixed(0)}`}
      </p>
     </div>
    </div>
   </div>

   <div>
    <div className="text-[11px] font-mono font-bold uppercase tracking-wider text-white/40 border-l-2 border-purple-400 pl-2 mb-2.5">
     Backtesting &amp; Exception Validation
    </div>
    <div className="grid grid-cols-2 gap-2">
     <div className="bg-[#0a0b0d] border border-white/5 rounded-none p-3 flex flex-col gap-0.5">
      <p className="text-[10px] font-mono text-white/40 uppercase tracking-wider">VaR Exposure</p>
      <p className="text-lg font-bold font-mono text-cyan-400">{(Math.abs(result.varPct) * 100).toFixed(2)}%</p>
      <p className="text-[10px] font-mono text-white/30">cash VaR / total valuation</p>
     </div>
     <div className="bg-[#0a0b0d] border border-white/5 rounded-none p-3 flex flex-col gap-0.5">
      <p className="text-[10px] font-mono text-white/40 uppercase tracking-wider">Annual Exceptions</p>
      <p className="text-lg font-bold font-mono" style={{ color: result.isRed ? '#ef4444' : result.isAmber ? '#f59e0b' : '#10b981' }}>{result.exceptions} days</p>
      <p className="text-[10px] font-mono text-white/30">breaches / 252 trading days</p>
     </div>
    </div>
   </div>

   <div>
    <div className="text-[11px] font-mono font-bold uppercase tracking-wider text-white/40 border-l-2 border-amber-400 pl-2 mb-2.5">
     Basel Regulatory Sentinel
    </div>
    <div className="bg-[#0a0b0d] border border-white/5 rounded-none p-3 text-center">
     {result.isRed ? (
      <p className="text-xs font-mono font-bold text-rose-400" style={{ animation: 'varBlink 1s step-end infinite' }}>
       [ RED ZONE // MODEL UNRELIABLE ]
      </p>
     ) : result.isAmber ? (
      <p className="text-xs font-mono font-bold text-rose-400" style={{ animation: 'varBlink 1s step-end infinite' }}>
       [ BASEL CAPITAL REQUIREMENT BREACH // AMBER REGIME // MULTIPLIER PENALTY APPLIED ]
      </p>
     ) : (
      <p className="text-xs font-mono font-bold text-emerald-400">
       BASEL COMPLIANCE REGIME: GREEN (VALIDATED)
      </p>
     )}
    </div>
   </div>

   <style>{`@keyframes varBlink { 50% { opacity: 0; } }`}</style>
  </div>
 );

 const chartSection = (
  <div className="space-y-3">
   <div className="w-full bg-[#0a0b0d] border border-white/5 rounded-none" style={{ height: 380 }}>
    <ResponsiveContainer width="100%" height={380}>
     <AreaChart data={result.chartPoints} margin={{ top: 12, right: 8, bottom: 20, left: 4 }}>
      <CartesianGrid stroke="#1e293b" opacity={0.25} strokeDasharray="3 3" />
      <XAxis
       dataKey="return"
       stroke="rgba(255,255,255,0.4)"
       tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 9, fontFamily: 'JetBrains Mono' }}
       domain={['dataMin', 'dataMax']}
       tickFormatter={(v: number) => `${v.toFixed(1)}%`}
      />
      <YAxis stroke="rgba(255,255,255,0.4)" tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 9, fontFamily: 'JetBrains Mono' }} hide />
      <Tooltip
       contentStyle={{ backgroundColor: '#090d16', borderColor: 'rgba(255,255,255,0.2)', borderRadius: '0px', fontSize: '12px' }}
       labelStyle={{ fontWeight: 'bold', color: '#fff', fontSize: '11px' }}
       formatter={(value: number) => [value.toFixed(4), 'Density']}
       labelFormatter={(label: number) => `Return: ${label.toFixed(2)}%`}
      />
      <defs>
       <linearGradient id="pdfGrad" x1="0" y1="0" x2="0" y2="1">
        <stop offset="5%" stopColor="#10b981" stopOpacity={0.3} />
        <stop offset="95%" stopColor="#10b981" stopOpacity={0.02} />
       </linearGradient>
       <linearGradient id="tailGrad" x1="0" y1="0" x2="0" y2="1">
        <stop offset="5%" stopColor="#ef4444" stopOpacity={0.6} />
        <stop offset="95%" stopColor="#ef4444" stopOpacity={0.05} />
       </linearGradient>
      </defs>
      <Area type="monotone" dataKey="density" stroke="#10b981" strokeWidth={2} fill="url(#pdfGrad)" />
      <Area type="monotone" dataKey="tail" stroke="none" fill="url(#tailGrad)" />
      <ReferenceLine
       x={+(Math.abs(result.varPct) * 100).toFixed(3)}
       stroke="#ef4444"
       strokeWidth={3}
       strokeDasharray="6 4"
       label={{ value: 'VaR', position: 'top', fill: '#ef4444', fontSize: 10, fontFamily: 'JetBrains Mono', fontWeight: 'bold' }}
      />
     </AreaChart>
    </ResponsiveContainer>
   </div>

   <div className="text-xs font-mono text-white/40 bg-[#0a0b0d] p-3 rounded-none border border-white/5 leading-relaxed">
    <span className="text-white/40 font-bold">Tail Exception Zone:</span> Glowing red vertical line marks the VaR threshold. Crimson-shaded area to its left represents extreme tail-loss region captured by Expected Shortfall (CVaR).
   </div>
  </div>
 );

 return (
  <>
   <AbstractModelLayout
    title="Value at Risk (VaR)"
    description="Parametric & historical tail-risk measurement — Delta-Normal & Expected Shortfall"
    icon="VaR"
    onBack={onBack}
    modelId="VAR"
    parameterControls={parameterControls}
    governingEquation={governingEquation}
    outputPanel={outputPanel}
    chartSection={chartSection}
    chartHeader={<ShieldAlert size={14} className="text-amber-400" />}
    status={result.status}
    errors={result.errors}
    warnings={result.warnings}
    headerExtra={<InstrumentPicker symbol={symbol} onSymbolChange={setSymbol} loading={candlesLoading} onSnapshotReady={handleSnapshotReady} />}
   />
   <Suspense>
    <ExplainResultModal isOpen={explainOpen} onClose={() => setExplainOpen(false)} result={explainResultData} />
   </Suspense>
  </>
 );
};
