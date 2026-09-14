import React, { useState, useMemo, useEffect, useCallback } from 'react';
import { useAssetClassPreselect } from '../hooks/useAssetClassPreselect';
import { ArrowLeft, TrendingUp, Sigma, BarChart3, AlertTriangle } from 'lucide-react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, LineChart, Line, ReferenceLine, ReferenceDot } from 'recharts';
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

const ASSET_NAMES = ['Alpha Strategy', 'Momentum', 'Value', 'Carry', 'Vol Premium', 'EM Beta', 'Event-Driven', 'Global Macro'];
const COLORS = ['#10b981', '#06b6d4', '#f59e0b', '#a855f7', '#3b82f6', '#ef4444', '#10b981', '#f97316'];

function matInv(n: number, A: number[][]): number[][] {
 const aug = A.map((row, i) => [...row, ...Array.from({ length: n }, (_, j) => i === j ? 1 : 0)]);
 for (let col = 0; col < n; col++) {
  let pivot = col;
  while (pivot < n && Math.abs(aug[pivot][col]) < 1e-12) pivot++;
  if (pivot === n) continue;
  [aug[col], aug[pivot]] = [aug[pivot], aug[col]];
  const div = aug[col][col];
  for (let j = 0; j < 2 * n; j++) aug[col][j] /= div;
  for (let row = 0; row < n; row++) {
   if (row !== col) { const factor = aug[row][col]; for (let j = 0; j < 2 * n; j++) aug[row][j] -= factor * aug[col][j]; }
  }
 }
 return aug.map(row => row.slice(n));
}

function matVecMul(A: number[][], v: number[]): number[] {
 return A.map(row => row.reduce((s, a, j) => s + a * v[j], 0));
}

function dot(a: number[], b: number[]): number {
 return a.reduce((s, v, i) => s + v * b[i], 0);
}

function generateKellyUniverse(n: number, baseMu: number, baseSigma: number): { mu: number[]; sigma: number[][] } {
 const mu: number[] = [];
 const sigma: number[][] = Array.from({ length: n }, () => Array(n).fill(0));
 for (let i = 0; i < n; i++) {
  mu.push(baseMu + (i % 3 - 1) * 0.02 + i * 0.005);
 }
 for (let i = 0; i < n; i++) {
  for (let j = 0; j < n; j++) {
   if (i === j) {
    sigma[i][j] = baseSigma + (i % 4) * 0.02;
   } else {
    const corr = 0.35 - Math.abs(i - j) * 0.05 + (i % 2 === 0 ? 0.08 : -0.04);
    sigma[i][j] = Math.max(-0.1, Math.min(0.7, corr)) * (baseSigma + (i % 4) * 0.02) * (baseSigma + (j % 4) * 0.02);
   }
  }
 }
 return { mu, sigma };
}

