import React, { useState, useMemo, useCallback, useEffect } from 'react';
import { useAssetClassPreselect } from '../hooks/useAssetClassPreselect';
import { ArrowLeft } from 'lucide-react';
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, ReferenceDot, ReferenceLine } from 'recharts';
import { BlockMath } from './math/MathRenderer';
import { InstrumentPicker } from './InstrumentPicker';
import type { InstrumentSnapshot } from '../lib/api';
import type { DataMode } from '../types/marketData';
import { useCandleData } from '../hooks/useCandleData';
import { useModelData } from '../hooks/useModelData';
import { candlesToVolatility, candlesToReturns } from '../lib/dataAdapters';

const SliderInput: React.FC<{
 symbol: string; value: number; min: number; max: number; step: number;
 unit?: string; decimals?: number; subtext?: string; hazard?: boolean; onChange: (v: number) => void;
}> = ({ symbol, value, min, max, step, unit, decimals = 2, subtext, hazard, onChange }) => {
 const displayVal = decimals > 0 ? value.toFixed(decimals) : Math.round(value).toString();
 return (
  <div className="space-y-1.5">
   <div className="flex items-center justify-between">
    <span className="font-mono text-xs text-white/60 uppercase tracking-wider">{symbol}</span>
    <span className={`font-mono text-sm ${hazard ? 'text-amber-400' : 'text-white'}`}>{displayVal}{unit || ''}</span>
   </div>
   <input type="range" min={min} max={max} step={step} value={value}
    onChange={e => onChange(parseFloat(e.target.value))}
    className="w-full h-1 appearance-none cursor-pointer"
    style={{ background: 'rgba(255,255,255,0.08)', outline: 'none' }}
   />
   {subtext && <div className="font-mono text-[10px] text-white/40 leading-relaxed">{subtext}</div>}
   {hazard && (
    <div className="font-mono text-[10px] text-amber-400 uppercase tracking-wider">⚠ SINGULARITY HAZARD — APPROACHING BOUNDARY</div>
   )}
   <style>{`
    input[type=range]::-webkit-slider-thumb { -webkit-appearance: none; width: 10px; height: 10px; background: rgba(255,255,255,0.5); cursor: pointer; border: none; }
    input[type=range]::-moz-range-thumb { width: 10px; height: 10px; background: rgba(255,255,255,0.5); cursor: pointer; border: none; }
    input[type=range] { -webkit-appearance: none; appearance: none; }
   `}</style>
  </div>
 );
};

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

const CustomTooltip: React.FC<{ active?: boolean; payload?: any[]; label?: number }> = ({ active, payload }) => {
 if (!active || !payload?.length) return null;
 const d = payload[0].payload;
 return (
  <div className="border border-white/10 p-2 font-mono text-xs" style={{ backgroundColor: '#0a0b0d' }}>
   <div className="text-white/40">g: {d.g?.toFixed(2) ?? '—'}%</div>
   <div className="text-cyan-400">P₀: ${d.p0?.toFixed(2) ?? '∞'}</div>
  </div>
 );
};

const HISTORIC_PRESETS: { label: string; d0: number; r: number; g: number; pMarket: number }[] = [
 { label: 'S&P 500 Avg (Dividend Aristocrat)', d0: 3.2, r: 9.0, g: 5.0, pMarket: 85 },
 { label: 'Mature Utility', d0: 4.0, r: 7.5, g: 2.5, pMarket: 60 },
 { label: 'High-Growth Tech', d0: 0.5, r: 12.0, g: 8.0, pMarket: 120 },
];

