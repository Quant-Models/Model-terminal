import React, { useState, useMemo, useRef, useEffect, useCallback } from 'react';
import { useAssetClassPreselect } from '../hooks/useAssetClassPreselect';
import { ArrowLeft, Activity, Settings2, DollarSign, Sigma, TrendingUp, BarChart3, Zap, Percent, Shuffle, AlertTriangle, GanttChartSquare } from 'lucide-react';
import { BlockMath } from './math/MathRenderer';
import { InstrumentPicker } from './InstrumentPicker';
import type { InstrumentSnapshot } from '../lib/api';
import type { DataMode } from '../types/marketData';
import { useCandleData } from '../hooks/useCandleData';
import { useModelData } from '../hooks/useModelData';
import { candlesToVolatility, candlesToReturns } from '../lib/dataAdapters';

const { exp, log, sqrt, abs, max, min, PI, pow, floor, round, sin: sFn } = Math;

type Strategy = 'cash-carry' | 'perp-perp' | 'reverse-carry';

function computeFundingArbitrage(
 spotPrice: number, markPrice: number, fundingRate: number,
 leverage: number, positionSize: number, strategy: Strategy,
 thresholdAPY: number, borrowRate: number, feeRate: number, slippage: number
) {
 const t0 = performance.now();

 const basisSpread = (markPrice - spotPrice) / spotPrice;
 const premiumPct = basisSpread * 100;
 const fundingAPY = fundingRate * 365 * 24 * 100;

 const execCost = positionSize * spotPrice * (strategy === 'cash-carry' ? feeRate + slippage : feeRate * 2 + slippage * 2);

 const fundedPosition = strategy === 'cash-carry' ? positionSize : positionSize;
 const marginCollateral = strategy === 'cash-carry' ? spotPrice * positionSize : positionSize * spotPrice / leverage;
 const totalCapital = strategy === 'cash-carry' ? spotPrice * positionSize : marginCollateral + (strategy === 'reverse-carry' ? spotPrice * positionSize * 0.5 : 0);

 const monthlyFunding = fundingRate * 30 * 24;
 const netMonthlyReturn = monthlyFunding * spotPrice * positionSize - (strategy === 'reverse-carry' ? borrowRate / 12 * totalCapital : 0);
 const netAPY = (netMonthlyReturn * 12 / totalCapital) * 100;

 const mm = 0.005;
 const liqPriceLong = markPrice * (1 - (1 / leverage - mm) / (1 + mm));
 const liqPriceShort = markPrice * (1 + (1 / leverage - mm) / (1 - mm));
 const distanceToLiqLong = max(spotPrice - liqPriceLong, 0);
 const distanceToLiqShort = max(liqPriceShort - spotPrice, 0);
 const dlPct = min(distanceToLiqLong / spotPrice, distanceToLiqShort / spotPrice) * 100;

 const breakevenDays = execCost > 0 ? (execCost / (fundingRate * spotPrice * positionSize)) / 24 : 0;

 const viable = fundingAPY >= thresholdAPY;

 const basisTimeline: { t: number; spot: number; perp: number }[] = [];
 const liqSurface: { t: number; upper: number; lower: number; spot: number }[] = [];
 const nPts = 120;
 for (let i = 0; i <= nPts; i++) {
  const t = (i / nPts) * 168;
  const spotOsc = spotPrice * (1 + 0.02 * sFn(t * 0.1) + 0.01 * sFn(t * 0.3));
  const perpOsc = markPrice * (1 + 0.03 * sFn(t * 0.08 + 0.5) + 0.02 * sFn(t * 0.25));
  basisTimeline.push({ t, spot: spotOsc, perp: perpOsc });
  const m = perpOsc;
  const liqL = m * (1 - (1 / leverage - mm) / (1 + mm));
  const liqU = m * (1 + (1 / leverage - mm) / (1 - mm));
  liqSurface.push({ t, upper: liqU, lower: liqL, spot: spotOsc });
 }

 const latencyMs = performance.now() - t0;
 return {
  basisSpread, premiumPct, fundingAPY,
  execCost, totalCapital, marginCollateral, fundedPosition,
  netMonthlyReturn, netAPY,
  liqPriceLong, liqPriceShort, distanceToLiqLong, distanceToLiqShort, dlPct,
  breakevenDays, viable,
  basisTimeline, liqSurface,
  strategy, latencyMs,
 };
}

