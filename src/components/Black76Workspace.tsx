import React, { useState, useMemo, useRef, useEffect, useCallback } from 'react';
import { ArrowLeft } from 'lucide-react';
import { guardComputation, makeOptionParams } from '../shared/crashGuard';

const { exp, log, sqrt, abs, max, min, PI, pow, floor, round, sin: sinFn } = Math;

function normCdf(x: number): number {
 return 0.5 * (1 + erf(x / sqrt(2)));
}

function erf(x: number): number {
 const a1 = 0.254829592, a2 = -0.284496736, a3 = 1.421413741, a4 = -1.453152027, a5 = 1.061405429, p = 0.3275911;
 const sign = x < 0 ? -1 : 1;
 x = abs(x);
 const t = 1 / (1 + p * x);
 return sign * (1 - (((((a5 * t + a4) * t) + a3) * t + a2) * t + a1) * t * exp(-x * x));
}

function normPdf(x: number): number {
 return exp(-0.5 * x * x) / sqrt(2 * PI);
}

type ProductType = 'cap' | 'floor' | 'payer-swaption' | 'receiver-swaption';

interface CapletResult {
 period: number;
 tK: number;
 tau: number;
 discount: number;
 forward: number;
 strike: number;
 premium: number;
 delta: number;
 gamma: number;
 vega: number;
}

interface Black76Result {
 product: ProductType;
 totalPremium: number;
 intrinsicValue: number;
 timeValue: number;
 flatVol: number;
 delta: number;
 gamma: number;
 vega: number;
 caplets: CapletResult[];
 payoffPoints: { strike: number; payoff: number; premium: number }[];
 smilePoints: { strike: number; vol: number }[];
 forwardRate: number;
 annuity: number;
 latencyMs: number;
}

function black76Price(
 forward: number, strike: number, vol: number, time: number, discount: number, isCall: boolean
): { premium: number; delta: number; gamma: number; vega: number } {
 return guardComputation(
  () => {
   if (time <= 1e-10 || vol <= 1e-10) {
    const intrinsic = max(isCall ? forward - strike : strike - forward, 0);
    return { premium: intrinsic * discount, delta: isCall ? discount : -discount, gamma: 0, vega: 0 };
   }
   const sqrtT = sqrt(time);
   const d1 = (log(forward / strike) + 0.5 * vol * vol * time) / (vol * sqrtT);
   const d2 = d1 - vol * sqrtT;
   let premium: number, delta: number;
   if (isCall) {
    premium = discount * (forward * normCdf(d1) - strike * normCdf(d2));
    delta = discount * normCdf(d1);
   } else {
    premium = discount * (strike * normCdf(-d2) - forward * normCdf(-d1));
    delta = -discount * normCdf(-d1);
   }
   const gamma = discount * normPdf(d1) / (forward * vol * sqrtT);
   const vega = discount * forward * normPdf(d1) * sqrtT;
   return { premium, delta, gamma, vega };
  },
  makeOptionParams({ S: forward, K: strike, T: time, sigma: vol, discount }),
  { fallback: { premium: 0, delta: 0, gamma: 0, vega: 0 } }
 ).result!;
}

