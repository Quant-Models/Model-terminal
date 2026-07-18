import React, { useState, useMemo } from 'react';
import { EChartsLite as ReactECharts } from './EChartsLite';
import { ArrowLeft, TrendingUp, Sigma, PieChart, Zap } from 'lucide-react';
import { BlockMath } from 'react-katex';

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

function generateAssetUniverse(n: number): { mu: number[]; sigma: number[][] } {
 const assetNames = ['Equity', 'Bonds', 'Gold', 'Real Estate', 'Commodities', 'EM Equity', 'TIPS', 'Infrastructure', 'Private Equity', 'Cash'];
 const baseReturns = [0.12, 0.05, 0.06, 0.08, 0.07, 0.14, 0.04, 0.09, 0.15, 0.02];
 const baseVols = [0.20, 0.08, 0.14, 0.16, 0.18, 0.28, 0.06, 0.14, 0.25, 0.04];

 const mu: number[] = [];
 const sigma: number[][] = Array.from({ length: n }, () => Array(n).fill(0));

 for (let i = 0; i < n; i++) {
  mu.push(baseReturns[i % baseReturns.length] + (i % 3 - 1) * 0.01);
 }

 for (let i = 0; i < n; i++) {
  for (let j = 0; j < n; j++) {
   if (i === j) {
    sigma[i][j] = baseVols[i % baseVols.length];
   } else {
    const corr = 0.4 - Math.abs(i - j) * 0.08 + (i % 2 === 0 ? 0.1 : -0.05);
    sigma[i][j] = Math.max(-0.20, Math.min(0.60, corr)) * baseVols[i % baseVols.length] * baseVols[j % baseVols.length];
   }
  }
 }

 return { mu, sigma };
}

function projectWeights(w: number[]): number[] {
 const n = w.length;
 let clamped = w.map(v => Math.max(0, v));
 let sum = clamped.reduce((a, b) => a + b, 0);
 if (sum > 0) {
  clamped = clamped.map(v => v / sum);
 } else {
  clamped = Array(n).fill(1 / n);
 }
 return clamped;
}

function optimizePortfolio(mu: number[], sigma: number[][], lambda: number, targetReturn: number): {
 weights: number[]; portfolioReturn: number; portfolioVol: number; feasible: boolean;
} {
 const n = mu.length;
 let w = Array(n).fill(1 / n);
 const lr = 0.01;
 const iterations = 5000;

 for (let iter = 0; iter < iterations; iter++) {
  const grad = Array(n).fill(0);
  for (let i = 0; i < n; i++) {
   let gradVal = 0;
   for (let j = 0; j < n; j++) {
    gradVal += sigma[i][j] * w[j];
   }
   grad[i] = gradVal - lambda * mu[i];
  }

  for (let i = 0; i < n; i++) {
   w[i] = w[i] - lr * grad[i];
  }
  w = projectWeights(w);

  if (iter % 100 === 99) {
   const portRet = w.reduce((s, v, i) => s + v * mu[i], 0);
   const targetDiff = portRet - targetReturn;
   if (Math.abs(targetDiff) > 0.005) {
    const adj = 0.001 * targetDiff;
    w = w.map((v, i) => Math.max(0, v + adj * mu[i]));
    w = projectWeights(w);
   }
  }
 }

 w = projectWeights(w);

 const portfolioReturn = w.reduce((s, v, i) => s + v * mu[i], 0);
 let variance = 0;
 for (let i = 0; i < n; i++) {
  for (let j = 0; j < n; j++) {
   variance += w[i] * w[j] * sigma[i][j];
  }
 }
 const portfolioVol = Math.sqrt(variance);

 const maxAssetReturn = Math.max(...mu);
 const feasible = targetReturn <= maxAssetReturn;

 return { weights: w, portfolioReturn, portfolioVol, feasible };
}

function generateFrontier(mu: number[], sigma: number[][], nPoints: number = 200): { vol: number; ret: number }[] {
 const n = mu.length;
 const points: { vol: number; ret: number }[] = [];

 for (let i = 0; i < nPoints; i++) {
  let w = Array.from({ length: n }, () => Math.random());
  w = projectWeights(w);

  const ret = w.reduce((s, v, i) => s + v * mu[i], 0);
  let variance = 0;
  for (let a = 0; a < n; a++) {
   for (let b = 0; b < n; b++) {
    variance += w[a] * w[b] * sigma[a][b];
   }
  }
  const vol = Math.sqrt(variance);
  points.push({ vol, ret });
 }

 return points;
}

const ASSET_NAMES = ['Equity', 'Bonds', 'Gold', 'Real Estate', 'Commodities', 'EM Equity', 'TIPS', 'Infrastructure', 'Private Equity', 'Cash'];
const COLORS = ['#10b981', '#06b6d4', '#f59e0b', '#a855f7', '#3b82f6', '#ef4444', '#10b981', '#f97316', '#ec4899', '#64748b'];

export const MarkowitzWorkspace: React.FC<{ onBack?: () => void }> = ({ onBack }) => {
 const [nAssets, setNAssets] = useState(5);
 const [riskAversion, setRiskAversion] = useState(2.5);
 const [targetReturn, setTargetReturn] = useState(0.08);
 const [chartView, setChartView] = useState<'donut' | 'frontier'>('donut');

 const { mu, sigma } = useMemo(() => generateAssetUniverse(nAssets), [nAssets]);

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
    name: ASSET_NAMES[i % ASSET_NAMES.length],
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
     <div className="ml-auto hidden sm:block">
      <span className="text-xs text-emerald-400 bg-[#0a0b0d] border border-white/5 px-3 py-1 rounded-none uppercase tracking-wider font-mono">
       â— Computational Kernel Active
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
     <div className="flex justify-center">
        <div className="pillar1-classic-typeset"><BlockMath math={`
\\begin{aligned}
\\min_{w} \\quad &\\frac{1}{2} w^T \\Sigma w - \\lambda w^T \\mu \\\\
\\text{s.t.} \\quad &\\sum w_i = 1, \\; w_i \\ge 0
\\end{aligned}
`} /></div>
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
     </div>



     {/* â”€â”€â”€ PILLAR 4: LIVE OUTPUT ANIMATION (RIGHT) â”€â”€â”€ */}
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
 );
};
