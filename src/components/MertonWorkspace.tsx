import React, { useState, useMemo, useRef, useEffect, useCallback } from 'react';
import { ArrowLeft, TrendingUp, Sigma, Activity, Eye, Zap, DollarSign, BarChart3, Play, Settings2, AlertTriangle } from 'lucide-react';

const { exp, log, sqrt, abs, max, min, PI, pow } = Math;

function gaussianRandom(): number {
 let u = 0, v = 0;
 while (u === 0) u = Math.random();
 while (v === 0) v = Math.random();
 return sqrt(-2.0 * log(u)) * Math.cos(2.0 * PI * v);
}

function normalCDF(x: number): number {
 return 0.5 * (1 + erf(x / sqrt(2)));
}

function normalPDF(x: number): number {
 return exp(-0.5 * x * x) / sqrt(2 * PI);
}

function erf(x: number): number {
 const a1 = 0.254829592, a2 = -0.284496736, a3 = 1.421413741, a4 = -1.453152027, a5 = 1.061405429, p = 0.3275911;
 const sign = x < 0 ? -1 : 1;
 x = abs(x);
 const t = 1 / (1 + p * x);
 return sign * (1 - (((((a5 * t + a4) * t) + a3) * t + a2) * t + a1) * t * exp(-x * x));
}

function d1_func(V: number, D: number, r: number, sv: number, T: number): number {
 if (V <= 0 || D <= 0 || sv <= 1e-12 || T <= 1e-12) return 0;
 return (log(V / D) + (r + 0.5 * sv * sv) * T) / (sv * sqrt(T));
}

function d2_func(d1: number, sv: number, T: number): number {
 return d1 - sv * sqrt(T);
}

function bsCallValue(V: number, D: number, r: number, sv: number, T: number): number {
 if (V <= 0) return 0;
 const d1 = d1_func(V, D, r, sv, T);
 const d2 = d2_func(d1, sv, T);
 return V * normalCDF(d1) - D * exp(-r * T) * normalCDF(d2);
}

function calibrateMerton(
 E0: number, sigmaE: number, D: number, r: number, T: number
): { V0: number; sigmaV: number; converged: boolean } {
 let V = E0 + D;
 let sv = sigmaE * E0 / V;
 if (sv < 0.01) sv = 0.01;
 if (sv > 1.5) sv = 1.5;

 for (let iter = 0; iter < 100; iter++) {
  const d1 = d1_func(V, D, r, sv, T);
  const delta = normalCDF(d1);
  const callPrice = bsCallValue(V, D, r, sv, T);
  const f = callPrice - E0;

  if (abs(f) < 1e-6 && abs(sv) > 1e-12) {
   const d1_new = d1_func(V, D, r, sv, T);
   const sigmaE_implied = delta * V * sv / E0;
   if (abs(sigmaE_implied - sigmaE) / sigmaE < 0.01) {
    return { V0: V, sigmaV: sv, converged: true };
   }
  }

  const vega = V * sqrt(T) * normalPDF(d1);
  if (abs(vega) < 1e-12) break;

  const delta_f_sv = (bsCallValue(V, D, r, sv * 1.001, T) - callPrice) / (sv * 0.001);
  const lambda = 1.0;
  let V_new = V - lambda * f / (delta + 1e-12);
  if (V_new < D * 0.1) V_new = D * 0.1;
  if (V_new > D * 10) V_new = D * 10;

  const d1_new = d1_func(V_new, D, r, sv, T);
  const delta_new = normalCDF(d1_new);
  let sv_new = sigmaE * E0 / (V_new * (delta_new + 1e-12));
  if (sv_new < 0.01) sv_new = 0.01;
  if (sv_new > 1.5) sv_new = 1.5;

  if (abs(V_new - V) < 1e-6 * V && abs(sv_new - sv) < 1e-6) {
   return { V0: V_new, sigmaV: sv_new, converged: true };
  }

  V = V_new;
  sv = sv_new;
 }
 return { V0: V, sigmaV: sv, converged: false };
}

function distanceToDefault(V0: number, D: number, mu: number, sigmaV: number, T: number): number {
 if (sigmaV <= 1e-12 || T <= 1e-12) return 999;
 if (V0 <= 0) return -999;
 return (log(V0 / D) + (mu - 0.5 * sigmaV * sigmaV) * T) / (sigmaV * sqrt(T));
}

function creditSpreadFunc(V0: number, E0: number, D: number, r: number, T: number): number {
 if (T <= 1e-12) return 0;
 const B0 = V0 - E0;
 if (B0 <= 0 || B0 >= D) return 0;
 const y = -log(B0 / D) / T;
 return max(y - r, 0);
}

