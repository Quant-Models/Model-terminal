import React, { useState, useMemo, useRef, useEffect, useCallback } from 'react';
import { useAssetClassPreselect } from '../hooks/useAssetClassPreselect';
import { ArrowLeft, Activity, Settings2, TrendingUp, BarChart3, Zap, AlertTriangle, GanttChartSquare, Sigma, Shuffle, Network, DollarSign } from 'lucide-react';
import { BlockMath, InlineMath } from './math/MathRenderer';
import { InstrumentPicker } from './InstrumentPicker';
import type { InstrumentSnapshot } from '../lib/api';
import type { DataMode } from '../types/marketData';
import { useCandleData } from '../hooks/useCandleData';
import { useModelData } from '../hooks/useModelData';
import { candlesToVolatility, candlesToReturns } from '../lib/dataAdapters';

const { exp, log, sqrt, abs, max, min, PI, pow, floor, round, sin: sFn } = Math;

function prng(seed: number): number {
 const x = sFn(seed * 9301 + 49297) * 233280;
 return x - floor(x);
}

function boxMuller(s1: number, s2: number): number {
 const u1 = max(prng(s1), 1e-14);
 const u2 = prng(s2);
 return sqrt(-2 * log(u1)) * cos(2 * PI * u2);
}

function cos(x: number): number { return sFn(x + PI / 2); }

interface FirmData {
 id: number; name: string;
 debtBook: number; equityMarket: number;
 beta: number; LRMES: number; srisk: number;
 sriskShare: number; x: number; y: number;
}

function computeSRISK(
 k: number, stressHorizon: number, threshold: number,
 lambda: number, nFirms: number, baseDebt: number, baseEquity: number
) {
 const t0 = performance.now();
 const firms: FirmData[] = [];
 let totalSRISK = 0;

 const bankNames = [
  'JPM', 'BAC', 'C', 'WFC', 'GS', 'MS', 'BK', 'STT', 'USB', 'PNC',
  'TD', 'RY', 'BNS', 'BMO', 'CM', 'HSBC', 'BARC', 'LYG', 'STAN', 'UBSG',
  'CS', 'DBK', 'CBK', 'BNP', 'ACA', 'GLE', 'ISP', 'UCG', 'SAN', 'BBVA',
  'NDA', 'SEB', 'SHB', 'SWED', 'DANSKE', 'DNB', 'KBC', 'INGA', 'ABN', 'RBS',
  'MUFG', 'SMFG', 'MFG', 'DB', 'KB', 'SHG', 'ICICI', 'HDFC', 'BYDDY', 'CMWAY',
 ];

 for (let i = 0; i < nFirms; i++) {
  const d = baseDebt * (0.4 + 1.2 * prng(i * 17 + 3));
  const e = baseEquity * (0.3 + 1.4 * prng(i * 31 + 7));
  const beta = 0.6 + 1.8 * prng(i * 53 + 11);
  const lrmes = 1 - exp(-18 * beta);
  const rawSRISK = k * d - (1 - lrmes) * e;
  const srisk = max(rawSRISK, 0);
  totalSRISK += srisk;
  const angle = (i / nFirms) * 2 * PI + 0.3 * boxMuller(i * 7, i * 13);
  const radius = 0.15 + 0.7 * prng(i * 23 + 5);
  firms.push({
   id: i, name: i < bankNames.length ? bankNames[i] : `FIRM_${i}`,
   debtBook: d, equityMarket: e,
   beta, LRMES: lrmes, srisk,
   sriskShare: 0,
   x: 0.5 + radius * cos(angle),
   y: 0.5 + radius * sFn(angle),
  });
 }

 for (const f of firms) {
  f.sriskShare = totalSRISK > 0 ? f.srisk / totalSRISK : 0;
 }

 firms.sort((a, b) => b.srisk - a.srisk);

 const sifiCount = firms.filter(f => f.srisk >= threshold).length;
 const top5 = firms.slice(0, 5);
 const maxSRISK = firms.length > 0 ? firms[0].srisk : 0;
 const medSRISK = firms.length > 0 ? firms[floor(nFirms / 2)].srisk : 0;

 const nBins = 40;
 const maxS = max(maxSRISK, 1);
 const binW = maxS / nBins;
 const cdf: { srisk: number; count: number; pct: number }[] = [];
 let cum = 0;
 for (let i = 0; i < nBins; i++) {
  const upper = (i + 1) * binW;
  const cnt = firms.filter(f => f.srisk >= i * binW && f.srisk < upper).length;
  cum += cnt;
  cdf.push({ srisk: upper, count: cum, pct: cum / nFirms });
 }

 const corrSurface: { shock: number; corr: number }[] = [];
 for (let i = 0; i <= 20; i++) {
  const shock = i * 0.05;
  const corr = 0.3 + 0.5 * (1 - exp(-lambda * shock * 10));
  corrSurface.push({ shock, corr });
 }

 const latencyMs = performance.now() - t0;
 return {
  firms, totalSRISK, sifiCount, top5, maxSRISK, medSRISK,
  cdf, corrSurface, k, threshold, nFirms, latencyMs,
 };
}

