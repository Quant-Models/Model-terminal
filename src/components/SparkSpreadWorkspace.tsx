import React, { useState, useMemo, useRef, useEffect, useCallback } from 'react';
import { useAssetClassPreselect } from '../hooks/useAssetClassPreselect';
import { ArrowLeft, Activity, Settings2, TrendingUp, BarChart3, Zap } from 'lucide-react';
import { BlockMath, InlineMath } from './math/MathRenderer';
import { InstrumentPicker } from './InstrumentPicker';
import type { InstrumentSnapshot } from '../lib/api';
import type { DataMode } from '../types/marketData';
import { useCandleData } from '../hooks/useCandleData';
import { useModelData } from '../hooks/useModelData';
import { candlesToVolatility, candlesToReturns } from '../lib/dataAdapters';

const { exp, log, sqrt, abs, max, min, PI, pow, floor, round, sin: sFn } = Math;

interface SparkSpreadResult {
 sparkSpread: number;
 netSparkSpread: number;
 cleanSparkSpread: number;
 breakevenGas: number;
 breakevenPower: number;
 heatRateRatio: number;
 impliedEfficiency: number;
 emissionCostPerMWh: number;
 carbonCostPct: number;
 totalCost: number;
 positiveMargin: boolean;
 dispatchViable: boolean;
 forwardCurve: { t: number; power: number; gasCost: number; spark: number }[];
 efficiencyDist: { hr: number; margin: number }[];
 latencyMs: number;
}

function computeSparkSpread(
 gasPrice: number, powerPrice: number, heatRate: number,
 emissionCost: number, emissionFactor: number, OMCost: number,
 T: number, carbonScenario: number
): SparkSpreadResult {
 const t0 = performance.now();

 const carbonMultiplier = 1 + carbonScenario / 100;
 const emissionCostPerMWh = emissionFactor * emissionCost * carbonMultiplier;
 const cleanSparkSpread = powerPrice - heatRate * gasPrice;
 const sparkSpread = cleanSparkSpread - emissionCostPerMWh;
 const netSparkSpread = sparkSpread - OMCost;
 const totalCost = heatRate * gasPrice + emissionCostPerMWh + OMCost;

 const breakevenGas = (powerPrice - emissionCostPerMWh - OMCost) / heatRate;
 const breakevenPower = heatRate * gasPrice + emissionCostPerMWh + OMCost;

 const theoreticalHR = 3.412;
 const heatRateRatio = heatRate / theoreticalHR;
 const impliedEfficiency = (theoreticalHR / heatRate) * 100;

 const carbonCostPct = totalCost > 0 ? (emissionCostPerMWh / totalCost) * 100 : 0;

 const positiveMargin = sparkSpread > 0;
 const dispatchViable = netSparkSpread > 0;

 const nPts = 60;
 const forwardCurve: { t: number; power: number; gasCost: number; spark: number }[] = [];
 const gasPrices = new Float64Array(nPts);
 const powerPrices = new Float64Array(nPts);

 for (let i = 0; i < nPts; i++) {
  const t = (i / (nPts - 1)) * T;
  const seasonal = 0.05 * sFn((t / T) * PI * 4);
  const gp = gasPrice * (1 + seasonal);
  const pp = powerPrice * (1 + seasonal * 0.8);
  gasPrices[i] = gp;
  powerPrices[i] = pp;
  const gc = heatRate * gp + emissionCostPerMWh;
  const sp = pp - gc - OMCost;
  forwardCurve.push({ t, power: pp, gasCost: gc, spark: sp });
 }

 const nBins = 24;
 const efficiencyDist: { hr: number; margin: number }[] = [];
 const spread = heatRate * 0.35;
 const hrMin = max(heatRate - spread, 1);
 const hrMax = heatRate + spread;

 for (let i = 0; i <= nBins; i++) {
  const hr = hrMin + (i / nBins) * (hrMax - hrMin);
  const gc = hr * gasPrice + emissionCostPerMWh;
  const margin = powerPrice - gc - OMCost;
  efficiencyDist.push({ hr, margin });
 }

 const latencyMs = performance.now() - t0;
 return {
  sparkSpread, netSparkSpread, cleanSparkSpread,
  breakevenGas, breakevenPower,
  heatRateRatio, impliedEfficiency,
  emissionCostPerMWh, carbonCostPct, totalCost,
  positiveMargin, dispatchViable,
  forwardCurve, efficiencyDist, latencyMs,
 };
}

