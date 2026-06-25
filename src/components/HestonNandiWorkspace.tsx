import React, { useState, useMemo, useRef } from 'react';
import { ArrowLeft, TrendingUp, Activity, Sigma, Zap, AlertTriangle } from 'lucide-react';
import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid, ReferenceLine } from 'recharts';

const { abs, exp, log, sqrt, pow, max, min, PI } = Math;

function cAdd(a: [number, number], b: [number, number]): [number, number] {
 return [a[0] + b[0], a[1] + b[1]];
}
function cSub(a: [number, number], b: [number, number]): [number, number] {
 return [a[0] - b[0], a[1] - b[1]];
}
function cMul(a: [number, number], b: [number, number]): [number, number] {
 return [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]];
}
function cDiv(a: [number, number], b: [number, number]): [number, number] {
 const d = b[0] * b[0] + b[1] * b[1];
 if (d < 1e-30) return [0, 0];
 return [(a[0] * b[0] + a[1] * b[1]) / d, (a[1] * b[0] - a[0] * b[1]) / d];
}
function cExp(a: [number, number]): [number, number] {
 return [exp(a[0]) * cos(a[1]), exp(a[0]) * sin(a[1])];
}
function cLog(a: [number, number]): [number, number] {
 return [log(a[0] * a[0] + a[1] * a[1]) / 2, atan2(a[1], a[0])];
}
function cSqrt(a: [number, number]): [number, number] {
 const r = sqrt(a[0] * a[0] + a[1] * a[1]);
 return [sqrt((r + a[0]) / 2), a[1] >= 0 ? sqrt((r - a[0]) / 2) : -sqrt((r - a[0]) / 2)];
}
function cFromReal(r: number): [number, number] { return [r, 0]; }

function sin(x: number): number { return Math.sin(x); }
function cos(x: number): number { return Math.cos(x); }
function atan2(y: number, x: number): number { return Math.atan2(y, x); }

function hnCharFunc(
 u: [number, number], T: number, r: number, lambda: number,
 omega: number, alpha: number, beta: number, gamma: number, h1: number
): [number, number] {
 let A: [number, number] = [0, 0];
 let B: [number, number] = [0, 0];

 const u_plus_lambda_gamma = cAdd(u, cFromReal(lambda + gamma));

 for (let t = 0; t < T; t++) {
  const two_alpha_B = cMul(cFromReal(2 * alpha), B);
  const denom = cSub(cFromReal(1), two_alpha_B);
  const inv_denom = cDiv(cFromReal(1), denom);
  const log_denom = cLog(denom);

  const B_next_omega = cMul(B, cFromReal(omega));
  const A_new = cAdd(A, cAdd(cMul(u, cFromReal(r)), cSub(B_next_omega, cMul(cFromReal(0.5), log_denom))));

  const u_lg_sq = cMul(u_plus_lambda_gamma, u_plus_lambda_gamma);
  const gamma_sq = gamma * gamma;

  const B_new_1 = cSub(u_plus_lambda_gamma, cFromReal(0.5 * gamma_sq));
  const B_new_2 = cMul(B, cFromReal(beta));
  const u_minus_gamma = cSub(u, cFromReal(gamma));
  const u_minus_gamma_sq = cMul(u_minus_gamma, u_minus_gamma);
  const B_new_3 = cMul(cMul(cFromReal(0.5), u_minus_gamma_sq), inv_denom);

  const B_new = cAdd(cAdd(B_new_1, B_new_2), B_new_3);

  A = A_new;
  B = B_new;
 }

 const B_h1 = cMul(B, cFromReal(h1));
 return cAdd(A, B_h1);
}

