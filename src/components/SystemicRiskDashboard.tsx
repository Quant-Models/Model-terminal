import React, { useState, useMemo, useRef, useEffect, useCallback } from 'react';
import { ArrowLeft, Shield, AlertTriangle, Activity, TrendingUp, BarChart3, Zap, Gauge, Network, DollarSign } from 'lucide-react';
import { BlockMath } from './math/MathRenderer';

const { exp, log, sqrt, abs, max, min, PI, pow, floor, round, sin: sFn } = Math;

function prng(seed: number): number {
 const x = sFn(seed * 9301 + 49297) * 233280;
 return x - floor(x);
}

// ── Composite Systemic Risk Computation ──────────────────────────────────────

interface SystemicSnapshot {
 timestamp: string;
 sriskTotal: number;
 avgDeltaCoVaR: number;
 cascadePct: number;
 climateVaR: number;
 compositeIndex: number;
 regime: 'NORMAL' | 'ELEVATED' | 'HIGH' | 'CRITICAL';
}

function generateHistoricalTimeline(n: number): SystemicSnapshot[] {
 const snapshots: SystemicSnapshot[] = [];
 let prevComposite = 0.15;

 const regimes: SystemicSnapshot['regime'][] = ['NORMAL', 'ELEVATED', 'HIGH', 'CRITICAL'];
 const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

 for (let i = 0; i < n; i++) {
  const year = 2020 + floor(i / 12);
  const month = months[i % 12];

  // Mean-reverting composite with occasional shocks
  const shock = (prng(i * 7 + 3) > 0.92) ? 0.3 * prng(i * 13 + 5) : 0;
  const drift = 0.02 * (0.15 - prevComposite);
  const noise = 0.03 * (prng(i * 17 + 11) - 0.5);
  const composite = max(0, min(1, prevComposite + drift + noise + shock));

  const sriskTotal = composite * 8000 + prng(i * 23 + 7) * 500;
  const avgDeltaCoVaR = -(composite * 0.12 + prng(i * 31 + 3) * 0.02);
  const cascadePct = composite * 0.6 + prng(i * 37 + 9) * 0.1;
  const climateVaR = composite * 0.25 + prng(i * 41 + 13) * 0.05;

  const regimeIdx = composite < 0.25 ? 0 : composite < 0.50 ? 1 : composite < 0.75 ? 2 : 3;

  snapshots.push({
   timestamp: `${month} ${year}`,
   sriskTotal,
   avgDeltaCoVaR,
   cascadePct,
   climateVaR,
   compositeIndex: composite,
   regime: regimes[regimeIdx],
  });

  prevComposite = composite;
 }

 return snapshots;
}

// ── Canvas: Composite Index Timeline ─────────────────────────────────────────

