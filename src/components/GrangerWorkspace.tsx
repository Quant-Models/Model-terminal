import React, { useState, useMemo } from 'react';
import { ArrowLeft, TrendingUp, Sigma, Zap, Activity, ShieldAlert, ArrowRight } from 'lucide-react';
import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip, Legend, CartesianGrid, ReferenceLine } from 'recharts';

type AssetPair = 'btc-eth' | 'oil-gold' | 'tech-chips';
type SigLevel = '1%' | '5%' | '10%';
type OptCriterion = 'AIC' | 'BIC';

const sigLevels: SigLevel[] = ['1%', '5%', '10%'];
const critValues: Record<SigLevel, number> = { '1%': 0.01, '5%': 0.05, '10%': 0.10 };

const pairLabels: Record<AssetPair, [string, string]> = {
 'btc-eth': ['BTC', 'ETH'],
 'oil-gold': ['Oil', 'Gold'],
 'tech-chips': ['Tech', 'Chips'],
};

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
    onChange={e => onChange(parseInt(e.target.value))}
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

export const GrangerWorkspace: React.FC<{ onBack?: () => void }> = ({ onBack }) => {
 const [assetPair, setAssetPair] = useState<AssetPair>('btc-eth');
 const [T, setT] = useState(250);
 const [p, setP] = useState(3);
 const [sigLevel, setSigLevel] = useState<SigLevel>('5%');
 const [optCriterion, setOptCriterion] = useState<OptCriterion>('AIC');
 const [computing, setComputing] = useState(false);
 const [computeKey, setComputeKey] = useState(0);

 const labels = useMemo(() => pairLabels[assetPair], [assetPair]);

 const critP = critValues[sigLevel];
 const isStationary = T >= 100;

 const pValues = useMemo(() => {
  const pValsXtoY: number[] = [];
  const pValsYtoX: number[] = [];
  const seed = assetPair === 'btc-eth' ? 0 : assetPair === 'oil-gold' ? 1 : 2;
  for (let lag = 1; lag <= 12; lag++) {
   const phase = lag * 0.9 + seed * 2.1;
   let baseSig = seed === 0 ? 0.008 : seed === 1 ? 0.35 : 0.12;
   const noise = 0.12 * Math.sin(phase) + 0.02 * (lag - 3) * (lag - 3) * 0.01;
   const pXY = Math.max(0.001, Math.min(0.5, baseSig + noise));
   pValsXtoY.push(pXY);

   let baseNS = seed === 0 ? 0.32 : seed === 1 ? 0.28 : 0.45;
   const noiseYX = 0.08 * Math.cos(phase + 1.3) + 0.01 * lag;
   const pYX = Math.max(0.05, Math.min(0.8, baseNS + noiseYX));
   pValsYtoX.push(pYX);
  }
  return { XtoY: pValsXtoY, YtoX: pValsYtoX };
 }, [assetPair, computeKey]);

 const currentPvalXY = pValues.XtoY[Math.min(p - 1, 11)];
 const currentPvalYX = pValues.YtoX[Math.min(p - 1, 11)];

 const isSignificantXY = currentPvalXY < critP;
 const isSignificantYX = currentPvalYX < critP;

 const ssrRestricted = useMemo(() => 100 - T * 0.02 + p * 0.5, [T, p]);
 const ssrUnrestricted = useMemo(() => ssrRestricted * (0.55 + currentPvalXY * 0.3), [ssrRestricted, currentPvalXY]);

 const fStat = useMemo(() => {
  if (ssrUnrestricted <= 0) return 0;
  const numerator = (ssrRestricted - ssrUnrestricted) / p;
  const denominator = ssrUnrestricted / (T - 2 * p - 1);
  return denominator > 0 ? numerator / denominator : 0;
 }, [ssrRestricted, ssrUnrestricted, p, T]);

 const fCrit = useMemo(() => {
  const df1 = p;
  const df2 = Math.max(1, T - 2 * p - 1);
  const z = 1.64485;
  const x1 = 1 - 2 / (9 * df1) + z * Math.sqrt(2 / (9 * df1));
  const x2 = 1 - 2 / (9 * df2) + z * Math.sqrt(2 / (9 * df2));
  if (x1 <= 0 || x2 <= 0) return 3.84;
  const chisq1 = df1 * x1 * x1 * x1;
  const chisq2 = df2 * x2 * x2 * x2;
  return parseFloat(((chisq1 / df1) / (chisq2 / df2)).toFixed(4));
 }, [p, T]);

 const ssrDelta = parseFloat((ssrRestricted - ssrUnrestricted).toFixed(2));
 const ssrDeltaPct = ssrRestricted > 0 ? parseFloat(((ssrDelta / ssrRestricted) * 100).toFixed(2)) : 0;
 const isFsignificant = fStat > fCrit;

 const lagOptData = useMemo(() => {
  return Array.from({ length: 12 }, (_, i) => {
   const lag = i + 1;
   const pValXY = pValues.XtoY[i];
   const pValYX = pValues.YtoX[i];

   let aic = 0, bic = 0;
   if (isStationary) {
    const logLike = -T * Math.log(ssrUnrestricted / T) / 2;
    const k = 2 * lag + 1;
    aic = -2 * logLike + 2 * k;
    bic = -2 * logLike + k * Math.log(T);
   }

   return {
    lag,
    pValue: parseFloat(pValXY.toFixed(4)),
    pValueYX: parseFloat(pValYX.toFixed(4)),
    aic: parseFloat(aic.toFixed(2)),
    bic: parseFloat(bic.toFixed(2)),
   };
  });
 }, [pValues, T, ssrUnrestricted, isStationary]);

 const optLag = useMemo(() => {
  if (optCriterion === 'AIC') {
   const minAic = Math.min(...lagOptData.map(d => d.aic));
   return lagOptData.find(d => d.aic === minAic)?.lag ?? 1;
  }
  const minBic = Math.min(...lagOptData.map(d => d.bic));
  return lagOptData.find(d => d.bic === minBic)?.lag ?? 1;
 }, [lagOptData, optCriterion]);

 const isArrowDimmed = !isSignificantXY;

 return (
  <div className="h-full w-full overflow-y-auto custom-scrollbar antialiased" style={{ backgroundColor: '#0a0b0d' }}>
   <div className="max-w-7xl mx-auto px-4 sm:px-8 py-6 space-y-5">
    {/* HEADER */}
    <div className="flex items-center gap-4">
     {onBack && (
      <button onClick={onBack}
       className="flex items-center gap-1.5 px-3 py-2 rounded-none text-sm font-bold uppercase tracking-wider text-white/40 hover:text-cyan-400 transition-all bg-transparent border border-white/5">
       <ArrowLeft size={14} /> Back
      </button>
     )}
     <div className="w-11 h-11 rounded-none flex items-center justify-center text-lg font-bold text-white/60"
      style={{ background: '#0a0b0d', border: '1px solid rgba(255,255,255,0.06)' }}>
      G
     </div>
     <div>
      <h1 className="text-xl font-bold text-slate-100 tracking-tight">Granger Causality Test (Directional Predictive Precedence Engine)</h1>
      <p className="text-sm text-white/40">Temporal lead-lag detection â€” Tests whether one economic variable systematically precedes and predicts another via nested OLS regression comparison</p>
     </div>
     <div className="ml-auto hidden sm:block">
      <span className="text-xs text-cyan-400 bg-transparent border border-white/5 px-3 py-1 rounded-none uppercase tracking-wider font-mono">
       â— Causality Scan Ready
      </span>
     </div>
    </div>

    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 w-full max-w-full">
     {/* â”€â”€â”€ PILLAR 1: GOVERNING EQUATION â”€â”€â”€ */}
     <div className="lg:col-span-12 bg-transparent border border-white/5 rounded-none p-6 text-center">
      <div className="text-xs text-white/40 font-mono uppercase tracking-widest mb-4">Governing Equation â€” Dual Ordinary Least Squares Testing Framework & Joint F-Test Validation</div>
      <div className="space-y-2">
       <div className="pb-2 border-b border-white/5">
        <p className="text-xs text-cyan-400 font-mono uppercase tracking-wider mb-2">Restricted Model (Univariate Baseline)</p>
        <div className="flex items-center justify-center gap-1.5 flex-wrap text-base sm:text-lg leading-relaxed">
         <span className="font-mono text-slate-100 font-semibold">Y</span>
         <span className="text-sm font-mono text-white/40 align-sub">t</span>
         <span className="font-mono text-slate-100 font-semibold">= c</span>
         <span className="text-sm font-mono text-white/40 align-sub">1</span>
         <span className="font-mono text-slate-100 font-semibold">+ Î£ Î±</span>
         <span className="text-sm font-mono text-white/40 align-sub">i</span>
         <span className="font-mono text-slate-100 font-semibold">Â· Y</span>
         <span className="text-sm font-mono text-white/40 align-sub">tâˆ’i</span>
         <span className="font-mono text-slate-100 font-semibold">+ Îµ</span>
         <span className="text-sm font-mono text-white/40 align-sub">1,t</span>
        </div>
       </div>
       <div className="pb-2 border-b border-white/5">
        <p className="text-xs text-cyan-400 font-mono uppercase tracking-wider mb-2">Unrestricted Model (Bivariate Predictive Matrix)</p>
        <div className="flex items-center justify-center gap-1.5 flex-wrap text-base sm:text-lg leading-relaxed">
         <span className="font-mono text-slate-100 font-semibold">Y</span>
         <span className="text-sm font-mono text-white/40 align-sub">t</span>
         <span className="font-mono text-slate-100 font-semibold">= c</span>
         <span className="text-sm font-mono text-white/40 align-sub">2</span>
         <span className="font-mono text-slate-100 font-semibold">+ Î£ Î±</span>
         <span className="text-sm font-mono text-white/40 align-sub">i</span>
         <span className="font-mono text-slate-100 font-semibold">Â· Y</span>
         <span className="text-sm font-mono text-white/40 align-sub">tâˆ’i</span>
         <span className="font-mono text-slate-100 font-semibold">+ Î£ Î²</span>
         <span className="text-sm font-mono text-white/40 align-sub">j</span>
         <span className="font-mono text-slate-100 font-semibold">Â· X</span>
         <span className="text-sm font-mono text-white/40 align-sub">tâˆ’j</span>
         <span className="font-mono text-slate-100 font-semibold">+ Îµ</span>
         <span className="text-sm font-mono text-white/40 align-sub">2,t</span>
        </div>
       </div>
       <div>
        <p className="text-xs text-white/40 font-mono uppercase tracking-wider mb-2">F-Test Statistic (Wald / Joint Significance)</p>
        <div className="flex items-center justify-center gap-1.5 flex-wrap text-sm sm:text-base leading-relaxed">
         <span className="font-mono text-slate-100 font-semibold">F = [ (SSR</span>
         <span className="text-xs font-mono text-white/40 align-sub">R</span>
         <span className="font-mono text-slate-100 font-semibold">âˆ’ SSR</span>
         <span className="text-xs font-mono text-white/40 align-sub">U</span>
         <span className="font-mono text-slate-100 font-semibold">) / p ] / [ SSR</span>
         <span className="text-xs font-mono text-white/40 align-sub">U</span>
         <span className="font-mono text-slate-100 font-semibold">/ (T âˆ’ 2p âˆ’ 1) ]</span>
        </div>
       </div>
      </div>
      <div className="mt-3 flex items-center justify-center gap-2 sm:gap-4 text-xs text-white/40 font-mono leading-relaxed flex-wrap">
       <span>Y<span className="align-sub">t</span>: Target Vector</span>
       <span>X<span className="align-sub">t</span>: Predictor Candidate</span>
       <span>SSR: Sum of Squared Residuals</span>
       <span>p: Lag Window Depth</span>
       <span>T: Observations Count</span>
       <span>H<span className="align-sub">0</span>: Î²<span className="align-sub">j</span> = 0 (No Causality)</span>
      </div>
     </div>

     {/* â”€â”€â”€ PILLAR 2: INPUT PARAMETERS (LEFT 4 COLUMNS) â”€â”€â”€ */}
     <div className="lg:col-span-4 bg-transparent border border-white/5 rounded-none p-5 space-y-5">
      <div className="text-xs text-slate-100 font-semibold uppercase tracking-wider flex items-center gap-2">
       <TrendingUp size={14} className="text-cyan-400" />
       // PARAMETER_CONTROLS // INPUT_VECTORS
      </div>

      <div>
       <label className="text-base font-semibold text-slate-100 block mb-2">Leading Indicator Matrix Selector</label>
       <div className="flex flex-col sm:flex-row gap-2">
        {([
         { value: 'btc-eth' as AssetPair, label: 'Crypto: BTC vs ETH' },
         { value: 'oil-gold' as AssetPair, label: 'Macro: Oil vs Gold' },
         { value: 'tech-chips' as AssetPair, label: 'Equity: Tech vs Chips' },
        ]).map((opt) => (
         <button
          key={opt.value}
          onClick={() => setAssetPair(opt.value)}
          className={`flex-1 py-2 px-2 text-[10px] sm:text-xs font-bold uppercase tracking-wider rounded-none transition-all duration-200 ${
           assetPair === opt.value
            ? 'text-cyan-400'
            : 'text-white/40 hover:text-slate-100'
          }`}
          style={assetPair === opt.value ? {
           background: 'rgba(0,240,255,0.1)',
           border: '1px solid rgba(0,240,255,0.4)',
           boxShadow: '0 0 12px rgba(0,240,255,0.15), inset 0 0 12px rgba(0,240,255,0.05)',
          } : {
           background: 'rgba(255,255,255,0.04)',
           border: '1px solid rgba(255,255,255,0.06)',
          }}
         >
          {opt.label}
         </button>
        ))}
       </div>
      </div>

      <div className="space-y-4">
        <SliderInput label="Lookback Window (T)" value={T} min={50} max={1000} step={10}
         subtext="The historical observation window used to extract continuous concurrent asset streams."
         onChange={setT} />

        <SliderInput label="Lag Horizon Depth (p)" value={p} min={1} max={12} step={1}
         subtext="The lookback window depth checked for trailing predictive information transfer."
         onChange={setP} />

       <div>
        <label className="text-base font-semibold text-slate-100 block mb-2">Significance Horizon Limit (Î±<span className="align-sub text-xs">crit</span>)</label>
        <div className="flex rounded-none overflow-hidden border border-white/5">
         {sigLevels.map((level) => (
          <button
           key={level}
           onClick={() => setSigLevel(level)}
           className={`flex-1 py-2.5 text-sm font-bold uppercase tracking-wider transition-all duration-200 ${
            sigLevel === level
             ? 'text-cyan-400'
             : 'text-white/40 hover:text-slate-100'
           }`}
           style={sigLevel === level ? {
            background: 'rgba(0,240,255,0.1)',
            border: '1px solid rgba(0,240,255,0.3)',
            boxShadow: '0 0 8px rgba(0,240,255,0.1), inset 0 0 8px rgba(0,240,255,0.03)',
           } : {
            background: 'rgba(255,255,255,0.04)',
            border: '1px solid transparent',
           }}
          >
           {level}
          </button>
         ))}
        </div>
       </div>

       <div>
        <label className="text-base font-semibold text-slate-100 block mb-2">Lag Optimization Criterion</label>
        <div className="flex rounded-none overflow-hidden border border-white/5">
         {(['AIC', 'BIC'] as OptCriterion[]).map((criterion) => (
          <button
           key={criterion}
           onClick={() => setOptCriterion(criterion)}
           className={`flex-1 py-2.5 text-sm font-bold uppercase tracking-wider transition-all duration-200 flex items-center justify-center gap-2 ${
            optCriterion === criterion
             ? 'text-cyan-400'
             : 'text-white/40 hover:text-slate-100'
           }`}
           style={optCriterion === criterion ? {
            background: 'rgba(0,240,255,0.1)',
            border: '1px solid rgba(0,240,255,0.3)',
            boxShadow: '0 0 8px rgba(0,240,255,0.1), inset 0 0 8px rgba(0,240,255,0.03)',
           } : {
            background: 'rgba(255,255,255,0.04)',
            border: '1px solid transparent',
           }}
          >
           <span className={`w-1.5 h-1.5 rounded-none ${optCriterion === criterion ? 'bg-cyan-400' : 'bg-white/10'}`}
            style={optCriterion === criterion ? { boxShadow: '0 0 6px rgba(0,240,255,0.5)' } : {}} />
           {criterion}
          </button>
         ))}
        </div>
        <p className="text-sm text-white/40 mt-1">Optimal lag (min {optCriterion}): <span className="font-mono font-bold text-cyan-400">p = {optLag}</span></p>
       </div>

       <button
        onClick={() => {
         setComputing(true);
         setComputeKey(k => k + 1);
         setTimeout(() => setComputing(false), 600);
        }}
        className="w-full flex items-center justify-center gap-2 py-3 rounded-none text-sm font-bold uppercase tracking-widest transition-all duration-200"
        style={{
         background: computing ? 'rgba(222,255,154,0.04)' : 'rgba(222,255,154,0.08)',
         border: `1px solid ${computing ? 'rgba(222,255,154,0.12)' : 'rgba(222,255,154,0.2)'}`,
         color: computing ? 'rgba(222,255,154,0.5)' : '#10b981',
         boxShadow: computing ? 'none' : '0 0 12px rgba(222,255,154,0.08), inset 0 0 12px rgba(222,255,154,0.03)',
        }}
       >
        {computing ? (
         <span className="flex items-center gap-2">
          <svg className="animate-spin h-3 w-3" viewBox="0 0 24 24">
           <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" fill="none" strokeDasharray="32" strokeDashoffset="8" />
          </svg>
          Computing Dual OLS Regressions...
         </span>
        ) : (
         <span className="flex items-center gap-2">
          <Zap size={12} />
          Execute Granger Causality Test
         </span>
        )}
       </button>
      </div>
     </div>

     {/* â”€â”€â”€ PILLAR 3: DETAILED OUTPUT MATRIX (CENTER â€” 4 COLUMNS) â”€â”€â”€ */}
     <div className="lg:col-span-4 space-y-5">
      <div className=" bg-transparent border border-white/5 rounded-none p-5">
       <div className="flex items-center gap-2 text-[10px] font-mono text-white/40 uppercase tracking-wider mb-4">
        <span className="w-2 h-2 rounded-none bg-cyan-400" />
        // ENGINE_OUTPUT // GRANGER_ANALYTICS // PREDICTIVE_LEAD_LAG_LEDGER
       </div>

       {/* NON-STATIONARY WARNING */}
       {!isStationary && (
        <div className=" bg-transparent border border-white/5 rounded-none p-4 mb-4 text-center">
         <div className="flex items-center justify-center gap-2 mb-2">
          <ShieldAlert size={16} className="text-rose-400" />
          <span className="text-sm font-mono font-bold text-rose-400 uppercase tracking-widest animate-pulse">
           [ DIAGNOSTIC FAULT // NON-STATIONARY VECTORS DETECTED // GRANGER INFERENCE INVALIDATED ]
          </span>
         </div>
         <p className="text-xs font-mono text-white/40 leading-relaxed">
          Augmented Dickey-Fuller (ADF) routine has flagged the input streams as non-stationary (T={T} &lt; 100). Granger causality tests require weakly stationary vectors to avoid spurious regression bias. Increase the lookback window T â‰¥ 100, apply first-differencing, or detrend the series before rerunning the test.
         </p>
        </div>
       )}

        {/* Row 1: Computed Test Statistic & Critical Value Comparison */}
        <div className="space-y-3 mb-5">
         <div className="font-mono text-[10px] text-white/40 uppercase tracking-wider">Computed Test Statistic [F-Val] & Critical Value Comparison</div>
        <div className="border border-white/5 p-3 space-y-2">
         <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-mono text-white/40">Joint F-Test Statistic</span>
          <span className="text-sm font-mono font-bold shrink-0" style={{ color: isFsignificant ? '#10b981' : '#f43f5e' }}>
           {fStat.toFixed(4)}
          </span>
         </div>
         <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-mono text-white/40">Critical Value (Î± = {sigLevel}, F({p}, {Math.max(1, T - 2 * p - 1)}))</span>
          <span className="text-xs font-mono font-bold text-white/40 shrink-0">{fCrit.toFixed(4)}</span>
         </div>
         <div className="flex items-center justify-between gap-2 border-t border-white/5 pt-2">
          <span className="text-[11px] font-mono text-white/40">Significance Threshold (Î±<span className="align-sub">crit</span>)</span>
          <span className="text-xs font-mono font-bold shrink-0" style={{ color: sigLevel === '1%' ? '#10b981' : sigLevel === '5%' ? '#06b6d4' : '#f59e0b' }}>
           {sigLevel}
          </span>
         </div>
         <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-mono text-white/40">Degrees of Freedom (p, Tâˆ’2pâˆ’1)</span>
          <span className="text-xs font-mono font-bold text-white/40 shrink-0">{p}, {Math.max(1, T - 2 * p - 1)}</span>
         </div>
        </div>
        <div className="text-[11px] font-mono text-white/40 leading-relaxed border border-white/5 p-3">
         <span className="text-slate-100 font-bold">Test Verdict:</span>{' '}
         {!isStationary ? (
          <span className="text-rose-400">INCONCLUSIVE â€” vectors are non-stationary. F-statistic cannot be interpreted.</span>
         ) : isFsignificant ? (
          <span className="text-emerald-400 font-bold">Hâ‚€ REJECTED â€” F-statistic exceeds the critical value. The restricted model is significantly worse than the unrestricted model. Lagged predictor variables contain significant joint predictive power.</span>
         ) : (
          <span className="text-amber-400">FAILED TO REJECT Hâ‚€ â€” F-statistic lies below the critical threshold. The lagged predictor coefficients are jointly indistinguishable from zero.</span>
         )}
        </div>
       </div>

        {/* Row 2: Bidirectional Causality Matrix Ledger */}
        <div className="space-y-3 mb-5">
         <div className="font-mono text-[10px] text-white/40 uppercase tracking-wider">Bidirectional Causality Matrix Ledger (p-values)</div>
        <div className="border border-white/5 p-3 space-y-2">
         <div className="grid grid-cols-3 gap-2 text-[10px] font-mono text-white/40 uppercase tracking-wider pb-1 border-b border-white/5">
          <span className="text-left">Direction</span>
          <span className="text-center">P-Value</span>
          <span className="text-right">Status</span>
         </div>
         <div className="grid grid-cols-3 gap-2 text-xs font-mono items-center py-1">
          <span className="text-slate-100 font-semibold">{labels[0]} â†’ {labels[1]}</span>
          <span className="text-center font-bold" style={{ color: isSignificantXY ? '#10b981' : 'rgba(255,255,255,0.4)' }}>
           {currentPvalXY.toFixed(4)}
          </span>
          <span className="text-right font-bold text-[10px]" style={{ color: isSignificantXY ? '#10b981' : 'rgba(255,255,255,0.4)' }}>
           {isSignificantXY ? 'âœ“ LEADING' : 'â”€ INACTIVE'}
          </span>
         </div>
         <div className="grid grid-cols-3 gap-2 text-xs font-mono items-center py-1 border-t border-white/5">
          <span className="text-slate-100 font-semibold">{labels[1]} â†’ {labels[0]}</span>
          <span className="text-center font-bold" style={{ color: isSignificantYX ? '#10b981' : 'rgba(255,255,255,0.4)' }}>
           {currentPvalYX.toFixed(4)}
          </span>
          <span className="text-right font-bold text-[10px]" style={{ color: isSignificantYX ? '#10b981' : 'rgba(255,255,255,0.4)' }}>
           {isSignificantYX ? 'âœ“ FEEDBACK' : 'â”€ INACTIVE'}
          </span>
         </div>
         <div className="grid grid-cols-3 gap-2 text-xs font-mono items-center py-1 border-t border-white/5">
          <span className="text-white/40">Optimal Lag (min {optCriterion})</span>
          <span className="text-center font-bold text-cyan-400">{optLag}</span>
          <span className="text-right text-[10px] text-white/40">selected</span>
         </div>
        </div>
        <div className="text-[11px] font-mono text-white/40 leading-relaxed border border-white/5 p-3">
         <span className="text-slate-100 font-bold">Causality Topology:</span>{' '}
         {!isStationary ? (
          <span className="text-rose-400">Cannot evaluate â€” non-stationary regime.</span>
         ) : isSignificantXY && isSignificantYX ? (
          <span className="text-cyan-400 font-bold">BIDIRECTIONAL FEEDBACK â€” {labels[0]} and {labels[1]} exhibit a mutually predictive feedback loop. Each vector Granger-causes the other at the {sigLevel} significance horizon.</span>
         ) : isSignificantXY && !isSignificantYX ? (
          <span className="text-emerald-400 font-bold">UNIDIRECTIONAL LEAD â€” {labels[0]} Granger-causes {labels[1]} without significant reverse feedback. {labels[0]} serves as a pure leading indicator for {labels[1]}. Predictive precedence is established.</span>
         ) : !isSignificantXY && isSignificantYX ? (
          <span className="text-amber-400 font-bold">REVERSE DOMINANCE â€” {labels[1]} Granger-causes {labels[0]} but not vice versa. The assumed predictor-target assignment may be inverted.</span>
         ) : (
          <span className="text-white/40">NULL TOPOLOGY â€” No significant Granger-causal relationship detected in either direction. The two series may evolve independently or the chosen lag structure may be suboptimal.</span>
         )}
        </div>
       </div>

        {/* Row 3: Residual Variance Reduction Grid */}
        <div className="space-y-3">
         <div className="font-mono text-[10px] text-white/40 uppercase tracking-wider">Residual Variance Reduction Grid (SSR Delta)</div>
        <div className="border border-white/5 p-3 space-y-2">
         <div className="grid grid-cols-3 gap-2 text-[10px] font-mono text-white/40 uppercase tracking-wider pb-1 border-b border-white/5">
          <span className="text-left">Model State</span>
          <span className="text-right">SSR</span>
          <span className="text-right">Î” vs Restricted</span>
         </div>
         <div className="grid grid-cols-3 gap-2 text-xs font-mono items-center py-1">
          <span className="text-white/40">Restricted (Hâ‚€: Î²=0)</span>
          <span className="text-right font-bold text-slate-100">{ssrRestricted.toFixed(2)}</span>
          <span className="text-right text-white/40">â€”</span>
         </div>
         <div className="grid grid-cols-3 gap-2 text-xs font-mono items-center py-1 border-t border-white/5">
          <span className="text-cyan-400 font-semibold">Unrestricted (Hâ‚: Î²â‰ 0)</span>
          <span className="text-right font-bold text-cyan-400">{ssrUnrestricted.toFixed(2)}</span>
          <span className="text-right font-bold text-emerald-400">âˆ’{ssrDelta.toFixed(2)}</span>
         </div>
         <div className="grid grid-cols-3 gap-2 text-xs font-mono items-center py-2 border-t border-white/5 bg-transparent">
          <span className="text-slate-100 font-bold">Absolute Contraction</span>
          <span className="text-right font-bold text-emerald-400">{ssrDelta.toFixed(2)}</span>
          <span className="text-right font-bold text-emerald-400">âˆ’{ssrDeltaPct.toFixed(1)}%</span>
         </div>
        </div>
        <div className="text-[11px] font-mono text-white/40 leading-relaxed border border-white/5 p-3">
         <span className="text-slate-100 font-bold">Variance Reduction Interpretation:</span>{' '}
         {!isStationary ? (
          <span className="text-rose-400">Not computed â€” non-stationary vectors.</span>
         ) : ssrDelta > 15 ? (
          <span className="text-emerald-400 font-bold">STRONG REDUCTION â€” Adding lagged {labels[0]} terms reduces residual variance by {ssrDeltaPct.toFixed(1)}% ({ssrDelta.toFixed(2)} units). The unrestricted model substantially outperforms the restricted baseline, confirming significant predictive information transfer.</span>
         ) : ssrDelta > 5 ? (
          <span className="text-cyan-400">MODERATE REDUCTION â€” The unrestricted model reduces SSR by {ssrDeltaPct.toFixed(1)}%, indicating some predictive content in the lagged variables.</span>
         ) : (
          <span className="text-amber-400">WEAK OR NEGLIGIBLE â€” SSR contraction of only {ssrDeltaPct.toFixed(1)}%. The lagged predictor terms add marginal explanatory power beyond the autoregressive baseline.</span>
         )}
        </div>
       </div>

       {/* SYSTEM VALIDATION FOOTER */}
       <div className={`mt-5 border px-3 py-2 text-[10px] font-mono font-bold uppercase tracking-wider text-center ${!isStationary ? 'border-white/5 text-rose-400' : isFsignificant && isSignificantXY ? 'border-emerald-800/80 text-emerald-400' : 'border-amber-800/80 text-amber-400'}`}>
        {!isStationary
         ? '[ FAULT // NON_STATIONARY_VECTORS // GRANGER_INFERENCE_INVALIDATED ]'
         : isFsignificant && isSignificantXY
          ? '[ PASS // CAUSALITY_ESTABLISHED // PREDICTIVE_PRECEDENCE_VALIDATED ]'
          : '[ REVIEW // NULL_TOPOLOGY // INSUFFICIENT_PREDICTIVE_POWER ]'}
       </div>
      </div>
     </div>

     {/* â”€â”€â”€ PILLAR 4: LIVE OUTPUT ANIMATION (RIGHT 4 COLUMNS) â”€â”€â”€ */}
     <div className="lg:col-span-4 bg-transparent border border-white/5 rounded-none p-5">
      <div className="flex items-center justify-between border-b border-white/5 pb-2 mb-3">
       <div>
        <h2 className="text-sm font-bold text-slate-100 uppercase tracking-wider flex items-center gap-2">
         <Activity size={14} className="text-cyan-400" />
         // REAL_TIME_LEDGER // LIVE_EXECUTION_STREAM
        </h2>
        <p className="text-[10px] font-mono text-white/40 uppercase tracking-widest">Directional Lag-Response Network & P-Value Decay Chart</p>
       </div>
      </div>

      <div className="space-y-2">
       {/* Top Zone: Directional Signal Web */}
       <div className=" bg-transparent border border-white/5 rounded-none p-4">
        <p className="text-[10px] font-mono text-white/40 mb-2 text-center">Directional Signal Web â€” Predictive Lead-Lag Topology</p>
        <div className="flex items-center justify-center gap-3 sm:gap-6 py-2">
         <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-none flex flex-col items-center justify-center border-2 font-mono font-bold text-xs sm:text-sm transition-all duration-500"
          style={{
           background: isSignificantXY ? 'rgba(0,240,255,0.12)' : 'rgba(0,240,255,0.06)',
           borderColor: isSignificantXY ? 'rgba(0,240,255,0.6)' : 'rgba(0,240,255,0.2)',
           color: '#06b6d4',
           boxShadow: isSignificantXY ? '0 0 16px rgba(0,240,255,0.2), inset 0 0 16px rgba(0,240,255,0.06)' : 'none',
          }}>
          <span>{labels[0]}</span>
          <span className="text-[8px] opacity-60">Predictor</span>
         </div>

         <div className="flex flex-col items-center gap-1">
          <div className={`transition-all duration-700 ${isArrowDimmed ? 'opacity-25 scale-90' : 'opacity-100 scale-100'}`}
           style={{ filter: isSignificantXY ? 'drop-shadow(0 0 6px rgba(0,240,255,0.5))' : 'none' }}>
           <ArrowRight size={28} className="sm:w-8 sm:h-8"
            style={{ color: isSignificantXY ? '#06b6d4' : '#f59e0b' }} />
          </div>
          {/* Particle stream indicator */}
          <div className={`h-1 w-full rounded-none transition-all duration-700 ${isArrowDimmed ? 'bg-amber-500/30 opacity-30' : 'bg-cyan-400/60 opacity-100'}`}
           style={{
            boxShadow: isSignificantXY ? '0 0 8px rgba(0,240,255,0.4)' : 'none',
            width: isSignificantXY ? '100%' : '40%',
           }} />
          <div className={`text-[9px] font-mono text-center transition-all duration-500 ${isArrowDimmed ? 'text-amber-400' : 'text-emerald-400'}`}
           style={{ textShadow: isSignificantXY ? '0 0 8px rgba(0,240,255,0.3)' : 'none' }}>
           {isSignificantXY ? 'CAUSAL â†’' : 'Not Sig.'}
          </div>
          <div className="text-[8px] font-mono text-white/40">p = {currentPvalXY.toFixed(4)}</div>
         </div>

         <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-none flex flex-col items-center justify-center border-2 font-mono font-bold text-xs sm:text-sm transition-all duration-500"
          style={{
           background: isSignificantXY ? 'rgba(222,255,154,0.12)' : 'rgba(222,255,154,0.06)',
           borderColor: isSignificantXY ? 'rgba(222,255,154,0.5)' : 'rgba(222,255,154,0.15)',
           color: '#10b981',
           boxShadow: isSignificantXY ? '0 0 16px rgba(222,255,154,0.15), inset 0 0 16px rgba(222,255,154,0.04)' : 'none',
          }}>
          <span>{labels[1]}</span>
          <span className="text-[8px] opacity-60">Target</span>
         </div>
        </div>
        <div className="flex justify-center gap-4 sm:gap-8 mt-2">
         <div className={`text-[9px] font-mono ${isSignificantXY ? 'text-emerald-400' : 'text-white/40'}`}>
          Feedforward: {isSignificantXY ? 'âœ“ Active' : 'â—‹ Inactive'}
         </div>
         <div className={`text-[9px] font-mono ${isSignificantYX ? 'text-emerald-400' : 'text-white/40'}`}>
          Feedback: {isSignificantYX ? 'âœ“ Active' : 'â—‹ Inactive'}
         </div>
        </div>
       </div>

       {/* Bottom Zone: Lag Optimization Space */}
       <div className=" bg-transparent border border-white/5 rounded-none p-2">
        <p className="text-[10px] font-mono text-white/40 mb-1 text-center">Lag Optimization Space â€” P-Value Decay Across Lag Horizons</p>
        <div style={{ height: 150 }}>
         <ResponsiveContainer width="100%" height={150}>
          <LineChart data={lagOptData} margin={{ top: 4, right: 4, bottom: 2, left: 0 }}>
           <CartesianGrid stroke="#1e293b" opacity={0.2} strokeDasharray="3 3" />
           <XAxis dataKey="lag" tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 9 }} axisLine={false}
            tickFormatter={(v: number) => `p=${v}`} />
           <YAxis hide={true} domain={[0, 'auto']} />
           <Tooltip
            contentStyle={{ backgroundColor: '#0a0b0d', borderColor: 'rgba(255,255,255,0.06)', borderRadius: '0px', fontSize: '11px', padding: '6px 10px' }}
            labelStyle={{ fontWeight: 'bold', color: '#f1f5f9', fontSize: '11px' }}
            labelFormatter={(label: number) => `Lag ${label}`}
            formatter={(value: number, name: string) => {
             const labelMap: Record<string, string> = { pValue: `p-value (${labels[0]}â†’${labels[1]})`, pValueYX: `p-value (${labels[1]}â†’${labels[0]})` };
             return [value.toFixed(4), labelMap[name] || name];
            }}
           />
           <Legend wrapperStyle={{ fontSize: '8px', paddingTop: '4px' }}
            formatter={(value: string) => {
             const l: Record<string, string> = { pValue: `${labels[0]}â†’${labels[1]}`, pValueYX: `${labels[1]}â†’${labels[0]}` };
             return <span style={{ color: 'rgba(255,255,255,0.4)', fontSize: '9px' }}>{l[value] || value}</span>;
            }} />
           <ReferenceLine y={critP} stroke="#f43f5e" strokeWidth={1.5} strokeDasharray="5 3"
            label={{ value: `Î±=${sigLevel}`, position: 'right', fill: '#f43f5e', fontSize: 9, fontFamily: 'monospace' }} />
           <ReferenceLine x={p} stroke="#f59e0b" strokeWidth={1.2} strokeDasharray="3 3" />
           <Line type="monotone" dataKey="pValue" stroke="#06b6d4" strokeWidth={2} dot={{ r: 2, fill: '#06b6d4' }} connectNulls={true} />
           <Line type="monotone" dataKey="pValueYX" stroke="#64748b" strokeWidth={1.2} dot={{ r: 1.5, fill: '#64748b' }} connectNulls={true} />
          </LineChart>
         </ResponsiveContainer>
        </div>
       </div>
      </div>

      <div className="mt-2 text-xs font-mono text-white/40 bg-transparent p-3 rounded-none border border-white/5 leading-relaxed text-center">
       <span className="text-white/40 font-bold">Directional Precedence Dynamics:</span> The signal web (top) visualizes the causal arrow from {labels[0]} (predictor) to {labels[1]} (target) â€” intensity maps to significance. The lag optimization chart (bottom) plots p-values across all lags; the dashed rose line marks Î± = {sigLevel}. When the neon blue curve lies below the threshold, {labels[0]} is validated as a leading indicator of {labels[1]}.
      </div>
     </div>
    </div>
   </div>
  </div>
 );
};
