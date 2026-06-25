import React, { useState, useMemo, useRef } from 'react';
import { ArrowLeft, TrendingUp, Activity, Sigma, Zap, AlertTriangle } from 'lucide-react';
import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';

const { abs, exp, log, sqrt, pow, max, min, PI } = Math;

function normCDF(x: number): number {
 if (x < -8) return 0;
 if (x > 8) return 1;
 const a1 = 0.254829592; const a2 = -0.284496736; const a3 = 1.421413741;
 const a4 = -1.453152027; const a5 = 1.061405429; const p = 0.3275911;
 const sign = x < 0 ? -1 : 1; const ax = abs(x);
 const t = 1 / (1 + p * ax); const y = 1 - (((((a5 * t + a4) * t) + a3) * t + a2) * t + a1) * t * exp(-ax * ax / 2);
 return 0.5 * (1 + sign * y);
}

function normPDF(x: number): number {
 return exp(-0.5 * x * x) / sqrt(2 * PI);
}

function bsPrice(S: number, K: number, T: number, r_d: number, r_f: number, sigma: number, isCall: boolean): number {
 if (sigma <= 0 || T <= 0) return max(0, (isCall ? S - K * exp(-r_d * T) : K * exp(-r_d * T) - S));
 const d1 = (log(S / K) + (r_d - r_f + sigma * sigma / 2) * T) / (sigma * sqrt(T));
 const d2 = d1 - sigma * sqrt(T);
 if (isCall) return S * exp(-r_f * T) * normCDF(d1) - K * exp(-r_d * T) * normCDF(d2);
 return K * exp(-r_d * T) * normCDF(-d2) - S * exp(-r_f * T) * normCDF(-d1);
}

function bsVega(S: number, K: number, T: number, r_d: number, r_f: number, sigma: number): number {
 if (sigma <= 0 || T <= 0) return 0;
 const d1 = (log(S / K) + (r_d - r_f + sigma * sigma / 2) * T) / (sigma * sqrt(T));
 return S * exp(-r_f * T) * sqrt(T) * normPDF(d1);
}

function bsVanna(S: number, K: number, T: number, r_d: number, r_f: number, sigma: number): number {
 if (sigma <= 0 || T <= 0) return 0;
 const d1 = (log(S / K) + (r_d - r_f + sigma * sigma / 2) * T) / (sigma * sqrt(T));
 const d2 = d1 - sigma * sqrt(T);
 return -exp(-r_f * T) * normPDF(d1) * d2 / sigma;
}

function bsVolga(S: number, K: number, T: number, r_d: number, r_f: number, sigma: number): number {
 if (sigma <= 0 || T <= 0) return 0;
 const d1 = (log(S / K) + (r_d - r_f + sigma * sigma / 2) * T) / (sigma * sqrt(T));
 const d2 = d1 - sigma * sqrt(T);
 return bsVega(S, K, T, r_d, r_f, sigma) * d1 * d2 / sigma;
}

function strikeFromDelta(S: number, T: number, r_d: number, r_f: number, sigma: number, delta: number, isCall: boolean): number {
 if (abs(delta) < 0.001) return isCall ? S * 3 : S * 0.3;
 const targetDelta = isCall ? delta * exp(r_f * T) : -delta * exp(r_f * T);
 let low = S * 0.1; let high = S * 3.0;
 for (let i = 0; i < 50; i++) {
  const mid = (low + high) / 2;
  const d1 = (log(S / mid) + (r_d - r_f + sigma * sigma / 2) * T) / (sigma * sqrt(T));
  const cdf = normCDF(isCall ? d1 : -d1);
  const val = isCall ? cdf : cdf;
  if (val > targetDelta) high = mid; else low = mid;
 }
 return (low + high) / 2;
}

function invert3x3(m: number[][]): number[][] | null {
 const a = m[0][0]; const b = m[0][1]; const c = m[0][2];
 const d = m[1][0]; const e = m[1][1]; const f = m[1][2];
 const g = m[2][0]; const h = m[2][1]; const i = m[2][2];
 const det = a * (e * i - f * h) - b * (d * i - f * g) + c * (d * h - e * g);
 if (abs(det) < 1e-20) return null;
 const invDet = 1 / det;
 return [
  [(e * i - f * h) * invDet, (c * h - b * i) * invDet, (b * f - c * e) * invDet],
  [(f * g - d * i) * invDet, (a * i - c * g) * invDet, (c * d - a * f) * invDet],
  [(d * h - e * g) * invDet, (b * g - a * h) * invDet, (a * e - b * d) * invDet],
 ];
}

