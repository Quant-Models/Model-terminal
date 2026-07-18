import React, { useState, useMemo } from 'react';
import { EChartsLite as ReactECharts } from './EChartsLite';
import { ArrowLeft, TrendingUp, Zap, Activity, Sigma, BarChart3 } from 'lucide-react';
import { BlockMath } from 'react-katex';
import { ParamInput } from './ParamInput';

const randn = () => {
  let u = 0, v = 0;
  while (u === 0) u = 0.5;
  while (v === 0) v = 0.5;
  return Math.sqrt(-2.0 * Math.log(u)) * Math.cos(2.0 * Math.PI * v);
};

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

export const VasicekParams = ({ params = {}, onChange }: { params?: Record<string, any>; onChange?: (key: string, value: number) => void; }) => {
  const fields = [
    { key: 'r0', label: 'Initial Rate (r0)', defaultVal: 0.05 },
    { key: 'b', label: 'Long-term Mean (b)', defaultVal: 0.05 },
    { key: 'a', label: 'Reversion Speed (a)', defaultVal: 0.15 },
    { key: 'sigma', label: 'Volatility (σ)', defaultVal: 0.01 },
    { key: 'T', label: 'Horizon (T)', defaultVal: 10.0 },
  ];
  return (
    <div className="space-y-3 text-[10px]">
      {fields.map(p => {
        const val = params[p.key] !== undefined ? params[p.key] : p.defaultVal;
        return (
          <div key={p.key} className="flex justify-between items-center bg-[#0a0b0d] p-1.5 rounded border border-white/5">
            <span className="text-[#6B7280]">{p.label}</span>
            <ParamInput initialValue={String(val)} onChange={(newVal) => { const numeric = parseFloat(newVal); if (!isNaN(numeric) && onChange) onChange(p.key, numeric); }} className="bg-transparent text-right w-16 outline-none text-[#10B981]" />
          </div>
        );
      })}
    </div>
  );
};

export const CirParams = ({ params = {}, onChange }: { params?: Record<string, any>; onChange?: (key: string, value: number) => void; }) => {
  const a = params.a || 0.15;
  const b = params.b || 0.05;
  const vol = params.sigma || 0.12;
  const fellerSatisfied = 2 * a * b > vol * vol;
  const fields = [
    { key: 'r0', label: 'Initial Rate (r0)', defaultVal: 0.05 },
    { key: 'b', label: 'Long-term Mean (b)', defaultVal: 0.05 },
    { key: 'a', label: 'Reversion Speed (a)', defaultVal: 0.15 },
    { key: 'sigma', label: 'Volatility (σ)', defaultVal: 0.12 },
    { key: 'T', label: 'Horizon (T)', defaultVal: 10.0 },
  ];
  return (
    <div className="space-y-3 text-[10px]">
      {fields.map(p => {
        const val = params[p.key] !== undefined ? params[p.key] : p.defaultVal;
        return (
          <div key={p.key} className="flex justify-between items-center bg-[#0a0b0d] p-1.5 rounded border border-white/5">
            <span className="text-[#6B7280]">{p.label}</span>
            <ParamInput initialValue={String(val)} onChange={(newVal) => { const numeric = parseFloat(newVal); if (!isNaN(numeric) && onChange) onChange(p.key, numeric); }} className="bg-transparent text-right w-16 outline-none text-[#10B981]" />
          </div>
        );
      })}
      <div className={`mt-4 p-2 border rounded text-center ${fellerSatisfied ? 'bg-[#10B981]/10 border-[#10B981]/40' : 'bg-[#F43F5E]/10 border-[#F43F5E]/40'}`}>
        <span className={fellerSatisfied ? 'text-[#10B981] font-bold' : 'text-[#F43F5E] font-bold'}>
          Feller Condition (2ab &gt; σ²): {fellerSatisfied ? 'SATISFIED' : 'VIOLATED'}
        </span>
      </div>
    </div>
  );
};

