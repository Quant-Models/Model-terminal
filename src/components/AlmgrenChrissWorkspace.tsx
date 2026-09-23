import React, { useState, useMemo, useEffect, useCallback } from 'react';
import { useAssetClassPreselect } from '../hooks/useAssetClassPreselect';
import { Cpu, GitFork, Gauge } from 'lucide-react';
import { AreaChart, Area, XAxis, YAxis, Tooltip, CartesianGrid, ResponsiveContainer, ReferenceLine } from 'recharts';
import { BlockMath } from './math/MathRenderer';
import { AbstractModelLayout } from './AbstractModelLayout';
import { ParamSlider } from './ParamSlider';
import { useQuantModel } from '../hooks/useQuantModel';
import { InstrumentPicker } from './InstrumentPicker';
import type { InstrumentSnapshot } from '../lib/api';
import type { DataMode } from '../types/marketData';
import { useCandleData } from '../hooks/useCandleData';
import { useModelData } from '../hooks/useModelData';

function generatePricePath(steps: number, sigma: number, T: number, benchmark: number): number[] {
 const prices: number[] = [benchmark];
 const dt = T / steps;
 for (let i = 1; i <= steps; i++) {
  const shock = sigma * (Math.random() - 0.5) * Math.sqrt(dt / 60);
  prices.push(+(prices[i - 1] * (1 + shock)).toFixed(4));
 }
 return prices;
}

interface ACResult {
 trajectory: {
  t: number; inventory: number; sharesToTrade: number; tradeRate: number;
  price: number; fillPrice: number; cumulativePct: number;
  permCost: number; tempCost: number; timingRisk: number;
 }[];
 fillNodes: { t: number; fillPrice: number; size: number; color: string }[];
 executionTable: {
  timeMin: number; sharesToTrade: number; remainingInventory: number;
  fillPrice: number; deviation: number; tradeRate: string;
 }[];
 prices: number[];
 implementationShortfall: number;
 slippageBps: number;
 permanentImpact: number;
 temporaryImpact: number;
 timingRiskCost: number;
 avgFillPrice: number;
 benchmarkPrice: number;
 k: number;
 lambda: number;
 sigma: number;
 eta: number;
 gammaVal: number;
 totalShares: number;
 optimalDuration: number;
 isLethargic: boolean;
}

