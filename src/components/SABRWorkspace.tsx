import React, { useState, useMemo, useRef } from 'react';
import { ArrowLeft, TrendingUp, Zap, Activity, ShieldAlert, Sigma } from 'lucide-react';
import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip, Legend, CartesianGrid, ReferenceLine, Area, ComposedChart } from 'recharts';

const { abs, exp, log, sqrt, pow, PI, max, min } = Math;

function sabrATMVol(F: number, T: number, alpha: number, beta: number, nu: number, rho: number): number {
 if (F <= 0 || alpha <= 0) return 0;
 const F_pow = pow(F, 1 - beta);
 const term1 = ((1 - beta) * (1 - beta) / 24) * (alpha * alpha / (F * F) ** (1 - beta));
 const term2 = 0.25 * rho * beta * nu * alpha / F_pow;
 const term3 = ((2 - 3 * rho * rho) / 24) * nu * nu;
 return (alpha / F_pow) * (1 + (term1 + term2 + term3) * T);
}

function sabrSmileVol(
 K: number, F: number, T: number, alpha: number, beta: number, nu: number, rho: number
): number {
 if (K <= 0 || F <= 0 || alpha <= 0 || T <= 0) return 0;

 const absDiff = abs(F - K);
 if (absDiff < 1e-10) {
  return sabrATMVol(F, T, alpha, beta, nu, rho);
 }

 const logFK = log(F / K);
 const FK_prod = sqrt(F * K);
 const FK_pow = pow(FK_prod, 1 - beta);

 let zeta: number;
 try {
  zeta = (nu / alpha) * pow(FK_prod, 1 - beta) * logFK;
 } catch {
  zeta = (nu / alpha) * 1e-10;
 }

 const one_minus_rho = 1 - rho;
 const safe_rho_term = one_minus_rho > 1e-12 ? one_minus_rho : 1e-12;

 let x_zeta: number;
 const disc = sqrt(max(0, 1 - 2 * rho * zeta + zeta * zeta));
 const num = disc + zeta - rho;
 const safe_num = num > 1e-12 ? num : 1e-12;
 x_zeta = log(safe_num / safe_rho_term);

 const zeta_over_x = abs(x_zeta) > 1e-12 ? zeta / x_zeta : 1.0;

 const logFK2 = logFK * logFK;
 const denom1 = 1 + ((1 - beta) * (1 - beta) / 24) * logFK2;
 const denom2 = ((1 - beta) ** 4 / 1920) * logFK2 * logFK2;
 const denom = FK_pow * (denom1 + denom2);

 const FK_1mb = pow(FK_prod, 1 - beta);
 const corr1 = ((1 - beta) * (1 - beta) / 24) * (alpha * alpha / (FK_1mb * FK_1mb));
 const corr2 = 0.25 * rho * beta * nu * alpha / FK_1mb;
 const corr3 = ((2 - 3 * rho * rho) / 24) * nu * nu;
 const timeCorr = 1 + (corr1 + corr2 + corr3) * T;

 if (denom < 1e-12 || timeCorr < 0) return sabrATMVol(F, T, alpha, beta, nu, rho);

 return max(0, (alpha / denom) * zeta_over_x * timeCorr);
}

function computeSmileData(
 F: number, T: number, alpha: number, beta: number, nu: number, rho: number
): { strike: number; iv: number; atm: number }[] {
 const N = 50;
 const minK = F * 0.5;
 const maxK = F * 1.5;
 const step = (maxK - minK) / N;
 const atm = sabrATMVol(F, T, alpha, beta, nu, rho);
 const data: { strike: number; iv: number; atm: number }[] = [];
 for (let i = 0; i <= N; i++) {
  const K = minK + i * step;
  const iv = sabrSmileVol(K, F, T, alpha, beta, nu, rho);
  data.push({
   strike: Math.round(K * 100) / 100,
   iv: Math.round(iv * 10000) / 100,
   atm: Math.round(atm * 10000) / 100,
  });
 }
 return data;
}

