import React from 'react';
import { ResponsiveContainer, LineChart, Line, ComposedChart, Area, AreaChart, BarChart, Bar, Scatter, XAxis, YAxis, Tooltip, CartesianGrid, ReferenceLine, Legend } from 'recharts';

/* ─── Recharts Visualizations ─── */

const chartStyles = {
 bg: '#0a0b0d', tooltip: { backgroundColor: '#0a0b0d', borderColor: 'rgba(255,255,255,0.1)', borderRadius: '0', fontSize: '11px', padding: '6px 10px' },
 axis: { stroke: 'rgba(255,255,255,0.4)', tickFill: 'rgba(255,255,255,0.4)', tickSize: 8, nameColor: 'rgba(255,255,255,0.4)', nameSize: 9 },
};

export function SimulationPreview({ modelId, color }: { modelId: string; color: string }) {
 switch (modelId) {
 case 'BLACK_SCHOLES': return <BlackScholesChart color={color} />;
 case 'HESTON': return <HestonChart color={color} />;
 case 'GARCH': return <GarchChart color={color} />;
 case 'OU_PROCESS': return <OUChart color={color} />;
 case 'SABR': return <SABRChart color={color} />;
 case 'CAPM': return <CAPMChart color={color} />;
 case 'FAMA_FRENCH':
 case 'BLACK_LITTERMAN': return <FactorChart color={color} />;
 case 'MVO': return <FrontierChart color={color} />;
 case 'VAR': return <VaRChart color={color} />;
 case 'XGBOOST':
 case 'RANDOM_FOREST': return <EnsembleChart />;
 case 'LSTM':
 case 'KALMAN_FILTER': return <RecurrentChart color={color} />;
 case 'DEEP_HEDGING_RL': return <PolicyChart color={color} />;
 default: return <DefaultChart color={color} />;
 }
}

function BlackScholesChart({ color }: { color: string }) {
 const S = 100, K = 105, days = 182, r = 0.05, sigma = 0.25;
 const T = days / 365, sqrtT = Math.sqrt(T);
 const data = Array.from({ length: 101 }, (_, i) => {
 const price = (i / 100) * 200;
 const intrinsic = Math.max(0, price - K);
 const d1 = (Math.log(price / K) + (r + sigma * sigma / 2) * T) / (sigma * sqrtT);
 const d2 = d1 - sigma * sqrtT;
 const premium = price * normCdf(d1) - K * Math.exp(-r * T) * normCdf(d2);
 return { price, intrinsic, premium };
 });
 return (
 <div className="w-full h-full" style={{ background: chartStyles.bg, borderRadius: 0 }}>
  <ResponsiveContainer width="100%" height="100%">
  <LineChart data={data} margin={{ top: 4, right: 8, bottom: 2, left: 0 }}>
   <CartesianGrid stroke="rgba(255,255,255,0.04)" opacity={0.2} strokeDasharray="3 3" />
   <XAxis dataKey="price" tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 8 }} axisLine={false} tickFormatter={(v: number) => `${v}`} />
   <Tooltip contentStyle={chartStyles.tooltip} labelFormatter={(l: number) => `S=$${l}`} formatter={(v: number, n: string) => [`$${v.toFixed(2)}`, n === 'premium' ? 'Theoretical Premium' : 'Intrinsic Value']} />
   <Legend wrapperStyle={{ fontSize: '8px' }} formatter={(v: string) => <span style={{ color: 'rgba(255,255,255,0.4)', fontSize: '8px' }}>{v === 'premium' ? 'Premium' : 'Intrinsic'}</span>} />
   <Line type="monotone" dataKey="intrinsic" stroke="rgba(255,255,255,0.4)" strokeWidth={1.2} strokeDasharray="5 3" dot={false} name="intrinsic" />
   <Line type="monotone" dataKey="premium" stroke="#10b981" strokeWidth={2} dot={false} name="premium" />
   <ReferenceLine x={S} stroke="#fff" strokeWidth={0.6} strokeDasharray="2 2" label={{ value: 'S', position: 'top', fill: '#fff', fontSize: 8, fontFamily: 'monospace' }} />
   <ReferenceLine x={K} stroke="#f59e0b" strokeWidth={0.6} strokeDasharray="3 2" label={{ value: 'K', position: 'bottom', fill: '#f59e0b', fontSize: 8, fontFamily: 'monospace' }} />
  </LineChart>
  </ResponsiveContainer>
 </div>
 );
}

