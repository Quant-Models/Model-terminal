import React, { useState, useMemo, useCallback } from 'react';
import { useAssetClassPreselect } from '../hooks/useAssetClassPreselect';
import { TrendingUp } from 'lucide-react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, Legend, CartesianGrid } from 'recharts';
import { BlockMath } from './math/MathRenderer';
import { AbstractModelLayout } from './AbstractModelLayout';
import { ParamSlider } from './ParamSlider';
import { useQuantModel } from '../hooks/useQuantModel';
import { InstrumentPicker } from './InstrumentPicker';
import type { InstrumentSnapshot } from '../lib/api';
import type { DataMode } from '../types/marketData';
import { useCandleData } from '../hooks/useCandleData';
import { useModelData } from '../hooks/useModelData';

const ASSET_NAMES = ['High-Beta Eq', 'Low-Beta Eq', 'Sov Bonds', 'Gold', 'REITs', 'Commodities', 'Cash', 'Private Credit'];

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
 const [dataMode, setDataMode] = useState<DataMode>('synthetic');
 const [symbol, setSymbol] = useState('');
 useAssetClassPreselect(setSymbol);
 const handleSnapshotReady = useCallback((snapshot: InstrumentSnapshot) => {
  setDataMode('live');
 }, []);

 const { data: candles, loading: candlesLoading } = useCandleData(symbol, { enabled: dataMode === 'live' });
 const { liveParams } = useModelData('RISK_PARITY', symbol, dataMode === 'live');

 const compute = useCallback((p: Record<string, number>) => {
  const sigma = generateERCCovariance(p.nAssets, p.shock, p.base, p.rho);
  const { weights, trc, portVol } = solveERCWeights(sigma, p.leverage);
  const gini = giniCoefficient(trc);

  const avgWeightedRisk = weights.reduce((s, w, i) => {
   let assetVol = 0;
   for (let j = 0; j < p.nAssets; j++) assetVol += sigma[i][j];
   return s + w * Math.sqrt(Math.abs(assetVol));
  }, 0);
  const divBenefit = portVol > 0 ? avgWeightedRisk / portVol : 1;
  const isHighCorr = p.rho >= 0.75 && p.shock / Math.max(p.base, 0.01) > 3;

  const chartData = Array.from({ length: p.nAssets }, (_, i) => ({
   name: ASSET_NAMES[i % ASSET_NAMES.length],
   'Capital Weight': +(weights[i] * 100).toFixed(2),
   'Risk Contribution': +(trc[i] * 100).toFixed(2),
  }));

  return {
   outputs: {
    portVol: { label: 'Portfolio Volatility σ(w)', value: `${(portVol * 100).toFixed(2)}%`, color: 'text-emerald-400' },
    gini: { label: 'Gini Coefficient', value: `${(gini * 100).toFixed(2)}%`, color: Math.abs(gini) < 0.05 ? 'text-emerald-400' : 'text-amber-400' },
    divBenefit: { label: 'Diversification Benefit', value: `${divBenefit.toFixed(2)}x`, color: 'text-cyan-400' },
   },
   status: isHighCorr ? 'warning' as const : 'nominal' as const,
   errors: [],
   warnings: isHighCorr ? ['High covariance cluster — risk parity diversification collapse'] : [],
   chartData,
   weights,
   trc,
   portVol,
   gini,
   divBenefit,
   leverage: p.leverage,
   nAssets: p.nAssets,
   isHighCorr,
  };
 }, []);

 const { params, result, wrapParamChange } = useQuantModel({
  modelId: 'RISK_PARITY',
  defaultParams: { nAssets: 4, shock: 0.35, base: 0.08, rho: 0.25, leverage: 1.0 },
  compute,
 });

 const parameterControls = (
  <div className="space-y-4">
   <ParamSlider modelId="RISK_PARITY" symbol="n" value={params.nAssets} min={3} max={8} step={1} decimals={0}
    subtext="Sizes the investable pool and risk budgeting grid." onChange={wrapParamChange('nAssets')} />
   <ParamSlider modelId="RISK_PARITY" symbol="σ₁" value={params.shock} min={0.10} max={0.60} step={0.005} decimals={3}
    subtext="Simulates sudden risk expansion in Asset 1." onChange={wrapParamChange('shock')} />
   <ParamSlider modelId="RISK_PARITY" symbol="σ_b" value={params.base} min={0.04} max={0.15} step={0.005} decimals={3}
    subtext="Baseline risk for defensive components." onChange={wrapParamChange('base')} />
   <ParamSlider modelId="RISK_PARITY" symbol="ρ" value={params.rho} min={-0.1} max={0.85} step={0.05} decimals={2}
    subtext="Alters covariance off-diagonal mesh." onChange={wrapParamChange('rho')} />
   <ParamSlider modelId="RISK_PARITY" symbol="L" value={params.leverage} min={1} max={3} step={0.1} decimals={1} unit="x"
    subtext="Scales total exposure to match return targets." onChange={wrapParamChange('leverage')} />
   <div className="flex justify-between text-xs font-mono text-white/40 border-t border-white/5 pt-2">
    <span>Volatility Spread</span>
    <span className="text-amber-400 font-bold">{(params.shock / Math.max(params.base, 0.01)).toFixed(1)}x</span>
   </div>
  </div>
 );

 const governingEquation = (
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
 );

 const outputPanel = (
  <div className="space-y-4">
   <div className="font-mono text-[10px] text-white/60 uppercase tracking-widest">// ENGINE_OUTPUT // MODEL_ANALYTICS</div>
   <div className="divide-y divide-white/5">
    <div className="flex justify-between items-center py-2">
     <span className="font-mono text-xs text-white/60">Portfolio Volatility σ(w)</span>
     <span className="font-mono text-sm text-emerald-400">{(result.portVol * 100).toFixed(2)}%</span>
    </div>
    <div className="flex justify-between items-center py-2">
     <span className="font-mono text-xs text-white/60">Gini Coefficient</span>
     <span className={`font-mono text-sm ${Math.abs(result.gini) < 0.05 ? 'text-emerald-400' : 'text-amber-400'}`}>{(result.gini * 100).toFixed(2)}%</span>
    </div>
    <div className="flex justify-between items-center py-2">
     <span className="font-mono text-xs text-white/60">Diversification Benefit</span>
     <span className="font-mono text-sm text-cyan-400">{result.divBenefit.toFixed(2)}x</span>
    </div>
    <div className="flex justify-between items-center py-2">
     <span className="font-mono text-xs text-white/60">Leverage Multiplier</span>
     <span className="font-mono text-sm text-white">{result.leverage.toFixed(1)}x</span>
    </div>
   </div>
   <div className={`p-3 text-center border ${result.isHighCorr ? 'border-rose-400/20' : 'border-emerald-400/20'}`}>
    <span className={`font-mono text-xs uppercase tracking-widest ${result.isHighCorr ? 'text-rose-400' : 'text-emerald-400'}`}>
     {result.isHighCorr ? '[ HIGH COVARIANCE CLUSTER // RISK PARITY DIVERSIFICATION COLLAPSE ]' : '[ PASS // SYSTEM_VALIDATED ]'}
    </span>
   </div>
  </div>
 );

 const chartSection = (
  <div className="space-y-3">
   <div className="border border-white/5" style={{ aspectRatio: '16/9', maxHeight: '260px' }}>
    <ResponsiveContainer width="100%" height="100%">
     <BarChart data={result.chartData} margin={{ top: 12, right: 8, bottom: 20, left: 4 }}>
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
 );

 return (
  <AbstractModelLayout
   title="Risk Parity / Equal Risk Contribution"
   description="Risk-balanced portfolio construction via equal risk contribution optimization"
   icon="RP"
   onBack={onBack}
   modelId="RISK_PARITY"
   parameterControls={parameterControls}
   governingEquation={governingEquation}
   outputPanel={outputPanel}
   chartSection={chartSection}
   chartHeader={<TrendingUp size={14} className="text-cyan-400" />}
   status={result.status}
   errors={result.errors}
   warnings={result.warnings}
   headerExtra={<InstrumentPicker symbol={symbol} onSymbolChange={setSymbol} loading={candlesLoading} onSnapshotReady={handleSnapshotReady} />}
  />
 );
};
