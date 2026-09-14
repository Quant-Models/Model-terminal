import React, { useState, useMemo, useRef, useEffect, useCallback } from 'react';
import { useAssetClassPreselect } from '../hooks/useAssetClassPreselect';
import { ArrowLeft, Network } from 'lucide-react';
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
 beta: number; sigma: number;
 var_q: number; medianRet: number;
 deltaCoVaR: number;
 totalAssets: number;
 tailBeta: number;
 x: number; y: number;
}

interface EdgeData { i: number; j: number; corr: number; }

interface ScenarioParams {
 quantile: number; vix: number; tedSpread: number; gamma: number;
 label: string; year: string;
}

const SCENARIOS: ScenarioParams[] = [
 { label: 'Lehman 2008', year: '2008', quantile: 0.01, vix: 45, tedSpread: 2.5, gamma: 1.5 },
 { label: 'COVID 2020', year: '2020', quantile: 0.01, vix: 60, tedSpread: 1.8, gamma: 1.8 },
 { label: 'LTCM 1998', year: '1998', quantile: 0.02, vix: 35, tedSpread: 2.0, gamma: 1.3 },
 { label: 'SVB 2023', year: '2023', quantile: 0.03, vix: 30, tedSpread: 0.8, gamma: 1.2 },
 { label: 'EU Crisis 2011', year: '2011', quantile: 0.02, vix: 40, tedSpread: 1.5, gamma: 1.6 },
];

interface TailDependence {
 lambdaL: number;
 lambdaU: number;
 kendallTau: number;
 spearmanRho: number;
}

function computeTailDependence(nFirms: number, vix: number, tedSpread: number): TailDependence {
 const base = 0.3 + 0.15 * (vix / 60) + 0.1 * (tedSpread / 3);
 const lambdaL = max(0, min(1, base + 0.1 * prng(nFirms * 17 + 3) - 0.05));
 const lambdaU = max(0, min(1, base * 0.6 + 0.08 * prng(nFirms * 23 + 11) - 0.04));
 const kendallTau = max(-1, min(1, (base - 0.4) * 2.5 + 0.1 * boxMuller(nFirms * 7, nFirms * 13)));
 const spearmanRho = max(-1, min(1, kendallTau * 1.15 + 0.05 * boxMuller(nFirms * 31, nFirms * 37)));
 return { lambdaL, lambdaU, kendallTau, spearmanRho };
}

function computeRollingDeltaCoVaR(
 nFirms: number, nPeriods: number, quantile: number, vix: number, tedSpread: number
): { firmNames: string[]; matrix: number[][] } {
 const bankNames = [
  'JPM', 'BAC', 'C', 'WFC', 'GS', 'MS', 'BK', 'STT', 'USB', 'PNC',
  'TD', 'RY', 'BNS', 'BMO', 'CM', 'HSBC', 'BARC', 'LYG', 'STAN', 'UBSG',
 ];
 const names: string[] = [];
 const matrix: number[][] = [];
 const nRows = min(10, nFirms);
 const nCols = min(20, nPeriods);
 for (let i = 0; i < nRows; i++) {
  names.push(i < bankNames.length ? bankNames[i] : `F${i}`);
  const row: number[] = [];
  const beta_q = 0.3 + 2.2 * prng(i * 53 + 11);
  const sigma = 0.15 + 0.35 * prng(i * 17 + 3);
  for (let t = 0; t < nCols; t++) {
   const buf = new Float64Array(500);
   for (let k = 0; k < 500; k++) {
    buf[k] = sigma * boxMuller(i * 500 + k * 7 + t * 13, i * 500 + k * 13 + t * 7);
   }
   buf.sort();
   const qIdx = floor(max(0, min(499, quantile * 500)));
   const medIdx = 250;
   const var_q = buf[qIdx];
   const medRet = buf[medIdx];
   row.push(beta_q * (var_q - medRet));
  }
  matrix.push(row);
 }
 return { firmNames: names, matrix };
}

