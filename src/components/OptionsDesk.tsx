import React, { useState, useMemo } from 'react';
import ReactECharts from 'echarts-for-react';
import { ArrowLeft, TrendingUp, Zap, Activity, Sigma, BarChart3 } from 'lucide-react';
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

export const BsParams = ({
  params = {},
  onChange
}: {
  params?: Record<string, any>;
  onChange?: (key: string, value: number) => void;
}) => {
  const fields = [
    { key: 'S0', label: 'Spot (S)', defaultVal: 100 },
    { key: 'K', label: 'Strike (K)', defaultVal: 100 },
    { key: 'T', label: 'Time (T)', defaultVal: 0.25 },
    { key: 'r', label: 'Rate (r)', defaultVal: 0.04 },
    { key: 'sigma', label: 'Vol (Ïƒ)', defaultVal: 0.22 },
  ];
  return (
    <div className="space-y-3 text-[10px]">
      {fields.map(p => {
        const val = params[p.key] !== undefined ? params[p.key] : p.defaultVal;
        return (
          <div key={p.key} className="flex justify-between items-center bg-[#0a0b0d] p-1.5 rounded border border-white/5">
            <span className="text-[#6B7280]">{p.label}</span>
            <ParamInput
              initialValue={String(val)}
              onChange={(newVal) => {
                const numeric = parseFloat(newVal);
                if (!isNaN(numeric) && onChange) onChange(p.key, numeric);
              }}
              className="bg-transparent text-right w-16 outline-none text-[#10B981]"
            />
          </div>
        );
      })}
    </div>
  );
};

export const BinomialParams = ({
  params = {},
  onChange
}: {
  params?: Record<string, any>;
  onChange?: (key: string, value: number) => void;
}) => {
  const fields = [
    { key: 'S0', label: 'Spot (S)', defaultVal: 100 },
    { key: 'K', label: 'Strike (K)', defaultVal: 100 },
    { key: 'T', label: 'Time (T)', defaultVal: 0.25 },
    { key: 'r', label: 'Rate (r)', defaultVal: 0.04 },
    { key: 'sigma', label: 'Vol (Ïƒ)', defaultVal: 0.22 },
    { key: 'steps', label: 'Steps (N)', defaultVal: 50 },
  ];
  return (
    <div className="space-y-3 text-[10px]">
      {fields.map(p => {
        const val = params[p.key] !== undefined ? params[p.key] : p.defaultVal;
        return (
          <div key={p.key} className="flex justify-between items-center bg-[#0a0b0d] p-1.5 rounded border border-white/5">
            <span className="text-[#6B7280]">{p.label}</span>
            <ParamInput
              initialValue={String(val)}
              onChange={(newVal) => {
                const numeric = parseFloat(newVal);
                if (!isNaN(numeric) && onChange) onChange(p.key, numeric);
              }}
              className="bg-transparent text-right w-16 outline-none text-[#10B981]"
            />
          </div>
        );
      })}
    </div>
  );
};