function computeVannaVolga(
 S0: number, K: number, T: number, r_d: number, r_f: number,
 sigmaATM: number, RR25: number, BF25: number
): {
 cBS: number; cVV: number; vannaAdjust: number; volgaAdjust: number;
 isCompliant: boolean; smileData: { strike: number; iv: number }[];
} {
 const sigma25C = sigmaATM + BF25 + RR25 / 2;
 const sigma25P = sigmaATM + BF25 - RR25 / 2;

 const K_25C = strikeFromDelta(S0, T, r_d, r_f, sigma25C, 0.25, true);
 const K_25P = strikeFromDelta(S0, T, r_d, r_f, sigma25P, -0.25, false);

 const instStrikes = [S0, K_25P, K_25C];
 const instSigmas = [sigmaATM, sigma25P, sigma25C];

 const greeks: number[][] = [];
 for (let i = 0; i < 3; i++) {
  const Sk = instStrikes[i]; const sg = instSigmas[i];
  greeks.push([
   bsVega(S0, Sk, T, r_d, r_f, sg),
   bsVanna(S0, Sk, T, r_d, r_f, sg),
   bsVolga(S0, Sk, T, r_d, r_f, sg),
  ]);
 }

 const matrix = [
  [greeks[0][0], greeks[1][0], greeks[2][0]],
  [greeks[0][1], greeks[1][1], greeks[2][1]],
  [greeks[0][2], greeks[1][2], greeks[2][2]],
 ];

 const targetGreeks = [
  bsVega(S0, K, T, r_d, r_f, sigmaATM),
  bsVanna(S0, K, T, r_d, r_f, sigmaATM),
  bsVolga(S0, K, T, r_d, r_f, sigmaATM),
 ];

 const inv = invert3x3(matrix);
 let w_ATM = 0, w_25P = 0, w_25C = 0;

 if (inv) {
  w_ATM = inv[0][0] * targetGreeks[0] + inv[0][1] * targetGreeks[1] + inv[0][2] * targetGreeks[2];
  w_25P = inv[1][0] * targetGreeks[0] + inv[1][1] * targetGreeks[1] + inv[1][2] * targetGreeks[2];
  w_25C = inv[2][0] * targetGreeks[0] + inv[2][1] * targetGreeks[1] + inv[2][2] * targetGreeks[2];
 }

 const cBS = bsPrice(S0, K, T, r_d, r_f, sigmaATM, K >= S0);
 const oATM_mkt = bsPrice(S0, S0, T, r_d, r_f, sigmaATM, true);
 const oATM_BS = bsPrice(S0, S0, T, r_d, r_f, sigmaATM, true);
 const o25P_mkt = bsPrice(S0, K_25P, T, r_d, r_f, sigma25P, false);
 const o25P_BS = bsPrice(S0, K_25P, T, r_d, r_f, sigmaATM, false);
 const o25C_mkt = bsPrice(S0, K_25C, T, r_d, r_f, sigma25C, true);
 const o25C_BS = bsPrice(S0, K_25C, T, r_d, r_f, sigmaATM, true);

 let cVV = cBS + w_ATM * (oATM_mkt - oATM_BS) + w_25P * (o25P_mkt - o25P_BS) + w_25C * (o25C_mkt - o25C_BS);

 const lowerBound = max(0, S0 - K * exp(-r_d * T));
 const upperBound = S0;
 let isCompliant = true;

 if (cVV < lowerBound || cVV > upperBound) {
  isCompliant = false;
  cVV = max(lowerBound, min(upperBound, cVV));
 }

 const vannaAdjust = w_25P * (o25P_mkt - o25P_BS) + w_25C * (o25C_mkt - o25C_BS);
 const volgaAdjust = w_ATM * (oATM_mkt - oATM_BS);

 const numPoints = 40; const minK = S0 * 0.6; const maxK = S0 * 1.4;
 const smileData: { strike: number; iv: number }[] = [];
 for (let i = 0; i <= numPoints; i++) {
  const s = minK + (maxK - minK) * i / numPoints;
  const s25C = sigma25C; const s25P = sigma25P;
  const logS = log(s / S0);
  const a_coef = (s25C + s25P - 2 * sigmaATM) / (2 * log(K_25C / S0) * log(K_25C / S0));
  const b_coef = (s25C - s25P) / (2 * log(K_25C / S0));
  const iv = sigmaATM + b_coef * logS + a_coef * logS * logS;
  smileData.push({ strike: Math.round(s * 100) / 100, iv: Math.round(iv * 10000) / 100 });
 }

 return { cBS, cVV, vannaAdjust, volgaAdjust, isCompliant, smileData };
}