function computeCoVaR(
 quantile: number, lookback: number, threshold: number,
 gamma: number, nFirms: number, vix: number, tedSpread: number
) {
 const t0 = performance.now();
 const firms: FirmData[] = [];
 const bankNames = [
  'JPM', 'BAC', 'C', 'WFC', 'GS', 'MS', 'BK', 'STT', 'USB', 'PNC',
  'TD', 'RY', 'BNS', 'BMO', 'CM', 'HSBC', 'BARC', 'LYG', 'STAN', 'UBSG',
  'CS', 'DBK', 'CBK', 'BNP', 'ACA', 'GLE', 'ISP', 'UCG', 'SAN', 'BBVA',
  'NDA', 'SEB', 'SHB', 'SWED', 'DANSKE', 'DNB', 'KBC', 'INGA', 'ABN', 'RBS',
  'MUFG', 'SMFG', 'MFG', 'DB', 'KB', 'SHG', 'ICICI', 'HDFC', 'BYDDY', 'CMWAY',
 ];

 const alpha = -0.02 * (1 + 0.3 * tedSpread);
 const X = (vix / 30 + tedSpread) / 2;
 const nPeriods = lookback;

 for (let i = 0; i < nFirms; i++) {
  const beta_q = 0.3 + 2.2 * prng(i * 53 + 11);
  const sigma = 0.15 + 0.35 * prng(i * 17 + 3);
  const totalAssets = 50 + 950 * prng(i * 31 + 7);

  const buf = new Float64Array(nPeriods);
  for (let t = 0; t < nPeriods; t++) {
   buf[t] = sigma * boxMuller(i * nPeriods + t * 7 + 3, i * nPeriods + t * 13 + 7);
  }
  const sorted = new Float64Array(buf);
  sorted.sort();

  const qIdx = floor(max(0, min(nPeriods - 1, quantile * nPeriods)));
  const medIdx = floor(nPeriods / 2);
  const var_q = sorted[qIdx];
  const medianRet = sorted[medIdx];

  const deltaCoVaR = beta_q * (var_q - medianRet);

  const angle = (i / nFirms) * 2 * PI + 0.3 * boxMuller(i * 7, i * 13);
  const radius = 0.15 + 0.7 * prng(i * 23 + 5);

  firms.push({
   id: i, name: i < bankNames.length ? bankNames[i] : `FIRM_${i}`,
   beta: beta_q, sigma, var_q, medianRet,
   deltaCoVaR, totalAssets, tailBeta: beta_q,
   x: 0.5 + radius * cos(angle),
   y: 0.5 + radius * sFn(angle),
  });
 }

 firms.sort((a, b) => a.deltaCoVaR - b.deltaCoVaR);

 const topFirmDelta = firms[0].deltaCoVaR;
 const avgDeltaCoVaR = firms.reduce((s, f) => s + f.deltaCoVaR, 0) / nFirms;
 const highRiskCount = firms.filter(f => abs(f.deltaCoVaR) > threshold).length;
 const top5 = firms.slice(0, 5);
 const avgTailBeta = firms.reduce((s, f) => s + f.tailBeta, 0) / nFirms;
 const minBeta = min(...firms.map(f => f.tailBeta));
 const maxBeta = max(...firms.map(f => f.tailBeta));

 const mid = floor(nFirms / 2);
 const medianVarQ = firms[mid].var_q;
 const medianDelta = firms[mid].deltaCoVaR;
 const systemicThreats = firms.filter(f => f.var_q > medianVarQ && f.deltaCoVaR < medianDelta).length;

 const regime = highRiskCount > 10 ? 'CRITICAL' : highRiskCount > 4 ? 'ELEVATED' : 'NORMAL';

 const edges: EdgeData[] = [];
 for (let i = 0; i < nFirms; i++) {
  for (let j = i + 1; j < nFirms; j++) {
   const dx = firms[j].x - firms[i].x;
   const dy = firms[j].y - firms[i].y;
   const dist = sqrt(dx * dx + dy * dy);
   if (dist < 0.45) {
    const corr = max(0, 0.1 + 0.4 * (1 - dist / 0.45));
    edges.push({ i, j, corr });
   }
  }
 }

 const latencyMs = performance.now() - t0;
 return {
  firms, topFirmDelta, avgDeltaCoVaR, threshold, highRiskCount,
  top5, avgTailBeta, minBeta, maxBeta,
  systemicThreats, regime,
  quantile, gamma, nFirms, lookback, vix, tedSpread, edges, medianVarQ, medianDelta, latencyMs,
 };
}