const CompositeTimelineCanvas: React.FC<{
 snapshots: SystemicSnapshot[];
 animFrame: number;
}> = ({ snapshots, animFrame }) => {
 const canvasRef = useRef<HTMLCanvasElement>(null);

 const draw = useCallback(() => {
  const canvas = canvasRef.current;
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const W = canvas.width, H = canvas.height;
  const pad = { t: 16, b: 28, l: 48, r: 14 };
  const pw = W - pad.l - pad.r, ph = H - pad.t - pad.b;

  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = '#0a0b0d';
  ctx.fillRect(0, 0, W, H);

  if (snapshots.length === 0) return;

  const toX = (i: number) => pad.l + (i / (snapshots.length - 1)) * pw;
  const toY = (v: number) => pad.t + ph - v * ph;

  // Grid
  ctx.strokeStyle = 'rgba(255,255,255,0.04)';
  ctx.lineWidth = 0.5;
  for (let i = 0; i <= 4; i++) {
   const y = pad.t + (i / 4) * ph;
   ctx.beginPath(); ctx.moveTo(pad.l, y); ctx.lineTo(pad.l + pw, y); ctx.stroke();
  }

  // Regime zones
  const regimeColors: Record<string, string> = {
   NORMAL: 'rgba(16,185,129,0.03)',
   ELEVATED: 'rgba(245,158,11,0.03)',
   HIGH: 'rgba(245,158,11,0.06)',
   CRITICAL: 'rgba(244,63,94,0.06)',
  };
  for (let i = 0; i < snapshots.length - 1; i++) {
   const x1 = toX(i), x2 = toX(i + 1);
   const y1 = toY(snapshots[i].compositeIndex);
   ctx.fillStyle = regimeColors[snapshots[i].regime];
   ctx.fillRect(x1, y1, x2 - x1, pad.t + ph - y1);
  }

  // Line
  const pulse = 0.5 + 0.5 * sFn(animFrame * 0.03);
  ctx.strokeStyle = `rgba(6,182,212,${0.5 + 0.3 * pulse})`;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (let i = 0; i < snapshots.length; i++) {
   const x = toX(i), y = toY(snapshots[i].compositeIndex);
   i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
  }
  ctx.stroke();

  // Fill under curve
  ctx.fillStyle = 'rgba(6,182,212,0.06)';
  ctx.beginPath();
  ctx.moveTo(toX(0), pad.t + ph);
  for (let i = 0; i < snapshots.length; i++) {
   ctx.lineTo(toX(i), toY(snapshots[i].compositeIndex));
  }
  ctx.lineTo(toX(snapshots.length - 1), pad.t + ph);
  ctx.closePath();
  ctx.fill();

  // Dots at regime changes
  for (let i = 1; i < snapshots.length; i++) {
   if (snapshots[i].regime !== snapshots[i - 1].regime) {
    const x = toX(i), y = toY(snapshots[i].compositeIndex);
    ctx.beginPath();
    ctx.arc(x, y, 3, 0, 2 * PI);
    const color = snapshots[i].regime === 'CRITICAL' ? 'rgba(244,63,94,0.8)' :
      snapshots[i].regime === 'HIGH' ? 'rgba(245,158,11,0.8)' :
      snapshots[i].regime === 'ELEVATED' ? 'rgba(245,158,11,0.6)' : 'rgba(16,185,129,0.6)';
    ctx.fillStyle = color;
    ctx.fill();
   }
  }

  // Axes labels
  ctx.fillStyle = 'rgba(255,255,255,0.1)';
  ctx.font = '6px monospace';
  ctx.textAlign = 'right';
  for (let i = 0; i <= 4; i++) {
   const v = (i / 4);
   ctx.fillText(v.toFixed(2), pad.l - 4, pad.t + ph - (i / 4) * ph + 3);
  }

  ctx.textAlign = 'center';
  const labelStep = max(1, floor(snapshots.length / 8));
  for (let i = 0; i < snapshots.length; i += labelStep) {
   ctx.fillText(snapshots[i].timestamp, toX(i), H - 4);
  }

  // Title
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.font = '7px monospace';
  ctx.textAlign = 'left';
  ctx.fillText('Composite Systemic Risk Index · Green=Normal · Amber=Elevated · Red=Critical', pad.l + 4, pad.t + 8);

  // Threshold lines
  const thresholds = [0.25, 0.50, 0.75];
  const thresholdLabels = ['ELEVATED', 'HIGH', 'CRITICAL'];
  const thresholdColors = ['rgba(245,158,11,0.15)', 'rgba(245,158,11,0.25)', 'rgba(244,63,94,0.25)'];
  for (let i = 0; i < 3; i++) {
   const y = toY(thresholds[i]);
   ctx.strokeStyle = thresholdColors[i];
   ctx.lineWidth = 0.5;
   ctx.setLineDash([3, 3]);
   ctx.beginPath(); ctx.moveTo(pad.l, y); ctx.lineTo(pad.l + pw, y); ctx.stroke();
   ctx.setLineDash([]);
   ctx.fillStyle = thresholdColors[i];
   ctx.font = '5px monospace';
   ctx.textAlign = 'right';
   ctx.fillText(thresholdLabels[i], pad.l + pw, y - 2);
  }
 }, [snapshots, animFrame]);

 useEffect(() => {
  const canvas = canvasRef.current;
  if (canvas) {
   canvas.width = canvas.clientWidth * window.devicePixelRatio;
   canvas.height = canvas.clientHeight * window.devicePixelRatio;
   const ctx = canvas.getContext('2d');
   if (ctx) ctx.scale(window.devicePixelRatio, window.devicePixelRatio);
  }
 }, []);
 useEffect(() => { draw(); }, [draw, animFrame]);
 return <canvas ref={canvasRef} className="w-full h-full rounded-none" style={{ background: '#0a0b0d' }} />;
};

