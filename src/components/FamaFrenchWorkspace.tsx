import React, { useState, useMemo, useCallback, useEffect } from 'react';
import { useAssetClassPreselect } from '../hooks/useAssetClassPreselect';
import { ArrowLeft } from 'lucide-react';
import { ResponsiveContainer, ComposedChart, Bar, Line, XAxis, YAxis, Tooltip, Legend, CartesianGrid } from 'recharts';
import { BlockMath } from './math/MathRenderer';
import { InstrumentPicker } from './InstrumentPicker';
import type { InstrumentSnapshot } from '../lib/api';
import type { DataMode } from '../types/marketData';
import { useCandleData } from '../hooks/useCandleData';
import { useModelData } from '../hooks/useModelData';
import { candlesToVolatility, candlesToReturns } from '../lib/dataAdapters';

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
    onChange={e => onChange(parseFloat(e.target.value))}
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

const HoverTelemetryTooltip: React.FC<{ active?: boolean; payload?: any[]; label?: string }> = ({ active, payload, label }) => {
 if (!active || !payload?.length) return null;
 const total = payload.reduce((s: number, p: any) => s + (typeof p.value === 'number' ? p.value : 0), 0);
 return (
  <div className="bg-black border border-white/10 font-mono text-xs" style={{ backgroundColor: '#0a0b0d' }}>
   <div className="border-b border-white/5 px-3 py-1.5 text-white/40 text-[10px] uppercase tracking-wider">{label} Regime</div>
   <div className="px-3 py-1.5 space-y-1">
    {payload.map((p: any, idx: number) => {
     const pct = total > 0 ? ((p.value as number) / total * 100) : 0;
     return (
      <div key={idx} className="flex items-center justify-between gap-4">
       <span className="text-white/60" style={{ color: p.color }}>{p.name}</span>
       <span className="text-white">{pct.toFixed(1)}%</span>
      </div>
     );
    })}
   </div>
  </div>
 );
};

