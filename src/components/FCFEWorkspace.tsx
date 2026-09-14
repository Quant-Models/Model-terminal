import React, { useState, useMemo, useCallback, useEffect } from 'react';
import { useAssetClassPreselect } from '../hooks/useAssetClassPreselect';
import { ArrowLeft, Repeat, Save } from 'lucide-react';
import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid, ReferenceLine, Legend } from 'recharts';
import { BlockMath, InlineMath } from './math/MathRenderer';
import { InstrumentPicker } from './InstrumentPicker';
import type { InstrumentSnapshot } from '../lib/api';
import type { DataMode } from '../types/marketData';
import { useCandleData } from '../hooks/useCandleData';
import { useModelData } from '../hooks/useModelData';
import { candlesToVolatility, candlesToReturns } from '../lib/dataAdapters';

const SliderInput: React.FC<{
  label: string; symbol: string; value: number; min: number; max: number; step: number;
  unit?: string; decimals?: number; prefix?: string; subtext?: string; locked?: boolean; onChange: (v: number) => void;
}> = ({ label, symbol, value, min, max, step, unit, decimals = 2, prefix, subtext, locked, onChange }) => {
  const displayVal = decimals > 0 ? value.toFixed(decimals) : Math.round(value).toString();
  return (
   <div className={`space-y-1.5 ${locked ? 'opacity-50' : ''}`}>
    <div className="flex items-center justify-between">
     <span className="font-mono text-xs text-white/40 uppercase tracking-wider">{symbol}</span>
     <span className="font-mono text-sm text-white">{prefix || ''}{displayVal}{unit || ''}</span>
    </div>
    <input type="range" min={min} max={max} step={step} value={value}
     onChange={e => { if (!locked) onChange(parseFloat(e.target.value)); }}
     className="w-full h-1 appearance-none cursor-pointer"
     disabled={locked}
     style={{ background: 'rgba(255,255,255,0.08)', outline: 'none' }}
    />
    {subtext && <div className="font-mono text-[10px] text-white/40 leading-relaxed">{subtext}</div>}
    <style>{`
     input[type=range]::-webkit-slider-thumb { -webkit-appearance: none; width: 10px; height: 10px; background: rgba(255,255,255,0.5); cursor: pointer; border: none; }
     input[type=range]::-moz-range-thumb { width: 10px; height: 10px; background: rgba(255,255,255,0.5); cursor: pointer; border: none; }
     input[type=range] { -webkit-appearance: none; appearance: none; }
     input[type=range]:disabled { opacity: 0.3; cursor: not-allowed; }
    `}</style>
   </div>
  );
};

const CustomTooltip: React.FC<{ active?: boolean; payload?: any[]; label?: string }> = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  const d = payload[0].payload;
  return (
   <div className="bg-black border border-white/10 font-mono text-xs px-3 py-2" style={{ backgroundColor: '#0a0b0d' }}>
    <div className="text-white/60">{label}</div>
    <div className="text-cyan-400">PV: ${d.pv >= 1000 ? (d.pv / 1000).toFixed(2) + 'B' : d.pv.toFixed(1) + 'M'}</div>
    <div className="text-white/60">Cumulative: ${d.cumulative.toFixed(1)}M</div>
   </div>
  );
};

const DEFAULTS = {
  fcfe0: 350, gForecast: 10, n: 5, re: 10.5, gTerminal: 3, shares: 40, pMarket: 42,
};

const LARGE_CAP_PRESET = {
  fcfe0: 1200, gForecast: 7, n: 7, re: 9, gTerminal: 2.5, shares: 150, pMarket: 85,
};

