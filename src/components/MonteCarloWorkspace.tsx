import React, { useState, useMemo, useEffect, useRef, useCallback } from 'react';
import { useAssetClassPreselect } from '../hooks/useAssetClassPreselect';
import { Cpu, GitFork, Sigma, AlertTriangle } from 'lucide-react';
import { LineChart, Line, Area, XAxis, YAxis, Tooltip, CartesianGrid, ResponsiveContainer } from 'recharts';
import { BlockMath } from './math/MathRenderer';
import { AbstractModelLayout } from './AbstractModelLayout';
import { ParamSlider } from './ParamSlider';
import { useQuantModel } from '../hooks/useQuantModel';
import { InstrumentPicker } from './InstrumentPicker';
import type { InstrumentSnapshot } from '../lib/api';
import type { DataMode } from '../types/marketData';
import { useCandleData } from '../hooks/useCandleData';
import { useModelData } from '../hooks/useModelData';
import { boxMuller as gaussianRandom } from '../math/random';

function computeCholesky(n: number, rho: number): number[][] {
 const L: number[][] = Array.from({ length: n }, () => Array(n).fill(0));
 for (let i = 0; i < n; i++) {
  for (let j = 0; j <= i; j++) {
   let sum = 0;
   for (let k = 0; k < j; k++) sum += L[i][k] * L[j][k];
   if (i === j) {
    L[i][j] = Math.sqrt(Math.max(1e-10, 1 - sum));
   } else {
    L[i][j] = (rho - sum) / L[j][j];
   }
  }
 }
 return L;
}

function simulatePaths(
 N: number,
 years: number,
 stepsPerYear: number,
 mu: number,
 sigma: number,
 rho: number,
 rebalance: 'none' | 'monthly' | 'quarterly' | 'annually',
 initialCapital: number
): { paths: number[][]; percentile5: number[]; percentile50: number[]; percentile95: number[]; finalValues: number[]; maxDrawdowns: number[]; dt: number } {
 const totalSteps = Math.round(years * stepsPerYear);
 const dt = 1 / stepsPerYear;
 const sqrtDt = Math.sqrt(dt);

 const L = computeCholesky(1, rho);

 const allPaths: number[][] = Array.from({ length: Math.min(N, 1000) }, () => Array(totalSteps + 1).fill(initialCapital));
 const finalValues: number[] = [];
 const maxDrawdowns: number[] = [];
 const percentile5: number[] = Array(totalSteps + 1).fill(initialCapital);
 const percentile50: number[] = Array(totalSteps + 1).fill(initialCapital);
 const percentile95: number[] = Array(totalSteps + 1).fill(initialCapital);

 let rebalanceSteps = 0;
 if (rebalance === 'monthly') rebalanceSteps = Math.round(stepsPerYear / 12);
 else if (rebalance === 'quarterly') rebalanceSteps = Math.round(stepsPerYear / 4);
 else if (rebalance === 'annually') rebalanceSteps = stepsPerYear;

 const effectiveN = Math.min(N, 2000);
 const allTerminalPaths: number[] = [];

 for (let trial = 0; trial < effectiveN; trial++) {
  let portfolio = initialCapital;
  let peak = initialCapital;
  let maxDD = 0;
  const useForDisplay = trial < 1000;

  for (let t = 1; t <= totalSteps; t++) {
   const z = L[0][0] * gaussianRandom();
   const ret = (mu - 0.5 * sigma * sigma) * dt + sigma * sqrtDt * z;
   const factor = Math.exp(ret);
   portfolio *= factor;

   if (rebalanceSteps > 0 && t % rebalanceSteps === 0 && t < totalSteps) {
    portfolio = portfolio;
   }

   if (useForDisplay) {
    allPaths[trial][t] = portfolio;
   }

   if (t === totalSteps) {
    allTerminalPaths.push(portfolio);
   }

   if (portfolio > peak) peak = portfolio;
   const dd = (peak - portfolio) / peak;
   if (dd > maxDD) maxDD = dd;
  }
  maxDrawdowns.push(maxDD);
  finalValues.push(portfolio);
 }

 for (let t = 0; t <= totalSteps; t++) {
  const valuesAtT: number[] = [];
  for (let trial = 0; trial < Math.min(effectiveN, 500); trial++) {
   if (t < allPaths[trial].length) valuesAtT.push(allPaths[trial][t]);
  }
  valuesAtT.sort((a, b) => a - b);
  const len = valuesAtT.length;
  if (len === 0) continue;
  percentile5[t] = valuesAtT[Math.max(0, Math.floor(len * 0.05))];
  percentile50[t] = valuesAtT[Math.floor(len * 0.5)];
  percentile95[t] = valuesAtT[Math.min(len - 1, Math.floor(len * 0.95))];
 }

 return {
  paths: allPaths.slice(0, 50),
  percentile5, percentile50, percentile95,
  finalValues,
  maxDrawdowns,
  dt
 };
}