function ratingFromPD(PD: number): { rating: string; color: string } {
 if (PD < 0.0001) return { rating: 'AAA', color: '#10b981' };
 if (PD < 0.0005) return { rating: 'AA', color: '#34d399' };
 if (PD < 0.001) return { rating: 'A', color: '#6ee7b7' };
 if (PD < 0.005) return { rating: 'BBB', color: '#fbbf24' };
 if (PD < 0.02) return { rating: 'BB', color: '#fb923c' };
 if (PD < 0.05) return { rating: 'B', color: '#f97316' };
 if (PD < 0.10) return { rating: 'CCC', color: '#ef4444' };
 if (PD < 0.20) return { rating: 'CC', color: '#dc2626' };
 if (PD < 0.50) return { rating: 'C', color: '#b91c1c' };
 return { rating: 'D', color: '#7f1d1d' };
}

function simulateAssetPaths(
 V0: number, sigmaV: number, mu: number, D: number, T: number, nPaths: number, nSteps: number
): { paths: number[][]; timeAxis: number[]; defaultBarrier: number[]; meanPath: number[] } {
 const h = T / nSteps;
 const paths: number[][] = [];

 for (let p = 0; p < nPaths; p++) {
  let V = V0;
  const pv: number[] = [V];
  for (let s = 0; s < nSteps; s++) {
   const drift = (mu - 0.5 * sigmaV * sigmaV) * h;
   const shock = sigmaV * sqrt(h) * gaussianRandom();
   V = V * exp(drift + shock);
   pv.push(V);
  }
  paths.push(pv);
 }

 const timeAxis: number[] = Array.from({ length: nSteps + 1 }, (_, i) => +(i * h).toFixed(4));
 const defaultBarrier: number[] = Array(nSteps + 1).fill(D);
 const meanPath: number[] = Array(nSteps + 1).fill(0);
 for (let s = 0; s <= nSteps; s++) {
  let sum = 0;
  for (let p = 0; p < nPaths; p++) sum += paths[p][s];
  meanPath[s] = sum / nPaths;
 }

 return { paths, timeAxis, defaultBarrier, meanPath };
}

function computeCreditSpreadSpline(V0: number, E0: number, D: number, r: number): { maturities: number[]; spreads: number[] }[] {
 const maturities = [0.25, 0.5, 1, 2, 3, 5, 7, 10];
 const spreads: number[] = [];
 for (const T of maturities) {
  const s = creditSpreadFunc(V0, E0, D, r, T);
  spreads.push(s * 10000);
 }
 const dist = { maturities, spreads };
 return [dist];
}

interface MertonResult {
 V0: number;
 sigmaV: number;
 DD: number;
 PD: number;
 rating: string;
 ratingColor: string;
 B0: number;
 creditSpread: number;
 converged: boolean;
 paths: number[][];
 renderPaths: number[][];
 timeAxis: number[];
 defaultBarrier: number[];
 meanPath: number[];
 spreadSpline: { maturities: number[]; spreads: number[] }[];
 D: number;
 mu: number;
 T: number;
 latencyMs: number;
}