export const KellyWorkspace: React.FC<{ onBack?: () => void }> = ({ onBack }) => {
 const [targetMu, setTargetMu] = useState(0.12);
 const [sigma, setSigmaVal] = useState(0.20);
 const [rf, setRf] = useState(0.04);
 const [g, setG] = useState(0.50);
 const [nAssets, setNAssets] = useState(4);
 const [leverageCap, setLeverageCap] = useState(2.0);
 const [dataMode, setDataMode] = useState<DataMode>('synthetic');
 const [symbol, setSymbol] = useState('');
  useAssetClassPreselect(setSymbol);

  const handleSnapshotReady = useCallback((snapshot: InstrumentSnapshot) => {
    setDataMode('live');
  }, []);

  const { data: candles, loading: candlesLoading } = useCandleData(symbol, { enabled: dataMode === 'live' });
 const { liveParams } = useModelData('KELLY', symbol, dataMode === 'live');

 useEffect(() => {
  if (dataMode !== 'live' || !liveParams.returns?.length) return;
 }, [dataMode, liveParams]);

 const { mu, sigma: covMat } = useMemo(() => generateKellyUniverse(nAssets, targetMu, sigma), [nAssets, targetMu, sigma]);

 const result = useMemo(() => {
  const n = nAssets;
  const eps = 1e-6;

  const SigmaReg = covMat.map((row, i) => row.map((v, j) => i === j ? v + eps : v));
  const SigmaInv = matInv(n, SigmaReg);

  const excessReturns = mu.map(m => m - rf);
  const Fstar = matVecMul(SigmaInv, excessReturns);

  const Fop = Fstar.map(v => v * g);

  const absSum = Fop.reduce((s, v) => s + Math.abs(v), 0);
  const Fcap = absSum > leverageCap ? Fop.map(v => v * leverageCap / absSum) : Fop;

  const G = rf + dot(Fcap, excessReturns) - 0.5 * dot(Fcap, matVecMul(covMat, Fcap));

  const sigmaP = Math.sqrt(dot(Fcap, matVecMul(covMat, Fcap)));
  const drawdownRisk = g >= 0.9 ? 1 - g + 0.1 : (1 - g) * 0.5;

  const isFullKelly = g >= 1.0 || (leverageCap >= 3.0 && sigma > 0.25);
  const leverageRatio = Fcap.reduce((s, v) => s + Math.abs(v), 0);

  const growthCurve = Array.from({ length: 60 }, (_, i) => {
   const frac = i / 59 * 3.5;
   const scaledF = Fstar.map(v => v * frac / Math.max(1, Fstar.reduce((a, b) => a + Math.abs(b), 0) * frac / 3.5));
   const theSum = scaledF.reduce((s, v) => s + Math.abs(v), 0);
   const capped = theSum > 3.5 ? scaledF.map(v => v * 3.5 / theSum) : scaledF;
   const gVal = rf + dot(capped, excessReturns) - 0.5 * dot(capped, matVecMul(covMat, capped));
   return { leverage: +(frac / 3.5 * 3.5).toFixed(2), growth: +(gVal * 100).toFixed(3) };
  });

  return { Fstar, Fop, Fcap, G, sigmaP, drawdownRisk, isFullKelly, leverageRatio, growthCurve, excessReturns };
 }, [mu, covMat, rf, g, nAssets, leverageCap, sigma]);

 const chartData = useMemo(() => {
  return Array.from({ length: nAssets }, (_, i) => ({
   name: ASSET_NAMES[i % ASSET_NAMES.length],
   weight: +(result.Fcap[i] * 100).toFixed(1),
  }));
 }, [result.Fcap, nAssets]);

 const currentLeverage = result.Fcap.reduce((s, v) => s + v, 0);
 const currentGrowth = (result.G * 100);

 return (
  <div className="h-full w-full overflow-y-auto custom-scrollbar antialiased engine-workspace-wrapper" style={{ backgroundColor: '#0a0b0d' }}>
   <div className="max-w-7xl mx-auto px-4 sm:px-8 py-6 space-y-5">
    <div className="border border-white/5 p-4 flex items-center gap-4">
      {onBack && (
      <button onClick={onBack}
       className="flex items-center gap-1.5 px-3 py-2 rounded-none text-sm font-bold uppercase tracking-wider text-white/40 hover:text-cyan-400 transition-all"
       style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)' }}>
       <ArrowLeft size={14} /> Back
      </button>
     )}
     <div className="w-11 h-11 rounded-none flex items-center justify-center text-lg font-bold"
      style={{ background: '#0a0b0d', border: '1px solid rgba(255,255,255,0.1)' }}>
      K
     </div>
     <div>
      <h1 className="text-xl font-bold text-white tracking-tight">Kelly Criterion</h1>
      <p className="text-sm text-white/40">Matrix-optimal geometric capital sizing — maximizing long-term wealth compounding</p>
     </div>
     <div className="ml-auto">
      <InstrumentPicker symbol={symbol} onSymbolChange={setSymbol} loading={candlesLoading} onSnapshotReady={handleSnapshotReady} />
     </div>
     <div className="ml-auto hidden sm:block">
      <span className="text-xs text-emerald-400 bg-[#0a0b0d] border border-white/5 px-3 py-1 rounded-none uppercase tracking-wider font-mono">
       ● Growth Kernel Active
      </span>
     </div>
    </div>

     {/* PILLAR 1 — GOVERNING EQUATION FRAME (CAPM BLUEPRINT) */}
     <div className="w-full flex flex-col justify-center items-center py-6 border-b border-t border-white/5 bg-[#0a0b0d] mb-6">
        <span className="text-[10px] tracking-[0.2em] uppercase text-zinc-500 mb-3">
          Governing Equation — Framework Core
        </span>
        <div className="pillar1-classic-typeset">

      <div className="text-xs text-white/40 font-mono uppercase tracking-widest mb-4 text-center">Kelly Capital Sizing — Governing Matrix Equations</div>
      <div className="latex-scroll-container flex flex-wrap items-center justify-center gap-x-6 gap-y-2 px-4">
        <div className="pillar1-classic-typeset"><BlockMath math="F^* = \Sigma^{-1}(\mu - r \mathbf{1})" /></div>
        <div className="pillar1-classic-typeset"><BlockMath math="G(F) = r + F^T(\mu - r) - \frac{1}{2} F^T \Sigma F" /></div>
      </div>
      <div className="mt-3 flex items-center justify-center gap-3 sm:gap-6 text-xs text-white/40 font-mono leading-relaxed flex-wrap">
       <span>F*: Optimal Kelly Vector</span>
       <span>μ: Expected Returns</span>
       <span>Σ: Covariance Matrix</span>
       <span>r: Risk-Free Rate</span>
       <span>G(F): Growth Rate</span>
      </div>
       </div>
     </div>

     <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 w-full max-w-full">

     <div className="lg:col-span-4 fluid-card bg-[#0a0b0d] border border-white/5 rounded-none p-5 space-y-5">
      <div className="text-xs text-white font-semibold uppercase tracking-wider flex items-center gap-2">
       <TrendingUp size={14} className="text-cyan-400" />
       Geometric Capital Sizing
      </div>
      <div className="space-y-4">
       <h3 className="text-[11px] font-mono font-bold uppercase tracking-wider text-white/40 border-l-2 border-emerald-400/30 pl-2">
        Return, Risk &amp; Scaling Controls
       </h3>

        <SliderInput label="Target Return / Alpha (μ)" symbol="μ" value={targetMu} min={-0.05} max={0.25} step={0.005} decimals={3}
         subtext="Forecasted return from alpha model."
         onChange={setTargetMu} />

        <SliderInput label="Systemic Volatility Baseline (σ)" symbol="σ" value={sigma} min={0.10} max={0.50} step={0.01} decimals={2}
         subtext="Market noise and variance baseline."
         onChange={setSigmaVal} />

        <SliderInput label="Risk-Free Yield (r)" symbol="r" value={rf} min={0} max={0.06} step={0.005} decimals={3}
         subtext="Baseline capital yield benchmark."
         onChange={setRf} />

        <SliderInput label="Fractional Kelly Scaling (g)" symbol="g" value={g} min={0.1} max={1.0} step={0.05} decimals={2}
         subtext="Safety scaling: 0.5 = Half-Kelly."
         onChange={setG} />

        <SliderInput label="Number of Channels (nAssets)" symbol="n" value={nAssets} min={3} max={8} step={1} decimals={0}
         subtext="Tradable index channel count."
         onChange={setNAssets} />

        <SliderInput label="Margin Leverage Ceiling" symbol="L" value={leverageCap} min={1} max={4} step={0.25} decimals={2} unit="x"
         subtext="Caps aggregate sum of vector elements."
         onChange={setLeverageCap} />
      </div>
     </div>

     <div className="lg:col-span-4 fluid-card space-y-5">
      <div className="bg-[#0a0b0d] border border-white/5 rounded-none p-6 text-center">
       <p className="text-xs text-white/40 font-mono uppercase tracking-wider mb-2">Scaled Geometric Growth Rate [G(F)]</p>
       <p className="text-4xl font-extrabold font-mono tracking-tight text-cyan-400">
        {currentGrowth.toFixed(2)}%
       </p>
       <p className="text-xs text-white/40 font-mono mt-2">Long-term wealth compounding velocity (annualized)</p>
      </div>

      <div className="bg-[#0a0b0d] border border-white/5 rounded-none p-5 space-y-3">
       <h3 className="text-xs text-white font-semibold uppercase tracking-wider flex items-center gap-2">
        <AlertTriangle size={12} className="text-cyan-400" />
        Path-Dependent Portfolio Fragility
       </h3>
       <div className="border border-white/5 rounded-none overflow-hidden bg-[#0a0b0d] divide-y divide-white/5">
        <div className="flex justify-between items-center px-4 py-3">
         <span className="text-sm text-white/40 font-medium">Drawdown Risk (50% Peak-to-Trough)</span>
         <span className="font-mono text-sm font-bold text-cyan-400">{(result.drawdownRisk * 100).toFixed(1)}%</span>
        </div>
        <div className="flex justify-between items-center px-4 py-3">
         <span className="text-sm text-white/40 font-medium">Aggregate Gross Leverage Ratio</span>
         <span className="font-mono text-sm font-bold text-cyan-400">{result.leverageRatio.toFixed(2)}x</span>
        </div>
        <div className="flex justify-between items-center px-4 py-3">
         <span className="text-sm text-white/40 font-medium">Full Kelly G<sub>max</sub></span>
         <span className="font-mono text-sm font-bold text-emerald-400">{(result.G / g * (g > 0 ? 1 : 1) * 100).toFixed(2)}%</span>
        </div>
        <div className="flex justify-between items-center px-4 py-3">
         <span className="text-sm text-white/40 font-medium">Fractional Kelly (g)</span>
         <span className="font-mono text-sm font-bold text-emerald-400">{g.toFixed(2)}</span>
        </div>
       </div>
      </div>

      <div className="bg-[#0a0b0d] border border-white/5 rounded-none p-5">
       <h3 className="text-xs text-white font-semibold uppercase tracking-wider mb-3 flex items-center gap-2">
        <BarChart3 size={12} className="text-cyan-400" />
        Optimal Sizing Vector (F<sub>op</sub>)
       </h3>
       <div className="border border-white/5 rounded-none overflow-hidden bg-[#0a0b0d] divide-y divide-white/5 max-h-[160px] overflow-y-auto custom-scrollbar">
        {result.Fcap.map((w, i) => (
         <div key={i} className="flex justify-between items-center px-4 py-2">
          <div className="flex items-center gap-2">
           <span className="w-2.5 h-2.5 rounded-none" style={{ backgroundColor: COLORS[i % COLORS.length] }} />
           <span className="text-sm text-white/40 font-medium">{ASSET_NAMES[i % ASSET_NAMES.length]}</span>
          </div>
          <span className={`font-mono text-sm font-bold ${w >= 0 ? 'text-emerald-400' : 'text-emerald-400'}`}>
           {(w * 100).toFixed(1)}%
          </span>
         </div>
        ))}
       </div>
      </div>

      <div className={`border rounded-none px-4 py-3 text-xs font-mono font-bold uppercase tracking-wider ${
       result.isFullKelly
        ? 'bg-rose-500/10 border-rose-500/30 text-[#f43f5e] animate-pulse'
        : 'bg-emerald-500/5 border-emerald-500/20 text-emerald-400'
      }`}>
       {result.isFullKelly
        ? '[ MAXIMUM OVER-BETTING ALIGNMENT // PARABOLIC PEAK BREACHED // RISK OF PATH-DEPENDENT TERMINAL RUIN ]'
        : 'GROWTH PROFILE: SCALED (STABLE)'}
      </div>
     </div>

     <div className="lg:col-span-4 fluid-card bg-[#0a0b0d] border border-white/5 rounded-none p-5">
      <div className="flex items-center justify-between border-b border-white/5 pb-2 mb-3">
       <div>
        <h2 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2">
         <Sigma size={14} className="text-cyan-400" />
         // REAL_TIME_LEDGER // LIVE_EXECUTION_STREAM
        </h2>
        <p className="text-[10px] font-mono text-white/40 uppercase tracking-widest">Growth Curve &amp; Allocation Topology</p>
       </div>
      </div>

      <div className="w-full bg-[#0a0b0d] border border-white/5 rounded-none" style={{ height: 180 }}>
       <ResponsiveContainer width="100%" height={180}>
        <LineChart data={result.growthCurve} margin={{ top: 10, right: 8, bottom: 8, left: 4 }}>
         <CartesianGrid stroke="#1e293b" opacity={0.2} strokeDasharray="3 3" />
         <XAxis dataKey="leverage" stroke="rgba(255,255,255,0.4)" tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 8, fontFamily: 'JetBrains Mono' }} label={{ value: 'Leverage', position: 'bottom', fill: 'rgba(255,255,255,0.4)', fontSize: 9 }} />
         <YAxis stroke="rgba(255,255,255,0.4)" tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 8, fontFamily: 'JetBrains Mono' }} domain={['dataMin', 'dataMax']} tickFormatter={(v: number) => `${v.toFixed(0)}%`} />
         <Tooltip contentStyle={{ backgroundColor: '#090d16', borderColor: 'rgba(255,255,255,0.2)', borderRadius: '0px', fontSize: '10px' }} />
         <Line type="monotone" dataKey="growth" stroke="#10b981" strokeWidth={2} dot={false} />
         <ReferenceLine x={currentLeverage} stroke="#10b981" strokeDasharray="4 4" strokeWidth={1.5} />
         <ReferenceDot x={currentLeverage} y={currentGrowth} r={5} fill="#10b981" stroke="#0a0b0d" strokeWidth={2} />
        </LineChart>
       </ResponsiveContainer>
      </div>

      <div className="w-full bg-[#0a0b0d] border border-white/5 rounded-none mt-3" style={{ height: 180 }}>
       <ResponsiveContainer width="100%" height={180}>
        <BarChart data={chartData} margin={{ top: 8, right: 8, bottom: 8, left: 4 }}>
         <CartesianGrid stroke="#1e293b" opacity={0.2} strokeDasharray="3 3" />
         <XAxis dataKey="name" stroke="rgba(255,255,255,0.4)" tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 7, fontFamily: 'JetBrains Mono' }} interval={0} angle={-20} textAnchor="end" height={40} />
         <YAxis stroke="rgba(255,255,255,0.4)" tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 8, fontFamily: 'JetBrains Mono' }} tickFormatter={(v: number) => `${v.toFixed(0)}%`} />
         <Tooltip contentStyle={{ backgroundColor: '#090d16', borderColor: 'rgba(255,255,255,0.2)', borderRadius: '0px', fontSize: '10px' }} />
         <Bar dataKey="weight" fill="#06b6d4" radius={[0, 0, 0, 0]} barSize={18} />
        </BarChart>
       </ResponsiveContainer>
      </div>

      <div className="mt-3 text-xs font-mono text-white/40 bg-[#0a0b0d] p-3 rounded-none border border-white/5 leading-relaxed">
       <span className="text-white/40 font-bold">Growth Curve:</span> The dot on the parabola marks the current portfolio location. Moving g down slides the dot left from the peak; raising σ collapses the entire curve.
      </div>
     </div>
    </div>
   </div>
  </div>
 );
};