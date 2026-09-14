import React, { useState, useMemo, useCallback, useRef } from 'react';
import { useAssetClassPreselect } from '../hooks/useAssetClassPreselect';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ReferenceDot, ReferenceLine } from 'recharts';
import { BlockMath } from './math/MathRenderer';
import { AbstractModelLayout } from './AbstractModelLayout';
import { ParamSlider } from './ParamSlider';
import { useQuantModel } from '../hooks/useQuantModel';
import { runModelSync } from '../modelRunner';
import { ExportToolbar } from './ExportToolbar';
import { MODEL_FORMULA_MAP } from '../registries/models';
import { InstrumentPicker } from './InstrumentPicker';
import type { InstrumentSnapshot } from '../lib/api';
import type { DataMode } from '../types/marketData';
import { useCandleData } from '../hooks/useCandleData';
import { useModelData } from '../hooks/useModelData';
import { candlesToVolatility, candlesToReturns } from '../lib/dataAdapters';

const BreathingDot: React.FC<{ cx?: number; cy?: number; r?: number }> = ({ cx, cy, r = 5 }) => {
  if (cx == null || cy == null) return null;
  return (
    <g>
      <circle cx={cx} cy={cy} r={r + 3} fill="none" stroke="rgba(6,182,212,0.3)" strokeWidth={1}>
        <animate attributeName="r" from={r + 3} to={r + 8} dur="1.5s" repeatCount="indefinite" />
        <animate attributeName="opacity" from="0.3" to="0" dur="1.5s" repeatCount="indefinite" />
      </circle>
      <circle cx={cx} cy={cy} r={r} fill="#06b6d4" stroke="#0a0b0d" strokeWidth={2}>
        <animate attributeName="r" from={r} to={r + 1.5} dur="1.5s" repeatCount="indefinite" />
      </circle>
    </g>
  );
};

const CrosshairTooltip: React.FC<{ active?: boolean; payload?: any[]; label?: number }> = ({ active, payload }) => {
  if (!active || !payload?.length) return null;
  const d = payload[0].payload;
  return (
    <div className="bg-black border border-white/10 font-mono text-xs px-3 py-2" style={{ backgroundColor: '#0a0b0d' }}>
      <div className="text-white/60">X: Volatility (β) = {d.beta.toFixed(2)}</div>
      <div className="text-cyan-400">Y: Return E(R) = {d.er.toFixed(2)}%</div>
    </div>
  );
};

const SCENARIOS = [
  { label: '1930s Great Depression', beta: 1.0, rf: 0.028, erm: -0.015 },
  { label: '1940s WWII/Post-War', beta: 1.0, rf: 0.023, erm: 0.085 },
  { label: '1950s Post-War Boom', beta: 1.0, rf: 0.030, erm: 0.165 },
  { label: '1960s Go-Go Years', beta: 1.0, rf: 0.045, erm: 0.075 },
  { label: '1970s Stagflation', beta: 1.0, rf: 0.075, erm: 0.050 },
  { label: '1980s Bull Market', beta: 1.0, rf: 0.115, erm: 0.145 },
  { label: '1990s Tech Boom', beta: 1.0, rf: 0.065, erm: 0.150 },
  { label: '2000s Lost Decade', beta: 1.0, rf: 0.045, erm: -0.015 },
  { label: '2010s ZIRP Recovery', beta: 1.0, rf: 0.025, erm: 0.110 },
  { label: '2020s Post-COVID', beta: 1.0, rf: 0.030, erm: 0.100 },
];

