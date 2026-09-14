import React, { useState, useMemo, useRef, useCallback, Suspense } from 'react';
import { useAssetClassPreselect } from '../hooks/useAssetClassPreselect';
import { EChartsLite as ReactECharts } from './EChartsLite';
import { ArrowLeft, TrendingUp, Sigma, PieChart, Zap, Brain } from 'lucide-react';
import { BlockMath } from './math/MathRenderer';
import { generateAssetUniverse, projectWeights, optimizePortfolio, generateFrontier } from '../math';
import { useDatasetFeed } from '../hooks/useDatasetFeed';
import { explainResult, type ExplainResult } from '../math/explainResultEngine';
import { MARKOWITZ_CONFIG, explainMarkowitz, MARKOWITZ_INSIGHT } from '../math/modelExplanations';
import { InstrumentPicker } from './InstrumentPicker';
import type { InstrumentSnapshot } from '../lib/api';
import type { DataMode } from '../types/marketData';
import { useCandleData } from '../hooks/useCandleData';
import { useModelData } from '../hooks/useModelData';
import { candlesToVolatility, candlesToReturns } from '../lib/dataAdapters';

const ExplainResultModal = React.lazy(() => import('./ExplainResultModal').then(m => ({ default: m.ExplainResultModal })));

const SliderInput: React.FC<{
 label: string; symbol: string; value: number; min: number; max: number; step: number;
 unit?: string; decimals?: number; subtext?: string; onChange: (v: number) => void;
 accentColor?: string;
}> = ({ label, symbol, value, min, max, step, unit, decimals = 2, subtext, onChange, accentColor = '#10b981' }) => {
 const pct = ((value - min) / (max - min)) * 100;
 const displayVal = value.toFixed(decimals);
 return (
  <div className="space-y-1.5">
   <div className="flex items-center justify-between">
    <label className="text-xs font-semibold text-white">{label}</label>
    <span className="text-xs font-mono font-bold" style={{ color: accentColor }}>{displayVal}{unit || ''}</span>
   </div>
   <div className="flex items-center gap-3">
    <input type="range" min={min} max={max} step={step} value={value}
     onChange={e => onChange(parseFloat(e.target.value))}
     className="flex-1 h-1.5 appearance-none rounded-none cursor-pointer"
     style={{
      background: `linear-gradient(to right, ${accentColor} ${pct}%, rgba(255,255,255,0.06) ${pct}%)`,
      outline: 'none',
     }}
    />
    <input type="text" value={displayVal}
     onChange={e => {
      const v = parseFloat(e.target.value);
      if (!isNaN(v) && v >= min && v <= max) onChange(v);
     }}
     className="w-[68px] bg-[#0a0b0d] border border-white/5 rounded text-sm font-mono text-right px-2 py-1.5 outline-none focus:border-emerald-400/30 transition-colors"
     style={{ color: accentColor }}
    />
   </div>
   {subtext && <p className="text-[11px] text-white/40 leading-relaxed font-mono">{subtext}</p>}
   <style>{`
    input[type=range]::-webkit-slider-thumb { -webkit-appearance: none; width: 14px; height: 14px; border-radius: 0%; background: ${accentColor}; cursor: pointer; border: 2px solid #0a0b0d; }
    input[type=range]::-moz-range-thumb { width: 14px; height: 14px; border-radius: 0%; background: ${accentColor}; cursor: pointer; border: 2px solid #0a0b0d; }
   `}</style>
  </div>
 );
};

const MetricRow: React.FC<{ label: string; value: string; subtext?: string; highlight?: boolean }> = ({ label, value, subtext, highlight }) => (
 <div className="bg-[#0a0b0d] border border-white/5 rounded-none p-4 fluid-card metric-row-mobile flex items-start justify-between gap-4">
  <div className="flex flex-col gap-0.5 min-w-0 flex-1">
   <span className="text-xs text-white font-medium uppercase tracking-wider fluid-text">{label}</span>
   {subtext && <span className="text-[11px] text-white/40 font-mono leading-relaxed fluid-text">{subtext}</span>}
  </div>
  <span className={`text-base font-bold font-mono whitespace-nowrap flex-shrink-0 metric-value ${highlight ? 'text-cyan-400' : 'text-white'}`}
   style={highlight ? { textShadow: '0 0 20px rgba(222,255,154,0.3)' } : {}}>
   {value}
  </span>
 </div>
);

