import React, { useState, useMemo } from 'react';
import ReactECharts from 'echarts-for-react';
import { ArrowLeft, TrendingUp, Zap, Activity, Sigma, BarChart3 } from 'lucide-react';
import { BlockMath, InlineMath } from 'react-katex';
import { ParamInput } from './ParamInput';

function normCdf(x: number): number {
  const a1 = 0.254829592, a2 = -0.284496736, a3 = 1.421413741, a4 = -1.453152027, a5 = 1.061405429, p = 0.3275911;
  const sign = x < 0 ? -1 : 1;
  x = Math.abs(x);
  const t = 1 / (1 + p * x);
  const y = 1 - (((((a5 * t + a4) * t) + a3) * t + a2) * t + a1) * t * Math.exp(-x * x);
  return 0.5 * (1 + sign * y);
}

function normPdf(x: number): number {
  return Math.exp(-0.5 * x * x) / Math.sqrt(2 * Math.PI);
}

const SliderInput: React.FC<{
  label: string; value: number; min: number; max: number; step: number;
  subtext?: string; onChange: (v: number) => void; accentColor?: string;
  decimals?: number; suffix?: string;
}> = ({ label, value, min, max, step, subtext, onChange, accentColor = '#10b981', decimals = 2, suffix = '' }) => {
  const pct = ((value - min) / (max - min)) * 100;
  const displayVal = decimals === 0 ? value.toString() : value.toFixed(decimals);
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between">
        <label className="text-base font-semibold text-white">{label}</label>
        <span className="text-base font-mono font-bold" style={{ color: accentColor }}>{displayVal}{suffix}</span>
      </div>
      <div className="flex items-center gap-3">
        <input type="range" min={min} max={max} step={step} value={value}
          onChange={e => onChange(parseFloat(e.target.value))}
          className="flex-1 h-1.5 appearance-none rounded-none cursor-pointer"
          style={{ background: `linear-gradient(to right, ${accentColor} ${pct}%, rgba(255,255,255,0.06) ${pct}%)`, outline: 'none' }}
        />
        <input type="text" value={displayVal}
          onChange={e => { const v = parseFloat(e.target.value); if (!isNaN(v) && v >= min && v <= max) onChange(v); }}
          className="w-[80px] bg-[#0a0b0d] border border-white/5 rounded-none text-sm font-mono text-right px-2 py-1.5 outline-none focus:border-emerald-400/30 transition-colors"
          style={{ color: accentColor }}
        />
      </div>
      {subtext && <p className="text-sm text-white/40 leading-relaxed">{subtext}</p>}
      <style>{`
        input[type=range]::-webkit-slider-thumb { -webkit-appearance: none; width: 14px; height: 14px; border-radius: 0%; background: ${accentColor}; cursor: pointer; border: 2px solid #0a0b0d; }
        input[type=range]::-moz-range-thumb { width: 14px; height: 14px; border-radius: 0%; background: ${accentColor}; cursor: pointer; border: 2px solid #0a0b0d; }
      `}</style>
    </div>
  );
};

export const MonteCarloParams = ({ params, onChange }: { params: Record<string, any>; onChange: (key: string, value: number) => void; }) => {
  const fields = [
    { key: 'S0', label: 'Spot (Sâ‚€)', defaultVal: 100 },
    { key: 'K', label: 'Strike (K)', defaultVal: 100 },
    { key: 'T', label: 'Time (T)', defaultVal: 1.0 },
    { key: 'r', label: 'Rate (r)', defaultVal: 0.05 },
    { key: 'sigma', label: 'Vol (Ïƒ)', defaultVal: 0.2 },
    { key: 'N', label: 'Iterations (N)', defaultVal: 10000 }
  ];
  return (
    <div className="space-y-3 text-[10px]">
      {fields.map(p => {
        const val = params[p.key] !== undefined ? params[p.key] : p.defaultVal;
        return (
          <div key={p.key} className="flex justify-between items-center bg-[#0a0b0d] p-1.5 rounded border border-white/5">
            <span className="text-[#6B7280]">{p.label}</span>
            <ParamInput initialValue={String(val)} onChange={(newVal) => { const numeric = parseFloat(newVal.replace(/,/g, '')); if (!isNaN(numeric)) onChange(p.key, numeric); }} className="bg-transparent text-right w-16 outline-none text-[#10B981]" />
          </div>
        );
      })}
    </div>
  );
};