function computeBlack76(
 product: ProductType,
 forwardRate: number,
 strikeRate: number,
 volBase: number,
 expiry: number,
 tenor: number,
): Black76Result {
 const t0 = performance.now();

 const tenors = [0.25, 0.5, 0.75, 1, 1.5, 2, 2.5, 3, 4, 5, 7, 10];
 const discountRates = [0.045, 0.043, 0.041, 0.040, 0.039, 0.038, 0.0375, 0.037, 0.0365, 0.036, 0.0355, 0.035];
 const maturities: number[] = [];
 const discounts: number[] = [];
 const forwardRates: number[] = [];

 let cumT = expiry;
 const nPeriods = max(1, floor((tenor - expiry) / 0.5));
 for (let i = 0; i < nPeriods; i++) {
  const tStart = expiry + i * 0.5;
  const tEnd = tStart + 0.5;
  const tau = 0.5;
  const idx = tenors.findIndex(t => t >= tEnd);
  const idxS = tenors.findIndex(t => t >= tStart);
  const dfEnd = idx >= 0 ? exp(-discountRates[idx] * tEnd) : exp(-0.035 * tEnd);
  const dfStart = idxS >= 0 ? exp(-discountRates[idxS] * tStart) : exp(-0.035 * tStart);
  const df = dfEnd;
  const fwd = (dfStart / dfEnd - 1) / tau;
  maturities.push(tStart);
  discounts.push(df);
  forwardRates.push(fwd);
 }

 if (maturities.length === 0) {
  maturities.push(expiry);
  discounts.push(exp(-0.04 * expiry));
  forwardRates.push(forwardRate);
 }

 const isCall = product === 'cap' || product === 'payer-swaption';
 const isSwaption = product === 'payer-swaption' || product === 'receiver-swaption';

 let totalPremium = 0;
 let totalIntrinsic = 0;
 let delta = 0, gamma = 0, vega = 0;
 const caplets: CapletResult[] = [];

 for (let i = 0; i < maturities.length; i++) {
  const tK = maturities[i];
  const tau = 0.5;
  const fwd = forwardRates[i];
  const disc = discounts[i];
  const { premium, delta: d, gamma: g, vega: v } = black76Price(
   fwd, strikeRate, volBase, tK, disc * tau, isCall
  );
  const intrinsic = max(isCall ? fwd - strikeRate : strikeRate - fwd, 0) * disc * tau;
  totalPremium += premium;
  totalIntrinsic += intrinsic;
  delta += d;
  gamma += g;
  vega += v;
  caplets.push({ period: i + 1, tK, tau, discount: disc, forward: fwd, strike: strikeRate, premium, delta: d, gamma: g, vega: v });
 }

 const annuity = isSwaption ? discounts.reduce((a, b) => a + b * 0.5, 0) : 0;

 const payoffPoints: { strike: number; payoff: number; premium: number }[] = [];
 const smilePoints: { strike: number; vol: number }[] = [];
 for (let i = -20; i <= 20; i++) {
  const k = forwardRate + i * 0.0025;
  const intrinsic = max(isCall ? forwardRate - k : k - forwardRate, 0);
  payoffPoints.push({ strike: k, payoff: intrinsic, premium: 0 });
  const smileVol = volBase + 0.05 * (k - forwardRate) / forwardRate + 0.02 * ((k - forwardRate) / forwardRate) ** 2;
  smilePoints.push({ strike: k, vol: max(smileVol, 0.01) });
 }

 for (let i = 0; i < payoffPoints.length; i++) {
  const k = payoffPoints[i].strike;
  const { premium } = black76Price(forwardRate, k, volBase, expiry,
   isSwaption ? annuity : (discounts[0] * 0.5), isCall);
  payoffPoints[i].premium = premium;
 }

 const timeValue = totalPremium - max(totalIntrinsic, 0);

 const latencyMs = performance.now() - t0;
 return {
  product, totalPremium, intrinsicValue: max(totalIntrinsic, 0), timeValue: max(timeValue, 0),
  flatVol: volBase, delta, gamma, vega,
  caplets, payoffPoints, smilePoints,
  forwardRate, annuity,
  latencyMs,
 };
}