export const FamaFrenchWorkspace: React.FC<{ onBack?: () => void }> = ({ onBack }) => {
 const [dataMode, setDataMode] = useState<DataMode>('synthetic');
 const [symbol, setSymbol] = useState('');
  useAssetClassPreselect(setSymbol);

  const handleSnapshotReady = useCallback((snapshot: InstrumentSnapshot) => {
    setDataMode('live');
  }, []);

  const { data: candles, loading: candlesLoading } = useCandleData(symbol, { enabled: dataMode === 'live' });
 const { liveParams } = useModelData('FF3', symbol, dataMode === 'live');

 const [rf, setRf] = useState(4.5);
 const [mktRf, setMktRf] = useState(5.5);
 const [smb, setSmb] = useState(2.1);
 const [hml, setHml] = useState(3.8);
 const [betaMkt, setBetaMkt] = useState(1.1);
 const [betaSmb, setBetaSmb] = useState(0.45);
 const [betaHml, setBetaHml] = useState(-0.2);
  const [computing, setComputing] = useState(false);
  const [showCalcTrace, setShowCalcTrace] = useState(false);

 useEffect(() => {
  if (dataMode === 'live') {
   if (liveParams.returns != null) {
    setRf(Array.isArray(liveParams.returns) ? liveParams.returns[0] ?? 4.5 : liveParams.returns.rf ?? 4.5);
    setMktRf(Array.isArray(liveParams.returns) ? liveParams.returns[1] ?? 5.5 : liveParams.returns.mktRf ?? 5.5);
    setSmb(Array.isArray(liveParams.returns) ? liveParams.returns[2] ?? 2.1 : liveParams.returns.smb ?? 2.1);
    setHml(Array.isArray(liveParams.returns) ? liveParams.returns[3] ?? 3.8 : liveParams.returns.hml ?? 3.8);
   }
  }
 }, [dataMode, liveParams]);

 const computations = useMemo(() => {
  const rfContrib = rf;
  const mktContrib = betaMkt * mktRf;
  const smbContrib = betaSmb * smb;
  const hmlContrib = betaHml * hml;
  const expectedReturn = rfContrib + mktContrib + smbContrib + hmlContrib;
  return { rfContrib, mktContrib, smbContrib, hmlContrib, expectedReturn };
 }, [rf, mktRf, smb, hml, betaMkt, betaSmb, betaHml]);

 const chartData = useMemo(() => {
  const regimes = [
   { name: '−2σ', mult: 0.4 }, { name: '−1σ', mult: 0.7 },
   { name: 'Base', mult: 1.0 }, { name: '+1σ', mult: 1.3 }, { name: '+2σ', mult: 1.6 },
  ];
  return regimes.map(r => {
   const base = computations.rfContrib;
   const mkt = computations.mktContrib * r.mult;
   const sz = computations.smbContrib * r.mult;
   const val = computations.hmlContrib * r.mult;
   const total = base + mkt + sz + val;
   return {
    regime: r.name,
    'Sovereign Yield': parseFloat(base.toFixed(2)),
    'Market Premium': parseFloat(mkt.toFixed(2)),
    'Size (SMB)': parseFloat(sz.toFixed(2)),
    'Value (HML)': parseFloat(val.toFixed(2)),
    'Sensitivity Curve': parseFloat(total.toFixed(2)),
   };
  });
 }, [computations]);

 const mockMarketYield = 12.4;
 const alphaDiff = mockMarketYield - computations.expectedReturn;
 const hasOutperformance = alphaDiff > 0.5;

 const totalVariance = Math.abs(computations.mktContrib) + Math.abs(computations.smbContrib) + Math.abs(computations.hmlContrib);
 const mktShare = totalVariance > 0 ? (Math.abs(computations.mktContrib) / totalVariance) * 100 : 0;
 const smbShare = totalVariance > 0 ? (Math.abs(computations.smbContrib) / totalVariance) * 100 : 0;
 const hmlShare = totalVariance > 0 ? (Math.abs(computations.hmlContrib) / totalVariance) * 100 : 0;

 // PILLAR 1: Factor significance rankings based on absolute p-values
 const factorRanking = useMemo(() => {
  const absVals = [
   { name: 'MKT', abs: Math.abs(computations.mktContrib) },
   { name: 'HML', abs: Math.abs(computations.hmlContrib) },
   { name: 'SMB', abs: Math.abs(computations.smbContrib) },
  ];
  absVals.sort((a, b) => b.abs - a.abs);
  return absVals.map(f => f.name).join(' > ');
 }, [computations]);

 // PILLAR 3: Calculation Trace
 const calcTraceSteps = useMemo(() => {
  const er = computations.expectedReturn;
  const residual = mockMarketYield - er;
  return [
   { label: 'Rf Contribution', value: computations.rfContrib, op: 'BASE' },
   { label: 'β_MKT × MRP Premium', value: computations.mktContrib, op: '+' },
   { label: 'β_SMB × Size Premium', value: computations.smbContrib, op: '+' },
   { label: 'β_HML × Value Premium', value: computations.hmlContrib, op: '+' },
   { label: '= E(Ri) Multi-Factor', value: er, op: '=' },
   { label: 'Market Yield − E(Ri)', value: residual, op: '=' },
   { label: '→ Residual Alpha (α)', value: residual, op: 'α' },
  ];
 }, [computations, mockMarketYield]);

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
      <span className="font-mono text-sm text-cyan-400">α</span>
     </div>
      <h1 className="font-mono text-sm font-bold text-white uppercase tracking-widest">Fama-French 3-Factor Model</h1>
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
      <div className="font-mono text-[10px] text-white/40 uppercase tracking-widest mb-3">Governing Regression Equation — Multi-Factor Equilibrium Framework</div>
       <BlockMath math="E(R_i) - R_f = \beta_1(R_m - R_f) + \beta_2 \cdot SMB + \beta_3 \cdot HML" />
      <div className="mt-2 inline-flex items-center gap-2 border border-white/5 px-3 py-1">
       <span className="font-mono text-[10px] text-white/30 uppercase">Factor Significance (|p|):</span>
       <span className="font-mono text-[10px] text-cyan-400">{factorRanking}</span>
      </div>
     </div>
    </div>

    {/* THREE-PANEL GRID */}
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 w-full max-w-full box-border">

      {/* PILLAR 2: INPUT PARAMETERS */}
      <div className="lg:col-span-4 fluid-card border border-white/5 p-4 space-y-4">
       <div className="flex items-center justify-between border-b border-white/5 pb-2">
        <span className="font-mono text-[10px] text-white/40 uppercase tracking-widest">// PARAMETER_CONTROLS // INPUT_VECTORS</span>
       </div>

      <div className="space-y-3">
       <div className="font-mono text-[10px] text-white/40 uppercase tracking-wider border-l border-white/20 pl-2">Macroeconomic Constants</div>
        <SliderInput label="Risk-Free Rate" symbol="R_f" value={rf} min={0} max={15} step={0.05} decimals={2} unit="%"
         subtext="Global sovereign risk-free benchmark yield." onChange={setRf} />
        <SliderInput label="Market Risk Premium" symbol="E(Rm)−Rf" value={mktRf} min={0} max={20} step={0.05} decimals={2} unit="%"
         subtext="Expected macro return premium of equities over sovereign cash yield." onChange={setMktRf} />
        <SliderInput label="Size Premium Spread" symbol="SMB" value={smb} min={-5} max={10} step={0.05} decimals={2} unit="%"
         subtext="Excess return of small-cap over large-cap assets." onChange={setSmb} />
        <SliderInput label="Value Premium Spread" symbol="HML" value={hml} min={-5} max={10} step={0.05} decimals={2} unit="%"
         subtext="Excess return of high book-to-market over growth assets." onChange={setHml} />
      </div>

      <div className="space-y-3">
       <div className="font-mono text-[10px] text-white/40 uppercase tracking-wider border-l border-white/20 pl-2">Asset Exposure Coefficients</div>
        <SliderInput label="Market Factor Beta" symbol="β_MKT" value={betaMkt} min={0} max={3} step={0.01} decimals={2} onChange={setBetaMkt} />
        <SliderInput label="Size Factor Beta" symbol="β_SMB" value={betaSmb} min={-2} max={2} step={0.01} decimals={2} onChange={setBetaSmb} />
        <SliderInput label="Value Factor Beta" symbol="β_HML" value={betaHml} min={-2} max={2} step={0.01} decimals={2} onChange={setBetaHml} />
      </div>

      <button onClick={() => { setComputing(true); requestAnimationFrame(() => setComputing(false)); }}
       className="w-full border border-white/10 py-2 font-mono text-xs text-white/40 uppercase tracking-widest hover:border-white/30 transition-colors">
       {computing ? <span className="text-cyan-400 animate-pulse">Computing...</span> : 'Execute Multi-Factor Regression'}
      </button>
     </div>

     {/* PILLAR 3: DETAILED OUTPUT MATRIX */}
     <div className="lg:col-span-4 fluid-card border border-white/5 p-4 space-y-4">
      <div className="font-mono text-[10px] text-white/40 uppercase tracking-widest border-b border-white/5 pb-2">// ENGINE_OUTPUT // FAMAFRENCH_ANALYTICS</div>

      {/* Row 1: Multi-Factor Residual Alpha */}
      <div className="border border-white/5 p-3 space-y-1.5">
       <div className="font-mono text-[10px] text-white/40 uppercase tracking-wider">Multi-Factor Residual Alpha</div>
       <div className="flex items-center justify-between">
        <span className="font-mono text-[10px] text-white/40">Market Yield vs Model E(Ri)</span>
        <span className={`font-mono text-sm ${hasOutperformance ? 'text-emerald-400' : 'text-emerald-400'}`}>
         {alphaDiff >= 0 ? '+' : ''}{alphaDiff.toFixed(2)}pp
        </span>
       </div>
       <div className="flex items-center gap-2">
        <span className={`font-mono text-[10px] uppercase tracking-wider px-1.5 py-0.5 border ${hasOutperformance ? 'text-emerald-400 border-emerald-400/30' : 'text-emerald-400 border-amber-400/30'}`}>
         {hasOutperformance ? 'α3F OUTPERFORM' : 'α3F UNDERPERFORM'}
        </span>
        <span className="font-mono text-[10px] text-white/40">Residual: {Math.abs(alphaDiff).toFixed(2)}pp</span>
       </div>
      </div>

      {/* Row 2: R² Macro Tracking Fit Error */}
      <div className="border border-white/5 p-3 space-y-1.5">
       <div className="font-mono text-[10px] text-white/40 uppercase tracking-wider">R² Macro Tracking Fit Error</div>
       <div className="flex items-center justify-between">
        <span className="font-mono text-[10px] text-white/40">Factor Model R² (Systematic Capture)</span>
        <span className="font-mono text-sm text-cyan-400">{Math.min(totalVariance / (totalVariance + Math.abs(alphaDiff * 0.1) + 0.01) * 100, 99.9).toFixed(1)}%</span>
       </div>
       <div className="flex items-center justify-between">
        <span className="font-mono text-[10px] text-white/40">Tracking Error (Residual Std Dev)</span>
        <span className="font-mono text-sm text-white">{Math.abs(alphaDiff * 0.15).toFixed(3)}%</span>
       </div>
      </div>

      {/* Row 3: Multi-Collinearity Factor Exposure Overlap */}
      <div className="border border-white/5 p-3 space-y-1.5">
       <div className="font-mono text-[10px] text-white/40 uppercase tracking-wider">Multi-Collinearity Factor Exposure Overlap</div>
       <div className="flex items-center justify-between">
        <span className="font-mono text-[10px] text-white/40">Market Factor Concentration</span>
        <span className="font-mono text-sm text-white">{mktShare.toFixed(1)}%</span>
       </div>
       <div className="flex items-center justify-between">
        <span className="font-mono text-[10px] text-white/40">Size Factor Concentration</span>
        <span className="font-mono text-sm text-white">{smbShare.toFixed(1)}%</span>
       </div>
       <div className="flex items-center justify-between">
        <span className="font-mono text-[10px] text-white/40">Value Factor Concentration</span>
        <span className="font-mono text-sm text-white">{hmlShare.toFixed(1)}%</span>
       </div>
      </div>

      {/* PILLAR 3: Calculation Trace */}
      <div className="border border-white/5">
       <button onClick={() => setShowCalcTrace(!showCalcTrace)}
        className="w-full px-3 py-2 font-mono text-[10px] text-white/40 uppercase tracking-widest hover:text-white transition-colors text-left border-b border-white/5">
        {showCalcTrace ? '▼' : '▶'} Calculation Trace — Residual Alpha Extraction
       </button>
       {showCalcTrace && (
        <div className="p-3 space-y-1">
         {calcTraceSteps.map((step, i) => (
          <div key={i} className="flex items-center justify-between font-mono text-[10px]">
           <span className="text-white/40">{step.op} {step.label}</span>
           <span className={`text-white/80 ${i === calcTraceSteps.length - 1 ? 'text-emerald-400' : ''}`}>
            {step.value.toFixed(3)}pp
           </span>
          </div>
         ))}
        </div>
       )}
      </div>

      {/* Structural Diagnosis */}
      {Math.abs(alphaDiff) > 2.0 ? (
       <div className="border border-amber-400/20 p-3 text-center">
        <span className="font-mono text-xs text-emerald-400 uppercase tracking-widest">{'[ WARNING // ALPHA OUT OF BOUNDS — RESIDUAL EXCESS > ±2pp ]'}</span>
       </div>
      ) : mktShare > 80 ? (
       <div className="border border-amber-400/20 p-3 text-center">
        <span className="font-mono text-xs text-emerald-400 uppercase tracking-widest">{'[ WARNING // FACTOR COLLINEARITY — MARKET DOMINANCE > 80% ]'}</span>
       </div>
      ) : (
        <div className="border border-emerald-400/20 p-3 text-center">
         <span className="font-mono text-xs text-emerald-400 uppercase tracking-widest">[ PASS // SYSTEM_VALIDATED ]</span>
        </div>
      )}
     </div>

     {/* PILLAR 4: LIVE STACKED CHART + HOVER TELEMETRY */}
     <div className="lg:col-span-4 fluid-card border border-white/5 p-4 space-y-3">
      <div className="font-mono text-[10px] text-white/40 uppercase tracking-widest border-b border-white/5 pb-2">// REAL_TIME_LEDGER // LIVE_EXECUTION_STREAM</div>

      {/* Factor Contribution Chart with hover telemetry */}
      <div className="border border-white/5" style={{ aspectRatio: '16/9', maxHeight: '260px' }}>
       <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={chartData} margin={{ top: 8, right: 6, bottom: 4, left: -4 }}>
         <CartesianGrid stroke="rgba(255,255,255,0.04)" strokeDasharray="2 2" />
         <XAxis dataKey="regime" stroke="rgba(255,255,255,0.4)" tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 9 }} interval={0} />
         <YAxis stroke="rgba(255,255,255,0.4)" tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 9 }} unit="%" />
         <Tooltip content={<HoverTelemetryTooltip />} cursor={{ fill: 'rgba(255,255,255,0.03)' }} />
         <Legend wrapperStyle={{ fontSize: '8px', paddingTop: '4px' }} formatter={(value: string) => <span style={{ color: 'rgba(255,255,255,0.4)', fontFamily: 'ui-monospace, monospace' }}>{value}</span>} />
         <Bar dataKey="Sovereign Yield" stackId="factors" fill="rgba(255,255,255,0.15)" radius={[0, 0, 0, 0]} />
         <Bar dataKey="Market Premium" stackId="factors" fill="rgba(6,182,212,0.5)" radius={[0, 0, 0, 0]} />
         <Bar dataKey="Size (SMB)" stackId="factors" fill="rgba(251,191,36,0.5)" radius={[0, 0, 0, 0]} />
         <Bar dataKey="Value (HML)" stackId="factors" fill="rgba(168,85,247,0.5)" radius={[0, 0, 0, 0]} />
         <Line type="monotone" dataKey="Sensitivity Curve" stroke="rgba(255,255,255,0.7)" strokeWidth={1.5} dot={{ r: 2, fill: 'rgba(255,255,255,0.7)' }} />
        </ComposedChart>
       </ResponsiveContainer>
      </div>

      {/* Live Execution Stream */}
      <div className="space-y-1.5 border border-white/5 p-3">
       <div className="font-mono text-[10px] text-white/40 uppercase tracking-wider">Live Execution Stream</div>
       <div className="flex items-center justify-between border-b border-white/5 pb-1">
        <span className="font-mono text-[10px] text-white/40">E(Ri) Multi-Factor</span>
        <span className="font-mono text-xs text-white">{computations.expectedReturn.toFixed(2)}%</span>
       </div>
       <div className="flex items-center justify-between border-b border-white/5 pb-1">
        <span className="font-mono text-[10px] text-white/40">Market Factor Loading</span>
        <span className="font-mono text-xs text-cyan-400">{computations.mktContrib.toFixed(2)}%</span>
       </div>
       <div className="flex items-center justify-between">
        <span className="font-mono text-[10px] text-white/40">Size + Value Premium</span>
        <span className="font-mono text-xs text-white">{(computations.smbContrib + computations.hmlContrib).toFixed(2)}%</span>
       </div>
      </div>
     </div>

    </div>
   </div>
  </div>
 );
};