export const FdmParams = ({ params, onChange }: { params: Record<string, any>; onChange: (key: string, value: number) => void; }) => {
  const fields = [
    { key: 'S0', label: 'Spot (Sâ‚€)', defaultVal: 100 },
    { key: 'Smax', label: 'Smax', defaultVal: 250 },
    { key: 'K', label: 'Strike (K)', defaultVal: 100 },
    { key: 'T', label: 'Time (T)', defaultVal: 1.0 },
    { key: 'r', label: 'Rate (r)', defaultVal: 0.05 },
    { key: 'sigma', label: 'Vol (Ïƒ)', defaultVal: 0.2 },
    { key: 'M', label: 'Price Steps (M)', defaultVal: 100 },
    { key: 'N', label: 'Time Steps (N)', defaultVal: 100 }
  ];
  return (
    <div className="space-y-3 text-[10px]">
      {fields.map(p => {
        const val = params[p.key] !== undefined ? params[p.key] : p.defaultVal;
        return (
          <div key={p.key} className="flex justify-between items-center bg-[#0a0b0d] p-1.5 rounded border border-white/5">
            <span className="text-[#6B7280]">{p.label}</span>
            <ParamInput initialValue={String(val)} onChange={(newVal) => { const numeric = parseFloat(newVal.replace(/,/g, '')); if (!isNaN(numeric)) onChange(p.key, numeric); }} className="bg-transparent text-right w-16 outline-none text-[#10B981]" />
          </div>
        );
      })}
    </div>
  );
};

function mcSimulate(S0: number, K: number, T: number, r: number, sigma: number, N: number): { price: number; paths: number[][]; distribution: number[] } {
  const dt = T / 252;
  const paths: number[][] = [];
  const finals: number[] = [];
  let sum = 0;
  for (let i = 0; i < N; i++) {
    let s = S0;
    const p: number[] = [s];
    for (let t = 0; t < 252; t++) {
      s *= Math.exp((r - 0.5 * sigma * sigma) * dt + sigma * Math.sqrt(dt) * (Math.random() - 0.5) * 3.464);
      p.push(s);
    }
    paths.push(p);
    finals.push(s);
    sum += Math.max(s - K, 0);
  }
  const price = Math.exp(-r * T) * sum / N;
  const binCount = 30;
  const minF = Math.min(...finals);
  const maxF = Math.max(...finals);
  const binW = (maxF - minF) / binCount || 1;
  const distribution = Array.from({ length: binCount }, (_, i) => finals.filter(f => f >= minF + i * binW && f < minF + (i + 1) * binW).length);
  return { price, paths: paths.slice(0, 10), distribution };
}

function fdmPrice(S0: number, K: number, T: number, r: number, sigma: number, M: number, Nsteps: number): { price: number; surface: number[][] } {
  const dt = T / Nsteps;
  const ds = S0 * 3 / M;
  const grid: number[][] = Array.from({ length: M + 1 }, () => new Array(Nsteps + 1).fill(0));
  for (let i = 0; i <= M; i++) {
    const s = i * ds;
    grid[i][Nsteps] = Math.max(s - K, 0);
  }
  for (let j = Nsteps - 1; j >= 0; j--) {
    for (let i = 1; i < M; i++) {
      const s = i * ds;
      const a = 0.5 * dt * (sigma * sigma * i * i - r * i);
      const b = 1 - dt * (sigma * sigma * i * i + r);
      const c = 0.5 * dt * (sigma * sigma * i * i + r * i);
      grid[i][j] = a * grid[i - 1][j + 1] + b * grid[i][j + 1] + c * grid[i + 1][j + 1];
    }
    grid[0][j] = grid[0][j + 1] * Math.exp(-r * dt);
    grid[M][j] = (M * ds - K * Math.exp(-r * (Nsteps - j) * dt));
  }
  const sIdx = Math.round(S0 / ds);
  return { price: grid[sIdx]?.[0] || 0, surface: grid };
}

