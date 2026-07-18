import React, { useState, useMemo } from 'react';
import { EChartsLite as ReactECharts } from './EChartsLite';
import { ArrowLeft, TrendingUp, Zap, Activity, Sigma, BarChart3 } from 'lucide-react';
import { BlockMath } from 'react-katex';
import { ParamInput } from './ParamInput';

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

export const PinnParams = ({ params = {}, onChange }: { params?: Record<string, any>; onChange?: (key: string, value: number) => void; }) => {
  const fields = [
    { key: 'S0', label: 'Spot Price (S0)', defaultVal: 100.0 },
    { key: 'K', label: 'Strike Price (K)', defaultVal: 100.0 },
    { key: 'T', label: 'Time to Maturity (T)', defaultVal: 1.0 },
    { key: 'r', label: 'Risk-free Rate (r)', defaultVal: 0.05 },
    { key: 'sigma', label: 'Volatility (σ)', defaultVal: 0.2 },
    { key: 'lambda_pde', label: 'PDE Penalty (λ)', defaultVal: 100.0 },
    { key: 'epochs', label: 'Training Epochs', defaultVal: 100 },
    { key: 'lr', label: 'Learning Rate (lr)', defaultVal: 0.01 },
  ];
  return (
    <div className="space-y-3 text-[10px]">
      {fields.map(p => {
        const val = params[p.key] !== undefined ? params[p.key] : p.defaultVal;
        return (
          <div key={p.key} className="flex justify-between items-center bg-[#0a0b0d] p-1.5 rounded border border-white/5">
            <span className="text-[#6B7280]">{p.label}</span>
            <ParamInput initialValue={String(val)} onChange={(newVal) => { const numeric = parseFloat(newVal.replace(/,/g, '')); if (!isNaN(numeric) && onChange) onChange(p.key, numeric); }} className="bg-transparent text-right w-16 outline-none text-[#10B981]" />
          </div>
        );
      })}
    </div>
  );
};

export const TdaParams = () => (
  <div className="space-y-3 text-[10px]">
    {[
      { label: 'Max Dimension', val: 'H1' },
      { label: 'Distance Metric', val: 'Euclidean' },
      { label: 'Filtration', val: 'Vietoris-Rips' },
      { label: 'Points', val: '500' }
    ].map(p => (
      <div key={p.label} className="flex justify-between items-center bg-[#0a0b0d] p-1.5 rounded border border-white/5">
        <span className="text-[#6B7280]">{p.label}</span>
        <ParamInput initialValue={String(p.val)} className="bg-transparent text-right w-20 outline-none text-[#10B981]" />
      </div>
    ))}
  </div>
);

export const QsvcParams = () => (
  <div className="space-y-3 text-[10px]">
    {[
      { label: 'Ansatz', val: 'ZZFeatureMap' },
      { label: 'Qubits', val: '4' },
      { label: 'Entanglement', val: 'Linear' },
      { label: 'Backend', val: 'AerSimulator' }
    ].map(p => (
      <div key={p.label} className="flex justify-between items-center bg-[#0a0b0d] p-1.5 rounded border border-white/5">
        <span className="text-[#6B7280]">{p.label}</span>
        <ParamInput initialValue={String(p.val)} className="bg-transparent text-right w-24 outline-none text-[#10B981]" />
      </div>
    ))}
  </div>
);

export const TimeGanParams = ({ params = {}, onChange }: { params?: Record<string, any>; onChange?: (key: string, value: number) => void; }) => {
  const fields = [
    { key: 'nUniverses', label: 'Synthetic Universes', defaultVal: 5 },
    { key: 'nDays', label: 'Timeline Days', defaultVal: 30 },
    { key: 'episodes', label: 'Generator Epochs', defaultVal: 100 },
    { key: 'transactionCost', label: 'Transaction Cost', defaultVal: 0.002 },
  ];
  return (
    <div className="space-y-3 text-[10px]">
      {fields.map(p => {
        const val = params[p.key] !== undefined ? params[p.key] : p.defaultVal;
        return (
          <div key={p.key} className="flex justify-between items-center bg-[#0a0b0d] p-1.5 rounded border border-white/5">
            <span className="text-[#6B7280]">{p.label}</span>
            <ParamInput initialValue={String(val)} onChange={(newVal) => { const numeric = parseFloat(newVal.replace(/,/g, '')); if (!isNaN(numeric) && onChange) onChange(p.key, numeric); }} className="bg-transparent text-right w-16 outline-none text-[#10B981]" />
          </div>
        );
      })}
    </div>
  );
};

