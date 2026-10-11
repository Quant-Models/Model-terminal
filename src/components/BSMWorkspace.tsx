import React, { useState, useMemo, useRef, useCallback, Suspense } from 'react';
import { useAssetClassPreselect } from '../hooks/useAssetClassPreselect';
import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid, ReferenceLine, Legend } from 'recharts';
import { BlockMath, InlineMath } from './math/MathRenderer';
import { Activity, Brain } from 'lucide-react';
import { AbstractModelLayout } from './AbstractModelLayout';
import { ParamSlider } from './ParamSlider';
import { useQuantModel } from '../hooks/useQuantModel';
import { runModelSync } from '../modelRunner';
import { ExportToolbar } from './ExportToolbar';
import { ServerCrossCheckBadge } from './ServerCrossCheckBadge';
import { MODEL_FORMULA_MAP } from '../registries/models';
import { explainResult, type ExplainResult } from '../math/explainResultEngine';
import { BSM_CONFIG, explainBSM, BSM_INSIGHT } from '../math/modelExplanations';
import { bsmGreeks } from '../math/bsm';
import { normCdf } from '../math/normal';
import type { DataMode } from '../types/marketData';
import { useCandleData } from '../hooks/useCandleData';
import { useModelData } from '../hooks/useModelData';
import { InstrumentPicker } from './InstrumentPicker';
import type { InstrumentSnapshot } from '../lib/api';

const ExplainResultModal = React.lazy(() => import('./ExplainResultModal').then(m => ({ default: m.ExplainResultModal })));