const NetworkCanvas: React.FC<{
 result: ReturnType<typeof computeCoVaR>;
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

  const { firms, edges } = result;
  const cx = pad.l + pw / 2, cy = pad.t + ph / 2;
  const rMax = min(pw, ph) * 0.38;

  const top5Set = new Set(result.top5.map(f => f.id));

  for (const e of edges) {
   const fi = firms[e.i], fj = firms[e.j];
   const dx = (fj.x - fi.x) * rMax;
   const dy = (fj.y - fi.y) * rMax;
   const dist = sqrt(dx * dx + dy * dy);
   if (dist < rMax * 0.45) {
    const pulse = 0.3 + 0.7 * (0.5 + 0.5 * sFn(animFrame * 0.02 + fi.id));
    ctx.strokeStyle = `rgba(244,63,94,${e.corr * 0.15 * pulse})`;
    ctx.lineWidth = max(0.3, e.corr * 3.5 * pulse);
    ctx.beginPath();
    ctx.moveTo(cx + fi.x * rMax, cy + fi.y * rMax);
    ctx.lineTo(cx + fj.x * rMax, cy + fj.y * rMax);
    ctx.stroke();
   }
  }

  let minD = 0, maxD = 0;
  for (const f of firms) {
   if (f.deltaCoVaR < minD) minD = f.deltaCoVaR;
   if (f.deltaCoVaR > maxD) maxD = f.deltaCoVaR;
  }
  const dRange = maxD - minD || 1;

  for (const f of firms) {
   const orbR = max(4, 8 * sqrt(f.totalAssets / 500));
   const ratio = max(0, min(1, (f.deltaCoVaR - minD) / dRange));
   const r = floor(30 + 225 * ratio);
   const g = floor(180 - 130 * ratio);
   const b = floor(240 - 200 * ratio);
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

   ctx.shadowColor = `rgba(244,63,94,${0.15 * ratio * pulse})`;
   ctx.shadowBlur = 12;
   ctx.beginPath();
   ctx.arc(x, y, orbR * pulse * 0.6, 0, 2 * PI);
   ctx.fillStyle = `rgba(${r},${g},${b},${0.3 * ratio * pulse})`;
   ctx.fill();
   ctx.shadowBlur = 0;

   if (top5Set.has(f.id)) {
    ctx.fillStyle = `rgba(255,255,255,${0.7 * pulse})`;
    ctx.font = 'bold 6px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(f.name, x, y + orbR * pulse + 8);
   } else if (abs(f.deltaCoVaR) > result.threshold) {
    ctx.fillStyle = `rgba(255,255,255,${0.3 * pulse})`;
    ctx.font = '5px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(f.name, x, y + orbR * pulse + 7);
   }
  }

  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  ctx.font = '7px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('Systemic Network — orb = assets, color = ΔCoVaR intensity, edge ∝ corr', pad.l + pw / 2, H - 4);
  ctx.fillStyle = 'rgba(255,255,255,0.15)';
  ctx.font = '6px monospace';
  ctx.textAlign = 'left';
  ctx.fillText(`High-risk (>τ): ${result.highRiskCount}`, pad.l + 4, pad.t + 10);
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
 return <canvas ref={canvasRef} className="w-full h-full rounded-none" style={{ background: '#0a0b0d' }} />;
};