export const RlHedgerParams = ({ params = {}, onChange }: { params?: Record<string, any>; onChange?: (key: string, value: number) => void; }) => {
  const fields = [
    { key: 'nUniverses', label: 'Trading Scenarios', defaultVal: 5 },
    { key: 'nDays', label: 'Sequential Days', defaultVal: 30 },
    { key: 'episodes', label: 'RL Training Episodes', defaultVal: 100 },
    { key: 'transactionCost', label: 'Hedging Slip Rate', defaultVal: 0.002 },
  ];
  return (
    <div className="space-y-3 text-[10px]">
      {fields.map(p => {
        const val = params[p.key] !== undefined ? params[p.key] : p.defaultVal;
        return (
          <div key={p.key} className="flex justify-between items-center bg-[#0a0b0d] p-1.5 rounded border border-white/5">
            <span className="text-[#6B7280]">{p.label}</span>
            <ParamInput initialValue={String(val)} onChange={(newVal) => { const numeric = parseFloat(newVal.replace(/,/g, '')); if (!isNaN(numeric) && onChange) onChange(p.key, numeric); }} className="bg-transparent text-right w-16 outline-none text-[#10B981]" />
          </div>
        );
      })}
    </div>
  );
};

export const SvmParams = ({ params = {}, onChange }: { params?: Record<string, any>; onChange?: (key: string, value: any) => void; }) => {
  const kernelVal = params.kernel || 'rbf';
  const cVal = params.C !== undefined ? params.C : 1.0;
  return (
    <div className="space-y-3 text-[10px]">
      <div className="flex justify-between items-center bg-[#0a0b0d] p-1.5 rounded border border-white/5">
        <span className="text-[#6B7280]">Regularization (C)</span>
        <ParamInput initialValue={String(cVal)} onChange={(newVal) => { const numeric = parseFloat(newVal.replace(/,/g, '')); if (!isNaN(numeric) && onChange) onChange('C', numeric); }} className="bg-transparent text-right w-16 outline-none text-[#10B981]" />
      </div>
      <div className="flex justify-between items-center bg-[#0a0b0d] p-1.5 rounded border border-white/5">
        <span className="text-[#6B7280]">Kernel</span>
        <select value={kernelVal} onChange={(e) => { if (onChange) onChange('kernel', e.target.value); }}
          className="bg-[#0a0b0d] text-[#10B981] border-none outline-none text-right cursor-pointer text-[10px]">
          <option value="rbf">rbf</option>
          <option value="linear">linear</option>
          <option value="poly">poly</option>
          <option value="sigmoid">sigmoid</option>
        </select>
      </div>
    </div>
  );
};

function generateTimeSeries(days: number, volatility: number, drift: number): number[] {
  let price = 100;
  const series = [price];
  for (let i = 1; i < days; i++) {
    price += drift * price + volatility * price * (Math.random() - 0.5) * 2;
    series.push(price);
  }
  return series;
}