const SliderInput: React.FC<{
 label: string; symbol: string; value: number; min: number; max: number; step: number;
 decimals?: number; suffix?: string; onChange: (v: number) => void; desc?: string;
}> = ({ label, symbol, value, min, max, step, decimals = 2, suffix = '', onChange, desc }) => {
 const displayVal = decimals > 0 ? value.toFixed(decimals) : Math.round(value).toString();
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
   {desc && <div className="font-mono text-[10px] text-white/40 leading-relaxed">{desc}</div>}
   <style>{`
    input[type=range]::-webkit-slider-thumb { -webkit-appearance: none; width: 10px; height: 10px; background: rgba(255,255,255,0.5); cursor: pointer; border: none; }
    input[type=range]::-moz-range-thumb { width: 10px; height: 10px; background: rgba(255,255,255,0.5); cursor: pointer; border: none; }
    input[type=range] { -webkit-appearance: none; appearance: none; }
   `}</style>
  </div>
 );
};

const MetricBlock: React.FC<{ label: string; value: string; color?: string; sub?: string }> = ({ label, value, color = '#10b981', sub }) => (
 <div className="bg-[#0a0b0d] border border-white/5 rounded-none p-4 text-center">
  <p className="text-xs text-white/40 font-mono uppercase tracking-wider mb-1">{label}</p>
  <p className="text-2xl font-extrabold font-mono tracking-tight" style={{ color, textShadow: `0 0 20px ${color}33` }}>
   {value}
  </p>
  {sub && <p className="text-[10px] text-white/40 font-mono mt-1">{sub}</p>}
 </div>
);