const HISTORIC_PRESETS = [
  { label: 'Total Market Avg (β=0.91)', rf: 0.042, beta: 0.91, erm: 0.085 },
  { label: 'Software/Internet (β=1.69)', rf: 0.042, beta: 1.69, erm: 0.085 },
  { label: 'Tech Hardware (β=1.35)', rf: 0.042, beta: 1.35, erm: 0.085 },
  { label: 'Auto & Truck (β=1.46)', rf: 0.042, beta: 1.46, erm: 0.085 },
  { label: 'Aerospace/Defense (β=0.95)', rf: 0.042, beta: 0.95, erm: 0.085 },
  { label: 'Regional Banks (β=0.40)', rf: 0.042, beta: 0.40, erm: 0.085 },
  { label: 'Utility Defensive (β=0.24)', rf: 0.042, beta: 0.24, erm: 0.085 },
];

function computeCAPM(params: Record<string, number>) {
  const { rf, beta, erm, rs } = params;

  const outcome = runModelSync('CAPM', {
    risk_free_rate: rf,
    beta,
    market_return: erm,
  });

  if (outcome.status !== 'SUCCESS' || !outcome.result) {
    return {
      outputs: {},
      errors: outcome.errors.length ? outcome.errors : ['Model execution failed.'],
      status: 'error' as const,
    };
  }

  const m = outcome.result.metrics;
  const v = outcome.result.visualization_data ?? {};

  const eriPct = m.expected_return_pct as number;
  const riskPremiumPct = (m.market_risk_premium as number) * 100;
  const alphaDiff = (rs - eriPct / 100) * 100;
  const isUndervalued = alphaDiff > 0;
  const treynorRatio = beta > 0 ? ((eriPct / 100 - rf) / beta) * 100 : 0;
  const trackingError = Math.abs(alphaDiff) / 100;
  const spotReturn = rs;

  const smlBetas = Array.isArray(v.betas) ? (v.betas as number[]) : [];
  const smlReturns = Array.isArray(v.sml_returns) ? (v.sml_returns as number[]) : [];
  const smlData: { beta: number; er: number }[] = smlBetas.map((b, i) => ({
    beta: b,
    er: (smlReturns[i] ?? 0) * 100,
  }));

  const warnings: string[] = [];
  if (erm < rf) warnings.push('Negative Risk Premium — MRP Inversion');
  if (beta > 2.5 || beta < 0.1) warnings.push('Extreme Beta — Systematic Risk Out of Bounds');

  return {
    outputs: {
      eri: { label: 'E(Ri) Hurdle', value: `${eriPct.toFixed(3)}%`, color: 'text-cyan-400' },
      riskPremium: { label: 'Risk Premium', value: `${riskPremiumPct.toFixed(3)}%`, color: 'text-cyan-400' },
      alpha: { label: 'Alpha', value: `${isUndervalued ? '+' : ''}${alphaDiff.toFixed(2)}%`, color: isUndervalued ? 'text-emerald-400' : 'text-amber-400' },
      treynor: { label: 'Treynor Ratio', value: `${treynorRatio.toFixed(3)}%`, color: 'text-white' },
    },
    status: warnings.length > 0 ? 'warning' as const : 'nominal' as const,
    warnings,
    eriPct, riskPremiumPct, alphaDiff, isUndervalued, treynorRatio, trackingError,
    spotReturn, smlData,
  };
}

