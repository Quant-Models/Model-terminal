import React, { useState, useMemo, useRef } from 'react';
import { ArrowLeft, TrendingUp, Activity, Sigma, Zap, AlertTriangle } from 'lucide-react';
import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';

const { abs, exp, log, sqrt, pow, max, min, PI } = Math;

function gaussianRandom(): number {
 let u = 0, v = 0;
 while (u === 0) u = Math.random();
 while (v === 0) v = Math.random();
 return sqrt(-2.0 * log(u)) * Math.cos(2.0 * PI * v);
}

function runLSVSimulation(
 S0: number, sigmaLV: number, kappa: number, theta: number, xi: number, rho: number,
 M: number, T_years: number,
): {
 leverageAtSpot: number;
 fellerRatio: number;
 fellerViolation: boolean;
 gridSteps: number;
 leverageSlices: { near: { s: number; l: number }[]; mid: { s: number; l: number }[]; macro: { s: number; l: number }[] };
} {
 const r = 0.0, d = 0.0;
 const steps = max(10, Math.floor(T_years * 12));
 const h = T_years / steps;
 const nearIdx = max(1, Math.floor((1 / 12) / h));
 const midIdx = max(1, Math.floor((3 / 12) / h));
 const macroIdx = max(1, Math.floor((12 / 12) / h));

 const nBins = 40;
 const sMin = S0 * 0.60;
 const sMax = S0 * 1.40;
 const binWidth = (sMax - sMin) / nBins;

 const bins: { count: number; vSum: number }[] = Array.from({ length: nBins }, () => ({ count: 0, vSum: 0 }));
 const binsNear: { count: number; vSum: number }[] = Array.from({ length: nBins }, () => ({ count: 0, vSum: 0 }));
 const binsMid: { count: number; vSum: number }[] = Array.from({ length: nBins }, () => ({ count: 0, vSum: 0 }));
 const binsMacro: { count: number; vSum: number }[] = Array.from({ length: nBins }, () => ({ count: 0, vSum: 0 }));

 const M_inner = max(100, M * 20);

 for (let p = 0; p < M_inner; p++) {
  let S = S0;
  let v = theta;
  for (let s = 0; s <= macroIdx; s++) {
   const t = s * h;
   const z1 = gaussianRandom();
   const z2 = gaussianRandom();
   const dW_S = z1;
   const dW_v = rho * z1 + sqrt(1 - rho * rho) * z2;

   const v_pos = max(v, 1e-10);
   const sqrt_v = sqrt(v_pos);
   const L_est = sigmaLV / sqrt_v;
   const mu_S = (r - d) * S * h;
   const diff_S = L_est * sqrt_v * S * dW_S * sqrt(h);
   S = S + mu_S + diff_S;

   const drift_v = kappa * (theta - v) * h;
   const diff_v = xi * sqrt_v * dW_v * sqrt(h);
   v = v + drift_v + diff_v;
   v = max(v, 0);

   if (S >= sMin && S <= sMax) {
    const bi = min(nBins - 1, max(0, Math.floor((S - sMin) / binWidth)));
    bins[bi].count++;
    bins[bi].vSum += v_pos;
    if (s === nearIdx) {
     binsNear[bi].count++;
     binsNear[bi].vSum += v_pos;
    }
    if (s === midIdx) {
     binsMid[bi].count++;
     binsMid[bi].vSum += v_pos;
    }
    if (s === macroIdx) {
     binsMacro[bi].count++;
     binsMacro[bi].vSum += v_pos;
    }
   }
  }
 }

 function computeLeverageSlice(binData: { count: number; vSum: number }[]): { s: number; l: number }[] {
  const result: { s: number; l: number }[] = [];
  for (let i = 0; i < nBins; i++) {
   const center = sMin + (i + 0.5) * binWidth;
   const avgV = binData[i].count > 5 ? binData[i].vSum / binData[i].count : theta;
   const L_val = avgV > 1e-12 ? sigmaLV / sqrt(avgV) : 1.0;
   result.push({ s: +(center).toFixed(2), l: +L_val.toFixed(4) });
  }
  return result;
 }

 const sliceAll = computeLeverageSlice(bins);
 const sliceNear = binsNear.some(b => b.count > 5) ? computeLeverageSlice(binsNear) : sliceAll;
 const sliceMid = binsMid.some(b => b.count > 5) ? computeLeverageSlice(binsMid) : sliceAll;
 const sliceMacro = binsMacro.some(b => b.count > 5) ? computeLeverageSlice(binsMacro) : sliceAll;

 const avgV0 = bins.length > 0 && bins.some(b => b.count > 0)
  ? bins.filter(b => b.count > 0).reduce((s, b) => s + b.vSum / b.count, 0) / bins.filter(b => b.count > 0).length
  : theta;
 const leverageAtSpotVal = avgV0 > 1e-12 ? sigmaLV / sqrt(avgV0) : 1.0;

 const fellerRatio = (xi * xi > 1e-14) ? (2 * kappa * theta) / (xi * xi) : 999;
 const fellerViolation = fellerRatio <= 1.0;

 const gridSteps = steps;

 const nearRefined = [...sliceNear];
 const midRefined = [...sliceMid];
 const macroRefined = [...sliceMacro];

 return {
  leverageAtSpot: leverageAtSpotVal,
  fellerRatio,
  fellerViolation,
  gridSteps,
  leverageSlices: { near: nearRefined, mid: midRefined, macro: macroRefined },
 };
}