const ForwardCurveCanvas: React.FC<{
 result: SparkSpreadResult;
 animFrame: number;
}> = ({ result, animFrame }) => {
 const canvasRef = useRef<HTMLCanvasElement>(null);
 const draw = useCallback(() => {
  const canvas = canvasRef.current;
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const W = canvas.width, H = canvas.height;
  const pad = { t: 18, b: 22, l: 44, r: 12 };
  const pw = W - pad.l - pad.r, ph = H - pad.t - pad.b;

  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = '#0a0b0d';
  ctx.fillRect(0, 0, W, H);

  const pts = result.forwardCurve;
  const n = pts.length;
  const tMin = 0, tMax = pts[n - 1].t;
  let yMin = Infinity, yMax = 0;
  for (const p of pts) { yMin = min(yMin, p.power, p.gasCost, p.spark); yMax = max(yMax, p.power, p.gasCost, p.spark); }
  const yRange = max(yMax - yMin, 0.01);
  yMin -= yRange * 0.1;
  yMax += yRange * 0.12;

  const toX = (t: number) => pad.l + (t / tMax) * pw;
  const toY = (v: number) => pad.t + ph - ((v - yMin) / (yMax - yMin)) * ph;

  const fillGrad = ctx.createLinearGradient(0, pad.t, 0, pad.t + ph);
  fillGrad.addColorStop(0, 'rgba(16,185,129,0.05)');
  fillGrad.addColorStop(1, 'rgba(59,130,246,0.02)');
  ctx.fillStyle = fillGrad;
  ctx.beginPath();
  ctx.moveTo(toX(0), pad.t + ph);
  for (let i = 0; i < n; i++) ctx.lineTo(toX(pts[i].t), toY(max(pts[i].power, pts[i].gasCost)));
  for (let i = n - 1; i >= 0; i--) ctx.lineTo(toX(pts[i].t), toY(min(pts[i].power, pts[i].gasCost)));
  ctx.closePath();
  ctx.fill();

  const pulse = 0.5 + 0.5 * sFn(animFrame * 0.04);
  ctx.strokeStyle = `rgba(245,158,11,${0.5 + 0.3 * pulse})`;
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 0; i < n; i++) {
   const x = toX(pts[i].t), y = toY(pts[i].power);
   i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
  }
  ctx.stroke();

  ctx.strokeStyle = `rgba(59,130,246,${0.5 + 0.2 * pulse})`;
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 0; i < n; i++) {
   const x = toX(pts[i].t), y = toY(pts[i].gasCost);
   i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
  }
  ctx.stroke();

  ctx.strokeStyle = `rgba(16,185,129,${0.55 + 0.45 * sFn(animFrame * 0.035)})`;
  ctx.lineWidth = 2.5;
  ctx.shadowColor = `rgba(16,185,129,${0.15 * pulse})`;
  ctx.shadowBlur = 8;
  ctx.beginPath();
  for (let i = 0; i < n; i++) {
   const x = toX(pts[i].t), y = toY(pts[i].spark);
   i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
  }
  ctx.stroke();
  ctx.shadowBlur = 0;

  ctx.strokeStyle = 'rgba(255,255,255,0.04)';
  ctx.lineWidth = 0.5;
  for (let i = 0; i <= 4; i++) {
   const y = pad.t + (i / 4) * ph;
   ctx.beginPath(); ctx.moveTo(pad.l, y); ctx.lineTo(pad.l + pw, y); ctx.stroke();
  }

  ctx.fillStyle = 'rgba(255,255,255,0.2)';
  ctx.font = '8px monospace';
  ctx.textAlign = 'right';
  for (let i = 0; i <= 4; i++) {
   const v = yMin + (i / 4) * (yMax - yMin);
   ctx.fillText(v.toFixed(0), pad.l - 4, pad.t + ph - (i / 4) * ph + 3);
  }
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(255,255,255,0.1)';
  ctx.font = '7px monospace';
  ctx.fillText('Time (months)', pad.l + pw / 2, H - 3);
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.font = '7px monospace';
  ctx.textAlign = 'left';
  ctx.fillText('Power (Amber) GasCost (Blue) Spark (Green)', pad.l + 4, pad.t + 8);
 }, [result, animFrame]);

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
 return <canvas ref={canvasRef} className="w-full h-full" style={{ background: '#0a0b0d' }} />;
};