const AssetBoundaryCanvas: React.FC<{ result: MertonResult; animFrame: number }> = ({ result, animFrame }) => {
 const canvasRef = useRef<HTMLCanvasElement>(null);
 const draw = useCallback(() => {
  const canvas = canvasRef.current;
  if (!canvas || result.paths.length === 0) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const W = canvas.width, H = canvas.height;
  const pad = { t: 20, b: 24, l: 44, r: 14 };
  const pw = W - pad.l - pad.r, ph = H - pad.t - pad.b;

  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = '#0a0b0d';
  ctx.fillRect(0, 0, W, H);

  const allVals = result.paths.flat().concat(result.defaultBarrier);
  let yMin = min(...allVals), yMax = max(...allVals);
  const yRange = max(yMax - yMin, 1);
  yMin = max(yMin - yRange * 0.12, 0);
  yMax = yMax + yRange * 0.12;
  const yScale = ph / (yMax - yMin);
  const nSteps = result.paths[0].length;
  const toX = (i: number) => pad.l + (i / (nSteps - 1)) * pw;
  const toY = (v: number) => pad.t + ph - (v - yMin) * yScale;

  ctx.strokeStyle = 'rgba(255,255,255,0.04)';
  ctx.lineWidth = 0.5;
  for (let i = 0; i <= 4; i++) {
   const x = pad.l + (i / 4) * pw;
   ctx.beginPath(); ctx.moveTo(x, pad.t); ctx.lineTo(x, pad.t + ph); ctx.stroke();
  }
  for (let i = 0; i <= 4; i++) {
   const y = pad.t + (i / 4) * ph;
   ctx.beginPath(); ctx.moveTo(pad.l, y); ctx.lineTo(pad.l + pw, y); ctx.stroke();
  }

  ctx.fillStyle = 'rgba(255,255,255,0.3)';
  ctx.font = '9px monospace';
  ctx.textAlign = 'right';
  for (let i = 0; i <= 4; i++) {
   const v = yMax - (i / 4) * (yMax - yMin);
   ctx.fillText(v.toFixed(0), pad.l - 4, pad.t + (i / 4) * ph + 3);
  }
  ctx.textAlign = 'center';
  ctx.fillText('Time (yr)', pad.l + pw / 2, H - 4);

  for (let p = 0; p < min(result.renderPaths.length, 50); p++) {
   ctx.strokeStyle = 'rgba(16,185,129,0.10)';
   ctx.lineWidth = 0.5;
   ctx.beginPath();
   for (let i = 0; i < nSteps; i++) {
    const x = toX(i), y = toY(result.renderPaths[p][i]);
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
   }
   ctx.stroke();
  }

  ctx.fillStyle = 'rgba(16,185,129,0.06)';
  ctx.beginPath();
  ctx.moveTo(toX(0), pad.t + ph);
  for (let i = 0; i < nSteps; i++) {
   ctx.lineTo(toX(i), toY(result.meanPath[i]));
  }
  ctx.lineTo(toX(nSteps - 1), pad.t + ph);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = '#10b981';
  ctx.lineWidth = 2.5;
  ctx.shadowColor = 'rgba(16,185,129,0.5)';
  ctx.shadowBlur = 10;
  ctx.beginPath();
  for (let i = 0; i < nSteps; i++) {
   const x = toX(i), y = toY(result.meanPath[i]);
   if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.stroke();
  ctx.shadowBlur = 0;

  ctx.strokeStyle = '#dc2626';
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 4]);
  ctx.shadowColor = 'rgba(220,38,38,0.4)';
  ctx.shadowBlur = 6;
  ctx.beginPath();
  ctx.moveTo(pad.l, toY(result.D));
  ctx.lineTo(pad.l + pw, toY(result.D));
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.shadowBlur = 0;

  ctx.fillStyle = '#dc2626';
  ctx.font = '8px monospace';
  ctx.textAlign = 'left';
  ctx.fillText('Default Barrier D = ' + result.D.toFixed(0), pad.l + 4, toY(result.D) - 4);

  const scanIdx = min(Math.floor((animFrame % 240) / 240 * nSteps), nSteps - 1);
  ctx.fillStyle = 'rgba(16,185,129,0.5)';
  ctx.beginPath();
  ctx.arc(toX(scanIdx), toY(result.meanPath[scanIdx]), 4, 0, 2 * PI);
  ctx.fill();
  ctx.strokeStyle = 'rgba(16,185,129,0.3)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(toX(scanIdx), pad.t);
  ctx.lineTo(toX(scanIdx), pad.t + ph);
  ctx.stroke();

  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  ctx.font = '8px monospace';
  ctx.textAlign = 'left';
  ctx.fillText('\u25cf MC paths \u2500\u2500 Mean \u2500\u2500 D', pad.l + 4, pad.t + 10);
 }, [result]);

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