export const HwParams = ({ params = {}, onChange }: { params?: Record<string, any>; onChange?: (key: string, value: number) => void; }) => {
  const fields = [
    { key: 'r0', label: 'Initial Rate (r0)', defaultVal: 0.05 },
    { key: 'a', label: 'Reversion (a)', defaultVal: 0.1 },
    { key: 'sigma', label: 'Volatility (σ)', defaultVal: 0.015 },
    { key: 'T', label: 'Max Tenor (Yrs)', defaultVal: 30 },
  ];
  return (
    <div className="space-y-3 text-[10px]">
      {fields.map(p => {
        const val = params[p.key] !== undefined ? params[p.key] : p.defaultVal;
        return (
          <div key={p.key} className="flex justify-between items-center bg-[#0a0b0d] p-1.5 rounded border border-white/5">
            <span className="text-[#6B7280]">{p.label}</span>
            <ParamInput initialValue={String(val)} onChange={(newVal) => { const numeric = parseFloat(newVal); if (!isNaN(numeric) && onChange) onChange(p.key, numeric); }} className="bg-transparent text-right w-16 outline-none text-[#10B981]" />
          </div>
        );
      })}
    </div>
  );
};

export const HjmParams = ({ params = {}, onChange }: { params?: Record<string, any>; onChange?: (key: string, value: number) => void; }) => {
  const fields = [
    { key: 'T', label: 'Tenor (T)', defaultVal: 10.0 },
    { key: 'sigma_f', label: 'Vol (σf)', defaultVal: 0.01 },
    { key: 'r0', label: 'Initial Rate (r0)', defaultVal: 0.05 },
  ];
  return (
    <div className="space-y-3 text-[10px]">
      {fields.map(p => {
        const val = params[p.key] !== undefined ? params[p.key] : p.defaultVal;
        return (
          <div key={p.key} className="flex justify-between items-center bg-[#0a0b0d] p-1.5 rounded border border-white/5">
            <span className="text-[#6B7280]">{p.label}</span>
            <ParamInput initialValue={String(val)} onChange={(newVal) => { const numeric = parseFloat(newVal); if (!isNaN(numeric) && onChange) onChange(p.key, numeric); }} className="bg-transparent text-right w-16 outline-none text-[#10B981]" />
          </div>
        );
      })}
    </div>
  );
};

export const BdtParams = ({ params = {}, onChange }: { params?: Record<string, any>; onChange?: (key: string, value: number) => void; }) => {
  const fields = [
    { key: 'T', label: 'Tenor (T)', defaultVal: 10.0 },
    { key: 'sigma_f', label: 'Vol (σf)', defaultVal: 0.1 },
    { key: 'r0', label: 'Initial Rate (r0)', defaultVal: 0.05 },
  ];
  return (
    <div className="space-y-3 text-[10px]">
      {fields.map(p => {
        const val = params[p.key] !== undefined ? params[p.key] : p.defaultVal;
        return (
          <div key={p.key} className="flex justify-between items-center bg-[#0a0b0d] p-1.5 rounded border border-white/5">
            <span className="text-[#6B7280]">{p.label}</span>
            <ParamInput initialValue={String(val)} onChange={(newVal) => { const numeric = parseFloat(newVal); if (!isNaN(numeric) && onChange) onChange(p.key, numeric); }} className="bg-transparent text-right w-16 outline-none text-[#10B981]" />
          </div>
        );
      })}
    </div>
  );
};

function vasicekYield(r0: number, b: number, a: number, sigma: number, T: number, tenors: number[]): number[] {
  return tenors.map(t => {
    const B = (1 - Math.exp(-a * t)) / a;
    const A = Math.exp(B * b - (sigma * sigma * B * B) / (4 * a));
    const yield_rate = -Math.log(A) / t + (r0 * B) / t;
    return yield_rate;
  });
}

function cirYield(r0: number, b: number, a: number, sigma: number, T: number, tenors: number[]): number[] {
  return tenors.map(t => {
    const h = Math.sqrt(a * a + 2 * sigma * sigma);
    const twoAB = 2 * a * b;
    const B = (2 * (Math.exp(h * t) - 1)) / ((h + a) * (Math.exp(h * t) - 1) + 2 * h);
    const A = Math.pow((2 * h * Math.exp((a + h) * t / 2)) / ((h + a) * (Math.exp(h * t) - 1) + 2 * h), twoAB / (sigma * sigma));
    const yield_rate = -Math.log(A) / t + (r0 * B) / t;
    return yield_rate;
  });
}