export const OptionsDesk: React.FC<{ onBack?: () => void }> = ({ onBack }) => {
  const [modelTab, setModelTab] = useState<'BSM' | 'BINOMIAL'>('BSM');
  const [contractTab, setContractTab] = useState<'CALL' | 'PUT'>('CALL');
  const [S0, setS0] = useState(95000);
  const [K, setK] = useState(95000);
  const [T, setT] = useState(0.25);
  const [r, setR] = useState(4.0);
  const [sigma, setSigma] = useState(22.0);
  const [steps, setSteps] = useState(50);

  const pipeline = useMemo(() => {
    const Tdec = T;
    const rDec = r / 100;
    const sigmaDec = sigma / 100;
    if (Tdec <= 0 || sigmaDec <= 0) return null;

    const sqrtT = Math.sqrt(Tdec);
    const d1 = (Math.log(S0 / K) + (rDec + sigmaDec * sigmaDec / 2) * Tdec) / (sigmaDec * sqrtT);
    const d2 = d1 - sigmaDec * sqrtT;

    const callPrice = S0 * normCdf(d1) - K * Math.exp(-rDec * Tdec) * normCdf(d2);
    const putPrice = K * Math.exp(-rDec * Tdec) * normCdf(-d2) - S0 * normCdf(-d1);

    const nd1 = normPdf(d1);
    const callDelta = normCdf(d1);
    const putDelta = normCdf(d1) - 1;
    const gamma = nd1 / (S0 * sigmaDec * sqrtT);
    const thetaAnnualCall = -(S0 * nd1 * sigmaDec) / (2 * sqrtT) - rDec * K * Math.exp(-rDec * Tdec) * normCdf(d2);
    const thetaAnnualPut = -(S0 * nd1 * sigmaDec) / (2 * sqrtT) + rDec * K * Math.exp(-rDec * Tdec) * normCdf(-d2);
    const vega = (S0 * sqrtT * nd1) / 100;
    const rhoCall = (K * Tdec * Math.exp(-rDec * Tdec) * normCdf(d2)) / 100;
    const rhoPut = (-K * Tdec * Math.exp(-rDec * Tdec) * normCdf(-d2)) / 100;

    const payoffData: any[] = [];
    const payoffSteps = 100;
    const maxPrice = 150000;
    for (let i = 0; i <= payoffSteps; i++) {
      const price = (i / payoffSteps) * maxPrice;
      const intrinsic = contractTab === 'CALL' ? Math.max(0, price - K) : Math.max(0, K - price);
      const dp1 = (Math.log(price / K) + (rDec + sigmaDec * sigmaDec / 2) * Tdec) / (sigmaDec * sqrtT);
      const dp2 = dp1 - sigmaDec * sqrtT;
      const premium = contractTab === 'CALL'
        ? price * normCdf(dp1) - K * Math.exp(-rDec * Tdec) * normCdf(dp2)
        : K * Math.exp(-rDec * Tdec) * normCdf(-dp2) - price * normCdf(-dp1);
      payoffData.push({ price, intrinsic, premium });
    }

    return { callPrice, putPrice, callDelta, putDelta, gamma, thetaCall: thetaAnnualCall / 365, thetaPut: thetaAnnualPut / 365, vega, rhoCall, rhoPut, d1, d2, payoffData };
  }, [S0, K, T, r, sigma, contractTab]);

  const selectedPrice = contractTab === 'CALL' ? pipeline?.callPrice : pipeline?.putPrice;
  const selectedDelta = contractTab === 'CALL' ? pipeline?.callDelta : pipeline?.putDelta;
  const selectedTheta = contractTab === 'CALL' ? pipeline?.thetaCall : pipeline?.thetaPut;
  const selectedRho = contractTab === 'CALL' ? pipeline?.rhoCall : pipeline?.rhoPut;

  const chartOption = useMemo(() => {
    if (!pipeline) return {};
    const spots = [80, 85, 90, 95, 100, 105, 110, 115, 120];
    const greeks = spots.map(s => {
      const sp = s * 1000;
      const sc = sigma / 100;
      const sqrtT = Math.sqrt(T);
      const d1v = (Math.log(sp / K) + ((r / 100) + sc * sc / 2) * T) / (sc * sqrtT);
      const nd1 = normPdf(d1v);
      return {
        spot: s,
        delta: contractTab === 'CALL' ? normCdf(d1v) : normCdf(d1v) - 1,
        gamma: nd1 / (sp * sc * sqrtT),
        vega: (sp * sqrtT * nd1) / 100,
      };
    });
    return {
      backgroundColor: 'transparent',
      tooltip: { trigger: 'axis', backgroundColor: '#0a0b0d', borderColor: '#10b981', textStyle: { color: '#e8eaed', fontSize: 10 } },
      legend: { data: ['Delta', 'Gamma (Ã—10â´)', 'Vega'], textStyle: { color: '#6B7280', fontSize: 9 }, top: 0 },
      grid: { left: '10%', right: '4%', bottom: '15%', top: '18%' },
      xAxis: { type: 'category', data: greeks.map(g => g.spot + 'k'), axisLabel: { color: 'rgba(255,255,255,0.4)', fontSize: 10 } },
      yAxis: { type: 'value', axisLabel: { color: 'rgba(255,255,255,0.4)', fontSize: 10 }, splitLine: { lineStyle: { color: 'rgba(255,255,255,0.06)', type: 'dashed' } } },
      series: [
        { name: 'Delta', type: 'line', data: greeks.map(g => +g.delta.toFixed(4)), itemStyle: { color: '#10b981' }, lineStyle: { width: 2 }, smooth: true, symbol: 'none' },
        { name: 'Gamma (Ã—10â´)', type: 'line', data: greeks.map(g => +(g.gamma * 10000).toFixed(2)), itemStyle: { color: '#06b6d4' }, lineStyle: { width: 2 }, smooth: true, symbol: 'none' },
        { name: 'Vega', type: 'line', data: greeks.map(g => +g.vega.toFixed(2)), itemStyle: { color: '#8b5cf6' }, lineStyle: { width: 2 }, smooth: true, symbol: 'none' },
      ]
    };
  }, [pipeline, contractTab, S0, K, T, r, sigma]);

  if (!pipeline) {
    return (
      <div className="h-full w-full overflow-y-auto custom-scrollbar antialiased engine-workspace-wrapper" style={{ backgroundColor: '#0a0b0d' }}>
        <div className="max-w-7xl mx-auto px-4 sm:px-8 py-6">
          <div className="flex items-center gap-4 mb-6">
            {onBack && (
              <button onClick={onBack} className="flex items-center gap-1.5 px-3 py-2 rounded-none text-sm font-bold uppercase tracking-wider text-white/40 hover:text-cyan-400 transition-all" style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)' }}>
                <ArrowLeft size={14} /> Back
              </button>
            )}
            <div className="w-11 h-11 rounded-none flex items-center justify-center text-lg font-bold" style={{ background: '#0a0b0d', border: '1px solid rgba(255,255,255,0.1)' }}>OD</div>
            <div>
              <h1 className="text-xl font-bold text-white tracking-tight">Options Desk â€” Derivatives Pricing & Risk Analytics</h1>
              <p className="text-sm text-white/40">Black-Scholes & Binomial option pricing with Greeks and payoff visualization.</p>
            </div>
          </div>
          <div className="flex flex-col items-center justify-center py-16 gap-4">
            <p className="text-sm font-mono text-amber-400">Invalid parameters â€” time to maturity or volatility must be positive.</p>
          </div>
        </div>
      </div>
    );
  }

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
          <div className="w-11 h-11 rounded-none flex items-center justify-center text-lg font-bold" style={{ background: '#0a0b0d', border: '1px solid rgba(255,255,255,0.1)' }}>OD</div>
          <div>
            <h1 className="text-xl font-bold text-white tracking-tight">Options Desk â€” Derivatives Pricing & Risk Analytics</h1>
            <p className="text-sm text-white/40">Black-Scholes & Binomial option pricing with Greeks and payoff visualization.</p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 w-full max-w-full">
          {/* â”€â”€â”€ PILLAR 1: GOVERNING EQUATION â”€â”€â”€ */}
          <div className="lg:col-span-12 fluid-card bg-[#0a0b0d] border border-white/5 rounded-none p-6 text-center">
            <div className="text-xs text-white/40 font-mono uppercase tracking-widest mb-4">Governing Equation â€” Black-Scholes-Merton & Binomial Option Pricing Frameworks</div>
            <div className="space-y-2">
              <div className="pb-2 border-b border-white/5">
                <p className="text-xs text-cyan-400 font-mono uppercase tracking-wider mb-2">Underlying Process â€” Geometric Brownian Motion (GBM)</p>
                <div className="flex items-center justify-center gap-1.5 flex-wrap text-base sm:text-lg leading-relaxed">
                  <span className="font-mono text-white font-semibold">dS</span>
                  <span className="text-sm font-mono text-white/40 align-sub">t</span>
                  <span className="font-mono text-white font-semibold">= Î¼ S</span>
                  <span className="text-sm font-mono text-white/40 align-sub">t</span>
                  <span className="font-mono text-white font-semibold">dt + Ïƒ S</span>
                  <span className="text-sm font-mono text-white/40 align-sub">t</span>
                  <span className="font-mono text-white font-semibold">dW</span>
                  <span className="text-sm font-mono text-white/40 align-sub">t</span>
                </div>
              </div>
              <div className="pb-2 border-b border-white/5">
                <p className="text-xs text-cyan-400 font-mono uppercase tracking-wider mb-2">Closed-Form Prices (BSM)</p>
                <div className="flex items-center justify-center gap-1.5 flex-wrap text-base sm:text-lg leading-relaxed">
                  <span className="font-mono text-white font-semibold">C = SÂ·N(d</span>
                  <span className="text-sm font-mono text-white/40 align-sub">1</span>
                  <span className="font-mono text-white font-semibold">) âˆ’ KÂ·e</span>
                  <span className="text-sm font-mono text-white/40 align-sub">âˆ’rT</span>
                  <span className="font-mono text-white font-semibold">Â·N(d</span>
                  <span className="text-sm font-mono text-white/40 align-sub">2</span>
                  <span className="font-mono text-white font-semibold">)</span>
                  <span className="font-mono text-white/40 mx-1">|</span>
                  <span className="font-mono text-white font-semibold">P = KÂ·e</span>
                  <span className="text-sm font-mono text-white/40 align-sub">âˆ’rT</span>
                  <span className="font-mono text-white font-semibold">Â·N(âˆ’d</span>
                  <span className="text-sm font-mono text-white/40 align-sub">2</span>
                  <span className="font-mono text-white font-semibold">) âˆ’ SÂ·N(âˆ’d</span>
                  <span className="text-sm font-mono text-white/40 align-sub">1</span>
                  <span className="font-mono text-white font-semibold">)</span>
                </div>
              </div>
              <div>
                <p className="text-xs text-white/40 font-mono uppercase tracking-wider mb-2">Statistical Distance Components</p>
                <div className="flex items-center justify-center gap-1.5 flex-wrap text-sm sm:text-base leading-relaxed">
                  <span className="font-mono text-white font-semibold">d</span>
                  <span className="text-xs font-mono text-white/40 align-sub">1</span>
                  <span className="font-mono text-white font-semibold">= [ ln(S/K) + (r + ÏƒÂ²/2)T ] / (ÏƒâˆšT)</span>
                  <span className="font-mono text-white/40 mx-2">|</span>
                  <span className="font-mono text-white font-semibold">d</span>
                  <span className="text-xs font-mono text-white/40 align-sub">2</span>
                  <span className="font-mono text-white font-semibold">= d</span>
                  <span className="text-xs font-mono text-white/40 align-sub">1</span>
                  <span className="font-mono text-white font-semibold">âˆ’ ÏƒâˆšT</span>
                </div>
              </div>
            </div>
            <div className="mt-3 flex items-center justify-center gap-2 sm:gap-4 text-xs text-white/40 font-mono leading-relaxed flex-wrap">
              <span>S: Spot Price</span> <span>K: Strike</span> <span>T: Time (Yrs)</span>
              <span>r: Risk-Free Rate</span> <span>Ïƒ: Volatility</span> <span>N(Â·): Normal CDF</span>
            </div>
          </div>

          {/* â”€â”€â”€ PILLAR 2: INPUT PARAMETERS (LEFT 4 COLUMNS) â”€â”€â”€ */}
          <div className="lg:col-span-4 fluid-card bg-[#0a0b0d] border border-white/5 rounded-none p-5 space-y-5">
            <div className="text-xs text-white font-semibold uppercase tracking-wider flex items-center gap-2">
              <TrendingUp size={14} className="text-cyan-400" />
              // PARAMETER_CONTROLS // INPUT_VECTORS
            </div>

            {/* Model tab selector */}
            <div className="flex rounded-none overflow-hidden border border-white/5">
              {(['BSM', 'BINOMIAL'] as const).map(tab => (
                <button key={tab} onClick={() => setModelTab(tab)}
                  className={`flex-1 py-2 text-xs font-bold uppercase tracking-wider transition-all duration-200 ${modelTab === tab ? 'text-cyan-400' : 'text-white/40 hover:text-white'}`}
                  style={modelTab === tab ? { background: 'rgba(222,255,154,0.08)', border: '1px solid rgba(222,255,154,0.2)' } : { background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)' }}
                >{tab}</button>
              ))}
            </div>

            <div className="space-y-4">
              <SliderInput label="Spot Price (S)" value={S0} min={10000} max={200000} step={500} subtext="Current underlying asset price." onChange={setS0} accentColor="#3b82f6" decimals={0} />
              <SliderInput label="Strike Price (K)" value={K} min={10000} max={200000} step={500} subtext="Fixed contract execution price." onChange={setK} accentColor="#06b6d4" decimals={0} />
              <SliderInput label="Time to Maturity (T)" value={T} min={0.01} max={5} step={0.01} subtext="Time remaining in years." onChange={setT} accentColor="#10b981" decimals={2} suffix="y" />
              <SliderInput label="Risk-Free Rate (r)" value={r} min={0} max={15} step={0.1} subtext="Annualized sovereign yield." onChange={setR} accentColor="#a855f7" decimals={1} suffix="%" />
              <SliderInput label="Volatility (Ïƒ)" value={sigma} min={5} max={150} step={0.5} subtext="Annualized standard deviation of returns." onChange={setSigma} accentColor="#f59e0b" decimals={1} suffix="%" />
              {modelTab === 'BINOMIAL' && (
                <SliderInput label="Binomial Steps (N)" value={steps} min={5} max={200} step={1} subtext="Number of steps in the binomial tree." onChange={setSteps} accentColor="#10b981" decimals={0} />
              )}
            </div>
          </div>

          {/* â”€â”€â”€ PILLAR 3: OUTPUT MATRIX (CENTER 4 COLUMNS) â”€â”€â”€ */}
          <div className="lg:col-span-4 fluid-card bg-[#0a0b0d] border border-white/5 rounded-none p-5 space-y-4">
            <div className="flex items-center gap-2 border-b border-white/5 pb-2">
              <Sigma size={14} className="text-cyan-400" />
              <h2 className="text-sm font-bold text-white uppercase tracking-wider">// ENGINE_OUTPUT // ANALYTICS</h2>
            </div>

            {/* Contract toggle */}
            <div className="flex rounded-none overflow-hidden border border-white/5">
              {(['CALL', 'PUT'] as const).map(tab => (
                <button key={tab} onClick={() => setContractTab(tab)}
                  className={`flex-1 py-2 text-xs font-bold uppercase tracking-wider transition-all duration-200 ${contractTab === tab ? 'text-cyan-400' : 'text-white/40 hover:text-white'}`}
                  style={contractTab === tab ? { background: 'rgba(222,255,154,0.08)', border: '1px solid rgba(222,255,154,0.2)' } : { background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)' }}
                >{tab}</button>
              ))}
            </div>

            {/* Hero metric */}
            <div className="bg-[#0a0b0d] border border-white/5 rounded-none p-4 text-center">
              <span className="text-xs text-white/40 font-mono uppercase tracking-wider">{contractTab} Premium</span>
              <div className="text-2xl font-bold font-mono mt-1" style={{ color: '#10b981' }}>
                ${(selectedPrice ?? 0).toFixed(2)}
              </div>
            </div>

            {/* Greeks matrix */}
            <div className="bg-[#0a0b0d] border border-white/5 rounded-none p-3">
              <div className="flex items-center gap-1.5 mb-2">
                <BarChart3 size={10} className="text-emerald-400" />
                <span className="text-xs font-bold text-white/40 uppercase tracking-wider">Option Greeks Risk Matrix</span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {[
                  { label: 'Î” Delta', val: selectedDelta, color: '#10B981' },
                  { label: 'Î“ Gamma', val: pipeline.gamma, color: '#06b6d4' },
                  { label: 'Î˜ Theta', val: selectedTheta, color: '#F43F5E' },
                  { label: 'Î½ Vega', val: pipeline.vega, color: '#8b5cf6' },
                  { label: 'Ï Rho', val: selectedRho, color: '#f59e0b' },
                ].map(g => (
                  <div key={g.label} className="flex justify-between items-center bg-[#0a0b0d] p-2 rounded border border-white/5">
                    <span className="text-[10px] font-mono text-white/40">{g.label}</span>
                    <span className="text-xs font-bold font-mono" style={{ color: g.color }}>{g.val !== undefined ? g.val.toFixed(4) : 'â€”'}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="text-[10px] font-mono text-white/40 leading-relaxed bg-[#0a0b0d] p-3 rounded-none border border-white/5">
              <span className="text-white/80 font-bold">Pricing Diagnostics:</span> dâ‚ = {pipeline.d1.toFixed(4)}, dâ‚‚ = {pipeline.d2.toFixed(4)}. The {contractTab} option is {selectedDelta !== undefined && selectedDelta > 0.5 ? 'in-the-money' : selectedDelta !== undefined && selectedDelta < -0.5 ? 'in-the-money' : 'out-of-the-money'} with a delta of {selectedDelta !== undefined ? selectedDelta.toFixed(4) : 'â€”'}.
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

            {/* Payoff chart */}
            <div className="bg-[#0a0b0d] border border-white/5 rounded-none p-2">
              <p className="text-[10px] font-mono text-white/40 mb-1 text-center">
                {contractTab} Option Payoff Profile & Greeks Sensitivity
              </p>
              <div style={{ height: 220 }}>
                <ReactECharts option={{
                  backgroundColor: 'transparent',
                  tooltip: { trigger: 'axis', axisPointer: { type: 'cross' }, backgroundColor: '#0a0b0d', borderColor: '#10b981', textStyle: { color: '#e8eaed', fontSize: 10 } },
                  legend: { data: ['Theoretical Premium', 'Intrinsic Value'], textStyle: { color: '#6B7280', fontSize: 9 }, top: 0 },
                  grid: { left: '8%', right: '4%', bottom: '12%', top: '15%' },
                  xAxis: { type: 'category', data: pipeline.payoffData.map((d: any) => `${(d.price / 1000).toFixed(0)}k`), axisLabel: { color: 'rgba(255,255,255,0.4)', fontSize: 8, interval: 9 } },
                  yAxis: { type: 'value', axisLabel: { color: 'rgba(255,255,255,0.4)', fontSize: 10 }, splitLine: { lineStyle: { color: 'rgba(255,255,255,0.06)', type: 'dashed' } } },
                  series: [
                    { name: 'Intrinsic Value', type: 'line', data: pipeline.payoffData.map((d: any) => +d.intrinsic.toFixed(2)), itemStyle: { color: '#64748b' }, lineStyle: { width: 1.5, type: 'dashed' }, symbol: 'none' },
                    { name: 'Theoretical Premium', type: 'line', data: pipeline.payoffData.map((d: any) => +d.premium.toFixed(2)), itemStyle: { color: '#10b981' }, lineStyle: { width: 2.5 }, smooth: true, symbol: 'none', areaStyle: { color: { type: 'linear', x: 0, y: 0, x2: 0, y2: 1, colorStops: [{ offset: 0, color: 'rgba(222,255,154,0.15)' }, { offset: 1, color: 'rgba(222,255,154,0)' }] } } },
                  ]
                }} style={{ height: '220px', width: '100%' }} />
              </div>
            </div>

            {/* Greeks sensitivity chart */}
            <div className="bg-[#0a0b0d] border border-white/5 rounded-none p-2">
              <p className="text-[10px] font-mono text-white/40 mb-1 text-center">Greek Sensitivity Across Spot Prices</p>
              <div style={{ height: 180 }}>
                <ReactECharts option={chartOption} style={{ height: '180px', width: '100%' }} />
              </div>
            </div>

            <div className="text-[10px] font-mono text-white/40 bg-[#0a0b0d] p-3 rounded-none border border-white/5 leading-relaxed text-center">
              <span className="text-white/80 font-bold">Premium Dynamics:</span> The dashed line maps intrinsic payoff at expiry. The neon curve traces the theoretical premium across spot prices. Increasing Ïƒ warps the curve upward; decreasing T collapses it onto the intrinsic skeleton.
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