function computeACEngine(
 X: number, T: number, lambda: number, sigma: number, eta: number, gammaVal: number, benchmark: number
): ACResult {
 const steps = 60;
 const dt = T / steps;
 const k = Math.sqrt(lambda * sigma * sigma / Math.max(eta, 1e-10));
 const kT = k * T;
 const prices = generatePricePath(steps, sigma, T, benchmark);

 let totalPermanentCost = 0;
 let totalTemporaryCost = 0;
 let totalTimingRiskCost = 0;
 let totalCost = 0;
 let cumExecuted = 0;

 const trajectory: ACResult['trajectory'] = [];
 const fillNodes: ACResult['fillNodes'] = [];

 let optimalDuration = T;

 for (let i = 0; i <= steps; i++) {
  const t = i * dt;
  const arg = k * (T - t);
  const inventory = kT > 1e-10 ? X * Math.sinh(arg) / Math.sinh(kT) : X * (1 - t / T);
  const tradeRate = kT > 1e-10 ? X * k * Math.cosh(arg) / Math.sinh(kT) : X / T;

  const prevInventory = i === 0 ? X : trajectory[i - 1].inventory;
  const sharesToTrade = Math.max(0, prevInventory - inventory);
  const tradingVelocity = dt > 0 ? sharesToTrade / dt : 0;

  const permImpactCost = gammaVal * tradingVelocity * sharesToTrade * dt;
  const tempImpactCost = eta * tradingVelocity * sharesToTrade * dt;
  const timingRisk = sigma * sigma * dt * inventory * inventory;
  const totalSliceCost = permImpactCost + tempImpactCost;

  totalPermanentCost += permImpactCost;
  totalTemporaryCost += tempImpactCost;
  totalTimingRiskCost += timingRisk;
  totalCost += totalSliceCost;
  cumExecuted += sharesToTrade;

  const fillPrice = prices[i] * (1 + (eta * tradingVelocity / benchmark));

  trajectory.push({
   t: +t.toFixed(1),
   inventory: +inventory.toFixed(2),
   sharesToTrade: +sharesToTrade.toFixed(2),
   tradeRate: +tradeRate.toFixed(2),
   price: +prices[i].toFixed(4),
   fillPrice: +fillPrice.toFixed(4),
   cumulativePct: +((X > 0 ? cumExecuted / X : 0) * 100).toFixed(2),
   permCost: +permImpactCost.toFixed(4),
   tempCost: +tempImpactCost.toFixed(4),
   timingRisk: +timingRisk.toFixed(4),
  });

  if (inventory / X < 0.05 && optimalDuration === T) {
   optimalDuration = +t.toFixed(1);
  }

  if (i > 0 && i % 3 === 0) {
   fillNodes.push({
    t: +t.toFixed(1),
    fillPrice: +fillPrice.toFixed(4),
    size: Math.max(20, Math.min(100, sharesToTrade / X * 300)),
    color: fillPrice <= benchmark ? '#22c55e' : '#ef4444',
   });
  }
 }

 const implementationShortfall = totalCost;
 const slippageBps = benchmark > 0 ? (implementationShortfall / (X * benchmark)) * 10000 : 0;
 const avgFillPrice = trajectory.length > 0
  ? trajectory.reduce((s, r) => s + r.fillPrice, 0) / trajectory.length
  : benchmark;

 const executionTable = trajectory.filter((_, i) => i % Math.max(1, Math.floor(steps / 10)) === 0 || i === steps).map(s => ({
  timeMin: s.t,
  sharesToTrade: Math.round(s.sharesToTrade),
  remainingInventory: Math.round(s.inventory),
  fillPrice: s.fillPrice,
  deviation: +(s.fillPrice - benchmark).toFixed(4),
  tradeRate: s.tradeRate.toFixed(2),
 }));

 const isLethargic = lambda < 0.5 && eta > 0.25;

 return {
  trajectory, fillNodes, executionTable, prices,
  implementationShortfall: +implementationShortfall.toFixed(2),
  slippageBps: +slippageBps.toFixed(2),
  permanentImpact: +totalPermanentCost.toFixed(2),
  temporaryImpact: +totalTemporaryCost.toFixed(2),
  timingRiskCost: +totalTimingRiskCost.toFixed(2),
  avgFillPrice: +avgFillPrice.toFixed(4),
  benchmarkPrice: benchmark,
  k: +k.toFixed(4),
  lambda, sigma, eta, gammaVal,
  totalShares: Math.round(cumExecuted),
  optimalDuration: +optimalDuration.toFixed(1),
  isLethargic,
 };
}

function computeEfficientFrontier(
 X: number, T: number, sigma: number, eta: number, gammaVal: number, benchmark: number
): { lambda: number; cost: number; risk: number }[] {
 const lambdas = [0, 0.1, 0.25, 0.5, 1, 2, 3, 5, 7, 10];
 return lambdas.map(l => {
  const res = computeACEngine(X, T, l, sigma, eta, gammaVal, benchmark);
  return { lambda: l, cost: res.implementationShortfall, risk: res.timingRiskCost };
 });
}

export const ALMGREN_CHRISS_DEFAULTS = {
  nShares: 100000, horizon: 60, lambda: 0.5, volatility: 0.020,
  tempImpact: 0.10, permImpact: 0.00001, benchmark: 100.00,
};

export function computeAlmgrenChriss(p: Record<string, number>) {
  const { nShares, horizon, lambda, volatility, tempImpact, permImpact, benchmark } = p;
  const t0 = performance.now();
  const engine = computeACEngine(nShares, horizon, lambda, volatility, tempImpact, permImpact, benchmark);
  const computeTime = Math.round((performance.now() - t0) * 10) / 10;
  const chartData = engine.trajectory.map(pt => ({ t: pt.t, inventory: pt.inventory }));
  return {
    outputs: {
      shortfall: { label: 'Implementation Shortfall', value: `$${engine.implementationShortfall.toFixed(2)}`, color: 'text-emerald-400' },
      optimalDuration: { label: 'Optimal Duration', value: engine.optimalDuration.toFixed(1) },
      slippage: { label: 'Slippage (BPS)', value: engine.slippageBps.toFixed(2), color: 'text-cyan-400' },
      perm: { label: 'Permanent Impact', value: `$${engine.permanentImpact.toFixed(2)}`, color: 'text-amber-400' },
      temp: { label: 'Temporary Impact', value: `$${engine.temporaryImpact.toFixed(2)}`, color: 'text-cyan-400' },
      timingRisk: { label: 'Timing Risk', value: `$${engine.timingRiskCost.toFixed(2)}`, color: 'text-rose-400' },
    },
    status: engine.isLethargic ? ('warning' as const) : ('nominal' as const),
    errors: [],
    warnings: engine.isLethargic ? ['Algo lethargy — excessive market impact, optimize parameters'] : [],
    ...engine,
    chartData,
    computeTime,
  };
}

