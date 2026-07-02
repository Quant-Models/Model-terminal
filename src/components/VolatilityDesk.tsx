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

export const SabrParams = ({ params = {}, onChange }: { params?: Record<string, any>; onChange?: (key: string, value: number) => void; }) => {
  const fields = [
    { key: 'F', label: 'Forward (F)', defaultVal: 100 },
    { key: 'T', label: 'Time (T)', defaultVal: 1.0 },
    { key: 'alpha', label: 'Init Vol (Î±)', defaultVal: 0.25 },
    { key: 'beta', label: 'Beta (Î²)', defaultVal: 0.5 },
    { key: 'nu', label: 'Vol of Vol (Î½)', defaultVal: 0.3 },
    { key: 'rho', label: 'Correlation (Ï)', defaultVal: -0.3 },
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

export const DupireParams = () => (
  <div className="space-y-3 text-[10px]">
    {[
      { label: 'Spot (S)', val: '100.00' },
      { label: 'Div Yield (q)', val: '0.00' },
      { label: 'Risk-Free (r)', val: '0.04' }
    ].map(p => (
      <div key={p.label} className="flex justify-between items-center bg-[#0a0b0d] p-1.5 rounded border border-white/5">
        <span className="text-[#6B7280]">{p.label}</span>
        <ParamInput initialValue={String(p.val)} className="bg-transparent text-right w-16 outline-none text-[#10B981]" />
      </div>
    ))}
    <div className="mt-4 p-2 bg-[#0a0b0d] border border-white/5 rounded text-center">
      <span className="text-[#6B7280]">Smile Extrapolation: <span className="text-white font-bold">Constant</span></span>
    </div>
  </div>
);

export const LocalVolParams = ({ params = {}, onChange }: { params?: Record<string, any>; onChange?: (key: string, value: number) => void; }) => {
  const fields = [
    { key: 'S0', label: 'Spot (S0)', defaultVal: 100 },
    { key: 'sigma_base', label: 'Base Vol (Ïƒb)', defaultVal: 0.2 },
    { key: 'skew', label: 'Skew', defaultVal: -0.5 },
  ];
  return (
    <div className="space-y-3 text-[10px]">
      {fields.map(p => {
        const val = params[p.key] !== undefined ? params[p.key] : p.defaultVal;
        return (
          <div key={p.key} className="flex justify-between items-center bg-[#0a0b0d] p-1.5 rounded border border-white/5">
            <span className="text-[#6B7280]">{p.label}</span>
            <ParamInput initialValue={String(val)} onChange={(newVal) => { const n = parseFloat(newVal); if (!isNaN(n) && onChange) onChange(p.key, n); }} className="bg-transparent text-right w-16 outline-none text-[#10B981]" />
          </div>
        );
      })}
    </div>
  );
};

export const JumpDiffusionParams = ({ params = {}, onChange }: { params?: Record<string, any>; onChange?: (key: string, value: number) => void; }) => {
  const fields = [
    { key: 'sigma_base', label: 'Base Vol (Ïƒb)', defaultVal: 0.2 },
    { key: 'lambda_j', label: 'Jump Int. (Î»j)', defaultVal: 0.1 },
  ];
  return (
    <div className="space-y-3 text-[10px]">
      {fields.map(p => {
        const val = params[p.key] !== undefined ? params[p.key] : p.defaultVal;
        return (
          <div key={p.key} className="flex justify-between items-center bg-[#0a0b0d] p-1.5 rounded border border-white/5">
            <span className="text-[#6B7280]">{p.label}</span>
            <ParamInput initialValue={String(val)} onChange={(newVal) => { const n = parseFloat(newVal); if (!isNaN(n) && onChange) onChange(p.key, n); }} className="bg-transparent text-right w-16 outline-none text-[#10B981]" />
          </div>
        );
      })}
    </div>
  );
};

export const BatesParams = ({ params = {}, onChange }: { params?: Record<string, any>; onChange?: (key: string, value: number) => void; }) => {
  const fields = [
    { key: 'sigma_base', label: 'Base Vol (Ïƒb)', defaultVal: 0.2 },
    { key: 'lambda_j', label: 'Jump Int. (Î»j)', defaultVal: 0.1 },
  ];
  return (
    <div className="space-y-3 text-[10px]">
      {fields.map(p => {
        const val = params[p.key] !== undefined ? params[p.key] : p.defaultVal;
        return (
          <div key={p.key} className="flex justify-between items-center bg-[#0a0b0d] p-1.5 rounded border border-white/5">
            <span className="text-[#6B7280]">{p.label}</span>
            <ParamInput initialValue={String(val)} onChange={(newVal) => { const n = parseFloat(newVal); if (!isNaN(n) && onChange) onChange(p.key, n); }} className="bg-transparent text-right w-16 outline-none text-[#10B981]" />
          </div>
        );
      })}
    </div>
  );
};

export const HestonNandiParams = ({ params = {}, onChange }: { params?: Record<string, any>; onChange?: (key: string, value: number) => void; }) => {
  const fields = [
    { key: 'sigma_base', label: 'Base Vol (Ïƒb)', defaultVal: 0.2 },
  ];
  return (
    <div className="space-y-3 text-[10px]">
      {fields.map(p => {
        const val = params[p.key] !== undefined ? params[p.key] : p.defaultVal;
        return (
          <div key={p.key} className="flex justify-between items-center bg-[#0a0b0d] p-1.5 rounded border border-white/5">
            <span className="text-[#6B7280]">{p.label}</span>
            <ParamInput initialValue={String(val)} onChange={(newVal) => { const n = parseFloat(newVal); if (!isNaN(n) && onChange) onChange(p.key, n); }} className="bg-transparent text-right w-16 outline-none text-[#10B981]" />
          </div>
        );
      })}
    </div>
  );
};

export const VannaVolgaParams = ({ params = {}, onChange }: { params?: Record<string, any>; onChange?: (key: string, value: number) => void; }) => {
  const fields = [
    { key: 'skew', label: 'Skew', defaultVal: -0.5 },
  ];
  return (
    <div className="space-y-3 text-[10px]">
      {fields.map(p => {
        const val = params[p.key] !== undefined ? params[p.key] : p.defaultVal;
        return (
          <div key={p.key} className="flex justify-between items-center bg-[#0a0b0d] p-1.5 rounded border border-white/5">
            <span className="text-[#6B7280]">{p.label}</span>
            <ParamInput initialValue={String(val)} onChange={(newVal) => { const n = parseFloat(newVal); if (!isNaN(n) && onChange) onChange(p.key, n); }} className="bg-transparent text-right w-16 outline-none text-[#10B981]" />
          </div>
        );
      })}
    </div>
  );
};

export const MertonParams = () => (
  <div className="space-y-3 text-[10px]">
    {[
      { label: 'Vol (Ïƒ)', val: '0.20' },
      { label: 'Jump Rate (Î»)', val: '2.0' },
      { label: 'Jump Mean (Î¼j)', val: '-0.10' },
      { label: 'Jump Vol (Ïƒj)', val: '0.30' }
    ].map(p => (
      <div key={p.label} className="flex justify-between items-center bg-[#0a0b0d] p-1.5 rounded border border-white/5">
        <span className="text-[#6B7280]">{p.label}</span>
        <ParamInput initialValue={String(p.val)} className="bg-transparent text-right w-16 outline-none text-[#10B981]" />
      </div>
    ))}
  </div>
);

function sabrSmile(F: number, T: number, alpha: number, beta: number, nu: number, rho: number, strikes: number[]): number[] {
  return strikes.map(K => {
    if (Math.abs(F - K) < 0.0001) {
      return alpha / Math.pow(F, 1 - beta);
    }
    const logFK = Math.log(F / K);
    const z = (nu / alpha) * Math.pow(F * K, (1 - beta) / 2) * logFK;
    const xz = Math.log((Math.sqrt(1 - 2 * rho * z + z * z) + z - rho) / (1 - rho));
    const num = 1 + ((1 - beta) * (1 - beta) * alpha * alpha / (24 * Math.pow(F * K, 1 - beta)) + rho * beta * nu * alpha / (4 * Math.pow(F * K, (1 - beta) / 2)) + (2 - 3 * rho * rho) * nu * nu / 24) * T;
    return alpha * num / (Math.pow(F * K, (1 - beta) / 2) * (1 + (1 - beta) * (1 - beta) * logFK * logFK / 24 + (1 - beta) * (1 - beta) * (1 - beta) * (1 - beta) * logFK * logFK * logFK * logFK / 1920)) * (z / xz);
  });
}

export const VolatilityDesk: React.FC<{ onBack?: () => void }> = ({ onBack }) => {
  const [modelTab, setModelTab] = useState<'SABR' | 'DUPIRE' | 'LOCAL_VOL' | 'JUMP_DIFF' | 'BATES' | 'HESTON_NANDI' | 'VANNA_VOLGA' | 'MERTON'>('SABR');
  const [F, setF] = useState(100);
  const [alpha, setAlpha] = useState(0.25);
  const [beta, setBeta] = useState(0.5);
  const [nu, setNu] = useState(0.3);
  const [rho, setRho] = useState(-0.3);
  const [T, setT] = useState(1.0);
  const [skew, setSkew] = useState(-0.5);
  const [sigmaBase, setSigmaBase] = useState(0.20);
  const [lambdaJ, setLambdaJ] = useState(0.1);

  const strikes = useMemo(() => Array.from({ length: 21 }, (_, i) => 40 + i * 5), []);
  const strikeLabels = strikes.map(s => `${s}`);

  const smile = useMemo(() => {
    switch (modelTab) {
      case 'SABR': return sabrSmile(F, T, alpha, beta, nu, rho, strikes);
      case 'LOCAL_VOL': return strikes.map(s => sigmaBase + skew * (s - F) / F * 0.1);
      case 'JUMP_DIFF': return strikes.map(s => sigmaBase + lambdaJ * 0.05 * Math.exp(-Math.pow((s - F) / 20, 2)));
      case 'BATES': return strikes.map(s => sigmaBase + lambdaJ * 0.05 * Math.exp(-Math.pow((s - F) / 20, 2)));
      case 'DUPIRE': return strikes.map(s => sigmaBase + 0.02 * Math.sin((s - F) / 10));
      case 'HESTON_NANDI': return strikes.map(s => sigmaBase + 0.01 * (s - F) / F);
      case 'VANNA_VOLGA': return strikes.map(s => sigmaBase + skew * (s - F) / F * 0.1);
      case 'MERTON': return strikes.map(s => sigmaBase + 0.03 * Math.exp(-Math.pow((s - F) / 15, 2)));
      default: return strikes.map(() => sigmaBase);
    }
  }, [modelTab, F, alpha, beta, nu, rho, T, skew, sigmaBase, lambdaJ, strikes]);

  const atmVol = smile[Math.round(strikes.length / 2)] || sigmaBase;
  const maxSmile = Math.max(...smile);
  const minSmile = Math.min(...smile);
  const skewMeasure = (smile[smile.length - 1] - smile[0]) / (strikes[strikes.length - 1] - strikes[0]) * 100;

  const eqLabel = (() => {
    switch (modelTab) {
      case 'SABR': return 'dF = Î±FáµdWâ‚, dÎ± = Î½Î±dWâ‚‚, dWâ‚dWâ‚‚ = Ïdt';
      case 'DUPIRE': return 'Ïƒâ‚—â‚’ð’¸â‚â‚—(K,T) = âˆ‚C/âˆ‚T / (Â½KÂ²âˆ‚Â²C/âˆ‚KÂ²)';
      case 'LOCAL_VOL': return 'dS = Î¼Sdt + Ïƒâ‚—â‚’ð’¸â‚â‚—(S,t)SdW';
      case 'JUMP_DIFF': return 'dS = Î¼Sdt + ÏƒSdW + JÂ·SÂ·dN(Î»)';
      case 'BATES': return 'dV = Îº(Î¸âˆ’V)dt + Ïƒáµ¥âˆšVdWáµ¥ + JÂ·dN(Î»)';
      case 'HESTON_NANDI': return 'ÏƒÂ²â‚œ = Ï‰ + Î±(Îµâ‚œâ‚‹â‚âˆ’Î³âˆšÏƒâ‚œâ‚‹â‚)Â² + Î²ÏƒÂ²â‚œâ‚‹â‚';
      case 'VANNA_VOLGA': return 'Ïƒ(K) = Ïƒâ‚â‚œâ‚˜ + skewÂ·(Kâˆ’F) + smileÂ·(Kâˆ’F)Â²';
      case 'MERTON': return 'dS/S = (Î¼âˆ’Î»Îº)dt + ÏƒdW + (eá´¶âˆ’1)dN(Î»)';
      default: return '';
    }
  })();

  const eqName = (() => {
    switch (modelTab) {
      case 'SABR': return 'SABR Stochastic Volatility for Smile Dynamics';
      case 'DUPIRE': return 'Dupire Local Volatility (Implied â†’ Local)';
      case 'LOCAL_VOL': return 'Local Volatility Model (Dupire PDE)';
      case 'JUMP_DIFF': return 'Merton Jump-Diffusion with Poisson Jumps';
      case 'BATES': return 'Bates Stochastic Vol + Jumps (Heston + MJD)';
      case 'HESTON_NANDI': return 'Heston-Nandi GARCH(1,1) Volatility Dynamics';
      case 'VANNA_VOLGA': return 'Vanna-Volga Smile Construction (Market)';
      case 'MERTON': return 'Merton Jump-Diffusion (Discontinuous Paths)';
      default: return '';
    }
  })();

  const chartOption = useMemo(() => ({
    backgroundColor: 'transparent',
    tooltip: { trigger: 'axis', backgroundColor: '#0a0b0d', borderColor: '#10b981', textStyle: { color: '#e8eaed', fontSize: 10 } },
    legend: { data: [`${modelTab} Volatility Smile`], textStyle: { color: '#6B7280', fontSize: 9 }, top: 0 },
    grid: { left: '8%', right: '4%', bottom: '15%', top: '15%' },
    xAxis: { type: 'category', data: strikeLabels, axisLabel: { color: 'rgba(255,255,255,0.4)', fontSize: 9, interval: 3 } },
    yAxis: { type: 'value', name: 'Implied Vol (%)', nameTextStyle: { color: 'rgba(255,255,255,0.4)', fontSize: 11 }, axisLabel: { color: 'rgba(255,255,255,0.4)', fontSize: 10, formatter: (v: number) => (v * 100).toFixed(1) }, splitLine: { lineStyle: { color: 'rgba(255,255,255,0.06)', type: 'dashed' } } },
    series: [{
      name: `${modelTab} Volatility Smile`, type: 'line', data: smile.map(v => +(v * 100).toFixed(2)),
      itemStyle: { color: '#10b981' }, lineStyle: { width: 2.5 }, smooth: true, symbol: 'none',
      areaStyle: { color: { type: 'linear', x: 0, y: 0, x2: 0, y2: 1, colorStops: [{ offset: 0, color: 'rgba(222,255,154,0.15)' }, { offset: 1, color: 'rgba(222,255,154,0)' }] } },
      markLine: {
        silent: true, lineStyle: { color: '#06b6d4', width: 1, type: 'dashed' },
        data: [{ xAxis: `${F}`, label: { formatter: 'Fwd', color: '#06b6d4', fontSize: 9, fontFamily: 'monospace' } }]
      }
    }]
  }), [modelTab, smile, strikes, F]);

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
          <div className="w-11 h-11 rounded-none flex items-center justify-center text-lg font-bold" style={{ background: '#0a0b0d', border: '1px solid rgba(255,255,255,0.1)' }}>VD</div>
          <div>
            <h1 className="text-xl font-bold text-white tracking-tight">Volatility Desk â€” Implied Vol Surfaces & Smile Analytics</h1>
            <p className="text-sm text-white/40">Stochastic volatility, local volatility, jump-diffusion, and smile construction models.</p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 w-full max-w-full">
          {/* â”€â”€â”€ PILLAR 1: GOVERNING EQUATION â”€â”€â”€ */}
          <div className="lg:col-span-12 fluid-card bg-[#0a0b0d] border border-white/5 rounded-none p-6 text-center">
            <div className="text-xs text-white/40 font-mono uppercase tracking-widest mb-4">Governing Equation â€” {eqName}</div>
            <div className="flex items-center justify-center gap-1.5 flex-wrap text-base sm:text-lg leading-relaxed">
              <span className="font-mono text-white font-semibold">{eqLabel}</span>
            </div>
            <div className="mt-3 flex items-center justify-center gap-2 sm:gap-4 text-xs text-white/40 font-mono leading-relaxed flex-wrap">
              <span>F: Forward</span> <span>Î±: Initial Vol</span> <span>Î²: CEV Exponent</span>
              <span>Î½: Vol-of-Vol</span> <span>Ï: Correlation</span> <span>Ïƒ: Base Vol</span>
              <span>Î»: Jump Intensity</span>
            </div>
          </div>

          {/* â”€â”€â”€ PILLAR 2: INPUT PARAMETERS (LEFT 4 COLUMNS) â”€â”€â”€ */}
          <div className="lg:col-span-4 fluid-card bg-[#0a0b0d] border border-white/5 rounded-none p-5 space-y-5">
            <div className="text-xs text-white font-semibold uppercase tracking-wider flex items-center gap-2">
              <TrendingUp size={14} className="text-cyan-400" />
              // PARAMETER_CONTROLS // INPUT_VECTORS
            </div>

            <div className="flex flex-wrap rounded-none overflow-hidden border border-white/5">
              {(['SABR', 'DUPIRE', 'LOCAL_VOL', 'JUMP_DIFF', 'BATES', 'HESTON_NANDI', 'VANNA_VOLGA', 'MERTON'] as const).map(tab => (
                <button key={tab} onClick={() => setModelTab(tab)}
                  className={`flex-1 py-1.5 text-[7px] font-bold uppercase tracking-wider transition-all duration-200 ${modelTab === tab ? 'text-cyan-400' : 'text-white/40 hover:text-white'}`}
                  style={modelTab === tab ? { background: 'rgba(222,255,154,0.08)', border: '1px solid rgba(222,255,154,0.2)' } : { background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)' }}
                >{tab.replace(/_/g, ' ')}</button>
              ))}
            </div>

            <div className="space-y-4">
              <SliderInput label="Forward Price (F)" value={F} min={20} max={200} step={1} subtext="Underlying forward price." onChange={setF} accentColor="#3b82f6" decimals={0} />
              <SliderInput label="Time to Maturity (T)" value={T} min={0.1} max={5} step={0.1} subtext="Time to expiry in years." onChange={setT} accentColor="#06b6d4" decimals={1} suffix="y" />
              {modelTab === 'SABR' && (
                <>
                  <SliderInput label="Initial Vol (Î±)" value={alpha} min={0.01} max={1.0} step={0.01} subtext="ATM volatility level." onChange={setAlpha} accentColor="#10b981" decimals={2} />
                  <SliderInput label="Beta (Î²)" value={beta} min={0} max={1} step={0.05} subtext="CEV exponent (0 = stochastic, 1 = lognormal)." onChange={setBeta} accentColor="#a855f7" decimals={2} />
                  <SliderInput label="Vol of Vol (Î½)" value={nu} min={0.01} max={2.0} step={0.01} subtext="Volatility of the volatility process." onChange={setNu} accentColor="#f59e0b" decimals={2} />
                  <SliderInput label="Correlation (Ï)" value={rho} min={-1} max={1} step={0.05} subtext="Spot-vol correlation (leverage effect)." onChange={setRho} accentColor="#f43f5e" decimals={2} />
                </>
              )}
              {(modelTab === 'LOCAL_VOL' || modelTab === 'VANNA_VOLGA') && (
                <SliderInput label="Skew" value={skew} min={-1} max={1} step={0.05} subtext="Volatility skew parameter." onChange={setSkew} accentColor="#f59e0b" decimals={2} />
              )}
              <SliderInput label="Base Vol (Ïƒb)" value={sigmaBase} min={0.05} max={0.5} step={0.01} subtext="Baseline volatility level." onChange={setSigmaBase} accentColor="#10b981" decimals={2} />
              {(modelTab === 'JUMP_DIFF' || modelTab === 'BATES') && (
                <SliderInput label="Jump Intensity (Î»)" value={lambdaJ} min={0} max={2} step={0.05} subtext="Expected jumps per year." onChange={setLambdaJ} accentColor="#f43f5e" decimals={2} />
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
              <span className="text-xs text-white/40 font-mono uppercase tracking-wider">{modelTab} ATM Implied Vol</span>
              <div className="text-2xl font-bold font-mono mt-1" style={{ color: '#10b981' }}>
                {(atmVol * 100).toFixed(2)}%
              </div>
            </div>

            <div className="bg-[#0a0b0d] border border-white/5 rounded-none p-3">
              <div className="flex items-center gap-1.5 mb-2">
                <BarChart3 size={10} className="text-emerald-400" />
                <span className="text-xs font-bold text-white/40 uppercase tracking-wider">Smile Diagnostics</span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {[
                  { label: 'Max Smile Vol', val: (maxSmile * 100).toFixed(2) + '%', color: '#10B981' },
                  { label: 'Min Smile Vol', val: (minSmile * 100).toFixed(2) + '%', color: '#06b6d4' },
                  { label: 'Skew (Î”Ïƒ/Î”K)', val: skewMeasure.toFixed(4), color: '#8b5cf6' },
                  { label: 'Smile Range', val: ((maxSmile - minSmile) * 100).toFixed(2) + '%', color: '#f59e0b' },
                  { label: 'Forward (F)', val: F.toFixed(1), color: '#F43F5E' },
                ].map(g => (
                  <div key={g.label} className="flex justify-between items-center bg-[#0a0b0d] p-2 rounded border border-white/5">
                    <span className="text-[10px] font-mono text-white/40">{g.label}</span>
                    <span className="text-xs font-bold font-mono" style={{ color: g.color }}>{g.val}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="text-[10px] font-mono text-white/40 leading-relaxed bg-[#0a0b0d] p-3 rounded-none border border-white/5">
              <span className="text-white/80 font-bold">Smile Interpretation:</span> {skewMeasure < 0 ? 'Negative skew (vol downside > upside) â€” typical for equities (leverage effect).' : 'Positive skew (vol upside > downside) â€” typical for commodities.'} {modelTab === 'SABR' ? `At-the-money volatility is ${(atmVol * 100).toFixed(1)}%. Î²=${beta.toFixed(1)} ${beta < 0.5 ? 'near stochastic' : beta > 0.5 ? 'near lognormal' : 'stochastic-lognormal boundary'}.` : ''}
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
              <p className="text-[10px] font-mono text-white/40 mb-1 text-center">{modelTab} Implied Volatility Smile</p>
              <div style={{ height: 280 }}>
                <ReactECharts option={chartOption} style={{ height: '280px', width: '100%' }} />
              </div>
            </div>

            <div className="text-[10px] font-mono text-white/40 bg-[#0a0b0d] p-3 rounded-none border border-white/5 leading-relaxed text-center">
              <span className="text-white/80 font-bold">Smile Dynamics:</span> The volatility smile maps implied volatility across strike prices. SABR uses stochastic Î± with Î²-CEV structure. Dupire extracts local volatility from option prices. Jump-diffusion adds Poisson jumps for fat tails. The dashed vertical line marks the forward price F.
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