function HestonChart({ color }: { color: string }) {
 const data = Array.from({ length: 80 }, (_, t) => ({
 t, path1: 100 + 15 * Math.sin(t * 0.15) + (Math.random() - 0.5) * 8,
 path2: 100 + 10 * Math.cos(t * 0.12) + (Math.random() - 0.5) * 12,
 path3: 100 + 20 * Math.sin(t * 0.08 + 1) + (Math.random() - 0.5) * 6,
 }));
 return (
 <div className="w-full h-full" style={{ background: chartStyles.bg }}>
  <ResponsiveContainer width="100%" height="100%">
  <LineChart data={data} margin={{ top: 4, right: 8, bottom: 2, left: 0 }}>
   <CartesianGrid stroke="rgba(255,255,255,0.04)" opacity={0.15} strokeDasharray="3 3" />
   <XAxis dataKey="t" tick={false} axisLine={false} />
   <Tooltip contentStyle={chartStyles.tooltip} />
   <Line type="monotone" dataKey="path1" stroke={color} strokeWidth={1} dot={false} opacity={0.6} />
   <Line type="monotone" dataKey="path2" stroke="#10b981" strokeWidth={1} dot={false} opacity={0.5} />
   <Line type="monotone" dataKey="path3" stroke="#06b6d4" strokeWidth={1.2} dot={false} opacity={0.7} />
  </LineChart>
  </ResponsiveContainer>
 </div>
 );
}

function GarchChart({ color }: { color: string }) {
 const data = Array.from({ length: 61 }, (_, i) => {
 const t = i - 40;
 const hist = t <= 0 ? 0.015 + 0.01 * Math.sin(t * 0.2) + 0.005 * (Math.random() - 0.5) : null;
 const f = t > 0 ? 0.015 + 0.005 * (1 - Math.exp(-t * 0.15)) : null;
 const upper = f ? f + 0.008 * Math.sqrt(t / 20) : null;
 const lower = f ? f - 0.008 * Math.sqrt(t / 20) : null;
 return { t, historical: hist, forecast: f, upper95: upper, lower95: lower };
 });
 return (
 <div className="w-full h-full" style={{ background: chartStyles.bg }}>
  <ResponsiveContainer width="100%" height="100%">
  <ComposedChart data={data} margin={{ top: 4, right: 8, bottom: 2, left: 0 }}>
   <CartesianGrid stroke="rgba(255,255,255,0.04)" opacity={0.2} strokeDasharray="3 3" />
   <XAxis dataKey="t" tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 8 }} tickFormatter={(v: number) => v <= 0 ? `t${v}` : `+${v}`} />
   <Tooltip contentStyle={chartStyles.tooltip} formatter={(v: number) => (v * 100).toFixed(1) + '%'} />
   <Area type="monotone" dataKey="upper95" fill="#10b981" stroke="none" fillOpacity={0.08} />
   <Area type="monotone" dataKey="lower95" fill="#0a0b0d" stroke="none" />
   <Line type="monotone" dataKey="historical" stroke="#06b6d4" strokeWidth={1.5} dot={false} name="Conditional Vol" />
   <Line type="monotone" dataKey="forecast" stroke="#06b6d4" strokeWidth={2} dot={false} strokeDasharray="4 2" name="Forecast σ" />
   <ReferenceLine x={0} stroke="rgba(255,255,255,0.4)" strokeWidth={1} strokeDasharray="6 3" />
  </ComposedChart>
  </ResponsiveContainer>
 </div>
 );
}

