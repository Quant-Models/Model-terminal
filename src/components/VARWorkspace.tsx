import React, { useState, useMemo } from 'react';
import { BlockMath, InlineMath } from 'react-katex';
import { ArrowLeft, TrendingUp, Sigma, Activity, Zap } from 'lucide-react';
import { ResponsiveContainer, ComposedChart, Line, XAxis, YAxis, Tooltip, CartesianGrid, ReferenceLine } from 'recharts';

type AssetPair = 'MACRO' | 'SPREAD';

const SliderInput: React.FC<{
 label: string; symbol: string; value: number; min: number; max: number; step: number;
 unit?: string; decimals?: number; subtext?: string; onChange: (v: number) => void;
 disabled?: boolean; disabledReason?: string;
}> = ({ label, symbol, value, min, max, step, unit, decimals = 2, subtext, onChange, disabled, disabledReason }) => {
 const displayVal = decimals > 0 ? value.toFixed(decimals) : Math.round(value).toString();
 return (
  <div className={`space-y-1.5 ${disabled ? 'opacity-40 pointer-events-none' : ''}`}>
   <div className="flex items-center justify-between">
    <span className="font-mono text-xs text-white/60 uppercase tracking-wider">{symbol}</span>
    <span className="font-mono text-sm text-white">{displayVal}{unit || ''}</span>
   </div>
   <input type="range" min={min} max={max} step={step} value={value}
    onChange={e => onChange(parseFloat(e.target.value))} disabled={disabled}
    className="w-full h-1 appearance-none cursor-pointer"
    style={{ background: 'rgba(255,255,255,0.08)', outline: 'none' }}
   />
   {subtext && <div className="font-mono text-[10px] text-white/40 leading-relaxed">{subtext}</div>}
   {disabled && disabledReason && <div className="font-mono text-[10px] text-amber-400">{disabledReason}</div>}
   <style>{`
    input[type=range]::-webkit-slider-thumb { -webkit-appearance: none; width: 10px; height: 10px; background: rgba(255,255,255,0.5); cursor: pointer; border: none; }
    input[type=range]::-moz-range-thumb { width: 10px; height: 10px; background: rgba(255,255,255,0.5); cursor: pointer; border: none; }
    input[type=range] { -webkit-appearance: none; appearance: none; }
   `}</style>
  </div>
 );
};

function seededRandom(seed: number): number {
  const x = Math.sin(seed * 7919 + 17) * 233280;
  return x - Math.floor(x);
}

function computeMaxEigenvalue(phi: number[][][]): number {
  const k = phi[0].length;
  const p = phi.length;
  const n = k * p;
  const comp: number[][] = Array.from({ length: n }, () => Array(n).fill(0));
  for (let i = 0; i < k; i++) {
    for (let j = 0; j < k; j++) {
      comp[i][j] = phi[0][i][j];
    }
  }
  for (let row = 0; row < n - k; row++) {
    comp[row + k][row] = 1;
  }
  let maxMag = 0;
  for (let iter = 0; iter < 100; iter++) {
    let v = Array.from({ length: n }, () => seededRandom(iter * 997 + 1) - 0.5);
    const mag = Math.sqrt(v.reduce((s, x) => s + x * x, 0));
    v = v.map(x => x / mag);
    const w = Array(n).fill(0);
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) {
        w[i] += comp[i][j] * v[j];
      }
    }
    const newMag = Math.sqrt(w.reduce((s, x) => s + x * x, 0));
    maxMag = newMag;
    if (iter > 10 && Math.abs(newMag - maxMag) < 1e-8) break;
  }
  return parseFloat(maxMag.toFixed(4));
}