export const SABRWorkspace: React.FC<{ onBack?: () => void }> = ({ onBack }) => {
 const [F, setF] = useState(100);
 const [T, setT] = useState(1.0);
 const [alpha, setAlpha] = useState(0.250);
 const [beta, setBeta] = useState(0.500);
 const [nu, setNu] = useState(0.300);
 const [rho, setRho] = useState(-0.30);

 const startTimeRef = useRef<number>(0);
 const [latencyMs, setLatencyMs] = useState(0);

 const betaLabel = useMemo(() => {
  if (beta < 0.01) return 'Normal (Bachelier)';
  if (beta > 0.99) return 'Lognormal (Black)';
  return `CEV (Î²=${beta.toFixed(2)})`;
 }, [beta]);

 const pipeline = useMemo(() => {
  startTimeRef.current = performance.now();

  const atmVol = sabrATMVol(F, T, alpha, beta, nu, rho);
  const smileData = computeSmileData(F, T, alpha, beta, nu, rho);

  const backboneSlope = (1 - beta) * atmVol / F;
  const convexityIntensity = nu * nu / (12 * (1 + abs(rho)));

  const isStable = alpha > 0.01 && nu < 1.5 && abs(rho) < 0.98;
  const statusText = isStable ? 'PARAMETRIC SURFACE STATUS: STABLE' : 'CALIBRATION LIMIT WARNING // EXTREME TAIL INVERSION';

  const k_atm_idx = Math.round(smileData.length / 2);
  const leftWing = smileData[Math.floor(smileData.length * 0.15)]?.iv || 0;
  const rightWing = smileData[Math.ceil(smileData.length * 0.85)]?.iv || 0;
  const smileSkew = rightWing - leftWing;

  const elapsed = performance.now() - startTimeRef.current;
  setLatencyMs(Math.round(elapsed * 100) / 100);

  return { atmVol, smileData, smileSkew, backboneSlope, convexityIntensity, isStable, statusText, betaLabel };
 }, [F, T, alpha, beta, nu, rho]);

 const { atmVol, smileData, smileSkew, backboneSlope, convexityIntensity, isStable, statusText } = pipeline;

 const atmDisplay = atmVol > 0 ? `${(atmVol * 100).toFixed(2)}%` : 'N/A';

  return (
   <div className="min-h-screen" style={{ backgroundColor: '#0a0b0d' }}>
    <div className="max-w-7xl mx-auto px-4 sm:px-8 py-6 space-y-6">
     <div className="border border-white/5 p-4 flex items-center gap-4">
      {onBack && <button onClick={onBack} className="flex items-center gap-1.5 px-3 py-2 rounded-none text-sm font-bold uppercase tracking-wider text-white/40 hover:text-cyan-400 transition-all" style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)' }}><ArrowLeft size={14} /> Back</button>}
      <div className="border border-white/10 p-2 flex items-center justify-center text-cyan-400"><TrendingUp size={20} /></div>
      <h1 className="font-mono text-sm font-bold text-white uppercase tracking-widest">SABR Stochastic Volatility Model</h1>
     </div>

     <div className="border border-white/5 p-4 text-center">
      <div className="font-mono text-[10px] text-white/40 uppercase tracking-widest mb-3">Governing Equations â€” SABR Stochastic Volatility Coupled SDE System</div>
      <div className="space-y-2">
       <div className="pb-2 border-b border-white/5">
        <p className="text-xs text-cyan-400 font-mono uppercase tracking-wider mb-2">Forward Rate Process</p>
        <div className="flex items-center justify-center gap-1.5 flex-wrap text-base sm:text-lg leading-relaxed font-mono">
         <span className="text-white font-semibold">dF</span>
         <span className="text-sm text-white/40 align-sub">t</span>
         <span className="text-white font-semibold">= Ïƒ</span>
         <span className="text-sm text-white/40 align-sub">t</span>
         <span className="text-white font-semibold">F</span>
         <span className="text-sm text-white/40 align-sub">t</span>
         <span className="text-white font-semibold"><sup>Î²</sup> dW</span>
         <span className="text-sm text-white/40 align-sub">t</span>
         <span className="text-white/40 font-semibold text-sm">Â¹</span>
        </div>
       </div>
       <div className="pb-2 border-b border-white/5">
        <p className="text-xs text-cyan-400 font-mono uppercase tracking-wider mb-2">Volatility Process</p>
        <div className="flex items-center justify-center gap-1.5 flex-wrap text-base sm:text-lg leading-relaxed font-mono">
         <span className="text-white font-semibold">dÏƒ</span>
         <span className="text-sm text-white/40 align-sub">t</span>
         <span className="text-white font-semibold">= Î½ Ïƒ</span>
         <span className="text-sm text-white/40 align-sub">t</span>
         <span className="text-white font-semibold">dW</span>
         <span className="text-sm text-white/40 align-sub">t</span>
         <span className="text-white/40 font-semibold text-sm">Â²</span>
        </div>
       </div>
       <div>
        <p className="text-xs text-white/40 font-mono uppercase tracking-wider mb-2">Correlation & Hagan Expansion</p>
        <div className="flex items-center justify-center gap-1.5 flex-wrap text-sm sm:text-base leading-relaxed font-mono">
         <span className="text-white font-semibold">dWÂ¹ Â· dWÂ² = Ï dt</span>
         <span className="text-white/40 mx-3">|</span>
         <span className="text-white font-semibold text-xs">Ïƒ_B(K) = Î± / ( (FÂ·K)^((1-Î²)/2) Â· [1 + ((1-Î²)Â²/24)Â·lnÂ²(F/K) + ...] ) Â· (Î¶ / x(Î¶)) Â· [1 + time_corr Â· T]</span>
        </div>
       </div>
      </div>
     </div>

     <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 w-full max-w-full box-border">
      <div className="lg:col-span-4 border border-white/5 p-4 space-y-4">
       <div className="font-mono text-[10px] text-white/60 uppercase tracking-widest">// PARAMETER_CONTROLS // INPUT_VECTORS</div>
       <SliderInput label="Forward Price" symbol="F" value={F} min={10} max={500} step={0.5} decimals={2} onChange={setF} desc="Forward rate of the underlying â€” center of the smile" />
       <SliderInput label="Time to Maturity" symbol="T" value={T} min={0.1} max={5.0} step={0.05} decimals={2} onChange={setT} desc="Time to option expiration in years â€” decay horizon of vol" />
       <SliderInput label="Initial Volatility" symbol="Î±" value={alpha} min={0.01} max={1.5} step={0.001} decimals={3} onChange={setAlpha} desc="Base instantaneous vol level â€” scales the entire smile vertically" />
       <SliderInput label="Elasticity Exponent" symbol="Î²" value={beta} min={0} max={1.0} step={0.001} decimals={3} onChange={setBeta} desc="Backbone shape: 0=Normal, 0.5=CEV, 1=Lognormal (Black)" />
       <SliderInput label="Vol of Volatility" symbol="Î½" value={nu} min={0.01} max={2.0} step={0.001} decimals={3} onChange={setNu} desc="Vol of vol â€” drives wing convexity; higher Î½ = deeper smile" />
       <SliderInput label="Correlation" symbol="Ï" value={rho} min={-0.99} max={0.99} step={0.01} decimals={2} onChange={setRho} desc="Spot-vol correlation â€” negative Ï = downside skew, positive Ï = upside skew" />
      </div>

      <div className="lg:col-span-4 border border-white/5 p-4 space-y-4">
       <div className="font-mono text-[10px] text-white/60 uppercase tracking-widest">// ENGINE_OUTPUT // MODEL_ANALYTICS</div>
       <div className="divide-y divide-white/5">
        <div className="flex justify-between items-center py-2">
         <span className="font-mono text-xs text-white/60">ATM Vol</span>
         <span className="font-mono text-sm" style={{ color: '#10b981' }}>{atmDisplay}</span>
        </div>
        <div className="flex justify-between items-center py-2">
         <span className="font-mono text-xs text-white/60">Smile Skew</span>
         <span className="font-mono text-sm text-cyan-400">{smileSkew.toFixed(2)}%</span>
        </div>
        <div className="flex justify-between items-center py-2">
         <span className="font-mono text-xs text-white/60">Backbone Slope</span>
         <span className="font-mono text-sm text-white">{(backboneSlope * 100).toFixed(4)}</span>
        </div>
        <div className="flex justify-between items-center py-2">
         <span className="font-mono text-xs text-white/60">Convexity Intensity</span>
         <span className="font-mono text-sm text-white">{convexityIntensity.toFixed(4)}</span>
        </div>
        <div className="flex justify-between items-center py-2">
         <span className="font-mono text-xs text-white/60">Engine Latency</span>
         <span className="font-mono text-sm text-white">{latencyMs.toFixed(2)}ms</span>
        </div>
       </div>
       <div className={`p-3 text-center border ${isStable ? 'border-emerald-400/20' : 'border-amber-400/20'}`}>
        <span className={`font-mono text-xs uppercase tracking-widest ${isStable ? 'text-emerald-400' : 'text-amber-400'}`}>
         {isStable ? '[ PASS // SYSTEM_VALIDATED ]' : '[ CALIBRATION LIMIT WARNING // EXTREME TAIL INVERSION ]'}
        </span>
       </div>
      </div>

      <div className="lg:col-span-4 border border-white/5 p-3 space-y-3">
       <div className="font-mono text-[10px] text-white/60 uppercase tracking-widest">// REAL_TIME_LEDGER // LIVE_EXECUTION_STREAM</div>
       <div className="border border-white/5" style={{ aspectRatio: '16/9', maxHeight: '260px' }}>
        <ResponsiveContainer width="100%" height="100%">
         <ComposedChart data={smileData} margin={{ top: 4, right: 6, bottom: 2, left: 0 }}>
          <CartesianGrid stroke="rgba(255,255,255,0.04)" strokeDasharray="3 3" />
          <XAxis dataKey="strike" stroke="rgba(255,255,255,0.4)" tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 9, fontFamily: 'ui-monospace, monospace' }} tickFormatter={(v: number) => `$${v.toFixed(0)}`} />
          <YAxis stroke="rgba(255,255,255,0.4)" tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 9, fontFamily: 'ui-monospace, monospace' }} domain={['auto', 'auto']} />
          <Tooltip contentStyle={{ backgroundColor: '#0a0b0d', border: '1px solid rgba(255,255,255,0.1)', fontSize: '11px' }} labelStyle={{ fontWeight: 'bold', color: '#fff', fontSize: '11px' }} />
          <Area type="monotone" dataKey="iv" stroke="#10b981" strokeWidth={2.5} fill="rgba(222,255,154,0.08)" fillOpacity={0.15} dot={false} />
          <Line type="monotone" dataKey="atm" stroke="rgba(255,255,255,0.3)" strokeWidth={1} strokeDasharray="4 3" dot={false} />
         </ComposedChart>
        </ResponsiveContainer>
       </div>
       <div className="space-y-1.5 border border-white/5 p-3">
        <div className="font-mono text-[10px] text-white/40 leading-relaxed">
         <span className="text-white/60">Smile Dynamics:</span> Î± scales entire curve vertically. Ï produces skew. Î½ amplifies wing convexity.
        </div>
       </div>
      </div>
     </div>
    </div>
   </div>
  );
 };