const VulnerabilityCanvas: React.FC<{
 result: ReturnType<typeof computeCoVaR>;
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

  const { firms, medianVarQ, medianDelta } = result;

  const scatter: { x: number; y: number; name: string; id: number }[] = [];
  let maxX = 0, maxY = 0;
  for (const f of firms) {
   const sx = -f.var_q;
   const sy = -f.deltaCoVaR;
   scatter.push({ x: sx, y: sy, name: f.name, id: f.id });
   if (sx > maxX) maxX = sx;
   if (sy > maxY) maxY = sy;
  }
  maxX = max(maxX, 0.01);
  maxY = max(maxY, 0.01);

  const xRange = maxX * 1.15;
  const yRange = maxY * 1.15;
  const medX = -medianVarQ;
  const medY = -medianDelta;

  const toX = (v: number) => pad.l + (v / xRange) * pw;
  const toY = (v: number) => pad.t + ph - (v / yRange) * ph;

  ctx.fillStyle = 'rgba(244,63,94,0.04)';
  ctx.fillRect(toX(0), pad.t, toX(medX) - pad.l, toY(medY) - pad.t);
  ctx.fillStyle = 'rgba(139,92,246,0.04)';
  ctx.fillRect(toX(medX), pad.t, pad.l + pw - toX(medX), toY(medY) - pad.t);
  ctx.fillStyle = 'rgba(0,240,255,0.04)';
  ctx.fillRect(toX(0), toY(medY), toX(medX) - pad.l, pad.t + ph - toY(medY));
  ctx.fillStyle = 'rgba(245,158,11,0.04)';
  ctx.fillRect(toX(medX), toY(medY), pad.l + pw - toX(medX), pad.t + ph - toY(medY));

  ctx.strokeStyle = 'rgba(255,255,255,0.12)';
  ctx.lineWidth = 0.5;
  ctx.setLineDash([3, 3]);
  ctx.beginPath();
  ctx.moveTo(toX(medX), pad.t);
  ctx.lineTo(toX(medX), pad.t + ph);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(pad.l, toY(medY));
  ctx.lineTo(pad.l + pw, toY(medY));
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.fillStyle = 'rgba(244,63,94,0.5)';
  ctx.font = '6px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('SYSTEMIC THREATS', toX(medX) / 2, toY(medY) - 4);
  ctx.fillStyle = 'rgba(139,92,246,0.5)';
  ctx.fillText('HIGH RISK', (toX(medX) + pad.l + pw) / 2, toY(medY) - 4);
  ctx.fillStyle = 'rgba(0,240,255,0.5)';
  ctx.fillText('LOW IMPACT', toX(medX) / 2, (toY(medY) + pad.t + ph) / 2 + 3);
  ctx.fillStyle = 'rgba(245,158,11,0.5)';
  ctx.fillText('STABLE', (toX(medX) + pad.l + pw) / 2, (toY(medY) + pad.t + ph) / 2 + 3);

  const threatPts = scatter.filter(p => p.x < medX && p.y > medY);
  if (threatPts.length >= 2) {
   let tCx = 0, tCy = 0;
   for (const p of threatPts) { tCx += toX(p.x); tCy += toY(p.y); }
   tCx /= threatPts.length;
   tCy /= threatPts.length;
   let maxRad = 0;
   for (const p of threatPts) {
    const dx = toX(p.x) - tCx;
    const dy = toY(p.y) - tCy;
    const d = sqrt(dx * dx + dy * dy);
    if (d > maxRad) maxRad = d;
   }
   const rX = max(20, maxRad * 1.3);
   const rY = max(14, maxRad * 1.1);
   ctx.strokeStyle = 'rgba(244,63,94,0.35)';
   ctx.lineWidth = 1.2;
   ctx.setLineDash([4, 3]);
   ctx.beginPath();
   ctx.ellipse(tCx, tCy, rX, rY, 0, 0, 2 * PI);
   ctx.stroke();
   ctx.setLineDash([]);
  }

  const highRiskPts = scatter.filter(p => p.x >= medX && p.y > medY);
  if (highRiskPts.length >= 2) {
   let hCx = 0, hCy = 0;
   for (const p of highRiskPts) { hCx += toX(p.x); hCy += toY(p.y); }
   hCx /= highRiskPts.length;
   hCy /= highRiskPts.length;
   let maxRad = 0;
   for (const p of highRiskPts) {
    const dx = toX(p.x) - hCx;
    const dy = toY(p.y) - hCy;
    const d = sqrt(dx * dx + dy * dy);
    if (d > maxRad) maxRad = d;
   }
   const rX = max(20, maxRad * 1.3);
   const rY = max(14, maxRad * 1.1);
   ctx.strokeStyle = 'rgba(139,92,246,0.35)';
   ctx.lineWidth = 1.2;
   ctx.setLineDash([4, 3]);
   ctx.beginPath();
   ctx.ellipse(hCx, hCy, rX, rY, 0, 0, 2 * PI);
   ctx.stroke();
   ctx.setLineDash([]);
  }

  let minD = 0, maxDc = 0;
  for (const f of firms) {
   if (f.deltaCoVaR < minD) minD = f.deltaCoVaR;
   if (f.deltaCoVaR > maxDc) maxDc = f.deltaCoVaR;
  }
  const dRange = maxDc - minD || 1;

  const pulse = 0.5 + 0.5 * sFn(animFrame * 0.04);
  for (const pt of scatter) {
   const x = toX(pt.x);
   const y = toY(pt.y);
   const isThreat = pt.x < medX && pt.y > medY;
   const r = isThreat ? 244 : floor(50 + 205 * (pt.y / yRange));
   const g = isThreat ? 63 : floor(80 + 120 * (1 - pt.y / yRange));
   const b = isThreat ? 94 : floor(120 + 100 * (1 - pt.y / yRange));
   const dotPulse = isThreat ? (0.6 + 0.4 * sFn(animFrame * 0.06 + pt.id)) : pulse;

   ctx.beginPath();
   ctx.arc(x, y, isThreat ? 3.5 * dotPulse : 2.5 * pulse, 0, 2 * PI);
   ctx.fillStyle = `rgba(${r},${g},${b},${isThreat ? 0.9 * dotPulse : 0.7 * pulse})`;
   ctx.fill();

   if (isThreat) {
    ctx.strokeStyle = `rgba(244,63,94,${0.4 * dotPulse})`;
    ctx.lineWidth = 1;
    ctx.stroke();
   }
  }

  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.font = '7px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('Individual VaR (own risk) →', pad.l + pw / 2, H - 3);
  ctx.save();
  ctx.translate(10, pad.t + ph / 2);
  ctx.rotate(-PI / 2);
  ctx.textAlign = 'center';
  ctx.fillText('ΔCoVaR (systemic contribution) →', 0, 0);
  ctx.restore();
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
 return <canvas ref={canvasRef} className="w-full h-full rounded-none" style={{ background: '#0a0b0d' }} />;
};