const LINE_COLORS = ['#10b981', '#06b6d4', '#8b5cf6', '#f43f5e'];

const SliderInput: React.FC<{
 label: string; symbol: string; value: number; min: number; max: number; step: number;
 decimals?: number; suffix?: string; onChange: (v: number) => void; accentColor?: string; desc?: string;
}> = ({ label, symbol, value, min, max, step, decimals = 3, suffix = '', onChange, accentColor = '#10b981', desc }) => {
 const pct = ((value - min) / (max - min)) * 100;
 const displayVal = decimals === 0 ? value.toString() : value.toFixed(decimals);
 return (
  <div className="space-y-1">
   <div className="flex items-center justify-between">
    <span className="text-base font-semibold tracking-wide text-white/40 font-mono">{symbol}</span>
    <span className="text-sm text-white font-bold font-mono">{displayVal}{suffix}</span>
   </div>
   {desc && <p className="text-[10px] text-white/40 font-mono leading-tight">{desc}</p>}
   <div className="flex items-center gap-3">
    <input type="range" min={min} max={max} step={step} value={value}
     onChange={e => onChange(parseFloat(e.target.value))}
     className="flex-1 h-1.5 appearance-none rounded-none cursor-pointer"
     style={{
      background: 'linear-gradient(to right, ' + accentColor + ' ' + pct + '%, rgba(255,255,255,0.06) ' + pct + '%)',
      outline: 'none',
     }}
    />
    <input type="text" value={displayVal}
     onChange={e => {
      const v = parseFloat(e.target.value);
      if (!isNaN(v) && v >= min && v <= max) onChange(v);
     }}
     className="w-16 bg-[#0a0b0d] border border-white/5 rounded-none text-sm font-mono text-right px-2 py-1.5 outline-none focus:border-emerald-400/30 transition-colors"
     style={{ color: accentColor }}
    />
   </div>
   <style>{'input[type=range]::-webkit-slider-thumb { -webkit-appearance: none; width: 14px; height: 14px; border-radius: 0%; background: ' + accentColor + '; cursor: pointer; border: 2px solid #0a0b0d; } input[type=range]::-moz-range-thumb { width: 14px; height: 14px; border-radius: 0%; background: ' + accentColor + '; cursor: pointer; border: 2px solid #0a0b0d; }'}</style>
  </div>
 );
};

const MetricBlock: React.FC<{ label: string; value: string; color?: string; sub?: string }> = ({ label, value, color = '#10b981', sub }) => (
 <div className="bg-[#0a0b0d] border border-white/5 rounded-none p-4 text-center">
  <p className="text-xs text-white/40 font-mono uppercase tracking-wider mb-1">{label}</p>
  <p className="text-2xl font-extrabold font-mono tracking-tight" style={{ color, textShadow: '0 0 20px ' + color + '33' }}>
   {value}
  </p>
  {sub && <p className="text-[10px] text-white/40 font-mono mt-1">{sub}</p>}
 </div>
);

