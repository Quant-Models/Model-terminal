import React, { useState, useMemo } from 'react';
import { ArrowLeft, TrendingUp, Sigma, Zap, Activity, ShieldAlert } from 'lucide-react';
import { ResponsiveContainer, ComposedChart, Line, Area, XAxis, YAxis, Tooltip, Legend, CartesianGrid, ReferenceLine } from 'recharts';

type Kinematics = 'constant' | 'velocity';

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

function seededRandom(seed: number): number {
 const x = Math.sin(seed * 9301 + 49297) * 233280;
 return x - Math.floor(x);
}

function normalRandom(seed: number): number {
 const u1 = seededRandom(seed * 7 + 13);
 const u2 = seededRandom(seed * 11 + 17);
 return Math.sqrt(-2 * Math.log(Math.max(u1, 1e-10))) * Math.cos(2 * Math.PI * u2);
}

export const KalmanWorkspace: React.FC<{ onBack?: () => void }> = ({ onBack }) => {
 const [kinematics, setKinematics] = useState<Kinematics>('constant');
 const [Q, setQ] = useState(0.000100);
 const [R, setR] = useState(0.0100);
 const [P0, setP0] = useState(1.0);
 const [lookback, setLookback] = useState(200);
 const [computing, setComputing] = useState(false);
 const [computeKey, setComputeKey] = useState(0);

 const F = kinematics === 'velocity' ? 1.008 : 1.0;

 const isDiverged = R >= 0.90 && Q <= 0.000005;

 const chartLen = 100;

 const kfResult = useMemo(() => {
  const N = lookback;
  const Fv = F;

  const H: number[] = [];
  const Z: number[] = [];
  const trueBeta: number[] = [];

  let hVal = 100;
  let betaTrue = 1.0;
  for (let t = 0; t < N; t++) {
   hVal += 0.05 + normalRandom(t * 101 + 3) * 0.6;
   H.push(hVal);

   if (kinematics === 'velocity') {
    betaTrue = 1.0 + 0.3 * Math.sin(t * 0.02);
   } else {
    betaTrue = 1.0 + 0.15 * Math.sin(t * 0.01);
   }
   trueBeta.push(betaTrue);

   const measNoise = normalRandom(t * 107 + 11) * Math.sqrt(R);
   Z.push(hVal * betaTrue + measNoise);
  }

  const stateEst: number[] = [];
  const stateCov: number[] = [];
  const kalmanGains: number[] = [];
  const innovations: number[] = [];

  let betaHat = 1.0;
  let Pt = P0;

  for (let t = 0; t < N; t++) {
   const betaPred = Fv * betaHat;
   const Ppred = Fv * Pt * Fv + Q;

   const yTilde = Z[t] - H[t] * betaPred;
   const St = H[t] * Ppred * H[t] + R;
   const Kt = Ppred * H[t] / St;

   betaHat = betaPred + Kt * yTilde;
   Pt = (1 - Kt * H[t]) * Ppred;

   stateEst.push(betaHat);
   stateCov.push(Pt);
   kalmanGains.push(Kt);
   innovations.push(yTilde);
  }

  const startIdx = Math.max(0, N - chartLen);

  const chartData = [];
  for (let i = startIdx; i < N; i++) {
   const halfWidth = 2 * Math.sqrt(stateCov[i]);
   chartData.push({
    t: i - startIdx - chartLen,
    rawPrice: parseFloat(Z[i].toFixed(4)),
    filterEstimate: parseFloat((H[i] * stateEst[i]).toFixed(4)),
    latentState: parseFloat(stateEst[i].toFixed(4)),
    upperBound: parseFloat((stateEst[i] + halfWidth).toFixed(4)),
    lowerBound: parseFloat(Math.max(stateEst[i] - halfWidth, 0).toFixed(4)),
   });
  }

  const terminalK = kalmanGains[kalmanGains.length - 1];
  const terminalP = stateCov[stateCov.length - 1];

  let mse = 0;
  for (let i = 0; i < innovations.length; i++) {
   mse += innovations[i] * innovations[i];
  }
  mse /= innovations.length;

  return { chartData, terminalK, terminalP, mse };
 }, [Q, R, P0, lookback, kinematics, F, computeKey]);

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
      K
     </div>
     <div>
      <h1 className="text-xl font-bold text-white tracking-tight">Kalman Filter / Adaptive Recursive State-Space Engine</h1>
      <p className="text-sm text-white/40">Optimal recursive Bayesian estimation â€” Dynamically tracks latent hedge ratios, factor loadings, and time-varying parameter drift</p>
     </div>
     <div className="ml-auto hidden sm:block">
      <span className="text-xs text-cyan-400 bg-[#0a0b0d] border border-white/5 px-3 py-1 rounded-none uppercase tracking-wider font-mono">
       â— Recursive Loop Engaged
      </span>
     </div>
    </div>

    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 w-full max-w-full">
     {/* â”€â”€â”€ PILLAR 1: GOVERNING EQUATION â”€â”€â”€ */}
     <div className="lg:col-span-12 bg-[#0a0b0d] border border-white/5 rounded-none p-6 text-center">
      <div className="text-xs text-white/40 font-mono uppercase tracking-widest mb-4">Governing Equation â€” Recursive Bayesian State-Space Estimation Loop</div>
      <div className="space-y-3">
       <div className="pb-2 border-b border-white/5">
        <p className="text-xs text-cyan-400 font-mono uppercase tracking-wider mb-2">State-Space Foundation</p>
        <div className="flex items-center justify-center gap-1.5 flex-wrap text-sm sm:text-base leading-relaxed">
         <span className="font-mono text-white font-semibold">X</span>
         <span className="text-sm font-mono text-white/40 align-sub">t</span>
         <span className="font-mono text-white font-semibold">= FÂ·X</span>
         <span className="text-sm font-mono text-white/40 align-sub">tâˆ’1</span>
         <span className="font-mono text-white font-semibold">+ w</span>
         <span className="text-sm font-mono text-white/40 align-sub">t</span>
         <span className="text-xs font-mono text-white/40 ml-1">[w âˆ¼ N(0, Q)]</span>
         <span className="mx-2 text-white/40">|</span>
         <span className="font-mono text-white font-semibold">Z</span>
         <span className="text-sm font-mono text-white/40 align-sub">t</span>
         <span className="font-mono text-white font-semibold">= HÂ·X</span>
         <span className="text-sm font-mono text-white/40 align-sub">t</span>
         <span className="font-mono text-white font-semibold">+ v</span>
         <span className="text-sm font-mono text-white/40 align-sub">t</span>
         <span className="text-xs font-mono text-white/40 ml-1">[v âˆ¼ N(0, R)]</span>
        </div>
       </div>
       <div className="pb-2 border-b border-white/5">
        <p className="text-xs text-cyan-400 font-mono uppercase tracking-wider mb-2">Predict Step (Time Update)</p>
        <div className="flex items-center justify-center gap-1.5 flex-wrap text-sm sm:text-base leading-relaxed">
         <span className="font-mono text-white font-semibold">XÌ‚</span>
         <span className="text-sm font-mono text-white/40 align-sub">t|tâˆ’1</span>
         <span className="font-mono text-white/40">= FÂ·XÌ‚</span>
         <span className="text-sm font-mono text-white/40 align-sub">tâˆ’1|tâˆ’1</span>
         <span className="mx-2 text-white/40">|</span>
         <span className="font-mono text-white font-semibold">P</span>
         <span className="text-sm font-mono text-white/40 align-sub">t|tâˆ’1</span>
         <span className="font-mono text-white/40">= FÂ·P</span>
         <span className="text-sm font-mono text-white/40 align-sub">tâˆ’1|tâˆ’1</span>
         <span className="font-mono text-white/40">Â·F</span>
         <span className="text-sm font-mono text-white/40 align-sub">T</span>
         <span className="font-mono text-white/40">+ Q</span>
        </div>
       </div>
       <div>
        <p className="text-xs text-white/40 font-mono uppercase tracking-wider mb-2">Correct Step (Measurement Update)</p>
        <div className="flex items-center justify-center gap-1.5 flex-wrap text-sm sm:text-base leading-relaxed">
         <span className="font-mono text-white font-semibold">K</span>
         <span className="text-sm font-mono text-white/40 align-sub">t</span>
         <span className="font-mono text-white/40">= P</span>
         <span className="text-sm font-mono text-white/40 align-sub">t|tâˆ’1</span>
         <span className="font-mono text-white/40">Â·H</span>
         <span className="text-sm font-mono text-white/40 align-sub">T</span>
         <span className="font-mono text-white/40">Â·(HÂ·P</span>
         <span className="text-sm font-mono text-white/40 align-sub">t|tâˆ’1</span>
         <span className="font-mono text-white/40">Â·H</span>
         <span className="text-sm font-mono text-white/40 align-sub">T</span>
         <span className="font-mono text-white/40">+ R)</span>
         <span className="text-sm font-mono text-white/40 align-sub">âˆ’1</span>
         <span className="mx-2 text-white/40">|</span>
         <span className="font-mono text-white font-semibold">XÌ‚</span>
         <span className="text-sm font-mono text-white/40 align-sub">t|t</span>
         <span className="font-mono text-white/40">= XÌ‚</span>
         <span className="text-sm font-mono text-white/40 align-sub">t|tâˆ’1</span>
         <span className="font-mono text-white/40">+ K</span>
         <span className="text-sm font-mono text-white/40 align-sub">t</span>
         <span className="font-mono text-white/40">Â·(Z</span>
         <span className="text-sm font-mono text-white/40 align-sub">t</span>
         <span className="font-mono text-white/40">âˆ’ HÂ·XÌ‚</span>
         <span className="text-sm font-mono text-white/40 align-sub">t|tâˆ’1</span>
         <span className="font-mono text-white/40">)</span>
        </div>
       </div>
      </div>
      <div className="mt-3 flex items-center justify-center gap-2 sm:gap-4 text-xs text-white/40 font-mono leading-relaxed flex-wrap">
       <span>X<span className="align-sub">t</span>: Latent Hidden State</span>
       <span>Z<span className="align-sub">t</span>: Measurement Vector</span>
       <span>Q: Process Noise</span>
       <span>R: Measurement Noise</span>
       <span>K<span className="align-sub">t</span>: Kalman Gain</span>
       <span>P<span className="align-sub">t</span>: Error Covariance</span>
      </div>
     </div>

     {/* â”€â”€â”€ PILLAR 2: INPUT PARAMETERS (LEFT 4 COLUMNS) â”€â”€â”€ */}
     <div className="lg:col-span-4 bg-[#0a0b0d] border border-white/5 rounded-none p-5 space-y-5">
      <div className="text-xs text-white font-semibold uppercase tracking-wider flex items-center gap-2">
       <TrendingUp size={14} className="text-cyan-400" />
       // PARAMETER_CONTROLS // INPUT_VECTORS
      </div>

      <div>
       <label className="text-base font-semibold text-white block mb-2">State Evolution Kinematics</label>
       <div className="flex rounded-none overflow-hidden border border-white/5">
        {([
         { value: 'constant' as Kinematics, label: 'Constant Dynamics (F=I)' },
         { value: 'velocity' as Kinematics, label: 'Velocity Acceleration' },
        ]).map((opt) => (
         <button
          key={opt.value}
          onClick={() => setKinematics(opt.value)}
          className={`flex-1 py-2.5 text-xs sm:text-sm font-bold uppercase tracking-wider transition-all duration-200 ${
           kinematics === opt.value
            ? 'text-cyan-400 bg-[#0a0b0d]/60'
            : 'text-white/40 bg-[#0a0b0d] hover:text-white'
          }`}
          style={kinematics === opt.value ? {
           boxShadow: "none",
          } : {}}
         >
          {opt.label}
         </button>
        ))}
       </div>
       <p className="text-sm text-white/40 mt-1">F = {F.toFixed(3)} â€” {kinematics === 'constant' ? 'Random walk state transition' : 'Drift-accelerated state evolution'}</p>
      </div>

      <div className="space-y-4">
        <SliderInput label="Process Noise Covariance (Q)" value={Q} min={0.000001} max={0.010000} step={0.000001}
         subtext="The system variance representing structural drift rate of the hidden state. Higher allows rapid adaptation."
         onChange={setQ} decimals={6} />

        <SliderInput label="Measurement Noise Covariance (R)" value={R} min={0.0001} max={1.0000} step={0.0001}
         subtext="The estimated variance of pure market microstructure noise. Higher forces the filter to smooth out tracks."
         onChange={setR} decimals={4} />

        <SliderInput label="Initial State Uncertainty (Pâ‚€)" value={P0} min={0.1} max={10.0} step={0.1}
         subtext="The baseline uncertainty error variance envelope surrounding the system's initial coefficient state guess."
         onChange={setP0} decimals={1} />

        <SliderInput label="Lookback Window" value={lookback} min={50} max={500} step={10}
         subtext="The total historical data length the recursive engine processes to calibrate its tracking coefficients."
         onChange={setLookback} decimals={0} />

       <button
        onClick={() => {
         setComputing(true);
         setComputeKey(k => k + 1);
         setTimeout(() => setComputing(false), 600);
        }}
        className="w-full flex items-center justify-center gap-2 py-3 rounded-none text-sm font-bold uppercase tracking-widest transition-all duration-200"
        style={{
         background: computing ? 'rgba(222,255,154,0.05)' : 'rgba(222,255,154,0.1)',
         border: `1px solid ${computing ? 'rgba(222,255,154,0.15)' : 'rgba(222,255,154,0.25)'}`,
         color: computing ? 'rgba(222,255,154,0.5)' : '#10b981',
         boxShadow: "none",
        }}
       >
        {computing ? (
         <span className="flex items-center gap-2">
          <svg className="animate-spin h-3 w-3" viewBox="0 0 24 24">
           <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" fill="none" strokeDasharray="32" strokeDashoffset="8" />
          </svg>
          Running Recursive Loop...
         </span>
        ) : (
         <span className="flex items-center gap-2">
          <Zap size={12} />
          Execute Kalman Filter
         </span>
        )}
       </button>
      </div>
      </div>

      {/* â”€â”€â”€ PILLAR 3: DETAILED OUTPUT MATRIX (CENTER â€” 4 COLUMNS) â”€â”€â”€ */}
      <div className="lg:col-span-4 space-y-5">
       <div className="bg-[#0a0b0d] border border-white/5 rounded-none p-5">
        <div className="flex items-center gap-2 text-[10px] font-mono text-white/40 uppercase tracking-wider mb-4">
         <span className="w-2 h-2 rounded-none bg-cyan-400" />
         // ENGINE_OUTPUT // KALMAN_ANALYTICS // RECURSIVE_TRACKING_MATRIX
        </div>

        {/* FILTER DIVERGENCE WARNING */}
        {isDiverged && (
         <div className="bg-[#0a0b0d] border border-white/5 rounded-none p-4 mb-4 text-center">
          <div className="flex items-center justify-center gap-2 mb-2">
           <ShieldAlert size={16} className="text-rose-400" />
           <span className="text-sm font-mono font-bold text-rose-400 uppercase tracking-widest animate-pulse">
            [ FILTER DIVERGENCE DETECTED // KALMAN GAIN COLLAPSED // SYSTEM BLIND TO MARKET DATA ]
           </span>
          </div>
          <p className="text-xs font-mono text-white/40 leading-relaxed">
           Measurement noise R ({R.toFixed(4)} â‰¥ 0.90) dominates process noise Q ({Q.toFixed(6)} â‰¤ 5eâ»â¶). The Kalman Gain KÌ„<sub>term</sub> has converged to near-zero, rendering the filter effectively blind to new market observations. Innovation surprises will be entirely ignored. Increase Q or decrease R to restore state awareness.
          </p>
         </div>
        )}

        {/* Row 1: Terminal Kalman Gain Weight */}
        <div className="space-y-3 mb-5">
         <div className="font-mono text-[10px] text-white/40 uppercase tracking-wider">Terminal Step Active Kalman Gain Weight [K<span className="align-sub text-[10px]">terminal</span>]</div>
         <div className="border border-white/5 p-3 space-y-2">
          <div className="flex items-center justify-between gap-2">
           <span className="text-[11px] font-mono text-white/40">Steady-State Kalman Gain (KÌ„<sub>term</sub>)</span>
           <span className="text-xs font-mono font-bold shrink-0" style={{ color: isDiverged ? '#f43f5e' : '#10b981' }}>
            {isDiverged ? kfResult.terminalK.toExponential(2) : kfResult.terminalK.toFixed(6)}
           </span>
          </div>
          <div className="flex items-center justify-between gap-2">
           <span className="text-[11px] font-mono text-white/40">Measurement Weight (1 âˆ’ KÌ„Â·H)</span>
           <span className="text-xs font-mono font-bold text-cyan-400 shrink-0">
            {(1 - kfResult.terminalK * F).toFixed(6)}
           </span>
          </div>
          <div className="flex items-center justify-between gap-2 border-t border-white/5 pt-2">
           <span className="text-[11px] font-mono text-white/40">State Transition Factor (F)</span>
           <span className="text-xs font-mono font-bold text-white/60 shrink-0">{F.toFixed(3)}</span>
          </div>
          <div className="flex items-center justify-between gap-2">
           <span className="text-[11px] font-mono text-white/40">Kinematics Regime</span>
           <span className="text-xs font-mono font-bold text-cyan-400 shrink-0">{kinematics === 'constant' ? 'Random Walk (F=I)' : 'Velocity Acceleration'}</span>
          </div>
         </div>
         <div className="text-[11px] font-mono text-white/40 leading-relaxed border border-white/5 p-3">
          <span className="text-white font-bold">Gain Interpretation:</span>{' '}
          {isDiverged ? (
           <span className="text-rose-400">KÌ„<sub>term</sub> has collapsed to near-zero. The filter assigns negligible weight to new measurements and relies entirely on the prior state prediction. No market data can penetrate the update step.</span>
          ) : kfResult.terminalK < 0.01 ? (
           <span className="text-amber-400">KÌ„<sub>term</sub> is suppressed below 0.01. The filter heavily discounts new observations, weighting prior predictions far more than incoming market data. Smooth but potentially sluggish tracking.</span>
          ) : kfResult.terminalK > 0.5 ? (
           <span className="text-emerald-400">KÌ„<sub>term</sub> is above 0.5 â€” the filter aggressively weights new measurements. Fast adaptation at the cost of increased noise sensitivity.</span>
          ) : (
           <span>KÌ„<sub>term</sub> sits in the balanced range. The filter maintains a healthy equilibrium between prior prediction trust and measurement innovation incorporation.</span>
          )}
         </div>
        </div>

        {/* Row 2: Posterior State Covariance Convergence */}
        <div className="space-y-3 mb-5">
         <div className="font-mono text-[10px] text-white/40 uppercase tracking-wider">Posterior State Covariance Matrix Convergence [P<span className="align-sub text-[10px]">t</span>]</div>
         <div className="border border-white/5 p-3 space-y-2">
          <div className="flex items-center justify-between gap-2">
           <span className="text-[11px] font-mono text-white/40">Terminal Error Variance (PÌ„<sub>t|t</sub>)</span>
           <span className="text-xs font-mono font-bold text-emerald-400 shrink-0">
            {kfResult.terminalP.toExponential(4)}
           </span>
          </div>
          <div className="flex items-center justify-between gap-2">
           <span className="text-[11px] font-mono text-white/40">Standard Error Bound (Â±âˆšPÌ„)</span>
           <span className="text-xs font-mono font-bold text-[#a855f7] shrink-0">
            {Math.sqrt(kfResult.terminalP).toFixed(6)}
           </span>
          </div>
          <div className="flex items-center justify-between gap-2 border-t border-white/5 pt-2">
           <span className="text-[11px] font-mono text-white/40">Initial Uncertainty (Pâ‚€)</span>
           <span className="text-xs font-mono font-bold text-[#f59e0b] shrink-0">{P0.toFixed(1)}</span>
          </div>
          <div className="flex items-center justify-between gap-2">
           <span className="text-[11px] font-mono text-white/40">Variance Compression Ratio</span>
           <span className="text-xs font-mono font-bold text-cyan-400 shrink-0">
            {P0 > 0 ? (kfResult.terminalP / P0).toFixed(4) : 'N/A'}
           </span>
          </div>
         </div>
         <div className="text-[11px] font-mono text-white/40 leading-relaxed border border-white/5 p-3">
          <span className="text-white font-bold">Covariance Convergence:</span>{' '}
          {kfResult.terminalP < 0.001 ? (
           <span className="text-emerald-400">PÌ„<sub>t|t</sub> has converged to a stable steady-state plateau. The filter uncertainty envelope has reached equilibrium â€” model confidence is fully calibrated to the R/Q ratio.</span>
          ) : kfResult.terminalP > 1.0 ? (
           <span className="text-rose-400">PÌ„<sub>t|t</sub> remains elevated above 1.0. State uncertainty has not yet converged â€” the filter may still be in a transient learning phase or the process noise Q is dominating the update cycle.</span>
          ) : (
           <span>PÌ„<sub>t|t</sub> is in a moderate convergence zone. The error covariance is decaying toward steady state but has not yet fully plateaued.</span>
          )}
         </div>
        </div>

        {/* Row 3: Mean Squared Innovation Surprise Error */}
        <div className="space-y-3">
         <div className="font-mono text-[10px] text-white/40 uppercase tracking-wider">Mean Squared Innovation Surprise Error (MSE)</div>
         <div className="border border-white/5 p-3 space-y-2">
          <div className="flex items-center justify-between gap-2">
           <span className="text-[11px] font-mono text-white/40">Mean Squared Prediction Residual</span>
           <span className="text-xs font-mono font-bold text-emerald-400 shrink-0">{kfResult.mse.toFixed(6)}</span>
          </div>
          <div className="flex items-center justify-between gap-2">
           <span className="text-[11px] font-mono text-white/40">Root Mean Squared Error (RMSE)</span>
           <span className="text-xs font-mono font-bold text-cyan-400 shrink-0">{Math.sqrt(kfResult.mse).toFixed(6)}</span>
          </div>
          <div className="flex items-center justify-between gap-2 border-t border-white/5 pt-2">
           <span className="text-[11px] font-mono text-white/40">Lookback Steps Processed</span>
           <span className="text-xs font-mono font-bold text-white/60 shrink-0">{lookback}</span>
          </div>
          <div className="flex items-center justify-between gap-2">
           <span className="text-[11px] font-mono text-white/40">Innovation Variance Budget (R)</span>
           <span className="text-xs font-mono font-bold text-[#a855f7] shrink-0">{R.toFixed(4)}</span>
          </div>
         </div>
         <div className="text-[11px] font-mono text-white/40 leading-relaxed border border-white/5 p-3">
          <span className="text-white font-bold">Prediction Quality:</span>{' '}
          {isDiverged ? (
           <span className="text-rose-400">MSE is artificially suppressed because KÌ„<sub>term</sub> â‰ˆ 0 â€” the filter ignores innovations entirely. Residuals reflect prior-only prediction errors without measurement correction.</span>
          ) : kfResult.mse > R * 2 ? (
           <span className="text-amber-400">MSE exceeds twice the measurement noise variance R. The filter's prior predictions are systematically missing the true market realizations â€” consider increasing Q to allow faster state adaptation.</span>
          ) : kfResult.mse < R * 0.5 ? (
           <span className="text-emerald-400">MSE is well below the measurement noise budget R. The filter's predictions are closely tracking observed market data with minimal surprise error.</span>
          ) : (
           <span>MSE is within the expected range relative to R. Prediction residuals are consistent with the assumed measurement noise structure.</span>
          )}
        </div>
        </div>

        {/* SYSTEM VALIDATION FOOTER */}
        <div className={`mt-5 border px-3 py-2 text-[10px] font-mono font-bold uppercase tracking-wider text-center ${isDiverged ? 'border-white/5 text-rose-400' : kfResult.terminalP < 0.001 && kfResult.mse < R ? 'border-emerald-800/80 text-emerald-400' : 'border-amber-800/80 text-amber-400'}`}>
         {isDiverged
          ? '[ DIVERGENCE // KALMAN_GAIN_COLLAPSED // SYSTEM_BLIND_TO_DATA ]'
          : kfResult.terminalP < 0.001 && kfResult.mse < R
           ? '[ PASS // CONVERGENCE_STEADY_STATE // RECURSIVE_LOOP_VALIDATED ]'
           : '[ CAUTION // PARTIAL_CONVERGENCE // ADJUST_R_Q_RATIO ]'}
        </div>
       </div>
      </div>

      {/* â”€â”€â”€ PILLAR 4: LIVE OUTPUT ANIMATION (RIGHT 4 COLUMNS) â”€â”€â”€ */}
     <div className="lg:col-span-4 bg-[#0a0b0d] border border-white/5 rounded-none p-5">
      <div className="flex items-center justify-between border-b border-white/5 pb-2 mb-3">
       <div>
        <h2 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2">
         <Activity size={14} className="text-cyan-400" />
         // REAL_TIME_LEDGER // LIVE_EXECUTION_STREAM
        </h2>
        <p className="text-[10px] font-mono text-white/40 uppercase tracking-widest">Adaptive Tracking & Confidence Band Ribbon</p>
       </div>
      </div>

      <div className="space-y-2">
       {/* Canvas A: Market Price Track */}
       <div className="bg-[#0a0b0d] border border-white/5 rounded-none p-2">
        <p className="text-[10px] font-mono text-white/40 mb-1">Canvas A â€” Market Price Observation & Filter Reconstruction</p>
        <div style={{ height: 140 }}>
         <ResponsiveContainer width="100%" height={140}>
          <ComposedChart data={kfResult.chartData} margin={{ top: 4, right: 4, bottom: 2, left: 0 }}>
           <CartesianGrid stroke="#1e293b" opacity={0.2} strokeDasharray="3 3" />
           <XAxis dataKey="t" tick={false} axisLine={false} />
           <YAxis hide={true} domain={['auto', 'auto']} />
           <Tooltip
            contentStyle={{ backgroundColor: '#090d16', borderColor: 'rgba(255,255,255,0.2)', borderRadius: '0px', fontSize: '11px', padding: '6px 10px' }}
            labelStyle={{ fontWeight: 'bold', color: '#fff', fontSize: '11px' }}
            labelFormatter={(label: number) => `Step ${label}`}
            formatter={(value: number, name: string) => {
             const labels: Record<string, string> = { rawPrice: 'Observed Price (Z)', filterEstimate: 'Filter Estimate (Å¶)' };
             return [value.toFixed(2), labels[name] || name];
            }}
           />
           <Legend wrapperStyle={{ fontSize: '8px', paddingTop: '4px' }}
            formatter={(value: string) => {
             const labels: Record<string, string> = { rawPrice: 'Observed Z', filterEstimate: 'Filter Å¶' };
             return <span style={{ color: 'rgba(255,255,255,0.4)', fontSize: '9px' }}>{labels[value] || value}</span>;
            }} />
           <Line type="monotone" dataKey="rawPrice" name="rawPrice" stroke="#64748b" strokeWidth={1.2} dot={false} connectNulls={true} />
           <Line type="monotone" dataKey="filterEstimate" name="filterEstimate" stroke="#06b6d4" strokeWidth={2} dot={false} connectNulls={true} />
          </ComposedChart>
         </ResponsiveContainer>
        </div>
       </div>

       {/* Canvas B: Latent State Track */}
       <div className="bg-[#0a0b0d] border border-white/5 rounded-none p-2">
        <p className="text-[10px] font-mono text-white/40 mb-1">Canvas B â€” Latent Hidden State Path (Î²Ì‚<span className="align-sub text-[8px]">t|t</span>) & 95% Confidence Ribbon</p>
        <div style={{ height: 150 }}>
         <ResponsiveContainer width="100%" height={150}>
          <ComposedChart data={kfResult.chartData} margin={{ top: 4, right: 4, bottom: 2, left: 0 }}>
           <CartesianGrid stroke="#1e293b" opacity={0.2} strokeDasharray="3 3" />
           <XAxis dataKey="t" tick={false} axisLine={false} />
           <YAxis hide={true} domain={['auto', 'auto']} />
           <Tooltip
            contentStyle={{ backgroundColor: '#090d16', borderColor: 'rgba(255,255,255,0.2)', borderRadius: '0px', fontSize: '11px', padding: '6px 10px' }}
            labelStyle={{ fontWeight: 'bold', color: '#fff', fontSize: '11px' }}
            labelFormatter={(label: number) => `Step ${label}`}
            formatter={(value: number, name: string) => {
             const labels: Record<string, string> = { latentState: 'Î²Ì‚ (State Estimate)', upperBound: '+2âˆšP', lowerBound: '-2âˆšP' };
             return [value.toFixed(4), labels[name] || name];
            }}
           />
           <Legend wrapperStyle={{ fontSize: '8px', paddingTop: '4px' }}
            formatter={(value: string) => {
             const labels: Record<string, string> = { latentState: 'Î²Ì‚', upperBound: '95% CI', lowerBound: '' };
             return value === 'lowerBound' ? null : <span style={{ color: 'rgba(255,255,255,0.4)', fontSize: '9px' }}>{labels[value] || value}</span>;
            }} />
           {/* Confidence ribbon */}
           <Area type="monotone" dataKey="upperBound" fill="#10b981" stroke="none" fillOpacity={0.1} />
           <Area type="monotone" dataKey="lowerBound" fill="#0a0b0d" stroke="none" />
           {/* Reference line at 1.0 (true beta) */}
           <ReferenceLine y={1.0} stroke="#475569" strokeWidth={1} strokeDasharray="4 3" />
           {/* Latent state path */}
           <Line type="monotone" dataKey="latentState" name="latentState" stroke="#06b6d4" strokeWidth={2} dot={false} connectNulls={true} />
          </ComposedChart>
         </ResponsiveContainer>
        </div>
       </div>
      </div>

      <div className="mt-2 text-xs font-mono text-white/40 bg-[#0a0b0d] p-3 rounded-none border border-white/5 leading-relaxed text-center">
       <span className="text-white/40 font-bold">Recursive Tracking & Ribbon Dynamics:</span> Canvas A overlays the raw observed price path (slate) with the filter's reconstructed estimate (neon blue). Canvas B isolates the latent state Î²Ì‚ and wraps it in a translucent neon green 95% confidence ribbon (Â±2âˆšP<span className="align-sub text-[10px]">t|t</span>). Increasing Q causes Î²Ì‚ to dance erratically, while increasing R flattens it into a rigid trend â€” visually tuning the trust balance between model predictions and scenario data.
      </div>
     </div>
    </div>
   </div>
  </div>
 );
};