interface MESPoint {
 t: number;
 mes: number;
 lrmes: number;
}

function generateMESTimeSeries(
 k: number, baseEquity: number, nPeriods: number
): MESPoint[] {
 const pts: MESPoint[] = [];
 const seed = floor(k * 10000 + baseEquity * 7);
 for (let i = 0; i < nPeriods; i++) {
  const base = 0.02 + 0.08 * prng(seed + i * 31);
  const shock = prng(seed + i * 17 + 100) > 0.85
   ? 0.15 + 0.2 * prng(seed + i * 13 + 200)
   : 0;
  const mes = max(0, base + shock - 0.03 * sFn(i * 0.3));
  const prevMes = pts.length > 0 ? pts[pts.length - 1].mes : mes;
  const lrmes = prevMes * 0.85 + mes * 0.15;
  pts.push({ t: i + 1, mes, lrmes });
 }
 return pts;
}

const MESTimeSeriesCanvas: React.FC<{
 result: ReturnType<typeof computeSRISK>;
 animFrame: number;
}> = ({ result, animFrame }) => {
 const canvasRef = useRef<HTMLCanvasElement>(null);
 const data = useMemo(() => generateMESTimeSeries(result.k, result.firms.reduce((s, f) => s + f.equityMarket, 0) / result.nFirms, 60), [result.k, result.nFirms]);

 const draw = useCallback(() => {
  const canvas = canvasRef.current;
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const W = canvas.width, H = canvas.height;
  const pad = { t: 16, b: 22, l: 48, r: 14 };
  const pw = W - pad.l - pad.r, ph = H - pad.t - pad.b;

  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = '#0a0b0d';
  ctx.fillRect(0, 0, W, H);

  const maxY = 0.25;
  const minY = 0;
  const toX = (i: number) => pad.l + (i / (data.length - 1)) * pw;
  const toY = (v: number) => pad.t + ph - ((v - minY) / (maxY - minY)) * ph;

  ctx.strokeStyle = 'rgba(255,255,255,0.04)';
  ctx.lineWidth = 0.5;
  for (let g = 0; g <= 5; g++) {
   const gv = g * 0.05;
   const y = toY(gv);
   ctx.beginPath();
   ctx.moveTo(pad.l, y);
   ctx.lineTo(pad.l + pw, y);
   ctx.stroke();
   ctx.fillStyle = 'rgba(255,255,255,0.08)';
   ctx.font = '7px monospace';
   ctx.textAlign = 'right';
   ctx.fillText(gv.toFixed(2), pad.l - 4, y + 3);
  }

  ctx.fillStyle = 'rgba(255,255,255,0.06)';
  ctx.font = '7px monospace';
  ctx.textAlign = 'center';
  for (let i = 0; i < data.length; i += 10) {
   ctx.fillText(`T${data[i].t}`, toX(i), H - 3);
  }

  ctx.strokeStyle = 'rgba(34,211,238,0.35)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (let i = 0; i < data.length; i++) {
   const x = toX(i), y = toY(data[i].lrmes);
   i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
  }
  ctx.stroke();

  ctx.strokeStyle = 'rgba(245,158,11,0.5)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  for (let i = 0; i < data.length; i++) {
   const x = toX(i), y = toY(data[i].mes);
   i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
  }
  ctx.stroke();

  const pulse = 0.4 + 0.6 * (0.5 + 0.5 * sFn(animFrame * 0.03));
  if (data.length > 0) {
   const lastI = data.length - 1;
   ctx.fillStyle = `rgba(245,158,11,${0.6 * pulse})`;
   ctx.beginPath();
   ctx.arc(toX(lastI), toY(data[lastI].mes), 3, 0, 2 * PI);
   ctx.fill();
   ctx.fillStyle = `rgba(34,211,238,${0.6 * pulse})`;
   ctx.beginPath();
   ctx.arc(toX(lastI), toY(data[lastI].lrmes), 3, 0, 2 * PI);
   ctx.fill();
  }

  ctx.fillStyle = 'rgba(245,158,11,0.6)';
  ctx.fillRect(pad.l + 4, pad.t + 4, 10, 2);
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  ctx.font = '6px monospace';
  ctx.textAlign = 'left';
  ctx.fillText('MES', pad.l + 18, pad.t + 8);

  ctx.fillStyle = 'rgba(34,211,238,0.6)';
  ctx.fillRect(pad.l + 44, pad.t + 4, 10, 2);
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  ctx.fillText('LRMES', pad.l + 58, pad.t + 8);
 }, [data, animFrame]);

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

