import React, { useState, useMemo, useCallback } from 'react';
import { useAssetClassPreselect } from '../hooks/useAssetClassPreselect';
import { TrendingUp, Sigma, AlertTriangle, Repeat, Save, Printer } from 'lucide-react';
import { ResponsiveContainer, ComposedChart, Bar, Line, XAxis, YAxis, Tooltip, CartesianGrid, Cell } from 'recharts';
import { BlockMath, InlineMath } from './math/MathRenderer';
import { AbstractModelLayout } from './AbstractModelLayout';
import { ParamSlider } from './ParamSlider';
import { useQuantModel } from '../hooks/useQuantModel';
import { runModelSync } from '../modelRunner';
import { InstrumentPicker } from './InstrumentPicker';
import type { InstrumentSnapshot } from '../lib/api';
import type { DataMode } from '../types/marketData';
import { useCandleData } from '../hooks/useCandleData';
import { useModelData } from '../hooks/useModelData';
import { candlesToVolatility, candlesToReturns } from '../lib/dataAdapters';

const DEFAULTS = {
  fcf0: 500, gForecast: 8, n: 5, wacc: 8.5, gTerminal: 2.5,
  netDebt: 1200, shares: 50, pMarket: 45,
};

function computeDCF(params: Record<string, number>) {
  const { fcf0, gForecast, n, wacc, gTerminal, netDebt, shares, pMarket } = params;
  const waccDec = wacc / 100;
  const gTermDec = gTerminal / 100;
  const gFDec = gForecast / 100;
  const singularityHazard = gTerminal >= wacc;
  const nearSingularity = gTerminal >= (wacc - 0.5);

  if (singularityHazard) {
    return {
      outputs: {},
      errors: [`Terminal growth rate (${gTerminal.toFixed(2)}%) meets or exceeds WACC (${wacc.toFixed(2)}%).`],
      status: 'error' as const,
    };
  }

  const outcome = runModelSync('DCF', {
    fcff: fcf0,
    growthRate: gFDec,
    wacc: waccDec,
    terminalGrowth: gTermDec,
    nYears: Math.round(n),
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
  const ev = m.primary as number;
  const tv = m.terminal_value as number;
  const fcffForecast = Array.isArray(v.fcff_forecast) ? (v.fcff_forecast as number[]) : [];

  const fcfProjections: number[] = [];
  const pvFcfProjections: number[] = [];
  const discountFactors: number[] = [];
  let cumulativePv = 0;
  const cumPvArr: number[] = [];

  for (let t = 1; t <= n; t++) {
    const fcf = fcffForecast[t - 1] ?? fcf0 * Math.pow(1 + gFDec, t);
    const df = 1 / Math.pow(1 + waccDec, t);
    const pv = fcf * df;
    fcfProjections.push(fcf);
    discountFactors.push(df);
    pvFcfProjections.push(pv);
    cumulativePv += pv;
    cumPvArr.push(cumulativePv);
  }

  const pvTv = tv / Math.pow(1 + waccDec, n);
  const equityValue = ev - netDebt;
  const p0 = equityValue / shares;
  const divergence = p0 - pMarket;
  const divergencePct = ((p0 - pMarket) / pMarket) * 100;
  const tvWeight = ev > 0 ? (pvTv / ev) * 100 : 0;
  const discountSpread = wacc - gTerminal;
  const alphaDegradation = waccDec > 0 ? (gFDec / waccDec) * 100 : 0;

  const chartData: any[] = [];
  for (let t = 1; t <= n; t++) {
    chartData.push({
      year: `t${t}`,
      nominal: parseFloat(fcfProjections[t - 1].toFixed(1)),
      pv: parseFloat(pvFcfProjections[t - 1].toFixed(1)),
      cumulativePv: parseFloat(cumPvArr[t - 1].toFixed(1)),
      pvPct: ev > 0 ? parseFloat(((pvFcfProjections[t - 1] / ev) * 100).toFixed(1)) : 0,
      discountFactor: parseFloat(discountFactors[t - 1].toFixed(4)),
    });
  }
  chartData.push({
    year: 'TV',
    nominal: parseFloat(tv.toFixed(1)),
    pv: parseFloat(pvTv.toFixed(1)),
    cumulativePv: parseFloat((cumulativePv + pvTv).toFixed(1)),
    pvPct: ev > 0 ? parseFloat(((pvTv / ev) * 100).toFixed(1)) : 0,
    discountFactor: parseFloat((1 / Math.pow(1 + waccDec, n)).toFixed(4)),
    isTerminal: true,
  });

  return {
    outputs: {
      p0: { label: 'Intrinsic Value', value: `$${p0.toFixed(2)}`, color: 'text-cyan-400' },
      ev: { label: 'Enterprise Value', value: `$${(ev / 1000).toFixed(2)}B`, color: 'text-white' },
      tvWeight: { label: 'TV Weight', value: `${tvWeight.toFixed(0)}%`, color: tvWeight > 60 ? 'text-amber-400' : 'text-emerald-400' },
      divergence: { label: 'Divergence', value: `${divergence > 0 ? '+' : ''}${divergencePct.toFixed(2)}%`, color: divergence > 0 ? 'text-cyan-400' : 'text-amber-400' },
    },
    chartData,
    status: nearSingularity ? 'warning' as const : 'nominal' as const,
    warnings: nearSingularity ? [`g within 50bp of WACC — high-sensitivity regime`] : [],
    p0, divergence, divergencePct, ev, equityValue, pvTv, tv, tvWeight, discountSpread,
    alphaDegradation, fcfProjections, pvFcfProjections, discountFactors,
    nearSingularity, singularityHazard,
  };
}

const CustomTooltip = ({ active, payload, label }: any) => {
  if (!active || !payload || !payload.length) return null;
  const entry = payload[0]?.payload;
  if (!entry) return null;
  return (
    <div className="bg-[#0a0b0d] border border-white/20 p-3 font-mono text-xs space-y-1" style={{ borderRadius: 0 }}>
      <div className="text-white font-bold mb-1">[ YEAR: {label} ]</div>
      <div className="text-cyan-400">PV: ${entry.pv >= 1000 ? (entry.pv / 1000).toFixed(2) + 'B' : entry.pv.toFixed(1) + 'M'}</div>
      <div className="text-amber-400">%_OF_TOTAL_VAL: {entry.pvPct.toFixed(1)}%</div>
    </div>
  );
};

export const DCFWorkspace: React.FC<{ onBack?: () => void }> = ({ onBack }) => {
  const [dataMode, setDataMode] = useState<DataMode>('synthetic');
  const [symbol, setSymbol] = useState('');
  useAssetClassPreselect(setSymbol);

  const { data: candles, loading: candlesLoading } = useCandleData(symbol, { enabled: dataMode === 'live' });
  const { liveParams } = useModelData('DCF', symbol, dataMode === 'live');

  const compute = useCallback((p: Record<string, number>) => {
    return computeDCF({ ...p, ...(dataMode === 'live' ? liveParams : {}) });
  }, [dataMode, liveParams]);

  const { params, result, wrapParamChange, mergeParams } = useQuantModel({
    modelId: 'DCF',
    defaultParams: DEFAULTS,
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

  const { p0, divergence, divergencePct, ev, pvTv, tvWeight, tv, discountSpread, alphaDegradation,
    fcfProjections, pvFcfProjections, discountFactors, chartData, nearSingularity, singularityHazard } = result;
  const isUndervalued = p0 > params.pMarket;
  const locked = nearSingularity;

  const governingEquation = (
    <div className="pillar1-classic-typeset">
      <div className="text-xs text-white/40 font-mono uppercase tracking-widest mb-4">
        Governing Equation — Multi-Period Discrete Forecasting & Infinite Horizon Valuation
      </div>
      <div className="latex-scroll-container flex flex-wrap items-center justify-center gap-x-6 gap-y-2 px-4">
        <div>
          <p className="text-xs text-cyan-400 font-mono uppercase tracking-wider mb-2">Enterprise Value (EV)</p>
          <BlockMath math="V_0 = \sum_{t=1}^n \frac{FCFF_t}{(1+WACC)^t} + \frac{TV}{(1+WACC)^n}" />
        </div>
        <div>
          <p className="text-xs text-cyan-400 font-mono uppercase tracking-wider mb-2">Terminal Value (TV)</p>
          <BlockMath math="TV = \frac{FCFF_n(1+g)}{WACC-g}" />
        </div>
      </div>
      <div className="mt-4 flex items-center justify-center gap-3 sm:gap-6 text-xs text-white/40 font-mono leading-relaxed flex-wrap">
        <span><InlineMath math="FCFF_t" />: Cash Flow at t</span>
        <span><InlineMath math="WACC" />: Discount Rate</span>
        <span><InlineMath math="g" />: Terminal Growth</span>
        <span><InlineMath math="N" />: Forecast Horizon</span>
        <span>Constraint: <InlineMath math="WACC > g" /></span>
      </div>
      {nearSingularity && (
        <div className="mt-3 p-2 border border-amber-400/30 bg-amber-400/5">
          <span className="text-xs font-mono text-amber-400 uppercase tracking-widest">
            [ ASYMPTOTIC_DIAGNOSTIC ] WACC−g Spread = {discountSpread?.toFixed(2) ?? '0'}%
          </span>
        </div>
      )}
    </div>
  );

  const parameterControls = (
    <div className="space-y-4">
      {nearSingularity && (
        <div className="p-3 border border-amber-400/30 bg-[#0a0b0d] text-center">
          <AlertTriangle size={16} className="inline text-amber-400 mr-2" />
          <span className="text-sm font-mono font-bold text-amber-400 uppercase tracking-widest">
            [ EXCEPTION // TERMINAL_SINGULARITY_HAZARD ]
          </span>
        </div>
      )}
      <h3 className="text-[11px] font-mono font-bold uppercase tracking-wider text-white/40 border-l-2 border-cyan-400 pl-2">
        Cash Flow & Growth Engine
      </h3>
      <ParamSlider modelId="DCF" symbol="CF₀" value={params.fcf0} min={10} max={5000} step={5} decimals={1} unit="M"
        subtext="Starting point trailing twelve-month free cash flow baseline."
        onChange={wrapParamChange('fcf0')} locked={locked} />
      <ParamSlider modelId="DCF" symbol="g_forecast" value={params.gForecast} min={-10} max={50} step={0.1} decimals={1} unit="%"
        subtext="Annualized compound growth rate over the forecasting timeline."
        onChange={wrapParamChange('gForecast')} locked={locked} />
      <ParamSlider modelId="DCF" symbol="N" value={params.n} min={3} max={15} step={1} decimals={0} unit="yr"
        subtext="Number of discrete periods in the explicit forecasting phase."
        onChange={wrapParamChange('n')} locked={locked} />
      <h3 className="text-[11px] font-mono font-bold uppercase tracking-wider text-white/40 border-l-2 border-cyan-400 pl-2 pt-2">
        Macro Rates & Perpetuity Boundaries
      </h3>
      <ParamSlider modelId="DCF" symbol="WACC" value={params.wacc} min={3} max={25} step={0.05} decimals={2} unit="%"
        subtext="Weighted average cost of capital."
        onChange={wrapParamChange('wacc')} locked={locked} />
      <ParamSlider modelId="DCF" symbol="g" value={params.gTerminal} min={0} max={6} step={0.05} decimals={2} unit="%"
        subtext="Perpetual long-term macroeconomic growth baseline."
        onChange={wrapParamChange('gTerminal')} locked={locked} />
      <h3 className="text-[11px] font-mono font-bold uppercase tracking-wider text-white/40 border-l-2 border-emerald-400 pl-2 pt-2">
        Capital Structure
      </h3>
      <ParamSlider modelId="DCF" symbol="D−C" value={params.netDebt} min={0} max={10000} step={10} decimals={1} unit="M"
        subtext="Corporate debt minus cash holdings."
        onChange={wrapParamChange('netDebt')} locked={locked} />
      <ParamSlider modelId="DCF" symbol="N_shares" value={params.shares} min={1} max={1000} step={1} decimals={1} unit="M"
        subtext="Total shares outstanding."
        onChange={wrapParamChange('shares')} locked={locked} />
      <ParamSlider modelId="DCF" symbol="P̂" value={params.pMarket} min={1} max={500} step={0.5} decimals={2}
        subtext="Real-time market price reference."
        onChange={wrapParamChange('pMarket')} locked={locked} />
    </div>
  );

  const outputPanel = (
    <div className="bg-[#0a0b0d] border border-white/5 p-4 space-y-4">
      {singularityHazard && (
        <div className="bg-[#0a0b0d] border border-white/5 p-5 text-center">
          <div className="flex items-center justify-center gap-2 mb-3">
            <AlertTriangle size={18} className="text-amber-400" />
            <span className="text-sm font-mono font-bold text-amber-400 uppercase tracking-widest animate-pulse">
              [ SYSTEM FAULT // TERMINAL FACTOR EXCEEDS WACC ]
            </span>
          </div>
        </div>
      )}
      {!locked && (
        <>
          <div className="bg-[#0a0b0d] border border-white/5 p-5">
            <div className="text-xs text-white/40 font-mono uppercase tracking-widest mb-1">Intrinsic Equity Value Per Share [P₀]</div>
            <div className="text-4xl sm:text-5xl font-bold font-mono text-cyan-400">${p0?.toFixed(2) ?? '—'}</div>
            <div className="mt-2 flex items-center gap-4 text-xs text-white/40 font-mono flex-wrap">
              <span>EV: ${(ev / 1000).toFixed(2)}B</span>
              <span>TV Weight: {tvWeight?.toFixed(0) ?? '0'}%</span>
            </div>
          </div>
          <div className="bg-[#0a0b0d] border border-white/5 p-5">
            <div className="text-xs text-white/40 font-mono uppercase tracking-widest mb-3">Diagnostic Metrics</div>
            <div className="space-y-2">
              <div className="flex items-center justify-between py-1.5 border-b border-white/5">
                <span className="text-sm font-mono text-white/40">Alpha Degradation</span>
                <span className={`text-sm font-mono font-bold ${(alphaDegradation ?? 0) > 80 ? 'text-amber-400' : 'text-emerald-400'}`}>
                  {alphaDegradation?.toFixed(1) ?? '0'}%
                </span>
              </div>
              <div className="flex items-center justify-between py-1.5 border-b border-white/5">
                <span className="text-sm font-mono text-white/40">Discount Spread (WACC − g)</span>
                <span className={`text-sm font-mono font-bold ${(discountSpread ?? 0) < 2 ? 'text-amber-400' : 'text-white'}`}>
                  {discountSpread?.toFixed(2) ?? '0'}%
                </span>
              </div>
              <div className="flex items-center justify-between py-1.5 border-b border-white/5">
                <span className="text-sm font-mono text-white/40">Terminal Value Weight</span>
                <span className={`text-sm font-mono font-bold ${(tvWeight ?? 0) > 60 ? 'text-amber-400' : 'text-emerald-400'}`}>
                  {tvWeight?.toFixed(0) ?? '0'}% of EV
                </span>
              </div>
            </div>
          </div>
          <div className="bg-[#0a0b0d] border border-white/5 p-5">
            <div className="text-xs text-white/40 font-mono uppercase tracking-widest mb-2">Market Mispricing</div>
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-sm font-mono text-white/40">DCF Fair Value</span>
                <span className="text-sm font-mono font-bold text-white">${p0?.toFixed(2) ?? '—'}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm font-mono text-white/40">Market Price</span>
                <span className="text-sm font-mono font-bold text-white">${params.pMarket.toFixed(2)}</span>
              </div>
              <div className="flex items-center justify-between border-t border-white/5 pt-2">
                <span className="text-sm font-mono text-white/40">Divergence</span>
                <span className={`text-sm font-mono font-bold ${isUndervalued ? 'text-cyan-400' : 'text-amber-400'}`}>
                  {divergence > 0 ? '+' : ''}{divergencePct?.toFixed(2) ?? '0'}%
                </span>
              </div>
              <div className="pt-2">
                <span className={`inline-block text-sm font-bold font-mono uppercase tracking-wider px-3 py-1.5 ${isUndervalued ? 'text-cyan-400 bg-[#0a0b0d] border border-cyan-400/20' : 'text-amber-400 bg-[#0a0b0d] border border-amber-400/20'}`}>
                  {isUndervalued ? 'UNDERVALUED // LONG BIAS' : 'OVERVALUED // SHORT BIAS'}
                </span>
              </div>
            </div>
          </div>
          <div className="border border-emerald-400/20 p-4 text-center bg-[#0a0b0d]">
            <span className="text-sm font-mono font-bold text-emerald-400 uppercase tracking-widest">
              [ PASS // SYSTEM_VALIDATED ]
            </span>
          </div>
        </>
      )}
      {locked && !singularityHazard && (
        <div className="bg-[#0a0b0d] border border-amber-400/30 p-5 text-center space-y-3">
          <AlertTriangle size={24} className="inline text-amber-400" />
          <p className="text-sm font-mono text-amber-400 uppercase tracking-widest">
            [ EXCEPTION // TERMINAL_SINGULARITY_HAZARD ]
          </p>
        </div>
      )}
    </div>
  );

  const chartSection = chartData ? (
    <div className="w-full bg-[#0a0b0d] border border-white/5" style={{ height: 340 }}>
      <ResponsiveContainer width="100%" height={340}>
        <ComposedChart data={chartData} margin={{ top: 12, right: 8, bottom: 4, left: -4 }}>
          <CartesianGrid stroke="#1e293b" opacity={0.25} strokeDasharray="3 3" />
          <XAxis dataKey="year" stroke="rgba(255,255,255,0.4)" tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 11 }} interval={0} />
          <YAxis stroke="rgba(255,255,255,0.4)" tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 10 }}
            tickFormatter={(v: number) => v >= 1000 ? `$${(v / 1000).toFixed(1)}B` : `$${v.toFixed(0)}M`} />
          <Tooltip content={<CustomTooltip />} />
          <Bar dataKey="pv" name="pv" fill="#64748b" radius={[0, 0, 0, 0]} opacity={0.8} isAnimationActive={true} animationDuration={600}>
            {chartData.map((entry: any, idx: number) => (
              <Cell key={idx} fill={entry.isTerminal ? '#475569' : '#64748b'} />
            ))}
          </Bar>
          <Bar dataKey="nominal" name="nominal" fill="#3b82f6" radius={[0, 0, 0, 0]} opacity={0.35} isAnimationActive={true} animationDuration={600}>
            {chartData.map((entry: any, idx: number) => (
              <Cell key={idx} fill={entry.isTerminal ? '#2563eb' : '#3b82f6'} />
            ))}
          </Bar>
          <Line type="monotone" dataKey="cumulativePv" name="cumulativePv" stroke="#10b981" strokeWidth={2.5}
            dot={{ r: 3, stroke: '#0a0b0d', strokeWidth: 1.5, fill: '#10b981' }}
            activeDot={{ r: 6, stroke: '#10b981', strokeWidth: 2, fill: '#0a0b0d' }}
            isAnimationActive={true} animationDuration={800} />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  ) : null;

  return (
    <AbstractModelLayout
      title="Free Cash Flow to Firm (FCFF) — Discounted Cash Flow Engine"
      description="Multi-period enterprise valuation via discrete forecasting & perpetuity terminal value bridge"
      icon="DCF"
      onBack={onBack}
      modelId="DCF"
      governingEquation={governingEquation}
      parameterControls={parameterControls}
      outputPanel={outputPanel}
      chartSection={chartSection}
      status={result.status}
      errors={result.errors}
      warnings={result.warnings}
      headerExtra={<InstrumentPicker symbol={symbol} onSymbolChange={setSymbol} loading={candlesLoading} onSnapshotReady={handleSnapshotReady} />}
    />
  );
};