export const AlmgrenChrissWorkspace: React.FC<{ onBack?: () => void }> = ({ onBack }) => {
  const [dataMode, setDataMode] = useState<DataMode>('synthetic');
  const [symbol, setSymbol] = useState('');
  useAssetClassPreselect(setSymbol);

  const handleSnapshotReady = useCallback((snapshot: InstrumentSnapshot) => {
    setDataMode('live');
  }, []);

  const { data: candles, loading: candlesLoading } = useCandleData(symbol, { enabled: dataMode === 'live' });
  const { liveParams } = useModelData('ALMGREN_CHRISS', symbol, dataMode === 'live');

  const compute = useCallback((p: Record<string, number>) => {
    let params = p;
    if (dataMode === 'live' && liveParams.prices != null) {
      const prices = liveParams.prices as number[];
      if (prices.length > 0) params = { ...p, benchmark: prices[prices.length - 1] };
    }
    return computeAlmgrenChriss(params);
  }, [dataMode, liveParams]);

  const { params, result, wrapParamChange, recompute } = useQuantModel({
    modelId: 'ALMGREN_CHRISS',
    defaultParams: ALMGREN_CHRISS_DEFAULTS,
    compute,
  });

  useEffect(() => { recompute(); }, [dataMode, recompute]);

  const { nShares, horizon, lambda, volatility, tempImpact, permImpact, benchmark } = params;
  const engineResult = result;
  const latencyMs = result.computeTime;
  const chartData = result.chartData;

  const governingEquation = (
    <div className="pillar1-classic-typeset">
      <div className="latex-scroll-container flex flex-wrap items-center justify-center gap-x-6 gap-y-2 px-4">
        <div className="pillar1-classic-typeset"><BlockMath math="\min_{x(t)} J(x) = \mathbb{E}[\text{Cost}(x)] + \lambda \cdot \mathbb{V}[\text{Cost}(x)]" /></div>
        <div className="pillar1-classic-typeset"><BlockMath math="\mathbb{E}[\text{Cost}] = \sum \tau_i \gamma(v_i) + \sum \tau_i \eta(v_i)" /></div>
        <div className="pillar1-classic-typeset"><BlockMath math="\mathbb{V}[\text{Cost}] = \sigma^2 \sum \tau_i x_i^2" /></div>
      </div>
      <div className="latex-scroll-container flex flex-wrap items-center justify-center gap-x-6 gap-y-2 mt-3 pt-3 border-t border-white/5 px-4">
        <div className="pillar1-classic-typeset"><BlockMath math="k = \sqrt{\frac{\lambda \sigma^2}{\eta}}" /></div>
        <div className="pillar1-classic-typeset"><BlockMath math="x(t) = X \cdot \frac{\sinh(k(T-t))}{\sinh(kT)}" /></div>
        <div className="pillar1-classic-typeset"><BlockMath math={`
\\begin{aligned}
\\gamma(v_t) &= \\gamma \\cdot v_t \\\\
\\eta(v_t) &= \\eta \\cdot v_t
\\end{aligned}
`} /></div>
      </div>
      <div className="mt-3 flex items-center justify-center gap-3 sm:gap-6 text-xs text-white/40 font-mono leading-relaxed flex-wrap">
        <span>{'J(x): Objective = Expected Cost + \u03BB'} \u00b7 {'Variance'}</span>
        <span>{'\u03B3(v) = \u03B3'} \u00b7 {'v: Permanent impact (information leakage)'}</span>
        <span>{'\u03B7(v) = \u03B7'} \u00b7 {'v: Temporary impact (order book depth)'}</span>
        <span>{'\u03c3'}{'\u00b2'} {'\u00b7'} {'\u03a3'} {'\u03c4_i x_i'}{'\u00b2'}: Dollarized timing risk</span>
        <span>sinh/cosh: Euler-Lagrange closed-form solution</span>
      </div>
    </div>
  );

  const parameterControls = (
    <div className="space-y-4">
      <div className="text-xs text-white font-semibold uppercase tracking-wider flex items-center gap-2">
        <GitFork size={14} className="text-cyan-400" />
        EXECUTION ENGINE CONFIGURATION
      </div>
      <div className="space-y-4">
        <h3 className="text-[11px] font-mono font-bold uppercase tracking-wider text-white/40 border-l-2 border-cyan-400 pl-2">
          Order Profile
        </h3>
        <ParamSlider modelId="ALMGREN_CHRISS" symbol="X" label="Total Order Size (X)" value={nShares} min={10000} max={1000000} step={10000} decimals={0}
          subtext="Absolute block size to execute."
          formatValue={v => `${(v / 1000).toFixed(0)}K`}
          onChange={wrapParamChange('nShares')} accentColor="#10b981" />
        <ParamSlider modelId="ALMGREN_CHRISS" symbol="T" label="Horizon Time (T / Minutes)" value={horizon} min={1} max={480} step={5} decimals={0}
          subtext="Total time allocated to complete the block order."
          formatValue={v => `${v} min`}
          onChange={wrapParamChange('horizon')} accentColor="#06b6d4" />
        <h3 className="text-[11px] font-mono font-bold uppercase tracking-wider text-white/40 border-l-2 border-cyan-400 pl-2 pt-3">
          Market Microstructure
        </h3>
        <ParamSlider modelId="ALMGREN_CHRISS" symbol="σ" label="Asset Volatility (σ)" value={volatility} min={0.01} max={0.10} step={0.001} decimals={3}
          subtext="Price variance per unit time."
          formatValue={v => `${(v * 100).toFixed(1)}%`}
          onChange={wrapParamChange('volatility')} accentColor="#3b82f6" />
        <ParamSlider modelId="ALMGREN_CHRISS" symbol="η" label="Temporary Impact Coeff (η)" value={tempImpact} min={0.01} max={0.50} step={0.005} decimals={3}
          subtext="Liquidity premium — order book depth cost."
          onChange={wrapParamChange('tempImpact')} accentColor="#ef4444" />
        <ParamSlider modelId="ALMGREN_CHRISS" symbol="γ" label="Permanent Impact Coeff (γ)" value={permImpact} min={1e-6} max={1e-4} step={1e-6} decimals={6}
          subtext="Information leakage — structural mid-price shift."
          formatValue={v => v.toExponential(1)}
          onChange={wrapParamChange('permImpact')} accentColor="#f59e0b" />
        <h3 className="text-[11px] font-mono font-bold uppercase tracking-wider text-white/40 border-l-2 border-white/40 pl-2 pt-3">
          Strategic Control
        </h3>
        <ParamSlider modelId="ALMGREN_CHRISS" symbol="λ" label="Risk Aversion (λ)" value={lambda} min={0} max={10} step={0.1} decimals={1}
          subtext="Risk aversion intensity — 0.0 = passive slicing, 10.0 = rapid liquidation."
          onChange={wrapParamChange('lambda')} accentColor="#a855f7"
          formatValue={v => v.toFixed(1)} />
        <ParamSlider modelId="ALMGREN_CHRISS" symbol="P0" label="Benchmark Price" value={benchmark} min={1} max={1000} step={1} decimals={2}
          subtext="Arrival / mid price benchmark."
          onChange={wrapParamChange('benchmark')} accentColor="#22d3ee" />
      </div>
    </div>
  );

  const outputPanel = (
    <div className="flex flex-col gap-4">
      <div>
        <div className="text-[11px] font-mono font-bold uppercase tracking-wider text-white/40 border-l-2 border-cyan-400 pl-2 mb-2.5">
          Governing Cost Function
        </div>
        <div className="bg-[#0a0b0d] border border-white/5 rounded-none divide-y divide-white/5">
          <div className="flex items-center justify-center px-3 py-2.5">
            <span className="text-[11px] font-mono text-white/50">min J(x) = E[Cost] + lambda * Var[Cost]</span>
          </div>
          <div className="flex items-center justify-center px-3 py-2.5">
            <span className="text-[11px] font-mono text-white/50">x(t) = X * sinh(k(T-t)) / sinh(kT) , k = sqrt(lambda*sigma^2/eta)</span>
          </div>
        </div>
      </div>
      <div>
        <div className="text-[11px] font-mono font-bold uppercase tracking-wider text-white/40 border-l-2 border-emerald-400/30 pl-2 mb-2.5">
          Execution Efficiency Metrics
        </div>
        <div className="bg-[#0a0b0d] border border-white/5 rounded-none p-3 text-center">
          <p className="text-[10px] font-mono text-white/40 uppercase tracking-widest mb-1">Projected Implementation Shortfall</p>
          <p className="text-3xl font-bold font-mono tracking-tight" style={{ color: '#10b981', textShadow: '0 0 20px rgba(222,255,154,0.3), 0 0 40px rgba(222,255,154,0.15)' }}>
            ${engineResult.implementationShortfall.toFixed(2)}
          </p>
          <div className="flex justify-center gap-6 mt-2 text-xs font-mono">
            <div>
              <p className="text-white/40">Optimal Duration (mins)</p>
              <p className="text-lg font-bold text-cyan-400">{engineResult.optimalDuration.toFixed(1)}</p>
            </div>
            <div>
              <p className="text-white/40">Estimated Slippage (BPS)</p>
              <p className="text-lg font-bold text-emerald-400">{engineResult.slippageBps.toFixed(2)}</p>
            </div>
          </div>
        </div>
        <div className="grid grid-cols-3 gap-1.5 mt-1.5">
          <div className="bg-[#0a0b0d] border border-white/5 rounded-none p-2 text-center">
            <p className="text-[9px] font-mono text-white/40 uppercase tracking-wider">Permanent Impact</p>
            <p className="text-sm font-bold font-mono text-amber-400">${engineResult.permanentImpact.toFixed(2)}</p>
          </div>
          <div className="bg-[#0a0b0d] border border-white/5 rounded-none p-2 text-center">
            <p className="text-[9px] font-mono text-white/40 uppercase tracking-wider">Temporary Impact</p>
            <p className="text-sm font-bold font-mono text-cyan-400">${engineResult.temporaryImpact.toFixed(2)}</p>
          </div>
          <div className="bg-[#0a0b0d] border border-white/5 rounded-none p-2 text-center">
            <p className="text-[9px] font-mono text-white/40 uppercase tracking-wider">Timing Risk</p>
            <p className="text-sm font-bold font-mono text-rose-400">${engineResult.timingRiskCost.toFixed(2)}</p>
          </div>
        </div>
      </div>
      <div>
        <div className="text-[11px] font-mono font-bold uppercase tracking-wider text-white/40 border-l-2 border-purple-400 pl-2 mb-2.5">
          Optimal Execution Ledger
        </div>
        <div className="bg-[#0a0b0d] border border-white/5 rounded-none overflow-hidden">
          <div className="grid grid-cols-3 text-[10px] font-mono font-bold text-white/30 uppercase tracking-wider px-3 py-1.5 bg-[#0a0b0d]/80 border-b border-white/5">
            <span>Time (min)</span>
            <span className="text-center">Shares</span>
            <span className="text-right">Remaining</span>
          </div>
          <div className="max-h-[130px] overflow-y-auto custom-scrollbar divide-y divide-white/5">
            {engineResult.executionTable.map((row, i) => (
              <div key={i} className="grid grid-cols-3 text-[11px] font-mono px-3 py-1.5">
                <span className="text-white/50">{row.timeMin.toFixed(1)}</span>
                <span className="text-center text-white/70">{row.sharesToTrade.toLocaleString()}</span>
                <span className="text-right text-white/50">{row.remainingInventory.toLocaleString()}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
      <div>
        <div className="text-[11px] font-mono font-bold uppercase tracking-wider text-white/40 border-l-2 border-amber-400 pl-2 mb-2.5">
          Execution Sentinel Guardrail
        </div>
        <div className="bg-[#0a0b0d] border border-white/5 rounded-none p-3 text-center">
          {engineResult.isLethargic ? (
            <p className="text-xs font-mono font-bold text-rose-400" style={{ animation: 'acBlink 1s step-end infinite' }}>
              [ WARNING // ALGO LETHARGY // EXCESSIVE MARKET IMPACT // OPTIMIZE PARAMETERS ]
            </p>
          ) : (
            <p className="text-xs font-mono font-bold text-emerald-400">
              EXECUTION PATH: OPTIMIZED
            </p>
          )}
        </div>
      </div>
      <style>{`@keyframes acBlink { 50% { opacity: 0; } }`}</style>
    </div>
  );

  const chartSection = (
    <>
      <div className="w-full bg-[#0a0b0d] border border-white/5 rounded-none" style={{ height: 360 }}>
        <ResponsiveContainer width="100%" height={360}>
          <AreaChart data={chartData} margin={{ top: 16, right: 14, bottom: 12, left: 10 }}>
            <defs>
              <linearGradient id="decayGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#06b6d4" stopOpacity={0.35} />
                <stop offset="100%" stopColor="#06b6d4" stopOpacity={0.02} />
              </linearGradient>
            </defs>
            <CartesianGrid stroke="#1e293b" opacity={0.12} strokeDasharray="3 3" />
            <XAxis dataKey="t" stroke="rgba(255,255,255,0.4)" tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 9, fontFamily: 'JetBrains Mono' }}
              label={{ value: 'Time (minutes)', position: 'bottom', fill: 'rgba(255,255,255,0.4)', fontSize: 10 }}
              domain={[0, horizon]} />
            <YAxis stroke="rgba(255,255,255,0.4)" tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 9, fontFamily: 'JetBrains Mono' }}
              tickFormatter={(v: number) => `${(v / 1000).toFixed(0)}K`}
              domain={[0, 'auto']}
              label={{ value: 'Inventory (shares)', angle: -90, position: 'insideLeft', fill: 'rgba(255,255,255,0.4)', fontSize: 10, style: { textAnchor: 'middle' } }} />
            <Tooltip contentStyle={{ backgroundColor: '#090d16', borderColor: 'rgba(255,255,255,0.2)', borderRadius: '0px', fontSize: '10px', fontFamily: 'JetBrains Mono' }}
              formatter={(value: number) => [Math.round(value).toLocaleString(), 'Inventory']} />
            <ReferenceLine y={0} stroke="rgba(255,255,255,0.2)" strokeWidth={0.5} strokeDasharray="4 4" />
            <Area type="monotone" dataKey="inventory" stroke="#06b6d4" strokeWidth={2.5} fill="url(#decayGrad)" isAnimationActive={false} dot={false} />
          </AreaChart>
        </ResponsiveContainer>
      </div>
      <div className="mt-3 text-xs font-mono text-white/40 bg-[#0a0b0d] p-3 rounded-none border border-white/5 leading-relaxed">
        <span className="text-white/40 font-bold">Interaction Physics:</span> Risk Aversion (lambda) UP <span className="text-cyan-400">bends curve sharply downward</span> - front-loading execution to minimize volatility drift. Temporary Impact (eta) UP <span className="text-emerald-400">flattens the trajectory</span> - stretching execution to protect liquidity depth and avoid excessive market impact costs.
      </div>
    </>
  );

  return (
    <AbstractModelLayout
      title="Almgren-Chriss Framework"
      description="Optimal execution — expected cost + variance penalty minimization"
      icon="AC"
      onBack={onBack}
      modelId="ALMGREN_CHRISS"
      governingEquation={governingEquation}
      parameterControls={parameterControls}
      outputPanel={outputPanel}
      chartSection={chartSection}
      status={result.status}
      errors={result.errors}
      warnings={result.warnings}
      latency={`${latencyMs}ms`}
      headerExtra={
        <>
          <InstrumentPicker symbol={symbol} onSymbolChange={setSymbol} loading={candlesLoading} onSnapshotReady={handleSnapshotReady} />
          <div className="flex items-center gap-1.5 text-xs font-mono text-white/40 bg-[#0a0b0d]/60 px-3 py-1.5 rounded-none border border-white/5">
            <Cpu size={12} className="text-cyan-400" />
            <span className="text-emerald-400">AC SOLVER ACTIVE</span>
            <span className="text-white/40 mx-1">|</span>
            <span className="text-white/40">k={engineResult.k}</span>
          </div>
          <div className="flex items-center gap-1.5 text-xs font-mono text-white/40 bg-[#0a0b0d]/60 px-3 py-1.5 rounded-none border border-white/5">
            <Gauge size={12} className="text-cyan-400" />
            <span className="text-cyan-400">{latencyMs}ms</span>
          </div>
        </>
      }
    />
  );
};