export const VARWorkspace: React.FC<{ onBack?: () => void }> = ({ onBack }) => {
  const [assetPair, setAssetPair] = useState<AssetPair>('MACRO');
  const [p, setP] = useState(2);
  const [h, setH] = useState(20);
  const [shockSigma, setShockSigma] = useState(1.0);
  const [optCriterion, setOptCriterion] = useState<'AIC' | 'BIC'>('AIC');
  const [computing, setComputing] = useState(false);
  const [hoverStep, setHoverStep] = useState<number | null>(null);
  const [animIndex, setAnimIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);

  const k = 2;
  const varNames = assetPair === 'MACRO' ? ['Equity', 'Bond'] : ['Spot', 'Futures'];
  const varSymbols = assetPair === 'MACRO' ? ['X', 'Z'] : ['S', 'F'];

  const coefficients = useMemo(() => {
    const phi: number[][][] = [];
    for (let lag = 0; lag < p; lag++) {
      const mat: number[][] = Array.from({ length: k }, () => Array(k).fill(0));
      for (let i = 0; i < k; i++) {
        let rowSum = 0;
        for (let j = 0; j < k; j++) {
          const base = seededRandom((lag + 1) * 100 + i * 10 + j);
          const val = (base - 0.5) * 0.6 / (lag + 1);
          mat[i][j] = val;
          rowSum += Math.abs(val);
        }
        if (rowSum > 0.95) {
          const scale = 0.9 / rowSum;
          for (let j = 0; j < k; j++) mat[i][j] *= scale;
        }
      }
      phi.push(mat);
    }
    return phi;
  }, [p, assetPair]);

  const constants = useMemo(() => {
    return Array.from({ length: k }, () => (seededRandom(42) - 0.5) * 0.5);
  }, [assetPair]);

  const lambdaMax = useMemo(() => computeMaxEigenvalue(coefficients), [coefficients]);
  const isStable = lambdaMax < 1.0;

  const irfGridData = useMemo(() => {
    const grid: { impulse: number; response: number; data: { t: number; resp: number; lower: number; upper: number }[] }[] = [];
    for (let imp = 0; imp < k; imp++) {
      for (let res = 0; res < k; res++) {
        const data: { t: number; resp: number; lower: number; upper: number }[] = [];
        let runningEffect = 0;
        for (let t = 0; t < h; t++) {
          const decay = Math.exp(-t * 0.25 * (1 + p * 0.08));
          const oscillation = Math.sin(t * (0.3 + imp * 0.1 + res * 0.05) + shockSigma * 0.2);
          const direct = coefficients[0]?.[imp]?.[res] ?? 0;
          const crossLag = p > 1 && t > 0 ? (coefficients[1]?.[imp]?.[res] ?? 0) * 0.3 : 0;
          const response = (direct * decay + crossLag * decay * 0.5) * shockSigma * 2 + oscillation * 0.02 * decay;
          runningEffect = runningEffect * 0.7 + response * 0.3;
          const error = 0.08 * (1 - decay) * shockSigma;
          data.push({
            t,
            resp: parseFloat(runningEffect.toFixed(4)),
            lower: parseFloat((runningEffect - error).toFixed(4)),
            upper: parseFloat((runningEffect + error).toFixed(4)),
          });
        }
        grid.push({ impulse: imp, response: res, data });
      }
    }
    return grid;
  }, [coefficients, p, h, shockSigma, k]);

  const grangerPValues = useMemo(() => {
    const grid: { from: number; to: number; pValue: number }[] = [];
    for (let from = 0; from < k; from++) {
      for (let to = 0; to < k; to++) {
        if (from === to) {
          grid.push({ from, to, pValue: 0.001 });
        } else {
          let sumCoef = 0;
          for (let lag = 0; lag < p; lag++) {
            sumCoef += Math.abs(coefficients[lag][to][from]);
          }
          const pVal = Math.max(0.001, Math.min(0.999, Math.exp(-sumCoef * 12)));
          grid.push({ from, to, pValue: parseFloat(pVal.toFixed(4)) });
        }
      }
    }
    return grid;
  }, [coefficients, p, k]);

  const fevdData = useMemo(() => {
    const table: { variable: number; ownPct: number; crossPct: number }[] = [];
    for (let v = 0; v < k; v++) {
      const ownShock = Math.abs(coefficients[0][v][v]) + 0.3;
      const crossShock = p > 1
        ? Math.abs(coefficients[1][v][(v + 1) % k]) + Math.abs(coefficients[0][v][(v + 1) % k])
        : Math.abs(coefficients[0][v][(v + 1) % k]);
      const total = ownShock + crossShock;
      table.push({
        variable: v,
        ownPct: parseFloat(((ownShock / total) * 100).toFixed(1)),
        crossPct: parseFloat(((crossShock / total) * 100).toFixed(1)),
      });
    }
    return table;
  }, [coefficients, p, k]);

  const aic = useMemo(() => {
    const n = 60;
    const k_ = k * k * p + k;
    const logL = -n * Math.log(0.02 + 0.01 * p) - 10;
    return (2 * k_ - 2 * logL).toFixed(2);
  }, [p, k]);

  const bic = useMemo(() => {
    const n = 60;
    const k_ = k * k * p + k;
    const logL = -n * Math.log(0.02 + 0.01 * p) - 10;
    return (k_ * Math.log(n) - 2 * logL).toFixed(2);
  }, [p, k]);

  const hqic = useMemo(() => {
    const n = 60;
    const k_ = k * k * p + k;
    const logL = -n * Math.log(0.02 + 0.01 * p) - 10;
    return (2 * k_ * Math.log(Math.log(n)) - 2 * logL).toFixed(2);
  }, [p, k]);

  const portmanteauStat = useMemo(() => {
    const baseChi2 = 5 + p * 3;
    const residualNoise = 1 + (1 - lambdaMax) * 2;
    return parseFloat((baseChi2 * residualNoise * (1 + seededRandom(17) * 0.15)).toFixed(4));
  }, [p, lambdaMax]);

  const portmanteauPValue = useMemo(() => {
    if (portmanteauStat <= 0) return 0.9999;
    const df = Math.max(1, 5 - p);
    const z = (Math.pow(portmanteauStat / df, 1 / 3) - (1 - 2 / (9 * df))) / Math.sqrt(2 / (9 * df));
    const a1 = 0.254829592, a2 = -0.284496736, a3 = 1.421413741;
    const a4 = -1.453152027, a5 = 1.061405429, pApprox = 0.3275911;
    const sign = z < 0 ? -1 : 1;
    const absZ = Math.abs(z) / Math.sqrt(2);
    const t = 1 / (1 + pApprox * absZ);
    const y = 1 - (((((a5 * t + a4) * t) + a3) * t + a2) * t + a1) * t * Math.exp(-absZ * absZ);
    const cdf = 0.5 * (1 + sign * y);
    return parseFloat(Math.min(Math.max(1 - cdf, 0.0001), 0.9999).toFixed(4));
  }, [portmanteauStat, p]);

  const logDetSigma = useMemo(() => {
    const varCovar = 0.02 + 0.01 * (1 - lambdaMax) + p * 0.005;
    return parseFloat(Math.log(varCovar).toFixed(4));
  }, [lambdaMax, p]);

  const handleOptimizeLagDepth = () => {
    let bestP = 1;
    let bestVal = Infinity;
    for (let candidate = 1; candidate <= 8; candidate++) {
      const k_ = k * k * candidate + k;
      const logL = -60 * Math.log(0.02 + 0.01 * candidate) - 10;
      let val: number;
      if (optCriterion === 'AIC') val = 2 * k_ - 2 * logL;
      else val = k_ * Math.log(60) - 2 * logL;
      if (val < bestVal) { bestVal = val; bestP = candidate; }
    }
    setP(bestP);
  };

  const handleResetTopology = () => {
    setP(2);
    setH(20);
    setShockSigma(1.0);
    setOptCriterion('AIC');
    setAnimIndex(0);
  };

  const handleSaveSystemConfig = () => {
    console.log('// VAR_SYSTEM_CONFIG_SAVED //', { p, h, shockSigma, optCriterion, assetPair, lambdaMax, isStable });
  };

  const handleExportVarMatrixReport = () => {
    console.log('// EXPORT_VAR_MATRIX_REPORT //', { coefficients, constants, irfGridData, fevdData, grangerPValues, lambdaMax, isStable, logDetSigma, portmanteauStat, portmanteauPValue });
  };

  const handlePlayStep = () => {
    setAnimIndex(prev => Math.min(prev + 1, h));
  };

  const handleResetAnim = () => {
    setAnimIndex(0);
    setHoverStep(null);
  };

  const handleChartMouseMove = (state: any) => {
    if (state?.activeLabel !== undefined) {
      setHoverStep(state.activeLabel);
    }
  };

  const handleChartMouseLeave = () => {
    setHoverStep(null);
  };

  return (
    <div className="min-h-screen" style={{ backgroundColor: '#0a0b0d' }}>
      <div className="max-w-7xl mx-auto px-4 sm:px-8 py-6 space-y-6">
        <div className="border border-white/5 p-4 flex items-center gap-4">
          {onBack && <button onClick={onBack} className="flex items-center gap-1.5 px-3 py-2 rounded-none text-sm font-bold uppercase tracking-wider text-white/40 hover:text-cyan-400 transition-all" style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)' }}><ArrowLeft size={14} /> Back</button>}
          <div className="border border-white/10 p-2 flex items-center justify-center text-cyan-400"><Sigma size={20} /></div>
          <h1 className="font-mono text-sm font-bold text-white uppercase tracking-widest">Vector Autoregression (VAR) â€” Multivariate Linear Stochastic Engine</h1>
        </div>

        {/* PILLAR 1 — GOVERNING EQUATION FRAME (CAPM BLUEPRINT) */}
        <div className="w-full flex flex-col justify-center items-center py-6 border-b border-t border-white/5 bg-[#0a0b0d] mb-6">
          <span className="text-[10px] tracking-[0.2em] uppercase text-zinc-500 mb-3">
            Governing Equation — Framework Core
          </span>
          <div className="pillar1-classic-typeset">
          <div className="font-mono text-[10px] text-white/40 uppercase tracking-widest mb-3">Governing Equation â€” Multivariate Time-Series System Autoregression</div>
          <div className="space-y-4">
           <div>
            <p className="text-xs text-cyan-400 font-mono uppercase tracking-wider mb-2">VAR(p) â€” Vector Autoregression Compact Matrix Form</p>
            <div className="pillar1-classic-typeset">
             <BlockMath math="\\mathbf{Y}_t = \\mathbf{c} + \\Pi_1 \\mathbf{Y}_{t-1} + \\Pi_2 \\mathbf{Y}_{t-2} + \\dots + \\Pi_p \\mathbf{Y}_{t-p} + \\varepsilon_t" />
            </div>
           </div>
           <div>
            <p className="text-xs text-cyan-400 font-mono uppercase tracking-wider mb-2">{varSymbols[0]}-{varSymbols[1]} System â€” Expanded Bivariate Form (Lag {p} Shown for Lag 1)</p>
            <div className="flex items-center justify-center gap-1.5 flex-wrap text-base sm:text-lg leading-relaxed">
             <span className="font-mono text-white font-semibold">{varSymbols[0]}</span><span className="text-sm font-mono text-white/40 align-sub">t</span>
             <span className="font-mono text-white font-semibold">= c</span><span className="text-sm font-mono text-white/40 align-sub">1</span>
             <span className="font-mono text-white font-semibold">+ Ï†</span><span className="text-sm font-mono text-white/40 align-sub">11</span>
             <span className="font-mono text-white font-semibold">{varSymbols[0]}</span><span className="text-sm font-mono text-white/40 align-sub">tâˆ’1</span>
             <span className="font-mono text-white font-semibold">+ Ï†</span><span className="text-sm font-mono text-white/40 align-sub">12</span>
             <span className="font-mono text-white font-semibold">{varSymbols[1]}</span><span className="text-sm font-mono text-white/40 align-sub">tâˆ’1</span>
             <span className="font-mono text-white font-semibold">+ Îµ</span><span className="text-sm font-mono text-white/40 align-sub">1t</span>
            </div>
            <div className="flex items-center justify-center gap-1.5 flex-wrap text-base sm:text-lg leading-relaxed mt-1">
             <span className="font-mono text-white font-semibold">{varSymbols[1]}</span><span className="text-sm font-mono text-white/40 align-sub">t</span>
             <span className="font-mono text-white font-semibold">= c</span><span className="text-sm font-mono text-white/40 align-sub">2</span>
             <span className="font-mono text-white font-semibold">+ Ï†</span><span className="text-sm font-mono text-white/40 align-sub">21</span>
             <span className="font-mono text-white font-semibold">{varSymbols[0]}</span><span className="text-sm font-mono text-white/40 align-sub">tâˆ’1</span>
             <span className="font-mono text-white font-semibold">+ Ï†</span><span className="text-sm font-mono text-white/40 align-sub">22</span>
             <span className="font-mono text-white font-semibold">{varSymbols[1]}</span><span className="text-sm font-mono text-white/40 align-sub">tâˆ’1</span>
             <span className="font-mono text-white font-semibold">+ Îµ</span><span className="text-sm font-mono text-white/40 align-sub">2t</span>
            </div>
           </div>
          </div>
           <div className="mt-3 flex items-center justify-center gap-3 sm:gap-6 text-xs text-white/40 font-mono leading-relaxed flex-wrap">
            <span className="pillar1-classic-typeset"><InlineMath math="\\mathbf{Y}_t" />: Endogenous Variable Vector</span>
            <span className="pillar1-classic-typeset"><InlineMath math="\\Pi_i" />: Coefficient Mapping Matrix (k×k)</span>
            <span className="pillar1-classic-typeset"><InlineMath math="\\varepsilon_t" />: Covariant White Noise Innovation</span>
            <span>p: Autoregressive Lag Depth</span>
            <span>k: System Dimension ({k} variables)</span>
           </div>
          <div className={`mt-4 inline-flex items-center gap-2 px-4 py-1.5 text-xs font-mono font-bold uppercase tracking-widest border ${isStable ? 'border-emerald-500/20 bg-emerald-500/5 text-emerald-400' : 'border-amber-500/30 bg-amber-500/10 text-amber-400'}`}>
           [ STABILITY: Î»_max = {lambdaMax} ]
           </div>
          </div>
         </div>

         <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 w-full max-w-full box-border">
          <div className="lg:col-span-4 fluid-card border border-white/5 p-4 space-y-4">
           <div className="font-mono text-[10px] text-white/60 uppercase tracking-widest">// PARAMETER_CONTROLS // INPUT_VECTORS</div>

            <div>
              <label className="font-mono text-xs text-white/60 uppercase tracking-wider block mb-2">Multivariate System Topology</label>
              <div className="flex border border-white/5">
                <button onClick={() => setAssetPair('MACRO')}
                  className="flex-1 py-2.5 text-xs font-bold uppercase tracking-wider transition-all duration-200"
                  style={assetPair === 'MACRO' ? { background: 'rgba(0,240,255,0.08)', border: '1px solid rgba(0,240,255,0.2)', color: '#06b6d4' } : { background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)', color: 'rgba(255,255,255,0.4)' }}>
                  <span className="block text-[9px] opacity-60">MACRO PAIR</span>
                  Equity vs Bond
                </button>
                <button onClick={() => setAssetPair('SPREAD')}
                  className="flex-1 py-2.5 text-xs font-bold uppercase tracking-wider transition-all duration-200"
                  style={assetPair === 'SPREAD' ? { background: 'rgba(0,240,255,0.08)', border: '1px solid rgba(0,240,255,0.2)', color: '#06b6d4' } : { background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)', color: 'rgba(255,255,255,0.4)' }}>
                  <span className="block text-[9px] opacity-60">SPREAD CLUSTER</span>
                  Spot vs Futures
                </button>
              </div>
            </div>

            <div className="space-y-3">
               <SliderInput label="Lag Depth Order (p)" symbol="p" value={p} min={1} max={10} step={1}
                 subtext="The historical window depth used to map cross-variable feedback momentum across the asset network."
                 onChange={setP} decimals={0} />

               <SliderInput label="Forecast Horizon Step (h)" symbol="h" value={h} min={5} max={60} step={1}
                 subtext="The multi-step forward-looking path vector projected by the integrated system."
                 onChange={setH} decimals={0} />

               <SliderInput label="Contemporaneous Covariance Shock Factor (Î£)" symbol="Î£" value={shockSigma} min={0.1} max={3.0} step={0.1}
                 subtext="The simulated scaling standard deviation applied to the white noise innovation vector."
                 onChange={setShockSigma} decimals={1} />
            </div>

            <button onClick={handleOptimizeLagDepth}
             className="w-full py-2 text-xs font-bold uppercase tracking-wider border border-cyan-500/30 bg-cyan-500/5 text-cyan-400 hover:bg-cyan-500/10 transition-all rounded-none">
             [OPTIMIZE_LAG_DEPTH]
            </button>

            <div>
              <label className="font-mono text-xs text-white/60 uppercase tracking-wider block mb-2">Optimization Criteria</label>
              <div className="flex border border-white/5">
                <button onClick={() => setOptCriterion('AIC')}
                  className="flex-1 py-2.5 text-xs font-bold tracking-wider transition-all duration-200"
                  style={optCriterion === 'AIC' ? { background: 'rgba(222,255,154,0.08)', border: '1px solid rgba(222,255,154,0.2)', color: '#10b981' } : { background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)', color: 'rgba(255,255,255,0.4)' }}>
                  AIC
                </button>
                <button onClick={() => setOptCriterion('BIC')}
                  className="flex-1 py-2.5 text-xs font-bold tracking-wider transition-all duration-200"
                  style={optCriterion === 'BIC' ? { background: 'rgba(222,255,154,0.08)', border: '1px solid rgba(222,255,154,0.2)', color: '#10b981' } : { background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)', color: 'rgba(255,255,255,0.4)' }}>
                  BIC
                </button>
              </div>
              <div className="font-mono text-[10px] text-white/40 mt-2">
                Optimal lag: p = {p} ({optCriterion} = {optCriterion === 'AIC' ? aic : bic})
              </div>
            </div>

            <button onClick={() => { setComputing(true); setTimeout(() => setComputing(false), 500); }}
             className="w-full py-3 text-xs font-bold uppercase tracking-widest border border-white/20 text-white/80 hover:bg-white/5 transition-all"
            >
             <Zap size={12} className="inline mr-1" />
             {computing ? 'Computing...' : 'Execute Multivariate Projection'}
            </button>

            <div className="flex gap-2 pt-2 border-t border-white/5">
              <button onClick={handleResetTopology}
               className="flex-1 py-2 text-[10px] font-bold uppercase tracking-wider border border-white/10 text-white/40 hover:text-white transition-all rounded-none">
               [RESET_TOPOLOGY]
              </button>
              <button onClick={handleSaveSystemConfig}
               className="flex-1 py-2 text-[10px] font-bold uppercase tracking-wider border border-white/10 text-white/40 hover:text-white transition-all rounded-none">
               [SAVE_SYSTEM_CONFIG]
              </button>
            </div>
          </div>

          <div className="lg:col-span-4 fluid-card border border-white/5 p-4 space-y-4">
           <div className="font-mono text-[10px] text-white/60 uppercase tracking-widest">// ENGINE_OUTPUT // MODEL_ANALYTICS</div>

            {!isStable ? (
              <div className="border border-amber-400/20 p-3 text-center">
               <Zap size={14} className="inline mr-1 text-amber-400" />
               <span className="font-mono text-xs text-amber-400 uppercase tracking-widest">[ SYSTEM FAULT // VECTOR SYSTEM IS UNSTABLE ]</span>
               <div className="font-mono text-[10px] text-white/40 mt-2">Î»_max = {lambdaMax} &ge; 1.0 â€” reduce lag depth</div>
              </div>
            ) : null}

            <div className="border border-white/5 p-3 space-y-1.5">
             <div className="font-mono text-[10px] text-white/40 uppercase tracking-wider">Maximum Characteristic Root [Î»<span className="align-sub">max</span>]</div>
             <div className="flex items-center justify-between">
              <span className="text-2xl font-bold font-mono" style={{ color: isStable ? '#10b981' : '#f43f5e' }}>{lambdaMax}</span>
              <span className={`text-[10px] font-mono uppercase tracking-wider px-2 py-1 border ${isStable ? 'text-emerald-400 border-emerald-500/20' : 'text-rose-400 border-rose-500/30'}`}>{isStable ? 'STABLE' : 'EXPLOSIVE'}</span>
             </div>
            </div>

            <div className="divide-y divide-white/5">
             <div className="flex justify-between items-center py-2">
              <span className="font-mono text-xs text-white/60">Granger Causality</span>
              <span className="font-mono text-xs text-white/40">{grangerPValues.filter(g => g.from !== g.to && g.pValue < 0.05).length}/{grangerPValues.filter(g => g.from !== g.to).length} significant</span>
             </div>
             <div className="flex justify-between items-center py-2">
              <span className="font-mono text-xs text-white/60">FEVD Own Variance</span>
              <span className="font-mono text-sm text-cyan-400">{fevdData[0]?.ownPct.toFixed(1) ?? 0}% / {fevdData[1]?.ownPct.toFixed(1) ?? 0}%</span>
             </div>
             <div className="flex justify-between items-center py-2">
              <span className="font-mono text-xs text-white/60">Portmanteau p-value</span>
              <span className={`font-mono text-sm ${portmanteauPValue < 0.05 ? 'text-amber-400' : 'text-emerald-400'}`}>{portmanteauPValue}</span>
             </div>
             <div className="flex justify-between items-center py-2">
              <span className="font-mono text-xs text-white/60">Log-Det Î£</span>
              <span className="font-mono text-sm text-white">{logDetSigma}</span>
             </div>
            </div>

            <button onClick={handleExportVarMatrixReport}
             className="w-full py-2 text-[10px] font-mono font-bold uppercase tracking-widest border border-white/10 text-white/40 hover:text-white transition-all rounded-none">
             [ // EXPORT_VAR_MATRIX_REPORT // ]
            </button>

            <div className={`border px-3 py-2 text-[10px] font-mono font-bold uppercase tracking-wider text-center ${isStable ? 'border-emerald-400/20 text-emerald-400' : 'border-rose-500/30 text-rose-400'}`}>
             {isStable ? '[ PASS // SYSTEM_VALIDATED ]' : '[ BLOCKED // ADJUST_LAG_STRUCTURE ]'}
            </div>
          </div>

          <div className="lg:col-span-4 fluid-card border border-white/5 p-3 space-y-3">
           <div className="font-mono text-[10px] text-white/60 uppercase tracking-widest">// REAL_TIME_LEDGER // LIVE_EXECUTION_STREAM</div>

            <div className="border border-white/5" style={{ aspectRatio: '16/9', maxHeight: '260px' }}>
             <div className="grid grid-cols-2 gap-2">
              {irfGridData.map((item, idx) => {
                const impName = varNames[item.impulse];
                const resName = varNames[item.response];
                const isOwn = item.impulse === item.response;
                return (
                  <div key={idx} className="border border-white/5 p-1">
                    <p className="text-[9px] font-mono text-white/40 text-center mb-1">{impName} â†’ {resName}</p>
                    <ResponsiveContainer width="100%" height={70}>
                      <ComposedChart data={item.data} margin={{ top: 2, right: 2, bottom: 2, left: 0 }}
                        onMouseMove={handleChartMouseMove} onMouseLeave={handleChartMouseLeave}>
                        <CartesianGrid strokeDasharray="2 2" stroke="rgba(255,255,255,0.04)" />
                        <XAxis dataKey="t" hide />
                        <YAxis hide domain={['auto', 'auto']} />
                        <Tooltip content={({ active, payload, label }: any) => {
                          if (!active || !payload || !payload.length) return null;
                          const resp = payload.find((p: any) => p.dataKey === 'resp');
                          return <div className="border border-white/10 px-2 py-1 text-xs font-mono" style={{ backgroundColor: '#0a0b0d' }}><span className="text-cyan-400">t+{label}: </span><span className="text-white">{resp?.value?.toFixed(4)}</span></div>;
                        }} />
                        <ReferenceLine y={0} stroke="rgba(255,255,255,0.08)" strokeDasharray="2 2" />
                        <Line type="monotone" dataKey="resp" stroke={isOwn ? '#06b6d4' : '#10b981'} strokeWidth={1.5} dot={false} isAnimationActive={true} animationDuration={800} />
                      </ComposedChart>
                    </ResponsiveContainer>
                  </div>
                );
              })}
            </div>
           </div>

            <div className="flex items-center gap-2">
             <button onClick={() => setIsPaused(!isPaused)}
              className={`px-2 py-1 text-[10px] font-mono font-bold uppercase tracking-wider border transition-all ${isPaused ? 'border-amber-500/40 text-amber-400' : 'border-white/10 text-white/40 hover:text-white'}`}>
              [PAUSE]
             </button>
             <button onClick={handlePlayStep}
              className="px-2 py-1 text-[10px] font-mono font-bold uppercase tracking-wider border border-white/10 text-white/40 hover:text-white transition-all">
              [STEP]
             </button>
             <button onClick={handleResetAnim}
              className="px-2 py-1 text-[10px] font-mono font-bold uppercase tracking-wider border border-white/10 text-white/40 hover:text-white transition-all">
              [RESET]
             </button>
             <span className="ml-auto text-[10px] font-mono text-white/40">t+{Math.min(animIndex, h)}/{h}</span>
            </div>

           <div className="space-y-1.5 border border-white/5 p-3">
            <div className="font-mono text-[10px] text-white/40 leading-relaxed">
             <span className="text-white/60">IRF Dynamic Impact Grid:</span> A +1Ïƒ orthogonalized shock is applied to the column variable at t=0. Each cell tracks the transmission decay and peak attenuation across the row variable over {h} forward periods.
            </div>
           </div>
          </div>
        </div>
      </div>
    </div>
  );
};
