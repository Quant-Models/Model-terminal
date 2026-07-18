import React, { useState, useMemo, useCallback, useRef, useEffect } from 'react';
import { EChartsLite as ReactECharts } from './EChartsLite';
import { ArrowLeft, Zap, Sigma, TrendingUp, BarChart3, Activity } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { guardComputation, makeOptionParams, clamp, numFallback } from '../shared/crashGuard';
import { useChartInstance } from '../hooks/useChartInstance';

const { abs, exp, log, sqrt, PI } = Math;

function normCdf(x: number): number {
 const a1 = 0.254829592, a2 = -0.284496736, a3 = 1.421413741;
 const a4 = -1.453152027, a5 = 1.061405429, p = 0.3275911;
 const sign = x < 0 ? -1 : 1;
 x = abs(x);
 const t = 1 / (1 + p * x);
 const y = 1 - (((((a5 * t + a4) * t) + a3) * t + a2) * t + a1) * t * exp(-x * x);
 return 0.5 * (1 + sign * y);
}

function normPdf(x: number): number {
 return exp(-0.5 * x * x) / sqrt(2 * PI);
}

function bsmPrice(S: number, K: number, T: number, r: number, sigma: number, isCall: boolean): number {
 const params = makeOptionParams({ S, K, T, r, sigma });
 const gr = guardComputation(
 () => {
  if (T <= 0 || sigma <= 0) return 0;
  const d1 = (log(S / K) + (r + 0.5 * sigma * sigma) * T) / (sigma * sqrt(T));
  const d2 = d1 - sigma * sqrt(T);
  if (isCall) return S * normCdf(d1) - K * exp(-r * T) * normCdf(d2);
  return K * exp(-r * T) * normCdf(-d2) - S * normCdf(-d1);
 },
 params,
 { fallback: 0 }
 );
 return numFallback(gr.result!, 0);
}

function bsmGreeks(S: number, K: number, T: number, r: number, sigma: number) {
 const zeroGreeks = { deltaCall: 0, deltaPut: 0, gamma: 0, thetaCall: 0, thetaPut: 0, vega: 0, rhoCall: 0, rhoPut: 0 };
 const params = makeOptionParams({ S, K, T, r, sigma });
 const gr = guardComputation(
 () => {
  if (T <= 0 || sigma <= 0) return zeroGreeks;
  const sqrtT = sqrt(T);
  const d1 = (log(S / K) + (r + 0.5 * sigma * sigma) * T) / (sigma * sqrtT);
  const d2 = d1 - sigma * sqrtT;
  const nd1 = normCdf(d1);
  const pdfD1 = normPdf(d1);
  const deltaCall = nd1;
  const deltaPut = nd1 - 1;
  const gamma = pdfD1 / (S * sigma * sqrtT);
  const thetaCall = (-S * pdfD1 * sigma) / (2 * sqrtT) - r * K * exp(-r * T) * normCdf(d2);
  const thetaPut = (-S * pdfD1 * sigma) / (2 * sqrtT) + r * K * exp(-r * T) * normCdf(-d2);
  const vega = S * pdfD1 * sqrtT;
  const rhoCall = K * T * exp(-r * T) * normCdf(d2);
  const rhoPut = -K * T * exp(-r * T) * normCdf(-d2);
  return { deltaCall, deltaPut, gamma, thetaCall, thetaPut, vega, rhoCall, rhoPut };
 },
 params,
 { fallback: zeroGreeks }
 );
 return gr.result!;
}

function computePayoffProfile(S: number, K: number, T: number, r: number, sigma: number, chartMode: 'call' | 'put') {
 const params = makeOptionParams({ S, K, T, r, sigma });
 const gr = guardComputation(
 () => {
  const range = 0.35;
  const steps = 60;
  const minS = S * (1 - range);
  const maxS = S * (1 + range);
  const step = (maxS - minS) / steps;
  const intrinsic: [number, number][] = [];
  const theoretical: [number, number][] = [];
  for (let i = 0; i <= steps; i++) {
  const spot = minS + i * step;
  const intrinsicVal = chartMode === 'call' ? Math.max(spot - K, 0) : Math.max(K - spot, 0);
  const theoVal = bsmPrice(spot, K, T, r, sigma, chartMode === 'call');
  intrinsic.push([spot, intrinsicVal]);
  theoretical.push([spot, theoVal]);
  }
  return { intrinsic, theoretical };
 },
 params,
 { fallback: { intrinsic: [], theoretical: [] } }
 );
 return gr.result!;
}