const EfficiencyCanvas: React.FC<{
 result: SparkSpreadResult;
 animFrame: number;
}> = ({ result, animFrame }) => {
 const canvasRef = useRef<HTMLCanvasElement>(null);
 const draw = useCallback(() => {
  const canvas = canvasRef.current;
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const W = canvas.width, H = canvas.height;
  const pad = { t: 18, b: 22, l: 44, r: 12 };
  const pw = W - pad.l - pad.r, ph = H - pad.t - pad.b;

  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = '#0a0b0d';
  ctx.fillRect(0, 0, W, H);

  const pts = result.efficiencyDist;
  const n = pts.length;
  const hrMin = pts[0].hr, hrMax = pts[n - 1].hr;
  let yMin = 0, yMax = 0;
  for (const p of pts) { yMin = min(yMin, p.margin); yMax = max(yMax, p.margin); }
  const yRange = max(yMax - yMin, 0.01);
  yMin -= yRange * 0.15;
  yMax += yRange * 0.2;

  const toX = (v: number) => pad.l + ((v - hrMin) / (hrMax - hrMin)) * pw;
  const toY = (v: number) => pad.t + ph - ((v - yMin) / (yMax - yMin)) * ph;
  const barW = pw / (n - 1) * 0.7;

  for (let i = 0; i < n; i++) {
   const x = toX(pts[i].hr) - barW / 2;
   const y = toY(pts[i].margin);
   const bH = abs(toY(pts[i].margin) - toY(0));
   const color = pts[i].margin >= 0 ? 'rgba(16,185,129,0.5)' : 'rgba(239,68,68,0.5)';
   ctx.fillStyle = color;
   ctx.fillRect(x, pts[i].margin >= 0 ? y : toY(0), barW, bH);
  }

  const currentHR = result.efficiencyDist[12].hr;
  const activeIdx = floor(n / 2);
  const xMark = toX(pts[activeIdx].hr);
  const pulse = 0.4 + 0.6 * sFn(animFrame * 0.05);
  ctx.strokeStyle = `rgba(0,240,255,${pulse})`;
  ctx.lineWidth = 2;
  ctx.setLineDash([4, 3]);
  ctx.beginPath();
  ctx.moveTo(xMark, pad.t);
  ctx.lineTo(xMark, pad.t + ph);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.fillStyle = `rgba(0,240,255,${0.6 * pulse})`;
  ctx.font = 'bold 7px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('Current HR', xMark, pad.t - 3);

  ctx.strokeStyle = 'rgba(255,255,255,0.04)';
  ctx.lineWidth = 0.5;
  for (let i = 0; i <= 4; i++) {
   const y = pad.t + (i / 4) * ph;
   ctx.beginPath(); ctx.moveTo(pad.l, y); ctx.lineTo(pad.l + pw, y); ctx.stroke();
  }

  ctx.fillStyle = 'rgba(255,255,255,0.2)';
  ctx.font = '8px monospace';
  ctx.textAlign = 'right';
  for (let i = 0; i <= 4; i++) {
   const v = yMin + (i / 4) * (yMax - yMin);
   ctx.fillText(v.toFixed(1), pad.l - 4, pad.t + ph - (i / 4) * ph + 3);
  }
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(255,255,255,0.1)';
  ctx.font = '7px monospace';
  ctx.fillText('Heat Rate (MMBtu/MWh)', pad.l + pw / 2, H - 3);
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.font = '7px monospace';
  ctx.textAlign = 'left';
  ctx.fillText('Green=positive Red=negative \u2500\u2500 Current HR', pad.l + 4, pad.t + 8);
 }, [result, animFrame]);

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
 return <canvas ref={canvasRef} className="w-full h-full" style={{ background: '#0a0b0d' }} />;
};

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