export const FCFEWorkspace: React.FC<{ onBack?: () => void }> = ({ onBack }) => {
  const [dataMode, setDataMode] = useState<DataMode>('synthetic');
  const [symbol, setSymbol] = useState('');
  useAssetClassPreselect(setSymbol);

   const handleSnapshotReady = useCallback((snapshot: InstrumentSnapshot) => {
    setDataMode('live');
  }, []);

  const { data: candles, loading: candlesLoading } = useCandleData(symbol, { enabled: dataMode === 'live' });
  const { liveParams } = useModelData('FCFE', symbol, dataMode === 'live');

  const [fcfe0, setFcfe0] = useState(DEFAULTS.fcfe0);
  const [gForecast, setGForecast] = useState(DEFAULTS.gForecast);
  const [n, setN] = useState(DEFAULTS.n);
  const [re, setRe] = useState(DEFAULTS.re);
  const [gTerminal, setGTerminal] = useState(DEFAULTS.gTerminal);
  const [shares, setShares] = useState(DEFAULTS.shares);
  const [pMarket, setPMarket] = useState(DEFAULTS.pMarket);

  useEffect(() => {
   if (dataMode === 'live') {
    if (liveParams.returns != null) {
     setFcfe0(liveParams.returns.fcfe0 ?? DEFAULTS.fcfe0);
     setGForecast(liveParams.returns.gForecast ?? DEFAULTS.gForecast);
     setRe(liveParams.returns.re ?? DEFAULTS.re);
    }
   }
  }, [dataMode, liveParams]);

  const reDec = re / 100;
  const gFDec = gForecast / 100;
  const gTDec = gTerminal / 100;

  const nearSingularity = gTerminal >= (re - 0.5);
  const singularityHazard = gTerminal >= re;
  const locked = nearSingularity;

  const computations = useMemo(() => {
    const fcfeProjections: number[] = [];
    const pvProjections: number[] = [];
    const discountFactors: number[] = [];
    const growthFactors: number[] = [];
    let cumPv = 0;

    for (let t = 1; t <= n; t++) {
      const gf = Math.pow(1 + gFDec, t);
      const fcfe = fcfe0 * gf;
      const df = 1 / Math.pow(1 + reDec, t);
      const pv = fcfe * df;
      growthFactors.push(gf);
      fcfeProjections.push(fcfe);
      discountFactors.push(df);
      pvProjections.push(pv);
      cumPv += pv;
    }

    const fcfeN = fcfeProjections[fcfeProjections.length - 1];
    const tv = singularityHazard ? 0 : (fcfeN * (1 + gTDec)) / (reDec - gTDec);
    const pvTv = singularityHazard ? 0 : tv / Math.pow(1 + reDec, n);
    const vEquity = cumPv + pvTv;
    const p0 = vEquity / shares;
    const divergence = ((p0 - pMarket) / pMarket) * 100;
    const tvWeight = vEquity > 0 ? (pvTv / vEquity) * 100 : 0;

    const chartData: any[] = [];
    let cumRun = 0;
    for (let t = 1; t <= n; t++) {
      cumRun += pvProjections[t - 1];
      chartData.push({
        year: `t${t}`,
        pv: parseFloat(pvProjections[t - 1].toFixed(1)),
        cumulative: parseFloat(cumRun.toFixed(1)),
      });
    }
    chartData.push({
      year: 'TV',
      pv: parseFloat(pvTv.toFixed(1)),
      cumulative: parseFloat((cumPv + pvTv).toFixed(1)),
      isTerminal: true,
    });

    const scenarioGrowths = [gFDec * 0.5, gFDec, gFDec * 1.5];
    const scenarioLabels = ['Muted Growth', 'Baseline', 'Aggressive'];
    const scenarios = scenarioGrowths.map((sg, si) => {
      const sPvArr: number[] = [];
      let sCumPv = 0;
      for (let t = 1; t <= n; t++) {
        const f = fcfe0 * Math.pow(1 + sg, t);
        const p = f / Math.pow(1 + reDec, t);
        sPvArr.push(p);
        sCumPv += p;
      }
      const sFcfeN = fcfe0 * Math.pow(1 + sg, n);
      const sTv = singularityHazard ? 0 : (sFcfeN * (1 + gTDec)) / (reDec - gTDec);
      const sPvTv = singularityHazard ? 0 : sTv / Math.pow(1 + reDec, n);
      const sVEquity = sCumPv + sPvTv;
      const sP0 = sVEquity / shares;
      return { label: scenarioLabels[si], p0: sP0, vEquity: sVEquity, tvWeight: sVEquity > 0 ? (sPvTv / sVEquity) * 100 : 0 };
    });

    return { p0, divergence, vEquity, cumPvExplicit: cumPv, tvWeight, pvTv, chartData, fcfeProjections, pvProjections, discountFactors, growthFactors, scenarios, tv };
  }, [fcfe0, gForecast, n, re, gTerminal, shares, pMarket, singularityHazard]);

  const { p0, divergence, vEquity, cumPvExplicit, tvWeight, pvTv, chartData, scenarios } = computations;
  const isUndervalued = p0 > pMarket;
  const costSpread = re - gTerminal;

  const resetVectors = useCallback(() => {
    setFcfe0(DEFAULTS.fcfe0);
    setGForecast(DEFAULTS.gForecast);
    setN(DEFAULTS.n);
    setRe(DEFAULTS.re);
    setGTerminal(DEFAULTS.gTerminal);
    setShares(DEFAULTS.shares);
    setPMarket(DEFAULTS.pMarket);
  }, []);

  const loadLargeCap = useCallback(() => {
    setFcfe0(LARGE_CAP_PRESET.fcfe0);
    setGForecast(LARGE_CAP_PRESET.gForecast);
    setN(LARGE_CAP_PRESET.n);
    setRe(LARGE_CAP_PRESET.re);
    setGTerminal(LARGE_CAP_PRESET.gTerminal);
    setShares(LARGE_CAP_PRESET.shares);
    setPMarket(LARGE_CAP_PRESET.pMarket);
  }, []);

  const saveProfile = useCallback(() => {
    const config = { fcfe0, gForecast, n, re, gTerminal, shares, pMarket };
    localStorage.setItem('fcfe_config', JSON.stringify(config));
  }, [fcfe0, gForecast, n, re, gTerminal, shares, pMarket]);

  return (
   <div className="h-full w-full overflow-y-auto custom-scrollbar antialiased engine-workspace-wrapper" style={{ backgroundColor: '#0a0b0d' }}>
    <div className="max-w-7xl mx-auto px-4 sm:px-8 py-6 space-y-6">

      {/* HEADER */}
      <div className="border border-white/5 p-4 flex items-center gap-4">
       {onBack && (
        <button onClick={onBack}
         className="border border-white/10 px-3 py-2 font-mono text-xs font-bold uppercase tracking-wider text-white/60 hover:text-white transition-colors">
         <ArrowLeft size={12} className="inline mr-1" /> Back
        </button>
       )}
       <div className="border border-white/10 p-2">
        <span className="font-mono text-sm text-cyan-400">E</span>
       </div>
        <h1 className="font-mono text-sm font-bold text-white uppercase tracking-widest">Free Cash Flow to Equity (FCFE)</h1>
      </div>
      <div className="ml-auto">
       <InstrumentPicker symbol={symbol} onSymbolChange={setSymbol} loading={candlesLoading} onSnapshotReady={handleSnapshotReady} />
      </div>

      {/* PILLAR 1 — GOVERNING EQUATION FRAME (CAPM BLUEPRINT) */}
      <div className="w-full flex flex-col justify-center items-center py-6 border-b border-t border-white/5 bg-[#0a0b0d] mb-6">
       <span className="text-[10px] tracking-[0.2em] uppercase text-zinc-500 mb-3">
        Governing Equation — Framework Core
       </span>
       <div className="pillar1-classic-typeset">
        <div className="font-mono text-[10px] text-white/40 uppercase tracking-widest mb-3">Governing Equation — Direct-to-Equity Multi-Period Discounting</div>
        <div className="pillar1-classic-typeset">
         <BlockMath math="V_{equity} = \sum_{t=1}^{N} \frac{FCFE_t}{(1+r_E)^t} + \frac{TV}{(1+r_E)^N}" />
        </div>
        <div className="pillar1-classic-typeset">
         <InlineMath math="TV = \frac{FCFE_N \cdot (1+g_n)}{r_E - g_n}, \quad P_0 = \frac{V_{equity}}{\text{Shares}}" />
        </div>
        {nearSingularity && (
         <div className="mt-2 border border-amber-400/30 p-2">
          <span className="font-mono text-[10px] text-amber-400 uppercase tracking-widest">
           [ ANALYTICAL_WARNING ] rₑ−gₙ Spread = {costSpread.toFixed(2)}% — {singularityHazard ? 'DIV/0 HAZARD' : 'NARROW CORRIDOR'}
          </span>
         </div>
        )}
       </div>
      </div>

      {/* THREE-PANEL GRID */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 w-full max-w-full box-border">

       {/* PILLAR 2: INPUT PARAMETERS */}
       <div className="lg:col-span-4 fluid-card border border-white/5 p-4 space-y-4">
        <div className="font-mono text-[10px] text-white/40 uppercase tracking-widest border-b border-white/5 pb-2">// PARAMETER_CONTROLS // INPUT_VECTORS</div>

        <SliderInput label="Base FCFE" symbol="FCFE₀" value={fcfe0} min={10} max={5000} step={5} decimals={1} unit="M"
         subtext="Trailing twelve-month FCF to equity after debt servicing." locked={locked} onChange={setFcfe0} />

        <SliderInput label="Forecast Growth" symbol="g" value={gForecast} min={-10} max={50} step={0.1} decimals={1} unit="%"
         subtext="Annualized compound expansion rate for equity cash flows." locked={locked} onChange={setGForecast} />

        <SliderInput label="Forecast Horizon" symbol="N" value={n} min={3} max={15} step={1} decimals={0} unit=" yr"
         subtext="Number of discrete periods in explicit forecasting phase." locked={locked} onChange={setN} />

        <SliderInput label="Cost of Equity" symbol="rₑ" value={re} min={2} max={25} step={0.05} decimals={2} unit="%"
         subtext="Equity-specific investor hurdle rate (CAPM-derived)." locked={locked} onChange={setRe} />

        <SliderInput label="Terminal Growth" symbol="gₙ" value={gTerminal} min={0} max={6} step={0.05} decimals={2} unit="%"
         subtext="Steady-state perpetual growth rate anchor." locked={locked} onChange={setGTerminal} />

        <SliderInput label="Shares Outstanding" symbol="Shares" value={shares} min={1} max={1000} step={1} decimals={1} unit="M"
         subtext="Total diluted share count for per-share conversion." locked={locked} onChange={setShares} />

        <SliderInput label="Market Spot Price" symbol="P_mkt" value={pMarket} min={1} max={500} step={0.5} decimals={2} prefix="$"
         subtext="Real-time transactional pricing reference." locked={locked} onChange={setPMarket} />

        <div className="flex items-center gap-2">
         <button onClick={resetVectors}
          className="flex-1 border border-white/10 py-2 font-mono text-xs text-white/60 uppercase tracking-widest hover:border-white/30 transition-colors">
          <Repeat size={12} className="inline mr-1" /> RESET_VECTORS
         </button>
         <button onClick={loadLargeCap}
          className="flex-1 border border-white/10 py-2 font-mono text-xs text-white/60 uppercase tracking-widest hover:border-white/30 transition-colors">
          LARGE_CAP
         </button>
         <button onClick={saveProfile}
          className="border border-white/10 px-3 py-2 font-mono text-[10px] text-amber-400/60 uppercase tracking-widest hover:border-amber-400/30 transition-colors">
          <Save size={12} />
         </button>
        </div>

        <button onClick={() => {}}
         className="w-full border border-white/10 py-2 font-mono text-xs text-white/60 uppercase tracking-widest hover:border-white/30 transition-colors">
         Execute Equity Valuation
        </button>
       </div>

       {/* PILLAR 3: DETAILED OUTPUT MATRIX */}
       <div className="lg:col-span-4 fluid-card border border-white/5 p-4 space-y-4">
        <div className="font-mono text-[10px] text-white/40 uppercase tracking-widest border-b border-white/5 pb-2">// ENGINE_OUTPUT // FCFE_ANALYTICS</div>

        {singularityHazard ? (
         <div className="border border-amber-400/30 p-3 text-center">
          <div className="font-mono text-xs text-amber-400 animate-pulse uppercase tracking-widest">[ EXCEPTION // SINGULARITY_HAZARD: gₙ ≥ rₑ ]</div>
         </div>
        ) : locked && !singularityHazard ? (
         <div className="border border-amber-400/30 p-3 text-center">
          <div className="font-mono text-xs text-amber-400 uppercase tracking-widest">[ LOCKED // PROXIMITY_HAZARD — gₙ WITHIN 50bp OF rₑ ]</div>
          <button onClick={() => setGTerminal(Math.max(0, re - 1))}
           className="mt-2 border border-amber-400/30 px-3 py-1 font-mono text-[10px] text-amber-400 hover:bg-amber-400/10 transition-colors">
           Auto-Correct: gₙ = {Math.max(0, re - 1).toFixed(2)}%
          </button>
         </div>
        ) : (
         <>
          <div className="border border-white/5 p-3 space-y-1.5">
           <div className="font-mono text-[10px] text-white/40 uppercase tracking-wider">Intrinsic Equity Per Share</div>
           <div className="flex items-center justify-between">
            <span className="font-mono text-[10px] text-white/40">P₀ (Fair Value)</span>
            <span className="font-mono text-sm text-white">${p0.toFixed(2)}</span>
           </div>
           <div className="flex items-center justify-between">
            <span className="font-mono text-[10px] text-white/40">V_equity Total</span>
            <span className="font-mono text-sm text-cyan-400">${(vEquity / 1000).toFixed(2)}B</span>
           </div>
           <div className="flex items-center justify-between">
            <span className="font-mono text-[10px] text-white/40">TV Weight</span>
            <span className="font-mono text-sm text-white">{tvWeight.toFixed(1)}%</span>
           </div>
          </div>

          <div className="border border-white/5 p-3 space-y-1.5">
           <div className="font-mono text-[10px] text-white/40 uppercase tracking-wider">Valuation Bridge & Cost Diagnostics</div>
           <div className="flex items-center justify-between">
            <span className="font-mono text-[10px] text-white/40">Cumulative Explicit PV (t₁…tₙ)</span>
            <span className="font-mono text-sm text-white">${(cumPvExplicit / 1000).toFixed(2)}B</span>
           </div>
           <div className="flex items-center justify-between">
            <span className="font-mono text-[10px] text-white/40">PV of Terminal Value</span>
            <span className="font-mono text-sm text-cyan-400">${(pvTv / 1000).toFixed(2)}B</span>
           </div>
           <div className="flex items-center justify-between">
            <span className="font-mono text-[10px] text-white/40">Cost Spread (rₑ − gₙ)</span>
            <span className={`font-mono text-sm ${costSpread < 2 ? 'text-amber-400' : 'text-white'}`}>{costSpread.toFixed(1)}%</span>
           </div>
          </div>

          <div className="border border-white/5 p-3 space-y-1.5">
           <div className="font-mono text-[10px] text-white/40 uppercase tracking-wider">Market Divergence</div>
           <div className="flex items-center justify-between">
            <span className="font-mono text-[10px] text-white/40">P₀ vs Market (${pMarket.toFixed(2)})</span>
            <span className={`font-mono text-sm ${isUndervalued ? 'text-emerald-400' : 'text-amber-400'}`}>
             {divergence >= 0 ? '+' : ''}{divergence.toFixed(2)}%
            </span>
           </div>
           <div className="flex items-center gap-2">
            <span className={`font-mono text-[10px] uppercase tracking-wider px-1.5 py-0.5 border ${isUndervalued ? 'text-emerald-400 border-emerald-400/30' : 'text-amber-400 border-amber-400/30'}`}>
             {isUndervalued ? 'UNDERVALUED // BUY' : 'OVERVALUED'}
            </span>
           </div>
          </div>

          <div className="border border-white/5 p-3 space-y-1.5">
           <div className="font-mono text-[10px] text-white/40 uppercase tracking-wider">Scenario Matrix</div>
           {scenarios.map((s, i) => (
            <div key={s.label} className="flex items-center justify-between">
             <span className={`font-mono text-[10px] text-white/40 ${i === 1 ? 'font-bold text-cyan-400' : ''}`}>{s.label}</span>
             <span className="font-mono text-sm text-white">${s.p0.toFixed(2)}</span>
            </div>
           ))}
          </div>

          <div className="border border-emerald-400/20 p-3 text-center">
           <span className="font-mono text-xs text-emerald-400 uppercase tracking-widest">[ PASS // SYSTEM_VALIDATED ]</span>
          </div>
         </>
        )}
       </div>

       {/* PILLAR 4: LIVE OUTPUT ANIMATION & YIELD LEDGER */}
       <div className="lg:col-span-4 fluid-card border border-white/5 p-4 space-y-3">
        <div className="font-mono text-[10px] text-white/40 uppercase tracking-widest border-b border-white/5 pb-2">// REAL_TIME_LEDGER // LIVE_EXECUTION_STREAM</div>

        <div className="border border-white/5" style={{ aspectRatio: '16/9', maxHeight: '260px' }}>
         <ResponsiveContainer width="100%" height="100%">
          <LineChart data={chartData} margin={{ top: 8, right: 12, left: 8, bottom: 8 }}>
           <CartesianGrid strokeDasharray="2 2" stroke="rgba(255,255,255,0.04)" />
           <XAxis dataKey="year" stroke="rgba(255,255,255,0.4)" tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 9 }} interval={0} />
           <YAxis stroke="rgba(255,255,255,0.4)" tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 9 }}
            tickFormatter={(v: number) => `$${(v / 1000).toFixed(v >= 1000 ? 1 : 0)}B`} />
           <Tooltip content={<CustomTooltip />} cursor={{ stroke: 'rgba(255,255,255,0.15)', strokeDasharray: '3 3' }} />
           <Legend wrapperStyle={{ fontSize: '8px', paddingTop: '4px' }} formatter={(value: string) => <span style={{ color: 'rgba(255,255,255,0.4)', fontFamily: 'ui-monospace, monospace' }}>{value}</span>} />
           <Line type="monotone" dataKey="cumulative" stroke="#06b6d4" strokeWidth={1.5} dot={{ r: 3, stroke: '#0a0b0d', strokeWidth: 1.5, fill: '#06b6d4' }} name="Cumulative PV" isAnimationActive={false} />
           <Line type="monotone" dataKey="pv" stroke="rgba(255,255,255,0.3)" strokeWidth={1} strokeDasharray="3 3" dot={false} name="Period PV" isAnimationActive={false} />
          </LineChart>
         </ResponsiveContainer>
        </div>

        <div className="space-y-1.5 border border-white/5 p-3">
         <div className="font-mono text-[10px] text-white/40 uppercase tracking-wider">Live Execution Stream</div>
         <div className="flex items-center justify-between border-b border-white/5 pb-1">
          <span className="font-mono text-[10px] text-white/40">Intrinsic P₀</span>
          <span className="font-mono text-xs text-white">{locked ? '—' : `$${p0.toFixed(2)}`}</span>
         </div>
         <div className="flex items-center justify-between border-b border-white/5 pb-1">
          <span className="font-mono text-[10px] text-white/40">V_equity</span>
          <span className="font-mono text-xs text-cyan-400">{locked ? '—' : `$${(vEquity / 1000).toFixed(2)}B`}</span>
         </div>
         <div className="flex items-center justify-between">
          <span className="font-mono text-[10px] text-white/40">Terminal Weight</span>
          <span className="font-mono text-xs text-white">{locked ? '—' : `${tvWeight.toFixed(1)}%`}</span>
         </div>
        </div>
       </div>

      </div>
     </div>
    </div>
  );
};