const DefaultDensityCanvas: React.FC<{ result: MertonResult; animFrame: number }> = ({ result, animFrame }) => {
 const canvasRef = useRef<HTMLCanvasElement>(null);
 const draw = useCallback(() => {
  const canvas = canvasRef.current;
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const W = canvas.width, H = canvas.height;
  const pad = { t: 20, b: 24, l: 44, r: 14 };
  const pw = W - pad.l - pad.r, ph = H - pad.t - pad.b;

  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = '#0a0b0d';
  ctx.fillRect(0, 0, W, H);

  const nPts = 200;
  const V_T_vals: number[] = [];
  const pdf_vals: number[] = [];
  const lnVT_mean = log(result.V0) + (result.mu - 0.5 * result.sigmaV * result.sigmaV) * result.T;
  const lnVT_std = result.sigmaV * sqrt(result.T);
  const xMin = exp(lnVT_mean - 4 * lnVT_std);
  const xMax = exp(lnVT_mean + 4 * lnVT_std);
  const D_val = result.D;

  for (let i = 0; i <= nPts; i++) {
   const V = xMin + (i / nPts) * (xMax - xMin);
   V_T_vals.push(V);
   if (V <= 0) { pdf_vals.push(0); continue; }
   const lnV = log(V);
   const z = (lnV - lnVT_mean) / (lnVT_std + 1e-12);
   pdf_vals.push(normalPDF(z) / (V * lnVT_std + 1e-12));
  }

  const pdfMax = max(...pdf_vals) * 1.15;
  const toX = (v: number) => pad.l + ((v - xMin) / (xMax - xMin)) * pw;
  const toY = (p: number) => pad.t + ph - (p / pdfMax) * ph;

  ctx.strokeStyle = 'rgba(255,255,255,0.04)';
  ctx.lineWidth = 0.5;
  for (let i = 0; i <= 4; i++) {
   const y = pad.t + (i / 4) * ph;
   ctx.beginPath(); ctx.moveTo(pad.l, y); ctx.lineTo(pad.l + pw, y); ctx.stroke();
  }

  ctx.fillStyle = 'rgba(245,158,11,0.15)';
  ctx.beginPath();
  ctx.moveTo(pad.l, pad.t + ph);
  for (let i = 0; i <= nPts; i++) {
   ctx.lineTo(toX(V_T_vals[i]), toY(pdf_vals[i]));
  }
  ctx.lineTo(pad.l + pw, pad.t + ph);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = '#f59e0b';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 0; i <= nPts; i++) {
   const x = toX(V_T_vals[i]), y = toY(pdf_vals[i]);
   if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.stroke();

  const defIdx = V_T_vals.findIndex(v => v >= D_val);
  if (defIdx > 0) {
   ctx.fillStyle = `rgba(220,38,38,${0.3 + 0.15 * Math.sin(animFrame * 0.08)})`;
   ctx.beginPath();
   ctx.moveTo(pad.l, pad.t + ph);
   for (let i = 0; i < defIdx; i++) {
    ctx.lineTo(toX(V_T_vals[i]), toY(pdf_vals[i]));
   }
   ctx.lineTo(toX(D_val), pad.t + ph);
   ctx.closePath();
   ctx.fill();

   ctx.strokeStyle = '#dc2626';
   ctx.lineWidth = 2;
   ctx.setLineDash([5, 3]);
   ctx.beginPath();
   ctx.moveTo(toX(D_val), pad.t);
   ctx.lineTo(toX(D_val), pad.t + ph);
   ctx.stroke();
   ctx.setLineDash([]);

   ctx.fillStyle = '#dc2626';
   ctx.font = '8px monospace';
   ctx.textAlign = 'center';
   ctx.fillText('D = ' + D_val.toFixed(0), toX(D_val), pad.t + ph + 12);
  }

  ctx.fillStyle = 'rgba(255,255,255,0.3)';
  ctx.font = '9px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('Asset Value V_T at Maturity', pad.l + pw / 2, H - 4);

  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  ctx.font = '8px monospace';
  ctx.textAlign = 'left';
  ctx.fillText('\u25cf f(V_T) PD: ' + (result.PD * 100).toFixed(2) + '%', pad.l + 4, pad.t + 10);

  const pulse = 0.5 + 0.5 * Math.sin(animFrame * 0.04);
  ctx.fillStyle = `rgba(220,38,38,${0.5 * pulse})`;
  ctx.font = 'bold 10px monospace';
  ctx.textAlign = 'right';
  ctx.fillText('PD = ' + (result.PD * 100).toFixed(2) + '%', pad.l + pw - 4, pad.t + ph - 4);
 }, [result]);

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

const SpreadSplineCanvas: React.FC<{ spreads: { maturities: number[]; spreads: number[] }[]; animFrame: number }> = ({ spreads, animFrame }) => {
 const canvasRef = useRef<HTMLCanvasElement>(null);
 const draw = useCallback(() => {
  const canvas = canvasRef.current;
  if (!canvas || spreads.length === 0 || spreads[0].maturities.length === 0) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const W = canvas.width, H = canvas.height;
  const pad = { t: 14, b: 20, l: 36, r: 10 };
  const pw = W - pad.l - pad.r, ph = H - pad.t - pad.b;

  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = '#0a0b0d';
  ctx.fillRect(0, 0, W, H);

  const sp = spreads[0];
  const sMin = 0;
  const sMax = max(...sp.spreads) * 1.2;
  const tMin = sp.maturities[0], tMax = sp.maturities[sp.maturities.length - 1];
  const toX = (t: number) => pad.l + ((t - tMin) / (tMax - tMin)) * pw;
  const toY = (v: number) => pad.t + ph - (v / sMax) * ph;

  ctx.strokeStyle = 'rgba(255,255,255,0.04)';
  ctx.lineWidth = 0.5;
  for (let i = 0; i <= 4; i++) {
   const y = pad.t + (i / 4) * ph;
   ctx.beginPath(); ctx.moveTo(pad.l, y); ctx.lineTo(pad.l + pw, y); ctx.stroke();
  }

  ctx.fillStyle = 'rgba(245,158,11,0.10)';
  ctx.beginPath();
  ctx.moveTo(pad.l, pad.t + ph);
  for (let i = 0; i < sp.maturities.length; i++) {
   ctx.lineTo(toX(sp.maturities[i]), toY(sp.spreads[i]));
  }
  ctx.lineTo(pad.l + pw, pad.t + ph);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = '#f59e0b';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 0; i < sp.maturities.length; i++) {
   const x = toX(sp.maturities[i]), y = toY(sp.spreads[i]);
   if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.stroke();

  const pulse = 0.6 + 0.4 * Math.sin(animFrame * 0.03);
  for (let i = 0; i < sp.maturities.length; i++) {
   ctx.fillStyle = `rgba(245,158,11,${0.3 * pulse})`;
   ctx.beginPath();
   ctx.arc(toX(sp.maturities[i]), toY(sp.spreads[i]), 2.5, 0, 2 * PI);
   ctx.fill();
  }

  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  ctx.font = '8px monospace';
  ctx.textAlign = 'left';
  ctx.fillText('Credit Spread (bps)', pad.l + 4, pad.t + 10);
 }, [spreads]);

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
 decimals?: number; suffix?: string; onChange: (v: number) => void; accentColor?: string; desc?: string;
}> = ({ label, symbol, value, min, max, step, decimals = 3, suffix = '', onChange, accentColor = '#10b981', desc }) => {
 const pct = ((value - min) / (max - min)) * 100;
 const displayVal = decimals === 0 ? value.toString() : value.toFixed(decimals);
 return (
  <div className="space-y-1">
   <div className="flex items-center justify-between">
    <span className="text-base font-semibold tracking-wide text-white/40 font-mono">{symbol}</span>
    <span className="text-sm text-white font-bold font-mono">{displayVal}{suffix}</span>
   </div>
   {desc && <p className="text-[10px] text-white/40 font-mono leading-tight">{desc}</p>}
   <div className="flex items-center gap-3">
    <input type="range" min={min} max={max} step={step} value={value}
     onChange={e => onChange(parseFloat(e.target.value))}
     className="flex-1 h-1.5 appearance-none rounded-none cursor-pointer"
     style={{
      background: `linear-gradient(to right, ${accentColor} ${pct}%, rgba(255,255,255,0.06) ${pct}%)`,
      outline: 'none',
     }}
    />
    <input type="text" value={displayVal}
     onChange={e => {
      const v = parseFloat(e.target.value);
      if (!isNaN(v) && v >= min && v <= max) onChange(v);
     }}
     className="w-16 bg-[#0a0b0d] border border-white/5 rounded text-sm font-mono text-right px-2 py-1.5 outline-none focus:border-emerald-400/30 transition-colors"
     style={{ color: accentColor }}
    />
   </div>
   <style>{`input[type=range]::-webkit-slider-thumb { -webkit-appearance: none; width: 14px; height: 14px; border-radius: 0%; background: ${accentColor}; cursor: pointer; border: 2px solid #0a0b0d; } input[type=range]::-moz-range-thumb { width: 14px; height: 14px; border-radius: 0%; background: ${accentColor}; cursor: pointer; border: 2px solid #0a0b0d; }`}</style>
  </div>
 );
};

const MetricBlock: React.FC<{ label: string; value: string; color?: string; sub?: string }> = ({ label, value, color = '#10b981', sub }) => (
 <div className="bg-[#0a0b0d] border border-white/5 rounded-none p-4 text-center">
  <p className="text-xs text-white/40 font-mono uppercase tracking-wider mb-1">{label}</p>
  <p className="text-2xl font-extrabold font-mono tracking-tight" style={{ color, textShadow: `0 0 20px ${color}33` }}>
   {value}
  </p>
  {sub && <p className="text-[10px] text-white/40 font-mono mt-1">{sub}</p>}
 </div>
);

const RatingBadge: React.FC<{ rating: string; color: string; PD: number }> = ({ rating, color, PD }) => (
 <div className="bg-[#0a0b0d] border border-white/5 rounded-none p-4 text-center">
  <p className="text-xs text-white/40 font-mono uppercase tracking-wider mb-1">Credit Rating Equivalent</p>
  <p className="text-3xl font-extrabold font-mono tracking-tight" style={{ color, textShadow: `0 0 24px ${color}44` }}>
   {rating}
  </p>
  <p className="text-[10px] text-white/40 font-mono mt-1">PD: {(PD * 100).toFixed(3)}%</p>
 </div>
);

export const MertonWorkspace: React.FC<{ onBack?: () => void }> = ({ onBack }) => {
 const [E0_val, setE0] = useState(200);
 const [sigmaE, setSigmaE] = useState(0.35);
 const [leverage, setLeverage] = useState(1.5);
 const [mu_pct, setMu] = useState(8.0);
 const [T_years, setT_years] = useState(5.0);
 const [r_pct, setR] = useState(5.0);
 const [animFrame, setAnimFrame] = useState(0);
 const [running, setRunning] = useState(false);

 const mu = mu_pct / 100;
 const r = r_pct / 100;
 const D = E0_val * leverage;

 const result = useMemo(() => {
  setRunning(true);
  const t0 = performance.now();
  const { V0, sigmaV, converged } = calibrateMerton(E0_val, sigmaE, D, r, T_years);
  const DD = distanceToDefault(V0, D, mu, sigmaV, T_years);
  const PD = normalCDF(-DD);
  const B0 = V0 - E0_val;
  const spread = creditSpreadFunc(V0, E0_val, D, r, T_years);
  const rating = ratingFromPD(PD);

  const { paths, timeAxis, defaultBarrier, meanPath } = simulateAssetPaths(V0, sigmaV, mu, D, T_years, 200, 80);
  const renderPaths = paths.slice(0, 50);
  const spreadSpline = computeCreditSpreadSpline(V0, E0_val, D, r);

  const elapsed = performance.now() - t0;
  setRunning(false);
  return {
   V0, sigmaV, DD, PD, rating: rating.rating, ratingColor: rating.color,
   B0, creditSpread: spread, converged,
   paths, renderPaths, timeAxis, defaultBarrier, meanPath,
   spreadSpline, D, mu, T: T_years, latencyMs: elapsed,
  };
 }, [E0_val, sigmaE, leverage, mu, T_years, r]);

 const nPaths = result.renderPaths.length;

 useEffect(() => {
  let id: number;
  const loop = () => { setAnimFrame(f => f + 1); id = requestAnimationFrame(loop); };
  id = requestAnimationFrame(loop);
  return () => cancelAnimationFrame(id);
 }, []);

 return (
  <div className="h-full w-full overflow-y-auto custom-scrollbar antialiased" style={{ backgroundColor: '#0a0b0d' }}>
   <div className="max-w-7xl mx-auto px-4 sm:px-8 py-6 space-y-5">
    <div className="flex items-center gap-4 flex-wrap">
     {onBack && (
      <button onClick={onBack}
       className="flex items-center gap-1.5 px-3 py-2 rounded-none text-sm font-bold uppercase tracking-wider text-white/40 hover:text-cyan-400 transition-all"
       style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)' }}>
       <ArrowLeft size={14} /> Back
      </button>
     )}
     <div className="w-11 h-11 rounded-none flex items-center justify-center text-lg font-bold"
      style={{
       background: 'linear-gradient(135deg, rgba(16,185,129,0.15), rgba(220,38,38,0.1))',
       border: '1px solid rgba(16,185,129,0.2)',
       boxShadow: "none",
       color: '#10b981',
      }}>
      MC
     </div>
     <div>
      <h1 className="text-xl font-bold text-white tracking-tight flex items-center gap-2 flex-wrap">
       Merton's Structural Credit Model
       <span className="text-xs bg-[#0a0b0d] border border-white/5 text-white/40 px-1.5 py-0.5 rounded uppercase tracking-widest font-mono" style={{ color: '#10b981', borderColor: 'rgba(16,185,129,0.15)' }}>
        FIRM-VALUE DEFAULT FRAMEWORK
       </span>
      </h1>
      <p className="text-sm text-white/40">Equity as a call option on firm assets &mdash; structural distance-to-default and credit spread analytics</p>
     </div>
     <div className="ml-auto hidden sm:flex items-center gap-3">
      <div className={`w-1.5 h-1.5 rounded-none ${running ? 'bg-yellow-400 animate-pulse' : 'bg-[#10b981]'}`}
       style={{ boxShadow: "none" }} />
      <span className="text-[10px] font-mono text-white/40">LATENCY:</span>
      <span className="text-xs font-mono font-bold text-[#10b981]">{result.latencyMs.toFixed(1)}ms</span>
     </div>
    </div>

    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
     <div className="lg:col-span-12 bg-[#0a0b0d] border border-white/5 rounded-none p-6 text-center">
      <div className="text-xs text-white/40 font-mono uppercase tracking-widest mb-4">
       Governing Equations &mdash; Merton Structural Credit Model
      </div>
      <div className="space-y-2">
       <div className="pb-2 border-b border-white/5">
        <p className="text-xs text-[#10b981] font-mono uppercase tracking-wider mb-2">Firm Value Dynamics (Risk-Neutral GBM)</p>
        <div className="flex items-center justify-center gap-1.5 flex-wrap text-base sm:text-lg leading-relaxed font-mono">
         <span className="text-white font-semibold">dV</span>
         <span className="text-sm text-white/40 align-sub">t</span>
         <span className="text-white font-semibold"> = r V</span>
         <span className="text-sm text-white/40 align-sub">t</span>
         <span className="text-white font-semibold"> dt + </span>
         <span className="text-[#f43f5e] font-bold">&sigma;</span>
         <span className="text-sm text-white/40 align-sub">V</span>
         <span className="text-white font-semibold"> V</span>
         <span className="text-sm text-white/40 align-sub">t</span>
         <span className="text-white font-semibold"> dW</span>
         <span className="text-sm text-white/40 align-sub">t</span>
        </div>
       </div>
       <div className="pb-2 border-b border-white/5">
        <p className="text-xs text-[#fbbf24] font-mono uppercase tracking-wider mb-2">Equity as a Call Option on Assets</p>
        <div className="flex items-center justify-center gap-1.5 flex-wrap text-sm sm:text-base leading-relaxed font-mono">
         <span className="text-white font-semibold">E</span>
         <span className="text-sm text-white/40 align-sub">0</span>
         <span className="text-white font-semibold"> = V</span>
         <span className="text-sm text-white/40 align-sub">0</span>
         <span className="text-white font-semibold"> N(d</span>
         <span className="text-sm text-white/40 align-sub">1</span>
         <span className="text-white font-semibold">) &minus; D e</span>
         <span className="text-sm text-white/40 align-sub">&minus;rT</span>
         <span className="text-white font-semibold"> N(d</span>
         <span className="text-sm text-white/40 align-sub">2</span>
         <span className="text-white font-semibold">)</span>
        </div>
       </div>
       <div>
        <p className="text-xs text-[#8b5cf6] font-mono uppercase tracking-wider mb-2">Distance to Default &amp; Credit Spread</p>
        <div className="flex items-center justify-center gap-1.5 flex-wrap text-sm sm:text-base leading-relaxed font-mono">
         <span className="text-white font-semibold">DD = [ln(V</span>
         <span className="text-sm text-white/40 align-sub">0</span>
         <span className="text-white font-semibold">/D) + (&mu; &minus; &sigma;</span>
         <span className="text-sm text-white/40 align-sub">V</span>
         <span className="text-white font-semibold">&sup2;/2)T] / (&sigma;</span>
         <span className="text-sm text-white/40 align-sub">V</span>
         <span className="text-white font-semibold">&radic;T) &nbsp;&nbsp;|&nbsp;&nbsp; s = &minus;1/T ln(B</span>
         <span className="text-sm text-white/40 align-sub">0</span>
         <span className="text-white font-semibold">/D) &minus; r</span>
        </div>
       </div>
      </div>
     </div>

     <div className="lg:col-span-4 bg-[#0a0b0d] border border-white/5 rounded-none p-5 space-y-4">
      <div className="text-xs text-white font-semibold uppercase tracking-wider flex items-center gap-2">
       <Settings2 size={14} className="text-[#10b981]" />
       Market Inputs &amp; Structural Parameters
      </div>

      <div className="pb-2 border-b border-white/5">
       <p className="text-[10px] text-white/40 font-bold uppercase tracking-wider font-mono mb-2">Observable Market Data</p>
       <SliderInput label="Equity Market Cap" symbol="E&#x2080;" value={E0_val} min={10} max={1000} step={5} decimals={0} onChange={setE0} accentColor="#3b82f6" desc="Total market value of outstanding shares ($M)" />
       <SliderInput label="Equity Volatility" symbol="&sigma;<sub>E</sub>" value={sigmaE} min={0.10} max={0.80} step={0.01} decimals={2} onChange={setSigmaE} accentColor="#f43f5e" desc="Historical or implied equity vol" />
      </div>

      <div>
       <p className="text-[10px] text-white/40 font-bold uppercase tracking-wider font-mono mb-2">Capital Structure &amp; Macro Settings</p>
       <SliderInput label="Leverage Ratio Anchor" symbol="D/E&#x2080;" value={leverage} min={0.1} max={3.0} step={0.1} decimals={1} onChange={setLeverage} accentColor="#f59e0b" desc="Debt-to-equity ratio; scales the default barrier" />
       <SliderInput label="Asset Growth Drift" symbol="&mu;" value={mu_pct} min={0.0} max={25.0} step={0.5} decimals={1} suffix="%" onChange={setMu} accentColor="#10b981" desc="Real-world expected return on firm assets" />
       <SliderInput label="Time-to-Maturity" symbol="T" value={T_years} min={0.25} max={10.0} step={0.25} decimals={2} suffix="yr" onChange={setT_years} accentColor="#8b5cf6" desc="Debt maturity / default evaluation horizon" />
       <SliderInput label="Risk-Free Rate" symbol="r" value={r_pct} min={0.0} max={10.0} step={0.1} decimals={1} suffix="%" onChange={setR} accentColor="#06b6d4" desc="Continuous compounding discount factor" />
      </div>

      <div className="pt-2 border-t border-white/5/60">
       <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5">
         <Zap size={10} className="text-[#10b981]" />
         <span className="text-xs font-mono font-semibold text-[#10b981] uppercase tracking-wider">CALIBRATION</span>
        </div>
        <span className={`text-[10px] font-mono ${result.converged ? 'text-emerald-400' : 'text-rose-400'}`}>
         {result.converged ? 'CONVERGED' : 'LIMIT REACHED'}
        </span>
       </div>
      </div>
     </div>

     <div className="lg:col-span-4 space-y-5">
      <div className="grid grid-cols-2 gap-3">
       <MetricBlock label="Implied Asset Value V&#x2080;" value={result.V0.toFixed(1)} color="#10b981"
        sub={'Total firm asset value $M'} />
       <MetricBlock label="Asset Volatility &sigma;<sub>V</sub>" value={(result.sigmaV * 100).toFixed(1) + '%'} color="#f43f5e"
        sub={'True underlying asset vol'} />
      </div>

      <div className="grid grid-cols-2 gap-3">
       <MetricBlock label="Distance to Default (DD)" value={result.DD.toFixed(3)} color="#06b6d4"
        sub={'Std devs from default boundary'} />
       <MetricBlock label="Credit Spread (s)" value={(result.creditSpread * 10000).toFixed(1) + ' bps'} color="#f59e0b"
        sub={'Structural yield spread over r'} />
      </div>

      <RatingBadge rating={result.rating} color={result.ratingColor} PD={result.PD} />

      <div className="bg-[#0a0b0d] border border-white/5 rounded-none p-4">
       <div className="flex items-center gap-1.5 mb-2">
        <DollarSign size={12} className="text-[#10b981]" />
        <span className="text-[10px] font-mono text-white/40 uppercase tracking-wider">Capital Consumption Grid</span>
       </div>
       <div className="grid grid-cols-2 gap-2">
        <div className="border border-white/5 rounded-none bg-[#0a0b0d] p-2.5">
         <p className="text-[10px] font-mono text-white/40 uppercase tracking-wider">Equity (Call)</p>
         <p className="text-sm font-extrabold font-mono text-[#10b981]">{(E0_val / result.V0 * 100).toFixed(1) + '%'}</p>
         <p className="text-[8px] font-mono text-slate-600">${E0_val.toFixed(0)}M</p>
        </div>
        <div className="border border-white/5 rounded-none bg-[#0a0b0d] p-2.5">
         <p className="text-[10px] font-mono text-white/40 uppercase tracking-wider">Debt (Risk-Free - Discount)</p>
         <p className="text-sm font-extrabold font-mono text-[#f59e0b]">{(result.B0 / result.V0 * 100).toFixed(1) + '%'}</p>
         <p className="text-[8px] font-mono text-slate-600">${result.B0.toFixed(0)}M</p>
        </div>
       </div>
       <div className="mt-2 border border-white/5 rounded-none bg-[#0a0b0d] p-2">
        <p className="text-[10px] font-mono text-white/40 uppercase tracking-wider">Implied Debt Discount</p>
        <p className="text-sm font-extrabold font-mono text-rose-400">
         {((D - result.B0) / D * 100).toFixed(2) + '%'}
        </p>
        <p className="text-[8px] font-mono text-slate-600">
         Discount from face value of ${D.toFixed(0)}M due to credit risk
        </p>
       </div>
      </div>

      <div className="flex items-center justify-between pt-2 border-t border-white/5/60">
       <div className="flex items-center gap-1.5">
        <Play size={10} className="text-[#10b981]" />
        <span className="text-xs font-mono font-semibold text-[#10b981] uppercase tracking-wider">Simulated Paths</span>
       </div>
       <span className="text-xs font-mono text-white/40">{nPaths} / 200</span>
      </div>
     </div>

     <div className="lg:col-span-4 bg-[#0a0b0d] border border-white/5 rounded-none p-5 space-y-4">
      <div className="flex items-center justify-between border-b border-white/5 pb-2">
       <div>
        <h2 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2">
         <Activity size={14} className="text-[#10b981]" />
         Visualization Suite
        </h2>
        <p className="text-[10px] font-mono text-white/40 uppercase tracking-widest">Asset Boundary Simulator &bull; Default Density Envelope</p>
       </div>
      </div>

      <div className="bg-[#0a0b0d] border border-white/5 rounded-none p-1">
       <p className="text-[10px] font-mono text-white/40 mb-0.5 text-center">
        Asset Value Path Simulation &mdash; {nPaths} MC paths &bull; T = {T_years.toFixed(1)}yr
       </p>
       <div style={{ height: 200 }}>
        <AssetBoundaryCanvas result={result} animFrame={animFrame} />
       </div>
      </div>

      <div className="bg-[#0a0b0d] border border-white/5 rounded-none p-1">
       <p className="text-[10px] font-mono text-white/40 mb-0.5 text-center">
        Log-Normal Asset Value Distribution at Maturity &mdash; PD shaded in red
       </p>
       <div style={{ height: 160 }}>
        <DefaultDensityCanvas result={result} animFrame={animFrame} />
       </div>
      </div>

      <div className="bg-[#0a0b0d] border border-white/5 rounded-none p-1">
       <p className="text-[10px] font-mono text-white/40 mb-0.5 text-center">
        Credit Spread Term Structure &mdash; structural spreads across maturities
       </p>
       <div style={{ height: 100 }}>
        <SpreadSplineCanvas spreads={result.spreadSpline} animFrame={animFrame} />
       </div>
      </div>

      <div className="text-xs font-mono text-white/40 bg-[#0a0b0d] p-3 rounded-none border border-white/5 leading-relaxed text-center">
       <span className="text-white/40 font-bold">Interactive Physics:</span> Cranking <span className="text-[#f59e0b] font-bold">D/E&#x2080;</span> shifts the Crimson default barrier up toward the Emerald asset path, expanding the red PD zone. Spiking <span className="text-[#f43f5e] font-bold">&sigma;<sub>E</sub></span> widens the Amber density tail across the barrier.
      </div>
     </div>
    </div>
   </div>
   <style>{`.blink { animation: blinkWarning 1.2s ease-in-out infinite; } @keyframes blinkWarning { 0%, 100% { opacity: 1; } 50% { opacity: 0.4; } }`}</style>
  </div>
 );
};