export const CAPMWorkspace: React.FC<{ onBack?: () => void }> = ({ onBack }) => {
  const [dataMode, setDataMode] = useState<DataMode>('synthetic');
  const [symbol, setSymbol] = useState('');
  useAssetClassPreselect(setSymbol);

  const { data: candles, loading: candlesLoading } = useCandleData(symbol, { enabled: dataMode === 'live' });
  const { liveParams } = useModelData('CAPM', symbol, dataMode === 'live');

  const [showScenarioOverlay, setShowScenarioOverlay] = useState(false);
  const chartContainerRef = useRef<HTMLDivElement>(null);

  const compute = useCallback((p: Record<string, number>) => {
    return computeCAPM({ ...p, ...(dataMode === 'live' ? liveParams : {}) });
  }, [dataMode, liveParams]);

  const { params, result, wrapParamChange, mergeParams, setParam } = useQuantModel({
    modelId: 'CAPM',
    defaultParams: { rf: 0.045, beta: 1.1, erm: 0.10, rs: 0.108 },
    compute,
  });
  const handleSnapshotReady = useCallback((snapshot: InstrumentSnapshot) => {
    const patch: Record<string, number> = {};
    if (snapshot.price > 0) {
      patch.S = snapshot.price;
    }
    if (snapshot.volatility20d != null && snapshot.volatility20d > 0) {
      patch.sigma = snapshot.volatility20d;
    }
    if (Object.keys(patch).length > 0) {
      mergeParams(patch);
    }
    setDataMode('live');
  }, [mergeParams]);

  const { eriPct, riskPremiumPct, alphaDiff, isUndervalued, treynorRatio, trackingError, spotReturn, smlData } = result;
  const isExtremeBeta = params.beta > 2.5 || params.beta < 0.1;
  const isExtremeRf = params.rf > 0.12 || (params.rf < 0.001 && params.rf > 0);

  const applyScenario = useCallback((s: typeof SCENARIOS[0]) => {
    setParam('beta', s.beta);
    setParam('rf', s.rf);
    setParam('erm', s.erm);
    setShowScenarioOverlay(false);
  }, [setParam]);

  const governingEquation = (
    <div className="pillar1-classic-typeset">
      <div className="font-mono text-[10px] text-white/40 uppercase tracking-widest mb-3">
        Governing Equation — Single-Factor Equilibrium Framework
      </div>
      <BlockMath math="E(R_i) = R_f + \beta_i[E(R_m) - R_f]" />
      <div className="mt-3 relative">
        <button onClick={() => setShowScenarioOverlay(!showScenarioOverlay)}
          className="border border-white/10 px-3 py-1.5 font-mono text-[10px] text-white/40 uppercase tracking-widest hover:border-white/30 transition-colors">
          {showScenarioOverlay ? '▼ SCENARIO_SIMULATION' : '▶ SCENARIO_SIMULATION'}
        </button>
        {showScenarioOverlay && (
          <div className="absolute top-full left-1/2 -translate-x-1/2 mt-2 z-50 border border-white/10 p-3 min-w-[280px]" style={{ backgroundColor: '#0a0b0d' }}>
            <div className="font-mono text-[10px] text-white/40 uppercase tracking-widest mb-2">Stress Scenario Engine</div>
            <div className="space-y-1.5">
              {SCENARIOS.map(s => (
                <button key={s.label} onClick={() => applyScenario(s)}
                  className="w-full text-left border border-white/5 px-3 py-2 font-mono text-xs text-white/60 hover:border-white/20 hover:text-white transition-colors">
                  <span className="text-white/40">// </span>{s.label}
                  <span className="text-white/30 text-[10px] ml-2">β={s.beta.toFixed(1)} Rf={(s.rf * 100).toFixed(1)}%</span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );

  const parameterControls = (
    <div className="space-y-4">
      <ParamSlider modelId="CAPM" symbol="R_f" value={params.rf} min={0} max={0.15} step={0.001} decimals={3}
        subtext="Global sovereign risk-free benchmark yield."
        extreme={isExtremeRf} onChange={wrapParamChange('rf')} />
      <ParamSlider modelId="CAPM" symbol="β" value={params.beta} min={0} max={3.0} step={0.01} decimals={2}
        subtext="Asset sensitivity factor relative to market fluctuations."
        extreme={isExtremeBeta} onChange={wrapParamChange('beta')} />
      <ParamSlider modelId="CAPM" symbol="E(R_m)" value={params.erm} min={0} max={0.25} step={0.001} decimals={3}
        subtext="Long-term historical baseline yield of broad equity index."
        onChange={wrapParamChange('erm')} />
      <ParamSlider modelId="CAPM" symbol="E(R_s)" value={params.rs} min={-0.05} max={0.3} step={0.001} decimals={3}
        subtext="Observed (realized) spot return — used to compute alpha against the model hurdle."
        onChange={wrapParamChange('rs')} />
      <div className="space-y-1">
        <div className="font-mono text-[10px] text-white/30 uppercase tracking-wider">Historic Preset Vectors</div>
        <div className="flex flex-wrap gap-1">
          {HISTORIC_PRESETS.map(p => (
            <button key={p.label} onClick={() => { setParam('rf', p.rf); setParam('beta', p.beta); setParam('erm', p.erm); }}
              className="border border-white/5 px-2 py-1 font-mono text-[9px] text-white/40 hover:border-white/20 hover:text-white transition-colors">
              {p.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );

  const outputPanel = (
    <div className="bg-[#0a0b0d] border border-white/5 p-4 space-y-4">
      <div className="font-mono text-[10px] text-white/40 uppercase tracking-widest border-b border-white/5 pb-2">// ENGINE_OUTPUT // CAPM_ANALYTICS</div>
      <div className="border border-white/5 p-3 space-y-1.5">
        <div className="font-mono text-[10px] text-white/40 uppercase tracking-wider">Realized Alpha Generation</div>
        <div className="flex items-center justify-between">
          <span className="font-mono text-[10px] text-white/40">Spot Return vs Hurdle</span>
          <span className={`font-mono text-sm ${isUndervalued ? 'text-emerald-400' : 'text-amber-400'}`}>
            {isUndervalued ? '+' : ''}{alphaDiff?.toFixed(2) ?? '0'}%
          </span>
        </div>
        <div className="flex items-center gap-2">
          <span className={`font-mono text-[10px] uppercase tracking-wider px-1.5 py-0.5 border ${isUndervalued ? 'text-emerald-400 border-emerald-400/30' : 'text-amber-400 border-amber-400/30'}`}>
            {isUndervalued ? '+α GAIN' : '−α LOSS'}
          </span>
          <span className="font-mono text-[10px] text-white/40">Tracking Error: {trackingError?.toFixed(4) ?? '0'}</span>
        </div>
      </div>
      <div className="border border-white/5 p-3 space-y-1.5">
        <div className="font-mono text-[10px] text-white/40 uppercase tracking-wider">Systematic vs Idiosyncratic Variance</div>
        <div className="flex items-center justify-between">
          <span className="font-mono text-[10px] text-white/40">Systematic Risk Premium</span>
          <span className="font-mono text-sm text-white">{riskPremiumPct?.toFixed(3) ?? '0'}%</span>
        </div>
        <div className="flex items-center justify-between">
          <span className="font-mono text-[10px] text-white/40">Treynor Ratio</span>
          <span className="font-mono text-sm text-white">{treynorRatio?.toFixed(3) ?? '0'}%</span>
        </div>
      </div>
      {result.warnings && result.warnings.length > 0 ? (
        <div className="border border-amber-400/30 p-3 text-center">
          <span className="font-mono text-[10px] text-amber-400 uppercase tracking-widest">[ WARNING // {result.warnings[0]} ]</span>
        </div>
      ) : (
        <div className="border border-emerald-400/20 p-3 text-center">
          <span className="font-mono text-xs text-emerald-400 uppercase tracking-widest">[ PASS // SYSTEM_VALIDATED ]</span>
        </div>
      )}
    </div>
  );

  const chartSection = (
    <>
      <div className="flex items-center justify-between mb-3">
        <span className="text-[10px] font-mono text-white/40 uppercase tracking-wider">Security Market Line (SML)</span>
        <ExportToolbar
          modelId="CAPM"
          modelName="Capital Asset Pricing Model"
          params={params}
          results={{ eriPct, riskPremiumPct, alphaDiff, treynorRatio }}
          chartData={smlData}
          formulaLatex={MODEL_FORMULA_MAP['CAPM']}
          chartContainerRef={chartContainerRef}
          compact
        />
      </div>
      <div ref={chartContainerRef} className="border border-white/5" style={{ aspectRatio: '16/9', maxHeight: '260px' }}>
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={smlData} margin={{ top: 8, right: 12, left: 8, bottom: 8 }}>
            <CartesianGrid strokeDasharray="2 2" stroke="rgba(255,255,255,0.04)" />
            <XAxis dataKey="beta" type="number" domain={[0, 2.5]} tickCount={6}
              tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 9, fontFamily: 'ui-monospace, monospace' }}
              axisLine={{ stroke: 'rgba(255,255,255,0.06)' }} tickLine={false}
              label={{ value: 'Systematic Risk (β)', position: 'bottom', fill: 'rgba(255,255,255,0.4)', fontSize: 9, fontFamily: 'ui-monospace, monospace', dy: 6 }} />
            <YAxis tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 9, fontFamily: 'ui-monospace, monospace' }}
              axisLine={{ stroke: 'rgba(255,255,255,0.06)' }} tickLine={false}
              tickFormatter={(v: number) => `${v}%`}
              label={{ value: 'E(R) %', angle: -90, position: 'insideLeft', fill: 'rgba(255,255,255,0.4)', fontSize: 9, fontFamily: 'ui-monospace, monospace', dx: -2 }} />
            <Tooltip content={<CrosshairTooltip />} cursor={{ stroke: 'rgba(255,255,255,0.15)', strokeDasharray: '3 3' }} />
            <Line type="monotone" dataKey="er" stroke="#06b6d4" strokeWidth={1.5} dot={false} activeDot={{ r: 4, fill: '#06b6d4', stroke: '#0a0b0d', strokeWidth: 2 }} isAnimationActive={false} />
            <ReferenceLine x={params.beta} stroke="rgba(255,255,255,0.06)" strokeDasharray="3 3" strokeWidth={1} />
            <ReferenceLine y={eriPct} stroke="rgba(255,255,255,0.06)" strokeDasharray="3 3" strokeWidth={1} />
            <ReferenceDot x={0} y={params.rf * 100} r={3} fill="rgba(255,255,255,0.3)" stroke="#0a0b0d" strokeWidth={1} />
            <ReferenceDot x={params.beta} y={eriPct} shape={<BreathingDot r={4} />} />
          </LineChart>
        </ResponsiveContainer>
      </div>
      <div className="space-y-1.5 border border-white/5 p-3 mt-3">
        <div className="font-mono text-[10px] text-white/40 uppercase tracking-wider">Live Execution Stream</div>
        <div className="flex items-center justify-between border-b border-white/5 pb-1">
          <span className="font-mono text-[10px] text-white/40">E(Ri) Hurdle</span>
          <span className="font-mono text-xs text-white">{eriPct?.toFixed(3) ?? '0'}%</span>
        </div>
        <div className="flex items-center justify-between border-b border-white/5 pb-1">
          <span className="font-mono text-[10px] text-white/40">Risk Premium</span>
          <span className="font-mono text-xs text-cyan-400">{riskPremiumPct?.toFixed(3) ?? '0'}%</span>
        </div>
        <div className="flex items-center justify-between">
          <span className="font-mono text-[10px] text-white/40">Observed vs Model</span>
          <span className={`font-mono text-xs ${isUndervalued ? 'text-emerald-400' : 'text-amber-400'}`}>
            {(spotReturn * 100).toFixed(2)}% / {eriPct?.toFixed(2) ?? '0'}%
          </span>
        </div>
      </div>
    </>
  );

  return (
    <AbstractModelLayout
      title="Capital Asset Pricing Model"
      description="Single-factor equilibrium framework for expected return estimation."
      icon="β"
      onBack={onBack}
      modelId="CAPM"
      governingEquation={governingEquation}
      parameterControls={parameterControls}
      outputPanel={outputPanel}
      chartSection={chartSection}
      status={result.status}
      warnings={result.warnings}
      headerExtra={<InstrumentPicker symbol={symbol} onSymbolChange={setSymbol} loading={candlesLoading} onSnapshotReady={handleSnapshotReady} />}
    />
  );
};
