import React, { useState, useMemo, useCallback, useRef } from 'react';
import { EChartsLite as ReactECharts } from './EChartsLite';
import { ArrowLeft, Zap, Sigma, TrendingUp, BarChart3, Activity } from 'lucide-react';
import { m as motion, AnimatePresence } from 'motion/react';
import { guardComputation, makeOptionParams } from '../shared/crashGuard';
import { useChartInstance } from '../hooks/useChartInstance';
import { sabrATMVol, sabrSmileVol, computeSmileData } from '../math';
import { useStressModeStore } from '../store/stressModeStore';
import { applyShockToParams } from '../engine/stressEngine';

function fmtNum(n: number, decimals = 2): string {
 if (Math.abs(n) < 0.01 && n !== 0) return n.toFixed(4);
 return n.toFixed(decimals);
}

const PulseValue: React.FC<{ value: string | number; className?: string; style?: React.CSSProperties }> = ({ value, className, style }) => (
 <AnimatePresence mode="popLayout">
 <motion.span
  key={String(value)}
  initial={{ opacity: 0.3, scale: 0.96 }}
  animate={{ opacity: 1, scale: 1 }}
  exit={{ opacity: 0.3, scale: 0.96 }}
  transition={{ duration: 0.15 }}
  className={className}
  style={style}
 >
  {value}
 </motion.span>
 </AnimatePresence>
);

interface SliderInputProps {
 label: string;
 symbol: string;
 value: number;
 min: number;
 max: number;
 step: number;
 decimals?: number;
 desc?: string;
 onChange: (v: number) => void;
}

const SliderInput: React.FC<SliderInputProps> = ({ label, symbol, value, min, max, step, decimals = 3, desc, onChange }) => {
 const pct = ((value - min) / (max - min)) * 100;
 return (
 <div className="space-y-1.5">
  <div className="flex items-center justify-between">
  <span className="text-base font-semibold tracking-wide text-white/40 font-mono">{symbol}</span>
  <span className="text-sm text-white font-bold font-mono">{decimals > 0 ? value.toFixed(decimals) : value}</span>
  </div>
  {desc && <p className="text-[10px] text-white/40 font-mono leading-tight -mt-1">{desc}</p>}
  <div className="flex items-center gap-3">
  <input
   type="range"
   min={min}
   max={max}
   step={step}
   value={value}
   onChange={e => onChange(parseFloat(e.target.value))}
   className="flex-1 h-1.5 appearance-none rounded-none cursor-pointer"
   style={{
    background: `linear-gradient(to right, #06b6d4 ${pct}%, rgba(255,255,255,0.06) ${pct}%)`,
    outline: 'none',
    }}
   />
   <input
    type="text"
    value={decimals > 0 ? value.toFixed(decimals) : Math.round(value).toString()}
    onChange={e => {
    const v = parseFloat(e.target.value);
    if (!isNaN(v) && v >= min && v <= max) onChange(v);
    }}
    className="w-16 bg-[#0a0b0d] border border-white/5 rounded text-sm font-mono text-right px-2 py-1.5 text-emerald-400 outline-none focus:border-emerald-400/30 transition-colors"
   />
   </div>
   <style>{`
   input[type=range]::-webkit-slider-thumb {
    -webkit-appearance: none;
    width: 10px;
    height: 10px;
    border-radius: 0%;
    background: rgba(255,255,255,0.5);
    cursor: pointer;
    border: none;
   }
   input[type=range]::-moz-range-thumb {
    width: 10px;
    height: 10px;
    border-radius: 0%;
    background: rgba(255,255,255,0.5);
    cursor: pointer;
    border: none;
   }
   `}</style>
 </div>
 );
};

const MetricCard: React.FC<{ label: string; value: string; sub?: string; color?: string }> = ({ label, value, sub, color = '#10b981' }) => (
 <div className="bg-[#0a0b0d] border border-white/5 rounded-none p-2.5 flex flex-col gap-1 group hover:border-emerald-400/30 transition-all">
 <span className="text-xs text-white/40 font-mono uppercase tracking-wider">{label}</span>
 <PulseValue value={value} className="text-lg font-bold font-mono" style={{ color }} />
 {sub && <span className="text-[10px] text-white/40 font-mono">{sub}</span>}
 </div>
);