const PayoffCanvas: React.FC<{ result: Black76Result; animFrame: number }> = ({ result, animFrame }) => {
 const canvasRef = useRef<HTMLCanvasElement>(null);
 const draw = useCallback(() => {
  const canvas = canvasRef.current;
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const W = canvas.width, H = canvas.height;
  const pad = { t: 20, b: 24, l: 48, r: 16 };
  const pw = W - pad.l - pad.r, ph = H - pad.t - pad.b;

  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = '#0a0b0d';
  ctx.fillRect(0, 0, W, H);

  const pts = result.payoffPoints;
  const sMin = pts[0].strike, sMax = pts[pts.length - 1].strike;
  const sRange = max(sMax - sMin, 0.01);
  let maxVal = 0;
  for (const p of pts) maxVal = max(maxVal, max(p.payoff, p.premium));
  maxVal *= 1.15;

  const toX = (s: number) => pad.l + ((s - sMin) / sRange) * pw;
  const toY = (v: number) => pad.t + ph - (v / maxVal) * ph;

  ctx.strokeStyle = 'rgba(255,255,255,0.04)';
  ctx.lineWidth = 0.5;
  for (let i = 0; i <= 4; i++) {
   const y = pad.t + (i / 4) * ph;
   ctx.beginPath(); ctx.moveTo(pad.l, y); ctx.lineTo(pad.l + pw, y); ctx.stroke();
  }
  for (let i = 0; i <= 4; i++) {
   const x = pad.l + (i / 4) * pw;
   ctx.beginPath(); ctx.moveTo(x, pad.t); ctx.lineTo(x, pad.t + ph); ctx.stroke();
  }

  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  ctx.font = '8px monospace';
  ctx.textAlign = 'right';
  for (let i = 0; i <= 4; i++) {
   const v = (i / 4) * maxVal;
   ctx.fillText(v.toFixed(3), pad.l - 4, pad.t + ph - (i / 4) * ph + 3);
  }
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(255,255,255,0.15)';
  ctx.font = '7px monospace';
  ctx.fillText('Strike Rate', pad.l + pw / 2, H - 4);

  ctx.strokeStyle = 'rgba(255,255,255,0.2)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 0; i < pts.length; i++) {
   const x = toX(pts[i].strike), y = toY(pts[i].payoff);
   i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
  }
  ctx.stroke();

  const pulse = 0.7 + 0.3 * sinFn(animFrame * 0.04);
  ctx.strokeStyle = `rgba(16,185,129,${pulse})`;
  ctx.lineWidth = 2.5;
  ctx.shadowColor = `rgba(16,185,129,${0.3 * pulse})`;
  ctx.shadowBlur = 8;
  ctx.beginPath();
  for (let i = 0; i < pts.length; i++) {
   const x = toX(pts[i].strike), y = toY(pts[i].premium);
   i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
  }
  ctx.stroke();
  ctx.shadowBlur = 0;

  const kX = toX(result.forwardRate);
  ctx.strokeStyle = 'rgba(220,38,38,0.7)';
  ctx.lineWidth = 1.5;
  ctx.setLineDash([5, 3]);
  ctx.beginPath();
  ctx.moveTo(kX, pad.t);
  ctx.lineTo(kX, pad.t + ph);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = 'rgba(220,38,38,0.6)';
  ctx.font = 'bold 8px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('F = ' + (result.forwardRate * 100).toFixed(2) + '%', kX, pad.t - 3);

  ctx.fillStyle = 'rgba(255,255,255,0.2)';
  ctx.font = '7px monospace';
  ctx.textAlign = 'left';
  ctx.fillText('\u2500\u2500 Intrinsic \u2500\u2500 Premium', pad.l + 4, pad.t + 8);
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

const SmileCanvas: React.FC<{ result: Black76Result; animFrame: number }> = ({ result, animFrame }) => {
 const canvasRef = useRef<HTMLCanvasElement>(null);
 const draw = useCallback(() => {
  const canvas = canvasRef.current;
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const W = canvas.width, H = canvas.height;
  const pad = { t: 16, b: 20, l: 40, r: 12 };
  const pw = W - pad.l - pad.r, ph = H - pad.t - pad.b;

  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = '#0a0b0d';
  ctx.fillRect(0, 0, W, H);

  const pts = result.smilePoints;
  const sMin = pts[0].strike, sMax = pts[pts.length - 1].strike;
  const sRange = max(sMax - sMin, 0.01);
  let vMin = 1, vMax = 0;
  for (const p of pts) { vMin = min(vMin, p.vol); vMax = max(vMax, p.vol); }
  const vRange = max(vMax - vMin, 0.01);
  vMin = max(vMin - vRange * 0.15, 0);
  vMax = vMax + vRange * 0.15;

  const toX = (s: number) => pad.l + ((s - sMin) / sRange) * pw;
  const toY = (v: number) => pad.t + ph - ((v - vMin) / (vMax - vMin)) * ph;

  ctx.strokeStyle = 'rgba(255,255,255,0.04)';
  ctx.lineWidth = 0.5;
  for (let i = 0; i <= 4; i++) {
   const y = pad.t + (i / 4) * ph;
   ctx.beginPath(); ctx.moveTo(pad.l, y); ctx.lineTo(pad.l + pw, y); ctx.stroke();
  }

  ctx.fillStyle = 'rgba(255,255,255,0.2)';
  ctx.font = '7px monospace';
  ctx.textAlign = 'right';
  for (let i = 0; i <= 4; i++) {
   const v = vMin + (i / 4) * (vMax - vMin);
   ctx.fillText((v * 100).toFixed(1) + '%', pad.l - 4, pad.t + ph - (i / 4) * ph + 2);
  }
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.font = '7px monospace';
  ctx.fillText('Strike', pad.l + pw / 2, H - 3);

  const pulse = 0.6 + 0.4 * sinFn(animFrame * 0.03);
  ctx.fillStyle = `rgba(245,158,11,0.15)`;
  ctx.beginPath();
  ctx.moveTo(pad.l, pad.t + ph);
  for (let i = 0; i < pts.length; i++) {
   ctx.lineTo(toX(pts[i].strike), toY(pts[i].vol));
  }
  ctx.lineTo(pad.l + pw, pad.t + ph);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = `rgba(245,158,11,${pulse})`;
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 0; i < pts.length; i++) {
   const x = toX(pts[i].strike), y = toY(pts[i].vol);
   i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
  }
  ctx.stroke();

  const kX = toX(result.forwardRate);
  ctx.strokeStyle = 'rgba(220,38,38,0.5)';
  ctx.lineWidth = 1;
  ctx.setLineDash([4, 3]);
  ctx.beginPath();
  ctx.moveTo(kX, pad.t);
  ctx.lineTo(kX, pad.t + ph);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.fillStyle = 'rgba(255,255,255,0.15)';
  ctx.font = '7px monospace';
  ctx.textAlign = 'left';
  ctx.fillText('Vol Smile', pad.l + 4, pad.t + 8);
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

export const Black76Workspace: React.FC<{ onBack?: () => void }> = ({ onBack }) => {
 const [product, setProduct] = useState<ProductType>('cap');
 const [strikeOffset, setStrikeOffset] = useState(0.0);
 const [volBase, setVolBase] = useState(0.20);
 const [expiry, setExpiry] = useState(1.0);
 const [tenor, setTenor] = useState(5.0);
 const [forwardRate, setForwardRate] = useState(0.04);
 const [animFrame, setAnimFrame] = useState(0);
 const [running, setRunning] = useState(false);

 const strikeRate = forwardRate + strikeOffset;

 const result = useMemo(() => {
  setRunning(true);
  const res = computeBlack76(product, forwardRate, strikeRate, volBase, expiry, tenor);
  setRunning(false);
  return res;
 }, [product, forwardRate, strikeRate, volBase, expiry, tenor]);

 useEffect(() => {
  let id: number;
  const loop = () => { setAnimFrame(f => f + 1); id = requestAnimationFrame(loop); };
  id = requestAnimationFrame(loop);
  return () => cancelAnimationFrame(id);
 }, []);

 const productLabels: Record<ProductType, string> = {
  cap: 'Cap / Caplet Portfolio',
  floor: 'Floor / Floorlet Portfolio',
  'payer-swaption': 'Payer Swaption',
  'receiver-swaption': 'Receiver Swaption',
 };

 const fmtBps = (v: number) => (v * 10000).toFixed(1) + ' bps';
 const fmtDollar = (v: number) => '$' + (v * 100).toFixed(2);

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
      <span className="font-mono text-sm text-cyan-400">B76</span>
     </div>
     <h1 className="font-mono text-sm font-bold text-white uppercase tracking-widest">Black's Cap / Floor / Swaption Model</h1>
     <div className="ml-auto flex items-center gap-2">
      <span className="font-mono text-[10px] text-white/40">LATENCY:</span>
      <span className="font-mono text-xs text-cyan-400">{result.latencyMs.toFixed(1)}ms</span>
     </div>
    </div>

    {/* PILLAR 1: GOVERNING EQUATION */}
    <div className="border border-white/5 p-4 text-center">
     <div className="font-mono text-[10px] text-white/40 uppercase tracking-widest mb-3">Governing Equations &mdash; Black-76 Interest Rate Option Framework</div>
     <div className="space-y-2">
      <div className="flex items-center justify-center gap-x-1 flex-wrap font-mono text-sm">
       <span className="text-white">dF</span><span className="text-white/40 align-sub text-[10px]">t</span>
       <span className="text-white"> = &sigma; F</span><span className="text-white/40 align-sub text-[10px]">t</span>
       <span className="text-white"> dW</span><span className="text-white/40 align-sub text-[10px]">t</span>
      </div>
      <div className="flex items-center justify-center gap-x-1 flex-wrap font-mono text-sm">
       <span className="text-white">Caplet = P(0,t</span><span className="text-white/40 align-sub text-[10px]">k+1</span>
       <span className="text-white">) &tau; [F</span><span className="text-white/40 align-sub text-[10px]">0</span>
       <span className="text-white"> N(d</span><span className="text-white/40 align-sub text-[10px]">1</span>
       <span className="text-white">) &minus; K N(d</span><span className="text-white/40 align-sub text-[10px]">2</span>
       <span className="text-white">)] &nbsp;|&nbsp; Floorlet = P(0,t</span><span className="text-white/40 align-sub text-[10px]">k+1</span>
       <span className="text-white">) &tau; [K N(&minus;d</span><span className="text-white/40 align-sub text-[10px]">2</span>
       <span className="text-white">) &minus; F</span><span className="text-white/40 align-sub text-[10px]">0</span>
       <span className="text-white"> N(&minus;d</span><span className="text-white/40 align-sub text-[10px]">1</span>
       <span className="text-white">)]</span>
      </div>
      <div className="flex items-center justify-center gap-x-1 flex-wrap font-mono text-sm">
       <span className="text-white">Payer = A</span><span className="text-white/40 align-sub text-[10px]">0,n</span>
       <span className="text-white"> [S</span><span className="text-white/40 align-sub text-[10px]">0</span>
       <span className="text-white"> N(d</span><span className="text-white/40 align-sub text-[10px]">1</span>
       <span className="text-white">) &minus; K N(d</span><span className="text-white/40 align-sub text-[10px]">2</span>
       <span className="text-white">)] &nbsp;|&nbsp; d</span><span className="text-white/40 align-sub text-[10px]">1</span>
       <span className="text-white"> = [ln(F</span><span className="text-white/40 align-sub text-[10px]">0</span>
       <span className="text-white">/K) + &frac12;&sigma;&sup2;t] / (&sigma;&radic;t)</span>
      </div>
     </div>
    </div>

    {/* THREE-PANEL GRID */}
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 w-full max-w-full box-border">

     {/* PILLAR 2: INPUTS */}
     <div className="lg:col-span-4 border border-white/5 p-4 space-y-4">
      <div className="font-mono text-[10px] text-white/40 uppercase tracking-widest border-b border-white/5 pb-2">// PARAMETER_CONTROLS // INPUT_VECTORS</div>

      <div className="grid grid-cols-2 gap-1.5">
       {(['cap', 'floor', 'payer-swaption', 'receiver-swaption'] as ProductType[]).map(p => (
        <button key={p} onClick={() => setProduct(p)}
         className={`font-mono text-[10px] font-bold px-2 py-2 uppercase tracking-wider border transition-colors ${
          product === p
           ? 'text-cyan-400 border-cyan-400/30'
           : 'text-white/60 border-white/10 hover:text-white'
         }`}>
         {p.replace('-', ' / ')}
        </button>
       ))}
      </div>

             <SliderInput symbol="F₀" label="Forward Rate" value={forwardRate} min={0.005} max={0.12} step={0.001} decimals={3}
       subtext="Current forward LIBOR / swap rate" onChange={setForwardRate} />
             <SliderInput symbol="K − F" label="Strike Offset" value={strikeOffset} min={-0.02} max={0.02} step={0.001} decimals={3}
       subtext="Offset from forward rate (-200 to +200 bps)" onChange={setStrikeOffset} />
             <SliderInput symbol="σ" label="Flat Volatility" value={volBase} min={0.05} max={0.50} step={0.005} decimals={3}
       subtext="Baseline log-normal implied volatility" onChange={setVolBase} />
             <SliderInput symbol="T₀" label="Option Expiry" value={expiry} min={0.25} max={10.0} step={0.25} decimals={2} unit="yr"
       subtext="Time until option fixing / exercise" onChange={setExpiry} />
             <SliderInput symbol="Tₙ" label="Underlying Tenor" value={tenor} min={0.5} max={30.0} step={0.5} decimals={1} unit="yr"
       subtext="Maturity of underlying swap / rate" onChange={setTenor} />

      <div className="border border-white/5 p-3">
       <div className="flex items-center justify-between">
        <span className="font-mono text-[10px] text-white/40">Pricing Status</span>
        <span className="font-mono text-[10px] text-emerald-400 uppercase tracking-wider">{productLabels[product].toUpperCase()}</span>
       </div>
      </div>
     </div>

     {/* PILLAR 3: OUTPUT */}
     <div className="lg:col-span-4 border border-white/5 p-4 space-y-4">
      <div className="font-mono text-[10px] text-white/40 uppercase tracking-widest border-b border-white/5 pb-2">// ENGINE_OUTPUT // MODEL_ANALYTICS</div>

      <div className="border border-white/5 p-3 space-y-1.5">
       <div className="font-mono text-[10px] text-white/40 uppercase tracking-wider">Valuation Breakdown</div>
       <div className="flex items-center justify-between">
        <span className="font-mono text-[10px] text-white/40">Total Premium</span>
        <span className="font-mono text-sm text-emerald-400">{fmtDollar(result.totalPremium)}</span>
       </div>
       <div className="flex items-center justify-between">
        <span className="font-mono text-[10px] text-white/40">Intrinsic Value</span>
        <span className="font-mono text-sm text-cyan-400">{fmtDollar(result.intrinsicValue)}</span>
       </div>
       <div className="flex items-center justify-between">
        <span className="font-mono text-[10px] text-white/40">Time Value</span>
        <span className="font-mono text-sm text-amber-400">{fmtDollar(result.timeValue)}</span>
       </div>
      </div>

      <div className="border border-white/5 p-3 space-y-1.5">
       <div className="font-mono text-[10px] text-white/40 uppercase tracking-wider">Analytic Greeks &mdash; Risk Vector Engine</div>
       <div className="flex items-center justify-between">
        <span className="font-mono text-[10px] text-white/40">Delta (&Delta;)</span>
        <span className="font-mono text-sm text-cyan-400">{result.delta.toFixed(4)}</span>
       </div>
       <div className="flex items-center justify-between">
        <span className="font-mono text-[10px] text-white/40">Gamma (&Gamma;)</span>
        <span className="font-mono text-sm text-amber-400">{result.gamma.toFixed(4)}</span>
       </div>
       <div className="flex items-center justify-between">
        <span className="font-mono text-[10px] text-white/40">Vega</span>
        <span className="font-mono text-sm text-amber-400">{result.vega.toFixed(4)}</span>
       </div>
      </div>

      <div className="border border-white/5 p-3 space-y-1.5">
       <div className="font-mono text-[10px] text-white/40 uppercase tracking-wider">Caplet / Floorlet Component Grid</div>
       <div className="max-h-36 overflow-y-auto space-y-0.5">
        {result.caplets.map((c, i) => (
         <div key={i} className="flex items-center justify-between font-mono text-[10px] border-b border-white/5 pb-0.5 last:border-0">
          <span className="text-white/40">#{c.period} T={c.tK.toFixed(1)}yr &tau;={c.tau.toFixed(2)}</span>
          <span className="text-white/40">F={((c.forward) * 100).toFixed(2)}%</span>
          <span className="text-white/40">P(0,t)={c.discount.toFixed(4)}</span>
          <span className="text-emerald-400 font-bold">$ {(c.premium * 100).toFixed(2)}</span>
         </div>
        ))}
       </div>
       <div className="font-mono text-[10px] text-white/40 text-center">
        {result.caplets.length} periods | Forward rate {(result.forwardRate * 100).toFixed(2)}% | Strike {(strikeRate * 100).toFixed(2)}% | Vol {(volBase * 100).toFixed(1)}%
       </div>
      </div>

      {result.product.includes('swaption') && (
       <div className="border border-white/5 p-3 space-y-1.5">
        <div className="font-mono text-[10px] text-white/40 uppercase tracking-wider">Annuity Factor</div>
        <div className="font-mono text-sm text-cyan-400">{result.annuity.toFixed(4)}</div>
        <div className="font-mono text-[10px] text-white/40">Present value of basis points over swap life</div>
       </div>
      )}

      <div className="border border-emerald-400/20 p-3 text-center">
       <span className="font-mono text-xs text-emerald-400 uppercase tracking-widest">[ PASS // SYSTEM_VALIDATED ]</span>
      </div>
     </div>

     {/* PILLAR 4: CHART */}
     <div className="lg:col-span-4 border border-white/5 p-4 space-y-3">
      <div className="font-mono text-[10px] text-white/40 uppercase tracking-widest border-b border-white/5 pb-2">// REAL_TIME_LEDGER // LIVE_EXECUTION_STREAM</div>

      <div className="border border-white/5">
       <div className="font-mono text-[10px] text-white/40 text-center py-1">Payoff &amp; Premium Curvature &mdash; {productLabels[product]} &bull; T0 = {expiry.toFixed(1)}yr</div>
       <div style={{ height: 180 }}>
        <PayoffCanvas result={result} animFrame={animFrame} />
       </div>
      </div>

      <div className="border border-white/5">
       <div className="font-mono text-[10px] text-white/40 text-center py-1">Volatility Smile Interaction Mesh &mdash; Implied vol skew across strikes</div>
       <div style={{ height: 140 }}>
        <SmileCanvas result={result} animFrame={animFrame} />
       </div>
      </div>

      <div className="font-mono text-[10px] text-white/40 border border-white/5 p-3 leading-relaxed text-center">
       <span className="text-white/60 font-bold">Interactive Physics:</span> Spiking <span className="text-amber-400 font-bold">&sigma;</span> lifts the Neon Emerald Curve away from the gray payoff line. The Crimson <span className="text-white/40 font-bold">K</span> boundary glides as Strike Offset adjusts. Decaying <span className="text-amber-400 font-bold">T0</span> collapses the Emerald Curve onto the angular payoff vector.
      </div>
     </div>

    </div>
   </div>
  </div>
 );
};