const ASSET_NAMES = ['Equity', 'Bonds', 'Gold', 'Real Estate', 'Commodities', 'EM Equity', 'TIPS', 'Infrastructure', 'Private Equity', 'Cash'];
const COLORS = ['#10b981', '#06b6d4', '#f59e0b', '#a855f7', '#3b82f6', '#ef4444', '#10b981', '#f97316', '#ec4899', '#64748b'];

export const MarkowitzWorkspace: React.FC<{ onBack?: () => void }> = ({ onBack }) => {
 const [dataMode, setDataMode] = useState<DataMode>('synthetic');
 const [symbol, setSymbol] = useState('');
  useAssetClassPreselect(setSymbol);

  const handleSnapshotReady = useCallback((snapshot: InstrumentSnapshot) => {
    setDataMode('live');
  }, []);

  const { data: candles, loading: candlesLoading } = useCandleData(symbol, { enabled: dataMode === 'live' });
 const { liveParams } = useModelData('MVO', symbol, dataMode === 'live');

 const [nAssets, setNAssets] = useState(5);
 const [riskAversion, setRiskAversion] = useState(2.5);
 const [targetReturn, setTargetReturn] = useState(0.08);
 const [chartView, setChartView] = useState<'donut' | 'frontier'>('donut');

 const feed = useDatasetFeed('MVO');
 const datasetLabels = feed?.assetLabels;

 const prevParamsRef = useRef({ riskAversion, targetReturn });
 const [explainOpen, setExplainOpen] = useState(false);
 const [explainResultData, setExplainResultData] = useState<ExplainResult | null>(null);

 const handleExplain = useCallback(() => {
  const modelFn = (p: Record<string, number>) => {
   const n = nAssets;
   const { mu: muV, sigma: sigmaV } = generateAssetUniverse(n);
   const res = optimizePortfolio(muV, sigmaV, p.riskAversion, p.targetReturn);
   const sharpe = res.portfolioVol > 0 ? (res.portfolioReturn - 0.02) / res.portfolioVol : 0;
   return { portfolioReturn: res.portfolioReturn, portfolioVol: res.portfolioVol, sharpeRatio: sharpe };
  };

  const r = explainResult({
   modelId: 'PORTFOLIO_OPTIMIZATION',
   domain: 'Portfolio Optimization',
   previousParams: prevParamsRef.current,
   currentParams: { riskAversion, targetReturn },
   modelFn,
   outputKeys: ['sharpeRatio'],
   outputLabels: { sharpeRatio: 'Sharpe Ratio' },
   paramLabels: MARKOWITZ_CONFIG.paramLabels,
  }, explainMarkowitz, () => MARKOWITZ_INSIGHT);

  setExplainResultData(r);
  setExplainOpen(true);
  prevParamsRef.current = { riskAversion, targetReturn };
 }, [riskAversion, targetReturn, nAssets]);

 const { mu, sigma } = useMemo(() => {
  if (feed?.covariance && feed?.expectedReturns) {
   const n = feed.expectedReturns.length;
   return { mu: feed.expectedReturns, sigma: feed.covariance };
  }
  return generateAssetUniverse(nAssets);
 }, [feed?.covariance?.toString(), feed?.expectedReturns?.toString(), nAssets]);

 const result = useMemo(() => optimizePortfolio(mu, sigma, riskAversion, targetReturn), [mu, sigma, riskAversion, targetReturn]);

 const rf = 0.02;
 const sharpeRatio = result.portfolioVol > 0 ? (result.portfolioReturn - rf) / result.portfolioVol : 0;

 const frontierPoints = useMemo(() => generateFrontier(mu, sigma, 300), [mu, sigma]);

 const donutOption = useMemo(() => ({
  tooltip: {
   trigger: 'item' as const,
   backgroundColor: 'rgba(11,15,25,0.92)',
   borderColor: 'rgba(222,255,154,0.2)',
   textStyle: { color: '#e8eaed', fontSize: 12, fontFamily: 'JetBrains Mono, monospace' },
   formatter: (params: any) => {
    return `<div><strong>${params.name}</strong></div><div>Weight: ${params.percent}</div>`;
   },
  },
  series: [{
   type: 'pie',
   radius: ['45%', '75%'],
   center: ['50%', '50%'],
   avoidLabelOverlap: true,
   itemStyle: {
    borderRadius: 6,
    borderColor: '#0a0b0d',
    borderWidth: 2,
   },
   label: {
    show: true,
    formatter: '{b}: {d}',
    color: '#cbd5e1',
    fontSize: 10,
    fontFamily: 'JetBrains Mono, monospace',
   },
   labelLine: { lineStyle: { color: 'rgba(255,255,255,0.1)' } },
    data: result.weights.map((w, i) => ({
     value: Math.round(w * 10000) / 100,
     name: datasetLabels?.[i] ?? ASSET_NAMES[i % ASSET_NAMES.length],
     itemStyle: { color: COLORS[i % COLORS.length] },
    })),
  }],
 }), [result.weights]);

 const frontierOption = useMemo(() => ({
  tooltip: {
   trigger: 'axis' as const,
   backgroundColor: 'rgba(11,15,25,0.92)',
   borderColor: 'rgba(222,255,154,0.2)',
   textStyle: { color: '#e8eaed', fontSize: 12, fontFamily: 'JetBrains Mono, monospace' },
   formatter: (params: any) => {
    const p = params[0];
    return `<div>Risk: ${p.data[0].toFixed(2)}%</div><div>Return: ${p.data[1].toFixed(2)}%</div>`;
   },
  },
  grid: { left: 60, right: 25, top: 35, bottom: 45 },
  xAxis: {
   type: 'value' as const,
   name: 'Portfolio Volatility (σ) %',
   nameTextStyle: { color: 'rgba(255,255,255,0.4)', fontSize: 11, fontFamily: 'JetBrains Mono, monospace' },
   axisLine: { lineStyle: { color: 'rgba(255,255,255,0.1)' } },
   axisLabel: { color: 'rgba(255,255,255,0.4)', fontSize: 10, fontFamily: 'JetBrains Mono', formatter: '{value}%' },
   splitLine: { lineStyle: { color: 'rgba(255,255,255,0.04)', type: 'dashed' as const } },
  },
  yAxis: {
   type: 'value' as const,
   name: 'Expected Return E(R) %',
   nameTextStyle: { color: 'rgba(255,255,255,0.4)', fontSize: 11, fontFamily: 'JetBrains Mono, monospace' },
   axisLine: { lineStyle: { color: 'rgba(255,255,255,0.1)' } },
   axisLabel: { color: 'rgba(255,255,255,0.4)', fontSize: 10, fontFamily: 'JetBrains Mono', formatter: '{value}%' },
   splitLine: { lineStyle: { color: 'rgba(255,255,255,0.04)', type: 'dashed' as const } },
  },
  series: [
   {
    type: 'scatter',
    data: frontierPoints.map(p => [+(p.vol * 100).toFixed(3), +(p.ret * 100).toFixed(3)]),
    symbolSize: 3,
    itemStyle: { color: 'rgba(255,255,255,0.06)' },
    name: 'Frontier Candidates',
   },
   {
    type: 'scatter',
    data: [[+(result.portfolioVol * 100).toFixed(3), +(result.portfolioReturn * 100).toFixed(3)]],
    symbolSize: 16,
    itemStyle: { color: '#10b981', shadowBlur: 12, shadowColor: 'rgba(222,255,154,0.6)' },
    label: {
     show: true,
     position: 'right',
     formatter: 'OPTIMAL',
     color: '#10b981',
     fontSize: 10,
     fontFamily: 'JetBrains Mono, monospace',
     fontWeight: 'bold',
    },
    name: 'Optimal Portfolio',
   },
  ],
 }), [frontierPoints, result]);

 return (
  <>
  <div className="h-full w-full overflow-y-auto custom-scrollbar antialiased engine-workspace-wrapper" style={{ backgroundColor: '#0a0b0d' }}>
   <div className="max-w-7xl mx-auto px-4 sm:px-8 py-6 space-y-5">
    {/* HEADER */}
    <div className="border border-white/5 p-4 flex items-center gap-4">
      {onBack && (
      <button onClick={onBack}
       className="flex items-center gap-1.5 px-3 py-2 rounded-none text-sm font-bold uppercase tracking-wider text-white/40 hover:text-cyan-400 transition-all"
       style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)' }}>
       <ArrowLeft size={14} /> Back
      </button>
     )}
     <div className="w-11 h-11 rounded-none flex items-center justify-center text-lg font-bold"
      style={{ background: '#0a0b0d', border: '1px solid rgba(255,255,255,0.1)', color: '#22d3ee' }}>
      μσ
     </div>
      <div>
       <h1 className="text-xl font-bold text-white tracking-tight">Markowitz Mean-Variance Optimization</h1>
       <p className="text-sm text-white/40">Quadratic optimization of portfolio weights along the efficient frontier</p>
      </div>
      <div className="ml-auto">
       <InstrumentPicker symbol={symbol} onSymbolChange={setSymbol} loading={candlesLoading} onSnapshotReady={handleSnapshotReady} />
      </div>
      <div className="ml-auto hidden sm:block">
       <span className="text-xs text-emerald-400 bg-[#0a0b0d] border border-white/5 px-3 py-1 rounded-none uppercase tracking-wider font-mono">
        ● Computational Kernel Active
       </span>
      </div>
    </div>

     {/* PILLAR 1 — GOVERNING EQUATION FRAME (CAPM BLUEPRINT) */}
     <div className="w-full flex flex-col justify-center items-center py-6 border-b border-t border-white/5 bg-[#0a0b0d] mb-6">
       <span className="text-[10px] tracking-[0.2em] uppercase text-zinc-500 mb-3">
         Governing Equation — Framework Core
       </span>
        <div className="pillar1-classic-typeset">

     <div className="text-xs text-white/40 font-mono uppercase tracking-widest mb-4 text-center">Governing Optimization Objective</div>
     <div className="latex-scroll-container flex flex-wrap items-center justify-center gap-x-6 gap-y-2 px-4">
        <BlockMath math={`
\\begin{aligned}
\\min_{w} \\quad &\\frac{1}{2} w^T \\Sigma w - \\lambda w^T \\mu \\\\
\\text{s.t.} \\quad &\\sum w_i = 1, \\; w_i \\ge 0
\\end{aligned}
`} />
     </div>
     <div className="mt-3 flex items-center justify-center gap-3 sm:gap-6 text-xs text-white/40 font-mono leading-relaxed flex-wrap">
      <span>w: Optimal Portfolio Weights</span>
      <span>μ: Expected Returns Vector</span>
      <span>Σ: Covariance Matrix</span>
      <span>λ: Risk Aversion</span>
     </div>
    
        </div>
     </div>

     <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 w-full max-w-full">

     {/* ─── PILLAR 2: INPUT PARAMETERS (LEFT) ─── */}
     <div className="lg:col-span-4 fluid-card bg-[#0a0b0d] border border-white/5 rounded-none p-5 space-y-5">
      <div className="text-xs text-white font-semibold uppercase tracking-wider flex items-center gap-2">
       <TrendingUp size={14} className="text-cyan-400" />
       // PARAMETER_CONTROLS // INPUT_VECTORS
      </div>

      <div className="space-y-4">
       <h3 className="text-[11px] font-mono font-bold uppercase tracking-wider text-white/40 border-l-2 border-cyan-400 pl-2">
        Strategic Control Parameters
       </h3>

       <SliderInput label="Number of Investable Assets (nAssets)" symbol="n" value={nAssets} min={3} max={10} step={1} decimals={0}
        subtext="Size of the investable universe basket."
        onChange={setNAssets} accentColor="#06b6d4" />

       <SliderInput label="Risk Aversion Coefficient (λ)" symbol="λ" value={riskAversion} min={0.5} max={10} step={0.1} decimals={1}
        subtext="Penalty intensity applied to portfolio variance."
        onChange={setRiskAversion} />

       <SliderInput label="Minimum Target Return (E(Rp))" symbol="E(Rp)" value={targetReturn} min={0.02} max={0.20} step={0.005} decimals={3}
        subtext="Minimum expected hurdle rate required by mandate."
        onChange={setTargetReturn} accentColor="#a855f7" />
      </div>

       <div className="pt-4 border-t border-white/5/60">
       <div className="text-xs text-white/40 font-mono space-y-1">
        <div className="flex justify-between">
         <span>Universe Size</span>
         <span className="text-cyan-400 font-bold">{nAssets} assets</span>
        </div>
        <div className="flex justify-between">
         <span>Max Asset Return</span>
         <span className="text-cyan-400 font-bold">{(Math.max(...mu) * 100).toFixed(1)}%</span>
        </div>
        <div className="flex justify-between">
         <span>Avg Correlation</span>
         <span className="text-white/40 font-bold">
          {(sigma.flatMap((row, i) => row.filter((_, j) => j > i)).reduce((a, b) => a + b, 0) / Math.max(1, sigma.flatMap((row, i) => row.filter((_, j) => j > i)).length) / (sigma[0]?.[0] || 1)).toFixed(2)}
         </span>
        </div>
       </div>
      </div>

      <button onClick={handleExplain}
       className="w-full flex items-center justify-center gap-2 py-2.5 px-3 text-[10px] font-mono font-bold uppercase tracking-widest transition-all duration-200 mt-3"
       style={{ background: 'rgba(139,92,246,0.06)', border: '1px solid rgba(139,92,246,0.2)', color: '#8b5cf6' }}>
       <Brain size={13} /> Explain This Result
      </button>
     </div>



     {/* ─── PILLAR 4: LIVE OUTPUT ANIMATION (RIGHT) ─── */}
     <div className="lg:col-span-4 fluid-card bg-[#0a0b0d] border border-white/5 rounded-none p-5">
      <div className="flex items-center justify-between border-b border-white/5 pb-2 mb-3">
       <div>
        <h2 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2">
         <Sigma size={14} className="text-cyan-400" />
         // REAL_TIME_LEDGER // LIVE_EXECUTION_STREAM
        </h2>
        <p className="text-[10px] font-mono text-white/40 uppercase tracking-widest">
         {chartView === 'donut' ? 'Donut Allocation Chart' : 'Efficient Frontier Curve'}
        </p>
       </div>
       <div className="flex gap-1">
        <button onClick={() => setChartView('donut')}
         className={`px-3 py-1.5 rounded text-[10px] font-mono font-bold uppercase tracking-wider transition-all ${
          chartView === 'donut'
           ? 'text-cyan-400 bg-emerald-400/20 border border-emerald-400/30'
           : 'text-white/40 bg-transparent border border-transparent hover:border-white/5'}`}>
         Allocation
        </button>
        <button onClick={() => setChartView('frontier')}
         className={`px-3 py-1.5 rounded text-[10px] font-mono font-bold uppercase tracking-wider transition-all ${
          chartView === 'frontier'
           ? 'text-cyan-400 bg-cyan-400/20 border border-cyan-400/30'
           : 'text-white/40 bg-transparent border border-transparent hover:border-white/5'}`}>
         Frontier
        </button>
       </div>
      </div>

      <div className="w-full bg-[#0a0b0d] border border-white/5 rounded-none" style={{ height: 380 }}>
       <ReactECharts key={chartView} option={chartView === 'donut' ? donutOption : frontierOption} style={{ height: 380, width: '100%' }} />
      </div>

      <div className="mt-3 text-xs font-mono text-white/40 bg-[#0a0b0d] p-3 rounded-none border border-white/5 leading-relaxed">
       {chartView === 'donut' ? (
        <span className="text-white/40 font-bold">Allocation Breakdown:</span>
       ) : (
        <span className="text-white/40 font-bold">Efficient Frontier:</span>
       )}
       {' '}{chartView === 'donut'
        ? 'Donut chart maps the active optimal weight vector w_i across the selected asset universe. Slices dynamically rebalance as control parameters are adjusted.'
        : 'Scatter plot of 300 random portfolio permutations. The glowing neon green marker identifies the current optimal portfolio location on the risk-return spectrum.'}
      </div>
     </div>
    </div>
   </div>
  </div>
  <Suspense>
  <ExplainResultModal isOpen={explainOpen} onClose={() => setExplainOpen(false)} result={explainResultData} />
  </Suspense>
  </>
 );
};