function hnOptionPrice(
 S: number, K: number, T: number, r: number, lambda: number,
 omega: number, alpha: number, beta: number, gamma: number, h1: number
): { call: number; put: number } {
 const N = 512;
 const eta = 0.01;
 const logKS = log(K / S);

 const phi_minus1 = hnCharFunc(cFromReal(-1), T, r, lambda, omega, alpha, beta, gamma, h1);
 const S_phi_minus1 = cMul(cFromReal(S), cExp(phi_minus1));
 const denom_factor = cDiv(cFromReal(1), S_phi_minus1);

 let P1_sum = 0;
 let P2_sum = 0;

 for (let j = 0; j < N; j++) {
  const uj = (j + 0.5) * eta;

  const phi_uj = hnCharFunc([0, uj], T, r, lambda, omega, alpha, beta, gamma, h1);
  const phi_uj_minus_i = hnCharFunc([1, uj], T, r, lambda, omega, alpha, beta, gamma, h1);

  const exp_iulogK: [number, number] = [cos(uj * logKS), -sin(uj * logKS)];

  const term2_num = cMul(exp_iulogK, phi_uj);
  const term2 = cDiv(term2_num, [0, uj]);
  P2_sum += term2[1];

  const phi_uj_minus_i_denom = cMul(phi_uj_minus_i, denom_factor);
  const term1_interm = cMul(exp_iulogK, phi_uj_minus_i_denom);
  const term1 = cDiv(term1_interm, [0, uj]);
  P1_sum += term1[1];
 }

 const P2 = 0.5 + P2_sum * eta / PI;
 const P1 = 0.5 + P1_sum * eta / PI;

 const call = S * P1 - K * exp(-r * T) * P2;
 const put = call - S + K * exp(-r * T);

 return { call: max(0, call), put: max(0, put) };
}

const LINE_COLORS = ['#06b6d4', '#10b981', '#f43f5e', '#8b5cf6', '#f59e0b', '#10b981', '#3b82f6', '#ec4899', '#14b8a6', '#f97316'];