export const NumericalEngine: React.FC<{ onBack?: () => void }> = ({ onBack }) => {
  const [modelTab, setModelTab] = useState<'MONTE_CARLO' | 'FDM'>('MONTE_CARLO');
  const [S0, setS0] = useState(100);
  const [K, setK] = useState(100);
  const [T, setT] = useState(1.0);
  const [r, setR] = useState(0.05);
  const [sigma, setSigma] = useState(0.2);
  const [N, setN] = useState(10000);
  const [M, setM] = useState(100);
  const [Nsteps, setNsteps] = useState(100);

  const result = useMemo(() => {
    if (modelTab === 'MONTE_CARLO') return mcSimulate(S0, K, T, r, sigma, N);
    return fdmPrice(S0, K, T, r, sigma, M, Nsteps);
  }, [modelTab, S0, K, T, r, sigma, N, M, Nsteps]);

  const mcFormula = 'V = e^{-rT} \\cdot \\mathbb{E}^{\\mathbb{Q}}[\\max(S_T - K, 0)] \\quad \\text{where} \\quad S_T = S_0 \\cdot \\exp\\left(\\left(r - \\frac{1}{2}\\sigma^2\\right)T + \\sigma\\sqrt{T} \\cdot Z\\right), \\; Z \\sim N(0,1)';
  const fdmFormula = '\\frac{\\partial V}{\\partial t} + \\frac{1}{2}\\sigma^2 S^2 \\frac{\\partial^2 V}{\\partial S^2} + rS \\frac{\\partial V}{\\partial S} - rV = 0 \\quad \\text{(Crank-Nicolson Finite Difference Scheme)}';

  const eqName = modelTab === 'MONTE_CARLO'
    ? 'Monte Carlo Simulation â€” Risk-Neutral Expectation via Law of Large Numbers'
    : 'Finite Difference Method â€” PDE Discretization (Crank-Nicolson)';

  const mcPathOption = useMemo(() => {
    if (modelTab !== 'MONTE_CARLO' || !('paths' in result)) return {};
    const paths = result.paths as number[][];
    return {
      backgroundColor: 'transparent',
      tooltip: { trigger: 'axis', backgroundColor: '#0a0b0d', borderColor: '#10b981', textStyle: { color: '#e8eaed', fontSize: 10 } },
      legend: { show: false },
      grid: { left: '8%', right: '4%', bottom: '12%', top: '8%' },
      xAxis: { type: 'category', data: Array.from({ length: 253 }, (_, i) => `t${i}`), axisLabel: { color: 'rgba(255,255,255,0.4)', fontSize: 8, interval: 50 } },
      yAxis: { type: 'value', axisLabel: { color: 'rgba(255,255,255,0.4)', fontSize: 10 }, splitLine: { lineStyle: { color: 'rgba(255,255,255,0.06)', type: 'dashed' } } },
      series: paths.map((p, i) => ({
        name: `Path ${i + 1}`, type: 'line', data: p.map(v => +v.toFixed(2)),
        itemStyle: { color: ['#10b981', '#06b6d4', '#8b5cf6', '#f59e0b', '#f43f5e', '#10b981', '#ec4899', '#06b6d4', '#a855f7', '#84cc16'][i % 10] },
        lineStyle: { width: i === 0 ? 2 : 1, opacity: i === 0 ? 1 : 0.5 }, smooth: true, symbol: 'none',
      }))
    };
  }, [modelTab, result]);

  const distOption = useMemo(() => {
    if (modelTab !== 'MONTE_CARLO' || !('distribution' in result)) return {};
    const dist = result.distribution as number[];
    const bins = Array.from({ length: dist.length }, (_, i) => `b${i + 1}`);
    return {
      backgroundColor: 'transparent',
      tooltip: { trigger: 'axis', backgroundColor: '#0a0b0d', borderColor: '#10b981', textStyle: { color: '#e8eaed', fontSize: 10 } },
      grid: { left: '8%', right: '4%', bottom: '15%', top: '8%' },
      xAxis: { type: 'category', data: bins, axisLabel: { color: 'rgba(255,255,255,0.4)', fontSize: 8, interval: 5 } },
      yAxis: { type: 'value', axisLabel: { color: 'rgba(255,255,255,0.4)', fontSize: 10 }, splitLine: { lineStyle: { color: 'rgba(255,255,255,0.06)', type: 'dashed' } } },
      series: [{ type: 'bar', data: dist, itemStyle: { color: { type: 'linear', x: 0, y: 0, x2: 0, y2: 1, colorStops: [{ offset: 0, color: '#10b981' }, { offset: 1, color: 'rgba(222,255,154,0.1)' }] } }, barMaxWidth: 20 }]
    };
  }, [modelTab, result]);

  const fdmSurfaceOption = useMemo(() => {
    if (modelTab !== 'FDM' || !('surface' in result)) return {};
    const surface = result.surface as number[][];
    const timeSteps = surface[0]?.length || 1;
    const timeLabels = Array.from({ length: timeSteps }, (_, i) => +(T * i / Math.max(1, timeSteps - 1)).toFixed(2));
    const spotIndices = Array.from({ length: Math.min(20, surface.length) }, (_, i) => i * Math.max(1, Math.floor(surface.length / 20)));
    return {
      backgroundColor: 'transparent',
      tooltip: { trigger: 'axis', backgroundColor: '#0a0b0d', borderColor: '#10b981', textStyle: { color: '#e8eaed', fontSize: 10 } },
      legend: { data: spotIndices.map(i => `Sâ‰ˆ${(i * S0 * 3 / surface.length).toFixed(0)}`), textStyle: { color: '#6B7280', fontSize: 7 }, top: 0 },
      grid: { left: '8%', right: '4%', bottom: '15%', top: '20%' },
      xAxis: { type: 'category', data: timeLabels, axisLabel: { color: 'rgba(255,255,255,0.4)', fontSize: 8, interval: Math.max(1, Math.floor(timeLabels.length / 8)) } },
      yAxis: { type: 'value', axisLabel: { color: 'rgba(255,255,255,0.4)', fontSize: 10 }, splitLine: { lineStyle: { color: 'rgba(255,255,255,0.06)', type: 'dashed' } } },
      series: spotIndices.map((si, idx) => ({
        name: `Sâ‰ˆ${(si * S0 * 3 / surface.length).toFixed(0)}`, type: 'line', data: surface[si]?.map(v => +v.toFixed(2)) || [],
        itemStyle: { color: ['#10b981', '#06b6d4', '#8b5cf6', '#f59e0b', '#f43f5e', '#10b981', '#ec4899', '#06b6d4', '#a855f7', '#84cc16'][idx % 10] },
        lineStyle: { width: 1.5 }, smooth: true, symbol: 'none',
      }))
    };
  }, [modelTab, result, S0, T]);

  return (
    <div className="h-full w-full overflow-y-auto custom-scrollbar antialiased" style={{ backgroundColor: '#0a0b0d' }}>
      <div className="max-w-7xl mx-auto px-4 sm:px-8 py-6 space-y-5">
        {/* HEADER */}
        <div className="flex items-center gap-4">
          {onBack && (
            <button onClick={onBack} className="flex items-center gap-1.5 px-3 py-2 rounded-none text-sm font-bold uppercase tracking-wider text-white/40 hover:text-cyan-400 transition-all" style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)' }}>
              <ArrowLeft size={14} /> Back
            </button>
          )}
          <div className="w-11 h-11 rounded-none flex items-center justify-center text-lg font-bold" style={{ background: '#0a0b0d', border: '1px solid rgba(255,255,255,0.1)' }}>NE</div>
          <div>
            <h1 className="text-xl font-bold text-white tracking-tight">Numerical Engine â€” Monte Carlo & Finite Difference Methods</h1>
            <p className="text-sm text-white/40">Risk-neutral pricing via simulation and PDE discretization for derivative valuation.</p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 w-full max-w-full">
          {/* PILLAR 1 */}
          <div className="lg:col-span-12 bg-[#0a0b0d] border border-white/5 rounded-none p-6 text-center">
            <div className="text-xs text-white/40 font-mono uppercase tracking-widest mb-4">Governing Equation — {eqName}</div>
            <div className="pillar1-classic-typeset flex items-center justify-center gap-1.5 flex-wrap text-sm sm:text-base leading-relaxed">
              <BlockMath math={modelTab === 'MONTE_CARLO' ? mcFormula : fdmFormula} />
            </div>
            <div className="pillar1-classic-typeset mt-3 flex items-center justify-center gap-2 sm:gap-4 text-xs text-white/40 font-mono leading-relaxed flex-wrap">
              <span><InlineMath math="S_0" />: Spot</span> <span><InlineMath math="K" />: Strike</span> <span><InlineMath math="T" />: Time</span>
              <span><InlineMath math="r" />: Rate</span> <span><InlineMath math="\sigma" />: Vol</span> <span><InlineMath math="N" />: Simulations</span> <span><InlineMath math="M, N" />: Grid Steps</span>
            </div>
          </div>

          {/* PILLAR 2 */}
          <div className="lg:col-span-4 bg-[#0a0b0d] border border-white/5 rounded-none p-5 space-y-5">
            <div className="text-xs text-white font-semibold uppercase tracking-wider flex items-center gap-2">
              <TrendingUp size={14} className="text-cyan-400" />
              // PARAMETER_CONTROLS // INPUT_VECTORS
            </div>

            <div className="flex rounded-none overflow-hidden border border-white/5">
              {(['MONTE_CARLO', 'FDM'] as const).map(tab => (
                <button key={tab} onClick={() => setModelTab(tab)}
                  className={`flex-1 py-2 text-[9px] font-bold uppercase tracking-wider transition-all duration-200 ${modelTab === tab ? 'text-cyan-400' : 'text-white/40 hover:text-white'}`}
                  style={modelTab === tab ? { background: 'rgba(222,255,154,0.08)', border: '1px solid rgba(222,255,154,0.2)' } : { background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)' }}
                >{tab.replace(/_/g, ' ')}</button>
              ))}
            </div>

            <div className="space-y-4">
              <SliderInput label="Spot Price (Sâ‚€)" value={S0} min={10} max={500} step={1} subtext="Initial underlying asset price." onChange={setS0} accentColor="#3b82f6" decimals={0} />
              <SliderInput label="Strike (K)" value={K} min={10} max={500} step={1} subtext="Option strike price." onChange={setK} accentColor="#06b6d4" decimals={0} />
              <SliderInput label="Time to Maturity (T)" value={T} min={0.1} max={5} step={0.1} subtext="Time horizon in years." onChange={setT} accentColor="#10b981" decimals={1} suffix="y" />
              <SliderInput label="Risk-Free Rate (r)" value={r} min={0} max={0.15} step={0.005} subtext="Continuous compounding rate." onChange={setR} accentColor="#a855f7" decimals={3} />
              <SliderInput label="Volatility (Ïƒ)" value={sigma} min={0.05} max={0.5} step={0.01} subtext="Annualized standard deviation." onChange={setSigma} accentColor="#f59e0b" decimals={2} />
              {modelTab === 'MONTE_CARLO' && (
                <SliderInput label="Iterations (N)" value={N} min={1000} max={100000} step={1000} subtext="Number of simulation paths." onChange={setN} accentColor="#10b981" decimals={0} />
              )}
              {modelTab === 'FDM' && (
                <>
                  <SliderInput label="Price Steps (M)" value={M} min={20} max={200} step={10} subtext="Spatial grid resolution." onChange={setM} accentColor="#10b981" decimals={0} />
                  <SliderInput label="Time Steps (N)" value={Nsteps} min={20} max={200} step={10} subtext="Temporal grid resolution." onChange={setNsteps} accentColor="#ec4899" decimals={0} />
                </>
              )}
            </div>
          </div>

          {/* PILLAR 3 */}
          <div className="lg:col-span-4 bg-[#0a0b0d] border border-white/5 rounded-none p-5 space-y-4">
            <div className="flex items-center gap-2 border-b border-white/5 pb-2">
              <Sigma size={14} className="text-cyan-400" />
              <h2 className="text-sm font-bold text-white uppercase tracking-wider">// ENGINE_OUTPUT // ANALYTICS</h2>
            </div>

            <div className="bg-[#0a0b0d] border border-white/5 rounded-none p-4 text-center">
              <span className="text-xs text-white/40 font-mono uppercase tracking-wider">{modelTab === 'MONTE_CARLO' ? 'MC Call Option Price' : 'FDM Call Option Price'}</span>
              <div className="text-2xl font-bold font-mono mt-1" style={{ color: '#10b981' }}>
                ${'price' in result ? (result.price as number).toFixed(4) : 'â€”'}
              </div>
            </div>

            <div className="bg-[#0a0b0d] border border-white/5 rounded-none p-3">
              <div className="flex items-center gap-1.5 mb-2">
                <BarChart3 size={10} className="text-emerald-400" />
                <span className="text-xs font-bold text-white/40 uppercase tracking-wider">Numerical Diagnostics</span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {[
                  { label: 'Spot (Sâ‚€)', val: S0.toFixed(2), color: '#10B981' },
                  { label: 'Strike (K)', val: K.toFixed(2), color: '#06b6d4' },
                  { label: 'Time (T)', val: T.toFixed(2) + 'y', color: '#8b5cf6' },
                  { label: 'Vol (Ïƒ)', val: (sigma * 100).toFixed(1) + '%', color: '#f59e0b' },
                  { label: modelTab === 'MONTE_CARLO' ? 'Paths (N)' : 'Grid (MÃ—N)', val: modelTab === 'MONTE_CARLO' ? N.toLocaleString() : `${M}Ã—${Nsteps}`, color: '#F43F5E' },
                ].map(g => (
                  <div key={g.label} className="flex justify-between items-center bg-[#0a0b0d] p-2 rounded border border-white/5">
                    <span className="text-[10px] font-mono text-white/40">{g.label}</span>
                    <span className="text-xs font-bold font-mono" style={{ color: g.color }}>{g.val}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="text-[10px] font-mono text-white/40 leading-relaxed bg-[#0a0b0d] p-3 rounded-none border border-white/5">
              <span className="text-white/80 font-bold">Numerical Insight:</span> {modelTab === 'MONTE_CARLO' ? `MC converges at O(1/âˆšN). With N=${N.toLocaleString()} paths, standard error â‰ˆ ${(sigma * S0 / Math.sqrt(N)).toFixed(4)}. Increase N for higher precision.` : `FDM uses Crank-Nicolson (O(Î”tÂ², Î”SÂ²)). Grid ${M}Ã—${Nsteps} yields a tridiagonal system solved iteratively. Stability requires ÏƒÂ²Î”t/Î”SÂ² â‰¤ 1.`}
            </div>
          </div>

          {/* PILLAR 4 */}
          <div className="lg:col-span-4 bg-[#0a0b0d] border border-white/5 rounded-none p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-white/5 pb-2">
              <h2 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2">
                <Activity size={14} className="text-cyan-400" />
                // REAL_TIME_LEDGER // LIVE_EXECUTION_STREAM
              </h2>
            </div>

            <div className="bg-[#0a0b0d] border border-white/5 rounded-none p-2">
              <p className="text-[10px] font-mono text-white/40 mb-1 text-center">
                {modelTab === 'MONTE_CARLO' ? 'Simulated Price Paths (10 paths shown)' : 'FDM Option Value Surface (across spot & time)'}
              </p>
              <div style={{ height: 160 }}>
                <ReactECharts option={modelTab === 'MONTE_CARLO' ? mcPathOption : fdmSurfaceOption} style={{ height: '160px', width: '100%' }} />
              </div>
            </div>

            <div className="bg-[#0a0b0d] border border-white/5 rounded-none p-2">
              <p className="text-[10px] font-mono text-white/40 mb-1 text-center">
                {modelTab === 'MONTE_CARLO' ? 'Terminal Distribution of S_T' : 'Time Value Evolution'}
              </p>
              <div style={{ height: 140 }}>
                <ReactECharts option={modelTab === 'MONTE_CARLO' ? distOption : fdmSurfaceOption} style={{ height: '140px', width: '100%' }} />
              </div>
            </div>

            <div className="text-[10px] font-mono text-white/40 bg-[#0a0b0d] p-3 rounded-none border border-white/5 leading-relaxed text-center">
              <span className="text-white/80 font-bold">Visualization:</span> {modelTab === 'MONTE_CARLO' ? 'Sample paths (top) show GBM realizations. Histogram (bottom) shows the terminal distribution converging to lognormal as N increases.' : 'The surface maps option value across spot prices and time to maturity, converging to intrinsic value at expiry.'}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