export const BleedingEdgeDesk: React.FC<{ onBack?: () => void }> = ({ onBack }) => {
  const [modelTab, setModelTab] = useState<'PINNS' | 'TDA' | 'QSVC' | 'TIMEGAN' | 'RL_HEDGER' | 'SVM'>('PINNS');
  const [S0, setS0] = useState(100);
  const [T, setT] = useState(1.0);
  const [sigma, setSigma] = useState(0.2);
  const [episodes, setEpisodes] = useState(100);
  const [lr, setLr] = useState(0.01);
  const [nDays, setNDays] = useState(30);
  const [nUniverses, setNUniverses] = useState(5);
  const [transactionCost, setTransactionCost] = useState(0.002);

  const generatedData = useMemo(() => {
    const days = modelTab === 'TIMEGAN' || modelTab === 'RL_HEDGER' ? nDays : 50;
    return {
      real: generateTimeSeries(days, sigma, 0.001),
      synthetic: generateTimeSeries(days, sigma * 1.2, 0.0008),
      trainingLoss: Array.from({ length: episodes }, (_, i) => 1.0 / (1 + i * 0.1) + Math.random() * 0.05),
      pnl: generateTimeSeries(days, 0.01, 0.002).map((v, i) => v - 100 + i * 0.1),
    };
  }, [modelTab, sigma, episodes, nDays]);

  const eqLabel = (() => {
    switch (modelTab) {
      case 'PINNS': return '\\frac{\\partial V}{\\partial t} + \\tfrac{1}{2}\\sigma^2 S^2 \\frac{\\partial^2 V}{\\partial S^2} + rS\\frac{\\partial V}{\\partial S} - rV = 0';
      case 'TDA': return '\\text{Topological Data Analysis — Persistent Homology}';
      case 'QSVC': return 'f(x) = \\sum_i \\alpha_i K(x_i, x), \\quad K(x,z) = |\\langle\\phi(x)|\\phi(z)\\rangle|^2';
      case 'TIMEGAN': return '\\min_G \\max_D\\; V(D,G) = \\mathbb{E}_x[\\log D(x)] + \\mathbb{E}_z[\\log(1 - D(G(z)))]';
      case 'RL_HEDGER': return 'Q(s,a) \\leftarrow Q(s,a) + \\alpha\\left[r + \\gamma \\max_{a\'} Q(s\',a\') - Q(s,a)\\right]';
      case 'SVM': return '\\min \\tfrac{1}{2}\\|w\\|^2 + C\\sum_i \\xi_i \\;\\text{s.t.}\\; y_i(w \\cdot x_i + b) \\geq 1 - \\xi_i';
      default: return '';
    }
  })();

  const eqName = (() => {
    switch (modelTab) {
      case 'PINNS': return 'Physics-Informed Neural Networks (PINNs) for PDE Solving';
      case 'TDA': return 'Topological Data Analysis — Persistent Homology';
      case 'QSVC': return 'Quantum Support Vector Classifier (Quantum Kernel Method)';
      case 'TIMEGAN': return 'Time-Series Generative Adversarial Networks (TimeGAN)';
      case 'RL_HEDGER': return 'Reinforcement Learning for Option Hedging (DQN)';
      case 'SVM': return 'Support Vector Machine (Kernel-based Classification)';
      default: return '';
    }
  })();

  const finalLoss = generatedData.trainingLoss[generatedData.trainingLoss.length - 1];
  const avgPnl = generatedData.pnl.reduce((s, v) => s + v, 0) / generatedData.pnl.length;
  const finalPrice = generatedData.real[generatedData.real.length - 1];

  const chartOption = useMemo(() => {
    if (modelTab === 'PINNS') {
      return {
        backgroundColor: 'transparent',
        tooltip: { trigger: 'axis', backgroundColor: '#0a0b0d', borderColor: '#10b981', textStyle: { color: '#e8eaed', fontSize: 10 } },
        legend: { data: ['BSM PDE Solution (PINN)', 'Training Loss'], textStyle: { color: '#6B7280', fontSize: 9 }, top: 0 },
        grid: { left: '8%', right: '4%', bottom: '15%', top: '15%' },
        xAxis: { type: 'category', data: Array.from({ length: 50 }, (_, i) => `t${i + 1}`), axisLabel: { color: 'rgba(255,255,255,0.4)', fontSize: 8, interval: 9 } },
        yAxis: { type: 'value', axisLabel: { color: 'rgba(255,255,255,0.4)', fontSize: 10 }, splitLine: { lineStyle: { color: 'rgba(255,255,255,0.06)', type: 'dashed' } } },
        series: [
          { name: 'BSM PDE Solution (PINN)', type: 'line', data: generatedData.real.map(v => +v.toFixed(2)), itemStyle: { color: '#10b981' }, lineStyle: { width: 2 }, smooth: true, symbol: 'none', areaStyle: { color: { type: 'linear', x: 0, y: 0, x2: 0, y2: 1, colorStops: [{ offset: 0, color: 'rgba(222,255,154,0.15)' }, { offset: 1, color: 'rgba(222,255,154,0)' }] } } },
          { name: 'Training Loss', type: 'line', data: generatedData.trainingLoss.slice(0, 50).map(v => +(v * 100).toFixed(2)), itemStyle: { color: '#f43f5e' }, lineStyle: { width: 1.5, type: 'dashed' }, smooth: true, symbol: 'none', yAxisIndex: 0 },
        ]
      };
    }
    if (modelTab === 'TIMEGAN' || modelTab === 'RL_HEDGER') {
      return {
        backgroundColor: 'transparent',
        tooltip: { trigger: 'axis', backgroundColor: '#0a0b0d', borderColor: '#10b981', textStyle: { color: '#e8eaed', fontSize: 10 } },
        legend: { data: ['Real Series', 'Synthetic/Simulated'], textStyle: { color: '#6B7280', fontSize: 9 }, top: 0 },
        grid: { left: '8%', right: '4%', bottom: '15%', top: '15%' },
        xAxis: { type: 'category', data: Array.from({ length: generatedData.real.length }, (_, i) => `t${i + 1}`), axisLabel: { color: 'rgba(255,255,255,0.4)', fontSize: 8, interval: 4 } },
        yAxis: { type: 'value', axisLabel: { color: 'rgba(255,255,255,0.4)', fontSize: 10 }, splitLine: { lineStyle: { color: 'rgba(255,255,255,0.06)', type: 'dashed' } } },
        series: [
          { name: 'Real Series', type: 'line', data: generatedData.real.map(v => +v.toFixed(2)), itemStyle: { color: '#10b981' }, lineStyle: { width: 2 }, smooth: true, symbol: 'none' },
          { name: 'Synthetic/Simulated', type: 'line', data: generatedData.synthetic.map(v => +v.toFixed(2)), itemStyle: { color: '#06b6d4' }, lineStyle: { width: 2, type: 'dashed' }, smooth: true, symbol: 'none' },
        ]
      };
    }
    return {
      backgroundColor: 'transparent',
      tooltip: { trigger: 'axis', backgroundColor: '#0a0b0d', borderColor: '#10b981', textStyle: { color: '#e8eaed', fontSize: 10 } },
      legend: { data: ['Training Loss (Convergence)'], textStyle: { color: '#6B7280', fontSize: 9 }, top: 0 },
      grid: { left: '8%', right: '4%', bottom: '15%', top: '15%' },
      xAxis: { type: 'category', data: Array.from({ length: generatedData.trainingLoss.length }, (_, i) => `e${i + 1}`), axisLabel: { color: 'rgba(255,255,255,0.4)', fontSize: 8, interval: Math.max(1, Math.floor(generatedData.trainingLoss.length / 10)) } },
      yAxis: { type: 'value', axisLabel: { color: 'rgba(255,255,255,0.4)', fontSize: 10 }, splitLine: { lineStyle: { color: 'rgba(255,255,255,0.06)', type: 'dashed' } } },
      series: [
        { name: 'Training Loss (Convergence)', type: 'line', data: generatedData.trainingLoss.map(v => +(v * 100).toFixed(2)), itemStyle: { color: '#f43f5e' }, lineStyle: { width: 2 }, smooth: true, symbol: 'none', areaStyle: { color: { type: 'linear', x: 0, y: 0, x2: 0, y2: 1, colorStops: [{ offset: 0, color: 'rgba(244,63,94,0.15)' }, { offset: 1, color: 'rgba(244,63,94,0)' }] } } },
      ]
    };
  }, [modelTab, generatedData]);

  return (
    <div className="h-full w-full overflow-y-auto custom-scrollbar antialiased engine-workspace-wrapper" style={{ backgroundColor: '#0a0b0d' }}>
      <div className="max-w-7xl mx-auto px-4 sm:px-8 py-6 space-y-5">
        {/* HEADER */}
        <div className="flex items-center gap-4">
          {onBack && (
            <button onClick={onBack} className="flex items-center gap-1.5 px-3 py-2 rounded-none text-sm font-bold uppercase tracking-wider text-white/40 hover:text-cyan-400 transition-all" style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)' }}>
              <ArrowLeft size={14} /> Back
            </button>
          )}
          <div className="w-11 h-11 rounded-none flex items-center justify-center text-lg font-bold" style={{ background: '#0a0b0d', border: '1px solid rgba(255,255,255,0.1)' }}>BE</div>
          <div>
            <h1 className="text-xl font-bold text-white tracking-tight">Bleeding Edge Desk — AI, Quantum & Advanced Analytics</h1>
            <p className="text-sm text-white/40">PINNs, Topological Data Analysis, Quantum ML, TimeGAN, RL Hedging & SVM.</p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 w-full max-w-full">
          {/* â”€â”€â”€ PILLAR 1: GOVERNING EQUATION â”€â”€â”€ */}
          <div className="lg:col-span-12 fluid-card bg-[#0a0b0d] border border-white/5 rounded-none p-6 text-center">
            <div className="text-xs text-white/40 font-mono uppercase tracking-widest mb-4">Governing Equation &mdash; {eqName}</div>
            <div className="pillar1-classic-typeset">
              <BlockMath math={eqLabel} />
            </div>
            <div className="mt-3 flex items-center justify-center gap-2 sm:gap-4 text-xs text-white/40 font-mono leading-relaxed flex-wrap">
              {modelTab === 'PINNS' && <> <span>S: Spot</span> <span>K: Strike</span> <span>T: Time</span> <span>r: Rate</span> <span>{'\u03C3'}: Vol</span> <span>{'\u03BB'}_p: PDE Penalty</span> </>}
              {modelTab === 'TIMEGAN' && <> <span>G: Generator</span> <span>D: Discriminator</span> <span>z: Noise Latent</span> <span>tcost: Transaction Cost</span> </>}
              {modelTab === 'RL_HEDGER' && <> <span>Q: Action-Value</span> <span>{'\u03B1'}: Learning Rate</span> <span>{'\u03B3'}: Discount</span> <span>{'\u03B5'}: Exploration</span> <span>tcost: Slippage</span> </>}
              {modelTab === 'SVM' && <> <span>w: Weight Vector</span> <span>C: Regularization</span> <span>K: Kernel Function</span> <span>{'\u03BE'}: Slack Variables</span> </>}
              {modelTab === 'TDA' && <> <span>H_n: Homology Group</span> <span>{'\u03B2'}_n: Betti Number</span> <span>d: Distance</span> <span>f: Filtration</span> </>}
              {modelTab === 'QSVC' && <> <span>|{'\u03C8'}{'\u27E9'}: Quantum State</span> <span>K: Kernel</span> <span>{'\u03C6'}: Feature Map</span> <span>Q: Qubits</span> </>}
            </div>
          </div>

          {/* â”€â”€â”€ PILLAR 2: INPUT PARAMETERS (LEFT 4 COLUMNS) â”€â”€â”€ */}
          <div className="lg:col-span-4 fluid-card bg-[#0a0b0d] border border-white/5 rounded-none p-5 space-y-5">
            <div className="text-xs text-white font-semibold uppercase tracking-wider flex items-center gap-2">
              <TrendingUp size={14} className="text-cyan-400" />
              // PARAMETER_CONTROLS // INPUT_VECTORS
            </div>

            <div className="flex flex-wrap rounded-none overflow-hidden border border-white/5">
              {(['PINNS', 'TDA', 'QSVC', 'TIMEGAN', 'RL_HEDGER', 'SVM'] as const).map(tab => (
                <button key={tab} onClick={() => setModelTab(tab)}
                  className={`flex-1 py-1.5 text-[7px] font-bold uppercase tracking-wider transition-all duration-200 ${modelTab === tab ? 'text-cyan-400' : 'text-white/40 hover:text-white'}`}
                  style={modelTab === tab ? { background: 'rgba(222,255,154,0.08)', border: '1px solid rgba(222,255,154,0.2)' } : { background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)' }}
                >{tab.replace(/_/g, ' ')}</button>
              ))}
            </div>

            <div className="space-y-4">
              {modelTab === 'PINNS' && (
                <>
                  <SliderInput label="Spot Price (Sâ‚€)" value={S0} min={10} max={500} step={1} subtext="Initial spot price for PDE domain." onChange={setS0} accentColor="#3b82f6" decimals={0} />
                  <SliderInput label="Time to Maturity (T)" value={T} min={0.1} max={5} step={0.1} subtext="PDE time horizon in years." onChange={setT} accentColor="#06b6d4" decimals={1} suffix="y" />
                  <SliderInput label="Volatility (σ)" value={sigma} min={0.05} max={0.5} step={0.01} subtext="BSM volatility parameter." onChange={setSigma} accentColor="#10b981" decimals={2} />
                  <SliderInput label="Learning Rate (lr)" value={lr} min={0.0001} max={0.1} step={0.001} subtext="Adam optimizer step size." onChange={setLr} accentColor="#a855f7" decimals={4} />
                  <SliderInput label="Epochs" value={episodes} min={10} max={500} step={10} subtext="NN training iterations." onChange={setEpisodes} accentColor="#f59e0b" decimals={0} />
                </>
              )}
              {(modelTab === 'TIMEGAN' || modelTab === 'RL_HEDGER') && (
                <>
                  <SliderInput label="Universes" value={nUniverses} min={1} max={20} step={1} subtext="Number of synthetic scenarios." onChange={setNUniverses} accentColor="#3b82f6" decimals={0} />
                  <SliderInput label="Timeline Days" value={nDays} min={5} max={100} step={5} subtext="Horizon in trading days." onChange={setNDays} accentColor="#06b6d4" decimals={0} />
                  <SliderInput label="Episodes" value={episodes} min={10} max={500} step={10} subtext="Training iterations." onChange={setEpisodes} accentColor="#10b981" decimals={0} />
                  <SliderInput label="Transaction Cost" value={transactionCost} min={0} max={0.01} step={0.0005} subtext="Per-trade slippage rate." onChange={setTransactionCost} accentColor="#f59e0b" decimals={4} />
                </>
              )}
              {modelTab === 'SVM' && (
                <SliderInput label="Regularization (C)" value={transactionCost * 1000} min={0.01} max={10} step={0.1} subtext="SVM penalty parameter." onChange={v => setTransactionCost(v / 1000)} accentColor="#3b82f6" decimals={2} />
              )}
              {(modelTab === 'TDA' || modelTab === 'QSVC') && (
                <div className="text-xs text-white/40 font-mono text-center py-8">
                  {modelTab === 'TDA' ? 'TDA parameters are static configuration values shown above. Toggle model tab to view.' : 'QSVC parameters are static quantum backend config values shown above.'}
                </div>
              )}
            </div>
          </div>

          {/* â”€â”€â”€ PILLAR 3: OUTPUT MATRIX (CENTER 4 COLUMNS) â”€â”€â”€ */}
          <div className="lg:col-span-4 fluid-card bg-[#0a0b0d] border border-white/5 rounded-none p-5 space-y-4">
            <div className="flex items-center gap-2 border-b border-white/5 pb-2">
              <Sigma size={14} className="text-cyan-400" />
              <h2 className="text-sm font-bold text-white uppercase tracking-wider">// ENGINE_OUTPUT // ANALYTICS</h2>
            </div>

            <div className="bg-[#0a0b0d] border border-white/5 rounded-none p-4 text-center">
              <span className="text-xs text-white/40 font-mono uppercase tracking-wider">{modelTab} Final Metric</span>
              <div className="text-2xl font-bold font-mono mt-1" style={{ color: '#10b981' }}>
                {modelTab === 'PINNS' ? `$${finalPrice.toFixed(2)}` : modelTab === 'TIMEGAN' || modelTab === 'RL_HEDGER' ? `${avgPnl.toFixed(2)}%` : (finalLoss * 100).toFixed(4)}
              </div>
            </div>

            <div className="bg-[#0a0b0d] border border-white/5 rounded-none p-3">
              <div className="flex items-center gap-1.5 mb-2">
                <BarChart3 size={10} className="text-emerald-400" />
                <span className="text-xs font-bold text-white/40 uppercase tracking-wider">Training Diagnostics</span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {[
                  { label: 'Final Loss', val: (finalLoss * 100).toFixed(4), color: '#10B981' },
                  { label: 'Avg PnL', val: avgPnl.toFixed(4) + '%', color: '#06b6d4' },
                  { label: 'Terminal Value', val: finalPrice.toFixed(2), color: '#8b5cf6' },
                  { label: 'Volatility (σ)', val: (sigma * 100).toFixed(1) + '%', color: '#f59e0b' },
                  { label: 'Iterations', val: String(episodes), color: '#F43F5E' },
                ].map(g => (
                  <div key={g.label} className="flex justify-between items-center bg-[#0a0b0d] p-2 rounded border border-white/5">
                    <span className="text-[10px] font-mono text-white/40">{g.label}</span>
                    <span className="text-xs font-bold font-mono" style={{ color: g.color }}>{g.val}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="text-[10px] font-mono text-white/40 leading-relaxed bg-[#0a0b0d] p-3 rounded-none border border-white/5">
              <span className="text-white/80 font-bold">Model Interpretation:</span> {modelTab === 'PINNS' ? 'PINNs embed the BSM PDE residual into the loss function. The network learns the option value function without labeled data.' : modelTab === 'TIMEGAN' ? 'TimeGAN generates realistic synthetic market paths using adversarial training with temporal dynamics.' : modelTab === 'RL_HEDGER' ? 'The DQN agent learns optimal hedging policies through trial-and-error interaction with simulated market environments.' : modelTab === 'SVM' ? 'SVM finds the optimal separating hyperplane in kernel-transformed feature space.' : modelTab === 'TDA' ? 'Persistent homology tracks topological features (loops, voids) across the filtration scale.' : 'QSVC uses quantum kernel estimation on near-term quantum hardware for classification.'}
            </div>
          </div>

          {/* â”€â”€â”€ PILLAR 4: LIVE OUTPUT ANIMATION (RIGHT 4 COLUMNS) â”€â”€â”€ */}
          <div className="lg:col-span-4 fluid-card bg-[#0a0b0d] border border-white/5 rounded-none p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-white/5 pb-2">
              <h2 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2">
                <Activity size={14} className="text-cyan-400" />
                // REAL_TIME_LEDGER // LIVE_EXECUTION_STREAM
              </h2>
            </div>

            <div className="bg-[#0a0b0d] border border-white/5 rounded-none p-2">
              <p className="text-[10px] font-mono text-white/40 mb-1 text-center">
                {modelTab === 'PINNS' ? 'BSM PDE Solution via Physics-Informed Neural Network' : modelTab === 'TIMEGAN' ? 'Real vs Synthetic Time Series Comparison' : modelTab === 'RL_HEDGER' ? 'Hedging PnL Evolution' : 'Training Loss Convergence Curve'}
              </p>
              <div style={{ height: 280 }}>
                <ReactECharts option={chartOption} style={{ height: '280px', width: '100%' }} />
              </div>
            </div>

            <div className="text-[10px] font-mono text-white/40 bg-[#0a0b0d] p-3 rounded-none border border-white/5 leading-relaxed text-center">
              <span className="text-white/80 font-bold">Visualization:</span> {modelTab === 'PINNS' ? 'The neural network learns the solution to the BSM PDE by minimizing the residual of the differential operator, optionally constrained by boundary conditions.' : modelTab === 'TIMEGAN' ? 'The generator learns to reproduce the temporal dynamics of the real series, while the discriminator distinguishes real from synthetic paths.' : 'The loss curve shows convergence behavior over training iterations.'}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