const SliderInput: React.FC<{
 label: string; symbol: string; value: number; min: number; max: number; step: number;
 unit?: string; decimals?: number; subtext?: string; onChange: (v: number) => void;
}> = ({ label, symbol, value, min, max, step, unit, decimals = 2, subtext, onChange }) => {
 const displayVal = decimals > 0 ? value.toFixed(decimals) : Math.round(value).toString();
 return (
  <div className="space-y-1.5">
   <div className="flex items-center justify-between">
    <span className="font-mono text-xs text-white/40 uppercase tracking-wider">{symbol}</span>
    <span className="font-mono text-sm text-white">{displayVal}{unit || ''}</span>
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

const MetricBlock: React.FC<{ label: string; value: string; color?: string; sub?: string }> = ({ label, value, color = '#10b981', sub }) => (
 <div className="bg-[#0a0b0d] border border-white/5 rounded-none p-4 text-center">
  <p className="text-xs text-white/40 font-mono uppercase tracking-wider mb-1">{label}</p>
  <p className="text-2xl font-extrabold font-mono tracking-tight" style={{ color, textShadow: '0 0 20px ' + color + '33' }}>
   {value}
  </p>
  {sub && <p className="text-[10px] text-white/40 font-mono mt-1">{sub}</p>}
 </div>
);

export const HestonNandiWorkspace: React.FC<{ onBack?: () => void }> = ({ onBack }) => {
 const [S0, setS0] = useState(100);
 const [K, setK] = useState(100);
 const [T_days, setT_days] = useState(126);
 const [r_daily, setR_daily] = useState(0.0001);
 const [h1, setH1] = useState(0.040);
 const [omega, setOmega] = useState(1e-6);
 const [alpha, setAlpha] = useState(2e-6);
 const [beta, setBeta] = useState(0.75);
 const [gamma, setGamma] = useState(120);

 const startTimeRef = useRef<number>(0);
 const [latencyMs, setLatencyMs] = useState(0);
 const lambda = 0.0;

 const pipeline = useMemo(() => {
  startTimeRef.current = performance.now();
  const T = T_days;
  const r = r_daily;

  const persistence = beta + alpha * gamma * gamma;
  const longRunVar = (omega + alpha) / (1 - Math.min(persistence, 0.9999));
  const longRunVol = sqrt(longRunVar);
  const isStationary = persistence < 1;

  const expectedVar: number[] = [];
  let h_curr = h1;
  for (let t = 0; t <= T; t++) {
   expectedVar.push(h_curr);
   h_curr = (omega + alpha) + (beta + alpha * gamma * gamma) * h_curr;
  }

  let call = 0, put = 0;
  if (isStationary) {
   try {
    const prices = hnOptionPrice(S0, K, T, r, lambda, omega, alpha, beta, gamma, h1);
    call = prices.call;
    put = prices.put;
   } catch { }
  }

  const elapsed = performance.now() - startTimeRef.current;
  setLatencyMs(Math.round(elapsed * 100) / 100);

  return { call, put, persistence, longRunVol, longRunVar, isStationary, expectedVar };
 }, [S0, K, T_days, r_daily, h1, omega, alpha, beta, gamma]);

 const { call, put, persistence, longRunVol, longRunVar, isStationary, expectedVar } = pipeline;

 const chartData = useMemo(() => {
  return expectedVar.map((v, i) => ({
   t: i,
   vol: sqrt(v) * 100,
   baseline: longRunVol * 100,
  }));
 }, [expectedVar, longRunVol]);

 const showWarning = !isStationary;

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
      style={{
       background: '#0a0b0d',
       border: '1px solid rgba(255,255,255,0.1)',
      }}>
      H
     </div>
     <div>
      <h1 className="text-xl font-bold text-white tracking-tight flex items-center gap-2 flex-wrap">
       Heston-Nandi GARCH
       <span className="text-xs bg-[#0a0b0d] border border-white/5 text-white/40 px-1.5 py-0.5 rounded-none uppercase tracking-widest font-mono" style={{ color: '#10b981', borderColor: 'rgba(222,255,154,0.15)' }}>
        CLOSED-FORM FT
       </span>
      </h1>
      <p className="text-sm text-white/40">Discrete-time GARCH(1,1) with leverage - closed-form option pricing via Fourier transform inversion</p>
     </div>
     <div className="ml-auto hidden sm:flex items-center gap-3">
      <div className="w-1.5 h-1.5 rounded-none bg-emerald-400" style={{ boxShadow: "none" }} />
      <span className="text-[10px] font-mono text-white/40">ENGINE LATENCY:</span>
      <span className="text-xs font-mono font-bold text-cyan-400">{latencyMs.toFixed(2)}ms</span>
     </div>
    </div>

    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 w-full max-w-full">
     <div className="lg:col-span-12 bg-[#0a0b0d] border border-white/5 rounded-none p-6 text-center">
      <div className="text-xs text-white/40 font-mono uppercase tracking-widest mb-4">
       Governing Equations - Heston-Nandi GARCH(1,1) Return & Variance Dynamics
      </div>
      <div className="space-y-2">
       <div className="pb-2 border-b border-white/5">
        <p className="text-xs text-cyan-400 font-mono uppercase tracking-wider mb-2">Log-Return Process</p>
        <div className="flex items-center justify-center gap-1.5 flex-wrap text-base sm:text-lg leading-relaxed font-mono">
         <span className="text-white font-semibold">r</span>
         <span className="text-sm text-white/40 align-sub">t</span>
         <span className="text-white font-semibold"> = ln(S</span>
         <span className="text-sm text-white/40 align-sub">t</span>
         <span className="text-white font-semibold">/S</span>
         <span className="text-sm text-white/40 align-sub">t-1</span>
         <span className="text-white font-semibold">) = r + lambda h</span>
         <span className="text-sm text-white/40 align-sub">t</span>
         <span className="text-white font-semibold"> + sqrt(h</span>
         <span className="text-sm text-white/40 align-sub">t</span>
         <span className="text-white font-semibold">) z</span>
         <span className="text-sm text-white/40 align-sub">t</span>
        </div>
       </div>
       <div className="pb-2 border-b border-white/5">
        <p className="text-xs text-cyan-400 font-mono uppercase tracking-wider mb-2">Conditional Variance Update</p>
        <div className="flex items-center justify-center gap-1.5 flex-wrap text-sm sm:text-base leading-relaxed font-mono">
         <span className="text-white font-semibold">h</span>
         <span className="text-sm text-white/40 align-sub">t+1</span>
         <span className="text-white font-semibold"> = omega + alpha (z</span>
         <span className="text-sm text-white/40 align-sub">t</span>
         <span className="text-white font-semibold"> - gamma sqrt(h</span>
         <span className="text-sm text-white/40 align-sub">t</span>
         <span className="text-white font-semibold">))</span>
         <span className="text-xs text-white/40 align-sub">2</span>
         <span className="text-white font-semibold"> + beta h</span>
         <span className="text-sm text-white/40 align-sub">t</span>
        </div>
       </div>
       <div>
        <p className="text-xs text-white/40 font-mono uppercase tracking-wider mb-2">Stationarity & Long-Run Variance</p>
        <div className="flex items-center justify-center gap-1.5 flex-wrap text-sm sm:text-base leading-relaxed font-mono">
         <span className="text-white font-semibold">P = beta + alpha gamma</span>
         <span className="text-xs text-white/40 align-sub">2</span>
         <span className="text-white font-semibold"> &lt; 1</span>
         <span className="text-white/40 mx-3">|</span>
         <span className="text-white font-semibold">h</span>
         <span className="text-xs text-white/40 align-sub">long</span>
         <span className="text-white font-semibold"> = (omega + alpha) / (1 - P)</span>
        </div>
       </div>
      </div>
      <div className="mt-3 flex items-center justify-center gap-2 sm:gap-4 text-xs text-white/40 font-mono leading-relaxed flex-wrap">
       <span>r_t: Log Return</span>
       <span>h_t: Conditional Variance</span>
       <span>z_t: N(0,1) Innovation</span>
       <span>gamma: Leverage</span>
       <span>P: Persistence</span>
      </div>
     </div>

     <div className="lg:col-span-4 bg-[#0a0b0d] border border-white/5 rounded-none p-5 space-y-4">
      <div className="text-xs text-white font-semibold uppercase tracking-wider flex items-center gap-2">
       <TrendingUp size={14} className="text-cyan-400" />
       // PARAMETER_CONTROLS // INPUT_VECTORS
      </div>

      <div className="pb-2 border-b border-white/5">
       <p className="text-[10px] text-white/40 font-bold uppercase tracking-wider font-mono mb-2">Market Environment</p>
       <div className="space-y-2">
         <SliderInput label="Spot Price" symbol="S_0" value={S0} min={10} max={300} step={1} decimals={2} onChange={setS0} subtext="Current underlying asset price" />
         <SliderInput label="Strike Price" symbol="K" value={K} min={10} max={300} step={1} decimals={2} onChange={setK} subtext="Option strike price target" />
         <SliderInput label="Days to Expiry" symbol="T_days" value={T_days} min={10} max={252} step={1} decimals={0} unit="d" onChange={setT_days} subtext="Total option lifespan in days" />
         <SliderInput label="Daily Risk-Free Rate" symbol="r" value={r_daily} min={0} max={0.0005} step={0.00001} decimals={5} onChange={setR_daily} subtext="Continuously compounded daily rate" />
       </div>
      </div>

      <div>
       <p className="text-[10px] text-white/40 font-bold uppercase tracking-wider font-mono mb-2">GARCH Structural Coefficients</p>
       <div className="space-y-2">
         <SliderInput label="Initial Variance" symbol="h_1" value={h1} min={0.005} max={0.500} step={0.001} decimals={4} onChange={setH1} subtext="Day-1 starting variance (20% vol = 0.040)" />
         <SliderInput label="Baseline Variance" symbol="omega" value={omega} min={1e-7} max={1e-5} step={1e-7} decimals={7} onChange={setOmega} subtext="Constant lower-bound variance anchor" />
         <SliderInput label="Shock Intensity" symbol="alpha" value={alpha} min={1e-7} max={1e-5} step={1e-7} decimals={7} onChange={setAlpha} subtext="How aggressively variance reacts to innovations" />
         <SliderInput label="Persistence" symbol="beta" value={beta} min={0.10} max={0.95} step={0.01} decimals={3} onChange={setBeta} subtext="Variance clustering memory coefficient" />
         <SliderInput label="Leverage" symbol="gamma" value={gamma} min={10} max={200} step={1} decimals={1} onChange={setGamma} subtext="Asymmetry factor driving the volatility skew" />
       </div>
      </div>
     </div>

     <div className="lg:col-span-4 space-y-5">
      <MetricBlock label="GARCH CLOSED-FORM PREMIUM (CALL / PUT)" value={'$' + call.toFixed(2) + ' / $' + put.toFixed(2)} color="#10b981"
       sub={'S0=' + S0.toFixed(1) + ' K=' + K.toFixed(1) + ' T=' + T_days + 'd'} />

      <div className={'bg-[#0a0b0d] border border-white/5 rounded-none p-3 text-center ' + (isStationary ? 'border-emerald-500/30' : 'border-rose-500/40')}>
       <div className="flex items-center justify-center gap-2">
        <Sigma size={14} className={isStationary ? 'text-emerald-400' : 'text-amber-400'} />
        <span className={'text-xs font-mono font-bold uppercase tracking-wider ' + (isStationary ? 'text-emerald-400' : 'text-amber-400')}>
         [{isStationary ? 'STRUCTURE STATUS: STATIONARY (P < 1)' : 'STATIONARITY VIOLATION // EXPLOSIVE VARIANCE REGIME // GARCH PATH WILL DIVERGE UNBOUNDED'}]
        </span>
       </div>
      </div>

      <div className="bg-[#0a0b0d] border border-white/5 rounded-none p-5">
       <h3 className="text-xs text-white font-semibold uppercase tracking-wider mb-3 flex items-center gap-2">
        <Activity size={12} className="text-cyan-400" />
        Volatility Econometric Health Ledger
       </h3>
       <div className="grid grid-cols-2 gap-2">
        <div className="border border-white/5 rounded-none bg-[#0a0b0d] p-3">
         <p className="text-[10px] font-mono text-white/40 uppercase tracking-wider">Long-Run Uncond. Vol</p>
         <p className="text-lg font-extrabold font-mono text-cyan-400">{(longRunVol * 100).toFixed(2)}%</p>
         <p className="text-[8px] font-mono text-white/40 mt-0.5">sqrt(h_long) annualized baseline</p>
        </div>
        <div className="border border-white/5 rounded-none bg-[#0a0b0d] p-3">
         <p className="text-[10px] font-mono text-white/40 uppercase tracking-wider">System Persistence (P)</p>
         <p className="text-lg font-extrabold font-mono text-cyan-400">{persistence.toFixed(6)}</p>
         <p className="text-[8px] font-mono text-white/40 mt-0.5">beta + alpha * gamma^2</p>
        </div>
       </div>
      </div>

      {showWarning ? (
       <div className="bg-[#0a0b0d] border border-rose-500/40 rounded-none p-4">
        <div className="flex items-center gap-2 mb-1">
         <AlertTriangle size={14} className="text-amber-400" />
         <span className="text-xs font-mono font-bold uppercase tracking-wider text-amber-400">
          STATIONARITY BOUNDARY VIOLATION
         </span>
        </div>
        <p className="text-xs font-mono text-amber-400/80 text-center">
         [ STATIONARITY VIOLATION // EXPLOSIVE VARIANCE REGIME // GARCH PATH WILL DIVERGE UNBOUNDED ]
        </p>
       </div>
      ) : (
       <div className="bg-[#0a0b0d] border border-white/5 rounded-none p-3 text-center">
        <span className="text-xs font-mono font-bold uppercase tracking-wider text-emerald-400">
         STRUCTURE STATUS: STATIONARY (P &lt; 1)
        </span>
       </div>
      )}

      <div className="flex items-center justify-between pt-2 border-t border-white/5/60">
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
        <p className="text-[10px] font-mono text-white/40 uppercase tracking-widest">Expected Conditional Volatility Term Structure</p>
       </div>
      </div>

      <div className="bg-[#0a0b0d] border border-white/5 rounded-none p-2">
       <p className="text-[10px] font-mono text-white/40 mb-1 text-center">
        Expected Conditional Volatility Horizon Profile - sqrt(E[h_t]) vs Time
       </p>
       <div style={{ height: 260 }}>
        <ResponsiveContainer width="100%" height={260}>
         <LineChart data={chartData} margin={{ top: 4, right: 6, bottom: 2, left: 0 }}>
          <CartesianGrid stroke="#1e293b" opacity={0.2} strokeDasharray="3 3" />
          <XAxis dataKey="t" tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 8 }} axisLine={false}
           tickFormatter={(v: number) => v + 'd'} />
          <YAxis hide={true} domain={['auto', 'auto']} />
          <Tooltip
           contentStyle={{ backgroundColor: '#090d16', borderColor: 'rgba(255,255,255,0.2)', borderRadius: '0px', fontSize: '11px', padding: '6px 10px' }}
           labelStyle={{ fontWeight: 'bold', color: '#fff', fontSize: '11px' }}
           labelFormatter={(label: number) => 'Day ' + label}
           formatter={(value: number, name: string) => {
            const labels: Record<string, string> = { vol: 'Cond. Vol', baseline: 'Long-Run Vol' };
            return [value.toFixed(2) + '%', labels[name] || name];
           }}
          />
          <Line type="monotone" dataKey="vol" name="vol" stroke="#06b6d4" strokeWidth={2.5} dot={false} isAnimationActive={false} />
          <Line type="monotone" dataKey="baseline" name="baseline" stroke="#f59e0b" strokeWidth={1.5} strokeDasharray="6 3" dot={false} isAnimationActive={false} />
         </LineChart>
        </ResponsiveContainer>
       </div>
      </div>

      <div className="mt-2 text-xs font-mono text-white/40 bg-[#0a0b0d] p-3 rounded-none border border-white/5 leading-relaxed text-center">
       <span className="text-white/40 font-bold">Interactive Physics:</span> The neon-blue path shows expected conditional volatility converging to the dashed long-run baseline. Raising h_1 lifts the starting point above the baseline. Increasing Beta or Gamma flattens the mean-reversion slope. If P &gt;= 1, the path explodes vertically off the chart.
      </div>
     </div>
    </div>
   </div>
  </div>
 );
};