function OUChart({ color }: { color: string }) {
 const data = Array.from({ length: 60 }, (_, t) => ({
 t, path1: 50 + (60 - 50) * Math.exp(-1.85 * t / 60) + 12 * (Math.random() - 0.5) * Math.exp(-1.85 * t / 120),
 path2: 50 + (40 - 50) * Math.exp(-1.85 * t / 60) + 10 * (Math.random() - 0.5) * Math.exp(-1.85 * t / 120),
 path3: 50 + (70 - 50) * Math.exp(-1.85 * t / 60) + 15 * (Math.random() - 0.5) * Math.exp(-1.85 * t / 120),
 }));
 return (
 <div className="w-full h-full" style={{ background: chartStyles.bg }}>
  <ResponsiveContainer width="100%" height="100%">
  <ComposedChart data={data} margin={{ top: 4, right: 8, bottom: 2, left: 0 }}>
   <CartesianGrid stroke="rgba(255,255,255,0.04)" opacity={0.15} />
   <XAxis tick={false} axisLine={false} />
   <Tooltip contentStyle={chartStyles.tooltip} />
   <Line type="monotone" dataKey="path1" stroke={color} strokeWidth={1} dot={false} opacity={0.6} />
   <Line type="monotone" dataKey="path2" stroke="#10b981" strokeWidth={1} dot={false} opacity={0.5} />
   <Line type="monotone" dataKey="path3" stroke="#06b6d4" strokeWidth={1.2} dot={false} opacity={0.7} />
   <ReferenceLine y={50} stroke={color} strokeWidth={0.6} strokeDasharray="4 4" opacity={0.4} />
  </ComposedChart>
  </ResponsiveContainer>
 </div>
 );
}

function SABRChart({ color }: { color: string }) {
 const data = Array.from({ length: 50 }, (_, i) => {
 const k = 50 + i * 2;
 const smile = 0.15 + 0.08 * Math.pow((k - 100) / 50, 2);
 return { strike: k, iv: smile };
 });
 return (
 <div className="w-full h-full" style={{ background: chartStyles.bg }}>
  <ResponsiveContainer width="100%" height="100%">
  <LineChart data={data} margin={{ top: 4, right: 8, bottom: 2, left: 0 }}>
   <CartesianGrid stroke="rgba(255,255,255,0.04)" opacity={0.2} />
   <XAxis dataKey="strike" tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 8 }} axisLine={false} />
   <Tooltip contentStyle={chartStyles.tooltip} formatter={(v: number) => (v * 100).toFixed(1) + '%'} />
   <Line type="monotone" dataKey="iv" stroke={color} strokeWidth={2} dot={false} />
  </LineChart>
  </ResponsiveContainer>
 </div>
 );
}

function CAPMChart({ color }: { color: string }) {
 const rf = 0.045, beta = 1.2, rm = 0.09;
 const smlData = Array.from({ length: 26 }, (_, i) => {
 const b = i * 0.1;
 return { beta: b, er: (rf + b * (rm - rf)) * 100 };
 });
 return (
 <div className="w-full h-full" style={{ background: chartStyles.bg }}>
  <ResponsiveContainer width="100%" height="100%">
  <ComposedChart data={smlData} margin={{ top: 6, right: 8, bottom: 2, left: 0 }}>
   <CartesianGrid stroke="rgba(255,255,255,0.04)" opacity={0.2} strokeDasharray="3 3" />
   <XAxis dataKey="beta" tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 8 }} domain={[0, 2.5]} axisLine={false} />
   <Tooltip contentStyle={chartStyles.tooltip} formatter={(v: number) => v.toFixed(2) + '%'} />
   <Line type="monotone" dataKey="er" stroke="#06b6d4" strokeWidth={2} dot={false} />
   <ReferenceLine x={beta} stroke="rgba(222,255,154,0.2)" strokeDasharray="3 2" />
   <Scatter data={[{ beta, er: (rf + beta * (rm - rf)) * 100 }]} fill="#10b981" />
  </ComposedChart>
  </ResponsiveContainer>
 </div>
 );
}