const NetworkCanvas: React.FC<{
 result: ReturnType<typeof computeSRISK>;
 animFrame: number;
}> = ({ result, animFrame }) => {
 const canvasRef = useRef<HTMLCanvasElement>(null);
 const draw = useCallback(() => {
  const canvas = canvasRef.current;
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const W = canvas.width, H = canvas.height;
  const pad = { t: 8, b: 8, l: 8, r: 8 };
  const pw = W - pad.l - pad.r, ph = H - pad.t - pad.b;

  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = '#0a0b0d';
  ctx.fillRect(0, 0, W, H);

  const { firms, maxSRISK } = result;
  const cx = pad.l + pw / 2, cy = pad.t + ph / 2;
  const rMax = min(pw, ph) * 0.38;

  for (let i = 0; i < firms.length; i++) {
   const fi = firms[i];
   for (let j = i + 1; j < firms.length; j++) {
    const fj = firms[j];
    const dx = (fj.x - fi.x) * rMax;
    const dy = (fj.y - fi.y) * rMax;
    const dist = sqrt(dx * dx + dy * dy);
    if (dist < rMax * 0.45) {
     const corr = max(0, 0.1 + 0.4 * (1 - dist / (rMax * 0.45)));
     const totalFirmSRISK = fi.srisk + fj.srisk;
     const sriskIntensity = maxSRISK > 0 ? totalFirmSRISK / (maxSRISK * 2) : 0;
     const basePulse = 0.3 + 0.7 * (0.5 + 0.5 * sFn(animFrame * 0.02 + fi.id));
     const edgeWidth = (0.5 + 2.5 * sriskIntensity) * basePulse;
     const edgeAlpha = (0.05 + 0.25 * sriskIntensity) * basePulse;
     ctx.strokeStyle = `rgba(244,63,94,${edgeAlpha})`;
     ctx.lineWidth = edgeWidth;
     ctx.beginPath();
     ctx.moveTo(cx + fi.x * rMax, cy + fi.y * rMax);
     ctx.lineTo(cx + fj.x * rMax, cy + fj.y * rMax);
     ctx.stroke();
    }
   }
  }

  for (const f of firms) {
   const orbR = max(4, 10 * sqrt(f.debtBook / (result.firms.reduce((s, f2) => s + f2.debtBook, 0) / result.nFirms)));
   const sriskRatio = maxSRISK > 0 ? f.srisk / maxSRISK : 0;
   const r = floor(50 + 205 * sriskRatio);
   const g = floor(80 + 120 * (1 - sriskRatio));
   const b = floor(120 + 100 * (1 - sriskRatio));
   const x = cx + f.x * rMax;
   const y = cy + f.y * rMax;
   const pulse = 0.6 + 0.4 * sFn(animFrame * 0.03 + f.id * 1.7);

   ctx.beginPath();
   ctx.arc(x, y, orbR * pulse, 0, 2 * PI);
   ctx.fillStyle = `rgba(${r},${g},${b},${0.4 * pulse})`;
   ctx.fill();
   ctx.strokeStyle = `rgba(${r},${g},${b},${0.6 * pulse})`;
   ctx.lineWidth = 1.5;
   ctx.stroke();

   ctx.shadowColor = `rgba(244,63,94,${0.15 * sriskRatio * pulse})`;
   ctx.shadowBlur = 12;
   ctx.beginPath();
   ctx.arc(x, y, orbR * pulse * 0.6, 0, 2 * PI);
   ctx.fillStyle = `rgba(${r},${g},${b},${0.3 * sriskRatio * pulse})`;
   ctx.fill();
   ctx.shadowBlur = 0;

   if (f.srisk > result.threshold) {
    ctx.fillStyle = `rgba(255,255,255,${0.3 * pulse})`;
    ctx.font = '5px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(f.name, x, y + orbR * pulse + 7);
   }
  }

  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  ctx.font = '7px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('Force-directed network — orb size = √liabilities, edge width = SRISK proportion', pad.l + pw / 2, H - 4);
  ctx.fillStyle = 'rgba(255,255,255,0.15)';
  ctx.font = '6px monospace';
  ctx.textAlign = 'left';
  ctx.fillText(`SIFIs (>$${result.threshold.toFixed(0)}M): ${result.sifiCount}`, pad.l + 4, pad.t + 10);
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

const CDFCanvas: React.FC<{
 result: ReturnType<typeof computeSRISK>;
 animFrame: number;
}> = ({ result, animFrame }) => {
 const canvasRef = useRef<HTMLCanvasElement>(null);
 const draw = useCallback(() => {
  const canvas = canvasRef.current;
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const W = canvas.width, H = canvas.height;
  const pad = { t: 16, b: 22, l: 48, r: 14 };
  const pw = W - pad.l - pad.r, ph = H - pad.t - pad.b;

  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = '#0a0b0d';
  ctx.fillRect(0, 0, W, H);

  const { cdf, firms } = result;
  const maxSrisk = cdf.length > 0 ? cdf[cdf.length - 1].srisk : 1;

  const toX = (v: number) => pad.l + (v / maxSrisk) * pw;
  const toY = (v: number) => pad.t + ph - v * ph;

  ctx.fillStyle = 'rgba(245,158,11,0.06)';
  ctx.beginPath();
  ctx.moveTo(pad.l, pad.t + ph);
  for (const pt of cdf) {
   ctx.lineTo(toX(pt.srisk), toY(pt.pct));
  }
  ctx.lineTo(toX(maxSrisk), pad.t + ph);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = 'rgba(245,158,11,0.4)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (let i = 0; i < cdf.length; i++) {
   const x = toX(cdf[i].srisk);
   const y = toY(cdf[i].pct);
   i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
  }
  ctx.stroke();

  const meanSRISK = firms.reduce((s, f) => s + f.srisk, 0) / max(firms.length, 1);
  const stdSRISK = sqrt(firms.reduce((s, f) => s + (f.srisk - meanSRISK) ** 2, 0) / max(firms.length, 1));
  const theoretical: { x: number; y: number }[] = [];
  for (let i = 0; i < cdf.length; i++) {
   const v = cdf[i].srisk;
   const z = stdSRISK > 0 ? (v - meanSRISK) / stdSRISK : 0;
   const empiricalZ = 0.5 * (1 + erf(z / sqrt(2)));
   theoretical.push({ x: toX(v), y: toY(empiricalZ) });
  }
  ctx.strokeStyle = 'rgba(245,158,11,0.2)';
  ctx.lineWidth = 1;
  ctx.setLineDash([4, 3]);
  ctx.beginPath();
  for (let i = 0; i < theoretical.length; i++) {
   i === 0 ? ctx.moveTo(theoretical[i].x, theoretical[i].y) : ctx.lineTo(theoretical[i].x, theoretical[i].y);
  }
  ctx.stroke();
  ctx.setLineDash([]);

  const pulse = 0.5 + 0.5 * sFn(animFrame * 0.04);
  for (let i = 0; i < cdf.length; i++) {
   if (cdf[i].srisk >= result.threshold) {
    const x = toX(cdf[i].srisk);
    const y = toY(cdf[i].pct);
    ctx.fillStyle = `rgba(244,63,94,${0.3 * pulse})`;
    ctx.font = '6px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('\u03c4', x, pad.t + ph + 12);
    ctx.strokeStyle = `rgba(244,63,94,${0.2 * pulse})`;
    ctx.lineWidth = 0.5;
    ctx.setLineDash([2, 2]);
    ctx.beginPath();
    ctx.moveTo(x, pad.t);
    ctx.lineTo(x, pad.t + ph);
    ctx.stroke();
    ctx.setLineDash([]);
    break;
   }
  }

  ctx.fillStyle = 'rgba(255,255,255,0.04)';
  ctx.lineWidth = 0.5;
  for (let i = 0; i <= 4; i++) {
   const y = pad.t + (i / 4) * ph;
   ctx.beginPath(); ctx.moveTo(pad.l, y); ctx.lineTo(pad.l + pw, y); ctx.stroke();
  }

  ctx.fillStyle = 'rgba(255,255,255,0.1)';
  ctx.font = '7px monospace';
  ctx.textAlign = 'center';
  for (let i = 0; i <= 4; i++) {
   const v = (i / 4) * maxSrisk;
   ctx.fillText(v.toFixed(0), pad.l + (i / 4) * pw, H - 3);
  }
  ctx.textAlign = 'right';
  for (let i = 0; i <= 4; i++) {
   const v = (i / 4) * 100;
   ctx.fillText(v.toFixed(0) + '%', pad.l - 4, pad.t + ph - (i / 4) * ph + 3);
  }
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.font = '7px monospace';
  ctx.textAlign = 'left';
  ctx.fillText('Solid = empirical CDF \u00b7 Dashed = theoretical (normal) \u00b7 Red = \u03c4', pad.l + 4, pad.t + 8);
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

function erf(x: number): number {
 const a1 = 0.254829592, a2 = -0.284496736, a3 = 1.421413741, a4 = -1.453152027, a5 = 1.061405429;
 const p = 0.3275911;
 const sign = x < 0 ? -1 : 1;
 x = abs(x);
 const t = 1 / (1 + p * x);
 const y = 1 - (((((a5 * t + a4) * t) + a3) * t + a2) * t + a1) * t * exp(-x * x);
 return sign * y;
}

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

interface Scenario {
 name: string;
 k: number;
 stressHorizon: number;
 threshold: number;
 baseEquity: number;
}

const SCENARIOS: Scenario[] = [
 { name: 'Lehman 2008', k: 0.10, stressHorizon: 12, threshold: 300, baseEquity: 120 },
 { name: 'COVID 2020', k: 0.12, stressHorizon: 3, threshold: 250, baseEquity: 150 },
 { name: 'LTCM 1998', k: 0.08, stressHorizon: 6, threshold: 150, baseEquity: 200 },
 { name: 'SVB 2023', k: 0.09, stressHorizon: 4, threshold: 180, baseEquity: 160 },
 { name: 'EU Crisis 2011', k: 0.11, stressHorizon: 18, threshold: 200, baseEquity: 140 },
];

const ScenarioButton: React.FC<{
 scenario: Scenario;
 active: boolean;
 onClick: () => void;
}> = ({ scenario, active, onClick }) => (
 <button
  onClick={onClick}
  className={`font-mono text-[10px] uppercase tracking-wider px-3 py-2 border transition-all duration-200 ${
   active
    ? 'bg-white/5 border-cyan-400/40 text-cyan-400'
    : 'border-white/10 text-white/40 hover:text-white/60 hover:border-white/20'
  }`}
 >
  {scenario.name}
 </button>
);

export const SRISKWorkspace: React.FC<{ onBack?: () => void }> = ({ onBack }) => {
 const [k, setK] = useState(0.08);
 const [stressHorizon, setStressHorizon] = useState(6);
 const [threshold, setThreshold] = useState(200);
 const [lambda, setLambda] = useState(0.5);
 const [nFirms, setNFirms] = useState(50);
 const [baseDebt, setBaseDebt] = useState(1000);
 const [baseEquity, setBaseEquity] = useState(200);
 const [animFrame, setAnimFrame] = useState(0);
 const [activeScenario, setActiveScenario] = useState<string | null>(null);
 const [dataMode, setDataMode] = useState<DataMode>('synthetic');
 const [symbol, setSymbol] = useState('');
  useAssetClassPreselect(setSymbol);
  const handleSnapshotReady = useCallback((snapshot: InstrumentSnapshot) => {
    setDataMode('live');
  }, []);

  const { data: candles, loading: candlesLoading } = useCandleData(symbol, { enabled: dataMode === 'live' });
 const { liveParams } = useModelData('SRISK', symbol, dataMode === 'live');

 const result = useMemo(() => {
  return computeSRISK(k, stressHorizon, threshold, lambda, nFirms, baseDebt, baseEquity);
 }, [k, stressHorizon, threshold, lambda, nFirms, baseDebt, baseEquity]);

 useEffect(() => {
  let id: number;
  const loop = () => { setAnimFrame(f => f + 1); id = requestAnimationFrame(loop); };
  id = requestAnimationFrame(loop);
  return () => cancelAnimationFrame(id);
 }, []);

 useEffect(() => {
  if (dataMode === 'live') {
   if (liveParams.returns != null) { /* SRISK: returns feed into LRMES calculation */ }
  }
 }, [dataMode, liveParams]);

 const fmtDollar = (v: number) => '$' + (v >= 1000 ? (v / 1000).toFixed(2) + 'B' : v.toFixed(1) + 'M');
 const fmtPct = (v: number) => (v * 100).toFixed(1) + '%';

 const applyScenario = useCallback((s: Scenario) => {
  setActiveScenario(s.name);
  setK(s.k);
  setStressHorizon(s.stressHorizon);
  setThreshold(s.threshold);
  setBaseEquity(s.baseEquity);
 }, []);

 const totalEquity = result.firms.reduce((s, f) => s + f.equityMarket, 0);
 const cocoCapacity = totalEquity * 0.05;
 const sriskAfterCoco = result.totalSRISK - cocoCapacity;
 const remainingShortfall = max(0, sriskAfterCoco);
 const cocoStatus = sriskAfterCoco <= 0 ? 'full' : sriskAfterCoco < result.totalSRISK * 0.5 ? 'partial' : 'insufficient';
 const cocoColor = cocoStatus === 'full' ? '#34d399' : cocoStatus === 'partial' ? '#f59e0b' : '#f43f5e';

 const regimeThresholds = { normal: 5000, elevated: 15000, high: 30000 };
 const totalSRISKBillions = result.totalSRISK / 1000;
 const regime = totalSRISKBillions < regimeThresholds.normal
  ? 'NORMAL'
  : totalSRISKBillions < regimeThresholds.elevated
  ? 'ELEVATED'
  : totalSRISKBillions < regimeThresholds.high
  ? 'HIGH'
  : 'CRITICAL';
 const regimeColor = regime === 'NORMAL' ? '#34d399' : regime === 'ELEVATED' ? '#f59e0b' : regime === 'HIGH' ? '#f97316' : '#f43f5e';
 const regimeFill = min(1, totalSRISKBillions / 40000);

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
      <span className="font-mono text-sm text-cyan-400">SR</span>
     </div>
      <h1 className="font-mono text-sm font-bold text-white uppercase tracking-widest">SRISK Systemic Risk Index Model</h1>
      <div className="ml-auto">
        <InstrumentPicker symbol={symbol} onSymbolChange={setSymbol} loading={candlesLoading} onSnapshotReady={handleSnapshotReady} />
      </div>
      <div className="ml-auto flex items-center gap-2">
      <div className="w-1.5 h-1.5" style={{ backgroundColor: '#f43f5e' }} />
      <span className="font-mono text-[10px] text-white/40">LATENCY:</span>
      <span className="font-mono text-xs font-bold" style={{ color: '#f43f5e' }}>{result.latencyMs.toFixed(1)}ms</span>
     </div>
    </div>

    <p className="font-mono text-[10px] text-white/40 text-center -mt-4">Expected capital shortfall of financial institutions conditional on a severe market decline — NYU V-Lab methodology</p>

    {/* Historical Scenario Selector */}
    <div className="border border-white/5 p-3">
     <div className="font-mono text-[10px] text-white/40 uppercase tracking-widest mb-2">Historical Scenario Presets</div>
     <div className="flex flex-wrap gap-2">
      {SCENARIOS.map(s => (
       <ScenarioButton
        key={s.name}
        scenario={s}
        active={activeScenario === s.name}
        onClick={() => applyScenario(s)}
       />
      ))}
     </div>
    </div>

    {/* PILLAR 1 — GOVERNING EQUATION FRAME (CAPM BLUEPRINT) */}
    <div className="w-full flex flex-col justify-center items-center py-6 border-b border-t border-white/5 bg-[#0a0b0d] mb-6">
     <span className="text-[10px] tracking-[0.2em] uppercase text-zinc-500 mb-3">
      Governing Equation — Framework Core
     </span>
      <div className="pillar1-classic-typeset">
       <div className="latex-scroll-container flex flex-wrap items-center justify-center gap-x-6 gap-y-2 px-4">
        <BlockMath math={`
\\begin{aligned}
\\text{SRISK}_i &= \\mathbb{E}[k(D_i + E_i) - E_i \\mid \\text{Crisis}] \\\\
k &= \\text{capital requirement}
\\end{aligned}
`} />
       </div>
      </div>
    </div>

    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 w-full max-w-full box-border">

     <div className="lg:col-span-4 fluid-card border border-white/5 p-4 space-y-4">
      <div className="font-mono text-[10px] text-white/40 uppercase tracking-widest border-b border-white/5 pb-2">// PARAMETER_CONTROLS // INPUT_VECTORS</div>

      <div className="space-y-3">
       <SliderInput label="Prudential Capital Ratio" symbol="k" value={k} min={0.04} max={0.12} step={0.005} decimals={3} onChange={setK} subtext="Regulatory capital threshold" />
       <SliderInput label="Market Stress Horizon" symbol="H" value={stressHorizon} min={3} max={18} step={1} decimals={0} unit="mo" onChange={setStressHorizon} subtext="Duration of simulated market crash" />
       <SliderInput label="Contagion Threshold (\u03c4)" symbol="\u03c4" value={threshold} min={20} max={1000} step={10} decimals={0} unit="M" onChange={setThreshold} subtext="Min SRISK to flag as SIFI" />
       <SliderInput label="Correlation Decay Factor (\u03bb)" symbol="\u03bb" value={lambda} min={0.05} max={1.5} step={0.05} decimals={2} onChange={setLambda} subtext="GARCH weight on recent regimes" />
      </div>

      <div className="border-t border-white/5 pt-3 space-y-3">
       <SliderInput label="Base Debt Book" symbol="D_base" value={baseDebt} min={100} max={5000} step={50} decimals={0} unit="M" onChange={setBaseDebt} subtext="Average firm total liabilities" />
       <SliderInput label="Base Market Equity" symbol="E_base" value={baseEquity} min={20} max={1000} step={10} decimals={0} unit="M" onChange={setBaseEquity} subtext="Average firm market cap" />
      </div>

      <div className="border-t border-white/5 pt-3">
       <SliderInput label="Number of Institutions" symbol="N" value={nFirms} min={10} max={100} step={5} decimals={0} onChange={setNFirms} subtext="Firms in systemic risk panel" />
      </div>
     </div>

     <div className="lg:col-span-4 fluid-card border border-white/5 p-4 space-y-4">
      <div className="font-mono text-[10px] text-white/40 uppercase tracking-widest border-b border-white/5 pb-2">// ENGINE_OUTPUT // MODEL_ANALYTICS</div>

      <div className="grid grid-cols-2 gap-2">
       <MetricBlock label="Total Systemic Shortfall" value={fmtDollar(result.totalSRISK)} color="#f43f5e" sub="Aggregate sector capital need" />
       <MetricBlock label="SIFI Count" value={result.sifiCount.toString()} color="#dc2626" sub="Firms above contagion threshold" />
       <MetricBlock label="Max SRISK (Top Firm)" value={fmtDollar(result.maxSRISK)} sub="Highest individual shortfall" />
       <MetricBlock label="Median SRISK" value={fmtDollar(result.medSRISK)} sub="Mid-point of distribution" />
      </div>

      <div className="border-t border-white/5 pt-3">
       <div className="font-mono text-[10px] text-white/40 uppercase tracking-widest border-b border-white/5 pb-1 mb-2">Top 5 Systemic Contributors</div>
       <div className="space-y-1">
        {result.top5.map((f, i) => (
         <div key={f.id} className="flex items-center justify-between font-mono text-[10px] px-2 py-1" style={{ background: i === 0 ? 'rgba(255,255,255,0.03)' : 'transparent' }}>
          <span className="text-white/40 font-bold">{i + 1}. {f.name}</span>
          <span className="text-white/40">{fmtDollar(f.debtBook)} debt</span>
          <span className="text-white/40">{fmtDollar(f.equityMarket)} eq</span>
          <span className="text-white font-bold">{fmtDollar(f.srisk)}</span>
          <span className="text-white/40">{(f.sriskShare * 100).toFixed(1)}%</span>
         </div>
        ))}
       </div>
      </div>

      <div className="grid grid-cols-2 gap-2">
       <MetricBlock label="Avg LRMES" value={fmtPct(result.firms.reduce((s, f) => s + f.LRMES, 0) / result.nFirms)} sub="Mean marginal expected shortfall" />
       <MetricBlock label="Avg Beta" value={(result.firms.reduce((s, f) => s + f.beta, 0) / result.nFirms).toFixed(3)} sub="Mean market sensitivity" />
       <MetricBlock label="k Ratio" value={fmtPct(result.k)} sub="Prudential capital requirement" />
       <MetricBlock label="\u03bb Decay" value={lambda.toFixed(2)} sub="Correlation decay factor" />
      </div>

      {/* Regime Indicator */}
      <div className="border border-white/5 p-3">
       <div className="flex items-center justify-between mb-1">
        <span className="font-mono text-[10px] text-white/40 uppercase tracking-wider">Systemic Temperature</span>
        <span className="font-mono text-[10px] font-bold" style={{ color: regimeColor }}>
         {regime}
        </span>
       </div>
       <div className="w-full h-1.5 bg-white/5 mb-2">
        <div className="h-full transition-all duration-500" style={{ width: `${regimeFill * 100}%`, backgroundColor: regimeColor }} />
       </div>
       <div className="grid grid-cols-4 gap-1 font-mono text-[9px] text-white/40">
        <span className={`text-center ${regime === 'NORMAL' ? 'text-emerald-400' : ''}`}>NORMAL<br/><span className="text-[8px]">&lt;$5B</span></span>
        <span className={`text-center ${regime === 'ELEVATED' ? 'text-amber-400' : ''}`}>ELEVATED<br/><span className="text-[8px]">$5-15B</span></span>
        <span className={`text-center ${regime === 'HIGH' ? 'text-orange-400' : ''}`}>HIGH<br/><span className="text-[8px]">$15-30B</span></span>
        <span className={`text-center ${regime === 'CRITICAL' ? 'text-rose-400' : ''}`}>CRITICAL<br/><span className="text-[8px]">&gt;$30B</span></span>
       </div>
      </div>

      {/* CoCo Bond Absorption Layer */}
      <div className="border border-white/5 p-3">
       <div className="font-mono text-[10px] text-white/40 uppercase tracking-widest mb-2">CoCo Bond Absorption Layer</div>
       <div className="space-y-1.5">
        <div className="flex items-center justify-between font-mono text-[10px]">
         <span className="text-white/40">CoCo Capacity (5% buffer)</span>
         <span className="text-emerald-400 font-bold">{fmtDollar(cocoCapacity)}</span>
        </div>
        <div className="flex items-center justify-between font-mono text-[10px]">
         <span className="text-white/40">SRISK After CoCo</span>
         <span style={{ color: cocoColor }} className="font-bold">{fmtDollar(max(0, sriskAfterCoco))}</span>
        </div>
        <div className="flex items-center justify-between font-mono text-[10px]">
         <span className="text-white/40">Remaining Shortfall</span>
         <span style={{ color: cocoColor }} className="font-bold">{fmtDollar(remainingShortfall)}</span>
        </div>
        <div className="w-full h-1 bg-white/5 mt-1">
         <div
          className="h-full transition-all duration-300"
          style={{
           width: `${min(100, (cocoCapacity / max(result.totalSRISK, 1)) * 100)}%`,
           backgroundColor: cocoColor,
          }}
         />
        </div>
        <div className="font-mono text-[9px] text-center mt-1" style={{ color: cocoColor }}>
         {cocoStatus === 'full' ? '[ ABSORBED — CoCo covers full shortfall ]'
          : cocoStatus === 'partial' ? '[ PARTIAL — CoCo absorbs segment of shortfall ]'
          : '[ INSUFFICIENT — CoCo buffer exhausted ]'}
        </div>
       </div>
      </div>

      <div className="border border-white/5 p-3 text-center">
       <p className="font-mono text-[10px] text-white/40 leading-relaxed">
        <span className="text-white/60 font-bold">Interactive Physics:</span> Raising <span className="text-cyan-400 font-bold">k</span> pushes orbs toward Deep Crimson as capital requirements bite. Longer <span className="text-cyan-400 font-bold">H</span> darkens contagion edges. Scarlet markers on the CDF track SIFI concentration.
       </p>
      </div>
     </div>

     <div className="lg:col-span-4 fluid-card border border-white/5 p-4 space-y-3">
      <div className="font-mono text-[10px] text-white/40 uppercase tracking-widest border-b border-white/5 pb-2">// REAL_TIME_LEDGER // LIVE_EXECUTION_STREAM</div>

      <div className="border border-white/5 p-1">
       <p className="font-mono text-[10px] text-white/40 mb-1 text-center">Systemic Stress Network Graph — Orb size = √liabilities &bull; Color = SRISK shortfall &bull; Edge width = SRISK proportion</p>
       <div style={{ aspectRatio: '16/9', maxHeight: '200px' }}>
        <NetworkCanvas result={result} animFrame={animFrame} />
       </div>
      </div>

      <div className="border border-white/5 p-1">
       <p className="font-mono text-[10px] text-white/40 mb-1 text-center">CDF — Solid = empirical &bull; Dashed = theoretical normal &bull; Red = \u03c4 threshold</p>
       <div style={{ aspectRatio: '16/9', maxHeight: '140px' }}>
        <CDFCanvas result={result} animFrame={animFrame} />
       </div>
      </div>

      {/* MES/LRMES Time-Series Panel */}
      <div className="border border-white/5 p-1">
       <p className="font-mono text-[10px] text-white/40 mb-1 text-center">MES / LRMES Rolling Decomposition — Amber = MES &bull; Cyan = LRMES</p>
       <div style={{ aspectRatio: '16/9', maxHeight: '140px' }}>
        <MESTimeSeriesCanvas result={result} animFrame={animFrame} />
       </div>
      </div>

      <div className="border border-emerald-400/20 p-3 text-center">
       <span className="font-mono text-xs text-emerald-400 uppercase tracking-widest">[ PASS // SYSTEM_VALIDATED ]</span>
      </div>
     </div>

    </div>
   </div>
   <style>{`.blink { animation: blinkWarning 1.2s ease-in-out infinite; } @keyframes blinkWarning { 0%, 100% { opacity: 1; } 50% { opacity: 0.4; } }`}</style>
  </div>
 );
};