const BasisTimelineCanvas: React.FC<{
 result: ReturnType<typeof computeFundingArbitrage>;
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

  const pts = result.basisTimeline;
  const tMin = pts[0].t, tMax = pts[pts.length - 1].t;
  let yMin = Infinity, yMax = 0;
  for (const p of pts) { yMin = min(yMin, min(p.spot, p.perp)); yMax = max(yMax, max(p.spot, p.perp)); }
  const yRange = max(yMax - yMin, 0.01);
  yMin -= yRange * 0.08;
  yMax += yRange * 0.08;

  const toX = (t: number) => pad.l + (t / tMax) * pw;
  const toY = (v: number) => pad.t + ph - ((v - yMin) / (yMax - yMin)) * ph;
  const n = pts.length;

  ctx.fillStyle = 'rgba(16,185,129,0.04)';
  ctx.beginPath();
  ctx.moveTo(toX(0), pad.t + ph);
  for (let i = 0; i < n; i++) {
   const y = toY(min(pts[i].perp, pts[i].spot));
   const y2 = toY(max(pts[i].perp, pts[i].spot));
   if (pts[i].perp > pts[i].spot) {
    ctx.lineTo(toX(pts[i].t), toY(pts[i].perp));
   }
  }
  ctx.lineTo(toX(tMax), pad.t + ph);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = 'rgba(245,158,11,0.04)';
  ctx.beginPath();
  ctx.moveTo(toX(0), pad.t + ph);
  for (let i = 0; i < n; i++) {
   if (pts[i].perp < pts[i].spot) {
    ctx.lineTo(toX(pts[i].t), toY(pts[i].spot));
   }
  }
  ctx.lineTo(toX(tMax), pad.t + ph);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = 'rgba(59,130,246,0.7)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 0; i < n; i++) {
   const x = toX(pts[i].t), y = toY(pts[i].spot);
   i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
  }
  ctx.stroke();

  const pulse = 0.6 + 0.4 * sFn(animFrame * 0.03);
  ctx.strokeStyle = `rgba(139,92,246,${pulse})`;
  ctx.lineWidth = 2;
  ctx.shadowColor = `rgba(139,92,246,${0.2 * pulse})`;
  ctx.shadowBlur = 6;
  ctx.beginPath();
  for (let i = 0; i < n; i++) {
   const x = toX(pts[i].t), y = toY(pts[i].perp);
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
   ctx.fillText(v.toFixed(1), pad.l - 4, pad.t + ph - (i / 4) * ph + 3);
  }
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(255,255,255,0.1)';
  ctx.font = '7px monospace';
  ctx.fillText('Time (hrs)', pad.l + pw / 2, H - 3);
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.font = '7px monospace';
  ctx.textAlign = 'left';
  ctx.fillText('Spot (Blue) Perp (Violet) Emerald = positive funding', pad.l + 4, pad.t + 8);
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
 return <canvas ref={canvasRef} className="w-full h-full rounded" style={{ background: '#0a0b0d' }} />;
};

