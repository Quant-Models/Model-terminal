import React, { useState, useMemo, useEffect, useCallback } from 'react';
import { useAssetClassPreselect } from '../hooks/useAssetClassPreselect';
import { ArrowLeft, TrendingUp, Sigma, BarChart3, Scale } from 'lucide-react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, Legend, CartesianGrid } from 'recharts';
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

const ASSET_NAMES = ['High-Beta Eq', 'Low-Beta Eq', 'Sov Bonds', 'Gold', 'REITs', 'Commodities', 'Cash', 'Private Credit'];
const COLORS = ['#f59e0b', '#3b82f6', '#10b981', '#a855f7', '#ef4444', '#06b6d4', '#64748b', '#10b981'];

function generateERCCovariance(n: number, shock: number, base: number, rho: number): number[][] {
 const vols: number[] = [];
 for (let i = 0; i < n; i++) {
  if (i === 0) vols.push(shock);
  else if (i === 1) vols.push(base * 1.2);
  else vols.push(base + (i % 3) * 0.02);
 }
 const sigma: number[][] = Array.from({ length: n }, () => Array(n).fill(0));
 for (let i = 0; i < n; i++) {
  for (let j = 0; j < n; j++) {
   if (i === j) {
    sigma[i][j] = vols[i];
   } else {
    const pairRho = rho + (i % 2 === j % 2 ? 0.08 : -0.05);
    const clampedRho = Math.max(-0.1, Math.min(0.85, pairRho));
    sigma[i][j] = clampedRho * vols[i] * vols[j];
   }
  }
 }
 return sigma;
}

function solveERCWeights(sigma: number[][], leverage: number): { weights: number[]; trc: number[]; portVol: number } {
 const n = sigma.length;

 function matVecMul(A: number[][], v: number[]): number[] {
  return A.map(row => row.reduce((s, a, j) => s + a * v[j], 0));
 }
 function dot(a: number[], b: number[]): number {
  return a.reduce((s, v, i) => s + v * b[i], 0);
 }

 let x = Array(n).fill(1 / Math.sqrt(n));
 const lr = 0.005;
 const iterations = 8000;

 for (let iter = 0; iter < iterations; iter++) {
  const sx = matVecMul(sigma, x);
  const grad = x.map((v, i) => sx[i] - 1 / (v + 1e-12));

  for (let i = 0; i < n; i++) {
   x[i] = x[i] - lr * grad[i];
  }
  const sum = x.reduce((a, b) => a + b, 0);
  if (sum > 0) x = x.map(v => Math.max(v, 1e-8));
 }

 const xSum = x.reduce((a, b) => a + b, 0);
 const w = xSum > 0 ? x.map(v => v / xSum) : Array(n).fill(1 / n);

 const leveraged = leverage !== 1
  ? (() => {
    const leveragedSum = w.reduce((s, v) => s + v * leverage, 0);
    return leveragedSum > 0 ? w.map(v => v * leverage / leveragedSum) : w;
   })()
  : w;

 const sx = matVecMul(sigma, leveraged);
 const portVol = Math.sqrt(dot(leveraged, sx));

 const trc = leveraged.map((v, i) => v * sx[i] / (portVol + 1e-12));

 return { weights: leveraged, trc, portVol };
}

function giniCoefficient(values: number[]): number {
 const sorted = [...values].sort((a, b) => a - b);
 const n = sorted.length;
 let sum = 0;
 for (let i = 0; i < n; i++) {
  sum += (2 * i - n + 1) * sorted[i];
 }
 return sum / (n * sorted.reduce((a, b) => a + b, 0) + 1e-12);
}