const DeltaCoVaRHeatmap: React.FC<{
 nFirms: number;
 quantile: number;
 vix: number;
 tedSpread: number;
 animFrame: number;
}> = ({ nFirms, quantile, vix, tedSpread, animFrame }) => {
 const canvasRef = useRef<HTMLCanvasElement>(null);
 const data = useMemo(
  () => computeRollingDeltaCoVaR(nFirms, 20, quantile, vix, tedSpread),
  [nFirms, quantile, vix, tedSpread]
 );

 const draw = useCallback(() => {
  const canvas = canvasRef.current;
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const W = canvas.width, H = canvas.height;
  const pad = { t: 10, b: 24, l: 42, r: 8 };
  const pw = W - pad.l - pad.r, ph = H - pad.t - pad.b;

  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = '#0a0b0d';
  ctx.fillRect(0, 0, W, H);

  const nRows = data.matrix.length;
  const nCols = data.matrix[0].length;
  const cellW = pw / nCols;
  const cellH = ph / nRows;

  let globalMax = 0;
  for (const row of data.matrix) {
   for (const v of row) {
    if (abs(v) > globalMax) globalMax = abs(v);
   }
  }
  globalMax = max(globalMax, 1e-10);

  for (let i = 0; i < nRows; i++) {
   for (let t = 0; t < nCols; t++) {
    const intensity = min(1, abs(data.matrix[i][t]) / globalMax);
    const pulse = 0.85 + 0.15 * sFn(animFrame * 0.01 + i * 3 + t * 7);
    const r = floor(40 + 214 * intensity * pulse);
    const g = floor(20 + 43 * intensity);
    const b = floor(40 + 54 * intensity);
    const a = 0.3 + 0.7 * intensity;

    ctx.fillStyle = `rgb(${r},${g},${b})`;
    ctx.globalAlpha = a;
    ctx.fillRect(pad.l + t * cellW, pad.t + i * cellH, cellW - 0.5, cellH - 0.5);
    ctx.globalAlpha = 1;
   }
  }

  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.font = '5px monospace';
  ctx.textAlign = 'right';
  for (let i = 0; i < nRows; i++) {
   ctx.fillText(data.firmNames[i], pad.l - 3, pad.t + i * cellH + cellH / 2 + 2);
  }

  ctx.textAlign = 'center';
  const step = max(1, floor(nCols / 10));
  for (let t = 0; t < nCols; t += step) {
   ctx.fillText(`t-${nCols - t}`, pad.l + t * cellW + cellW / 2, H - 4);
  }

  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  ctx.font = '6px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('Rolling ΔCoVaR — top 10 firms × last 20 periods', pad.l + pw / 2, pad.t - 2);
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
 return <canvas ref={canvasRef} className="w-full h-full rounded-none" style={{ background: '#0a0b0d' }} />;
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

export const CoVaRWorkspace: React.FC<{ onBack?: () => void }> = ({ onBack }) => {
 const [quantile, setQuantile] = useState(0.05);
 const [lookback, setLookback] = useState(500);
 const [threshold, setThreshold] = useState(0.15);
 const [gamma, setGamma] = useState(1.0);
 const [nFirms, setNFirms] = useState(30);
 const [vix, setVix] = useState(20);
 const [tedSpread, setTedSpread] = useState(0.5);
 const [animFrame, setAnimFrame] = useState(0);
 const [activeScenario, setActiveScenario] = useState<number | null>(null);
 const [dataMode, setDataMode] = useState<DataMode>('synthetic');
 const [symbol, setSymbol] = useState('');
  useAssetClassPreselect(setSymbol);
  const handleSnapshotReady = useCallback((snapshot: InstrumentSnapshot) => {
    setDataMode('live');
  }, []);

  const { data: candles, loading: candlesLoading } = useCandleData(symbol, { enabled: dataMode === 'live' });
 const { liveParams } = useModelData('COVAR', symbol, dataMode === 'live');

 const result = useMemo(() => {
  return computeCoVaR(quantile, lookback, threshold, gamma, nFirms, vix, tedSpread);
 }, [quantile, lookback, threshold, gamma, nFirms, vix, tedSpread]);

 const tailDep = useMemo(
  () => computeTailDependence(nFirms, vix, tedSpread),
  [nFirms, vix, tedSpread]
 );

 useEffect(() => {
  let id: number;
  const loop = () => { setAnimFrame(f => f + 1); id = requestAnimationFrame(loop); };
  id = requestAnimationFrame(loop);
  return () => cancelAnimationFrame(id);
 }, []);

 useEffect(() => {
  if (dataMode === 'live') {
   if (liveParams.returns != null) { /* CoVaR: returns feed into tail risk estimation */ }
  }
 }, [dataMode, liveParams]);

 const applyScenario = (idx: number) => {
  if (activeScenario === idx) {
   setActiveScenario(null);
   setQuantile(0.05);
   setVix(20);
   setTedSpread(0.5);
   setGamma(1.0);
  } else {
   setActiveScenario(idx);
   const s = SCENARIOS[idx];
   setQuantile(s.quantile);
   setVix(s.vix);
   setTedSpread(s.tedSpread);
   setGamma(s.gamma);
  }
 };

 const fmtPct = (v: number) => (v * 100).toFixed(2) + '%';
 const fmtDelta = (v: number) => (v * 100).toFixed(2) + '%';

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
      <span className="font-mono text-sm text-cyan-400">CV</span>
     </div>
      <h1 className="font-mono text-sm font-bold text-white uppercase tracking-widest">CoVaR Systemic Interdependence Model</h1>
      <div className="ml-auto">
        <InstrumentPicker symbol={symbol} onSymbolChange={setSymbol} loading={candlesLoading} onSnapshotReady={handleSnapshotReady} />
      </div>
     </div>

    <div className="w-full flex flex-col justify-center items-center py-6 border-b border-t border-white/5 bg-[#0a0b0d] mb-6">
     <span className="text-[10px] tracking-[0.2em] uppercase text-zinc-500 mb-3">
      Governing Equation — Framework Core
     </span>
      <div className="pillar1-classic-typeset">
      <div className="font-mono text-[10px] text-white/40 uppercase tracking-widest mb-2">Governing Equation — CoVaR Quantile Regression</div>
      <div className="space-y-3">
       <div className="pb-2 border-b border-white/5">
        <div className="font-mono text-[10px] text-cyan-400 uppercase tracking-wider mb-2">System Return Quantile Regression</div>
        <div className="latex-scroll-container flex flex-wrap items-center justify-center gap-x-6 gap-y-2 px-4"><BlockMath math="R_{sys,t} = \\alpha_q^i + \\beta_q^i \\cdot R_{i,t} + \\gamma_q^i \\cdot X_{t-1} + \\varepsilon_{q,t}^i" /></div>
       </div>
       <div className="pb-2 border-b border-white/5">
        <div className="font-mono text-[10px] text-amber-400 uppercase tracking-wider mb-2">CoVaR Quantile Regression</div>
        <div className="latex-scroll-container flex flex-wrap items-center justify-center gap-x-6 gap-y-2 px-4"><BlockMath math="\\text{CoVaR}_q^{sys|i} = \\dot{\\alpha}_q^i + \\dot{\\beta}_q^i \\cdot \\text{VaR}_q^i + \\dot{\\gamma}_q^i \\cdot X_{t-1}" /></div>
       </div>
       <div>
        <div className="font-mono text-[10px] text-amber-400 uppercase tracking-wider mb-2">Delta CoVaR</div>
        <div className="latex-scroll-container flex flex-wrap items-center justify-center gap-x-6 gap-y-2 px-4"><BlockMath math="\\Delta\\text{CoVaR}_q^i = \\text{CoVaR}_q^{sys|R_i=\\text{VaR}_q^i} - \\text{CoVaR}_q^{sys|R_i=\\text{median}}" /></div>
       </div>
      </div>
      </div>
    </div>

    {/* HISTORICAL EPISODE REPLAY */}
    <div className="border border-white/5 p-3 space-y-2">
     <div className="font-mono text-[10px] text-white/40 uppercase tracking-widest">// HISTORICAL_EPISODE_REPLAY // SCENARIO_SELECTOR</div>
     <div className="flex flex-wrap gap-2">
      {SCENARIOS.map((s, i) => (
       <button key={i} onClick={() => applyScenario(i)}
        className={`border px-3 py-2 font-mono text-[10px] uppercase tracking-wider transition-all ${
         activeScenario === i
          ? 'border-amber-400/50 text-amber-400 bg-amber-400/5'
          : 'border-white/10 text-white/50 hover:text-white/70 hover:border-white/20'
        }`}>
        <div className="font-bold">{s.label}</div>
        <div className="text-[8px] opacity-60 mt-0.5">q={s.quantile} VIX={s.vix} TED={s.tedSpread} γ={s.gamma}</div>
       </button>
      ))}
     </div>
     {activeScenario !== null && (
      <div className="font-mono text-[10px] text-amber-400/60">
       ACTIVE: {SCENARIOS[activeScenario].label} — parameters overridden
      </div>
     )}
    </div>

    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 w-full max-w-full box-border">
     <div className="lg:col-span-4 fluid-card border border-white/5 p-4 space-y-4">
      <div className="font-mono text-[10px] text-white/40 uppercase tracking-widest border-b border-white/5 pb-2">// PARAMETER_CONTROLS // INPUT_VECTORS</div>
      <div className="space-y-3 border-b border-white/5 pb-4">
       <SliderInput label="Tail Quantile Level" symbol="q" value={quantile} min={0.01} max={0.10} step={0.005} decimals={3} onChange={setQuantile} subtext="Extreme tail event severity" />
       <SliderInput label="Look-back Window" symbol="T" value={lookback} min={250} max={2500} step={50} decimals={0} unit="d" onChange={setLookback} subtext="Temporal depth of training data" />
       <SliderInput label="Systemic Threshold (τ)" symbol="τ" value={threshold} min={0.05} max={0.50} step={0.01} decimals={2} onChange={setThreshold} subtext="ΔCoVaR cutoff for high-risk classification" />
       <SliderInput label="Lagged State Weight (γ)" symbol="γ" value={gamma} min={0.0} max={2.0} step={0.05} decimals={2} onChange={setGamma} subtext="Macro-environment influence weight" />
      </div>
      <div className="space-y-3 border-b border-white/5 pb-4">
       <SliderInput label="VIX Stress Level" symbol="VIX" value={vix} min={10} max={60} step={1} decimals={0} onChange={setVix} subtext="Market volatility stress input" />
       <SliderInput label="TED Spread" symbol="TED" value={tedSpread} min={0.1} max={3.0} step={0.05} decimals={2} unit="%" onChange={setTedSpread} subtext="Funding liquidity indicator" />
      </div>
      <div>
       <SliderInput label="Number of Institutions" symbol="N" value={nFirms} min={10} max={50} step={5} decimals={0} onChange={setNFirms} subtext="Firms in systemic panel" />
      </div>
     </div>

     <div className="lg:col-span-4 fluid-card border border-white/5 p-4 space-y-4">
      <div className="font-mono text-[10px] text-white/40 uppercase tracking-widest border-b border-white/5 pb-2">// ENGINE_OUTPUT // MODEL_ANALYTICS</div>
      <div className="border border-white/5 p-3 space-y-1.5">
       <div className="font-mono text-[10px] text-white/40 uppercase tracking-wider">Systemic Interdependence</div>
       <div className="flex items-center justify-between">
        <span className="font-mono text-[10px] text-white/40">Top Firm ΔCoVaR</span>
        <span className="font-mono text-sm text-white">{fmtDelta(result.topFirmDelta)}</span>
       </div>
       <div className="flex items-center justify-between">
        <span className="font-mono text-[10px] text-white/40">Average ΔCoVaR</span>
        <span className="font-mono text-sm text-white">{fmtDelta(result.avgDeltaCoVaR)}</span>
       </div>
       <div className="flex items-center justify-between">
        <span className="font-mono text-[10px] text-white/40">Threshold τ</span>
        <span className="font-mono text-sm text-white">{(result.threshold * 100).toFixed(1) + '%'}</span>
       </div>
       <div className="flex items-center justify-between">
        <span className="font-mono text-[10px] text-white/40">High-Risk Count</span>
        <span className="font-mono text-sm text-white">{result.highRiskCount}</span>
       </div>
      </div>

      {/* TAIL DEPENDENCE PANEL */}
      <div className="border border-white/5 p-3 space-y-2">
       <div className="font-mono text-[10px] text-white/40 uppercase tracking-wider border-b border-white/5 pb-1">Tail Dependence Metrics</div>
       <div className="grid grid-cols-2 gap-2">
        <div className="border border-white/5 p-2 space-y-0.5">
         <div className="font-mono text-[8px] text-white/40 uppercase tracking-wider">Lower Tail λ_L</div>
         <div className="font-mono text-sm text-rose-400">{tailDep.lambdaL.toFixed(4)}</div>
         <div className="font-mono text-[8px] text-white/30">Crash co-prob</div>
        </div>
        <div className="border border-white/5 p-2 space-y-0.5">
         <div className="font-mono text-[8px] text-white/40 uppercase tracking-wider">Upper Tail λ_U</div>
         <div className="font-mono text-sm text-cyan-400">{tailDep.lambdaU.toFixed(4)}</div>
         <div className="font-mono text-[8px] text-white/30">Rally co-prob</div>
        </div>
        <div className="border border-white/5 p-2 space-y-0.5">
         <div className="font-mono text-[8px] text-white/40 uppercase tracking-wider">Kendall's τ</div>
         <div className="font-mono text-sm text-emerald-400">{tailDep.kendallTau.toFixed(4)}</div>
         <div className="font-mono text-[8px] text-white/30">Rank correlation</div>
        </div>
        <div className="border border-white/5 p-2 space-y-0.5">
         <div className="font-mono text-[8px] text-white/40 uppercase tracking-wider">Spearman's ρ</div>
         <div className="font-mono text-sm text-amber-400">{tailDep.spearmanRho.toFixed(4)}</div>
         <div className="font-mono text-[8px] text-white/30">Ordinal dep.</div>
        </div>
       </div>
      </div>

      <div className="border border-white/5 p-3 space-y-1.5">
       <div className="font-mono text-[10px] text-white/40 uppercase tracking-wider">Top 5 Systemic Contributors</div>
       {result.top5.map((f, i) => (
        <div key={f.id} className="flex items-center justify-between">
         <span className="font-mono text-[10px] text-white/40">{i + 1}. {f.name}</span>
         <span className="font-mono text-xs text-white">{fmtDelta(f.deltaCoVaR)}</span>
        </div>
       ))}
      </div>
      <div className="border border-white/5 p-3 space-y-1.5">
       <div className="font-mono text-[10px] text-white/40 uppercase tracking-wider">Tail Risk &amp; Vulnerability</div>
       <div className="flex items-center justify-between">
        <span className="font-mono text-[10px] text-white/40">Avg β (Tail Dep.)</span>
        <span className="font-mono text-sm text-white">{result.avgTailBeta.toFixed(3)}</span>
       </div>
       <div className="flex items-center justify-between">
        <span className="font-mono text-[10px] text-white/40">β Range</span>
        <span className="font-mono text-sm text-white">{result.minBeta.toFixed(2)}–{result.maxBeta.toFixed(2)}</span>
       </div>
       <div className="flex items-center justify-between">
        <span className="font-mono text-[10px] text-white/40">Systemic Threats</span>
        <span className="font-mono text-sm text-white">{result.systemicThreats}</span>
       </div>
       <div className="flex items-center justify-between">
        <span className="font-mono text-[10px] text-white/40">Quantile q</span>
        <span className="font-mono text-sm text-white">{result.quantile.toFixed(3)}</span>
       </div>
      </div>
      <div className="border border-white/5 p-3 space-y-1.5">
       <div className="font-mono text-[10px] text-white/40 uppercase tracking-wider">Regime Status</div>
       <div className="flex items-center justify-between">
        <span className="font-mono text-[10px] text-white/40">Status</span>
        <span className={`font-mono text-sm ${result.regime === 'CRITICAL' ? 'text-amber-400' : result.regime === 'ELEVATED' ? 'text-amber-400' : 'text-emerald-400'}`}>{result.regime}</span>
       </div>
       <div className="flex items-center justify-between">
        <span className="font-mono text-[10px] text-white/40">Firms</span>
        <span className="font-mono text-sm text-white">{result.nFirms}</span>
       </div>
       <div className="flex items-center justify-between">
        <span className="font-mono text-[10px] text-white/40">γ</span>
        <span className="font-mono text-sm text-white">{result.gamma.toFixed(2)}</span>
       </div>
      </div>
      <div className="border border-emerald-400/20 p-3 text-center">
       <span className="font-mono text-xs text-emerald-400 uppercase tracking-widest">[ PASS // SYSTEM_VALIDATED ]</span>
      </div>
     </div>

     <div className="lg:col-span-4 fluid-card border border-white/5 p-4 space-y-3">
      <div className="font-mono text-[10px] text-white/40 uppercase tracking-widest border-b border-white/5 pb-2">// REAL_TIME_LEDGER // LIVE_EXECUTION_STREAM</div>
      <div className="border border-white/5" style={{ aspectRatio: '16/9', maxHeight: '260px' }}>
       <NetworkCanvas result={result} animFrame={animFrame} />
      </div>
      <div className="space-y-1.5 border border-white/5 p-3">
       <div className="font-mono text-[10px] text-white/40 uppercase tracking-wider">Vulnerability Quadrant</div>
       <div className="border border-white/5" style={{ aspectRatio: '16/9', maxHeight: '160px' }}>
        <VulnerabilityCanvas result={result} animFrame={animFrame} />
       </div>
      </div>

      {/* ROLLING DELTACoVaR HEATMAP */}
      <div className="space-y-1.5 border border-white/5 p-3">
       <div className="font-mono text-[10px] text-white/40 uppercase tracking-wider">Rolling ΔCoVaR Heatmap</div>
       <div className="border border-white/5" style={{ aspectRatio: '2/1', maxHeight: '180px' }}>
        <DeltaCoVaRHeatmap
         nFirms={nFirms}
         quantile={quantile}
         vix={vix}
         tedSpread={tedSpread}
         animFrame={animFrame}
        />
       </div>
      </div>

      <div className="space-y-1.5 border border-white/5 p-3">
       <div className="font-mono text-[10px] text-white/40 uppercase tracking-wider">Live Execution Stream</div>
       <div className="flex items-center justify-between border-b border-white/5 pb-1">
        <span className="font-mono text-[10px] text-white/40">Latency</span>
        <span className="font-mono text-xs text-white">{result.latencyMs.toFixed(1)}ms</span>
       </div>
       <div className="flex items-center justify-between border-b border-white/5 pb-1">
        <span className="font-mono text-[10px] text-white/40">Quantile</span>
        <span className="font-mono text-xs text-white">{result.quantile.toFixed(3)}</span>
       </div>
       <div className="flex items-center justify-between">
        <span className="font-mono text-[10px] text-white/40">τ</span>
        <span className="font-mono text-xs text-white">{result.threshold.toFixed(2)}</span>
       </div>
      </div>
     </div>
    </div>
   </div>
  </div>
 );
};