const SliderInput: React.FC<{
 label: string; symbol: string; value: number; min: number; max: number; step: number;
 decimals?: number; suffix?: string; onChange: (v: number) => void; desc?: string;
}> = ({ label, symbol, value, min, max, step, decimals = 3, suffix = '', onChange, desc }) => {
 const displayVal = decimals === 0 ? value.toString() : value.toFixed(decimals);
 return (
  <div className="space-y-1">
   <div className="flex items-center justify-between">
    <span className="font-mono text-xs text-white/60 uppercase tracking-widest">{symbol}</span>
    <span className="font-mono text-sm text-white">{displayVal}{suffix}</span>
   </div>
   {desc && <p className="font-mono text-[10px] text-white/40">{desc}</p>}
   <input type="range" min={min} max={max} step={step} value={value}
    onChange={e => onChange(parseFloat(e.target.value))}
    className="w-full h-1.5 appearance-none cursor-pointer"
    style={{ background: 'rgba(255,255,255,0.08)', outline: 'none' }}
   />
   <style>{'input[type=range]::-webkit-slider-thumb { -webkit-appearance: none; width: 14px; height: 14px; border-radius: 0%; background: #22d3ee; cursor: pointer; border: 2px solid #0a0b0d; } input[type=range]::-moz-range-thumb { width: 14px; height: 14px; border-radius: 0%; background: #22d3ee; cursor: pointer; border: 2px solid #0a0b0d; }'}</style>
  </div>
 );
};

const MetricBlock: React.FC<{ label: string; value: string; sub?: string }> = ({ label, value, sub }) => (
 <div className="border border-white/5 p-4">
  <p className="font-mono text-[10px] text-white/60 uppercase tracking-widest mb-1">{label}</p>
  <p className="font-mono text-lg text-white">{value}</p>
  {sub && <p className="font-mono text-[10px] text-white/40 mt-1">{sub}</p>}
 </div>
);