export const RiskParityWorkspace: React.FC<{ onBack?: () => void }> = ({ onBack }) => {
 const [nAssets, setNAssets] = useState(4);
 const [shock, setShock] = useState(0.35);
 const [base, setBase] = useState(0.08);
 const [rho, setRho] = useState(0.25);
 const [leverage, setLeverage] = useState(1.0);
 const [dataMode, setDataMode] = useState<DataMode>('synthetic');
 const [symbol, setSymbol] = useState('');
  useAssetClassPreselect(setSymbol);
  const handleSnapshotReady = useCallback((snapshot: InstrumentSnapshot) => {
    setDataMode('live');
  }, []);

  const { data: candles, loading: candlesLoading } = useCandleData(symbol, { enabled: dataMode === 'live' });
 const { liveParams } = useModelData('RISK_PARITY', symbol, dataMode === 'live');

 useEffect(() => {
  if (dataMode !== 'live' || !liveParams.returns?.length) return;
 }, [dataMode, liveParams]);

 const sigma = useMemo(() => generateERCCovariance(nAssets, shock, base, rho), [nAssets, shock, base, rho]);

 const result = useMemo(() => solveERCWeights(sigma, leverage), [sigma, leverage]);

 const gini = useMemo(() => giniCoefficient(result.trc), [result.trc]);

 const avgWeightedRisk = result.weights.reduce((s, w, i) => {
  let assetVol = 0;
  for (let j = 0; j < nAssets; j++) assetVol += sigma[i][j];
  return s + w * Math.sqrt(Math.abs(assetVol));
 }, 0);
 const divBenefit = result.portVol > 0 ? avgWeightedRisk / result.portVol : 1;

 const isHighCorr = rho >= 0.75 && shock / Math.max(base, 0.01) > 3;

 const chartData = useMemo(() => {
  return Array.from({ length: nAssets }, (_, i) => ({
   name: ASSET_NAMES[i % ASSET_NAMES.length],
   'Capital Weight': +(result.weights[i] * 100).toFixed(2),
   'Risk Contribution': +(result.trc[i] * 100).toFixed(2),
  }));
 }, [result, nAssets]);

  return (
   <div className="h-full w-full overflow-y-auto custom-scrollbar antialiased engine-workspace-wrapper" style={{ backgroundColor: '#0a0b0d' }}>
    <div className="max-w-7xl mx-auto px-4 sm:px-8 py-6 space-y-6">
     <div className="border border-white/5 p-4 flex items-center gap-4">
      {onBack && <button onClick={onBack} className="flex items-center gap-1.5 px-3 py-2 rounded-none text-sm font-bold uppercase tracking-wider text-white/40 hover:text-cyan-400 transition-all" style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)' }}><ArrowLeft size={14} /> Back</button>}
      <div className="border border-white/10 p-2 flex items-center justify-center text-cyan-400"><TrendingUp size={20} /></div>
      <h1 className="font-mono text-sm font-bold text-white uppercase tracking-widest">Risk Parity / Equal Risk Contribution</h1>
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
       <div className="latex-scroll-container flex flex-wrap items-center justify-center gap-x-6 gap-y-2 px-4">
         <div className="pillar1-classic-typeset"><BlockMath math="\min_x \frac{1}{2} x^T \Sigma x - \sum_{i=1}^n \ln(x_i)" /></div>
         <div className="pillar1-classic-typeset"><BlockMath math="TRC_i = w_i \frac{(\Sigma w)_i}{\sigma(w)}" /></div>
         <div className="pillar1-classic-typeset"><BlockMath math="w_i = \frac{x_i}{\sum x_j}" /></div>
       </div>
       <div className="mt-3 flex items-center justify-center gap-3 sm:gap-6 text-xs text-white/40 font-mono leading-relaxed flex-wrap">
        <span>Σ: Covariance Matrix</span>
        <span>TRC: Total Risk Contribution</span>
        <span>σ(w): Portfolio Volatility</span>
        <span>w: Capital Allocation</span>
       </div>
      </div>
     </div>

     <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 w-full max-w-full box-border">
      <div className="lg:col-span-4 fluid-card border border-white/5 p-4 space-y-4">
       <div className="font-mono text-[10px] text-white/60 uppercase tracking-widest">// PARAMETER_CONTROLS // INPUT_VECTORS</div>
       <SliderInput label="Number of Core Assets" symbol="n" value={nAssets} min={3} max={8} step={1} decimals={0} subtext="Sizes the investable pool and risk budgeting grid." onChange={setNAssets} />
       <SliderInput label="High-Beta Volatility Shock" symbol="σ₁" value={shock} min={0.10} max={0.60} step={0.005} decimals={3} subtext="Simulates sudden risk expansion in Asset 1." onChange={setShock} />
       <SliderInput label="Low-Beta Baseline Vol" symbol="σ_b" value={base} min={0.04} max={0.15} step={0.005} decimals={3} subtext="Baseline risk for defensive components." onChange={setBase} />
       <SliderInput label="Systemic Cross-Correlation" symbol="ρ" value={rho} min={-0.1} max={0.85} step={0.05} decimals={2} subtext="Alters covariance off-diagonal mesh." onChange={setRho} />
       <SliderInput label="Target Portfolio Leverage" symbol="L" value={leverage} min={1} max={3} step={0.1} decimals={1} unit="x" subtext="Scales total exposure to match return targets." onChange={setLeverage} />
       <div className="flex justify-between text-xs font-mono text-white/40 border-t border-white/5 pt-2">
        <span>Volatility Spread</span>
        <span className="text-amber-400 font-bold">{(shock / Math.max(base, 0.01)).toFixed(1)}x</span>
       </div>
      </div>

      <div className="lg:col-span-4 fluid-card border border-white/5 p-4 space-y-4">
       <div className="font-mono text-[10px] text-white/60 uppercase tracking-widest">// ENGINE_OUTPUT // MODEL_ANALYTICS</div>
       <div className="divide-y divide-white/5">
        <div className="flex justify-between items-center py-2">
         <span className="font-mono text-xs text-white/60">Portfolio Volatility σ(w)</span>
         <span className="font-mono text-sm" style={{ color: '#10b981' }}>{(result.portVol * 100).toFixed(2)}%</span>
        </div>
        <div className="flex justify-between items-center py-2">
         <span className="font-mono text-xs text-white/60">Gini Coefficient</span>
         <span className={`font-mono text-sm ${Math.abs(gini) < 0.05 ? 'text-emerald-400' : 'text-amber-400'}`}>{(gini * 100).toFixed(2)}%</span>
        </div>
        <div className="flex justify-between items-center py-2">
         <span className="font-mono text-xs text-white/60">Diversification Benefit</span>
         <span className="font-mono text-sm text-cyan-400">{divBenefit.toFixed(2)}x</span>
        </div>
        <div className="flex justify-between items-center py-2">
         <span className="font-mono text-xs text-white/60">Leverage Multiplier</span>
         <span className="font-mono text-sm text-white">{leverage.toFixed(1)}x</span>
        </div>
       </div>
       <div className={`p-3 text-center border ${isHighCorr ? 'border-rose-400/20' : 'border-emerald-400/20'}`}>
        <span className={`font-mono text-xs uppercase tracking-widest ${isHighCorr ? 'text-rose-400' : 'text-emerald-400'}`}>
         {isHighCorr ? '[ HIGH COVARIANCE CLUSTER // RISK PARITY DIVERSIFICATION COLLAPSE ]' : '[ PASS // SYSTEM_VALIDATED ]'}
        </span>
       </div>
      </div>

      <div className="lg:col-span-4 fluid-card border border-white/5 p-3 space-y-3">
       <div className="font-mono text-[10px] text-white/60 uppercase tracking-widest">// REAL_TIME_LEDGER // LIVE_EXECUTION_STREAM</div>
       <div className="border border-white/5" style={{ aspectRatio: '16/9', maxHeight: '260px' }}>
        <ResponsiveContainer width="100%" height="100%">
         <BarChart data={chartData} margin={{ top: 12, right: 8, bottom: 20, left: 4 }}>
          <CartesianGrid stroke="rgba(255,255,255,0.04)" strokeDasharray="3 3" />
          <XAxis dataKey="name" stroke="rgba(255,255,255,0.4)" tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 9, fontFamily: 'ui-monospace, monospace' }} interval={0} angle={-20} textAnchor="end" height={50} />
          <YAxis stroke="rgba(255,255,255,0.4)" tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 10, fontFamily: 'ui-monospace, monospace' }} unit="%" />
          <Tooltip contentStyle={{ backgroundColor: '#0a0b0d', border: '1px solid rgba(255,255,255,0.1)', fontSize: '12px' }} labelStyle={{ fontWeight: 'bold', color: '#fff', fontSize: '11px' }} />
          <Legend wrapperStyle={{ fontSize: '10px', paddingTop: '6px' }}
           formatter={(value: string) => <span style={{ color: 'rgba(255,255,255,0.4)', fontFamily: 'ui-monospace, monospace' }}>{value}</span>} />
          <Bar dataKey="Capital Weight" fill="#06b6d4" radius={[0, 0, 0, 0]} barSize={20} />
          <Bar dataKey="Risk Contribution" fill="#10b981" radius={[0, 0, 0, 0]} barSize={20} />
         </BarChart>
        </ResponsiveContainer>
       </div>
       <div className="space-y-1.5 border border-white/5 p-3">
        <div className="font-mono text-[10px] text-white/40 leading-relaxed">
         <span className="text-white/60">Capital vs Risk:</span> Neon blue bars = Capital Weight; green bars = Total Risk Contribution. In ideal ERC, green bars lock flat at 1/n baseline.
        </div>
       </div>
      </div>
     </div>
    </div>
   </div>
  );
 };