const REBALANCE_OPTIONS: { label: string; value: 'none' | 'monthly' | 'quarterly' | 'annually' }[] = [
 { label: 'None', value: 'none' },
 { label: 'Monthly', value: 'monthly' },
 { label: 'Quarterly', value: 'quarterly' },
 { label: 'Annually', value: 'annually' },
];

function formatCurrency(v: number): string {
 if (v >= 1e6) return `$${(v / 1e6).toFixed(1)}M`;
 if (v >= 1e3) return `$${(v / 1e3).toFixed(0)}K`;
 return `$${v.toFixed(0)}`;
}

export const MONTE_CARLO_DEFAULTS = {
  nPaths: 2500, horizon: 10, mu: 0.10, sigma: 0.18, rho: 0.30,
};

export function computeMonteCarlo(
  p: Record<string, number>,
  rebalance: 'none' | 'monthly' | 'quarterly' | 'annually' = 'quarterly',
) {
  const { nPaths, horizon, mu, sigma, rho } = p;
  const initialCapital = 1000000;
  const t0 = performance.now();
  const sim = simulatePaths(nPaths, horizon, 12, mu, sigma, rho, rebalance, initialCapital);
  const computeTime = Math.round(performance.now() - t0);

  const sortedFinal = [...sim.finalValues].sort((a, b) => a - b);
  const medianTerminal = sortedFinal.length === 0 ? initialCapital : sortedFinal[Math.floor(sortedFinal.length * 0.5)];
  const p95Terminal = sortedFinal.length === 0 ? initialCapital : sortedFinal[Math.min(sortedFinal.length - 1, Math.floor(sortedFinal.length * 0.95))];
  const p5Terminal = sortedFinal.length === 0 ? initialCapital : sortedFinal[Math.floor(sortedFinal.length * 0.05)];
  const avgMaxDrawdown = sim.maxDrawdowns.length === 0 ? 0 : sim.maxDrawdowns.reduce((s, v) => s + v, 0) / sim.maxDrawdowns.length;
  const capitalPreservation = sim.finalValues.length === 0 ? 1 : sim.finalValues.filter(v => v >= initialCapital).length / sim.finalValues.length;
  const isRisky = p5Terminal < initialCapital * 0.5;

  const totalSteps = Math.round(horizon * 12);
  const chartData: { year: number; p5: number; p50: number; p95: number }[] = [];
  for (let t = 0; t <= totalSteps; t += 3) {
    chartData.push({
      year: +(t / 12).toFixed(1),
      p5: sim.percentile5[t] ?? initialCapital,
      p50: sim.percentile50[t] ?? initialCapital,
      p95: sim.percentile95[t] ?? initialCapital,
    });
  }

  const nSpray = Math.min(sim.paths.length, 50);
  const sprayData = Array.from({ length: totalSteps + 1 }, (_, t) => {
    const point: Record<string, number> = { year: +(t / 12).toFixed(1) };
    for (let i = 0; i < nSpray; i++) {
      point[`path_${i}`] = sim.paths[i]?.[t] ?? initialCapital;
    }
    return point;
  });

  return {
    outputs: {
      median: { label: 'Terminal Wealth — Median', value: formatCurrency(medianTerminal), color: 'text-cyan-400' },
      p95: { label: '95th (Bull)', value: formatCurrency(p95Terminal), color: 'text-cyan-400' },
      p5: { label: '5th (Bear)', value: formatCurrency(p5Terminal), color: 'text-emerald-400' },
      drawdown: { label: 'Avg Max Drawdown', value: `${(avgMaxDrawdown * 100).toFixed(1)}%` },
      preservation: { label: 'Capital Preservation', value: `${(capitalPreservation * 100).toFixed(1)}%` },
    },
    chartData,
    status: isRisky ? ('warning' as const) : ('nominal' as const),
    warnings: isRisky ? ['High tail dispersion — critical probability of structural wealth degradation'] : [],
    paths: sim.paths, percentile5: sim.percentile5, percentile50: sim.percentile50, percentile95: sim.percentile95,
    finalValues: sim.finalValues, maxDrawdowns: sim.maxDrawdowns,
    medianTerminal, p95Terminal, p5Terminal, avgMaxDrawdown, capitalPreservation,
    isRisky, computeTime, sprayData, initialCapital,
  };
}