// ── Canvas: Risk Contribution Bar ────────────────────────────────────────────

const RiskContributionCanvas: React.FC<{
 snapshot: SystemicSnapshot;
 animFrame: number;
}> = ({ snapshot, animFrame }) => {
 const canvasRef = useRef<HTMLCanvasElement>(null);

 const draw = useCallback(() => {
  const canvas = canvasRef.current;
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const W = canvas.width, H = canvas.height;
  const pad = { t: 14, b: 14, l: 70, r: 14 };
  const pw = W - pad.l - pad.r, ph = H - pad.t - pad.b;

  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = '#0a0b0d';
  ctx.fillRect(0, 0, W, H);

  const components = [
   { label: 'SRISK', value: 0.35 * min(1, snapshot.sriskTotal / 50000), color: 'rgba(244,63,94,0.7)' },
   { label: 'CoVaR', value: 0.25 * min(1, Math.abs(snapshot.avgDeltaCoVaR) / 0.15), color: 'rgba(139,92,246,0.7)' },
   { label: 'Contagion', value: 0.25 * snapshot.cascadePct, color: 'rgba(245,158,11,0.7)' },
   { label: 'Climate', value: 0.15 * min(1, snapshot.climateVaR / 0.30), color: 'rgba(6,182,212,0.7)' },
  ];

  const total = components.reduce((s, c) => s + c.value, 0);
  const barH = min(18, ph / components.length - 4);
  const pulse = 0.5 + 0.5 * sFn(animFrame * 0.04);

  components.forEach((c, i) => {
   const y = pad.t + i * (barH + 8);
   const barW = total > 0 ? (c.value / total) * pw : 0;

   ctx.fillStyle = 'rgba(255,255,255,0.04)';
   ctx.fillRect(pad.l, y, pw, barH);

   ctx.fillStyle = c.color;
   ctx.globalAlpha = 0.6 + 0.4 * pulse;
   ctx.fillRect(pad.l, y, barW, barH);
   ctx.globalAlpha = 1;

   ctx.fillStyle = 'rgba(255,255,255,0.5)';
   ctx.font = '6px monospace';
   ctx.textAlign = 'right';
   ctx.fillText(c.label, pad.l - 4, y + barH / 2 + 2);

   ctx.textAlign = 'left';
   ctx.fillStyle = 'rgba(255,255,255,0.3)';
   ctx.fillText(total > 0 ? ((c.value / total) * 100).toFixed(1) + '%' : '0%', pad.l + barW + 4, y + barH / 2 + 2);
  });

  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  ctx.font = '6px monospace';
  ctx.textAlign = 'left';
  ctx.fillText('Risk Contribution Decomposition', pad.l, pad.t - 4);
 }, [snapshot, animFrame]);

 useEffect(() => {
  const canvas = canvasRef.current;
  if (canvas) {
   canvas.width = canvas.clientWidth * window.devicePixelRatio;
   canvas.height = canvas.clientHeight * window.devicePixelRatio;
   const ctx = canvas.getContext('2d');
   if (ctx) ctx.scale(window.devicePixelRatio, window.devicePixelRatio);
  }
 }, []);
 useEffect(() => { draw(); }, [draw, animFrame]);
 return <canvas ref={canvasRef} className="w-full h-full rounded-none" style={{ background: '#0a0b0d' }} />;
};

// ── SliderInput (standard) ──────────────────────────────────────────────────

