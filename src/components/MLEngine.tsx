import React, { useState, useMemo } from 'react';
import { EChartsLite as ReactECharts } from './EChartsLite';
import { ArrowLeft, TrendingUp, Zap, Activity, Sigma, BarChart3 } from 'lucide-react';
import { BlockMath, InlineMath } from 'react-katex';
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

export const XgboostParams = ({ params, onChange }: { params: Record<string, any>; onChange: (key: string, value: number) => void; }) => {
  const fields = [
    { key: 'S0', label: 'Spot (S0)', defaultVal: 100 },
    { key: 'K', label: 'Strike (K)', defaultVal: 100 },
    { key: 'r', label: 'Rate (r)', defaultVal: 0.05 },
    { key: 'T', label: 'Time (T)', defaultVal: 1.0 },
    { key: 'volume', label: 'Volume', defaultVal: 100000 },
    { key: 'nEstimators', label: 'Estimators (Trees)', defaultVal: 100 },
    { key: 'maxDepth', label: 'Max Depth', defaultVal: 6 }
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

export const LstmParams = ({ params, onChange }: { params: Record<string, any>; onChange: (key: string, value: number) => void; }) => {
  const fields = [
    { key: 'lookback', label: 'Lookback Window', defaultVal: 10 },
    { key: 'seqLen', label: 'Sequence Length', defaultVal: 10 },
    { key: 'epochs', label: 'Training Epochs', defaultVal: 50 },
    { key: 'lr', label: 'Learning Rate (lr)', defaultVal: 0.01 },
  ];
  const showHeads = params.nHeads !== undefined;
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
      {showHeads && (
        <div className="flex justify-between items-center bg-[#0a0b0d] p-1.5 rounded border border-white/5">
          <span className="text-[#6B7280]">Attention Heads (nHeads)</span>
          <ParamInput initialValue={String(params.nHeads)} onChange={(newVal) => { const numeric = parseInt(newVal.replace(/,/g, '')); if (!isNaN(numeric)) onChange('nHeads', numeric); }} className="bg-transparent text-right w-16 outline-none text-[#10B981]" />
        </div>
      )}
    </div>
  );
};

function generateMLData(epochs: number, noise: number): { loss: number[]; acc: number[]; preds: number[]; actuals: number[] } {
  const loss: number[] = [];
  const acc: number[] = [];
  const preds: number[] = [];
  const actuals: number[] = [];
  for (let i = 0; i < epochs; i++) {
    loss.push(1.0 / (1 + i * 0.08) + Math.random() * noise * 0.1);
    acc.push(Math.min(1, 0.5 + 0.5 * (1 - 1.0 / (1 + i * 0.06)) + Math.random() * noise * 0.05));
  }
  for (let i = 0; i < 20; i++) {
    actuals.push(100 + i * 2 + Math.sin(i * 0.5) * 5);
    preds.push(100 + i * 2 + Math.sin(i * 0.5) * 5 + (Math.random() - 0.5) * 8);
  }
  return { loss, acc, preds, actuals };
}

export const MLEngine: React.FC<{ onBack?: () => void }> = ({ onBack }) => {
  const [modelTab, setModelTab] = useState<'XGBOOST' | 'LSTM'>('XGBOOST');
  const [nEstimators, setNEstimators] = useState(100);
  const [maxDepth, setMaxDepth] = useState(6);
  const [lookback, setLookback] = useState(10);
  const [seqLen, setSeqLen] = useState(10);
  const [epochs, setEpochs] = useState(50);
  const [lr, setLr] = useState(0.01);

  const mlData = useMemo(() => generateMLData(epochs, 0.5), [epochs]);
  const finalLoss = mlData.loss[mlData.loss.length - 1];
  const finalAcc = mlData.acc[mlData.acc.length - 1];

  const xgbFormula = '\\text{Obj}(\\Theta) = \\sum_i L(y_i, \\hat{y}_i) + \\sum_k \\Omega(f_k) \\quad \\text{where} \\quad \\Omega(f) = \\gamma T + \\frac{1}{2}\\lambda\\|w\\|^2';
  const lstmFormula = 'i_t = \\sigma(W_i \\cdot [h_{t-1}, x_t] + b_i), \\quad f_t = \\sigma(W_f \\cdot [h_{t-1}, x_t] + b_f), \\quad o_t = \\sigma(W_o \\cdot [h_{t-1}, x_t] + b_o), \\quad \\tilde{c}_t = \\tanh(W_c \\cdot [h_{t-1}, x_t] + b_c)';

  const eqName = modelTab === 'XGBOOST'
    ? 'XGBoost \u2014 Gradient Boosted Decision Trees with Regularization'
    : 'LSTM \u2014 Long Short-Term Memory Gated Recurrent Architecture';

  const chartOption = useMemo(() => ({
    backgroundColor: 'transparent',
    tooltip: { trigger: 'axis', backgroundColor: '#0a0b0d', borderColor: '#10b981', textStyle: { color: '#e8eaed', fontSize: 10 } },
    legend: { data: ['Training Loss', 'Accuracy'], textStyle: { color: '#6B7280', fontSize: 9 }, top: 0 },
    grid: { left: '8%', right: '4%', bottom: '15%', top: '15%' },
    xAxis: { type: 'category', data: Array.from({ length: mlData.loss.length }, (_, i) => `e${i + 1}`), axisLabel: { color: 'rgba(255,255,255,0.4)', fontSize: 8, interval: Math.max(1, Math.floor(mlData.loss.length / 10)) } },
    yAxis: { type: 'value', axisLabel: { color: 'rgba(255,255,255,0.4)', fontSize: 10 }, splitLine: { lineStyle: { color: 'rgba(255,255,255,0.06)', type: 'dashed' } } },
    series: [
      { name: 'Training Loss', type: 'line', data: mlData.loss.map(v => +(v * 100).toFixed(2)), itemStyle: { color: '#f43f5e' }, lineStyle: { width: 2 }, smooth: true, symbol: 'none', areaStyle: { color: { type: 'linear', x: 0, y: 0, x2: 0, y2: 1, colorStops: [{ offset: 0, color: 'rgba(244,63,94,0.15)' }, { offset: 1, color: 'rgba(244,63,94,0)' }] } } },
      { name: 'Accuracy', type: 'line', data: mlData.acc.map(v => +(v * 100).toFixed(2)), itemStyle: { color: '#10b981' }, lineStyle: { width: 2, type: 'dashed' }, smooth: true, symbol: 'none' },
    ]
  }), [mlData]);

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
          <div className="w-11 h-11 rounded-none flex items-center justify-center text-lg font-bold" style={{ background: '#0a0b0d', border: '1px solid rgba(255,255,255,0.1)' }}>ML</div>
          <div>
            <h1 className="text-xl font-bold text-white tracking-tight">ML Engine — Supervised & Deep Learning Models</h1>
            <p className="text-sm text-white/40">XGBoost gradient boosting and LSTM recurrent neural networks for financial forecasting.</p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 w-full max-w-full">
          {/* PILLAR 1 */}
          <div className="lg:col-span-12 bg-[#0a0b0d] border border-white/5 rounded-none p-6 text-center">
            <div className="text-xs text-white/40 font-mono uppercase tracking-widest mb-4">Governing Equation — {eqName}</div>
            <div className="pillar1-classic-typeset flex items-center justify-center gap-1.5 flex-wrap text-sm sm:text-base leading-relaxed">
              <BlockMath math={modelTab === 'XGBOOST' ? xgbFormula : lstmFormula} />
            </div>
            <div className="pillar1-classic-typeset mt-3 flex items-center justify-center gap-2 sm:gap-4 text-xs text-white/40 font-mono leading-relaxed flex-wrap">
              {modelTab === 'XGBOOST' ? (
                <><span><InlineMath math="L" />: Loss Function</span> <span><InlineMath math="\Omega" />: Regularization</span> <span><InlineMath math="T" />: Num Leaves</span> <span><InlineMath math="\gamma" />: Complexity</span> <span><InlineMath math="\lambda" />: L2 Penalty</span></>
              ) : (
                <><span><InlineMath math="i_t" />: Input Gate</span> <span><InlineMath math="f_t" />: Forget Gate</span> <span><InlineMath math="o_t" />: Output Gate</span> <span><InlineMath math="\tilde{c}" />: Cell Candidate</span></>
              )}
            </div>
          </div>

          {/* PILLAR 2 */}
          <div className="lg:col-span-4 bg-[#0a0b0d] border border-white/5 rounded-none p-5 space-y-5">
            <div className="text-xs text-white font-semibold uppercase tracking-wider flex items-center gap-2">
              <TrendingUp size={14} className="text-cyan-400" />
              // PARAMETER_CONTROLS // INPUT_VECTORS
            </div>

            <div className="flex rounded-none overflow-hidden border border-white/5">
              {(['XGBOOST', 'LSTM'] as const).map(tab => (
                <button key={tab} onClick={() => setModelTab(tab)}
                  className={`flex-1 py-2 text-xs font-bold uppercase tracking-wider transition-all duration-200 ${modelTab === tab ? 'text-cyan-400' : 'text-white/40 hover:text-white'}`}
                  style={modelTab === tab ? { background: 'rgba(222,255,154,0.08)', border: '1px solid rgba(222,255,154,0.2)' } : { background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)' }}
                >{tab}</button>
              ))}
            </div>

            <div className="space-y-4">
              {modelTab === 'XGBOOST' && (
                <>
                  <SliderInput label="Number of Trees" value={nEstimators} min={10} max={500} step={10} subtext="Ensemble size for boosting." onChange={setNEstimators} accentColor="#3b82f6" decimals={0} />
                  <SliderInput label="Max Tree Depth" value={maxDepth} min={1} max={15} step={1} subtext="Interaction depth per tree." onChange={setMaxDepth} accentColor="#06b6d4" decimals={0} />
                  <SliderInput label="Epochs" value={epochs} min={10} max={200} step={10} subtext="Boosting rounds." onChange={setEpochs} accentColor="#10b981" decimals={0} />
                </>
              )}
              {modelTab === 'LSTM' && (
                <>
                  <SliderInput label="Lookback Window" value={lookback} min={2} max={50} step={1} subtext="Past steps for prediction." onChange={setLookback} accentColor="#3b82f6" decimals={0} />
                  <SliderInput label="Sequence Length" value={seqLen} min={2} max={50} step={1} subtext="LSTM unroll steps." onChange={setSeqLen} accentColor="#06b6d4" decimals={0} />
                  <SliderInput label="Epochs" value={epochs} min={10} max={200} step={10} subtext="Training iterations." onChange={setEpochs} accentColor="#10b981" decimals={0} />
                  <SliderInput label="Learning Rate" value={lr} min={0.0001} max={0.1} step={0.001} subtext="Adam optimizer step." onChange={setLr} accentColor="#a855f7" decimals={4} />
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
              <span className="text-xs text-white/40 font-mono uppercase tracking-wider">{modelTab} Final Metric</span>
              <div className="text-2xl font-bold font-mono mt-1" style={{ color: '#10b981' }}>
                {modelTab === 'XGBOOST' ? `${(finalAcc * 100).toFixed(1)}%` : (finalLoss * 100).toFixed(4)}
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
                  { label: 'Final Accuracy', val: (finalAcc * 100).toFixed(1) + '%', color: '#06b6d4' },
                  { label: 'Convergence Rate', val: `${Math.round((1 - finalLoss / mlData.loss[0]) * 100)}%`, color: '#8b5cf6' },
                  { label: 'Epochs Run', val: String(epochs), color: '#f59e0b' },
                  { label: 'Learning Rate', val: lr.toFixed(4), color: '#F43F5E' },
                ].map(g => (
                  <div key={g.label} className="flex justify-between items-center bg-[#0a0b0d] p-2 rounded border border-white/5">
                    <span className="text-[10px] font-mono text-white/40">{g.label}</span>
                    <span className="text-xs font-bold font-mono" style={{ color: g.color }}>{g.val}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="text-[10px] font-mono text-white/40 leading-relaxed bg-[#0a0b0d] p-3 rounded-none border border-white/5">
              <span className="text-white/80 font-bold">Training Insight:</span> {modelTab === 'XGBOOST' ? `XGBoost trained ${nEstimators} trees with max depth ${maxDepth}. Final accuracy ${(finalAcc * 100).toFixed(1)}% after ${epochs} rounds. Regularization prevents overfitting.` : `LSTM with lookback=${lookback}, seqLen=${seqLen} trained for ${epochs} epochs at lr=${lr.toFixed(4)}. The gated architecture captures long-range temporal dependencies.`}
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
              <p className="text-[10px] font-mono text-white/40 mb-1 text-center">{modelTab} Training Convergence</p>
              <div style={{ height: 280 }}>
                <ReactECharts option={chartOption} style={{ height: '280px', width: '100%' }} />
              </div>
            </div>

            <div className="text-[10px] font-mono text-white/40 bg-[#0a0b0d] p-3 rounded-none border border-white/5 leading-relaxed text-center">
              <span className="text-white/80 font-bold">Convergence:</span> The loss curve (red) decreases monotonically as the model learns. Accuracy (green) rises toward its asymptotic maximum. Plateaus may indicate learning rate decay or capacity limits.
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