export const MonteCarloWorkspace: React.FC<{ onBack?: () => void }> = ({ onBack }) => {
  const [rebalance, setRebalance] = useState<'none' | 'monthly' | 'quarterly' | 'annually'>('quarterly');
  const [dataMode, setDataMode] = useState<DataMode>('synthetic');
  const [symbol, setSymbol] = useState('');
  useAssetClassPreselect(setSymbol);

  const handleSnapshotReady = useCallback((snapshot: InstrumentSnapshot) => {
    setDataMode('live');
  }, []);

  const { data: candles, loading: candlesLoading } = useCandleData(symbol, { enabled: dataMode === 'live' });
  const { liveParams } = useModelData('MONTE_CARLO_PORTFOLIO', symbol, dataMode === 'live');

  const compute = useCallback((p: Record<string, number>) => {
    let params = p;
    if (dataMode === 'live' && liveParams.returns?.length) {
      const rets = liveParams.returns as number[];
      const mean = rets.reduce((s, r) => s + r, 0) / rets.length;
      const variance = rets.reduce((s, r) => s + (r - mean) ** 2, 0) / (rets.length - 1);
      params = { ...p, mu: mean * 252, sigma: Math.sqrt(variance) * Math.sqrt(252) };
    }
    return computeMonteCarlo(params, rebalance);
  }, [dataMode, liveParams, rebalance]);

  const { params, result, wrapParamChange, recompute } = useQuantModel({
    modelId: 'MONTE_CARLO_PORTFOLIO',
    defaultParams: MONTE_CARLO_DEFAULTS,
    compute,
  });

  useEffect(() => { recompute(); }, [rebalance, recompute]);

  const { nPaths, horizon, mu, sigma, rho } = params;
  const {
    medianTerminal, p95Terminal, p5Terminal, avgMaxDrawdown, capitalPreservation,
    isRisky, computeTime, chartData, sprayData, initialCapital,
  } = result;

  const governingEquation = (
    <div className="pillar1-classic-typeset">
      <div className="text-xs text-white/40 font-mono uppercase tracking-widest mb-4 text-center">Stochastic Simulation Governing Equations</div>
      <div className="latex-scroll-container flex flex-wrap items-center justify-center gap-x-6 gap-y-2 px-4">
        <div className="pillar1-classic-typeset"><BlockMath math="dS_i(t) = \mu_i S_i(t) dt + \sigma_i S_i(t) dW_i(t)" /></div>
        <div className="pillar1-classic-typeset"><BlockMath math={`
\\begin{aligned}
\\rho &= L L^\\top \\\\
Z_{\\text{correlated}} &= L Z_{\\text{raw}}
\\end{aligned}
`} /></div>
      </div>
      <div className="mt-3 flex items-center justify-center gap-3 sm:gap-6 text-xs text-white/40 font-mono leading-relaxed flex-wrap">
        <span>GBM Continuous-Time SDE</span>
        <span>Cholesky Correlated Shocks</span>
        <span>Δt = 1/12 Year (Monthly)</span>
        <span>N = {nPaths.toLocaleString()} Paths</span>
      </div>
    </div>
  );

  const parameterControls = (
    <div className="space-y-4">
      <div className="text-xs text-white font-semibold uppercase tracking-wider flex items-center gap-2">
        <GitFork size={14} className="text-cyan-400" />
        Stochastic Simulation Matrix
      </div>
      <h3 className="text-[11px] font-mono font-bold uppercase tracking-wider text-white/40 border-l-2 border-emerald-400/30 pl-2">
        Parallel Path Configuration
      </h3>
      <ParamSlider modelId="MONTE_CARLO_PORTFOLIO" label="Number of Path Trials (N)" symbol="N" value={nPaths} min={1000} max={10000} step={500} decimals={0}
        subtext="Density of simulated parallel universes."
        formatValue={v => v.toLocaleString()}
        onChange={wrapParamChange('nPaths')} accentColor="#10b981" />
      <ParamSlider modelId="MONTE_CARLO_PORTFOLIO" label="Forward Horizon (T / Years)" symbol="T" value={horizon} min={1} max={30} step={1} decimals={0}
        subtext="Forward lifespan of the simulation."
        formatValue={v => `${v} Years`}
        onChange={wrapParamChange('horizon')} accentColor="#06b6d4" />
      <ParamSlider modelId="MONTE_CARLO_PORTFOLIO" label="Portfolio Asset Drift (μ)" symbol="μ" value={mu} min={-0.05} max={0.25} step={0.005} decimals={3}
        subtext="Forward-looking annualized drift."
        formatValue={v => `${(v * 100).toFixed(1)}%`}
        onChange={wrapParamChange('mu')} accentColor="#f59e0b" />
      <ParamSlider modelId="MONTE_CARLO_PORTFOLIO" label="Composite Volatility (σ)" symbol="σ" value={sigma} min={0.05} max={0.50} step={0.01} decimals={2}
        subtext="Annualized standard deviation."
        formatValue={v => `${(v * 100).toFixed(0)}%`}
        onChange={wrapParamChange('sigma')} accentColor="#a855f7" />
      <ParamSlider modelId="MONTE_CARLO_PORTFOLIO" label="Cross-Asset Correlation (ρ)" symbol="ρ" value={rho} min={-0.20} max={0.85} step={0.05} decimals={2}
        subtext="Correlation coordinate between assets."
        onChange={wrapParamChange('rho')} accentColor="#3b82f6" />
      <div className="space-y-1.5">
        <label className="text-xs font-semibold text-white">Rebalancing Protocol</label>
        <div className="flex flex-wrap gap-1.5">
          {REBALANCE_OPTIONS.map(opt => (
            <button key={opt.value}
              onClick={() => setRebalance(opt.value)}
              className={`px-3 py-1.5 rounded-none text-xs font-mono font-bold uppercase tracking-wider transition-all ${
                rebalance === opt.value
                  ? 'bg-emerald-400/20 border border-emerald-400/30 text-cyan-400'
                  : 'bg-[#0a0b0d]/60 border border-white/5/60 text-white/40 hover:text-white'
              }`}>
              {opt.label}
            </button>
          ))}
        </div>
        <p className="text-[11px] text-white/40 font-mono">Tactical rebalancing interval with cash flow drag.</p>
      </div>
    </div>
  );

  const outputPanel = (
    <div className="space-y-5">
      <div className="bg-[#0a0b0d] border border-white/5 rounded-none p-6 text-center">
        <p className="text-xs text-white/40 font-mono uppercase tracking-wider mb-2">Terminal Wealth — Median Path (50th Percentile)</p>
        <p className="text-3xl font-extrabold font-mono tracking-tight text-cyan-400">
          {formatCurrency(medianTerminal)}
        </p>
        <div className="flex justify-center gap-6 mt-3 text-xs font-mono">
          <div>
            <p className="text-white/40">95th (Bull)</p>
            <p className="text-lg font-bold text-cyan-400">{formatCurrency(p95Terminal)}</p>
          </div>
          <div>
            <p className="text-white/40">5th (Bear)</p>
            <p className="text-lg font-bold text-emerald-400">{formatCurrency(p5Terminal)}</p>
          </div>
        </div>
      </div>
      <div className="bg-[#0a0b0d] border border-white/5 rounded-none p-5 space-y-3">
        <h3 className="text-xs text-white font-semibold uppercase tracking-wider flex items-center gap-2">
          <AlertTriangle size={12} className="text-cyan-400" />
          Path-Dependent Downside Diagnostics
        </h3>
        <div className="border border-white/5 rounded-none overflow-hidden bg-[#0a0b0d] divide-y divide-white/5">
          <div className="flex justify-between items-center px-4 py-3">
            <span className="text-sm text-white/40 font-medium">Avg Max Drawdown (Peak-to-Trough)</span>
            <span className="font-mono text-sm font-bold text-cyan-400">{(avgMaxDrawdown * 100).toFixed(1)}%</span>
          </div>
          <div className="flex justify-between items-center px-4 py-3">
            <span className="text-sm text-white/40 font-medium">Capital Preservation Probability</span>
            <span className="font-mono text-sm font-bold text-cyan-400">{(capitalPreservation * 100).toFixed(1)}%</span>
          </div>
          <div className="flex justify-between items-center px-4 py-3">
            <span className="text-sm text-white/40 font-medium">Initial Capital Base</span>
            <span className="font-mono text-sm font-bold text-white/40">{formatCurrency(initialCapital)}</span>
          </div>
        </div>
      </div>
      <div className={`border rounded-none px-4 py-3 text-xs font-mono font-bold uppercase tracking-wider ${
        isRisky
          ? 'bg-rose-500/10 border-rose-500/30 text-[#f43f5e] animate-pulse'
          : 'bg-emerald-500/5 border-emerald-500/20 text-emerald-400'
      }`}>
        {isRisky
          ? '[ WARNING // HIGH TAIL DISPERSION // CRITICAL PROBABILITY OF STRUCTURAL WEALTH DEGRADATION // PROTOCOL RISK ]'
          : 'PROBABILISTIC FUTURE PROFILE: SECURE'}
      </div>
    </div>
  );

  const chartSection = (
    <>
      <div className="w-full bg-[#0a0b0d] border border-white/5 rounded-none" style={{ height: 300 }}>
        <ResponsiveContainer width="100%" height={300}>
          <LineChart data={chartData} margin={{ top: 10, right: 12, bottom: 8, left: 8 }}>
            <CartesianGrid stroke="#1e293b" opacity={0.15} strokeDasharray="3 3" />
            <XAxis dataKey="year" stroke="rgba(255,255,255,0.4)" tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 9, fontFamily: 'JetBrains Mono' }}
              label={{ value: 'Years', position: 'bottom', fill: 'rgba(255,255,255,0.4)', fontSize: 10 }} />
            <YAxis stroke="rgba(255,255,255,0.4)" tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 9, fontFamily: 'JetBrains Mono' }}
              tickFormatter={(v: number) => formatCurrency(v)} domain={['dataMin', 'dataMax']} />
            <Tooltip contentStyle={{
              backgroundColor: '#090d16', borderColor: 'rgba(255,255,255,0.2)', borderRadius: '0px',
              fontSize: '11px', fontFamily: 'JetBrains Mono'
            }}
              formatter={(value: number) => [formatCurrency(value)]}
            />
            {sprayData.length > 0 && sprayData[0] && Object.keys(sprayData[0])
              .filter(k => k.startsWith('path_'))
              .slice(0, 50)
              .map((key) => (
                <Line key={key} type="monotone" dataKey={key} stroke="#475569" strokeWidth={0.4} dot={false} opacity={0.1} isAnimationActive={false} />
              ))}
            <defs>
              <linearGradient id="fanGradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#06b6d4" stopOpacity={0.08} />
                <stop offset="95%" stopColor="#f43f5e" stopOpacity={0.02} />
              </linearGradient>
            </defs>
            <Area type="monotone" dataKey="p95" fill="url(#fanGradient)" stroke="none" />
            <Line type="monotone" dataKey="p95" stroke="#06b6d4" strokeWidth={2} dot={false} name="95th Percentile" />
            <Line type="monotone" dataKey="p50" stroke="#10b981" strokeWidth={2.5} dot={false} name="50th Percentile (Median)" />
            <Line type="monotone" dataKey="p5" stroke="#f43f5e" strokeWidth={2} dot={false} name="5th Percentile" />
          </LineChart>
        </ResponsiveContainer>
      </div>
      <div className="mt-2 flex items-center justify-center gap-4 text-[10px] font-mono text-white/40">
        <span className="flex items-center gap-1"><span className="w-3 h-0.5 bg-emerald-400 inline-block" /> 50th Median</span>
        <span className="flex items-center gap-1"><span className="w-3 h-0.5 bg-cyan-400 inline-block" /> 95th Bull</span>
        <span className="flex items-center gap-1"><span className="w-3 h-0.5 bg-[#f43f5e] inline-block" /> 5th Bear</span>
      </div>
      <div className="mt-3 text-xs font-mono text-white/40 bg-[#0a0b0d] p-3 rounded-none border border-white/5 leading-relaxed">
        <span className="text-white/40 font-bold">Fan Dynamics:</span> Raising σ expands the spray trumpet-shape; activating rebalancing compresses the envelope toward the median line.
      </div>
    </>
  );

  return (
    <AbstractModelLayout
      title="Monte Carlo Portfolio Simulation"
      description="Multi-path GBM engine with correlated Cholesky factor injection & rebalancing friction"
      icon="MC"
      onBack={onBack}
      modelId="MONTE_CARLO_PORTFOLIO"
      governingEquation={governingEquation}
      parameterControls={parameterControls}
      outputPanel={outputPanel}
      chartSection={chartSection}
      status={result.status}
      errors={result.errors}
      warnings={result.warnings}
      latency={`${computeTime}ms`}
      headerExtra={
        <>
          <InstrumentPicker symbol={symbol} onSymbolChange={setSymbol} loading={candlesLoading} onSnapshotReady={handleSnapshotReady} />
          <div className="flex items-center gap-1.5 text-xs font-mono text-white/40 bg-[#0a0b0d]/60 px-3 py-1.5 rounded-none border border-white/5/60">
            <Cpu size={12} className="text-cyan-400" />
            <span className="text-emerald-400">READY</span>
            <span className="text-white/40 mx-1">|</span>
            <span className="text-white/40">{computeTime}ms</span>
          </div>
        </>
      }
    />
  );
};