export const VannaVolgaWorkspace: React.FC<{ onBack?: () => void }> = ({ onBack }) => {
 const [S0, setS0] = useState(100);
 const [K, setK] = useState(100);
 const [T, setT] = useState(0.50);
 const [r_d, setR_d] = useState(0.045);
 const [r_f, setR_f] = useState(0.01);
 const [sigmaATM, setSigmaATM] = useState(0.20);
 const [RR25, setRR25] = useState(-0.03);
 const [BF25, setBF25] = useState(0.01);

 const startTimeRef = useRef<number>(0);
 const [latencyMs, setLatencyMs] = useState(0);

 const pipeline = useMemo(() => {
  startTimeRef.current = performance.now();
  const result = computeVannaVolga(S0, K, T, r_d, r_f, sigmaATM, RR25, BF25);
  const elapsed = performance.now() - startTimeRef.current;
  setLatencyMs(Math.round(elapsed * 100) / 100);
  return result;
 }, [S0, K, T, r_d, r_f, sigmaATM, RR25, BF25]);

 const { cBS, cVV, vannaAdjust, volgaAdjust, isCompliant, smileData } = pipeline;
 const correctionSpread = cVV - cBS;

 return (
  <div className="h-full w-full overflow-y-auto custom-scrollbar antialiased" style={{ backgroundColor: '#0a0b0d' }}>
   <div className="max-w-7xl mx-auto px-4 sm:px-8 py-6 space-y-5">
    <div className="flex items-center gap-4 flex-wrap">
     {onBack && (
      <button onClick={onBack}
       className="flex items-center gap-1.5 px-3 py-2 rounded-none text-sm font-bold uppercase tracking-wider text-white/40 hover:text-cyan-400 transition-all"
       style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)' }}>
       <ArrowLeft size={14} /> Back
      </button>
     )}
     <div className="w-11 h-11 rounded-none flex items-center justify-center text-lg font-bold"
      style={{ background: '#0a0b0d', border: '1px solid rgba(255,255,255,0.1)', color: '#10b981' }}>
      V
     </div>
     <div>
      <h1 className="text-xl font-bold text-white tracking-tight flex items-center gap-2 flex-wrap">
       Vanna-Volga Correction Model
       <span className="text-xs bg-[#0a0b0d] border border-white/5 text-white/40 px-1.5 py-0.5 rounded-none uppercase tracking-widest font-mono" style={{ color: '#10b981', borderColor: 'rgba(222,255,154,0.15)' }}>
        3x3 SYSTEM
       </span>
      </h1>
      <p className="text-sm text-white/40">Second-order Greek correction engine adjusting BS prices via market smile quotes (ATM / RR / BF)</p>
     </div>
     <div className="ml-auto hidden sm:flex items-center gap-3">
      <div className="w-1.5 h-1.5 rounded-none bg-emerald-400" style={{}} />
      <span className="text-[10px] font-mono text-white/40">ENGINE LATENCY:</span>
      <span className="text-xs font-mono font-bold text-cyan-400">{latencyMs.toFixed(2)}ms</span>
     </div>
    </div>

    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 w-full max-w-full">
     <div className="lg:col-span-12 bg-[#0a0b0d] border border-white/5 rounded-none p-6 text-center">
      <div className="text-xs text-white/40 font-mono uppercase tracking-widest mb-4">
       Governing Equations - Vanna-Volga Second-Order Greek Correction System
      </div>
      <div className="space-y-2">
       <div className="pb-2 border-b border-white/5">
        <p className="text-xs text-cyan-400 font-mono uppercase tracking-wider mb-2">Linear Weight Allocation System (3x3 Matrix Inversion)</p>
        <div className="flex items-center justify-center gap-1.5 flex-wrap text-sm sm:text-base leading-relaxed font-mono">
         <span className="text-white font-semibold">[ Vega</span>
         <span className="text-sm text-white/40 align-sub">ATM</span>
         <span className="text-white font-semibold"> Vega</span>
         <span className="text-sm text-white/40 align-sub">25P</span>
         <span className="text-white font-semibold"> Vega</span>
         <span className="text-sm text-white/40 align-sub">25C</span>
         <span className="text-white font-semibold"> ] [ w</span>
         <span className="text-sm text-white/40 align-sub">ATM</span>
         <span className="text-white font-semibold"> ]  [ Vega</span>
         <span className="text-sm text-white/40 align-sub">X</span>
         <span className="text-white font-semibold"> ]</span>
        </div>
        <div className="flex items-center justify-center gap-1.5 flex-wrap text-sm sm:text-base leading-relaxed font-mono">
         <span className="text-white font-semibold">[ Vanna</span>
         <span className="text-sm text-white/40 align-sub">ATM</span>
         <span className="text-white font-semibold"> Vanna</span>
         <span className="text-sm text-white/40 align-sub">25P</span>
         <span className="text-white font-semibold"> Vanna</span>
         <span className="text-sm text-white/40 align-sub">25C</span>
         <span className="text-white font-semibold"> ] [ w</span>
         <span className="text-sm text-white/40 align-sub">25P</span>
         <span className="text-white font-semibold"> ] = [ Vanna</span>
         <span className="text-sm text-white/40 align-sub">X</span>
         <span className="text-white font-semibold"> ]</span>
        </div>
        <div className="flex items-center justify-center gap-1.5 flex-wrap text-sm sm:text-base leading-relaxed font-mono">
         <span className="text-white font-semibold">[ Volga</span>
         <span className="text-sm text-white/40 align-sub">ATM</span>
         <span className="text-white font-semibold"> Volga</span>
         <span className="text-sm text-white/40 align-sub">25P</span>
         <span className="text-white font-semibold"> Volga</span>
         <span className="text-sm text-white/40 align-sub">25C</span>
         <span className="text-white font-semibold"> ] [ w</span>
         <span className="text-sm text-white/40 align-sub">25C</span>
         <span className="text-white font-semibold"> ]  [ Volga</span>
         <span className="text-sm text-white/40 align-sub">X</span>
         <span className="text-white font-semibold"> ]</span>
        </div>
       </div>
       <div>
        <p className="text-xs text-cyan-400 font-mono uppercase tracking-wider mb-2">Final Premium Overlay Correction</p>
        <div className="flex items-center justify-center gap-1.5 flex-wrap text-sm sm:text-base leading-relaxed font-mono">
         <span className="text-white font-semibold">C</span>
         <span className="text-xs text-white/40 align-sub">VV</span>
         <span className="text-white font-semibold">(X) = C</span>
         <span className="text-xs text-white/40 align-sub">BS</span>
         <span className="text-white font-semibold">(X) + w</span>
         <span className="text-sm text-white/40 align-sub">ATM</span>
         <span className="text-white font-semibold">(O</span>
         <span className="text-xs text-white/40 align-sub">ATM</span>
         <span className="text-xs text-white/40 align-sub" style={{ verticalAlign: 'super' }}>mkt</span>
         <span className="text-white font-semibold"> - O</span>
         <span className="text-xs text-white/40 align-sub">ATM</span>
         <span className="text-xs text-white/40 align-sub" style={{ verticalAlign: 'super' }}>BS</span>
         <span className="text-white font-semibold">) + w</span>
         <span className="text-sm text-white/40 align-sub">25P</span>
         <span className="text-white font-semibold">(O</span>
         <span className="text-xs text-white/40 align-sub">25P</span>
         <span className="text-xs text-white/40 align-sub" style={{ verticalAlign: 'super' }}>mkt</span>
         <span className="text-white font-semibold"> - O</span>
         <span className="text-xs text-white/40 align-sub">25P</span>
         <span className="text-xs text-white/40 align-sub" style={{ verticalAlign: 'super' }}>BS</span>
         <span className="text-white font-semibold">) + w</span>
         <span className="text-sm text-white/40 align-sub">25C</span>
         <span className="text-white font-semibold">(O</span>
         <span className="text-xs text-white/40 align-sub">25C</span>
         <span className="text-xs text-white/40 align-sub" style={{ verticalAlign: 'super' }}>mkt</span>
         <span className="text-white font-semibold"> - O</span>
         <span className="text-xs text-white/40 align-sub">25C</span>
         <span className="text-xs text-white/40 align-sub" style={{ verticalAlign: 'super' }}>BS</span>
         <span className="text-white font-semibold">)</span>
        </div>
       </div>
      </div>
      <div className="mt-3 flex items-center justify-center gap-2 sm:gap-4 text-xs text-white/40 font-mono leading-relaxed flex-wrap">
       <span>Vega = dC/dsigma</span>
       <span>Vanna = d2C/(dS dsigma)</span>
       <span>Volga = d2C/dsigma2</span>
       <span>RR = sigma_25C - sigma_25P</span>
       <span>BF = (sigma_25C + sigma_25P)/2 - sigma_ATM</span>
      </div>
     </div>

     <div className="lg:col-span-4 bg-[#0a0b0d] border border-white/5 rounded-none p-5 space-y-4">
      <div className="text-xs text-white font-semibold uppercase tracking-wider flex items-center gap-2">
       <TrendingUp size={14} className="text-cyan-400" />
       Market & Surface Quotes
      </div>

      <div className="pb-2 border-b border-white/5">
       <p className="text-[10px] text-white/40 font-bold uppercase tracking-wider font-mono mb-2">Core Contract Metrics</p>
       <div className="space-y-2">
        <SliderInput label="Spot Price" symbol="S_0" value={S0} min={50} max={200} step={1} decimals={2} onChange={setS0} accentColor="#3b82f6" desc="Current underlying asset price" />
        <SliderInput label="Strike Price" symbol="K" value={K} min={50} max={200} step={1} decimals={2} onChange={setK} accentColor="#f59e0b" desc="Target option strike price" />
        <SliderInput label="Time to Expiry" symbol="T_yrs" value={T} min={0.1} max={2.0} step={0.05} decimals={2} suffix="yr" onChange={setT} accentColor="#10b981" desc="Annualized time to expiration" />
        <SliderInput label="Domestic Rate" symbol="r_d" value={r_d} min={0} max={0.12} step={0.001} decimals={3} onChange={setR_d} accentColor="#10b981" desc="Domestic risk-free rate" />
        <SliderInput label="Foreign Rate / Div" symbol="r_f" value={r_f} min={0} max={0.12} step={0.001} decimals={3} onChange={setR_f} accentColor="#8b5cf6" desc="Foreign risk-free rate or dividend yield" />
       </div>
      </div>

      <div>
       <p className="text-[10px] text-white/40 font-bold uppercase tracking-wider font-mono mb-2">Volatility Surface Quotes</p>
       <div className="space-y-2">
        <SliderInput label="ATM Vol" symbol="sigma_ATM" value={sigmaATM} min={0.05} max={0.80} step={0.01} decimals={3} onChange={setSigmaATM} accentColor="#f43f5e" desc="At-the-money implied volatility anchor" />
        <SliderInput label="25-Delta RR" symbol="RR_25" value={RR25} min={-0.10} max={0.10} step={0.001} decimals={3} onChange={setRR25} accentColor="#06b6d4" desc="Risk reversal - controls asymmetry / directional skew" />
        <SliderInput label="25-Delta BF" symbol="BF_25" value={BF25} min={0} max={0.05} step={0.001} decimals={3} onChange={setBF25} accentColor="#ec4899" desc="Butterfly - controls curvature / kurtosis smile amplitude" />
       </div>
      </div>
     </div>

     <div className="lg:col-span-4 space-y-5">
      <MetricBlock label="VANNA-VOLGA CORRECTED PREMIUM (C_VV)" value={'$' + cVV.toFixed(2)} color="#10b981"
       sub={'BS Base: $' + cBS.toFixed(2) + ' | Spread: ' + (correctionSpread >= 0 ? '+' : '') + correctionSpread.toFixed(4)} />

      <div className={'bg-[#0a0b0d] border rounded-none p-3 text-center ' + (isCompliant ? 'border-emerald-500/30' : 'border-rose-500/40')}>
       <div className="flex items-center justify-center gap-2">
        <Sigma size={14} className={isCompliant ? 'text-emerald-400' : 'text-amber-400'} />
        <span className={'text-xs font-mono font-bold uppercase tracking-wider ' + (isCompliant ? 'text-emerald-400' : 'text-amber-400')}>
         [{isCompliant ? 'ARBITRAGE STATUS: COMPLIANT (STABLE)' : 'ARBITRAGE DEFICIT // BOUNDARY BREACH // CORRECTION AUTOMATICALLY DAMPENED'}]
        </span>
       </div>
      </div>

      <div className="bg-[#0a0b0d] border border-white/5 rounded-none p-5">
       <h3 className="text-xs text-white font-semibold uppercase tracking-wider mb-3 flex items-center gap-2">
        <Activity size={12} className="text-cyan-400" />
        Hedging Cost Decomposition
       </h3>
       <div className="grid grid-cols-2 gap-2">
        <div className="border border-white/5 rounded-none bg-[#0a0b0d] p-3">
         <p className="text-[10px] font-mono text-white/40 uppercase tracking-wider">Skew / Vanna Adjustment</p>
         <p className="text-lg font-extrabold font-mono text-cyan-400">{(vannaAdjust).toFixed(4)}</p>
         <p className="text-[8px] font-mono text-white/40 mt-0.5">RR-driven asymmetry correction</p>
        </div>
        <div className="border border-white/5 rounded-none bg-[#0a0b0d] p-3">
         <p className="text-[10px] font-mono text-white/40 uppercase tracking-wider">Kurtosis / Volga Adjustment</p>
         <p className="text-lg font-extrabold font-mono text-cyan-400">{(volgaAdjust).toFixed(4)}</p>
         <p className="text-[8px] font-mono text-white/40 mt-0.5">BF-driven curvature correction</p>
        </div>
       </div>
      </div>

      <div className="flex items-center justify-between pt-2 border-t border-white/5">
       <div className="flex items-center gap-1.5">
        <Zap size={10} className="text-cyan-400" />
        <span className="text-xs font-mono font-semibold text-cyan-400 uppercase tracking-wider">INFERENCE SPEED</span>
       </div>
       <span className="text-xs font-mono text-white/40">{latencyMs.toFixed(2)} ms</span>
      </div>
     </div>

     <div className="lg:col-span-4 bg-[#0a0b0d] border border-white/5 rounded-none p-5">
      <div className="flex items-center justify-between border-b border-white/5 pb-2 mb-3">
       <div>
        <h2 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2">
         <Activity size={14} className="text-cyan-400" />
         // REAL_TIME_LEDGER // LIVE_EXECUTION_STREAM
        </h2>
        <p className="text-[10px] font-mono text-white/40 uppercase tracking-widest">Volatility Smile Interpolation - Implied Volatility by Strike</p>
       </div>
      </div>

      <div className="bg-[#0a0b0d] border border-white/5 rounded-none p-2">
       <p className="text-[10px] font-mono text-white/40 mb-1 text-center">
        Vanna-Volga Smile - Implied Volatility Surface by Strike
       </p>
       <div style={{ height: 260 }}>
        <ResponsiveContainer width="100%" height={260}>
         <LineChart data={smileData} margin={{ top: 4, right: 6, bottom: 2, left: 0 }}>
          <CartesianGrid stroke="#1e293b" opacity={0.2} strokeDasharray="3 3" />
          <XAxis dataKey="strike" tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 8 }} axisLine={false}
           tickFormatter={(v: number) => '$' + v.toFixed(0)} />
          <YAxis hide={true} domain={['auto', 'auto']} />
          <Tooltip
           contentStyle={{ backgroundColor: '#090d16', borderColor: 'rgba(255,255,255,0.2)', borderRadius: '0px', fontSize: '11px', padding: '6px 10px' }}
           labelStyle={{ fontWeight: 'bold', color: '#fff', fontSize: '11px' }}
           labelFormatter={(label: number) => 'Strike = $' + label.toFixed(2)}
           formatter={(value: number) => [value.toFixed(2) + '%', 'Implied Vol']}
          />
          <Line type="monotone" dataKey="iv" stroke="#10b981" strokeWidth={2.5} dot={false} isAnimationActive={false} />
          <Line type="monotone" dataKey="dummy" stroke="transparent" dot={false} />
         </LineChart>
        </ResponsiveContainer>
       </div>
      </div>

      <div className="mt-2 text-xs font-mono text-white/40 bg-[#0a0b0d] p-3 rounded-none border border-white/5 leading-relaxed text-center">
       <span className="text-white/40 font-bold">Interactive Physics:</span> Adjusting RR_25 negative twists the smile, driving OTM Puts up and flattening Calls. Expanding BF_25 stretches the wings symmetrically into a deep U-shaped smile, showcasing immediate tail-risk expansion.
      </div>
     </div>
    </div>
   </div>
  </div>
 );
};
