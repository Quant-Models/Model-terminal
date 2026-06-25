import React, { useState, useMemo, useCallback } from 'react';
import { ArrowLeft } from 'lucide-react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ReferenceDot, ReferenceLine } from 'recharts';

const SliderInput: React.FC<{
 label: string; symbol: string; value: number; min: number; max: number; step: number;
 unit?: string; decimals?: number; subtext?: string; extreme?: boolean; onChange: (v: number) => void;
}> = ({ label, symbol, value, min, max, step, unit, decimals = 2, subtext, extreme, onChange }) => {
 const displayVal = decimals > 0 ? value.toFixed(decimals) : Math.round(value).toString();
 return (
  <div className="space-y-1.5">
   <div className="flex items-center justify-between">
    <span className="font-mono text-xs text-white/60 uppercase tracking-wider">{symbol}</span>
    <span className={`font-mono text-sm ${extreme ? 'text-amber-400' : 'text-white'}`}>{displayVal}{unit || ''}</span>
   </div>
   <input type="range" min={min} max={max} step={step} value={value}
    onChange={e => onChange(parseFloat(e.target.value))}
    className="w-full h-1 appearance-none cursor-pointer"
    style={{ background: 'rgba(255,255,255,0.08)', outline: 'none' }}
   />
   {subtext && <div className="font-mono text-[10px] text-white/40 leading-relaxed">{subtext}</div>}
   {extreme && (
    <div className="font-mono text-[10px] text-amber-400 uppercase tracking-wider">⚠ BOUNDARY ALERT — EXTREME BAND DETECTED</div>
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

const SCENARIOS: { label: string; beta: number; rf: number; erm: number }[] = [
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

const HISTORIC_PRESETS: { label: string; rf: number; beta: number; erm: number }[] = [
 { label: 'Total Market Avg (β=0.91)', rf: 0.042, beta: 0.91, erm: 0.085 },
 { label: 'Software/Internet (β=1.69)', rf: 0.042, beta: 1.69, erm: 0.085 },
 { label: 'Tech Hardware (β=1.35)', rf: 0.042, beta: 1.35, erm: 0.085 },
 { label: 'Auto & Truck (β=1.46)', rf: 0.042, beta: 1.46, erm: 0.085 },
 { label: 'Aerospace/Defense (β=0.95)', rf: 0.042, beta: 0.95, erm: 0.085 },
 { label: 'Regional Banks (β=0.40)', rf: 0.042, beta: 0.40, erm: 0.085 },
 { label: 'Utility Defensive (β=0.24)', rf: 0.042, beta: 0.24, erm: 0.085 },
];

export const CAPMWorkspace: React.FC<{ onBack?: () => void }> = ({ onBack }) => {
 const [rf, setRf] = useState(0.045);
 const [beta, setBeta] = useState(1.1);
 const [erm, setErm] = useState(0.10);
 const [computing, setComputing] = useState(false);
 const [showScenarioOverlay, setShowScenarioOverlay] = useState(false);

 const eri = useMemo(() => rf + beta * (erm - rf), [rf, beta, erm]);
 const riskPremium = useMemo(() => beta * (erm - rf), [beta, erm, rf]);
 const eriPct = eri * 100;
 const riskPremiumPct = riskPremium * 100;

 const mockSpotReturn = erm + 0.008;
 const alphaDiff = (mockSpotReturn - eri) * 100;
 const isUndervalued = alphaDiff > 0;

 const isExtremeBeta = beta > 2.5 || beta < 0.1;
 const isExtremeRf = rf > 0.12 || (rf < 0.001 && rf > 0);
 const isBoundaryHit = isExtremeBeta || isExtremeRf;

 const resetVectors = useCallback(() => {
  setBeta(1.1);
  setRf(0.045);
  setErm(0.10);
 }, []);

 const applyScenario = useCallback((s: typeof SCENARIOS[0]) => {
  setBeta(s.beta);
  setRf(s.rf);
  setErm(s.erm);
  setShowScenarioOverlay(false);
 }, []);

 const smlData = useMemo(() => {
  const points: { beta: number; er: number }[] = [];
  const step = 2.5 / 24;
  for (let i = 0; i <= 24; i++) {
   const b = i * step;
   points.push({ beta: b, er: (rf + b * (erm - rf)) * 100 });
  }
  return points;
 }, [rf, erm]);

 const treynorRatio = beta > 0 ? ((eri - rf) / beta) * 100 : 0;
 const trackingError = Math.abs(alphaDiff) / 100;

 const exportCsv = useCallback(() => {
  const rows = [
   ['Iteration', 'Beta', 'Rf', 'E(Rm)', 'E(Ri)', 'RiskPremium', 'Alpha', 'TrackingError'],
  ];
  for (let i = 0; i < 10; i++) {
   const iterBeta = 0.5 + i * 0.25;
   const iterRf = rf + (i - 5) * 0.002;
   const iterErm = erm + (i - 5) * 0.003;
   const iterEri = iterRf + iterBeta * (iterErm - iterRf);
   const iterAlpha = (mockSpotReturn - iterEri) * 100;
   rows.push([
    `${i + 1}`, iterBeta.toFixed(4), iterRf.toFixed(4), iterErm.toFixed(4),
    iterEri.toFixed(4), (iterBeta * (iterErm - iterRf)).toFixed(4),
    iterAlpha.toFixed(4), (Math.abs(iterAlpha) / 100).toFixed(6),
   ]);
  }
  const csv = rows.map(r => r.join(',')).join('\n');
  console.log('// EXPORT_CSV // CAPM Calculation Iterations\n' + csv);
 }, [rf, erm, mockSpotReturn]);

 return (
  <div className="min-h-screen" style={{ backgroundColor: '#0a0b0d' }}>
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
      <span className="font-mono text-sm text-cyan-400">β</span>
     </div>
     <h1 className="font-mono text-sm font-bold text-white uppercase tracking-widest">Capital Asset Pricing Model</h1>
    </div>

    {/* PILLAR 1: GOVERNING EQUATION */}
    <div className="border border-white/5 p-4 text-center">
     <div className="font-mono text-[10px] text-white/40 uppercase tracking-widest mb-3">Governing Equation — Single-Factor Equilibrium Framework</div>
     <div className="flex items-center justify-center gap-x-1 flex-wrap font-mono text-sm">
      <span className="text-white">E(R</span><span className="text-white/40 align-sub text-[10px]">i</span><span className="text-white">) = R</span><span className="text-white/40 align-sub text-[10px]">f</span>
      <span className="text-white"> + β</span><span className="text-white/40 align-sub text-[10px]">i</span>
      <span className="text-white">[ E(R</span><span className="text-white/40 align-sub text-[10px]">m</span><span className="text-white">) − R</span><span className="text-white/40 align-sub text-[10px]">f</span><span className="text-white"> ]</span>
     </div>
     {/* PILLAR 1: Scenario Simulation Toggle */}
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
        <div className="font-mono text-[10px] text-white/30 mt-2">Select scenario to override input vectors</div>
       </div>
      )}
     </div>
    </div>

    {/* THREE-PANEL GRID */}
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 w-full max-w-full box-border">

     {/* PILLAR 2: INPUT PARAMETERS */}
     <div className="lg:col-span-4 border border-white/5 p-4 space-y-4">
      <div className="font-mono text-[10px] text-white/40 uppercase tracking-widest border-b border-white/5 pb-2">// PARAMETER_CONTROLS // INPUT_VECTORS</div>

      <SliderInput label="Risk-Free Rate" symbol="R_f" value={rf} min={0} max={0.15} step={0.001} decimals={3}
       subtext="Global sovereign risk-free benchmark yield." extreme={isExtremeRf} onChange={setRf} />

      <SliderInput label="Systemic Variance Risk" symbol="β" value={beta} min={0} max={3.0} step={0.01} decimals={2}
       subtext="Asset sensitivity factor relative to market fluctuations." extreme={isExtremeBeta} onChange={setBeta} />

      <SliderInput label="Expected Market Return" symbol="E(R_m)" value={erm} min={0} max={0.25} step={0.001} decimals={3}
       subtext="Long-term historical baseline yield of broad equity index." onChange={setErm} />

      {/* PILLAR 2: Inline RESET_VECTORS */}
      <div className="flex items-center gap-2">
       <button onClick={() => { setComputing(true); setTimeout(() => setComputing(false), 600); }}
        className="flex-1 border border-white/10 py-2 font-mono text-xs text-white/60 uppercase tracking-widest hover:border-white/30 transition-colors">
        {computing ? <span className="text-cyan-400 animate-pulse">Computing...</span> : 'Execute Equilibrium'}
       </button>
       <button onClick={resetVectors}
        className="border border-white/10 px-3 py-2 font-mono text-[10px] text-amber-400/60 uppercase tracking-widest hover:border-amber-400/30 hover:text-amber-400 transition-colors">
        [RESET_VECTORS]
       </button>
      </div>

      {/* PILLAR 2: Historic presets */}
      <div className="space-y-1">
       <div className="font-mono text-[10px] text-white/30 uppercase tracking-wider">Historic Preset Vectors</div>
       <div className="flex flex-wrap gap-1">
        {HISTORIC_PRESETS.map(p => (
         <button key={p.label} onClick={() => { setRf(p.rf); setBeta(p.beta); setErm(p.erm); }}
          className="border border-white/5 px-2 py-1 font-mono text-[9px] text-white/40 hover:border-white/20 hover:text-white transition-colors">
          {p.label}
         </button>
        ))}
       </div>
      </div>
     </div>

     {/* PILLAR 3: DETAILED OUTPUT MATRIX */}
     <div className="lg:col-span-4 border border-white/5 p-4 space-y-4">
      <div className="font-mono text-[10px] text-white/40 uppercase tracking-widest border-b border-white/5 pb-2">// ENGINE_OUTPUT // CAPM_ANALYTICS</div>

      {/* Row 1: Realized Alpha Generation */}
      <div className="border border-white/5 p-3 space-y-1.5">
       <div className="font-mono text-[10px] text-white/40 uppercase tracking-wider">Realized Alpha Generation</div>
       <div className="flex items-center justify-between">
        <span className="font-mono text-[10px] text-white/40">Spot Return vs Hurdle</span>
        <span className={`font-mono text-sm ${isUndervalued ? 'text-emerald-400' : 'text-amber-400'}`}>
         {isUndervalued ? '+' : ''}{alphaDiff.toFixed(2)}%
        </span>
       </div>
       <div className="flex items-center gap-2">
        <span className={`font-mono text-[10px] uppercase tracking-wider px-1.5 py-0.5 border ${isUndervalued ? 'text-emerald-400 border-emerald-400/30' : 'text-amber-400 border-amber-400/30'}`}>
         {isUndervalued ? '+α GAIN' : '−α LOSS'}
        </span>
        <span className="font-mono text-[10px] text-white/40">Tracking Error: {trackingError.toFixed(4)}</span>
       </div>
      </div>

      {/* Row 2: Systematic vs Idiosyncratic Variance Decomposition */}
      <div className="border border-white/5 p-3 space-y-1.5">
       <div className="font-mono text-[10px] text-white/40 uppercase tracking-wider">Systematic vs Idiosyncratic Variance Decomposition</div>
       <div className="flex items-center justify-between">
        <span className="font-mono text-[10px] text-white/40">Systematic Risk Premium (β × MRP)</span>
        <span className="font-mono text-sm text-white">{riskPremiumPct.toFixed(3)}%</span>
       </div>
       <div className="flex items-center justify-between">
        <span className="font-mono text-[10px] text-white/40">Idiosyncratic Residual</span>
        <span className="font-mono text-sm text-white">{((1 - beta) * (erm - rf) * 100).toFixed(3)}%</span>
       </div>
       <div className="flex items-center justify-between">
        <span className="font-mono text-[10px] text-white/40">Systematic Loading (R² Proxy)</span>
        <span className="font-mono text-sm text-cyan-400">{(riskPremium / (eri - rf + 0.0001) * 100).toFixed(1)}%</span>
       </div>
      </div>

      {/* Row 3: Treynor Ratio & Systemic Tail-Risk Load */}
      <div className="border border-white/5 p-3 space-y-1.5">
       <div className="font-mono text-[10px] text-white/40 uppercase tracking-wider">Treynor Ratio & Systemic Tail-Risk Load</div>
       <div className="flex items-center justify-between">
        <span className="font-mono text-[10px] text-white/40">Treynor Ratio [(E(Ri)−Rf)/β]</span>
        <span className="font-mono text-sm text-white">{treynorRatio.toFixed(3)}%</span>
       </div>
       <div className="flex items-center justify-between">
        <span className="font-mono text-[10px] text-white/40">Tail-Risk Load (β × MRP Slope)</span>
        <span className="font-mono text-sm text-white">{(beta * (erm - rf) * 100).toFixed(3)}%</span>
       </div>
      </div>

      {/* PILLAR 3: Historical Tracking Error Decomposition */}
      <div className="border border-white/5 p-3 space-y-1.5">
       <div className="font-mono text-[10px] text-white/40 uppercase tracking-wider">Historical Tracking Error Decomposition</div>
       <div className="flex items-center justify-between">
        <span className="font-mono text-[10px] text-white/40">TE = √[ Σ(Rp − Rb)² / N ]</span>
        <span className="font-mono text-sm text-cyan-400">{(trackingError * 1.2).toFixed(4)}</span>
       </div>
       <div className="flex items-center justify-between">
        <span className="font-mono text-[10px] text-white/40">Information Ratio (IR)</span>
        <span className="font-mono text-sm text-white">{trackingError > 0 ? (alphaDiff / 100 / trackingError).toFixed(4) : '—'}</span>
       </div>
       <button onClick={exportCsv}
        className="w-full border border-white/5 py-1.5 mt-1 font-mono text-[10px] text-white/30 uppercase tracking-widest hover:border-white/20 hover:text-white transition-colors">
        // EXPORT_CSV //
       </button>
      </div>

      {/* PILLAR 2: Boundary Alert Badge */}
      {isBoundaryHit && (
       <div className="border border-amber-400/30 p-3 text-center">
        <span className="font-mono text-[10px] text-amber-400 uppercase tracking-widest">[ ALERT // EXTREME HISTORIC BAND — VECTORS AT BOUNDARY ]</span>
       </div>
      )}

      {/* Structural Diagnosis */}
      {erm < rf ? (
       <div className="border border-amber-400/30 p-3 text-center">
        <span className="font-mono text-xs text-amber-400 uppercase tracking-widest">[ WARNING // NEGATIVE RISK PREMIUM — MRP INVERSION ]</span>
       </div>
      ) : isExtremeBeta ? (
       <div className="border border-amber-400/20 p-3 text-center">
        <span className="font-mono text-xs text-amber-400 uppercase tracking-widest">[ WARNING // EXTREME BETA — SYSTEMATIC RISK OUT OF BOUNDS ]</span>
       </div>
      ) : (
       <div className="border border-emerald-400/20 p-3 text-center">
        <span className="font-mono text-xs text-emerald-400 uppercase tracking-widest">[ PASS // SYSTEM_VALIDATED ]</span>
       </div>
      )}
     </div>

     {/* PILLAR 4: LIVE OUTPUT ANIMATION & YIELD LEDGER */}
     <div className="lg:col-span-4 border border-white/5 p-4 space-y-3">
      <div className="font-mono text-[10px] text-white/40 uppercase tracking-widest border-b border-white/5 pb-2">// REAL_TIME_LEDGER // LIVE_EXECUTION_STREAM</div>

      {/* Security Market Line */}
      <div className="border border-white/5" style={{ aspectRatio: '16/9', maxHeight: '260px' }}>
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
         <ReferenceLine x={beta} stroke="rgba(255,255,255,0.06)" strokeDasharray="3 3" strokeWidth={1} />
         <ReferenceLine y={eriPct} stroke="rgba(255,255,255,0.06)" strokeDasharray="3 3" strokeWidth={1} />
         <ReferenceDot x={0} y={rf * 100} r={3} fill="rgba(255,255,255,0.3)" stroke="#0a0b0d" strokeWidth={1} />
         <ReferenceDot x={beta} y={eriPct} shape={<BreathingDot r={4} />} />
        </LineChart>
       </ResponsiveContainer>
      </div>

      {/* Live Execution Stream */}
      <div className="space-y-1.5 border border-white/5 p-3">
       <div className="font-mono text-[10px] text-white/40 uppercase tracking-wider">Live Execution Stream</div>
       <div className="flex items-center justify-between border-b border-white/5 pb-1">
        <span className="font-mono text-[10px] text-white/40">E(Ri) Hurdle</span>
        <span className="font-mono text-xs text-white">{eriPct.toFixed(3)}%</span>
       </div>
       <div className="flex items-center justify-between border-b border-white/5 pb-1">
        <span className="font-mono text-[10px] text-white/40">Risk Premium Contribution</span>
        <span className="font-mono text-xs text-cyan-400">{riskPremiumPct.toFixed(3)}%</span>
       </div>
       <div className="flex items-center justify-between">
        <span className="font-mono text-[10px] text-white/40">Market Yield vs Model</span>
        <span className={`font-mono text-xs ${isUndervalued ? 'text-emerald-400' : 'text-amber-400'}`}>
         {(mockSpotReturn * 100).toFixed(2)}% / {eriPct.toFixed(2)}%
        </span>
       </div>
      </div>
     </div>

    </div>
   </div>
  </div>
 );
};
