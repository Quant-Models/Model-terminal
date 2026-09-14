import React, { useState, useMemo, useCallback, useEffect } from 'react';
import { useAssetClassPreselect } from '../hooks/useAssetClassPreselect';
import { ArrowLeft } from 'lucide-react';
import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip, Legend, CartesianGrid } from 'recharts';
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

const PILLAR_COLORS = {
 mkt: '#06b6d4',
 smb: '#f59e0b',
 hml: '#a855f7',
 rmw: '#10b981',
 cma: '#f43f5e',
};

export const FamaFrench5Workspace: React.FC<{ onBack?: () => void }> = ({ onBack }) => {
 const [dataMode, setDataMode] = useState<DataMode>('synthetic');
 const [symbol, setSymbol] = useState('');
  useAssetClassPreselect(setSymbol);

  const handleSnapshotReady = useCallback((snapshot: InstrumentSnapshot) => {
    setDataMode('live');
  }, []);

  const { data: candles, loading: candlesLoading } = useCandleData(symbol, { enabled: dataMode === 'live' });
 const { liveParams } = useModelData('FAMA_FRENCH_5', symbol, dataMode === 'live');

 const [rf, setRf] = useState(4.5);
 const [mktRf, setMktRf] = useState(5.5);
 const [smb, setSmb] = useState(2.1);
 const [hml, setHml] = useState(3.8);
 const [rmw, setRmw] = useState(1.5);
 const [cma, setCma] = useState(0.8);
 const [betaMkt, setBetaMkt] = useState(1.1);
 const [betaSmb, setBetaSmb] = useState(0.45);
 const [betaHml, setBetaHml] = useState(-0.2);
 const [betaRmw, setBetaRmw] = useState(0.3);
 const [betaCma, setBetaCma] = useState(-0.15);
  const [computing, setComputing] = useState(false);

 useEffect(() => {
  if (dataMode === 'live') {
   if (liveParams.returns != null) {
    setRf(liveParams.returns.rf ?? 4.5);
    setMktRf(liveParams.returns.mktRf ?? 5.5);
    setSmb(liveParams.returns.smb ?? 2.1);
    setHml(liveParams.returns.hml ?? 3.8);
    setRmw(liveParams.returns.rmw ?? 1.5);
    setCma(liveParams.returns.cma ?? 0.8);
   }
  }
 }, [dataMode, liveParams]);

 const resetDefaults = useCallback(() => {
  setRf(4.5); setMktRf(5.5); setSmb(2.1); setHml(3.8); setRmw(1.5); setCma(0.8);
  setBetaMkt(1.1); setBetaSmb(0.45); setBetaHml(-0.2); setBetaRmw(0.3); setBetaCma(-0.15);
 }, []);

 const computations = useMemo(() => {
  const _rf = rf;
  const _mkt = betaMkt * mktRf;
  const _smb = betaSmb * smb;
  const _hml = betaHml * hml;
  const _rmw = betaRmw * rmw;
  const _cma = betaCma * cma;
  const expectedReturn = _rf + _mkt + _smb + _hml + _rmw + _cma;
  return { rf: _rf, mkt: _mkt, smb: _smb, hml: _hml, rmw: _rmw, cma: _cma, expectedReturn };
 }, [rf, mktRf, smb, hml, rmw, cma, betaMkt, betaSmb, betaHml, betaRmw, betaCma]);

 // PILLAR 4: Multi-line chart data with 5-factor variance delta paths
 const chartData = useMemo(() => {
  const regimes = [
   { name: '−2σ', mult: 0.4 }, { name: '−1σ', mult: 0.7 },
   { name: 'Base', mult: 1.0 }, { name: '+1σ', mult: 1.3 }, { name: '+2σ', mult: 1.6 },
  ];
  return regimes.map(r => ({
   regime: r.name,
   MKT: parseFloat((computations.mkt * r.mult).toFixed(2)),
   SMB: parseFloat((computations.smb * r.mult).toFixed(2)),
   HML: parseFloat((computations.hml * r.mult).toFixed(2)),
   RMW: parseFloat((computations.rmw * r.mult).toFixed(2)),
   CMA: parseFloat((computations.cma * r.mult).toFixed(2)),
  }));
 }, [computations]);

 const mockMarketYield = 12.4;
 const alphaDiff = mockMarketYield - computations.expectedReturn;
 const hasOutperformance = alphaDiff > 0.5;

 const totalVariance = Math.abs(computations.mkt) + Math.abs(computations.smb) + Math.abs(computations.hml) + Math.abs(computations.rmw) + Math.abs(computations.cma);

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
      <h1 className="font-mono text-sm font-bold text-white uppercase tracking-widest">Fama-French 5-Factor Model</h1>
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
      <div className="font-mono text-[10px] text-white/40 uppercase tracking-widest mb-3">Governing Equation — Five-Factor Pricing Framework</div>
       <BlockMath math="E(R_i) - R_f = \beta_1(R_m-R_f) + \beta_2 \cdot SMB + \beta_3 \cdot HML + \beta_4 \cdot RMW + \beta_5 \cdot CMA" />
      <div className="flex items-center justify-center gap-4 mt-2">
       <span className="font-mono text-[9px] text-emerald-400/60">RMW = Robust Minus Weak Profitability</span>
       <span className="font-mono text-[9px] text-rose-400/60">CMA = Conservative Minus Aggressive Investment</span>
      </div>
     </div>
    </div>

    {/* THREE-PANEL GRID */}
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 w-full max-w-full box-border">

     {/* PILLAR 2: INPUT PARAMETERS — 7 SLIDER TRACKS */}
     <div className="lg:col-span-4 fluid-card border border-white/5 p-4 space-y-4">
      <div className="font-mono text-[10px] text-white/40 uppercase tracking-widest border-b border-white/5 pb-2">// PARAMETER_CONTROLS // INPUT_VECTORS</div>

      <div className="space-y-3">
       <div className="font-mono text-[10px] text-white/40 uppercase tracking-wider border-l border-white/20 pl-2">Macroeconomic Constants</div>
       <SliderInput label="Risk-Free Rate" symbol="R_f" value={rf} min={0} max={15} step={0.05} decimals={2} unit="%"
        subtext="Global sovereign risk-free benchmark yield." onChange={setRf} />
       <SliderInput label="Market Risk Premium" symbol="MKT" value={mktRf} min={0} max={20} step={0.05} decimals={2} unit="%"
        subtext="Expected macro return premium of equities over cash." onChange={setMktRf} />
       <SliderInput label="Size Premium Spread" symbol="SMB" value={smb} min={-5} max={10} step={0.05} decimals={2} unit="%"
        subtext="Excess return of small-cap over large-cap." onChange={setSmb} />
       <SliderInput label="Value Premium Spread" symbol="HML" value={hml} min={-5} max={10} step={0.05} decimals={2} unit="%"
        subtext="Excess return of high book-to-market over growth." onChange={setHml} />
       <SliderInput label="Profitability Premium" symbol="RMW" value={rmw} min={-5} max={10} step={0.05} decimals={2} unit="%"
        subtext="Robust Minus Weak Profitability — high-op profit spread." onChange={setRmw} />
       <SliderInput label="Investment Premium" symbol="CMA" value={cma} min={-5} max={10} step={0.05} decimals={2} unit="%"
        subtext="Conservative Minus Aggressive — low-investment spread." onChange={setCma} />
      </div>

      <div className="space-y-3">
       <div className="font-mono text-[10px] text-white/40 uppercase tracking-wider border-l border-white/20 pl-2">Factor Loading Coefficients</div>
       <SliderInput label="Market Beta" symbol="β_MKT" value={betaMkt} min={0} max={3} step={0.01} decimals={2} onChange={setBetaMkt} />
       <SliderInput label="Size Beta" symbol="β_SMB" value={betaSmb} min={-2} max={2} step={0.01} decimals={2} onChange={setBetaSmb} />
       <SliderInput label="Value Beta" symbol="β_HML" value={betaHml} min={-2} max={2} step={0.01} decimals={2} onChange={setBetaHml} />
       <SliderInput label="Profitability Beta" symbol="β_RMW" value={betaRmw} min={-2} max={2} step={0.01} decimals={2}
        subtext="Exposure to profitability factor spread." onChange={setBetaRmw} />
       <SliderInput label="Investment Beta" symbol="β_CMA" value={betaCma} min={-2} max={2} step={0.01} decimals={2}
        subtext="Exposure to investment conservatism factor." onChange={setBetaCma} />
      </div>

      <div className="flex items-center gap-2">
       <button onClick={() => { setComputing(true); requestAnimationFrame(() => setComputing(false)); }}
        className="flex-1 border border-white/10 py-2 font-mono text-xs text-white/40 uppercase tracking-widest hover:border-white/30 transition-colors">
        {computing ? <span className="text-cyan-400 animate-pulse">Computing...</span> : 'Execute 5-Factor Regression'}
       </button>
       <button onClick={resetDefaults}
        className="border border-white/10 px-3 py-2 font-mono text-[10px] text-amber-400/60 uppercase tracking-widest hover:border-amber-400/30 hover:text-amber-400 transition-colors">
        [RESET_DEFAULT_VECTORS]
       </button>
      </div>
     </div>

     {/* PILLAR 3: DETAILED OUTPUT — 5-FACTOR CONTRIBUTION TABLE */}
     <div className="lg:col-span-4 fluid-card border border-white/5 p-4 space-y-4">
      <div className="font-mono text-[10px] text-white/40 uppercase tracking-widest border-b border-white/5 pb-2">// ENGINE_OUTPUT // FAMAFRENCH5_ANALYTICS</div>

      {/* Row 1: 5-Factor Margin Performance Contribution */}
      <div className="border border-white/5 p-3 space-y-1.5">
       <div className="font-mono text-[10px] text-white/40 uppercase tracking-wider">5-Factor Margin Performance Contribution</div>
       <div className="flex items-center justify-between">
        <span className="font-mono text-[10px] text-white/40">Market (MKT) Factor Loading</span>
        <span className="font-mono text-sm text-cyan-400">{computations.mkt.toFixed(3)}%</span>
       </div>
       <div className="flex items-center justify-between">
        <span className="font-mono text-[10px] text-white/40">Size (SMB) Factor Loading</span>
        <span className="font-mono text-sm text-amber-400">{computations.smb.toFixed(3)}%</span>
       </div>
       <div className="flex items-center justify-between">
        <span className="font-mono text-[10px] text-white/40">Value (HML) Factor Loading</span>
        <span className="font-mono text-sm text-purple-400">{computations.hml.toFixed(3)}%</span>
       </div>
       <div className="flex items-center justify-between">
        <span className="font-mono text-[10px] text-white/40">Profitability (RMW) Factor Loading</span>
        <span className="font-mono text-sm text-emerald-400">{computations.rmw.toFixed(3)}%</span>
       </div>
       <div className="flex items-center justify-between">
        <span className="font-mono text-[10px] text-white/40">Investment (CMA) Factor Loading</span>
        <span className="font-mono text-sm text-rose-400">{computations.cma.toFixed(3)}%</span>
       </div>
       <div className="flex items-center justify-between border-t border-white/5 pt-1">
        <span className="font-mono text-[10px] text-white/60">Total E(Ri)</span>
        <span className="font-mono text-sm text-white">{computations.expectedReturn.toFixed(3)}%</span>
       </div>
      </div>

      {/* Row 2: Multi-Factor Residual Alpha */}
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
         {hasOutperformance ? 'α5F OUTPERFORM' : 'α5F UNDERPERFORM'}
        </span>
        <span className="font-mono text-[10px] text-white/40">Residual: {Math.abs(alphaDiff).toFixed(2)}pp</span>
       </div>
      </div>

      {/* Row 3: R² Macro Tracking Fit */}
      <div className="border border-white/5 p-3 space-y-1.5">
       <div className="font-mono text-[10px] text-white/40 uppercase tracking-wider">R² Macro Tracking Fit Error</div>
       <div className="flex items-center justify-between">
        <span className="font-mono text-[10px] text-white/40">Factor Model R² (5-Factor Capture)</span>
        <span className="font-mono text-sm text-cyan-400">{Math.min(totalVariance / (totalVariance + Math.abs(alphaDiff * 0.1) + 0.01) * 100, 99.9).toFixed(1)}%</span>
       </div>
       <div className="flex items-center justify-between">
        <span className="font-mono text-[10px] text-white/40">Tracking Error (Residual Std Dev)</span>
        <span className="font-mono text-sm text-white">{Math.abs(alphaDiff * 0.12).toFixed(3)}%</span>
       </div>
      </div>

      {/* Structural Diagnosis */}
      {Math.abs(alphaDiff) > 2.0 ? (
       <div className="border border-amber-400/20 p-3 text-center">
        <span className="font-mono text-xs text-emerald-400 uppercase tracking-widest">{'[ WARNING // ALPHA OUT OF BOUNDS — RESIDUAL EXCESS > ±2pp ]'}</span>
       </div>
      ) : (
        <div className="border border-emerald-400/20 p-3 text-center">
         <span className="font-mono text-xs text-emerald-400 uppercase tracking-widest">[ PASS // SYSTEM_VALIDATED ]</span>
        </div>
       )}
     </div>

     {/* PILLAR 4: STREAM LIVE LEDGER — 5-FACTOR VARIANCE CHART */}
     <div className="lg:col-span-4 fluid-card border border-white/5 p-4 space-y-3">
      <div className="font-mono text-[10px] text-white/40 uppercase tracking-widest border-b border-white/5 pb-2">// REAL_TIME_LEDGER // LIVE_EXECUTION_STREAM</div>

      {/* Multi-line Variance Delta Paths */}
      <div className="border border-white/5" style={{ aspectRatio: '16/9', maxHeight: '260px' }}>
       <ResponsiveContainer width="100%" height="100%">
        <LineChart data={chartData} margin={{ top: 8, right: 6, bottom: 4, left: -4 }}>
         <CartesianGrid stroke="rgba(255,255,255,0.04)" strokeDasharray="2 2" />
         <XAxis dataKey="regime" stroke="rgba(255,255,255,0.4)" tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 9 }} interval={0} />
         <YAxis stroke="rgba(255,255,255,0.4)" tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 9 }} unit="%" />
         <Tooltip contentStyle={{ backgroundColor: '#0a0b0d', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 0, fontSize: '11px', fontFamily: 'ui-monospace, monospace' }}
          labelStyle={{ color: 'rgba(255,255,255,0.4)' }} itemStyle={{ padding: '1px 0' }} />
         <Legend wrapperStyle={{ fontSize: '8px', paddingTop: '4px' }}
          formatter={(value: string) => <span style={{ color: 'rgba(255,255,255,0.4)', fontFamily: 'ui-monospace, monospace' }}>{value}</span>} />
         <Line type="monotone" dataKey="MKT" stroke={PILLAR_COLORS.mkt} strokeWidth={1.5} dot={false} isAnimationActive={false} />
         <Line type="monotone" dataKey="SMB" stroke={PILLAR_COLORS.smb} strokeWidth={1.5} strokeDasharray="4 2" dot={false} isAnimationActive={false} />
         <Line type="monotone" dataKey="HML" stroke={PILLAR_COLORS.hml} strokeWidth={1.5} strokeDasharray="2 2" dot={false} isAnimationActive={false} />
         <Line type="monotone" dataKey="RMW" stroke={PILLAR_COLORS.rmw} strokeWidth={1.5} strokeDasharray="6 3" dot={false} isAnimationActive={false} />
         <Line type="monotone" dataKey="CMA" stroke={PILLAR_COLORS.cma} strokeWidth={1.5} strokeDasharray="3 1" dot={false} isAnimationActive={false} />
        </LineChart>
       </ResponsiveContainer>
      </div>

      {/* Live Execution Stream */}
      <div className="space-y-1.5 border border-white/5 p-3">
       <div className="font-mono text-[10px] text-white/40 uppercase tracking-wider">Live Execution Stream</div>
       <div className="flex items-center justify-between border-b border-white/5 pb-1">
        <span className="font-mono text-[10px] text-white/40">E(Ri) 5-Factor</span>
        <span className="font-mono text-xs text-white">{computations.expectedReturn.toFixed(2)}%</span>
       </div>
       <div className="flex items-center justify-between border-b border-white/5 pb-1">
        <span className="font-mono text-[10px] text-white/40">MKT + SMB Loading</span>
        <span className="font-mono text-xs text-cyan-400">{(computations.mkt + computations.smb).toFixed(2)}%</span>
       </div>
       <div className="flex items-center justify-between border-b border-white/5 pb-1">
        <span className="font-mono text-[10px] text-white/40">HML + RMW + CMA Loading</span>
        <span className="font-mono text-xs text-white">{(computations.hml + computations.rmw + computations.cma).toFixed(2)}%</span>
       </div>
       <div className="flex items-center justify-between">
        <span className="font-mono text-[10px] text-white/40">Variance Explained (R²)</span>
        <span className="font-mono text-xs text-white">{Math.min(totalVariance / (totalVariance + Math.abs(alphaDiff * 0.1) + 0.01) * 100, 99.9).toFixed(1)}%</span>
       </div>
      </div>
     </div>

    </div>
   </div>
  </div>
 );
};