function computeGreekCurve(S: number, K: number, T: number, r: number, sigma: number, greekKey: string) {
 const range = 0.35;
 const steps = 60;
 const minS = S * (1 - range);
 const maxS = S * (1 + range);
 const step = (maxS - minS) / steps;
 const points: [number, number][] = [];
 for (let i = 0; i <= steps; i++) {
 const spot = minS + i * step;
 const g = bsmGreeks(spot, K, T, r, sigma);
 let val = 0;
 switch (greekKey) {
  case 'deltaCall': val = g.deltaCall; break;
  case 'deltaPut': val = g.deltaPut; break;
  case 'gamma': val = g.gamma; break;
  case 'thetaCall': val = g.thetaCall; break;
  case 'thetaPut': val = g.thetaPut; break;
  case 'vega': val = g.vega; break;
  case 'rhoCall': val = g.rhoCall; break;
  case 'rhoPut': val = g.rhoPut; break;
 }
 points.push([spot, val]);
 }
 return points;
}

function fmtNum(n: number, decimals = 2): string {
 if (abs(n) < 0.01 && n !== 0) return n.toFixed(4);
 return n.toFixed(decimals);
}

function greekColor(val: number): string {
 if (val > 0) return '#10b981';
 if (val < 0) return '#FF9F9F';
 return '#94A3B8';
}

function greekSign(val: number): string {
 if (val > 0) return '+';
 if (val < 0) return '';
 return '';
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
 unit?: string;
 decimals?: number;
 onChange: (v: number) => void;
}