function FactorChart({ color }: { color: string }) {
 const data = [
 { factor: 'MKT-RF', loading: 0.92 }, { factor: 'SMB', loading: -0.18 },
 { factor: 'HML', loading: 0.34 }, { factor: 'RMW', loading: 0.12 },
 { factor: 'CMA', loading: -0.08 },
 ];
 return (
 <div className="w-full h-full" style={{ background: chartStyles.bg }}>
  <ResponsiveContainer width="100%" height="100%">
  <BarChart data={data} margin={{ top: 4, right: 8, bottom: 2, left: 0 }}>
   <CartesianGrid stroke="rgba(255,255,255,0.04)" opacity={0.15} />
   <XAxis dataKey="factor" tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 8 }} axisLine={false} />
   <Tooltip contentStyle={chartStyles.tooltip} />
   <Bar dataKey="loading" fill={color} />
  </BarChart>
  </ResponsiveContainer>
 </div>
 );
}

function FrontierChart({ color }: { color: string }) {
 const frontier = Array.from({ length: 50 }, (_, i) => {
 const risk = 5 + i * 0.5;
 const ret = 8 + 0.7 * risk - 0.008 * risk * risk + (Math.random() - 0.5) * 0.2;
 return { risk, ret };
 });
 return (
 <div className="w-full h-full" style={{ background: chartStyles.bg }}>
  <ResponsiveContainer width="100%" height="100%">
  <LineChart data={frontier} margin={{ top: 4, right: 8, bottom: 2, left: 0 }}>
   <CartesianGrid stroke="rgba(255,255,255,0.04)" opacity={0.15} />
   <XAxis tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 8 }} axisLine={false} />
   <Tooltip contentStyle={chartStyles.tooltip} formatter={(v: number) => v.toFixed(1) + '%'} />
   <Area type="monotone" dataKey="ret" fill={color} stroke={color} strokeWidth={2} fillOpacity={0.1} dot={false} />
  </LineChart>
  </ResponsiveContainer>
 </div>
 );
}

function VaRChart({ color }: { color: string }) {
 const data = Array.from({ length: 60 }, (_, i) => {
 const x = -4 + i * 0.133;
 return { x, density: Math.exp(-x * x / 2) / Math.sqrt(2 * Math.PI) };
 });
 const var95 = data.find(d => d.x >= -1.645)!;
 return (
 <div className="w-full h-full" style={{ background: chartStyles.bg }}>
  <ResponsiveContainer width="100%" height="100%">
  <AreaChart data={data} margin={{ top: 4, right: 8, bottom: 2, left: 0 }}>
   <CartesianGrid stroke="rgba(255,255,255,0.04)" opacity={0.15} />
   <XAxis tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 8 }} axisLine={false} />
   <Tooltip contentStyle={chartStyles.tooltip} />
   <defs><linearGradient id={`varGrad`} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={color} stopOpacity="0.3" /><stop offset="100%" stopColor={color} stopOpacity="0" /></linearGradient></defs>
   <Area type="monotone" dataKey="density" fill={`url(#varGrad)`} stroke={color} strokeWidth={1.5} dot={false} />
   <ReferenceLine x={-1.645} stroke="#f43f5e" strokeWidth={1} strokeDasharray="4 2" label={{ value: 'VaR 95%', position: 'top', fill: '#f43f5e', fontSize: 7, fontFamily: 'monospace' }} />
  </AreaChart>
  </ResponsiveContainer>
 </div>
 );
}

function EnsembleChart() {
 return (
 <div className="w-full h-full flex items-center justify-center" style={{ background: '#0a0b0d' }}>
  <svg viewBox="0 0 200 120" className="w-full h-full" preserveAspectRatio="xMidYMid meet">
  {[[20,100,40,50],[50,100,70,40],[80,100,100,55],[110,100,120,35],[140,100,160,60],[170,100,190,45],[40,50,80,60],[90,55,110,35],[140,55,170,50]].map(([x1,y1,x2,y2],i) => (
   <g key={i}><line x1={x1} y1={y1} x2={x2} y2={y2} stroke="#10b981" strokeWidth="0.6" strokeOpacity="0.4" /><circle cx={x1} cy={y1} r="2.5" fill="#10b981" fillOpacity="0.4" /><circle cx={x2} cy={y2} r="2" fill="#06b6d4" fillOpacity="0.3" /></g>
  ))}
  <circle cx={100} cy={70} r="4" fill="#10b981" fillOpacity="0.5" />
  </svg>
 </div>
 );
}

