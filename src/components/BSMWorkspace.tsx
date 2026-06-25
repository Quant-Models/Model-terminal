import React, { useState, useMemo, useEffect } from 'react';
import { ArrowLeft, TrendingUp, Zap, Activity, ShieldAlert } from 'lucide-react';
import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid, ReferenceLine, Legend } from 'recharts';
import { useAuditedSlider } from '../hooks/useAuditedSlider';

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
 symbol: string; value: number; min: number; max: number; step: number;
 subtext?: string; onChange: (v: number) => void;
 decimals?: number; suffix?: string;
}> = ({ symbol, value, min, max, step, subtext, onChange, decimals = 2, suffix = '' }) => {
 const displayVal = decimals === 0 ? value.toString() : value.toFixed(decimals);
 return (
  <div className="space-y-1.5">
   <div className="flex items-center justify-between">
    <span className="font-mono text-xs text-white/60 uppercase tracking-wider">{symbol}</span>
    <span className="font-mono text-sm text-white">{displayVal}{suffix}</span>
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

export const BSMWorkspace: React.FC<{ onBack?: () => void }> = ({ onBack }) => {
 const [S, setS] = useState(95000);
 const [K, setK] = useState(95000);
 const [days, setDays] = useState(30);
 const [r, setR] = useState(4.5);
 const [sigma, setSigma] = useState(65.0);
 const [contractTab, setContractTab] = useState<'CALL' | 'PUT'>('CALL');

 const { wrapOnChange, initPrev } = useAuditedSlider('BLACK_SCHOLES');
 useEffect(() => { initPrev('S', S); }, []);
 useEffect(() => { initPrev('K', K); }, []);
 useEffect(() => { initPrev('days', days); }, []);
 useEffect(() => { initPrev('r', r); }, []);
 useEffect(() => { initPrev('sigma', sigma); }, []);

 const pipeline = useMemo(() => {
  const T = days / 365;
  const rDec = r / 100;
  const sigmaDec = sigma / 100;

  if (T <= 0 || sigmaDec <= 0) {
   return { error: true };
  }

  const sqrtT = Math.sqrt(T);
  const d1 = (Math.log(S / K) + (rDec + sigmaDec * sigmaDec / 2) * T) / (sigmaDec * sqrtT);
  const d2 = d1 - sigmaDec * sqrtT;

  const callPrice = S * normCdf(d1) - K * Math.exp(-rDec * T) * normCdf(d2);
  const putPrice = K * Math.exp(-rDec * T) * normCdf(-d2) - S * normCdf(-d1);

  const nd1 = normPdf(d1);

  const callDelta = normCdf(d1);
  const putDelta = normCdf(d1) - 1;

  const gamma = nd1 / (S * sigmaDec * sqrtT);

  const thetaAnnualCall = -(S * nd1 * sigmaDec) / (2 * sqrtT) - rDec * K * Math.exp(-rDec * T) * normCdf(d2);
  const thetaAnnualPut = -(S * nd1 * sigmaDec) / (2 * sqrtT) + rDec * K * Math.exp(-rDec * T) * normCdf(-d2);
  const thetaCall = thetaAnnualCall / 365;
  const thetaPut = thetaAnnualPut / 365;

  const vega = (S * sqrtT * nd1) / 100;

  const rhoCall = (K * T * Math.exp(-rDec * T) * normCdf(d2)) / 100;
  const rhoPut = (-K * T * Math.exp(-rDec * T) * normCdf(-d2)) / 100;

  const payoffData: any[] = [];
  const steps = 100;
  const maxPrice = 150000;
  for (let i = 0; i <= steps; i++) {
   const price = (i / steps) * maxPrice;
   const intrinsic = contractTab === 'CALL' ? Math.max(0, price - K) : Math.max(0, K - price);

   const dp1 = (Math.log(price / K) + (rDec + sigmaDec * sigmaDec / 2) * T) / (sigmaDec * sqrtT);
   const dp2 = dp1 - sigmaDec * sqrtT;
   const premium = contractTab === 'CALL'
    ? price * normCdf(dp1) - K * Math.exp(-rDec * T) * normCdf(dp2)
    : K * Math.exp(-rDec * T) * normCdf(-dp2) - price * normCdf(-dp1);

   payoffData.push({ price, intrinsic, premium });
  }

  const isGammaWarning = days < 2 && Math.abs(S - K) / K < 0.01;

  return {
   error: false,
   callPrice, putPrice,
   callDelta, putDelta, gamma,
   thetaCall, thetaPut,
   vega,
   rhoCall, rhoPut,
   d1, d2,
   payoffData,
   isGammaWarning,
  };
 }, [S, K, days, r, sigma, contractTab]);

 if (pipeline.error) {
  return (
   <div className="h-full w-full overflow-y-auto custom-scrollbar antialiased" style={{ backgroundColor: '#0a0b0d' }}>
    <div className="max-w-7xl mx-auto px-4 sm:px-8 py-6">
     <div className="flex items-center gap-4 mb-6">
      {onBack && (
       <button onClick={onBack}
        className="flex items-center gap-1.5 px-3 py-2 rounded-none text-sm font-bold uppercase tracking-wider text-white/40 hover:text-cyan-400 transition-all"
        style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)' }}>
        <ArrowLeft size={14} /> Back
       </button>
      )}
      <div className="w-11 h-11 rounded-none flex items-center justify-center text-lg font-bold"
       style={{ background: '#0a0b0d', border: '1px solid rgba(255,255,255,0.1)' }}>
       BSM
      </div>
      <div>
       <h1 className="text-xl font-bold text-white tracking-tight">Black-Scholes-Merton (BSM) Derivatives Pricing & Risk Analytics Engine</h1>
       <p className="text-sm text-white/40">Closed-form European option pricing under log-normal assumptions with continuous-time hedging framework.</p>
      </div>
     </div>
     <div className="flex flex-col items-center justify-center py-16 gap-4">
      <p className="text-sm font-mono text-amber-400">Invalid parameters — time to maturity or volatility must be positive.</p>
     </div>
    </div>
   </div>
  );
 }

 const { callPrice, putPrice, callDelta, putDelta, gamma, thetaCall, thetaPut, vega, rhoCall, rhoPut, d1, d2, payoffData, isGammaWarning } = pipeline;

 return (
  <div className="h-full w-full overflow-y-auto custom-scrollbar antialiased" style={{ backgroundColor: '#0a0b0d' }}>
   <div className="max-w-7xl mx-auto px-4 sm:px-8 py-6 space-y-5">
    {/* HEADER */}
    <div className="flex items-center gap-4">
     {onBack && (
      <button onClick={onBack}
       className="flex items-center gap-1.5 px-3 py-2 rounded-none text-sm font-bold uppercase tracking-wider text-white/40 hover:text-cyan-400 transition-all"
       style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)' }}>
       <ArrowLeft size={14} /> Back
      </button>
     )}
     <div className="w-11 h-11 rounded-none flex items-center justify-center text-lg font-bold"
      style={{ background: '#0a0b0d', border: '1px solid rgba(255,255,255,0.1)' }}>
      BSM
     </div>
     <div>
      <h1 className="text-xl font-bold text-white tracking-tight">Black-Scholes-Merton (BSM) Derivatives Pricing & Risk Analytics Engine</h1>
      <p className="text-sm text-white/40">Closed-form European option pricing under log-normal assumptions with continuous-time hedging framework.</p>
     </div>
     <div className="ml-auto hidden sm:flex items-center gap-3">
      <span className="text-[10px] font-mono text-white/40">ENGINE LATENCY:</span>
      <span className="text-xs font-mono font-bold text-emerald-400">0.42ms</span>
     </div>
    </div>

    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 w-full max-w-full">
     {/* ─── PILLAR 1: GOVERNING EQUATION ─── */}
     <div className="lg:col-span-12 bg-[#0a0b0d] border border-white/5 rounded-none p-6 text-center">
      <div className="text-xs text-white/40 font-mono uppercase tracking-widest mb-4">Governing Equation — Geometric Brownian Motion & Closed-Form Risk-Neutral Pricing Framework</div>
      <div className="space-y-2">
       <div className="pb-2 border-b border-white/5">
        <p className="text-xs text-cyan-400 font-mono uppercase tracking-wider mb-2">Underlying Process — Geometric Brownian Motion (GBM)</p>
        <div className="flex items-center justify-center gap-1.5 flex-wrap text-base sm:text-lg leading-relaxed">
         <span className="font-mono text-white font-semibold">dS</span>
         <span className="text-sm font-mono text-white/40 align-sub">t</span>
         <span className="font-mono text-white font-semibold">= μ S</span>
         <span className="text-sm font-mono text-white/40 align-sub">t</span>
         <span className="font-mono text-white font-semibold">dt + σ S</span>
         <span className="text-sm font-mono text-white/40 align-sub">t</span>
         <span className="font-mono text-white font-semibold">dW</span>
         <span className="text-sm font-mono text-white/40 align-sub">t</span>
        </div>
       </div>
       <div className="pb-2 border-b border-white/5">
        <p className="text-xs text-cyan-400 font-mono uppercase tracking-wider mb-2">Risk-Neutral Pricing Formulas</p>
        <div className="flex items-center justify-center gap-1.5 flex-wrap text-base sm:text-lg leading-relaxed">
         <span className="font-mono text-white font-semibold">C = S · N(d</span>
         <span className="text-sm font-mono text-white/40 align-sub">1</span>
         <span className="font-mono text-white font-semibold">) − K · e</span>
         <span className="text-sm font-mono text-white/40 align-sub">−rT</span>
         <span className="font-mono text-white font-semibold">· N(d</span>
         <span className="text-sm font-mono text-white/40 align-sub">2</span>
         <span className="font-mono text-white font-semibold">)</span>
         <span className="font-mono text-white/40 mx-1">|</span>
         <span className="font-mono text-white font-semibold">P = K · e</span>
         <span className="text-sm font-mono text-white/40 align-sub">−rT</span>
         <span className="font-mono text-white font-semibold">· N(−d</span>
         <span className="text-sm font-mono text-white/40 align-sub">2</span>
         <span className="font-mono text-white font-semibold">) − S · N(−d</span>
         <span className="text-sm font-mono text-white/40 align-sub">1</span>
         <span className="font-mono text-white font-semibold">)</span>
        </div>
       </div>
       <div>
        <p className="text-xs text-white/40 font-mono uppercase tracking-wider mb-2">Statistical Distance Components</p>
        <div className="flex items-center justify-center gap-1.5 flex-wrap text-sm sm:text-base leading-relaxed">
         <span className="font-mono text-white font-semibold">d</span>
         <span className="text-xs font-mono text-white/40 align-sub">1</span>
         <span className="font-mono text-white font-semibold">= [ ln(S/K) + (r + σ²/2)T ] / (σ√T)</span>
         <span className="font-mono text-white/40 mx-2">|</span>
         <span className="font-mono text-white font-semibold">d</span>
         <span className="text-xs font-mono text-white/40 align-sub">2</span>
         <span className="font-mono text-white font-semibold">= d</span>
         <span className="text-xs font-mono text-white/40 align-sub">1</span>
         <span className="font-mono text-white font-semibold">− σ√T</span>
        </div>
       </div>
      </div>
      <div className="mt-3 flex items-center justify-center gap-2 sm:gap-4 text-xs text-white/40 font-mono leading-relaxed flex-wrap">
       <span>S: Active Spot Price</span>
       <span>K: Strike Price</span>
       <span>T: Time to Expiration (Annualized)</span>
       <span>r: Continuous Risk-Free Rate</span>
       <span>σ: Annualized Implied Volatility</span>
       <span>N(·): Standard Normal CDF</span>
      </div>
     </div>

     {/* ─── PILLAR 2: INPUT PARAMETERS (LEFT 4 COLUMNS) ─── */}
     <div className="lg:col-span-4 bg-[#0a0b0d] border border-white/5 rounded-none p-5 space-y-5">
      <div className="text-xs text-white font-semibold uppercase tracking-wider flex items-center gap-2">
       <TrendingUp size={14} className="text-cyan-400" />
       // PARAMETER_CONTROLS // INPUT_VECTORS
      </div>

      <div className="space-y-4">
        <SliderInput symbol="S" value={S} min={10000} max={200000} step={500}
         subtext="The baseline price vector used as the core variable for all Greek sensitivities."
         onChange={wrapOnChange('S', setS)} decimals={0} />

        <SliderInput symbol="K" value={K} min={10000} max={200000} step={500}
         subtext="The fixed execution target of the contract."
         onChange={wrapOnChange('K', setK)} decimals={0} />

        <SliderInput symbol="T" value={days} min={1} max={365} step={1}
         subtext="The lifespan remaining before the option contract's time value decays to zero."
         onChange={wrapOnChange('days', setDays)} decimals={0} suffix="d" />

        <SliderInput symbol="r" value={r} min={0} max={15} step={0.1}
         subtext="The annualized yield of government sovereign debt."
         onChange={wrapOnChange('r', setR)} decimals={1} suffix="%" />

        <SliderInput symbol="σ" value={sigma} min={5} max={150} step={0.5}
         subtext="The speed and dispersion scale of random price innovations."
         onChange={wrapOnChange('sigma', setSigma)} decimals={1} suffix="%" />
      </div>

      {/* ─── PILLAR 3: DETAILED OUTPUT MATRIX (CENTER 4 COLUMNS) ─── */}
      <div className="lg:col-span-4 space-y-5">
       <div className="bg-[#0a0b0d] border border-white/5 rounded-none p-5">
        <div className="flex items-center gap-2 mb-4">
         <span className="w-2 h-2 rounded-none bg-cyan-400" />
         <span className="text-[10px] font-mono text-white/40 uppercase tracking-wider">FAIR VALUE & RISK METRICS</span>
        </div>

        {/* Fair Value Hero Numbers */}
        <div className="grid grid-cols-2 gap-4 mb-4">
         <div className="border border-white/5 p-5 text-center">
          <div className="text-xs text-white/40 font-mono uppercase tracking-wider mb-2">CALL PRICE</div>
          <div className="text-3xl sm:text-4xl font-bold font-mono tracking-tight text-cyan-400">
           ${callPrice.toFixed(2)}
          </div>
         </div>
         <div className="border border-white/5 p-5 text-center">
          <div className="text-xs text-white/40 font-mono uppercase tracking-wider mb-2">PUT PRICE</div>
          <div className="text-3xl sm:text-4xl font-bold font-mono tracking-tight text-rose-400">
           ${putPrice.toFixed(2)}
          </div>
         </div>
        </div>

        {/* Greeks Matrix */}
        <div className="grid grid-cols-2 gap-2 mb-4">
         <div className="border border-white/5 p-3">
          <div className="text-[10px] text-white/40 font-mono uppercase tracking-wider">Δ Spot Sensitivity</div>
           <div className="text-lg font-bold font-mono mt-1 text-cyan-400">
            {contractTab === 'CALL' ? (callDelta >= 0 ? '+' : '') + callDelta.toFixed(4) : (putDelta >= 0 ? '+' : '') + putDelta.toFixed(4)}
          </div>
          <div className="text-[9px] text-white/20 font-mono mt-0.5">dc/dS</div>
         </div>
         <div className="border border-white/5 p-3">
          <div className="text-[10px] text-white/40 font-mono uppercase tracking-wider">Γ Acceleration</div>
           <div className="text-lg font-bold font-mono mt-1 text-cyan-400">
            {gamma >= 0 ? '+' : ''}{gamma.toFixed(4)}
          </div>
          <div className="text-[9px] text-white/20 font-mono mt-0.5">d²c/dS²</div>
         </div>
         <div className="border border-white/5 p-3">
          <div className="text-[10px] text-white/40 font-mono uppercase tracking-wider">θ Time Decay</div>
          <div className="text-lg font-bold font-mono mt-1 text-rose-400">
           {contractTab === 'CALL' ? (thetaCall >= 0 ? '+' : '') + thetaCall.toFixed(4) : (thetaPut >= 0 ? '+' : '') + thetaPut.toFixed(4)}
          </div>
          <div className="text-[9px] text-white/20 font-mono mt-0.5">dc/dt (daily)</div>
         </div>
         <div className="border border-white/5 p-3">
          <div className="text-[10px] text-white/40 font-mono uppercase tracking-wider">ν Volatility Delta</div>
           <div className="text-lg font-bold font-mono mt-1 text-cyan-400">
            {vega >= 0 ? '+' : ''}{vega.toFixed(4)}
          </div>
          <div className="text-[9px] text-white/20 font-mono mt-0.5">dc/dσ</div>
         </div>
        </div>

        {/* Gamma Warning */}
        {isGammaWarning && (
         <div className="border border-amber-500/40 p-3 mb-4 text-center" style={{ background: 'rgba(251,191,36,0.06)' }}>
          <span className="text-xs font-mono font-bold text-amber-400 uppercase tracking-widest">
           [ ASYMPTOTIC VOLATILITY CRUNCH // GAMMA INVERSION DETECTED ]
          </span>
         </div>
        )}


       </div>
      </div>

      {/* ─── PILLAR 4: LIVE OUTPUT ANIMATION (RIGHT 4 COLUMNS) ─── */}
      <div className="lg:col-span-4 bg-[#0a0b0d] border border-white/5 rounded-none p-5">
       <div className="flex items-center justify-between border-b border-white/5 pb-2 mb-3">
        <div>
         <h2 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2">
          <Activity size={14} className="text-cyan-400" />
          // REAL_TIME_LEDGER // LIVE_EXECUTION_STREAM
         </h2>
         <p className="text-[10px] font-mono text-white/40 uppercase tracking-widest">Option Payoff Profile & Premium Sensitivity Curve</p>
        </div>
       </div>
      </div>

      {/* Tabs */}
      <div className="flex rounded-none overflow-hidden border border-white/5 mb-3">
       {(['CALL', 'PUT'] as const).map((tab) => (
        <button
         key={tab}
         onClick={() => setContractTab(tab)}
         className={`flex-1 py-2 text-xs font-bold uppercase tracking-wider transition-all duration-200 ${
          contractTab === tab
           ? 'text-cyan-400'
           : 'text-white/40 hover:text-white'
         }`}
          style={contractTab === tab ? {
           background: 'rgba(255,255,255,0.08)',
           border: '1px solid rgba(255,255,255,0.2)',
          } : {
           background: 'rgba(255,255,255,0.03)',
           border: '1px solid rgba(255,255,255,0.06)',
          }}
        >
         Contract: {tab}
        </button>
       ))}
      </div>

      <div className="bg-[#0a0b0d] border border-white/5 rounded-none p-2">
       <p className="text-[10px] font-mono text-white/40 mb-1 text-center">
        {contractTab === 'CALL' ? 'Call' : 'Put'} Option Value — Intrinsic & Theoretical Premium
       </p>
       <div style={{ height: 220 }}>
        <ResponsiveContainer width="100%" height={220}>
         <LineChart data={payoffData} margin={{ top: 4, right: 6, bottom: 2, left: 0 }}>
          <CartesianGrid stroke="rgba(255,255,255,0.06)" strokeDasharray="3 3" />
          <XAxis dataKey="price" tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 8 }} axisLine={false}
           tickFormatter={(v: number) => `${(v / 1000).toFixed(0)}k`} />
          <YAxis hide={true} domain={['auto', 'auto']} />
          <Tooltip
           contentStyle={{ backgroundColor: '#0a0b0d', border: '1px solid rgba(255,255,255,0.1)', fontSize: '11px', padding: '6px 10px' }}
           labelStyle={{ fontWeight: 'bold', color: '#fff', fontSize: '11px' }}
           labelFormatter={(label: number) => `S = $${label.toFixed(0)}`}
           formatter={(value: number, name: string) => {
            const labels: Record<string, string> = { premium: 'Theoretical Premium', intrinsic: 'Intrinsic Value' };
            return [`$${value.toFixed(2)}`, labels[name] || name];
           }}
          />
          <Legend wrapperStyle={{ fontSize: '8px', paddingTop: '4px' }}
           formatter={(value: string) => {
            const labels: Record<string, string> = { premium: 'Theoretical Premium', intrinsic: 'Intrinsic Value' };
            return <span style={{ color: 'rgba(255,255,255,0.4)', fontSize: '9px' }}>{labels[value] || value}</span>;
           }} />
          {/* Intrinsic value */}
          <Line type="linear" dataKey="intrinsic" name="intrinsic" stroke="rgba(255,255,255,0.3)" strokeWidth={1.5}
           strokeDasharray="5 3" dot={false} connectNulls={true} />
          {/* Theoretical premium */}
          <Line type="monotone" dataKey="premium" name="premium" stroke="#06b6d4" strokeWidth={2.5}
           dot={false} connectNulls={true} />
          {/* Strike reference line */}
          <ReferenceLine x={S} stroke="#ffffff" strokeWidth={0.8} strokeDasharray="2 2"
           label={{ value: `S=$${(S / 1000).toFixed(0)}k`, position: 'top', fill: '#ffffff', fontSize: 8, fontFamily: 'monospace' }} />
          <ReferenceLine x={K} stroke="#f59e0b" strokeWidth={0.8} strokeDasharray="3 2"
           label={{ value: `K=$${(K / 1000).toFixed(0)}k`, position: 'bottom', fill: '#f59e0b', fontSize: 8, fontFamily: 'monospace' }} />
         </LineChart>
        </ResponsiveContainer>
       </div>
      </div>

      <div className="mt-2 text-xs font-mono text-white/40 bg-[#0a0b0d] p-3 rounded-none border border-white/5 leading-relaxed text-center">
       <span className="text-white/40 font-bold">Premium Dynamics:</span> The dashed slate line maps the intrinsic payoff at expiration (kinked at K). The neon curve traces the theoretical BSM premium across spot prices. Increasing σ warps the curve upward; decreasing T collapses it onto the intrinsic skeleton. The white vertical marker pinpoints the current spot price S.
      </div>
     </div>
    </div>
   </div>
  </div>
 );
};