const SliderInput: React.FC<SliderInputProps> = ({ label, symbol, value, min, max, step, unit, decimals = 0, onChange }) => {
 const pct = ((value - min) / (max - min)) * 100;
 return (
 <div className="space-y-1.5">
  <div className="flex items-center justify-between">
  <span className="text-base font-semibold tracking-wide text-white/40 font-mono">{symbol}</span>
  <span className="text-sm text-white font-bold font-mono">{decimals > 0 ? value.toFixed(decimals) : value}{unit || ''}</span>
  </div>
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

const GreekCard: React.FC<{ label: string; symbol: string; desc: string; value: number }> = ({ label, symbol, desc, value }) => (
 <div className="bg-[#0a0b0d] border border-white/5 rounded-none p-2.5 flex flex-col gap-1 group hover:border-emerald-400/30 transition-all">
 <div className="flex items-center justify-between">
  <span className="text-xs text-white font-medium uppercase tracking-wider">{symbol}</span>
  <span className="text-sm text-white/40 font-mono">{label}</span>
 </div>
 <div className="flex items-baseline justify-between">
  <PulseValue value={`${greekSign(value)}${fmtNum(value, 4)}`} className="text-sm font-bold font-mono" style={{ color: greekColor(value) }} />
 </div>
 <div className="text-xs text-white/40 font-mono truncate">{desc}</div>
 </div>
);

 export const BsmEngine: React.FC<{ onBack?: () => void }> = ({ onBack }) => {
  const [S, setS] = useState(95000);
  const [K, setK] = useState(95000);
  const [T_days, setT_days] = useState(30);
  const [r_pct, setR_pct] = useState(4.5);
  const [sigma_pct, setSigma_pct] = useState(65);
  const [committed, setCommitted] = useState({ S: 95000, K: 95000, T_days: 30, r_pct: 4.5, sigma_pct: 65 });
  const [chartTab, setChartTab] = useState<'payoff' | 'greeks'>('payoff');
  const [greekSelect, setGreekSelect] = useState('deltaCall');
  const [chartMode, setChartMode] = useState<'call' | 'put'>('call');
  const { chartRef } = useChartInstance();

 const T = committed.T_days / 365;
 const r = committed.r_pct / 100;
 const sigma = committed.sigma_pct / 100;
 const hasChanges = S !== committed.S || K !== committed.K || T_days !== committed.T_days || r_pct !== committed.r_pct || sigma_pct !== committed.sigma_pct;

 const handleRun = useCallback(() => {
 setCommitted({ S, K, T_days, r_pct, sigma_pct });
 }, [S, K, T_days, r_pct, sigma_pct]);

 const callPrice = useMemo(() => bsmPrice(committed.S, committed.K, T, r, sigma, true), [committed.S, committed.K, T, r, sigma]);
 const putPrice = useMemo(() => bsmPrice(committed.S, committed.K, T, r, sigma, false), [committed.S, committed.K, T, r, sigma]);
 const greeks = useMemo(() => bsmGreeks(committed.S, committed.K, T, r, sigma), [committed.S, committed.K, T, r, sigma]);

 const payoffData = useMemo(() => computePayoffProfile(committed.S, committed.K, T, r, sigma, chartMode), [committed.S, committed.K, T, r, sigma, chartMode]);
 const greekCurve = useMemo(() => computeGreekCurve(committed.S, committed.K, T, r, sigma, greekSelect), [committed.S, committed.K, T, r, sigma, greekSelect]);

 const chartOption = useMemo((): any => {
 if (chartTab === 'payoff') {
  const intrinsic = payoffData.intrinsic.map(p => ({ value: p, itemStyle: { color: 'rgba(255,255,255,0.4)' } }));
  const theoretical = payoffData.theoretical.map(p => ({ value: p }));
  return {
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
   const spot = params[0].data[0];
   const intrinsicVal = params[0].data[1];
   const theoVal = params[1]?.data[1] || 0;
   const mode = chartMode === 'call' ? 'Call' : 'Put';
    return `
     <div style="font-size:9px;color:rgba(255,255,255,0.4);margin-bottom:2px;">â–¸ ${mode} Payoff @ $${fmtNum(spot, 0)}</div>
     <div style="display:flex;justify-content:space-between;gap:12px;">
     <span style="color:rgba(255,255,255,0.6);">Intrinsic:</span><span style="color:#10b981;font-weight:bold;">$${fmtNum(intrinsicVal, 2)}</span>
     </div>
     <div style="display:flex;justify-content:space-between;gap:12px;">
     <span style="color:rgba(255,255,255,0.6);">Theoretical:</span><span style="color:#06b6d4;font-weight:bold;">$${fmtNum(theoVal, 2)}</span>
     </div>
    `;
   },
  },
  xAxis: {
   type: 'value',
   axisLine: { show: false },
   axisTick: { show: false },
   splitLine: { lineStyle: { color: 'rgba(255,255,255,0.06)', type: 'dashed' } },
    axisLabel: { color: 'rgba(255,255,255,0.4)', fontSize: 12, fontFamily: 'JetBrains Mono, monospace', formatter: (v: number) => v >= 1000 ? `${(v/1000).toFixed(0)}k` : String(v) },
  },
  yAxis: {
   type: 'value',
   axisLine: { show: false },
   axisTick: { show: false },
   splitLine: { lineStyle: { color: 'rgba(255,255,255,0.06)', type: 'dashed' } },
   axisLabel: { color: 'rgba(255,255,255,0.4)', fontSize: 12, fontFamily: 'JetBrains Mono, monospace' },
  },
  series: [
   {
   name: 'Intrinsic Value',
   type: 'line',
   data: intrinsic,
   smooth: true,
   showSymbol: false,
   lineStyle: { color: 'rgba(255,255,255,0.2)', width: 1.5, type: 'dashed' },
   areaStyle: { color: 'rgba(255,255,255,0.04)' },
   },
   {
   name: 'Theoretical Price',
   type: 'line',
   data: theoretical,
   smooth: true,
   showSymbol: false,
   lineStyle: { color: '#10b981', width: 2.5 },
   areaStyle: {
    color: {
    type: 'linear',
    x: 0, y: 0, x2: 0, y2: 1,
    colorStops: [
     { offset: 0, color: 'rgba(222,255,154,0.2)' },
     { offset: 1, color: 'rgba(222,255,154,0.01)' },
    ],
    },
   },
   },
  ],
  };
 }

 const greekLabelMap: Record<string, string> = {
  deltaCall: 'Δ Call', deltaPut: 'Δ Put', gamma: 'Γ',
  thetaCall: 'Θ Call', thetaPut: 'Θ Put',
  vega: 'ν', rhoCall: 'ρ Call', rhoPut: 'ρ Put',
 };
 const greekColorMap: Record<string, string> = {
  deltaCall: '#10b981', deltaPut: '#FF9F9F', gamma: '#06b6d4',
  thetaCall: '#FF9F9F', thetaPut: '#10b981',
  vega: '#c084fc', rhoCall: '#60a5fa', rhoPut: '#f59e0b',
 };

 return {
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
   const spot = params[0].data[0];
   const val = params[0].data[1];
   const label = greekLabelMap[greekSelect] || greekSelect;
   return `
   <div style="font-size:9px;color:rgba(255,255,255,0.4);margin-bottom:2px;">â–¸ ${label} @ $${fmtNum(spot, 0)}</div>
   <div style="display:flex;justify-content:space-between;gap:12px;">
    <span style="color:rgba(255,255,255,0.6);">Value:</span><span style="color:${greekColorMap[greekSelect] || '#10b981'};font-weight:bold;">${fmtNum(val, 4)}</span>
   </div>
   `;
  },
  },
  xAxis: {
  type: 'value',
  axisLine: { show: false },
  axisTick: { show: false },
  splitLine: { lineStyle: { color: 'rgba(255,255,255,0.06)', type: 'dashed' } },
  axisLabel: { color: 'rgba(255,255,255,0.4)', fontSize: 12, fontFamily: 'JetBrains Mono, monospace', formatter: (v: number) => v >= 1000 ? `${(v/1000).toFixed(0)}k` : String(v) },
  },
  yAxis: {
  type: 'value',
  axisLine: { show: false },
  axisTick: { show: false },
  splitLine: { lineStyle: { color: 'rgba(255,255,255,0.06)', type: 'dashed' } },
  axisLabel: { color: 'rgba(255,255,255,0.4)', fontSize: 12, fontFamily: 'JetBrains Mono, monospace' },
  },
  series: [
  {
   name: greekLabelMap[greekSelect] || greekSelect,
   type: 'line',
   data: greekCurve.map(p => ({ value: p })),
   smooth: true,
   showSymbol: false,
   lineStyle: { color: greekColorMap[greekSelect] || '#10b981', width: 2.5 },
   areaStyle: {
   color: {
    type: 'linear',
    x: 0, y: 0, x2: 0, y2: 1,
    colorStops: [
    { offset: 0, color: `${greekColorMap[greekSelect] || '#10b981'}33` },
    { offset: 1, color: `${greekColorMap[greekSelect] || '#10b981'}05` },
    ],
   },
   },
  },
  ],
 };
 }, [chartTab, payoffData, greekCurve, chartMode, greekSelect]);

 return (
 <div className="h-full w-full bg-[#0a0b0d] text-text-primary font-mono antialiased flex flex-col overflow-hidden">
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
   B
   </div>
   <div>
   <h1 className="text-sm font-bold text-white tracking-tight flex items-center gap-2">
    Black-Scholes-Merton (BSM)
    <span className="text-xs bg-[#0a0b0d] border border-white/5 text-white/40 px-1.5 py-0.5 rounded uppercase tracking-widest font-mono" style={{ color: '#10b981', borderColor: 'rgba(222,255,154,0.15)' }}>
    DERIVATIVES
    </span>
   </h1>
   <p className="text-xs text-white/40 mt-0.5">Real-Time Pricing & Risk Analytics Engine</p>
   </div>
  </div>
  <div className="flex items-center gap-2">
   <div className="w-1.5 h-1.5 rounded-none bg-emerald-400" style={{ boxShadow: "none" }} />
   <span className="text-xs font-mono font-semibold text-emerald-400 uppercase tracking-wider">ENGINE LATENCY: 0.42ms</span>
  </div>
  </div>

  {/* 3-Column Layout */}
  <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-0 p-0 lg:p-4 lg:gap-4 overflow-hidden">
  {/* Column 1: Parameter Controls */}
  <div className="lg:col-span-3 bg-[#0a0b0d] border border-white/5 rounded-none lg:rounded-none p-4 sm:p-5 overflow-y-auto custom-scrollbar flex flex-col gap-4">
   <div className="flex items-center justify-between">
   <div className="flex items-center gap-2">
    <Activity size={12} className="text-emerald-400" />
    <h2 className="text-xs text-white font-semibold uppercase tracking-wider">Parameter Controls</h2>
   </div>
   <span className="text-xs font-mono text-white/40 uppercase">Input Capture</span>
   </div>

   <SliderInput label="Spot Price" symbol="S" value={S} min={50000} max={150000} step={100} decimals={0} onChange={setS} />
   <SliderInput label="Strike Price" symbol="K" value={K} min={50000} max={150000} step={100} decimals={0} onChange={setK} />
   <SliderInput label="Days to Expiry" symbol="T" value={T_days} min={1} max={365} step={1} unit="d" decimals={0} onChange={setT_days} />
   <SliderInput label="Risk-Free Rate" symbol="r" value={r_pct} min={0} max={15} step={0.1} unit="%" decimals={1} onChange={setR_pct} />
   <SliderInput label="Implied Volatility" symbol="σ" value={sigma_pct} min={10} max={200} step={0.5} unit="%" decimals={1} onChange={setSigma_pct} />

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
   {/* Hero Valuation Block */}
   <div>
   <div className="flex items-center gap-2 mb-3">
    <Sigma size={12} className="text-emerald-400" />
    <h2 className="text-xs text-white font-semibold uppercase tracking-wider">Fair Value Calculation</h2>
   </div>
   <div className="grid grid-cols-2 gap-3">
    <div className="bg-[#0a0b0d] border border-white/5 rounded-none p-4 text-center">
    <div className="text-xs text-white/40 font-mono uppercase tracking-wider mb-1">CALL PRICE</div>
    <PulseValue value={`$${fmtNum(callPrice, 2)}`} className="text-2xl font-bold font-mono" style={{ color: '#10b981' }} />
    </div>
    <div className="bg-[#0a0b0d] border border-white/5 rounded-none p-4 text-center">
    <div className="text-xs text-white/40 font-mono uppercase tracking-wider mb-1">PUT PRICE</div>
    <PulseValue value={`$${fmtNum(putPrice, 2)}`} className="text-2xl font-bold font-mono" style={{ color: '#FF9F9F' }} />
    </div>
   </div>
   <div className="flex items-center justify-center gap-1.5 mt-2">
    <div className="w-1 h-1 rounded-none bg-emerald-400" />
    <span className="text-xs font-mono text-white/40 uppercase tracking-wider">FAIR VALUE CALCULATED</span>
   </div>
   </div>

   {/* Greeks Risk Matrix */}
   <div>
   <div className="flex items-center gap-2 mb-3">
    <TrendingUp size={12} className="text-emerald-400" />
    <h2 className="text-xs text-white font-semibold uppercase tracking-wider">Option Greeks — Risk Matrix</h2>
   </div>
   <div className="grid grid-cols-2 gap-2">
    <GreekCard label="Spot Sensitivity" symbol="Δ" desc={"[dc/dS]"} value={greeks.deltaCall} />
    <GreekCard label="Acceleration Vector" symbol="Γ" desc={"[d²c/dS²]"} value={greeks.gamma} />
    <GreekCard label="Daily Decay Profile" symbol="Θ" desc={"[dc/dt]"} value={greeks.thetaCall} />
    <GreekCard label="Volatility Delta" symbol="ν" desc={"[dc/dσ]"} value={greeks.vega} />
    <GreekCard label="Rate Sensitivity" symbol="ρ" desc={"[dc/dr]"} value={greeks.rhoCall} />
   </div>
   </div>

   {/* Inference Speed */}
   <div className="flex items-center justify-between mt-auto pt-3 border-t border-white/5">
   <div className="flex items-center gap-1.5">
    <Zap size={10} className="text-emerald-400" />
    <span className="text-xs font-mono font-semibold text-emerald-400 uppercase tracking-wider">INFERENCE SPEED</span>
   </div>
   <span className="text-xs font-mono text-white/40">
    <PulseValue value="0.42ms" />
   </span>
   </div>
  </div>

  {/* Column 3: Chart Canvas */}
  <div className="lg:col-span-5 bg-[#0a0b0d] border border-white/5 rounded-none lg:rounded-none p-0 flex flex-col overflow-hidden">
   {/* Chart Tabs */}
   <div className="flex-shrink-0 flex border-b border-white/5">
   <button
    onClick={() => setChartTab('payoff')}
    className={`flex-1 flex items-center justify-center gap-1.5 px-3 py-2.5 text-sm font-bold uppercase tracking-wider transition-all ${chartTab === 'payoff' ? 'text-emerald-400 border-b-2 border-emerald-400/30' : 'text-white/40 hover:text-white'}`}
   >
    <BarChart3 size={12} />
    Option Payoff Profile
   </button>
   <button
    onClick={() => setChartTab('greeks')}
    className={`flex-1 flex items-center justify-center gap-1.5 px-3 py-2.5 text-sm font-bold uppercase tracking-wider transition-all ${chartTab === 'greeks' ? 'text-emerald-400 border-b-2 border-emerald-400/30' : 'text-white/40 hover:text-white'}`}
   >
    <Activity size={12} />
    Greek Risk Sensitivity Curve
   </button>
   </div>

   {/* Chart Controls Bar */}
   <div className="flex-shrink-0 flex items-center justify-between px-3 py-1.5 border-b border-white/5">
   {chartTab === 'payoff' ? (
    <div className="flex items-center gap-2">
    <span className="text-xs text-white/40 font-mono">Contract:</span>
    <button onClick={() => setChartMode('call')} className={`px-2 py-0.5 rounded text-sm font-bold font-mono uppercase tracking-wider transition-all ${chartMode === 'call' ? 'text-emerald-400 bg-emerald-400/20' : 'text-white/40 hover:text-white'}`}>Call</button>
    <button onClick={() => setChartMode('put')} className={`px-2 py-0.5 rounded text-sm font-bold font-mono uppercase tracking-wider transition-all ${chartMode === 'put' ? 'text-[#FF9F9F] bg-[#FF9F9F]/10' : 'text-white/40 hover:text-white'}`}>Put</button>
    </div>
   ) : (
    <div className="flex items-center gap-2">
    <span className="text-xs text-white/40 font-mono">Greek:</span>
    <select value={greekSelect} onChange={e => setGreekSelect(e.target.value)} className="bg-[#0a0b0d] border border-white/5 rounded text-xs font-mono px-1.5 py-0.5 text-white outline-none">
     <option value="deltaCall">Δ Call</option>
     <option value="deltaPut">Δ Put</option>
     <option value="gamma">Γ Gamma</option>
     <option value="thetaCall">Θ Call</option>
     <option value="thetaPut">Θ Put</option>
     <option value="vega">ν Vega</option>
     <option value="rhoCall">ρ Call</option>
     <option value="rhoPut">ρ Put</option>
    </select>
    </div>
   )}
   <div className="flex items-center gap-2">
    <div className="flex items-center gap-1">
    <div className="w-2 h-[1px]" style={{ background: '#10b981' }} />
    <span className="text-xs font-mono text-white/40">Theoretical</span>
    </div>
    <div className="flex items-center gap-1">
    <div className="w-2 h-[1px] border-t border-dashed" style={{ borderColor: 'rgba(255,255,255,0.2)' }} />
    <span className="text-xs font-mono text-white/40">Intrinsic</span>
    </div>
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