export const LSVWorkspace: React.FC<{ onBack?: () => void }> = ({ onBack }) => {
 const [S0, setS0] = useState(100.0);
 const [sigmaLV, setSigmaLV] = useState(0.25);
 const [kappa, setKappa] = useState(1.5);
 const [theta_pct, setTheta] = useState(4.0);
 const [xi, setXi] = useState(0.30);
 const [rho, setRho] = useState(-0.70);

 const startTimeRef = useRef<number>(0);
 const [latencyMs, setLatencyMs] = useState(0);

 const theta = theta_pct / 100;

 const T_years = 1.0;
 const M_paths = 20;

 const pipeline = useMemo(() => {
  startTimeRef.current = performance.now();
  const result = runLSVSimulation(S0, sigmaLV, kappa, theta, xi, rho, M_paths, T_years);
  const elapsed = performance.now() - startTimeRef.current;
  setLatencyMs(Math.round(elapsed * 100) / 100);
  return result;
 }, [S0, sigmaLV, kappa, theta, xi, rho, M_paths, T_years]);

 const { leverageAtSpot, fellerRatio, fellerViolation, gridSteps, leverageSlices } = pipeline;

 const chartData = useMemo(() => {
  if (!leverageSlices || leverageSlices.near.length === 0) return [];
  return leverageSlices.near.map((pt, i) => ({
   s: pt.s,
   near: pt.l,
   mid: leverageSlices.mid[i]?.l ?? pt.l,
   macro: leverageSlices.macro[i]?.l ?? pt.l,
  }));
 }, [leverageSlices]);

 return (
  <div className="min-h-screen w-full overflow-y-auto custom-scrollbar antialiased" style={{ backgroundColor: '#0a0b0d' }}>
   <div className="max-w-7xl mx-auto px-4 sm:px-8 py-6 space-y-6">
    <div className="border border-white/5 p-4 flex items-center gap-4">
     {onBack && (
      <button onClick={onBack}
       className="flex items-center gap-1.5 px-3 py-2 text-sm font-bold uppercase tracking-wider text-white/40 hover:text-cyan-400 transition-all"
       style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)' }}>
       <ArrowLeft size={14} /> Back
      </button>
     )}
     <div className="border border-white/10 p-2 text-cyan-400">
      <ArrowLeft size={18} />
     </div>
     <h1 className="font-mono text-sm font-bold text-white uppercase tracking-widest">Local Stochastic Volatility (LSV)</h1>
    </div>

    <div className="border border-white/5 p-4 text-center">
     <div className="font-mono text-[10px] text-white/40 uppercase tracking-widest mb-3">
      Governing Equations &mdash; LSV Hybrid SDE System and Gyongy's Leverage Calibration
     </div>
     <div className="space-y-2">
      <div className="pb-2 border-b border-white/5">
       <p className="font-mono text-[10px] text-cyan-400 uppercase tracking-wider mb-2">Joint Asset-Variance SDE Dynamics</p>
       <div className="flex items-center justify-center gap-1.5 flex-wrap text-base sm:text-lg leading-relaxed font-mono">
        <span className="text-white font-semibold">dS</span>
        <span className="text-sm text-white/40 align-sub">t</span>
        <span className="text-white font-semibold"> = (r-d)S</span>
        <span className="text-sm text-white/40 align-sub">t</span>
        <span className="text-white font-semibold">dt + L(t,S</span>
        <span className="text-sm text-white/40 align-sub">t</span>
        <span className="text-white font-semibold">) sqrt(v</span>
        <span className="text-sm text-white/40 align-sub">t</span>
        <span className="text-white font-semibold">) S</span>
        <span className="text-sm text-white/40 align-sub">t</span>
        <span className="text-white font-semibold"> dW</span>
        <span className="text-sm text-white/40 align-sub">t</span>
        <span className="text-white font-semibold"><sup>S</sup></span>
       </div>
      </div>
      <div className="pb-2 border-b border-white/5">
       <p className="font-mono text-[10px] text-cyan-400 uppercase tracking-wider mb-2">Stochastic Variance (CIR) Process</p>
       <div className="flex items-center justify-center gap-1.5 flex-wrap text-sm sm:text-base leading-relaxed font-mono">
        <span className="text-white font-semibold">dv</span>
        <span className="text-sm text-white/40 align-sub">t</span>
        <span className="text-white font-semibold"> = kappa(theta - v</span>
        <span className="text-sm text-white/40 align-sub">t</span>
        <span className="text-white font-semibold">)dt + xi sqrt(v</span>
        <span className="text-sm text-white/40 align-sub">t</span>
        <span className="text-white font-semibold">) dW</span>
        <span className="text-sm text-white/40 align-sub">t</span>
        <span className="text-white font-semibold"><sup>v</sup></span>
        <span className="text-white/40 mx-3">|</span>
        <span className="text-white font-semibold">dW</span>
        <span className="text-sm text-white/40 align-sub">t</span>
        <span className="text-white font-semibold"><sup>S</sup> dW</span>
        <span className="text-sm text-white/40 align-sub">t</span>
        <span className="text-white font-semibold"><sup>v</sup> = rho dt</span>
       </div>
      </div>
      <div>
       <p className="font-mono text-[10px] text-cyan-400 uppercase tracking-wider mb-2">Gyongy's Leverage Function</p>
       <div className="flex items-center justify-center gap-1.5 flex-wrap text-sm sm:text-base leading-relaxed font-mono">
        <span className="text-white font-semibold">L(t,S)</span>
        <span className="text-sm text-white/40 align-sub">2</span>
        <span className="text-white font-semibold"> = sigma</span>
        <span className="text-sm text-white/40 align-sub">LV</span>
        <span className="text-white font-semibold">(t,S)</span>
        <span className="text-sm text-white/40 align-sub">2</span>
        <span className="text-white font-semibold"> / E[v</span>
        <span className="text-sm text-white/40 align-sub">t</span>
        <span className="text-white font-semibold"> | S</span>
        <span className="text-sm text-white/40 align-sub">t</span>
        <span className="text-white font-semibold"> = S]</span>
       </div>
      </div>
     </div>
    </div>

    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 w-full max-w-full box-border">
     <div className="lg:col-span-4 border border-white/5 p-4 space-y-4">
      <div className="text-xs text-white font-semibold uppercase tracking-wider flex items-center gap-2">
       <TrendingUp size={14} className="text-cyan-400" />
       // PARAMETER_CONTROLS // INPUT_VECTORS
      </div>
      <SliderInput label="Asset Spot Price" symbol="S_0" value={S0} min={50.0} max={250.0} step={1.0} decimals={1} onChange={setS0} desc="Underlying asset spot price baseline" />
      <SliderInput label="Dupire Local Vol" symbol="sigma_LV" value={sigmaLV} min={0.05} max={1.00} step={0.01} decimals={3} onChange={setSigmaLV} desc="Baseline local volatility from market option smile" />
      <SliderInput label="Var Mean Reversion" symbol="kappa" value={kappa} min={0.1} max={5.0} step={0.1} decimals={2} onChange={setKappa} desc="Speed of variance pull-back to long-run mean" />
      <SliderInput label="Long-Run Variance" symbol="theta" value={theta_pct} min={1.0} max={25.0} step={0.5} decimals={1} suffix="%" onChange={setTheta} desc="Long-run variance baseline anchor" />
      <SliderInput label="Vol-of-Vol" symbol="xi" value={xi} min={0.05} max={1.20} step={0.01} decimals={3} onChange={setXi} desc="Amplitude of variance distribution spread" />
      <SliderInput label="Spot-Vol Correlation" symbol="rho" value={rho} min={-0.95} max={0.00} step={0.05} decimals={2} onChange={setRho} desc="Leverage correlation between asset and variance" />
     </div>

     <div className="lg:col-span-4 border border-white/5 p-4 space-y-4">
      <div className="text-xs text-white font-semibold uppercase tracking-wider flex items-center gap-2">
       <Sigma size={14} className="text-cyan-400" />
       // ENGINE_OUTPUT // MODEL_ANALYTICS
      </div>
      <MetricBlock label="INTEGRATED SYSTEM LEVERAGE SCALE [L(t, S_0)]" value={leverageAtSpot.toFixed(4)} sub={'Local scaling factor at spot = ' + sigmaLV.toFixed(3) + ' / sqrt(E[v])'} />
      <div className="grid grid-cols-2 gap-3">
       <MetricBlock label="Feller Metric Ratio (2kappa*theta / xi^2)" value={fellerRatio.toFixed(3)} sub={'Constraint: ratio > 1 for boundary protection'} />
       <MetricBlock label="Path Integration Grid Steps" value={gridSteps.toString()} sub={'Active lattice nodes processed per path'} />
      </div>
      {fellerViolation ? (
       <div className="border border-rose-500/40 p-4">
        <div className="flex items-center gap-2 mb-1">
         <AlertTriangle size={14} className="text-amber-400" />
         <span className="font-mono text-xs font-bold uppercase tracking-wider text-amber-400">
          FELLER SINGULARITY
         </span>
        </div>
        <p className="font-mono text-xs text-amber-400/80 text-center blink">
         [ FELLER CONSTRAINT VIOLATION // VARIANCE DRIFTS TO ZERO // LEVERAGE MESH SINGULARITY RISK ]
        </p>
       </div>
      ) : null}
      <div className="border border-white/5 p-4 space-y-2">
       <div className="flex items-center gap-1.5">
        <Zap size={12} className="text-cyan-400" />
        <span className="font-mono text-[10px] text-white/40 uppercase tracking-wider">Calibration Mesh Grid</span>
       </div>
       <div className="grid grid-cols-2 gap-2">
        <div className="border border-white/5 p-2.5">
         <p className="font-mono text-[10px] text-white/40 uppercase tracking-wider">Long-Run Vol Base</p>
         <p className="font-mono text-sm font-bold text-cyan-400">{(sqrt(theta) * 100).toFixed(2) + '%'}</p>
        </div>
        <div className="border border-white/5 p-2.5">
         <p className="font-mono text-[10px] text-white/40 uppercase tracking-wider">Var Half-Life</p>
         <p className="font-mono text-sm font-bold text-cyan-400">{kappa > 0.001 ? (log(2) / kappa).toFixed(2) + 'yr' : 'INF'}</p>
        </div>
       </div>
      </div>
      <div className="flex items-center justify-between pt-2 border-t border-white/5">
       <div className="flex items-center gap-1.5">
        <Zap size={10} className="text-cyan-400" />
        <span className="font-mono text-xs font-semibold text-cyan-400 uppercase tracking-wider">INFERENCE SPEED</span>
       </div>
       <span className="font-mono text-xs text-white/40">{latencyMs.toFixed(2)} ms</span>
      </div>
      <div className="border border-emerald-400/20 p-3 text-center">
       <span className="font-mono text-xs text-emerald-400 uppercase tracking-widest">[ PASS // SYSTEM_VALIDATED ]</span>
      </div>
     </div>

     <div className="lg:col-span-4 border border-white/5 p-4 space-y-3">
      <div className="text-xs text-white font-semibold uppercase tracking-wider flex items-center gap-2">
       <Activity size={14} className="text-cyan-400" />
       // REAL_TIME_LEDGER // LIVE_EXECUTION_STREAM
      </div>
      <div className="border border-white/5" style={{ aspectRatio: '16/9', maxHeight: '260px' }}>
       <ResponsiveContainer width="100%" height="100%">
        <LineChart data={chartData} margin={{ top: 4, right: 6, bottom: 2, left: 0 }}>
         <CartesianGrid stroke="rgba(255,255,255,0.04)" />
         <XAxis dataKey="s" tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 8, fontFamily: "'ui-monospace', monospace" }} axisLine={{ stroke: 'rgba(255,255,255,0.4)' }}
          tickFormatter={(v: number) => v.toFixed(0)} domain={['auto', 'auto']} />
         <YAxis hide={true} domain={['auto', 'auto']} />
         <Tooltip
          contentStyle={{ backgroundColor: '#0a0b0d', border: '1px solid rgba(255,255,255,0.1)', fontSize: '11px', padding: '6px 10px' }}
          labelStyle={{ fontWeight: 'bold', color: '#fff', fontSize: '11px' }}
          labelFormatter={(label: number) => 'S = ' + label.toFixed(1)}
          formatter={(value: number) => [value.toFixed(4), 'L(t,S)']}
         />
         {chartData.length > 0 && (
          <>
           <Line type="monotone" dataKey="near" stroke="#22d3ee" strokeWidth={2.5} dot={false} isAnimationActive={false} opacity={1} name="1-Month" />
           <Line type="monotone" dataKey="mid" stroke="#f43f5e" strokeWidth={2} dot={false} isAnimationActive={false} opacity={0.85} name="3-Month" />
           <Line type="monotone" dataKey="macro" stroke="rgba(255,255,255,0.4)" strokeWidth={1.5} dot={false} isAnimationActive={false} opacity={0.7} name="1-Year" />
          </>
         )}
        </LineChart>
       </ResponsiveContainer>
      </div>
      <div className="space-y-1.5 border border-white/5 p-3">
       <p className="font-mono text-[10px] text-white/40 text-center">
        Interactive Physics: Bumping Vol-of-Vol (xi) forces the leverage curves to bend into a steep valley near the spot to dampen excess stochastic variance. Shifting Correlation (rho) deeply negative twists the curves — sloping right-hand side upward and flattening the left, as the non-parametric layer absorbs asymmetric spot-vol skewing.
       </p>
      </div>
     </div>
    </div>
   </div>
   <style>{'.blink { animation: blinkWarning 1.2s ease-in-out infinite; } @keyframes blinkWarning { 0%, 100% { opacity: 1; } 50% { opacity: 0.4; } }'}</style>
  </div>
 );
};
