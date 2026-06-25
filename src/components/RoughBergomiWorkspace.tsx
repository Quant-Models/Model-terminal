import React, { useState, useMemo, useRef } from 'react';
import { ArrowLeft, TrendingUp, Activity, Sigma, Zap, AlertTriangle } from 'lucide-react';
import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';

const { abs, exp, log, sqrt, pow, max, min, PI } = Math;

const LINE_COLORS = ['#ec4899', '#06b6d4', '#64748b', '#10b981', '#8b5cf6'];

function computeRoughBergomi(
 S0: number, xi0: number, r: number, H: number, eta: number, rho: number
): {
 skewFactor: number;
 antiPersistence: number;
 curvatureIntensity: number;
 isRough: boolean;
 smileData: { strike: number; iv1w: number; iv1m: number; iv6m: number }[];
} {
 const safeH = max(0.01, H);
 const safeRho = max(-0.99, min(0, rho));

 const T_1w = 1 / 52;
 const T_1m = 1 / 12;
 const T_6m = 0.5;

 const skew1w = safeRho * eta * pow(T_1w, safeH - 0.5);
 const skew1m = safeRho * eta * pow(T_1m, safeH - 0.5);
 const skew6m = safeRho * eta * pow(T_6m, safeH - 0.5);

 const antiPersistence = 2 * safeH - 1;
 const isRough = safeH < 0.45;

 const curvatureIntensity = eta * eta * pow(T_1m, 2 * safeH - 1) / 2;

 const strikes: number[] = [];
 const numPoints = 40;
 const minK = S0 * 0.7;
 const maxK = S0 * 1.3;
 for (let i = 0; i <= numPoints; i++) {
  strikes.push(minK + (maxK - minK) * i / numPoints);
 }

 function impliedVol(strike: number, T: number, skew: number): number {
  const logK = log(strike / S0);
  const convexity = eta * eta * pow(T, 2 * safeH - 1) / 2;
  return xi0 * exp(skew * logK + convexity * logK * logK);
 }

 const smileData = strikes.map(strike => ({
  strike: Math.round(strike * 100) / 100,
  iv1w: Math.round(impliedVol(strike, T_1w, skew1w) * 10000) / 100,
  iv1m: Math.round(impliedVol(strike, T_1m, skew1m) * 10000) / 100,
  iv6m: Math.round(impliedVol(strike, T_6m, skew6m) * 10000) / 100,
 }));

 return { skewFactor: skew1w, antiPersistence, curvatureIntensity, isRough, smileData };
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
  <p className="text-2xl font-extrabold font-mono tracking-tight" style={{ color, textShadow: '0 0 20px ' + color + '33' }}>
   {value}
  </p>
  {sub && <p className="text-[10px] text-white/40 font-mono mt-1">{sub}</p>}
 </div>
);