function computeBSM(params: Record<string, number>) {
  const { S, K, days, r, sigma } = params;
  const T = days / 365;

  if (T <= 0 || sigma <= 0) {
    return {
      outputs: {},
      errors: ['Invalid parameters — time to maturity or volatility must be positive.'],
      status: 'error' as const,
    };
  }

  const outcome = runModelSync('BLACK_SCHOLES', {
    S0: S,
    K,
    T,
    r: r / 100,
    sigma: sigma / 100,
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

  const callPrice = m.call as number;
  const putPrice = m.put as number;
  const callDelta = m.delta_call as number;
  const putDelta = m.delta_put as number;
  const gamma = m.gamma as number;
  const vega = m.vega as number;
  const thetaCall = (m.theta_call as number) / 365;
  const thetaPut = (m.theta_put as number) / 365;
  const rhoCall = m.rho_call as number;
  const rhoPut = m.rho_put as number;
  const d1 = m.d1 as number;
  const d2 = m.d2 as number;

  const isGammaWarning = days < 2 && Math.abs(S - K) / K < 0.01;

  const strikes = Array.isArray(v.strikes) ? (v.strikes as number[]) : [];
  const callPrices = Array.isArray(v.call_prices) ? (v.call_prices as number[]) : [];
  const payoffData: any[] = strikes.map((price, i) => ({
    price,
    intrinsic: Math.max(0, price - K),
    premium: callPrices[i] ?? 0,
  }));

  return {
    outputs: {
      callPrice: { label: 'Call Price', value: `$${callPrice.toFixed(2)}`, color: 'text-cyan-400' },
      putPrice: { label: 'Put Price', value: `$${putPrice.toFixed(2)}`, color: 'text-rose-400' },
      delta: { label: 'Delta', value: callDelta.toFixed(4), color: 'text-cyan-400' },
      gamma: { label: 'Gamma', value: gamma.toFixed(4), color: 'text-cyan-400' },
      theta: { label: 'Theta (daily)', value: thetaCall.toFixed(4), color: 'text-rose-400' },
      vega: { label: 'Vega', value: vega.toFixed(4), color: 'text-cyan-400' },
    },
    chartData: payoffData,
    status: 'nominal' as const,
    callPrice, putPrice, callDelta, putDelta, gamma, thetaCall, thetaPut, vega,
    rhoCall, rhoPut, d1, d2, isGammaWarning,
    contractTab: 'CALL' as 'CALL' | 'PUT',
  };
}

const TAB_ACTIVE = { background: 'rgba(255,255,255,0.08)', border: '1px solid rgba(255,255,255,0.2)' } as const;
const TAB_INACTIVE = { background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)' } as const;
const GAMMA_WARNING_BG = { background: 'rgba(251,191,36,0.06)' } as const;
const CHART_HEIGHT_220 = { height: 220 } as const;
const TOOLTIP_STYLE = { backgroundColor: '#0a0b0d', border: '1px solid rgba(255,255,255,0.1)', fontSize: '11px', padding: '6px 10px' } as const;
const TOOLTIP_LABEL_STYLE = { fontWeight: 'bold', color: '#fff', fontSize: '11px' } as const;
const LEGEND_STYLE = { fontSize: '8px', paddingTop: '4px' } as const;
const LEGEND_LABEL_STYLE = { color: 'rgba(255,255,255,0.4)', fontSize: '9px' } as const;

export const BSMWorkspace: React.FC<{ onBack?: () => void }> = ({ onBack }) => {
  const [contractTab, setContractTab] = useState<'CALL' | 'PUT'>('CALL');
  const [dataMode, setDataMode] = useState<DataMode>('synthetic');
  const [symbol, setSymbol] = useState('');
  useAssetClassPreselect(setSymbol);
  const chartContainerRef = useRef<HTMLDivElement>(null);

  const { data: candles, loading: candlesLoading } = useCandleData(symbol, { enabled: dataMode === 'live' });
  const { liveParams } = useModelData('BLACK_SCHOLES', symbol, dataMode === 'live');

  const compute = useCallback((p: Record<string, number>) => {
    return computeBSM({ ...p, ...(dataMode === 'live' ? liveParams : {}) });
  }, [dataMode, liveParams]);

  const { params, result, stressedResult, stressEnabled, wrapParamChange, mergeParams } = useQuantModel({
    modelId: 'BLACK_SCHOLES',
    defaultParams: { S: 95000, K: 95000, days: 30, r: 4.5, sigma: 65 },
    compute,
  });

  // Runner-ready inputs, mirroring computeBSM, so the parity chip validates
  // exactly what this workspace computes (issue #4).
  const crossCheckParams = useMemo(() => {
    const p = { ...params, ...(dataMode === 'live' ? liveParams : {}) };
    return { S0: p.S, K: p.K, T: p.days / 365, r: p.r / 100, sigma: p.sigma / 100 };
  }, [params, dataMode, liveParams]);

  const handleSnapshotReady = useCallback((snapshot: InstrumentSnapshot) => {
    const patch: Record<string, number> = {};
    if (snapshot.price > 0) {
      patch.S = snapshot.price;
      patch.K = snapshot.price; // ATM by default
    }
    if (snapshot.volatility20d != null && snapshot.volatility20d > 0) {
      patch.sigma = snapshot.volatility20d;
    }
    if (Object.keys(patch).length > 0) {
      mergeParams(patch);
    }
    setDataMode('live');
  }, [mergeParams]);

  const prevParamsRef = useRef(params);
  const [explainOpen, setExplainOpen] = useState(false);
  const [explainResultData, setExplainResultData] = useState<ExplainResult | null>(null);

  const handleExplain = useCallback(() => {
    const bsmModelFn = (p: Record<string, number>) => {
      const T = p.days / 365;
      if (T <= 0 || p.sigma <= 0) return { callPrice: 0, putPrice: 0, vega: 0, gamma: 0 };
      const g = bsmGreeks(p.S, p.K, T, p.r / 100, p.sigma / 100);
      return { callPrice: g.call, putPrice: g.put, vega: g.vega, gamma: g.gamma };
    };

    const analyticalGreeks = {
      callPrice: (p: Record<string, number>) => {
        const T = p.days / 365;
        if (T <= 0 || p.sigma <= 0) return { S: 0, K: 0, days: 0, r: 0, sigma: 0 };
        const g = bsmGreeks(p.S, p.K, T, p.r / 100, p.sigma / 100);
        return {
          S: g.deltaCall,
          K: -Math.exp(-p.r / 100 * T) * (1 - normCdf(g.d2)),
          days: g.thetaCall * 365,
          r: g.rhoCall / 100,
          sigma: g.vega / 100,
        };
      },
    };

    const r = explainResult({
      modelId: 'BLACK_SCHOLES',
      domain: 'Options Pricing',
      previousParams: prevParamsRef.current,
      currentParams: params,
      modelFn: bsmModelFn,
      outputKeys: ['callPrice'],
      outputLabels: { callPrice: 'Call Price' },
      paramLabels: BSM_CONFIG.paramLabels,
      analyticalGreeks,
    }, explainBSM, () => BSM_INSIGHT);

    setExplainResultData(r);
    setExplainOpen(true);
    prevParamsRef.current = { ...params };
  }, [params]);

  const { callPrice, putPrice, callDelta, putDelta, gamma, thetaCall, thetaPut, vega, isGammaWarning } = result;

  const mergedChartData = useMemo(() => {
    if (!result.chartData) return undefined;
    const stressedData = stressEnabled && stressedResult?.chartData ? stressedResult.chartData : [];
    const stressedMap = new Map<number, number>();
    for (const pt of stressedData) {
      if (typeof pt.premium === 'number') stressedMap.set(pt.price, pt.premium);
    }
    return result.chartData.map((pt: any) => ({
      ...pt,
      stressedPremium: stressedMap.get(pt.price) ?? undefined,
    }));
  }, [result.chartData, stressedResult, stressEnabled]);

  const governingEquation = (
    <div className="pillar1-classic-typeset">
      <div className="text-xs text-white/40 font-mono uppercase tracking-widest mb-4">
        Governing Equation — Geometric Brownian Motion & Closed-Form Risk-Neutral Pricing Framework
      </div>
      <div className="latex-scroll-container flex flex-wrap items-center justify-center gap-x-6 gap-y-2 px-4">
        <div>
          <p className="text-xs text-cyan-400 font-mono uppercase tracking-wider mb-2">Underlying Process — GBM</p>
          <BlockMath math="dS_t = \mu S_t \, dt + \sigma S_t \, dW_t" />
        </div>
        <div>
          <p className="text-xs text-cyan-400 font-mono uppercase tracking-wider mb-2">Distance to Default & Option Pricing</p>
          <BlockMath math={`
\\begin{aligned}
d_1 &= \\frac{\\ln(S/K) + (r + \\sigma^2 / 2)T}{\\sigma \\sqrt{T}} \\\\[0.5em]
d_2 &= d_1 - \\sigma \\sqrt{T} \\\\[0.5em]
C &= S \\cdot N(d_1) - K \\cdot e^{-rT} \\cdot N(d_2) \\\\[0.5em]
P &= K \\cdot e^{-rT} \\cdot N(-d_2) - S \\cdot N(-d_1)
\\end{aligned}
`} />
        </div>
      </div>
      <div className="mt-3 flex items-center justify-center gap-2 sm:gap-4 text-xs text-white/40 font-mono leading-relaxed flex-wrap">
        <span><InlineMath math="S" />: Spot</span>
        <span><InlineMath math="K" />: Strike</span>
        <span><InlineMath math="T" />: Time</span>
        <span><InlineMath math="r" />: Rate</span>
        <span><InlineMath math="\sigma" />: Vol</span>
        <span><InlineMath math="N(\cdot)" />: CDF</span>
      </div>
    </div>
  );

  const parameterControls = (
    <div className="space-y-4">
      <ParamSlider modelId="BLACK_SCHOLES" symbol="S" value={params.S} min={10000} max={200000} step={500} decimals={0}
        subtext="The baseline price vector used as the core variable for all Greek sensitivities."
        onChange={wrapParamChange('S')} />
      <ParamSlider modelId="BLACK_SCHOLES" symbol="K" value={params.K} min={10000} max={200000} step={500} decimals={0}
        subtext="The fixed execution target of the contract."
        onChange={wrapParamChange('K')} />
      <ParamSlider modelId="BLACK_SCHOLES" symbol="T" value={params.days} min={1} max={365} step={1} decimals={0} unit="d"
        subtext="The lifespan remaining before the option contract's time value decays to zero."
        onChange={wrapParamChange('days')} />
      <ParamSlider modelId="BLACK_SCHOLES" symbol="r" value={params.r} min={0} max={15} step={0.1} decimals={1} unit="%"
        subtext="The annualized yield of government sovereign debt."
        onChange={wrapParamChange('r')} />
      <ParamSlider modelId="BLACK_SCHOLES" symbol="σ" value={params.sigma} min={5} max={150} step={0.5} decimals={1} unit="%"
        subtext="The speed and dispersion scale of random price innovations."
        onChange={wrapParamChange('sigma')} />
    </div>
  );

  const outputPanel = (
    <div className="bg-[#0a0b0d] border border-white/5 rounded-none p-5">
      <div className="flex items-center gap-2 mb-4">
        <span className="w-2 h-2 rounded-none bg-cyan-400" />
        <span className="text-[10px] font-mono text-white/40 uppercase tracking-wider">FAIR VALUE & RISK METRICS</span>
      </div>
      <div className="grid grid-cols-2 gap-4 mb-4">
        <div className="border border-white/5 p-5 text-center">
          <div className="text-xs text-white/40 font-mono uppercase tracking-wider mb-2">CALL PRICE</div>
          <div className="text-3xl sm:text-4xl font-bold font-mono tracking-tight text-cyan-400">${callPrice?.toFixed(2) ?? '—'}</div>
        </div>
        <div className="border border-white/5 p-5 text-center">
          <div className="text-xs text-white/40 font-mono uppercase tracking-wider mb-2">PUT PRICE</div>
          <div className="text-3xl sm:text-4xl font-bold font-mono tracking-tight text-rose-400">${putPrice?.toFixed(2) ?? '—'}</div>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2 mb-4">
        <div className="border border-white/5 p-3">
          <div className="text-[10px] text-white/40 font-mono uppercase tracking-wider">Δ Spot Sensitivity</div>
          <div className="text-lg font-bold font-mono mt-1 text-cyan-400">
            {contractTab === 'CALL' ? (callDelta >= 0 ? '+' : '') + (callDelta?.toFixed(4) ?? '0') : (putDelta >= 0 ? '+' : '') + (putDelta?.toFixed(4) ?? '0')}
          </div>
          <div className="text-[9px] text-white/20 font-mono mt-0.5">dc/dS</div>
        </div>
        <div className="border border-white/5 p-3">
          <div className="text-[10px] text-white/40 font-mono uppercase tracking-wider">Γ Acceleration</div>
          <div className="text-lg font-bold font-mono mt-1 text-cyan-400">{gamma >= 0 ? '+' : ''}{gamma?.toFixed(4) ?? '0'}</div>
          <div className="text-[9px] text-white/20 font-mono mt-0.5">d²c/dS²</div>
        </div>
        <div className="border border-white/5 p-3">
          <div className="text-[10px] text-white/40 font-mono uppercase tracking-wider">θ Time Decay</div>
          <div className="text-lg font-bold font-mono mt-1 text-rose-400">
            {contractTab === 'CALL' ? (thetaCall >= 0 ? '+' : '') + (thetaCall?.toFixed(4) ?? '0') : (thetaPut >= 0 ? '+' : '') + (thetaPut?.toFixed(4) ?? '0')}
          </div>
          <div className="text-[9px] text-white/20 font-mono mt-0.5">dc/dt (daily)</div>
        </div>
        <div className="border border-white/5 p-3">
          <div className="text-[10px] text-white/40 font-mono uppercase tracking-wider">ν Volatility Delta</div>
          <div className="text-lg font-bold font-mono mt-1 text-cyan-400">{vega >= 0 ? '+' : ''}{vega?.toFixed(4) ?? '0'}</div>
          <div className="text-[9px] text-white/20 font-mono mt-0.5">dc/dσ</div>
        </div>
      </div>
      {isGammaWarning && (
        <div className="border border-amber-500/40 p-3 mb-4 text-center" style={GAMMA_WARNING_BG}>
          <span className="text-xs font-mono font-bold text-amber-400 uppercase tracking-widest">
            [ ASYMPTOTIC VOLATILITY CRUNCH // GAMMA INVERSION DETECTED ]
          </span>
        </div>
      )}
      <button onClick={handleExplain}
        className="w-full flex items-center justify-center gap-2 py-2.5 px-3 text-[10px] font-mono font-bold uppercase tracking-widest transition-all duration-200 mb-4"
        style={{ background: 'rgba(139,92,246,0.06)', border: '1px solid rgba(139,92,246,0.2)', color: '#8b5cf6' }}>
        <Brain size={13} /> Explain This Result
      </button>
      {stressEnabled && stressedResult && stressedResult.callPrice != null && (
        <div className="border border-amber-500/20 p-3" style={{ background: 'rgba(245,158,11,0.04)' }}>
          <div className="text-[10px] font-mono font-bold text-amber-400/60 uppercase tracking-widest mb-2">
            // STRESS COMPARISON
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div className="border border-amber-500/10 p-2">
              <div className="text-[9px] font-mono text-white/30 uppercase">Baseline Call</div>
              <div className="text-sm font-mono text-cyan-400">${callPrice?.toFixed(2) ?? '—'}</div>
            </div>
            <div className="border border-amber-500/10 p-2">
              <div className="text-[9px] font-mono text-white/30 uppercase">Stressed Call</div>
              <div className="text-sm font-mono text-amber-400">${stressedResult.callPrice?.toFixed(2) ?? '—'}</div>
            </div>
            <div className="border border-amber-500/10 p-2">
              <div className="text-[9px] font-mono text-white/30 uppercase">Baseline Put</div>
              <div className="text-sm font-mono text-cyan-400">${putPrice?.toFixed(2) ?? '—'}</div>
            </div>
            <div className="border border-amber-500/10 p-2">
              <div className="text-[9px] font-mono text-white/30 uppercase">Stressed Put</div>
              <div className="text-sm font-mono text-amber-400">${stressedResult.putPrice?.toFixed(2) ?? '—'}</div>
            </div>
          </div>
        </div>
      )}
    </div>
  );

  const chartSection = result.chartData ? (
    <>
      <div className="flex items-center justify-between mb-3">
        <div className="flex rounded-none overflow-hidden border border-white/5 flex-1">
          {(['CALL', 'PUT'] as const).map((tab) => (
            <button key={tab} onClick={() => setContractTab(tab)}
              className={`flex-1 py-2 text-xs font-bold uppercase tracking-wider transition-all duration-200 ${
                contractTab === tab ? 'text-cyan-400' : 'text-white/40 hover:text-white'
              }`}
              style={contractTab === tab ? TAB_ACTIVE : TAB_INACTIVE}
            >
              Contract: {tab}
            </button>
          ))}
        </div>
        <div className="ml-2 flex-shrink-0">
          <ExportToolbar
            modelId="BLACK_SCHOLES"
            modelName="Black-Scholes-Merton"
            params={params}
            results={result}
            chartData={result.chartData}
            formulaLatex={MODEL_FORMULA_MAP['BLACK_SCHOLES']}
            chartContainerRef={chartContainerRef}
            compact
          />
        </div>
      </div>
      <div ref={chartContainerRef} className="bg-[#0a0b0d] border border-white/5 rounded-none p-2">
        <p className="text-[10px] font-mono text-white/40 mb-1 text-center">
          {contractTab === 'CALL' ? 'Call' : 'Put'} Option Value — Intrinsic & Theoretical Premium
          {stressEnabled && <span className="text-amber-400/60 ml-2">// STRESSED OVERLAY ACTIVE</span>}
        </p>
        <div style={CHART_HEIGHT_220}>
          <ResponsiveContainer width="100%" height={220}>
            <LineChart data={mergedChartData} margin={{ top: 4, right: 6, bottom: 2, left: 0 }}>
              <CartesianGrid stroke="rgba(255,255,255,0.06)" strokeDasharray="3 3" />
              <XAxis dataKey="price" tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 8 }} axisLine={false}
                tickFormatter={(v: number) => `${(v / 1000).toFixed(0)}k`} />
              <YAxis hide={true} domain={['auto', 'auto']} />
              <Tooltip
                contentStyle={TOOLTIP_STYLE}
                labelStyle={TOOLTIP_LABEL_STYLE}
                labelFormatter={(label: number) => `S = $${label.toFixed(0)}`}
                formatter={(value: number, name: string) => {
                  const labels: Record<string, string> = {
                    premium: 'Baseline Premium',
                    intrinsic: 'Intrinsic Value',
                    stressedPremium: 'Stressed Premium',
                  };
                  return [`$${value.toFixed(2)}`, labels[name] || name];
                }}
              />
              <Legend wrapperStyle={LEGEND_STYLE}
                formatter={(value: string) => {
                  const labels: Record<string, string> = {
                    premium: 'Baseline Premium',
                    intrinsic: 'Intrinsic Value',
                    stressedPremium: 'Stressed Premium',
                  };
                  return <span style={LEGEND_LABEL_STYLE}>{labels[value] || value}</span>;
                }} />
              <Line type="linear" dataKey="intrinsic" name="intrinsic" stroke="rgba(255,255,255,0.3)" strokeWidth={1.5}
                strokeDasharray="5 3" dot={false} connectNulls={true} />
              <Line type="monotone" dataKey="premium" name="premium" stroke="#06b6d4" strokeWidth={2.5}
                dot={false} connectNulls={true} />
              {stressEnabled && stressedResult?.chartData && (
                <Line
                  type="monotone"
                  dataKey="stressedPremium"
                  name="stressedPremium"
                  stroke="#f59e0b"
                  strokeWidth={2}
                  strokeDasharray="6 3"
                  dot={false}
                  connectNulls={true}
                />
              )}
              <ReferenceLine x={params.S} stroke="#ffffff" strokeWidth={0.8} strokeDasharray="2 2"
                label={{ value: `S=$${(params.S / 1000).toFixed(0)}k`, position: 'top', fill: '#ffffff', fontSize: 8, fontFamily: 'monospace' }} />
              <ReferenceLine x={params.K} stroke="#f59e0b" strokeWidth={0.8} strokeDasharray="3 2"
                label={{ value: `K=$${(params.K / 1000).toFixed(0)}k`, position: 'bottom', fill: '#f59e0b', fontSize: 8, fontFamily: 'monospace' }} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>
      <div className="mt-2 text-xs font-mono text-white/40 bg-[#0a0b0d] p-3 rounded-none border border-white/5 leading-relaxed text-center">
        <span className="text-white/40 font-bold">Premium Dynamics:</span> The dashed line maps intrinsic payoff at expiration. The neon curve traces theoretical BSM premium across spot prices.
        {stressEnabled && (
          <span className="text-amber-400/60"> The amber dashed curve shows the stressed premium under the active scenario.</span>
        )}
      </div>
    </>
  ) : null;

  return (
    <>
    <AbstractModelLayout
      title="Black-Scholes-Merton (BSM) Derivatives Pricing & Risk Analytics Engine"
      description="Closed-form European option pricing under log-normal assumptions with continuous-time hedging framework."
      icon="BSM"
      onBack={onBack}
      modelId="BLACK_SCHOLES"
      parameterControls={parameterControls}
      governingEquation={governingEquation}
      outputPanel={outputPanel}
      chartSection={chartSection}
      chartHeader={<Activity size={14} className="text-cyan-400" />}
      status={result.status}
      errors={result.errors}
      headerExtra={
        <>
          <InstrumentPicker symbol={symbol} onSymbolChange={setSymbol} loading={candlesLoading} onSnapshotReady={handleSnapshotReady} assetClasses={['stock', 'etf', 'crypto']} />
          <ServerCrossCheckBadge modelId="BLACK_SCHOLES" params={crossCheckParams} />
        </>
      }
    />
    <Suspense>
    <ExplainResultModal isOpen={explainOpen} onClose={() => setExplainOpen(false)} result={explainResultData} />
    </Suspense>
    </>
  );
};