export const DDMWorkspace: React.FC<{ onBack?: () => void }> = ({ onBack }) => {
 const [dataMode, setDataMode] = useState<DataMode>('synthetic');
 const [symbol, setSymbol] = useState('');
  useAssetClassPreselect(setSymbol);

  const handleSnapshotReady = useCallback((snapshot: InstrumentSnapshot) => {
    setDataMode('live');
  }, []);

  const { data: candles, loading: candlesLoading } = useCandleData(symbol, { enabled: dataMode === 'live' });
 const { liveParams } = useModelData('DDM', symbol, dataMode === 'live');

 const [d0, setD0] = useState(2.5);
 const [r, setR] = useState(9.5);
 const [g, setG] = useState(4.0);
 const [pMarket, setPMarket] = useState(45.0);
 const [computing, setComputing] = useState(false);

 useEffect(() => {
  if (dataMode === 'live') {
   if (liveParams.returns != null) {
    setR(liveParams.returns.r ?? 9.5);
    setG(liveParams.returns.g ?? 4.0);
   }
  }
 }, [dataMode, liveParams]);

 const rDec = r / 100;
 const gDec = g / 100;
 const invalid = gDec >= rDec;
 const narrowSpread = !invalid && (rDec - gDec) <= 0.005;
 const hazardActive = invalid || narrowSpread;

 const computations = useMemo(() => {
  if (invalid) return { d1: 0, p0: 0, divergence: 0, divYield: 0, capGains: 0 };
  const d1 = d0 * (1 + gDec);
  const p0 = d1 / (rDec - gDec);
  const divergence = ((p0 - pMarket) / pMarket) * 100;
  const divYield = (d1 / p0) * 100;
  return { d1, p0, divergence, divYield, capGains: gDec * 100 };
 }, [d0, r, g, pMarket, rDec, gDec, invalid]);

 const chartData = useMemo(() => {
  const steps = 20;
  const ceiling = gDec >= rDec ? rDec - 0.001 : rDec - 0.005;
  const maxG = Math.max(ceiling * 100, 0.1);
  return Array.from({ length: steps + 1 }, (_, i) => {
   const gVal = (maxG / steps) * i;
   const gD = gVal / 100;
   if (gD >= rDec) return { g: gVal, p0: null };
   const d1 = d0 * (1 + gD);
   const p0 = d1 / (rDec - gD);
   return { g: gVal, p0: isFinite(p0) ? Math.min(p0, 2000) : null };
  });
 }, [d0, rDec, gDec]);

 const activePoint = useMemo(() => {
  if (invalid) return null;
  return { g, p0: Math.min(computations.p0, 2000) };
 }, [g, computations.p0, invalid]);

 const isUndervalued = computations.p0 > pMarket;

 // PILLAR 3: Growth Sensitivity Matrix
 const sensitivityMatrix = useMemo(() => {
  const rows: { rOffset: string; values: { gRate: string; p0: number }[] }[] = [];
  const gRates = [-2, -1, -0.5, 0, 0.5, 1, 2];
  const rOffsets = [-1.5, -1.0, -0.5, 0, 0.5, 1.0, 1.5];
  for (const ro of rOffsets) {
   const adjR = (r + ro) / 100;
   const vals = gRates.map(gv => {
    const adjG = (g + gv) / 100;
    if (adjG >= adjR || adjR - adjG <= 0.001) return { gRate: `${gv >= 0 ? '+' : ''}${gv}%`, p0: Infinity };
    const d1 = d0 * (1 + adjG);
    const p0 = d1 / (adjR - adjG);
    return { gRate: `${gv >= 0 ? '+' : ''}${gv}%`, p0: isFinite(p0) ? Math.min(p0, 5000) : Infinity };
   });
   rows.push({ rOffset: `${ro >= 0 ? '+' : ''}${ro.toFixed(1)}%`, values: vals });
  }
  return { gRates, rows };
 }, [r, g, d0]);

 return (
  <div className="h-full w-full overflow-y-auto custom-scrollbar antialiased engine-workspace-wrapper" style={{ backgroundColor: '#0a0b0d' }}>
   <div className="max-w-7xl mx-auto px-4 sm:px-8 py-6 space-y-6">

    {/* HEADER */}
    <div className="border border-white/5 p-4 flex items-center gap-4">
     {onBack && (
      <button onClick={onBack}
       className="border border-white/10 px-3 py-2 font-mono text-xs font-bold uppercase tracking-wider text-white/40 hover:text-white transition-colors">
       <ArrowLeft size={12} className="inline mr-1" /> Back
      </button>
     )}
     <div className="border border-white/10 p-2">
      <span className="font-mono text-sm text-cyan-400">D</span>
     </div>
      <h1 className="font-mono text-sm font-bold text-white uppercase tracking-widest">Dividend Discount Model (Gordon Growth)</h1>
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
      <div className="font-mono text-[10px] text-white/40 uppercase tracking-widest mb-3">Governing Equation — Stable Perpetual-Growth Discounting</div>
       <BlockMath math="V_0 = \frac{D_1}{r - g} = \sum_{t=1}^{\infty} \frac{D_t}{(1+r)^t}" />
      <div className="font-mono text-[10px] text-white/40 mt-2">Constraint: r &gt; g for finite convergence</div>
     </div>
    </div>

    {/* THREE-PANEL GRID */}
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 w-full max-w-full box-border">

     {/* PILLAR 2: INPUT PARAMETERS */}
     <div className="lg:col-span-4 fluid-card border border-white/5 p-4 space-y-4">
      <div className="font-mono text-[10px] text-white/40 uppercase tracking-widest border-b border-white/5 pb-2">// PARAMETER_CONTROLS // INPUT_VECTORS</div>

      <SliderInput symbol="D₀" value={d0} min={0} max={50} step={0.05} decimals={2}
       subtext="Trailing twelve-month cash distribution per share." onChange={setD0} />

      <SliderInput symbol="r" value={r} min={0.5} max={25} step={0.05} decimals={2} unit="%"
       subtext="Minimum investor hurdle rate from CAPM/Fama-French matrix."
       hazard={narrowSpread && !invalid} onChange={setR} />

      <SliderInput symbol="g" value={g} min={0} max={20} step={0.05} decimals={2} unit="%"
       subtext="Long-term perpetual compound expansion rate of corporate payouts."
       hazard={narrowSpread && !invalid} onChange={setG} />

      <SliderInput symbol="Pₘ" value={pMarket} min={1} max={500} step={0.5} decimals={2}
       subtext="Current public market exchange price for divergence tracking." onChange={setPMarket} />

      <div className="flex items-center gap-2">
       <button onClick={() => { setComputing(true); requestAnimationFrame(() => setComputing(false)); }}
        className={`flex-1 border py-2 font-mono text-xs uppercase tracking-widest transition-colors ${
         hazardActive
          ? 'border-amber-400/30 text-amber-400/60 cursor-not-allowed'
          : 'border-white/10 text-white/60 hover:border-white/30'
        }`}
        disabled={hazardActive}>
        {computing ? <span className="text-cyan-400 animate-pulse">Computing...</span> : 'Execute Valuation Matrix'}
       </button>
      </div>

      {/* PILLAR 2: SET_HISTORIC_PRESETS */}
      <div className="space-y-1">
       <div className="font-mono text-[10px] text-white/30 uppercase tracking-wider">[SET_HISTORIC_PRESETS]</div>
       <div className="flex flex-wrap gap-1">
        {HISTORIC_PRESETS.map(p => (
         <button key={p.label} onClick={() => { setD0(p.d0); setR(p.r); setG(p.g); setPMarket(p.pMarket); }}
          className="border border-white/5 px-2 py-1 font-mono text-[9px] text-white/40 hover:border-white/20 hover:text-white transition-colors">
          {p.label}
         </button>
        ))}
       </div>
      </div>
     </div>

     {/* PILLAR 3: DETAILED OUTPUT MATRIX */}
     <div className="lg:col-span-4 fluid-card border border-white/5 p-4 space-y-4">
      <div className="font-mono text-[10px] text-white/40 uppercase tracking-widest border-b border-white/5 pb-2">// ENGINE_OUTPUT // DDM_ANALYTICS</div>

      {hazardActive ? (
       <>
        <div className="border border-amber-400/30 p-3 text-center">
         <div className="font-mono text-xs text-amber-400 animate-pulse uppercase tracking-widest">[ EXCEPTION // SINGULARITY_HAZARD: GROWTH CANNOT EQUAL OR EXCEED RETURN ]</div>
        </div>

        {/* PILLAR 3: Growth Sensitivity Matrix (visible even during hazard) */}
        <div className="border border-white/5 p-3 overflow-x-auto">
         <div className="font-mono text-[10px] text-white/40 uppercase tracking-wider mb-2">Growth Sensitivity Matrix — P₀ Across r Offsets</div>
         <table className="w-full font-mono text-[10px] border-collapse">
          <thead>
           <tr>
            <th className="border border-white/5 px-1 py-1 text-white/40 text-left">r offset</th>
            {sensitivityMatrix.gRates.map(gr => (
             <th key={gr} className="border border-white/5 px-1 py-1 text-white/40">{gr}</th>
            ))}
           </tr>
          </thead>
          <tbody>
           {sensitivityMatrix.rows.map(row => (
            <tr key={row.rOffset}>
             <td className="border border-white/5 px-1 py-1 text-white/40">{row.rOffset}</td>
             {row.values.map(v => (
              <td key={v.gRate} className={`border border-white/5 px-1 py-1 text-right ${!isFinite(v.p0) ? 'text-amber-400' : 'text-white/80'}`}>
               {isFinite(v.p0) ? `$${v.p0.toFixed(1)}` : '∞'}
              </td>
             ))}
            </tr>
           ))}
          </tbody>
         </table>
        </div>
       </>
      ) : (
       <>
        {/* Row 1: Intrinsic Equity Premium/Discount Variance */}
        <div className="border border-white/5 p-3 space-y-1.5">
         <div className="font-mono text-[10px] text-white/40 uppercase tracking-wider">Intrinsic Equity Premium / Discount Variance</div>
         <div className="flex items-center justify-between">
          <span className="font-mono text-[10px] text-white/40">Intrinsic Fair Value (P₀)</span>
          <span className="font-mono text-sm text-white">${computations.p0.toFixed(2)}</span>
         </div>
         <div className="flex items-center justify-between">
          <span className="font-mono text-[10px] text-white/40">Market Price Deviation</span>
          <span className={`font-mono text-sm ${isUndervalued ? 'text-emerald-400' : 'text-emerald-400'}`}>
           {computations.divergence >= 0 ? '+' : ''}{computations.divergence.toFixed(2)}%
          </span>
         </div>
         <div className="flex items-center gap-2">
          <span className={`font-mono text-[10px] uppercase tracking-wider px-1.5 py-0.5 border ${isUndervalued ? 'text-emerald-400 border-emerald-400/30' : 'text-emerald-400 border-amber-400/30'}`}>
           {isUndervalued ? 'UNDERVALUED // BUY' : 'OVERVALUED'}
          </span>
         </div>
        </div>

        {/* Row 2: Growth Horizon Phase-Decay Error */}
        <div className="border border-white/5 p-3 space-y-1.5">
         <div className="font-mono text-[10px] text-white/40 uppercase tracking-wider">Growth Horizon Phase-Decay Error</div>
         <div className="flex items-center justify-between">
          <span className="font-mono text-[10px] text-white/40">Terminal Value Sensitivity (∂P₀/∂g)</span>
          <span className="font-mono text-sm text-white">{(computations.p0 / (rDec - gDec) / 100).toFixed(2)}</span>
         </div>
         <div className="flex items-center justify-between">
          <span className="font-mono text-[10px] text-white/40">Hurdle Spread (r − g)</span>
          <span className={`font-mono text-sm ${narrowSpread ? 'text-amber-400' : 'text-white'}`}>
           {((rDec - gDec) * 100).toFixed(2)}%
          </span>
         </div>
        </div>

        {/* Row 3: Gordon Growth Singularity Hazard */}
        <div className="border border-white/5 p-3 space-y-1.5">
         <div className="font-mono text-[10px] text-white/40 uppercase tracking-wider">Gordon Growth Singularity Hazard</div>
         <div className="flex items-center justify-between">
          <span className="font-mono text-[10px] text-white/40">Boundary Proximity (g/r)</span>
          <span className={`font-mono text-sm ${(g / r) > 0.8 ? 'text-amber-400' : 'text-white'}`}>
           {(g / r * 100).toFixed(1)}%
          </span>
         </div>
         <div className="flex items-center justify-between">
          <span className="font-mono text-[10px] text-white/40">Implied Dividend Yield</span>
          <span className="font-mono text-sm text-white">{computations.divYield.toFixed(2)}%</span>
         </div>
         <div className="flex items-center justify-between">
          <span className="font-mono text-[10px] text-white/40">Capital Gains Yield (g)</span>
          <span className="font-mono text-sm text-white">{computations.capGains.toFixed(2)}%</span>
         </div>
        </div>

        {/* PILLAR 3: Growth Sensitivity Matrix */}
        <div className="border border-white/5 p-3 overflow-x-auto">
         <div className="font-mono text-[10px] text-white/40 uppercase tracking-wider mb-2">Growth Sensitivity Matrix — P₀ Across r Offsets</div>
         <table className="w-full font-mono text-[10px] border-collapse">
          <thead>
           <tr>
            <th className="border border-white/5 px-1 py-1 text-white/40 text-left">r offset</th>
            {sensitivityMatrix.gRates.map(gr => (
             <th key={gr} className="border border-white/5 px-1 py-1 text-white/40">{gr}</th>
            ))}
           </tr>
          </thead>
          <tbody>
           {sensitivityMatrix.rows.map(row => (
            <tr key={row.rOffset}>
             <td className="border border-white/5 px-1 py-1 text-white/40">{row.rOffset}</td>
             {row.values.map(v => (
              <td key={v.gRate} className={`border border-white/5 px-1 py-1 text-right ${!isFinite(v.p0) ? 'text-amber-400' : 'text-white/80'}`}>
               {isFinite(v.p0) ? `$${v.p0.toFixed(1)}` : '∞'}
              </td>
             ))}
            </tr>
           ))}
          </tbody>
         </table>
        </div>

        {/* Structural Diagnosis */}
        {narrowSpread ? (
         <div className="border border-amber-400/20 p-3 text-center">
          <span className="font-mono text-xs text-amber-400 uppercase tracking-widest">[ WARNING // NARROW HURDLE SPREAD — SINGULARITY RISK ELEVATED ]</span>
         </div>
        ) : (
         <div className="border border-emerald-400/20 p-3 text-center">
          <span className="font-mono text-xs text-emerald-400 uppercase tracking-widest">[ PASS // SYSTEM_VALIDATED ]</span>
         </div>
        )}
       </>
      )}
     </div>

     {/* PILLAR 4: LIVE OUTPUT ANIMATION & YIELD LEDGER + ASYMPTOTIC BOUNDARY */}
     <div className="lg:col-span-4 fluid-card border border-white/5 p-4 space-y-3">
      <div className="font-mono text-[10px] text-white/40 uppercase tracking-widest border-b border-white/5 pb-2">// REAL_TIME_LEDGER // LIVE_EXECUTION_STREAM</div>

      {/* Asymptotic Valuation Curve with boundary line */}
      <div className="border border-white/5" style={{ aspectRatio: '16/9', maxHeight: '260px' }}>
       <ResponsiveContainer width="100%" height="100%">
        <LineChart data={chartData} margin={{ top: 8, right: 12, bottom: 4, left: 0 }}>
         <CartesianGrid stroke="rgba(255,255,255,0.04)" strokeDasharray="2 2" />
         <XAxis dataKey="g" stroke="rgba(255,255,255,0.4)" tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 9 }} domain={[0, 'auto']} tickFormatter={(v: number) => `${v.toFixed(1)}%`}
          label={{ value: 'Growth Rate (g)', position: 'bottom', dy: 6, style: { fill: 'rgba(255,255,255,0.4)', fontSize: 9, fontFamily: 'ui-monospace, monospace' } }} />
         <YAxis stroke="rgba(255,255,255,0.4)" tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 9 }} domain={[0, 'auto']} tickFormatter={(v: number) => `$${v.toFixed(0)}`}
          label={{ value: 'P₀ ($)', angle: -90, position: 'insideLeft', dx: -2, style: { fill: 'rgba(255,255,255,0.4)', fontSize: 9, fontFamily: 'ui-monospace, monospace' } }} />
         <Tooltip content={<CustomTooltip />} />
         <Line type="monotone" dataKey="p0" stroke="#06b6d4" strokeWidth={1.5} dot={false} activeDot={false} connectNulls={false} isAnimationActive={false} />
         {/* PILLAR 4: Asymptotic boundary line */}
         {!invalid && (
          <ReferenceLine x={r - 0.01} stroke="rgba(251,191,36,0.4)" strokeDasharray="6 3" strokeWidth={1.5}
           label={{ value: 'ASYMPTOTE', position: 'top', fill: 'rgba(251,191,36,0.4)', fontSize: 8, fontFamily: 'ui-monospace, monospace' }} />
         )}
         {invalid && (
          <ReferenceLine x={r - 0.01} stroke="rgba(251,191,36,0.6)" strokeDasharray="6 3" strokeWidth={2}
           label={{ value: 'SINGULARITY ZONE', position: 'top', fill: 'rgba(251,191,36,0.6)', fontSize: 8, fontFamily: 'ui-monospace, monospace' }} />
         )}
         {!invalid && activePoint && (
          <>
           <ReferenceLine x={g} stroke="rgba(255,255,255,0.06)" strokeDasharray="3 3" />
           <ReferenceLine y={Math.min(computations.p0, 2000)} stroke="rgba(255,255,255,0.06)" strokeDasharray="3 3" />
           <ReferenceDot x={g} y={Math.min(computations.p0, 2000)} shape={<BreathingDot r={4} />} />
          </>
         )}
        </LineChart>
       </ResponsiveContainer>
      </div>

      {/* Live Execution Stream */}
      <div className="space-y-1.5 border border-white/5 p-3">
       <div className="font-mono text-[10px] text-white/40 uppercase tracking-wider">Live Execution Stream</div>
       <div className="flex items-center justify-between border-b border-white/5 pb-1">
        <span className="font-mono text-[10px] text-white/40">Intrinsic P₀</span>
        <span className="font-mono text-xs text-white">{hazardActive ? '∞' : `$${computations.p0.toFixed(2)}`}</span>
       </div>
       <div className="flex items-center justify-between border-b border-white/5 pb-1">
        <span className="font-mono text-[10px] text-white/40">D₁ Projection</span>
        <span className="font-mono text-xs text-cyan-400">{hazardActive ? '—' : `$${computations.d1.toFixed(2)}`}</span>
       </div>
       <div className="flex items-center justify-between">
        <span className="font-mono text-[10px] text-white/40">Spread (r−g)</span>
        <span className={`font-mono text-xs ${hazardActive ? 'text-amber-400' : 'text-white'}`}>
         {hazardActive ? '0.00%' : `${((rDec - gDec) * 100).toFixed(2)}%`}
        </span>
       </div>
      </div>
     </div>

    </div>
   </div>
  </div>
 );
};