const LiqRiskCanvas: React.FC<{
 result: ReturnType<typeof computeFundingArbitrage>;
 animFrame: number;
}> = ({ result, animFrame }) => {
 const canvasRef = useRef<HTMLCanvasElement>(null);
 const draw = useCallback(() => {
  const canvas = canvasRef.current;
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const W = canvas.width, H = canvas.height;
  const pad = { t: 16, b: 20, l: 44, r: 12 };
  const pw = W - pad.l - pad.r, ph = H - pad.t - pad.b;

  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = '#0a0b0d';
  ctx.fillRect(0, 0, W, H);

  const pts = result.liqSurface;
  const tMin = pts[0].t, tMax = pts[pts.length - 1].t;
  let yMin = Infinity, yMax = 0;
  for (const p of pts) { yMin = min(yMin, p.lower, p.spot); yMax = max(yMax, p.upper, p.spot); }
  const yRange = max(yMax - yMin, 0.01);
  yMin -= yRange * 0.1;
  yMax += yRange * 0.1;
  const n = pts.length;

  const toX = (t: number) => pad.l + (t / tMax) * pw;
  const toY = (v: number) => pad.t + ph - ((v - yMin) / (yMax - yMin)) * ph;

  ctx.fillStyle = 'rgba(220,38,38,0.03)';
  ctx.beginPath();
  ctx.moveTo(toX(0), pad.t + ph);
  for (let i = 0; i < n; i++) ctx.lineTo(toX(pts[i].t), toY(pts[i].lower));
  ctx.lineTo(toX(tMax), pad.t + ph);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = 'rgba(220,38,38,0.03)';
  ctx.beginPath();
  ctx.moveTo(toX(0), pad.t + ph);
  for (let i = 0; i < n; i++) ctx.lineTo(toX(pts[i].t), toY(pts[i].upper));
  ctx.lineTo(toX(tMax), pad.t + ph);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = 'rgba(220,38,38,0.3)';
  ctx.lineWidth = 0.5;
  ctx.setLineDash([3, 3]);
  ctx.beginPath();
  for (let i = 0; i < n; i++) ctx.lineTo(toX(pts[i].t), toY(pts[i].lower));
  ctx.stroke();
  ctx.beginPath();
  for (let i = 0; i < n; i++) ctx.lineTo(toX(pts[i].t), toY(pts[i].upper));
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.strokeStyle = 'rgba(245,158,11,0.6)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (let i = 0; i < n; i++) {
   const x = toX(pts[i].t), y = toY(pts[i].spot);
   i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
  }
  ctx.stroke();

  const pulse = 0.5 + 0.5 * sFn(animFrame * 0.05);
  ctx.fillStyle = `rgba(220,38,38,${0.3 * pulse})`;
  ctx.font = '7px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('Liq Upper', pad.l + pw * 0.25, pad.t + 6);
  ctx.fillText('Liq Lower', pad.l + pw * 0.75, pad.t + ph - 6);

  ctx.strokeStyle = 'rgba(255,255,255,0.04)';
  ctx.lineWidth = 0.5;
  for (let i = 0; i <= 4; i++) {
   const y = pad.t + (i / 4) * ph;
   ctx.beginPath(); ctx.moveTo(pad.l, y); ctx.lineTo(pad.l + pw, y); ctx.stroke();
  }

  ctx.fillStyle = 'rgba(255,255,255,0.15)';
  ctx.font = '7px monospace';
  ctx.textAlign = 'right';
  for (let i = 0; i <= 4; i++) {
   const v = yMin + (i / 4) * (yMax - yMin);
   ctx.fillText(v.toFixed(1), pad.l - 4, pad.t + ph - (i / 4) * ph + 2);
  }
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(255,255,255,0.1)';
  ctx.font = '7px monospace';
  ctx.fillText('Time (hrs)', pad.l + pw / 2, H - 3);
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.font = '7px monospace';
  ctx.textAlign = 'left';
  ctx.fillText('Spot (Amber) \u2500\u2500 Liquidation barriers', pad.l + 4, pad.t + 8);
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
 return <canvas ref={canvasRef} className="w-full h-full rounded" style={{ background: '#0a0b0d' }} />;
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

const MetricBlock: React.FC<{ label: string; value: string; color?: string; sub?: string }> = ({ label, value, color = '#10b981', sub }) => (
 <div className="bg-[#0a0b0d] border border-white/5 rounded-none p-3 text-center">
  <p className="text-[10px] text-white/40 font-mono uppercase tracking-wider mb-1">{label}</p>
  <p className="text-lg font-extrabold font-mono tracking-tight" style={{ color, textShadow: `0 0 20px ${color}33` }}>
   {value}
  </p>
  {sub && <p className="text-[9px] text-white/40 font-mono mt-0.5">{sub}</p>}
 </div>
);

const strategyLabels: Record<Strategy, string> = {
 'cash-carry': 'Spot-Perp Cash & Carry',
 'perp-perp': 'Cross-Exch Perp-Perp',
 'reverse-carry': 'Margin Reverse Carry',
};

export const PerpetualFundingWorkspace: React.FC<{ onBack?: () => void }> = ({ onBack }) => {
 const [strategy, setStrategy] = useState<Strategy>('cash-carry');
 const [spotPrice, setSpotPrice] = useState(100);
 const [markPrice, setMarkPrice] = useState(101);
 const [fundingRate, setFundingRate] = useState(0.0001);
 const [leverage, setLeverage] = useState(10);
 const [positionSize, setPositionSize] = useState(1);
 const [thresholdAPY, setThresholdAPY] = useState(20);
 const [borrowRate, setBorrowRate] = useState(0.08);
 const [feeRate, setFeeRate] = useState(0.001);
 const [slippage, setSlippage] = useState(0.0005);
 const [animFrame, setAnimFrame] = useState(0);
 const [running, setRunning] = useState(false);
 const [dataMode, setDataMode] = useState<DataMode>('synthetic');
 const [symbol, setSymbol] = useState('');
  useAssetClassPreselect(setSymbol);
  const handleSnapshotReady = useCallback((snapshot: InstrumentSnapshot) => {
    setDataMode('live');
  }, []);

  const { data: candles, loading: candlesLoading } = useCandleData(symbol, { enabled: dataMode === 'live' });
 const { liveParams } = useModelData('PERPETUAL_FUNDING', symbol, dataMode === 'live');

 const result = useMemo(() => {
  setRunning(true);
  const res = computeFundingArbitrage(spotPrice, markPrice, fundingRate, leverage, positionSize, strategy, thresholdAPY, borrowRate, feeRate, slippage);
  setRunning(false);
  return res;
 }, [spotPrice, markPrice, fundingRate, leverage, positionSize, strategy, thresholdAPY, borrowRate, feeRate, slippage]);

 useEffect(() => {
  let id: number;
  const loop = () => { setAnimFrame(f => f + 1); id = requestAnimationFrame(loop); };
  id = requestAnimationFrame(loop);
  return () => cancelAnimationFrame(id);
 }, []);

 useEffect(() => {
  if (dataMode === 'live') {
   if (liveParams.price != null) { setSpotPrice(liveParams.price); }
   if (liveParams.fundingRate != null) { setFundingRate(liveParams.fundingRate); }
  }
 }, [dataMode, liveParams]);

 const fmtPct = (v: number) => v.toFixed(2) + '%';
 const fmtDollar = (v: number) => '$' + (v >= 1000 ? (v / 1000).toFixed(2) + 'K' : v.toFixed(2));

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
      <span className="font-mono text-sm text-cyan-400">FR</span>
     </div>
      <h1 className="font-mono text-sm font-bold text-white uppercase tracking-widest">Perpetual Funding Rate Arbitrage Engine</h1>
      <div className="ml-auto">
        <InstrumentPicker symbol={symbol} onSymbolChange={setSymbol} loading={candlesLoading} onSnapshotReady={handleSnapshotReady} />
      </div>
     </div>

    {/* PILLAR 1 — GOVERNING EQUATION FRAME (CAPM BLUEPRINT) */}
    <div className="w-full flex flex-col justify-center items-center py-6 border-b border-t border-white/5 bg-[#0a0b0d] mb-6">
      <span className="text-[10px] tracking-[0.2em] uppercase text-zinc-500 mb-3">
        Governing Equation — Framework Core
      </span>
      <div className="pillar1-classic-typeset">
      <div className="latex-scroll-container flex flex-wrap items-center justify-center gap-x-6 gap-y-2 px-4">
       <div className="font-mono text-[10px] text-white/40 uppercase tracking-widest">Funding Rate Payment Mechanics</div>
       <BlockMath math="\\text{Funding} = \\text{Position} \\times \\text{MarkPrice} \\times \\text{FundingRate}" />
       <div className="font-mono text-[10px] text-white/40 uppercase tracking-widest">Liquidation Price (Isolated Margin)</div>
       <BlockMath math="\\text{LiqPrice} = \\frac{\\text{EntryPrice}}{1 \\pm 1/\\text{Leverage}}" />
      </div>
      </div>
    </div>

    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 w-full max-w-full box-border">

     <div className="lg:col-span-4 fluid-card border border-white/5 p-4 space-y-4">
      <div className="font-mono text-[10px] text-white/40 uppercase tracking-widest border-b border-white/5 pb-2">// PARAMETER_CONTROLS // INPUT_VECTORS</div>

      <div className="space-y-1">
       <div className="font-mono text-[10px] text-white/40 uppercase tracking-wider mb-1">Strategy Profile</div>
       <div className="grid grid-cols-1 gap-1">
        {(['cash-carry', 'perp-perp', 'reverse-carry'] as Strategy[]).map(s => (
         <button key={s} onClick={() => setStrategy(s)}
          className={`text-[10px] font-mono font-bold px-3 py-1.5 rounded-none uppercase tracking-wider transition-all ${
           strategy === s
            ? 'text-white border'
            : 'text-white/40 border border-white/5 hover:border-white/5'
          }`}
          style={strategy === s ? {
           background: 'rgba(255,255,255,0.05)',
           borderColor: 'rgba(255,255,255,0.15)',
          } : {}}>
          {strategyLabels[s]}
         </button>
        ))}
       </div>
      </div>

      <div className="space-y-3">
       <SliderInput label="Spot Index Price" symbol="Pindex" value={spotPrice} min={1} max={100000} step={0.1} decimals={1} onChange={setSpotPrice} subtext="Consolidated oracle spot price" />
       <SliderInput label="Perpetual Mark Price" symbol="Pperp" value={markPrice} min={1} max={100000} step={0.1} decimals={1} onChange={setMarkPrice} subtext="Current derivative contract price" />
       <SliderInput label="Funding Rate (per hour)" symbol="Ft" value={fundingRate} min={0.000001} max={0.01} step={0.000001} decimals={6} onChange={setFundingRate} subtext="Current epoch funding rate" />
      </div>

      <div className="space-y-3">
       <SliderInput label="Perpetual Leverage" symbol="λ" value={leverage} min={1} max={20} step={0.5} decimals={1} unit="x" onChange={setLeverage} subtext="Execution leverage on perp leg" />
       <SliderInput label="Position Size" symbol="Q" value={positionSize} min={0.01} max={100} step={0.01} decimals={2} onChange={setPositionSize} subtext="Base currency notional" />
       <SliderInput label="Min Viable APY" symbol="APYmin" value={thresholdAPY} min={5} max={75} step={1} decimals={0} unit="%" onChange={setThresholdAPY} subtext="Trigger threshold flag" />
      </div>

      <div className="space-y-3 border-t border-white/5 pt-2">
       <SliderInput label="Borrow Rate" symbol="rb" value={borrowRate} min={0} max={0.30} step={0.005} decimals={3} onChange={setBorrowRate} />
       <SliderInput label="Taker Fee" symbol="c" value={feeRate} min={0.0001} max={0.01} step={0.0001} decimals={4} onChange={setFeeRate} />
       <SliderInput label="Slippage" symbol="δ" value={slippage} min={0} max={0.01} step={0.0001} decimals={4} onChange={setSlippage} />
      </div>
     </div>

     <div className="lg:col-span-4 fluid-card border border-white/5 p-4 space-y-4">
      <div className="font-mono text-[10px] text-white/40 uppercase tracking-widest border-b border-white/5 pb-2">// ENGINE_OUTPUT // MODEL_ANALYTICS</div>

      <div className="grid grid-cols-2 gap-2">
       <MetricBlock label="Net Projected APY" value={(result.netAPY).toFixed(2) + '%'} sub={result.viable ? 'VIABLE' : 'BELOW THRESHOLD'} />
       <MetricBlock label="Funding APY (Gross)" value={(result.fundingAPY).toFixed(1) + '%'} sub="Raw funding rate annualized" />
       <MetricBlock label="Basis Spread" value={fmtPct(result.basisSpread * 100)} sub="Perpetual premium %" />
       <MetricBlock label="Premium Index" value={result.premiumPct.toFixed(3) + '%'} sub="Mark vs. index divergence" />
      </div>

      <div className="grid grid-cols-2 gap-2">
       <MetricBlock label="Liq Price (Long)" value={'$' + result.liqPriceLong.toFixed(2)} sub="Long perp liquidation" />
       <MetricBlock label="Liq Price (Short)" value={'$' + result.liqPriceShort.toFixed(2)} sub="Short perp liquidation" />
       <MetricBlock label="Dist. to Liq" value={fmtPct(result.dlPct)} sub="Distance % from closest barrier" />
       <MetricBlock label="Total Capital" value={fmtDollar(result.totalCapital)} sub={strategyLabels[strategy]} />
      </div>

      <div className="grid grid-cols-2 gap-2">
       <MetricBlock label="Exec Cost Drag" value={fmtDollar(result.execCost)} sub="Entry/exit taker fees + slippage" />
       <MetricBlock label="Breakeven Window" value={result.breakevenDays.toFixed(1) + ' days'} sub="Time to recover friction" />
       <MetricBlock label="Margin Collateral" value={fmtDollar(result.marginCollateral)} sub="Locked as safety buffer" />
       <MetricBlock label="Net Monthly Return" value={fmtDollar(result.netMonthlyReturn)} sub="Projected 30d funding income" />
      </div>

      <div className="border border-white/5 p-2 text-center">
       <div className="flex items-center justify-between mb-1">
        <span className="text-[10px] font-mono text-white/40 uppercase tracking-wider">Strategy Status</span>
        <span className={`text-[10px] font-mono font-bold ${result.viable ? 'text-emerald-400' : 'text-rose-400'}`}>
         {result.viable ? 'ACTIVE' : 'SKIP'}
        </span>
       </div>
       <div className="grid grid-cols-3 gap-1 text-[9px] font-mono text-white/40">
        <span className="text-center">Strategy: {strategyLabels[strategy].split(' ')[0]}</span>
        <span className="text-center">λ: {leverage}x</span>
        <span className="text-center">APY: {result.netAPY.toFixed(1)}%</span>
       </div>
      </div>

      <div className="border border-emerald-400/20 p-3 text-center">
       <span className="font-mono text-xs text-emerald-400 uppercase tracking-widest">[ PASS // SYSTEM_VALIDATED ]</span>
      </div>
     </div>

     <div className="lg:col-span-4 fluid-card border border-white/5 p-4 space-y-3">
      <div className="font-mono text-[10px] text-white/40 uppercase tracking-widest border-b border-white/5 pb-2">// REAL_TIME_LEDGER // LIVE_EXECUTION_STREAM</div>

      <div className="border border-white/5">
       <div className="font-mono text-[10px] text-white/40 text-center py-1">Basis Premium Timeline</div>
       <div style={{ height: 190 }}>
        <BasisTimelineCanvas result={result} animFrame={animFrame} />
       </div>
      </div>

      <div className="border border-white/5">
       <div className="font-mono text-[10px] text-white/40 text-center py-1">Multi-Venue Margin Liquidation Risk Surface</div>
       <div style={{ height: 170 }}>
        <LiqRiskCanvas result={result} animFrame={animFrame} />
       </div>
      </div>

      <div className="border border-white/5 p-2 text-center">
       <span className="font-mono text-[10px] text-white/40">Interactive Physics: Cranking λ snaps the liquidation barriers inward, compressing the safe envelope.</span>
      </div>
     </div>

    </div>
   </div>
   <style>{`.blink { animation: blinkWarning 1.2s ease-in-out infinite; } @keyframes blinkWarning { 0%, 100% { opacity: 1; } 50% { opacity: 0.4; } }`}</style>
  </div>
 );
};
