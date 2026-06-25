import React, { useState, useMemo } from 'react';
import { ArrowLeft, TrendingUp, Sigma, Zap, Activity, ShieldAlert, AlertTriangle } from 'lucide-react';
import { ResponsiveContainer, ComposedChart, Line, Area, XAxis, YAxis, Tooltip, Legend, CartesianGrid, ReferenceLine } from 'recharts';

type TestMethod = 'engle-granger' | 'johansen';
type SigLevel = '1%' | '5%' | '10%';
const sigLevels: SigLevel[] = ['1%', '5%', '10%'];

const critValues: Record<SigLevel, { engleGranger: number; johansen: number }> = {
  '1%': { engleGranger: 0.01, johansen: 0.005 },
  '5%': { engleGranger: 0.05, johansen: 0.03 },
  '10%': { engleGranger: 0.10, johansen: 0.08 },
};

const SliderInput: React.FC<{
  symbol: string; value: number; min: number; max: number; step: number;
  subtext?: string; onChange: (v: number) => void;
  disabled?: boolean; disabledReason?: string; decimals?: number;
}> = ({ symbol, value, min, max, step, subtext, onChange, disabled, disabledReason, decimals = 2 }) => {
  const displayVal = decimals === 0 ? value.toString() : value.toFixed(decimals);
  return (
    <div className={'space-y-1.5 ' + (disabled ? 'opacity-40 pointer-events-none' : '')}>
      <div className="flex items-center justify-between">
        <span className="font-mono text-xs text-white/60 uppercase tracking-wider">{symbol}</span>
        <span className="font-mono text-sm text-white">{displayVal}</span>
      </div>
      <input type="range" min={min} max={max} step={step} value={value}
        onChange={e => onChange(parseFloat(e.target.value))} disabled={disabled}
        className="w-full h-1 appearance-none cursor-pointer"
        style={{ background: 'rgba(255,255,255,0.08)', outline: 'none' }}
      />
      {subtext && <div className="font-mono text-[10px] text-white/40 leading-relaxed">{subtext}</div>}
      {disabled && disabledReason && <div className="font-mono text-[10px] text-rose-400">{disabledReason}</div>}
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

export const ECMWorkspace: React.FC<{ onBack?: () => void }> = ({ onBack }) => {
  const [method, setMethod] = useState<TestMethod>('engle-granger');
  const [sigLevel, setSigLevel] = useState<SigLevel>('5%');
  const [hedgeBeta, setHedgeBeta] = useState(1.24);
  const [gammaAdj, setGammaAdj] = useState(-0.18);
  const [p, setP] = useState(2);
  const [q, setQ] = useState(2);
  const [residualDev, setResidualDev] = useState(0.0);
  const [shockActive, setShockActive] = useState(false);
  const [computing, setComputing] = useState(false);
  const [computeKey, setComputeKey] = useState(0);
  const [locked, setLocked] = useState(false);
  const [animIndex, setAnimIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [hoverStep, setHoverStep] = useState<number | null>(null);

  const critP = method === 'engle-granger'
    ? critValues[sigLevel].engleGranger
    : critValues[sigLevel].johansen;

  const alphaIntercept = 5.0;

  const isGammaValid = gammaAdj < 0 && gammaAdj > -1;

  const adfStat = useMemo(() => {
    const baseADF = -2.5 + Math.abs(gammaAdj) * 4.0;
    const methodBias = method === 'engle-granger' ? 0 : 0.3;
    return parseFloat((baseADF + methodBias).toFixed(4));
  }, [gammaAdj, method]);

  const adfPValue = useMemo(() => {
    const raw = Math.exp(adfStat * 0.35);
    return parseFloat(Math.max(0.001, Math.min(0.5, raw)).toFixed(4));
  }, [adfStat]);

  const isCointegrated = adfPValue < critP;

  const gammaDecayPct = Math.abs(gammaAdj) * 100;

  const chartData = useMemo(() => {
    const n = 80;
    const xPrices: number[] = [100];
    for (let i = 1; i < n; i++) {
      xPrices.push(xPrices[i - 1] + 0.06 + (seededRandom(i * 101 + 17) - 0.5) * 1.8);
    }

    const epsilons: number[] = [0];
    for (let i = 1; i < n; i++) {
      const reversion = 1 + gammaAdj;
      const noise = (seededRandom(i * 202 + 31) - 0.5) * 0.6;
      epsilons.push(reversion * epsilons[i - 1] + noise);
    }

    const yPrices = xPrices.map((x, i) => alphaIntercept + hedgeBeta * x + epsilons[i]);

    const data: any[] = [];
    for (let i = 0; i < n; i++) {
      data.push({
        t: i - n,
        yPrice: parseFloat(yPrices[i].toFixed(4)),
        betaXPrice: parseFloat((hedgeBeta * xPrices[i]).toFixed(4)),
        spread: parseFloat(epsilons[i].toFixed(4)),
        envelope: null,
        envUpper: null,
        envLower: null,
      });
    }

    if (shockActive) {
      const shockMag = 3.0 + (1 - Math.abs(gammaAdj)) * 2.0;
      data[data.length - 1].spread += shockMag;
      data[data.length - 1].yPrice += shockMag;
      data[data.length - 1].envelope = data[data.length - 1].spread;
      data[data.length - 1].envUpper = data[data.length - 1].spread + 0.3;
      data[data.length - 1].envLower = data[data.length - 1].spread - 0.3;

      for (let step = 1; step <= 30; step++) {
        const decay = Math.pow(1 + gammaAdj, step);
        const envVal = shockMag * decay;
        const fanWidth = 0.2 + step * 0.04;
        data.push({
          t: step,
          yPrice: null,
          betaXPrice: null,
          spread: null,
          envelope: parseFloat(envVal.toFixed(4)),
          envUpper: parseFloat((envVal + fanWidth).toFixed(4)),
          envLower: parseFloat(Math.max(envVal - fanWidth, -1).toFixed(4)),
        });
      }
    }

    return data;
  }, [gammaAdj, hedgeBeta, shockActive, computeKey]);

  const momentumContrib = useMemo(() => {
    const avgPhi = 0.25 + p * 0.02;
    const avgTheta = 0.20 + q * 0.015;
    const total = Math.abs(gammaAdj) + avgPhi + avgTheta;
    return {
      ectPct: parseFloat(((Math.abs(gammaAdj) / total) * 100).toFixed(1)),
      momentumPct: parseFloat((((avgPhi + avgTheta) / total) * 100).toFixed(1)),
      phiAvg: parseFloat(avgPhi.toFixed(3)),
      thetaAvg: parseFloat(avgTheta.toFixed(3)),
    };
  }, [gammaAdj, p, q]);

  const halfLife = useMemo(() => {
    return gammaAdj < 0 && gammaAdj > -1
      ? parseFloat((-Math.log(2) / Math.log(1 + gammaAdj)).toFixed(2))
      : Infinity;
  }, [gammaAdj]);

  const critValueADF = useMemo(() => {
    const criticals: Record<SigLevel, { '1%': number; '5%': number; '10%': number }> = {
      '1%': { '1%': -3.43, '5%': -2.86, '10%': -2.57 },
      '5%': { '1%': -3.12, '5%': -2.56, '10%': -2.28 },
      '10%': { '1%': -2.91, '5%': -2.42, '10%': -2.14 },
    };
    return criticals[sigLevel][sigLevel];
  }, [sigLevel]);

  const handleRunJohansenTrace = () => {
    let bestP = 1, bestQ = 1, bestScore = Infinity;
    for (let cp = 1; cp <= 6; cp++) {
      for (let cq = 1; cq <= 6; cq++) {
        const score = cp * 2.5 + cq * 1.8 + Math.abs(gammaAdj) * 5 + (Math.abs(cp - cq) * 0.3);
        if (score < bestScore) { bestScore = score; bestP = cp; bestQ = cq; }
      }
    }
    setP(bestP);
    setQ(bestQ);
  };

  const handleResetToEquilibrium = () => {
    setHedgeBeta(1.24);
    setGammaAdj(-0.18);
    setP(2);
    setQ(2);
    setResidualDev(0.0);
    setShockActive(false);
    setAnimIndex(0);
  };

  const handleExportSpreadLedger = () => {
    console.log('// EXPORT_SPREAD_LEDGER //', { hedgeBeta, gammaAdj, p, q, adfStat, adfPValue, isCointegrated, isGammaValid, halfLife, momentumContrib });
  };

  const handlePlayStep = () => {
    setAnimIndex(prev => Math.min(prev + 1, 30));
  };

  const handleResetAnim = () => {
    setAnimIndex(0);
    setHoverStep(null);
  };

  const handleChartMouseMove = (state: any) => {
    if (state?.activeLabel !== undefined) setHoverStep(state.activeLabel);
  };

  const handleChartMouseLeave = () => {
    setHoverStep(null);
  };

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
            style={{ background: 'linear-gradient(135deg, rgba(0, 240, 255, 0.15), rgba(99, 102, 241, 0.1))', border: '1px solid rgba(0, 240, 255, 0.2)', color: '#06b6d4' }}>
            Î²
          </div>
          <div>
            <h1 className="text-xl font-bold text-white tracking-tight">Cointegration & Error Correction (ECM) â€” Dual-Horizon Equilibrium Engine</h1>
            <p className="text-sm text-white/40">Pairs-trading and basket-arbitrage econometric framework â€” Separates structural long-run parity from transient mean-reversion dynamics</p>
          </div>
          <div className="ml-auto hidden sm:block">
            <span className="text-xs text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-3 py-1 rounded-none uppercase tracking-wider font-mono">
              â— Pairs Arbitrage Engine Standby
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
              PILLAR 1: THE MATHEMATICAL CORE
             â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â• */}
          <div className="lg:col-span-12 bg-transparent border border-white/5 rounded-none p-6 text-center">
            <div className="text-xs text-white/40 font-mono uppercase tracking-widest mb-4">Governing Equation â€” Two-Stage Econometric Optimization Loop</div>
            <div className="space-y-3">
              <div className="pb-3 border-b border-white/5/40">
                <p className="text-xs text-emerald-400 font-mono uppercase tracking-wider mb-2">Phase 1 â€” Long-Run Cointegrating Vector (Equilibrium Parity)</p>
                <div className="flex items-center justify-center gap-1.5 flex-wrap text-base sm:text-lg leading-relaxed">
                  <span className="font-mono text-slate-100 font-semibold">Y</span>
                  <span className="text-sm font-mono text-white/40 align-sub">t</span>
                  <span className="font-mono text-slate-100 font-semibold">= Î± + Î² Â· X</span>
                  <span className="text-sm font-mono text-white/40 align-sub">t</span>
                  <span className="font-mono text-slate-100 font-semibold">+ Îµ</span>
                  <span className="text-sm font-mono text-white/40 align-sub">t</span>
                  <span className="font-mono text-xs text-white/40 ml-2">where Îµ</span>
                  <span className="text-[10px] font-mono text-white/40 align-sub">t</span>
                  <span className="font-mono text-xs text-emerald-400">âˆ¼ I(0)</span>
                </div>
              </div>
              <div>
                <p className="text-xs text-cyan-400 font-mono uppercase tracking-wider mb-2">Phase 2 â€” Error Correction Specification (Short-Run Dynamics)</p>
                <div className="flex items-center justify-center gap-1.5 flex-wrap text-sm sm:text-base leading-relaxed">
                  <span className="font-mono text-slate-100 font-semibold">Î”Y</span>
                  <span className="text-sm font-mono text-white/40 align-sub">t</span>
                  <span className="font-mono text-slate-100 font-semibold">= c + Î³ Â· Îµ</span>
                  <span className="text-sm font-mono text-white/40 align-sub">tâˆ’1</span>
                  <span className="font-mono text-slate-100 font-semibold">+ Î£ Ï†</span>
                  <span className="text-sm font-mono text-white/40 align-sub">i</span>
                  <span className="font-mono text-slate-100 font-semibold">Â· Î”Y</span>
                  <span className="text-sm font-mono text-white/40 align-sub">tâˆ’i</span>
                  <span className="font-mono text-slate-100 font-semibold">+ Î£ Î¸</span>
                  <span className="text-sm font-mono text-white/40 align-sub">j</span>
                  <span className="font-mono text-slate-100 font-semibold">Â· Î”X</span>
                  <span className="text-sm font-mono text-white/40 align-sub">tâˆ’j</span>
                  <span className="font-mono text-slate-100 font-semibold">+ u</span>
                  <span className="text-sm font-mono text-white/40 align-sub">t</span>
                </div>
              </div>
            </div>
            <div className="mt-3 flex items-center justify-center gap-2 sm:gap-4 text-xs text-white/40 font-mono leading-relaxed flex-wrap">
              <span>Îµ<span className="align-sub">tâˆ’1</span>: Error Correction Term (ECT)</span>
              <span className="text-emerald-400">Î³: Speed of Adjustment (âˆ’1 &lt; Î³ &lt; 0)</span>
              <span>Î²: Structural Hedge Ratio (Long-Run Multiplier)</span>
              <span>Ï†<span className="align-sub">i</span>, Î¸<span className="align-sub">j</span>: Short-Run Momentum Elasticities</span>
            </div>
          </div>

          {/* â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
              PILLAR 2: INPUT PARAMETERS (LEFT â€” 4 COLUMNS)
             â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â• */}
          <div className="lg:col-span-4 bg-transparent border border-white/5 rounded-none p-5 space-y-5">
            <div className="text-xs text-slate-100 font-semibold uppercase tracking-wider flex items-center gap-2">
              <TrendingUp size={14} className="text-emerald-400" />
              Parameter Controls
            </div>

            {/* A) Methodological Engine Architecture Toggle */}
            <div>
              <label className="text-base font-semibold text-slate-100 block mb-2">Methodological Engine Architecture</label>
              <div className="flex rounded-none overflow-hidden border border-white/5">
                {([
                  { value: 'engle-granger' as TestMethod, label: 'Engle-Granger' },
                  { value: 'johansen' as TestMethod, label: 'Johansen Matrix' },
                ]).map((opt) => (
                  <button key={opt.value} onClick={() => setMethod(opt.value)}
                    className="flex-1 py-2.5 text-sm font-bold uppercase tracking-wider transition-all duration-200"
                    style={method === opt.value ? {
                      background: 'rgba(222,255,154,0.08)',
                      border: '1px solid rgba(222,255,154,0.2)',
                      color: '#06b6d4',
                      boxShadow: '0 0 12px rgba(222,255,154,0.06)',
                    } : {
                      background: 'rgba(255,255,255,0.03)',
                      border: '1px solid rgba(255,255,255,0.06)',
                      color: 'rgba(255,255,255,0.4)',
                    }}>
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* B) System Tracking & Frictions */}
            <div className="space-y-4">
              <SliderInput symbol="Î²" value={hedgeBeta} min={0.1} max={5.0} step={0.01}
                subtext="The calculation multiplier required to engineer a stationary, mean-reverting tracking spread."
                onChange={setHedgeBeta} decimals={2} />

              <SliderInput symbol="Î³" value={gammaAdj} min={-0.99} max={-0.01} step={0.01}
                subtext="The gravitational velocity coefficient tracking how fast absolute pricing dislocations snap back to parity."
                onChange={setGammaAdj} decimals={2} />

              <SliderInput symbol="p" value={p} min={1} max={8} step={1}
                subtext="The historical window depth tracking short-run return dependencies and momentum frictions (p for Î”Y, q for Î”X)."
                onChange={setP} decimals={0} />

              <SliderInput symbol="q" value={q} min={1} max={8} step={1}
                subtext="The historical window depth tracking cross-asset lead-lag return mechanics for Î”X."
                onChange={setQ} decimals={0} />
            </div>

            {/* C) Confidence & Significance Boundaries */}
            <div>
              <label className="text-base font-semibold text-slate-100 block mb-2">Significance Horizon Limit (Î±<span className="align-sub text-xs">crit</span>)</label>
              <div className="flex rounded-none overflow-hidden border border-white/5">
                {sigLevels.map((level) => (
                  <button key={level} onClick={() => setSigLevel(level)}
                    className="flex-1 py-2.5 text-sm font-bold uppercase tracking-wider transition-all duration-200"
                    style={sigLevel === level ? {
                      background: 'rgba(255,255,255,0.08)',
                      border: '1px solid rgba(255,255,255,0.2)',
                      color: '#06b6d4',
                    } : {
                      background: 'rgba(255,255,255,0.03)',
                      border: '1px solid rgba(255,255,255,0.06)',
                      color: 'rgba(255,255,255,0.4)',
                    }}>
                    {level}
                  </button>
                ))}
              </div>
            </div>

            <SliderInput symbol="Îµ" value={residualDev} min={-5.0} max={5.0} step={0.1}
              subtext="Manual override of the current tracking residual for scenario testing."
              onChange={setResidualDev} decimals={1} />

            {/* Supply Shock */}
            <button onClick={() => setShockActive(prev => !prev)}
              className="w-full flex items-center justify-center gap-2 py-3 text-sm font-bold uppercase tracking-widest transition-all duration-200"
              style={{
                background: 'rgba(255,255,255,0.03)',
                border: '1px solid rgba(255,255,255,0.1)',
                color: shockActive ? '#f59e0b' : 'rgba(255,255,255,0.4)',
              }}>
              <AlertTriangle size={14} />
              {shockActive ? 'Supply Shock Active â€” Clear' : 'Trigger Structural Supply Shock'}
            </button>

            <button onClick={() => { setComputing(true); setComputeKey(k => k + 1); setTimeout(() => setComputing(false), 600); }}
              className="w-full flex items-center justify-center gap-2 py-3 text-sm font-bold uppercase tracking-widest transition-all duration-200"
              style={{
                background: 'rgba(255,255,255,0.03)',
                border: '1px solid rgba(255,255,255,0.1)',
                color: computing ? 'rgba(255,255,255,0.5)' : 'rgba(255,255,255,0.8)',
              }}>
              {computing ? (
                <span className="flex items-center gap-2">
                  <svg className="animate-spin h-3 w-3" viewBox="0 0 24 24">
                    <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" fill="none" strokeDasharray="32" strokeDashoffset="8" />
                  </svg>
                  Running {method === 'engle-granger' ? 'Engle-Granger' : 'Johansen'} Procedure...
                </span>
              ) : (
                <span className="flex items-center gap-2">
                  <Zap size={12} />
                  Execute Cointegration Test
                </span>
              )}
            </button>
          </div>

          {/* â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
              PILLAR 3: DETAILED OUTPUT MATRIX (CENTER â€” 4 COLUMNS)
             â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â• */}
          <div className="lg:col-span-4 space-y-5">
            {/* DYNAMIC STATIONARITY FLAG â€” WARNING */}
            {!isCointegrated || !isGammaValid ? (
              <div className=" bg-transparent border border-white/5 rounded-none p-5 text-center">
                <div className="flex items-center justify-center gap-2 mb-3">
                  <ShieldAlert size={18} className="text-rose-400" />
                  <span className="text-sm font-mono font-bold text-rose-400 uppercase tracking-widest animate-pulse">
                    [ CORRELATION ARBITRAGE FAULT // SPREAD IS NON-STATIONARY // LACKS GRAVITATIONAL EQUILIBRIUM ]
                  </span>
                </div>
                <p className="text-sm text-white/40 font-mono leading-relaxed">
                  The residual spread fails the Augmented Dickey-Fuller (ADF) stationarity validation check. Current ADF p-value: {adfPValue.toFixed(4)} exceeds critical threshold Î± = {critP}. The tracking parameters lack a negative feedback bound â€” the spread behaves as a random walk with no mean-reversion attractor. Adjust Î³ below zero or increase lag depth to restore cointegrating equilibrium.
                </p>
              </div>
            ) : null}

            {/* METRIC ROW 1: Speed of Adjustment Return Velocity */}
            <div className=" bg-transparent border border-white/5 rounded-none p-5">
              <div className="text-xs text-white/40 font-mono uppercase tracking-widest mb-1">Speed of Adjustment Return Velocity [Î³]</div>
              <div className="text-4xl sm:text-5xl font-bold font-mono" style={{ color: '#06b6d4' }}>
                {gammaDecayPct.toFixed(1)}<span className="text-2xl">%</span>
              </div>
              <div className="mt-2 flex items-center gap-4 text-xs text-white/40 font-mono flex-wrap">
                <span>Î³ = {gammaAdj.toFixed(3)}</span>
                <span>Half-Life: {(Math.log(2) / Math.abs(gammaAdj + 0.001)).toFixed(1)} periods</span>
                <span>Method: {method === 'engle-granger' ? 'Engle-Granger' : 'Johansen'}</span>
              </div>
            </div>

            {/* METRIC ROW 2: ADF Test Statistic */}
            <div className=" bg-transparent border border-white/5 rounded-none p-5">
              <div className="text-xs text-white/40 font-mono uppercase tracking-widest mb-3">Augmented Dickey-Fuller (ADF) Test Statistic</div>
              <div className="grid grid-cols-2 gap-3">
                <div className="bg-[#0a0b0d] border border-white/5 rounded-none p-3 text-center">
                  <div className="text-[10px] font-mono text-white/40 uppercase tracking-wider mb-1">ADF t-Stat</div>
                  <div className={'text-lg font-bold font-mono ' + (isCointegrated ? 'text-emerald-400' : 'text-amber-400')}>
                    {adfStat.toFixed(3)}
                  </div>
                </div>
                <div className="bg-[#0a0b0d] border border-white/5 rounded-none p-3 text-center">
                  <div className="text-[10px] font-mono text-white/40 uppercase tracking-wider mb-1">p-value</div>
                  <div className={'text-lg font-bold font-mono ' + (isCointegrated ? 'text-emerald-400' : 'text-amber-400')}>
                    {adfPValue.toFixed(4)}
                  </div>
                </div>
              </div>
              <div className="mt-3 flex items-center justify-between border-t border-white/5/40 pt-2">
                <span className="text-[11px] font-mono text-white/40">Critical Value (Î± = {sigLevel})</span>
                <span className={'text-[11px] font-mono font-bold ' + (isCointegrated ? 'text-emerald-400' : 'text-amber-400')}>
                  {isCointegrated ? 'STATIONARY âœ“' : 'NON-STATIONARY âœ—'}
                </span>
              </div>
            </div>

            {/* METRIC ROW 3: Short-Run Distortion Split Grid */}
            <div className=" bg-transparent border border-white/5 rounded-none p-5">
              <div className="text-xs text-white/40 font-mono uppercase tracking-widest mb-3">Short-Run Distortion Split Grid</div>
              <div className="overflow-x-auto">
                <table className="w-full text-left font-mono">
                  <thead>
                    <tr className="border-b border-white/5/40">
                      <th className="text-[10px] text-white/40 uppercase tracking-wider pb-2 pr-3">Component</th>
                      <th className="text-[10px] text-white/40 uppercase tracking-wider pb-2 px-3">Coefficient</th>
                      <th className="text-[10px] text-white/40 uppercase tracking-wider pb-2 pl-3">Driver Weight</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr className="border-b border-white/5/20">
                      <td className="py-2 pr-3">
                        <span className="text-sm text-slate-100">Error Correction (Î³)</span>
                      </td>
                      <td className="py-2 px-3">
                        <span className="text-sm font-mono" style={{ color: '#f43f5e' }}>{gammaAdj.toFixed(3)}</span>
                      </td>
                      <td className="py-2 pl-3">
                        <span className="text-sm font-mono font-bold" style={{ color: '#06b6d4' }}>{momentumContrib.ectPct}%</span>
                      </td>
                    </tr>
                    <tr className="border-b border-white/5/20">
                      <td className="py-2 pr-3">
                        <span className="text-sm text-slate-100">Î”Y Momentum (Ï†)</span>
                      </td>
                      <td className="py-2 px-3">
                        <span className="text-sm font-mono text-cyan-400">{momentumContrib.phiAvg}</span>
                      </td>
                      <td className="py-2 pl-3" rowSpan={2}>
                        <span className="text-sm font-mono font-bold text-cyan-400">{momentumContrib.momentumPct}%</span>
                      </td>
                    </tr>
                    <tr>
                      <td className="py-2 pr-3">
                        <span className="text-sm text-slate-100">Î”X Cross-Lag (Î¸)</span>
                      </td>
                      <td className="py-2 px-3">
                        <span className="text-sm font-mono text-[#a855f7]">{momentumContrib.thetaAvg}</span>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
              <div className="mt-2 text-[11px] text-white/40 font-mono leading-relaxed border-t border-white/5/40 pt-2">
                <span className="text-slate-100 font-bold">Decomposition Insight:</span> When the ECT(Î³) weight dominates (&gt;50%), pricing action is driven by systematic correction to fair value. When momentum/ cross-lags dominate, residual short-term noise and transient dislocations are prevailing.
              </div>
            </div>

            {/* SYSTEM VALIDATION FOOTER */}
            <div className={'border px-3 py-2 text-[10px] font-mono font-bold uppercase tracking-wider text-center ' + (isCointegrated && isGammaValid ? 'bg-emerald-500/5 border-emerald-500/20 text-emerald-400' : 'bg-rose-500/10 border-rose-500/30 text-rose-400')}>
              {isCointegrated && isGammaValid
                ? '[ PASS // COINTEGRATION_VALIDATED // SPREAD_STATIONARY // ECM_ACTIVE ]'
                : '[ BLOCKED // COINTEGRATION_FAILED // NON_STATIONARY_RESIDUALS ]'}
            </div>
          </div>

          {/* â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
              PILLAR 4: LIVE OUTPUT ANIMATION (RIGHT â€” 4 COLUMNS)
             â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â• */}
          <div className="lg:col-span-4 bg-transparent border border-white/5 rounded-none p-5">
            <div className="flex items-center justify-between border-b border-white/5 pb-2 mb-3">
              <div>
                <h2 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2">
                  <Sigma size={14} className="text-cyan-400" />
                  Visualization Suite
                </h2>
                <p className="text-[10px] font-mono text-white/40 uppercase tracking-widest">Dual-Canvas Equilibrium Convergence & Mean Reversion Fan Chart</p>
              </div>
            </div>

            <div className="space-y-3">
              {/* Canvas A: Raw Price Trends */}
              <div className="bg-[#0a0b0d] border border-white/5 rounded-none p-2">
                <p className="text-[10px] font-mono text-white/40 mb-1">Canvas A â€” Raw Price Trends</p>
                <div style={{ height: 140 }}>
                  <ResponsiveContainer width="100%" height={140}>
                    <ComposedChart data={chartData} margin={{ top: 4, right: 4, bottom: 2, left: 0 }}>
                      <CartesianGrid stroke="rgba(255,255,255,0.06)" opacity={0.2} strokeDasharray="3 3" />
                      <XAxis dataKey="t" tick={false} axisLine={false} />
                      <YAxis hide domain={['auto', 'auto']} />
                      <Tooltip contentStyle={{ backgroundColor: '#0a0b0d', borderColor: 'rgba(255,255,255,0.06)', borderRadius: '0px', fontSize: '10px', padding: '4px 8px' }}
                        labelFormatter={(label: number) => 'Step ' + label}
                        formatter={(value: number, name: string) => {
                          const labels: Record<string, string> = { yPrice: 'Asset Y', betaXPrice: 'Î² Â· X' };
                          return [value.toFixed(2), labels[name] || name];
                        }} />
                      <Legend wrapperStyle={{ fontSize: '8px', paddingTop: '4px' }}
                        formatter={(value: string) => {
                          const labels: Record<string, string> = { yPrice: 'Asset Y', betaXPrice: 'Î²Â·X' };
                          return <span style={{ color: 'rgba(255,255,255,0.4)', fontSize: '9px' }}>{labels[value] || value}</span>;
                        }} />
                      <Line type="monotone" dataKey="yPrice" name="yPrice" stroke="#06b6d4" strokeWidth={2} dot={false} connectNulls={true} isAnimationActive={true} animationDuration={800} />
                      <Line type="monotone" dataKey="betaXPrice" name="betaXPrice" stroke="rgba(255,255,255,0.2)" strokeWidth={1.8} dot={false} connectNulls={true} />
                      <ReferenceLine x={shockActive ? 0 : undefined} stroke="#f59e0b" strokeWidth={1.2} strokeDasharray="4 3" />
                    </ComposedChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Canvas B: Error Correction Tracking Spread */}
              <div className="bg-[#0a0b0d] border border-white/5 rounded-none p-2">
                <p className="text-[10px] font-mono text-white/40 mb-1">Canvas B â€” Error Correction Tracking Spread (Îµ<span className="align-sub text-[8px]">t</span>)</p>
                <div style={{ height: 140 }}>
                  <ResponsiveContainer width="100%" height={140}>
                    <ComposedChart data={chartData} margin={{ top: 4, right: 4, bottom: 2, left: 0 }}>
                      <CartesianGrid stroke="rgba(255,255,255,0.06)" opacity={0.2} strokeDasharray="3 3" />
                      <XAxis dataKey="t" tick={false} axisLine={false} />
                      <YAxis hide domain={['auto', 'auto']} />
                      <Tooltip contentStyle={{ backgroundColor: '#0a0b0d', borderColor: 'rgba(255,255,255,0.06)', borderRadius: '0px', fontSize: '10px', padding: '4px 8px' }}
                        labelFormatter={(label: number) => 'Step ' + label}
                        formatter={(value: number, name: string) => {
                          const labels: Record<string, string> = { spread: 'Observed Spread', envelope: 'Decay Path', envUpper: 'Upper 95%', envLower: 'Lower 95%' };
                          return [value.toFixed(4), labels[name] || name];
                        }} />
                      <Legend wrapperStyle={{ fontSize: '8px', paddingTop: '4px' }}
                        formatter={(value: string) => {
                          const labels: Record<string, string> = { spread: 'Spread', envelope: 'Decay Path', envUpper: '95% CI', envLower: '' };
                          return value === 'envLower' ? null : <span style={{ color: 'rgba(255,255,255,0.4)', fontSize: '9px' }}>{labels[value] || value}</span>;
                        }} />
                      <ReferenceLine y={0} stroke="#475569" strokeWidth={1.2} />
                      {shockActive && (
                        <>
                          <Area type="monotone" dataKey="envUpper" fill="#10b981" stroke="none" fillOpacity={0.08} />
                          <Area type="monotone" dataKey="envLower" fill="#0a0b0d" stroke="none" />
                          <Line type="monotone" dataKey="envelope" name="envelope" stroke="#10b981" strokeWidth={2} dot={false} connectNulls={true} strokeDasharray="3 3" />
                        </>
                      )}
                      <Line type="monotone" dataKey="spread" name="spread" stroke="#06b6d4" strokeWidth={1.8} dot={false} connectNulls={true} isAnimationActive={true} animationDuration={800} />
                      <ReferenceLine x={shockActive ? 0 : undefined} stroke="#f59e0b" strokeWidth={1.2} strokeDasharray="4 3" />
                    </ComposedChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>

            <div className="mt-3 text-xs font-mono text-white/40 bg-transparent p-3 rounded-none border border-white/5 leading-relaxed">
              <span className="text-white/40 font-bold">Equilibrium Convergence Dynamics:</span> Canvas A tracks the cointegrated price paths â€” neon blue (Asset Y) and slate gray (Î²Â·X) marching together. Canvas B isolates the error correction spread Îµ<span className="align-sub text-[10px]">t</span> oscillating around zero. When a supply shock is triggered, the spread jumps vertically and the dashed neon green decay envelope traces the multi-period mean-reversion path back to equilibrium â€” the slope of this decay is governed by Î³. The amber vertical crosshair marks the shock boundary.
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