export const RoughBergomiWorkspace: React.FC<{ onBack?: () => void }> = ({ onBack }) => {
 const [S0, setS0] = useState(100);
 const [xi0, setXi0] = useState(0.25);
 const [r, setR] = useState(0.045);
 const [H, setH] = useState(0.10);
 const [eta, setEta] = useState(1.50);
 const [rho, setRho] = useState(-0.85);

 const startTimeRef = useRef<number>(0);
 const [latencyMs, setLatencyMs] = useState(0);

 const pipeline = useMemo(() => {
  startTimeRef.current = performance.now();
  const result = computeRoughBergomi(S0, xi0, r, H, eta, rho);
  const elapsed = performance.now() - startTimeRef.current;
  setLatencyMs(Math.round(elapsed * 100) / 100);
  return result;
 }, [S0, xi0, r, H, eta, rho]);

 const { skewFactor, antiPersistence, curvatureIntensity, isRough, smileData } = pipeline;
 const showWarning = H >= 0.45;

  return (
   <div className="min-h-screen" style={{ backgroundColor: '#0a0b0d' }}>
    <div className="max-w-7xl mx-auto px-4 sm:px-8 py-6 space-y-6">
     <div className="border border-white/5 p-4 flex items-center gap-4">
      {onBack && <button onClick={onBack} className="flex items-center gap-1.5 px-3 py-2 rounded-none text-sm font-bold uppercase tracking-wider text-white/40 hover:text-cyan-400 transition-all" style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)' }}><ArrowLeft size={14} /> Back</button>}
      <div className="border border-white/10 p-2 flex items-center justify-center text-cyan-400"><Sigma size={20} /></div>
      <h1 className="font-mono text-sm font-bold text-white uppercase tracking-widest">Rough Bergomi Volatility Model</h1>
     </div>

     <div className="border border-white/5 p-4 text-center">
      <div className="font-mono text-[10px] text-white/40 uppercase tracking-widest mb-3">Governing Equations â€” Rough Bergomi Fractional Stochastic Volatility System</div>
      <div className="space-y-2">
       <div className="pb-2 border-b border-white/5">
        <p className="text-xs text-cyan-400 font-mono uppercase tracking-wider mb-2">Asset Price Process</p>
        <div className="flex items-center justify-center gap-1.5 flex-wrap text-base sm:text-lg leading-relaxed font-mono">
         <span className="text-white font-semibold">dS</span>
         <span className="text-sm text-white/40 align-sub">t</span>
         <span className="text-white font-semibold"> = r S</span>
         <span className="text-sm text-white/40 align-sub">t</span>
         <span className="text-white font-semibold"> dt + sqrt(v</span>
         <span className="text-sm text-white/40 align-sub">t</span>
         <span className="text-white font-semibold">) S</span>
         <span className="text-sm text-white/40 align-sub">t</span>
         <span className="text-white font-semibold"> dW</span>
         <span className="text-sm text-white/40 align-sub">t</span>
         <span className="text-white font-semibold"><sup>S</sup></span>
        </div>
       </div>
       <div className="pb-2 border-b border-white/5">
        <p className="text-xs text-cyan-400 font-mono uppercase tracking-wider mb-2">Rough Variance Process</p>
        <div className="flex items-center justify-center gap-1.5 flex-wrap text-sm sm:text-base leading-relaxed font-mono">
         <span className="text-white font-semibold">v</span>
         <span className="text-sm text-white/40 align-sub">t</span>
         <span className="text-white font-semibold"> = Î¾</span>
         <span className="text-sm text-white/40 align-sub">0</span>
         <span className="text-white font-semibold">(t) exp( Î· âˆš(2H) Y</span>
         <span className="text-sm text-white/40 align-sub">t</span>
         <span className="text-white font-semibold"> - Â½ Î·Â² t</span>
         <span className="text-xs text-white/40 align-sub">2H</span>
         <span className="text-white font-semibold"> )</span>
        </div>
       </div>
       <div>
        <p className="text-xs text-[#8b5cf6] font-mono uppercase tracking-wider mb-2">Riemann-Liouville Memory Kernel + Correlation</p>
        <div className="flex items-center justify-center gap-1.5 flex-wrap text-sm sm:text-base leading-relaxed font-mono">
         <span className="text-white font-semibold">Y</span>
         <span className="text-sm text-white/40 align-sub">t</span>
         <span className="text-white font-semibold"> = âˆ«â‚€áµ— (t-s)</span>
         <span className="text-xs text-white/40">H-0.5</span>
         <span className="text-white font-semibold"> dW</span>
         <span className="text-sm text-white/40 align-sub">s</span>
         <span className="text-white font-semibold"><sup>V</sup></span>
         <span className="text-white/40 mx-3">|</span>
         <span className="text-white font-semibold">dW</span>
         <span className="text-sm text-white/40 align-sub">t</span>
         <span className="text-white font-semibold"><sup>S</sup> dW</span>
         <span className="text-sm text-white/40 align-sub">t</span>
         <span className="text-white font-semibold"><sup>V</sup> = Ï dt</span>
        </div>
       </div>
      </div>
     </div>

     <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 w-full max-w-full box-border">
      <div className="lg:col-span-4 border border-white/5 p-4 space-y-4">
       <div className="font-mono text-[10px] text-white/60 uppercase tracking-widest">// PARAMETER_CONTROLS // INPUT_VECTORS</div>
       <SliderInput label="Spot Price" symbol="Sâ‚€" value={S0} min={50} max={250} step={1} decimals={2} onChange={setS0} desc="Baseline asset valuation target" />
       <SliderInput label="Base Vol Floor" symbol="Ïƒ/Î¾â‚€" value={xi0} min={0.05} max={1.0} step={0.01} decimals={3} onChange={setXi0} desc="Baseline implied volatility / forward variance floor" />
       <SliderInput label="Risk-Free Rate" symbol="r" value={r} min={0} max={0.15} step={0.001} decimals={3} onChange={setR} desc="Continuous macro funding rate" />
       <SliderInput label="Hurst Exponent" symbol="H" value={H} min={0.02} max={0.49} step={0.01} decimals={3} onChange={setH} desc="Lower = rougher, modeling real-world high-frequency clustering" />
       <SliderInput label="Vol-of-Vol" symbol="Î·" value={eta} min={0.10} max={2.50} step={0.01} decimals={2} onChange={setEta} desc="Regulates the overall amplitude of the volatility smile" />
       <SliderInput label="Leverage Correlation" symbol="Ï" value={rho} min={-0.99} max={0.00} step={0.01} decimals={2} onChange={setRho} desc="Deeply negative for index asset skew profiles" />
      </div>

      <div className="lg:col-span-4 border border-white/5 p-4 space-y-4">
       <div className="font-mono text-[10px] text-white/60 uppercase tracking-widest">// ENGINE_OUTPUT // MODEL_ANALYTICS</div>
       <div className="divide-y divide-white/5">
        <div className="flex justify-between items-center py-2">
         <span className="font-mono text-xs text-white/60">Skew Factor (1W)</span>
         <span className="font-mono text-sm" style={{ color: '#10b981' }}>{abs(skewFactor).toFixed(4)}</span>
        </div>
        <div className="flex justify-between items-center py-2">
         <span className="font-mono text-xs text-white/60">Anti-Persistence Ratio</span>
         <span className="font-mono text-sm text-cyan-400">{antiPersistence.toFixed(4)}</span>
        </div>
        <div className="flex justify-between items-center py-2">
         <span className="font-mono text-xs text-white/60">Curvature Intensity</span>
         <span className="font-mono text-sm text-cyan-400">{curvatureIntensity.toFixed(4)}</span>
        </div>
        <div className="flex justify-between items-center py-2">
         <span className="font-mono text-xs text-white/60">Engine Latency</span>
         <span className="font-mono text-sm text-white">{latencyMs.toFixed(2)}ms</span>
        </div>
       </div>
       <div className={`p-3 text-center border ${isRough ? 'border-emerald-400/20' : 'border-amber-400/20'}`}>
        <span className={`font-mono text-xs uppercase tracking-widest ${isRough ? 'text-emerald-400' : 'text-amber-400'}`}>
         {isRough ? '[ PASS // SYSTEM_VALIDATED ]' : '[ MARKOVIAN BOUNDARY // LOSS OF POWER-LAW SKEW ]'}
        </span>
       </div>
      </div>

      <div className="lg:col-span-4 border border-white/5 p-3 space-y-3">
       <div className="font-mono text-[10px] text-white/60 uppercase tracking-widest">// REAL_TIME_LEDGER // LIVE_EXECUTION_STREAM</div>
       <div className="border border-white/5" style={{ aspectRatio: '16/9', maxHeight: '260px' }}>
        <ResponsiveContainer width="100%" height="100%">
         <LineChart data={smileData} margin={{ top: 4, right: 6, bottom: 2, left: 0 }}>
          <CartesianGrid stroke="rgba(255,255,255,0.04)" strokeDasharray="3 3" />
          <XAxis dataKey="strike" stroke="rgba(255,255,255,0.4)" tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 9, fontFamily: 'ui-monospace, monospace' }} tickFormatter={(v: number) => '$' + v.toFixed(0)} />
          <YAxis stroke="rgba(255,255,255,0.4)" tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 9, fontFamily: 'ui-monospace, monospace' }} domain={['auto', 'auto']} />
          <Tooltip contentStyle={{ backgroundColor: '#0a0b0d', border: '1px solid rgba(255,255,255,0.1)', fontSize: '11px' }} labelStyle={{ fontWeight: 'bold', color: '#fff', fontSize: '11px' }} />
          <Line type="monotone" dataKey="iv1w" stroke="#ec4899" strokeWidth={2.5} dot={false} isAnimationActive={false} name="1W" />
          <Line type="monotone" dataKey="iv1m" stroke="#06b6d4" strokeWidth={2} dot={false} isAnimationActive={false} name="1M" />
          <Line type="monotone" dataKey="iv6m" stroke="#64748b" strokeWidth={1.5} dot={false} isAnimationActive={false} name="6M" />
         </LineChart>
        </ResponsiveContainer>
       </div>
       <div className="space-y-1.5 border border-white/5 p-3">
        <div className="font-mono text-[10px] text-white/40 leading-relaxed">
         <span className="text-white/60">Compressing H</span> causes 1W curve to pivot into near-vertical volatility cliff. Adjusting Î· flares all wings upward. Moving Ï toward 0 flattens skew.
        </div>
       </div>
      </div>
     </div>
    </div>
   </div>
  );
 };