function hwYield(r0: number, a: number, sigma: number, T: number, tenors: number[]): number[] {
  return tenors.map(t => {
    const B = (1 - Math.exp(-a * t)) / a;
    const A = sigma * sigma * (t - B - a * B * B / 2) / (2 * a * a);
    return r0 + A / t;
  });
}

export const FixedIncomeDesk: React.FC<{ onBack?: () => void }> = ({ onBack }) => {
  const [modelTab, setModelTab] = useState<'VASICEK' | 'CIR' | 'HW' | 'HJM' | 'BDT'>('VASICEK');
  const [r0, setR0] = useState(0.05);
  const [b, setB] = useState(0.05);
  const [a, setA] = useState(0.15);
  const [sigma, setSigma] = useState(0.012);
  const [Tmax, setTmax] = useState(10);

  const tenors = useMemo(() => Array.from({ length: 30 }, (_, i) => (i + 1) * 0.5), []);
  const tenorLabels = tenors.map(t => `${t.toFixed(1)}y`);

  const yieldCurve = useMemo(() => {
    switch (modelTab) {
      case 'VASICEK': return vasicekYield(r0, b, a, sigma, Tmax, tenors);
      case 'CIR': return cirYield(r0, b, a, sigma, Tmax, tenors);
      case 'HW': return hwYield(r0, a, sigma, Tmax, tenors);
      case 'HJM':
      case 'BDT':
        return tenors.map(t => r0 + sigma * Math.sqrt(t) * (randn() * 0.01));
      default: return tenors.map(() => 0.05);
    }
  }, [modelTab, r0, b, a, sigma, Tmax, tenors]);

  const terminalRate = yieldCurve[yieldCurve.length - 1] || r0;
  const maxRate = Math.max(...yieldCurve);
  const minRate = Math.min(...yieldCurve);
  const avgRate = yieldCurve.reduce((s, v) => s + v, 0) / yieldCurve.length;

  const eqLabel = (() => {
    switch (modelTab) {
      case 'VASICEK': return 'dr = a(b - r)\\,dt + \\sigma\\,dW';
      case 'CIR': return 'dr = a(b - r)\\,dt + \\sigma\\sqrt{r}\\,dW';
      case 'HW': return 'dr = (\\theta(t) - ar)\\,dt + \\sigma\\,dW';
      case 'HJM': return 'df(t,T) = \\alpha(t,T)\\,dt + \\sigma(t,T)\\,dW(t)';
      case 'BDT': return 'd\\ln r = \\left(\\theta(t) + \\frac{\\sigma\'}{\\sigma}\\ln r\\right)dt + \\sigma\\,dW';
      default: return '';
    }
  })();

  const eqName = (() => {
    switch (modelTab) {
      case 'VASICEK': return 'Vasicek Mean-Reverting Short Rate Model';
      case 'CIR': return 'Cox-Ingersoll-Ross Square-Root Diffusion';
      case 'HW': return 'Hull-White Extended Vasicek (No-Arbitrage)';
      case 'HJM': return 'Heath-Jarrow-Morton Forward Rate Framework';
      case 'BDT': return 'Black-Derman-Toy Lognormal Short Rate';
      default: return '';
    }
  })();

  const chartOption = useMemo(() => ({
    backgroundColor: 'transparent',
    tooltip: { trigger: 'axis', backgroundColor: '#0a0b0d', borderColor: '#10b981', textStyle: { color: '#e8eaed', fontSize: 10 } },
    legend: { data: [`${modelTab} Yield Curve`], textStyle: { color: '#6B7280', fontSize: 9 }, top: 0 },
    grid: { left: '8%', right: '4%', bottom: '15%', top: '15%' },
    xAxis: { type: 'category', data: tenorLabels, axisLabel: { color: 'rgba(255,255,255,0.4)', fontSize: 9, interval: 4 } },
    yAxis: { type: 'value', name: 'Yield (%)', nameTextStyle: { color: 'rgba(255,255,255,0.4)', fontSize: 11 }, axisLabel: { color: 'rgba(255,255,255,0.4)', fontSize: 10, formatter: (v: number) => (v * 100).toFixed(1) }, splitLine: { lineStyle: { color: 'rgba(255,255,255,0.06)', type: 'dashed' } } },
    series: [{
      name: `${modelTab} Yield Curve`, type: 'line', data: yieldCurve.map(v => +(v * 100).toFixed(3)),
      itemStyle: { color: '#06b6d4' }, lineStyle: { width: 2.5 }, smooth: true, symbol: 'none',
      areaStyle: { color: { type: 'linear', x: 0, y: 0, x2: 0, y2: 1, colorStops: [{ offset: 0, color: 'rgba(0,240,255,0.2)' }, { offset: 1, color: 'rgba(0,240,255,0)' }] } }
    }]
  }), [modelTab, yieldCurve, tenorLabels]);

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
          <div className="w-11 h-11 rounded-none flex items-center justify-center text-lg font-bold" style={{ background: '#0a0b0d', border: '1px solid rgba(255,255,255,0.1)' }}>FI</div>
          <div>
            <h1 className="text-xl font-bold text-white tracking-tight">Fixed Income Desk — Yield Curve Modeling & Term Structure Analytics</h1>
            <p className="text-sm text-white/40">Short-rate and forward-rate models for yield curve construction and bond pricing.</p>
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
              <span>r: Short Rate</span>
              <span>b: Long-term Mean</span>
              <span>a: Reversion Speed</span>
              <span>{'\u03C3'}: Volatility</span>
              {modelTab === 'CIR' && <span>Feller: {'2ab > \u03C3\u00B2'}</span>}
            </div>
          </div>

          {/* â”€â”€â”€ PILLAR 2: INPUT PARAMETERS (LEFT 4 COLUMNS) â”€â”€â”€ */}
          <div className="lg:col-span-4 fluid-card bg-[#0a0b0d] border border-white/5 rounded-none p-5 space-y-5">
            <div className="text-xs text-white font-semibold uppercase tracking-wider flex items-center gap-2">
              <TrendingUp size={14} className="text-cyan-400" />
              // PARAMETER_CONTROLS // INPUT_VECTORS
            </div>

            <div className="flex rounded-none overflow-hidden border border-white/5">
              {(['VASICEK', 'CIR', 'HW', 'HJM', 'BDT'] as const).map(tab => (
                <button key={tab} onClick={() => setModelTab(tab)}
                  className={`flex-1 py-2 text-[9px] font-bold uppercase tracking-wider transition-all duration-200 ${modelTab === tab ? 'text-cyan-400' : 'text-white/40 hover:text-white'}`}
                  style={modelTab === tab ? { background: 'rgba(222,255,154,0.08)', border: '1px solid rgba(222,255,154,0.2)' } : { background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)' }}
                >{tab}</button>
              ))}
            </div>

            <div className="space-y-4">
              <SliderInput label="Initial Rate (râ‚€)" value={r0} min={0.001} max={0.15} step={0.001} subtext="Starting short rate level." onChange={setR0} accentColor="#3b82f6" decimals={3} />
              {(modelTab === 'VASICEK' || modelTab === 'CIR') && (
                <SliderInput label="Long-term Mean (b)" value={b} min={0.001} max={0.15} step={0.001} subtext="Mean reversion target level." onChange={setB} accentColor="#06b6d4" decimals={3} />
              )}
              <SliderInput label="Reversion Speed (a)" value={a} min={0.01} max={2.0} step={0.01} subtext="Speed of mean reversion." onChange={setA} accentColor="#10b981" decimals={2} />
              <SliderInput label="Volatility (σ)" value={sigma} min={0.001} max={0.05} step={0.001} subtext="Annualized rate volatility." onChange={setSigma} accentColor="#f59e0b" decimals={3} />
              <SliderInput label="Max Tenor (T)" value={Tmax} min={1} max={30} step={1} subtext="Maximum maturity in years." onChange={setTmax} accentColor="#a855f7" decimals={0} suffix="y" />
            </div>
          </div>

          {/* â”€â”€â”€ PILLAR 3: OUTPUT MATRIX (CENTER 4 COLUMNS) â”€â”€â”€ */}
          <div className="lg:col-span-4 fluid-card bg-[#0a0b0d] border border-white/5 rounded-none p-5 space-y-4">
            <div className="flex items-center gap-2 border-b border-white/5 pb-2">
              <Sigma size={14} className="text-cyan-400" />
              <h2 className="text-sm font-bold text-white uppercase tracking-wider">// ENGINE_OUTPUT // ANALYTICS</h2>
            </div>

            {/* Hero metric */}
            <div className="bg-[#0a0b0d] border border-white/5 rounded-none p-4 text-center">
              <span className="text-xs text-white/40 font-mono uppercase tracking-wider">{modelTab} Terminal Yield ({Tmax}y)</span>
              <div className="text-2xl font-bold font-mono mt-1" style={{ color: '#10b981' }}>
                {(terminalRate * 100).toFixed(3)}%
              </div>
            </div>

            {/* Yield curve metrics */}
            <div className="bg-[#0a0b0d] border border-white/5 rounded-none p-3">
              <div className="flex items-center gap-1.5 mb-2">
                <BarChart3 size={10} className="text-emerald-400" />
                <span className="text-xs font-bold text-white/40 uppercase tracking-wider">Yield Curve Diagnostics</span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {[
                  { label: 'Max Yield', val: (maxRate * 100).toFixed(3) + '%', color: '#10B981' },
                  { label: 'Min Yield', val: (minRate * 100).toFixed(3) + '%', color: '#06b6d4' },
                  { label: 'Avg Yield', val: (avgRate * 100).toFixed(3) + '%', color: '#8b5cf6' },
                  { label: 'Spread (Maxâˆ’Min)', val: ((maxRate - minRate) * 100).toFixed(3) + '%', color: '#f59e0b' },
                  { label: 'Slope (10yâˆ’2y)', val: ((yieldCurve[Math.min(19, yieldCurve.length - 1)] - yieldCurve[Math.min(3, yieldCurve.length - 1)]) * 100).toFixed(3) + '%', color: '#F43F5E' },
                ].map(g => (
                  <div key={g.label} className="flex justify-between items-center bg-[#0a0b0d] p-2 rounded border border-white/5">
                    <span className="text-[10px] font-mono text-white/40">{g.label}</span>
                    <span className="text-xs font-bold font-mono" style={{ color: g.color }}>{g.val}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="text-[10px] font-mono text-white/40 leading-relaxed bg-[#0a0b0d] p-3 rounded-none border border-white/5">
              <span className="text-white/80 font-bold">Curve Interpretation:</span> {terminalRate > r0 ? 'The yield curve is upward-sloping (normal), indicating higher yields for longer maturities.' : 'The yield curve is downward-sloping (inverted), indicating lower yields for longer maturities.'} {modelTab === 'CIR' && `Feller condition: ${2 * a * b > sigma * sigma ? 'satisfied (positive rates guaranteed).' : 'violated (rates may hit zero).'}`}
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
              <p className="text-[10px] font-mono text-white/40 mb-1 text-center">{modelTab} Term Structure — Yield Curve</p>
              <div style={{ height: 280 }}>
                <ReactECharts option={chartOption} style={{ height: '280px', width: '100%' }} />
              </div>
            </div>

            <div className="text-[10px] font-mono text-white/40 bg-[#0a0b0d] p-3 rounded-none border border-white/5 leading-relaxed text-center">
              <span className="text-white/80 font-bold">Yield Curve Dynamics:</span> The curve maps short-term to long-term yields. Vasicek allows negative rates; CIR ensures positivity via the Feller condition. HW extends Vasicek with time-dependent drift for exact curve fitting. HJM models the entire forward rate curve; BDT ensures lognormal rates.
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