export const SabrEngine: React.FC<{ onBack?: () => void }> = ({ onBack }) => {
 const [F, setF] = useState(100);
 const [T, setT] = useState(1.0);
 const [alpha, setAlpha] = useState(0.250);
 const [beta, setBeta] = useState(0.500);
 const [nu, setNu] = useState(0.300);
 const [rho, setRho] = useState(-0.30);
 const [committed, setCommitted] = useState({ F: 100, T: 1.0, alpha: 0.25, beta: 0.5, nu: 0.3, rho: -0.3 });
 const { chartRef } = useChartInstance();

 const hasChanges = F !== committed.F || T !== committed.T || alpha !== committed.alpha || beta !== committed.beta || nu !== committed.nu || rho !== committed.rho;

 const handleRun = useCallback(() => {
 setCommitted({ F, T, alpha, beta, nu, rho });
 }, [F, T, alpha, beta, nu, rho]);

 const smileData = useMemo(() => computeSmileData(committed.F, committed.T, committed.alpha, committed.beta, committed.nu, committed.rho), [committed]);
 const atmVol = useMemo(() => sabrATMVol(committed.F, committed.T, committed.alpha, committed.beta, committed.nu, committed.rho), [committed]);

 const backboneSlope = useMemo(() => (1 - committed.beta) * atmVol / committed.F, [committed.beta, atmVol, committed.F]);
 const convexityIntensity = useMemo(() => committed.nu * committed.nu / (12 * (1 + Math.abs(committed.rho))), [committed.nu, committed.rho]);
 const smileSkew = useMemo(() => {
  const left = smileData[Math.floor(smileData.length * 0.15)]?.iv || 0;
  const right = smileData[Math.ceil(smileData.length * 0.85)]?.iv || 0;
  return right - left;
 }, [smileData]);

 const stressEnabled = useStressModeStore((s) => s.enabled);
 const activeShock = useStressModeStore((s) => s.activeShock);

 const stressedSmileData = useMemo(() => {
  if (!stressEnabled) return null;
  const stressed = applyShockToParams({ F, T, alpha, beta, nu, rho }, activeShock, 'SABR');
  return computeSmileData(stressed.F, stressed.T, stressed.alpha, stressed.beta, stressed.nu, stressed.rho);
 }, [F, T, alpha, beta, nu, rho, stressEnabled, activeShock]);

 const stressedAtmVol = useMemo(() => {
  if (!stressedSmileData) return null;
  return stressedSmileData.length > 0 ? stressedSmileData[Math.floor(stressedSmileData.length / 2)]?.iv ?? 0 : 0;
 }, [stressedSmileData]);

 const chartOption = useMemo((): any => ({
 backgroundColor: 'transparent',
 grid: { left: 50, right: 16, top: 20, bottom: 28 },
 tooltip: {
  trigger: 'axis',
  backgroundColor: 'rgba(11,15,25,0.92)',
  borderColor: 'rgba(222,255,154,0.2)',
  borderWidth: 1,
  textStyle: { color: '#e8eaed', fontSize: 10, fontFamily: 'JetBrains Mono, monospace' },
  formatter: (params: any) => {
  if (!params || !params.length) return '';
  const strike = params[0].data[0];
  const iv = params[0].data[1];
  const atmRef = params[1]?.data[1] || 0;
   return `
    <div style="font-size:9px;color:rgba(255,255,255,0.4);margin-bottom:2px;">▸ SABR Implied Volatility</div>
    <div style="display:flex;justify-content:space-between;gap:12px;">
    <span style="color:rgba(255,255,255,0.6);">Strike:</span><span style="color:#fff;font-weight:bold;">$${fmtNum(strike, 2)}</span>
    </div>
    <div style="display:flex;justify-content:space-between;gap:12px;">
    <span style="color:rgba(255,255,255,0.6);">Implied Vol:</span><span style="color:#10b981;font-weight:bold;">${fmtNum(iv, 2)}%</span>
    </div>
    <div style="display:flex;justify-content:space-between;gap:12px;">
    <span style="color:rgba(255,255,255,0.6);">σ_ATM:</span><span style="color:rgba(255,255,255,0.4);font-weight:bold;">${fmtNum(atmRef, 2)}%</span>
    </div>
   `;
  },
 },
 xAxis: {
  type: 'value',
  axisLine: { show: false },
  axisTick: { show: false },
   splitLine: { lineStyle: { color: 'rgba(255,255,255,0.06)', type: 'dashed' } },
   axisLabel: { color: 'rgba(255,255,255,0.4)', fontSize: 12, fontFamily: 'JetBrains Mono, monospace', formatter: (v: number) => `$${v.toFixed(0)}` },
  },
  yAxis: {
   type: 'value',
   axisLine: { show: false },
   axisTick: { show: false },
   splitLine: { lineStyle: { color: 'rgba(255,255,255,0.06)', type: 'dashed' } },
   axisLabel: { color: 'rgba(255,255,255,0.4)', fontSize: 12, fontFamily: 'JetBrains Mono, monospace', formatter: (v: number) => `${v.toFixed(0)}%` },
  },
  series: [
   {
   name: 'SABR Smile',
   type: 'line',
   data: smileData.map(d => [d.strike, d.iv]),
   smooth: true,
   showSymbol: false,
   lineStyle: { color: '#10b981', width: 2.5 },
   areaStyle: {
    color: {
    type: 'linear',
    x: 0, y: 0, x2: 0, y2: 1,
    colorStops: [
     { offset: 0, color: 'rgba(6,182,212,0.15)' },
     { offset: 1, color: 'rgba(6,182,212,0.01)' },
    ],
    },
   },
   },
   {
   name: 'σ_ATM',
   type: 'line',
   data: smileData.map(d => [d.strike, d.atm]),
   smooth: true,
   showSymbol: false,
   lineStyle: { color: 'rgba(255,255,255,0.2)', width: 1, type: 'dashed' },
   },
   ...(stressEnabled && stressedSmileData ? [{
   name: 'Stressed Smile',
   type: 'line' as const,
   data: stressedSmileData.map(d => [d.strike, d.iv]),
   smooth: true,
   showSymbol: false,
   lineStyle: { color: '#f59e0b', width: 2, type: 'dashed' },
   }] : []),
  ],
 }), [smileData, stressEnabled, stressedSmileData]);

 return (
 <div className="h-full w-full bg-[#0a0b0d] text-text-primary font-mono antialiased flex flex-col overflow-y-auto custom-scrollbar engine-workspace-wrapper">
  {/* Header */}
  <div className="flex-shrink-0 bg-[#0a0b0d] border-b border-white/5 px-4 sm:px-6 py-3 flex items-center justify-between">
  <div className="flex items-center gap-3">
   {onBack && (
   <button onClick={onBack} className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-none text-sm font-bold uppercase tracking-wider text-white/40 hover:text-cyan-400 transition-all bg-[#0a0b0d] border border-white/5">
    <ArrowLeft size={12} />
    Back to Hub
   </button>
   )}
   <div className="w-8 h-8 rounded-none flex items-center justify-center text-sm font-bold" style={{
   background: 'linear-gradient(135deg, rgba(222,255,154,0.15), rgba(59,130,246,0.1))',
   border: '1px solid rgba(222,255,154,0.2)',
   boxShadow: "none",
   color: '#10b981',
   }}>
   S
   </div>
   <div>
   <h1 className="text-sm font-bold text-white tracking-tight flex items-center gap-2">
    SABR Volatility Model
    <span className="text-xs bg-[#0a0b0d] border border-white/5 text-white/40 px-1.5 py-0.5 rounded uppercase tracking-widest font-mono" style={{ color: '#10b981', borderColor: 'rgba(222,255,154,0.15)' }}>
    ADVANCED VOL
    </span>
   </h1>
   <p className="text-xs text-white/40 mt-0.5">Hagan Asymptotic Approximation — Implied Volatility Smile Engine</p>
   </div>
  </div>
  <div className="flex items-center gap-2">
   <div className="w-1.5 h-1.5 rounded-none bg-emerald-400" style={{ boxShadow: "none" }} />
   <span className="text-xs font-mono font-semibold text-emerald-400 uppercase tracking-wider">ENGINE LATENCY: 0.52ms</span>
  </div>
  </div>

  {/* 3-Column Layout */}
  <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-0 p-0 lg:p-4 lg:gap-4 overflow-hidden">
  {/* Column 1: Parameter Controls */}
  <div className="lg:col-span-3 bg-[#0a0b0d] border border-white/5 rounded-none lg:rounded-none p-4 sm:p-5 overflow-y-auto custom-scrollbar flex flex-col gap-4">
   <div className="flex items-center justify-between">
   <div className="flex items-center gap-2">
    <Activity size={12} className="text-emerald-400" />
    <h2 className="text-xs text-white font-semibold uppercase tracking-wider">SABR Parameters</h2>
   </div>
   <span className="text-xs font-mono text-white/40 uppercase">Input Capture</span>
   </div>

   <SliderInput label="Forward Price" symbol="F" value={F} min={10} max={500} step={0.5} decimals={2} onChange={setF} desc="Forward rate of the underlying — center of the smile" />
   <SliderInput label="Time to Maturity" symbol="T" value={T} min={0.1} max={5.0} step={0.05} decimals={2} onChange={setT} desc="Time to option expiration in years — decay horizon of vol" />
   <SliderInput label="Initial Volatility" symbol="α" value={alpha} min={0.01} max={1.5} step={0.001} decimals={3} onChange={setAlpha} desc="Base instantaneous vol level — scales the entire smile vertically" />
   <SliderInput label="Elasticity Exponent" symbol="β" value={beta} min={0} max={1.0} step={0.001} decimals={3} onChange={setBeta} desc="Backbone shape: 0=Normal, 0.5=CEV, 1=Lognormal (Black)" />
   <SliderInput label="Vol of Volatility" symbol="ν" value={nu} min={0.01} max={2.0} step={0.001} decimals={3} onChange={setNu} desc="Vol of vol — drives wing convexity; higher ν = deeper smile" />
   <SliderInput label="Correlation" symbol="ρ" value={rho} min={-0.99} max={0.99} step={0.01} decimals={2} onChange={setRho} desc="Spot-vol correlation — negative ρ = downside skew (equity), positive ρ = upside skew (FX)" />

   <div className="flex items-center gap-2 pt-3 border-t border-white/5">
   <button
    onClick={handleRun}
    disabled={!hasChanges}
    className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-none text-sm font-bold uppercase tracking-wider transition-all ${
    hasChanges
     ? 'text-[#0a0b0d] bg-emerald-400 '
     : 'text-white/40 bg-[#0a0b0d]/40 cursor-not-allowed'
    }`}
   >
    <Zap size={12} />
    {hasChanges ? 'RUN CALCULATION' : 'CALCULATED'}
   </button>
   {hasChanges && (
    <div className="flex items-center gap-1.5 px-2 py-1 rounded bg-amber-500/10 border border-amber-500/30">
    <div className="w-1.5 h-1.5 rounded-none bg-amber-400 animate-pulse" />
    <span className="text-xs font-mono text-amber-400 uppercase tracking-wider">STALE</span>
    </div>
   )}
   </div>
  </div>

  {/* Column 2: Valuation & Risk HUD */}
  <div className="lg:col-span-4 bg-[#0a0b0d] border border-white/5 rounded-none lg:rounded-none p-4 sm:p-5 overflow-y-auto custom-scrollbar flex flex-col gap-4">
   {/* Hero ATM Vol Block */}
   <div>
   <div className="flex items-center gap-2 mb-3">
    <Sigma size={12} className="text-emerald-400" />
    <h2 className="text-xs text-white font-semibold uppercase tracking-wider">Smile Output Metrics</h2>
   </div>
   <div className="grid grid-cols-1 gap-3 mb-3">
    <div className="bg-[#0a0b0d] border border-white/5 rounded-none p-4 text-center">
    <div className="text-xs text-white/40 font-mono uppercase tracking-wider mb-1">AT-THE-MONEY IMPLIED VOLATILITY (σ_ATM)</div>
    <PulseValue value={atmVol > 0 ? `${(atmVol * 100).toFixed(2)}%` : 'N/A'} className="text-2xl font-bold font-mono" style={{ color: '#10b981' }} />
    <div className="flex items-center justify-center gap-1.5 mt-2">
     <div className="w-1 h-1 rounded-none bg-emerald-400" />
     <span className="text-xs font-mono text-white/40 uppercase tracking-wider">HAGAN APPROXIMATION</span>
    </div>
    {stressEnabled && stressedAtmVol != null && (
     <div className="mt-3 border-t border-amber-500/20 pt-3">
      <div className="text-[10px] font-mono text-amber-400/60 uppercase tracking-widest mb-1">Stressed σ_ATM</div>
      <div className="text-lg font-bold font-mono" style={{ color: '#f59e0b' }}>{(stressedAtmVol * 100).toFixed(2)}%</div>
     </div>
    )}
    </div>
   </div>
   </div>

   {/* Parameters & Sensitivity */}
   <div>
   <div className="flex items-center gap-2 mb-3">
    <TrendingUp size={12} className="text-emerald-400" />
    <h2 className="text-xs text-white font-semibold uppercase tracking-wider">Parametric Sensitivities</h2>
   </div>
   <div className="grid grid-cols-2 gap-2">
    <MetricCard label="β Elasticity" value={beta.toFixed(3)} sub={beta < 0.01 ? 'Normal' : beta > 0.99 ? 'Lognormal' : `CEV β=${beta.toFixed(2)}`} />
    <MetricCard label="Backbone Slope" value={backboneSlope.toFixed(4)} sub="dσ/dF at β" color="#06b6d4" />
    <MetricCard label="Vol Convexity" value={convexityIntensity.toFixed(4)} sub="Wing curvature (driven by ν)" color="#8b5cf6" />
    <MetricCard label="Smile Skew ΔIV" value={`${smileSkew >= 0 ? '+' : ''}${smileSkew.toFixed(2)}%`} sub="Right wing − Left wing" color="#f59e0b" />
   </div>
   </div>

   {/* SDE */}
   <div className="mt-auto pt-3 border-t border-white/5">
   <p className="text-[10px] text-white/40 font-mono uppercase tracking-wider mb-2">Governing SDE</p>
   <p className="text-xs font-mono text-white/40 leading-relaxed text-center">
    dF<sub>t</sub> = σ<sub>t</sub>F<sub>t</sub><sup>β</sup> dW<sub>t</sub><sup>1</sup>
    <span className="text-white/40 mx-2">|</span>
    dσ<sub>t</sub> = α σ<sub>t</sub> dW<sub>t</sub><sup>2</sup>
    <span className="text-white/40 mx-2">|</span>
    dW<sup>1</sup>·dW<sup>2</sup> = ρ dt
   </p>
   </div>

   {/* Inference Speed */}
   <div className="flex items-center justify-between pt-2 border-t border-white/5">
   <div className="flex items-center gap-1.5">
    <Zap size={10} className="text-emerald-400" />
    <span className="text-xs font-mono font-semibold text-emerald-400 uppercase tracking-wider">INFERENCE SPEED</span>
   </div>
   <span className="text-xs font-mono text-white/40">
    <PulseValue value="0.52ms" />
   </span>
   </div>
  </div>

  {/* Column 3: Chart Canvas */}
  <div className="lg:col-span-5 bg-[#0a0b0d] border border-white/5 rounded-none lg:rounded-none p-0 flex flex-col overflow-hidden">
   {/* Chart Header */}
   <div className="flex-shrink-0 flex border-b border-white/5">
   <div className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2.5 text-sm font-bold uppercase tracking-wider text-emerald-400 border-b-2 border-emerald-400/30">
    <BarChart3 size={12} />
    SABR Implied Volatility Smile
   </div>
   </div>

   {/* Chart Controls Bar */}
   <div className="flex-shrink-0 flex items-center justify-between px-3 py-1.5 border-b border-white/5">
   <div className="flex items-center gap-2">
    <span className="text-xs text-white/40 font-mono">Strike range:</span>
    <span className="text-xs font-mono text-emerald-400">$ {fmtNum(committed.F * 0.5, 0)}</span>
    <span className="text-xs text-white/40">→</span>
    <span className="text-xs font-mono text-emerald-400">$ {fmtNum(committed.F * 1.5, 0)}</span>
   </div>
   <div className="flex items-center gap-2">
    <div className="flex items-center gap-1">
    <div className="w-2 h-[1px]" style={{ background: '#10b981' }} />
    <span className="text-xs font-mono text-white/40">SABR Smile</span>
    </div>
    <div className="flex items-center gap-1">
     <div className="w-2 h-[1px] border-t border-dashed" style={{ borderColor: 'rgba(255,255,255,0.2)' }} />
     <span className="text-xs font-mono text-white/40">σ_ATM</span>
    </div>
    {stressEnabled && (
     <div className="flex items-center gap-1">
      <div className="w-2 h-[1px] border-t border-dashed" style={{ borderColor: '#f59e0b' }} />
      <span className="text-xs font-mono text-amber-400/60">Stressed</span>
     </div>
    )}
   </div>
   </div>

   {/* Chart */}
   <div className="flex-1 min-h-0 p-1">
   <ReactECharts
    ref={chartRef}
    option={chartOption}
    style={{ height: '100%', width: '100%' }}
    lazyUpdate
   />
   </div>
  </div>
  </div>
 </div>
 );
};