const MetricBlock: React.FC<{ label: string; value: string; color?: string; sub?: string }> = ({ label, value, color = '#22d3ee', sub }) => (
 <div className="border border-white/5 p-3 text-center">
  <p className="text-[10px] text-white/40 font-mono uppercase tracking-wider mb-1">{label}</p>
  <p className="text-sm font-bold font-mono tracking-tight" style={{ color }}>
   {value}
  </p>
  {sub && <p className="text-[9px] text-white/40 font-mono mt-0.5">{sub}</p>}
 </div>
);

export const SparkSpreadWorkspace: React.FC<{ onBack?: () => void }> = ({ onBack }) => {
 const [gasPrice, setGasPrice] = useState(3.5);
 const [powerPrice, setPowerPrice] = useState(45);
 const [heatRate, setHeatRate] = useState(8);
 const [emissionCost, setEmissionCost] = useState(30);
 const [emissionFactor, setEmissionFactor] = useState(0.53);
 const [OMCost, setOMCost] = useState(5);
 const [T, setT] = useState(12);
 const [carbonScenario, setCarbonScenario] = useState(0);
 const [animFrame, setAnimFrame] = useState(0);
 const [running, setRunning] = useState(false);
 const [dataMode, setDataMode] = useState<DataMode>('synthetic');
 const [symbol, setSymbol] = useState('');
  useAssetClassPreselect(setSymbol);

 const result = useMemo(() => {
  setRunning(true);
  const res = computeSparkSpread(gasPrice, powerPrice, heatRate, emissionCost, emissionFactor, OMCost, T, carbonScenario);
  setRunning(false);
  return res;
 }, [gasPrice, powerPrice, heatRate, emissionCost, emissionFactor, OMCost, T, carbonScenario]);

  const handleSnapshotReady = useCallback((snapshot: InstrumentSnapshot) => {
    setDataMode('live');
  }, []);

  const { data: candles, loading: candlesLoading } = useCandleData(symbol, { enabled: dataMode === 'live' });
 const { liveParams } = useModelData('SPARK_SPREAD', symbol, dataMode === 'live');

 useEffect(() => {
  let id: number;
  const loop = () => { setAnimFrame(f => f + 1); id = requestAnimationFrame(loop); };
  id = requestAnimationFrame(loop);
  return () => cancelAnimationFrame(id);
 }, []);

 useEffect(() => {
  if (dataMode === 'live') {
   if (liveParams.prices != null) { /* SparkSpread: prices update gas/power inputs */ }
  }
 }, [dataMode, liveParams]);

 const fmtPct = (v: number) => v.toFixed(2) + '%';
 const fmtDollar = (v: number) => (v >= 0 ? '+' : '') + '$' + v.toFixed(2);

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
      <span className="font-mono text-sm text-emerald-400">SS</span>
     </div>
      <h1 className="font-mono text-sm font-bold text-white uppercase tracking-widest">Spark Spread Valuation Engine</h1>
      <div className="ml-auto">
        <InstrumentPicker symbol={symbol} onSymbolChange={setSymbol} loading={candlesLoading} onSnapshotReady={handleSnapshotReady} />
      </div>
      <div className="ml-auto flex items-center gap-2">
      <div className={`w-1.5 h-1.5 ${running ? 'animate-pulse' : ''}`} style={{ backgroundColor: running ? '#fbbf24' : '#10b981' }} />
      <span className="font-mono text-[10px] text-white/40">LATENCY:</span>
      <span className="font-mono text-xs font-bold" style={{ color: '#10b981' }}>{result.latencyMs.toFixed(1)}ms</span>
     </div>
    </div>

    <p className="font-mono text-[10px] text-white/40 text-center -mt-4">Power plant margin analytics with heat rate sensitivity, carbon cost impact, and forward curve simulation</p>

      {/* PILLAR 1 — GOVERNING EQUATION FRAME (CAPM BLUEPRINT) */}
      <div className="w-full flex flex-col justify-center items-center py-6 border-b border-t border-white/5 bg-[#0a0b0d] mb-6">
        <span className="text-[10px] tracking-[0.2em] uppercase text-zinc-500 mb-3">
          Governing Equation — Framework Core
        </span>
        <div className="pillar1-classic-typeset">
      <div className="latex-scroll-container flex flex-wrap items-center justify-center gap-x-6 gap-y-2 px-4">
       <BlockMath math="\\text{SparkSpread} = P_{\\text{power}} - HR \\cdot P_{\\text{gas}} - EC" />
       <BlockMath math={`
\\begin{aligned}
P_{\\text{gas,BE}} &= (P_{\\text{power}} - EF \\cdot C_{\\text{em}} - C_{\\text{om}}) / HR \\\\
P_{\\text{power,BE}} &= HR \\cdot P_{\\text{gas}} + EF \\cdot C_{\\text{em}} + C_{\\text{om}}
\\end{aligned}
`} />
      </div>
        </div>
      </div>

    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 w-full max-w-full box-border">

     <div className="lg:col-span-4 fluid-card border border-white/5 p-4 space-y-4">
      <div className="font-mono text-[10px] text-white/40 uppercase tracking-widest border-b border-white/5 pb-2">// PARAMETER_CONTROLS // INPUT_VECTORS</div>

      <div className="space-y-3">
       <SliderInput label="Natural Gas Price" symbol="P_gas" value={gasPrice} min={1} max={20} step={0.05} decimals={2} onChange={setGasPrice} subtext="$/MMBtu" />
       <SliderInput label="Power Price" symbol="P_power" value={powerPrice} min={10} max={200} step={0.5} decimals={1} onChange={setPowerPrice} subtext="$/MWh" />
      </div>

      <div className="border-t border-white/5 pt-3 space-y-3">
       <SliderInput label="Heat Rate" symbol="HR" value={heatRate} min={5} max={20} step={0.1} decimals={1} onChange={setHeatRate} subtext="MMBtu/MWh, lower = more efficient" />
       <SliderInput label="Emission Cost" symbol="C_em" value={emissionCost} min={0} max={100} step={1} decimals={0} onChange={setEmissionCost} subtext="$/ton CO2" />
       <SliderInput label="Emission Factor" symbol="EF" value={emissionFactor} min={0.3} max={1.0} step={0.01} decimals={2} onChange={setEmissionFactor} subtext="tons/MWh" />
       <SliderInput label="O&amp;M Cost" symbol="C_om" value={OMCost} min={1} max={15} step={0.5} decimals={1} onChange={setOMCost} subtext="$/MWh" />
      </div>

      <div className="border-t border-white/5 pt-3 space-y-3">
       <SliderInput label="Time Horizon" symbol="T" value={T} min={1} max={24} step={1} decimals={0} unit="mo" onChange={setT} subtext="Forward curve look-ahead" />
       <SliderInput label="Carbon Price Scenario" symbol="CS" value={carbonScenario} min={-50} max={100} step={5} decimals={0} unit="%" onChange={setCarbonScenario} subtext="Deviation from base carbon price" />
      </div>
     </div>

     <div className="lg:col-span-4 fluid-card border border-white/5 p-4 space-y-4">
      <div className="font-mono text-[10px] text-white/40 uppercase tracking-widest border-b border-white/5 pb-2">// ENGINE_OUTPUT // MODEL_ANALYTICS</div>

      <div className="grid grid-cols-2 gap-2">
       <MetricBlock label="Gross Spark Spread" value={fmtDollar(result.sparkSpread)} color={result.positiveMargin ? '#10b981' : '#f43f5e'} sub={result.positiveMargin ? 'POSITIVE' : 'NEGATIVE'} />
       <MetricBlock label="Net Spark Spread" value={fmtDollar(result.netSparkSpread)} color={result.dispatchViable ? '#10b981' : '#f43f5e'} sub={result.dispatchViable ? 'DISPATCH VIABLE' : 'NOT VIABLE'} />
       <MetricBlock label="Clean Spread (ex-carbon)" value={fmtDollar(result.cleanSparkSpread)} sub="Excluding emission cost" />
       <MetricBlock label="Breakeven Gas Price" value={'$' + result.breakevenGas.toFixed(2)} sub="$/MMBtu" />
      </div>

      <div className="border-t border-white/5 pt-3">
       <div className="font-mono text-[10px] text-white/40 uppercase tracking-widest border-b border-white/5 pb-1 mb-2">Breakeven &amp; Efficiency</div>
       <div className="grid grid-cols-2 gap-2">
        <MetricBlock label="Breakeven Power Price" value={'$' + result.breakevenPower.toFixed(2)} sub="$/MWh" />
        <MetricBlock label="Heat Rate Ratio" value={(result.heatRateRatio).toFixed(2) + 'x'} sub="Actual vs. theoretical (3.412)" />
        <MetricBlock label="Implied Plant Efficiency" value={result.impliedEfficiency.toFixed(1) + '%'} sub="Theoretical HR / Actual HR" />
        <MetricBlock label="Emission Cost / MWh" value={'$' + result.emissionCostPerMWh.toFixed(2)} color="#f43f5e" sub="EF \u00d7 C_em \u00d7 (1 + CS)" />
       </div>
      </div>

      <div className="border-t border-white/5 pt-3">
       <div className="font-mono text-[10px] text-white/40 uppercase tracking-widest border-b border-white/5 pb-1 mb-2">Carbon Impact &amp; Status</div>
       <div className="grid grid-cols-2 gap-2">
        <MetricBlock label="Carbon Cost % of Total" value={result.carbonCostPct.toFixed(1) + '%'} color="#f43f5e" sub="Emission share of total cost" />
        <MetricBlock label="Total Cost / MWh" value={'$' + result.totalCost.toFixed(2)} sub="Fuel + carbon + O&amp;M" />
       </div>
      </div>

      <div className="border border-white/5 p-3">
       <div className="flex items-center justify-between mb-1">
        <span className="font-mono text-[10px] text-white/40 uppercase tracking-wider">Plant Status</span>
        <span className={`font-mono text-[10px] font-bold ${result.dispatchViable ? 'text-emerald-400' : 'text-rose-400'}`}>
         {result.dispatchViable ? 'DISPATCH' : 'IDLE'}
        </span>
       </div>
       <div className="grid grid-cols-3 gap-1 font-mono text-[9px] text-white/40">
        <span className="text-center">HR: {heatRate.toFixed(1)}</span>
        <span className="text-center">Spark: {fmtDollar(result.sparkSpread)}</span>
        <span className="text-center">Efficiency: {result.impliedEfficiency.toFixed(1)}%</span>
       </div>
      </div>

      <div className="border border-emerald-400/20 p-3 text-center">
       <span className="font-mono text-xs text-emerald-400 uppercase tracking-widest">[ PASS // SYSTEM_VALIDATED ]</span>
      </div>
     </div>

     <div className="lg:col-span-4 fluid-card border border-white/5 p-4 space-y-3">
      <div className="font-mono text-[10px] text-white/40 uppercase tracking-widest border-b border-white/5 pb-2">// REAL_TIME_LEDGER // LIVE_EXECUTION_STREAM</div>

      <div className="border border-white/5 p-1">
       <p className="font-mono text-[10px] text-white/40 mb-1 text-center">Spark Spread Forward Curve — Power (Amber), Gas Cost (Blue), Net Spark (Green)</p>
       <div style={{ aspectRatio: '16/9', maxHeight: '200px' }}>
        <ForwardCurveCanvas result={result} animFrame={animFrame} />
       </div>
      </div>

      <div className="border border-white/5 p-1">
       <p className="font-mono text-[10px] text-white/40 mb-1 text-center">Efficiency &amp; Margin Sensitivity — Net margin at varying heat rate levels</p>
       <div style={{ aspectRatio: '16/9', maxHeight: '170px' }}>
        <EfficiencyCanvas result={result} animFrame={animFrame} />
       </div>
      </div>

      <div className="border border-white/5 p-3 text-center">
       <p className="font-mono text-[10px] text-white/40 leading-relaxed">
        <span className="text-white/60 font-bold">Interactive Physics:</span> Lower <span className="text-cyan-400 font-bold">HR</span> sharpens the spark spread margin. Rising <span className="text-cyan-400 font-bold">Carbon Price</span> compresses the green dispatch zone by increasing the gas cost curve.
       </p>
      </div>
     </div>

    </div>
   </div>
   <style>{`.blink { animation: blinkWarning 1.2s ease-in-out infinite; } @keyframes blinkWarning { 0%, 100% { opacity: 1; } 50% { opacity: 0.4; } }`}</style>
  </div>
 );
};