function RecurrentChart({ color }: { color: string }) {
 const data = Array.from({ length: 50 }, (_, i) => ({
 t: i, actual: 100 + 10 * Math.sin(i * 0.15) + (Math.random() - 0.5) * 4, predicted: 100 + 10 * Math.sin(i * 0.15) + (Math.random() - 0.5) * 6,
 }));
 return (
 <div className="w-full h-full" style={{ background: chartStyles.bg }}>
  <ResponsiveContainer width="100%" height="100%">
  <LineChart data={data} margin={{ top: 4, right: 8, bottom: 2, left: 0 }}>
   <CartesianGrid stroke="rgba(255,255,255,0.04)" opacity={0.15} />
   <XAxis tick={false} axisLine={false} />
   <Tooltip contentStyle={chartStyles.tooltip} />
   <Line type="monotone" dataKey="actual" stroke={color} strokeWidth={1.5} dot={false} name="Actual" />
   <Line type="monotone" dataKey="predicted" stroke="#10b981" strokeWidth={1.2} strokeDasharray="4 3" dot={false} name="Predicted" />
  </LineChart>
  </ResponsiveContainer>
 </div>
 );
}

function PolicyChart({ color }: { color: string }) {
 const data = Array.from({ length: 50 }, (_, i) => ({
 episode: i, reward: -200 + 400 * (1 - Math.exp(-i * 0.08)) + (Math.random() - 0.5) * 30,
 }));
 return (
 <div className="w-full h-full" style={{ background: chartStyles.bg }}>
  <ResponsiveContainer width="100%" height="100%">
  <AreaChart data={data} margin={{ top: 4, right: 8, bottom: 2, left: 0 }}>
   <CartesianGrid stroke="rgba(255,255,255,0.04)" opacity={0.15} />
   <XAxis tick={false} axisLine={false} />
   <Tooltip contentStyle={chartStyles.tooltip} />
   <defs><linearGradient id={`polGrad`} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={color} stopOpacity="0.3" /><stop offset="100%" stopColor={color} stopOpacity="0" /></linearGradient></defs>
   <Area type="monotone" dataKey="reward" fill={`url(#polGrad)`} stroke={color} strokeWidth={2} dot={false} />
  </AreaChart>
  </ResponsiveContainer>
 </div>
 );
}

function DefaultChart({ color }: { color: string }) {
 const data = Array.from({ length: 30 }, (_, i) => ({ x: i, y: Math.random() * 100 }));
 return (
 <div className="w-full h-full" style={{ background: chartStyles.bg }}>
  <ResponsiveContainer width="100%" height="100%">
  <LineChart data={data} margin={{ top: 4, right: 8, bottom: 2, left: 0 }}>
   <CartesianGrid stroke="rgba(255,255,255,0.04)" opacity={0.15} />
   <XAxis tick={false} axisLine={false} />
   <Tooltip contentStyle={chartStyles.tooltip} />
   <Line type="monotone" dataKey="y" stroke={color} strokeWidth={1.5} dot={false} />
  </LineChart>
  </ResponsiveContainer>
 </div>
 );
}

function normCdf(x: number): number {
 const a1 = 0.254829592, a2 = -0.284496736, a3 = 1.421413741, a4 = -1.453152027, a5 = 1.061405429, p = 0.3275911;
 const sign = x < 0 ? -1 : 1;
 x = Math.abs(x);
 const t = 1 / (1 + p * x);
 return 0.5 * (1 + sign * (1 - (((((a5 * t + a4) * t) + a3) * t + a2) * t + a1) * t * Math.exp(-x * x / 2)));
}