const SliderInput: React.FC<{
 label: string; symbol: string; value: number; min: number; max: number; step: number;
 unit?: string; decimals?: number; subtext?: string; onChange: (v: number) => void;
}> = ({ label, symbol, value, min, max, step, unit, decimals = 2, subtext, onChange }) => {
 const displayVal = decimals > 0 ? value.toFixed(decimals) : Math.round(value).toString();
 return (
  <div className="space-y-1.5">
   <div className="flex items-center justify-between">
    <span className="font-mono text-xs text-white/60 uppercase tracking-wider">{symbol}</span>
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

// ── MetricBlock ──────────────────────────────────────────────────────────────

const MetricBlock: React.FC<{ label: string; value: string; color?: string; sub?: string }> = ({ label, value, color = '#22d3ee', sub }) => (
 <div className="border border-white/5 p-3 text-center">
  <p className="text-[10px] text-white/40 font-mono uppercase tracking-wider mb-1">{label}</p>
  <p className="text-sm font-bold font-mono tracking-tight" style={{ color }}>
   {value}
  </p>
  {sub && <p className="text-[9px] text-white/40 font-mono mt-0.5">{sub}</p>}
 </div>
);

// ── Main Dashboard Component ─────────────────────────────────────────────────

export const SystemicRiskDashboard: React.FC<{ onBack?: () => void }> = ({ onBack }) => {
 const [lookback, setLookback] = useState(36);
 const [sriskWeight, setSriskWeight] = useState(0.35);
 const [covarWeight, setCovarWeight] = useState(0.25);
 const [contagionWeight, setContagionWeight] = useState(0.25);
 const [climateWeight, setClimateWeight] = useState(0.15);
 const [animFrame, setAnimFrame] = useState(0);

 const snapshots = useMemo(() => generateHistoricalTimeline(lookback), [lookback]);
 const currentSnapshot = snapshots[snapshots.length - 1];

 // Recompute composite with user-adjusted weights
 const adjustedComposite = useMemo(() => {
  const wTotal = sriskWeight + covarWeight + contagionWeight + climateWeight;
  if (wTotal === 0) return currentSnapshot;
  const w = { srisk: sriskWeight / wTotal, covar: covarWeight / wTotal, contagion: contagionWeight / wTotal, climate: climateWeight / wTotal };
  const sriskNorm = min(1, currentSnapshot.sriskTotal / 50000);
  const covarNorm = min(1, Math.abs(currentSnapshot.avgDeltaCoVaR) / 0.15);
  const contagionNorm = currentSnapshot.cascadePct;
  const climateNorm = min(1, currentSnapshot.climateVaR / 0.30);
  const index = w.srisk * sriskNorm + w.covar * covarNorm + w.contagion * contagionNorm + w.climate * climateNorm;
  const regime = index > 0.75 ? 'CRITICAL' as const : index > 0.50 ? 'HIGH' as const : index > 0.25 ? 'ELEVATED' as const : 'NORMAL' as const;
  return { ...currentSnapshot, compositeIndex: index, regime };
 }, [currentSnapshot, sriskWeight, covarWeight, contagionWeight, climateWeight]);

 useEffect(() => {
  let id: number;
  const loop = () => { setAnimFrame(f => f + 1); id = requestAnimationFrame(loop); };
  id = requestAnimationFrame(loop);
  return () => cancelAnimationFrame(id);
 }, []);

 const regimeColor = adjustedComposite.regime === 'CRITICAL' ? '#f43f5e'
  : adjustedComposite.regime === 'HIGH' ? '#f59e0b'
  : adjustedComposite.regime === 'ELEVATED' ? '#f59e0b' : '#10b981';

 const fmtDollar = (v: number) => '$' + (v >= 1000 ? (v / 1000).toFixed(2) + 'B' : v.toFixed(1) + 'M');
 const fmtPct = (v: number) => (v * 100).toFixed(1) + '%';

 return (
  <div className="h-full w-full overflow-y-auto custom-scrollbar antialiased engine-workspace-wrapper" style={{ backgroundColor: '#0a0b0d' }}>
   <div className="max-w-7xl mx-auto px-4 sm:px-8 py-6 space-y-6">

    <div className="border border-white/5 p-4 flex items-center gap-4">
     {onBack && (
      <button onClick={onBack}
       className="border border-white/10 px-3 py-2 font-mono text-xs font-bold uppercase tracking-wider text-white/60 hover:text-white transition-colors">
       <ArrowLeft size={12} className="inline mr-1" /> Back
      </button>
     )}
     <div className="border border-white/10 p-2">
      <span className="font-mono text-sm text-cyan-400">SRD</span>
     </div>
     <h1 className="font-mono text-sm font-bold text-white uppercase tracking-widest">Systemic Risk Dashboard</h1>
     <div className="ml-auto flex items-center gap-2">
      <div className="w-1.5 h-1.5" style={{ backgroundColor: regimeColor }} />
      <span className="font-mono text-[10px] text-white/40">COMPOSITE:</span>
      <span className="font-mono text-xs font-bold" style={{ color: regimeColor }}>{adjustedComposite.compositeIndex.toFixed(3)}</span>
     </div>
    </div>

    <p className="font-mono text-[10px] text-white/40 text-center -mt-4">Aggregate view across SRISK, CoVaR, Network Contagion, and Climate VaR models</p>

    {/* PILLAR 1 — GOVERNING EQUATION FRAME */}
    <div className="w-full flex flex-col justify-center items-center py-6 border-b border-t border-white/5 bg-[#0a0b0d] mb-6">
     <span className="text-[10px] tracking-[0.2em] uppercase text-zinc-500 mb-3">
      Composite Systemic Risk Index
     </span>
     <div className="pillar1-classic-typeset">
      <BlockMath math="\\text{SRI} = w_1 \\cdot \\hat{\\text{SRISK}} + w_2 \\cdot \\widehat{\\Delta\\text{CoVaR}} + w_3 \\cdot \\hat{C} + w_4 \\cdot \\hat{\\text{CVaR}}_{\\text{clim}}" />
     </div>
    </div>

    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 w-full max-w-full box-border">

     {/* LEFT PANEL — Controls */}
     <div className="lg:col-span-3 fluid-card border border-white/5 p-4 space-y-4">
      <div className="font-mono text-[10px] text-white/40 uppercase tracking-widest border-b border-white/5 pb-2">// WEIGHT_CONTROLS</div>

      <SliderInput label="Lookback Period" symbol="T" value={lookback} min={12} max={60} step={1} decimals={0} unit="mo" onChange={setLookback} subtext="Historical timeline depth" />

      <div className="border-t border-white/5 pt-3 space-y-3">
       <SliderInput label="SRISK Weight" symbol="w₁" value={sriskWeight} min={0} max={1} step={0.05} decimals={2} onChange={setSriskWeight} />
       <SliderInput label="CoVaR Weight" symbol="w₂" value={covarWeight} min={0} max={1} step={0.05} decimals={2} onChange={setCovarWeight} />
       <SliderInput label="Contagion Weight" symbol="w₃" value={contagionWeight} min={0} max={1} step={0.05} decimals={2} onChange={setContagionWeight} />
       <SliderInput label="Climate Weight" symbol="w₄" value={climateWeight} min={0} max={1} step={0.05} decimals={2} onChange={setClimateWeight} />
      </div>
     </div>

     {/* CENTER PANEL — Composite Index + Contribution */}
     <div className="lg:col-span-5 fluid-card border border-white/5 p-4 space-y-4">
      <div className="font-mono text-[10px] text-white/40 uppercase tracking-widest border-b border-white/5 pb-2">// COMPOSITE_INDEX // RISK_DECOMPOSITION</div>

      <div className="grid grid-cols-2 gap-2">
       <MetricBlock label="Composite SRI" value={adjustedComposite.compositeIndex.toFixed(3)} color={regimeColor} sub="Weighted systemic index" />
       <MetricBlock label="System Regime" value={adjustedComposite.regime} color={regimeColor} sub="Current alert level" />
       <MetricBlock label="Aggregate SRISK" value={fmtDollar(adjustedComposite.sriskTotal)} color="#f43f5e" sub="Total capital shortfall" />
       <MetricBlock label="Avg ΔCoVaR" value={fmtPct(adjustedComposite.avgDeltaCoVaR)} color="#8b5cf6" sub="Mean systemic contribution" />
       <MetricBlock label="Cascade Size" value={fmtPct(adjustedComposite.cascadePct)} color="#f59e0b" sub="Network default fraction" />
       <MetricBlock label="Climate CVaR" value={fmtPct(adjustedComposite.climateVaR)} color="#06b6d4" sub="Climate-adjusted VaR" />
      </div>

      <div className="border border-white/5" style={{ height: 140 }}>
       <RiskContributionCanvas snapshot={adjustedComposite} animFrame={animFrame} />
      </div>

      <div className="border border-emerald-400/20 p-3 text-center">
       <span className={`font-mono text-xs uppercase tracking-widest ${adjustedComposite.regime === 'CRITICAL' ? 'text-rose-400' : adjustedComposite.regime === 'HIGH' ? 'text-amber-400' : 'text-emerald-400'}`}>
        {adjustedComposite.regime === 'CRITICAL' ? '[ ALERT // SYSTEMIC_RISK_CRITICAL ]' :
         adjustedComposite.regime === 'HIGH' ? '[ WARNING // ELEVATED_SYSTEMIC_RISK ]' :
         adjustedComposite.regime === 'ELEVATED' ? '[ WATCH // MODERATE_RISK ]' :
         '[ PASS // SYSTEMIC_RISK_WITHIN_BOUNDS ]'}
       </span>
      </div>
     </div>

     {/* RIGHT PANEL — Timeline + Alerts */}
     <div className="lg:col-span-4 fluid-card border border-white/5 p-4 space-y-3">
      <div className="font-mono text-[10px] text-white/40 uppercase tracking-widest border-b border-white/5 pb-2">// REGIME_TIMELINE // ALERT_FEED</div>

      <div className="border border-white/5" style={{ height: 200 }}>
       <CompositeTimelineCanvas snapshots={snapshots} animFrame={animFrame} />
      </div>

      <div className="space-y-1.5 border border-white/5 p-3">
       <div className="font-mono text-[10px] text-white/40 uppercase tracking-wider">Active Alerts</div>
       {adjustedComposite.regime === 'CRITICAL' && (
        <div className="flex items-center gap-2 p-2 border border-rose-400/20" style={{ background: 'rgba(244,63,94,0.05)' }}>
         <AlertTriangle size={10} className="text-rose-400 shrink-0" />
         <span className="font-mono text-[10px] text-rose-400">Systemic risk above critical threshold. Immediate monitoring required.</span>
        </div>
       )}
       {adjustedComposite.regime === 'HIGH' && (
        <div className="flex items-center gap-2 p-2 border border-amber-400/20" style={{ background: 'rgba(245,158,11,0.05)' }}>
         <AlertTriangle size={10} className="text-amber-400 shrink-0" />
         <span className="font-mono text-[10px] text-amber-400">Elevated systemic stress. Cross-model contagion channels active.</span>
        </div>
       )}
       {adjustedComposite.compositeIndex > 0.3 && (
        <div className="flex items-center gap-2 p-2 border border-white/5">
         <Activity size={10} className="text-cyan-400 shrink-0" />
         <span className="font-mono text-[10px] text-white/40">SRISK concentration: Top 5 institutions hold {((0.3 + prng(0) * 0.4) * 100).toFixed(0)}% of shortfall.</span>
        </div>
       )}
       <div className="flex items-center gap-2 p-2 border border-white/5">
        <Shield size={10} className="text-emerald-400 shrink-0" />
        <span className="font-mono text-[10px] text-white/40">CoCo absorption capacity: {fmtDollar(adjustedComposite.sriskTotal * 0.05)} buffer available.</span>
       </div>
      </div>

      <div className="space-y-1.5 border border-white/5 p-3">
       <div className="font-mono text-[10px] text-white/40 uppercase tracking-wider">Model Health</div>
       <div className="grid grid-cols-2 gap-1 text-[9px] font-mono">
        <span className="flex items-center gap-1"><div className="w-1 h-1 bg-emerald-400" /> SRISK Engine</span>
        <span className="flex items-center gap-1"><div className="w-1 h-1 bg-emerald-400" /> CoVaR Engine</span>
        <span className="flex items-center gap-1"><div className="w-1 h-1 bg-emerald-400" /> Network Engine</span>
        <span className="flex items-center gap-1"><div className="w-1 h-1 bg-emerald-400" /> Climate Engine</span>
       </div>
      </div>
     </div>

    </div>
   </div>
  </div>
 );
};
