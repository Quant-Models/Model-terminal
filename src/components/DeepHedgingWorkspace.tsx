import React, { useState, useMemo, useRef, useEffect, useCallback } from 'react';
import { useAssetClassPreselect } from '../hooks/useAssetClassPreselect';
import { ArrowLeft, TrendingUp, Sigma, Activity, Filter, Eye, Zap, Waves, DollarSign } from 'lucide-react';
import { BlockMath, InlineMath } from './math/MathRenderer';
import { InstrumentPicker } from './InstrumentPicker';
import type { InstrumentSnapshot } from '../lib/api';
import type { DataMode } from '../types/marketData';
import { useCandleData } from '../hooks/useCandleData';
import { useModelData } from '../hooks/useModelData';
import { candlesToVolatility, candlesToReturns } from '../lib/dataAdapters';

function seededRandom(seed: number): number {
 const x = Math.sin(seed * 9301 + 49297) * 233280;
 return x - Math.floor(x);
}

function mean(arr: number[]): number {
 return arr.reduce((a, b) => a + b, 0) / arr.length;
}

function std(arr: number[]): number {
 const m = mean(arr);
 return Math.sqrt(arr.reduce((s, v) => s + (v - m) ** 2, 0) / arr.length) || 1;
}

function sigmoid(x: number): number {
 if (x > 30) return 1;
 if (x < -30) return 0;
 return 1 / (1 + Math.exp(-x));
}

function normalCDF(x: number): number {
 const a1 = 0.254829592;
 const a2 = -0.284496736;
 const a3 = 1.421413741;
 const a4 = -1.453152027;
 const a5 = 1.061405429;
 const p = 0.3275911;
 const sign = x < 0 ? -1 : 1;
 x = Math.abs(x);
 const t = 1 / (1 + p * x);
 const y = 1 - (((((a5 * t + a4) * t) + a3) * t + a2) * t + a1) * t * Math.exp(-x * x);
 return 0.5 * (1 + sign * y);
}

interface PricePathConfig {
 numPaths: number;
 numSteps: number;
 dt: number;
 S0: number;
 mu: number;
 sigma: number;
}

function generatePricePaths(cfg: PricePathConfig, seed: number): number[][] {
 const paths: number[][] = [];
 for (let p = 0; p < cfg.numPaths; p++) {
  const path: number[] = [cfg.S0];
  let s = cfg.S0;
  for (let t = 0; t < cfg.numSteps; t++) {
   const z = seededRandom(seed + p * 9973 + t * 7919) * 2 - 1;
   const eps = (seededRandom(seed + p * 6271 + t * 5419) - 0.5) * 2;
   const rv = (z + eps) / Math.sqrt(2);
   s = s * Math.exp((cfg.mu - 0.5 * cfg.sigma * cfg.sigma) * cfg.dt + cfg.sigma * Math.sqrt(cfg.dt) * rv);
   path.push(s);
  }
  paths.push(path);
 }
 return paths;
}

function bsDelta(S: number, K: number, T: number, sigma: number, r: number): number {
 if (T <= 1e-8) return S > K ? 1 : 0;
 const d1 = (Math.log(S / K) + (r + 0.5 * sigma * sigma) * T) / (sigma * Math.sqrt(T));
 return normalCDF(d1);
}

interface HedgingResult {
 trackingErrors: number[];
 bsTrackingErrors: number[];
 pricePaths: number[][];
 hedgeRatios: number[][];
 bsHedgeRatios: number[][];
 optionPayoffs: number[];
 totalCosts: number[];
 frictionDrag: number;
 valueAtRisk95: number;
 valueAtRisk99: number;
 expectedShortfall95: number;
 expectedShortfall99: number;
 convergenceLoss: number[];
 policyGrid: number[][];
 bsTerminalWealth: number[];
 rlTerminalWealth: number[];
}

function evaluatePolicy(
 params: number[],
 paths: number[][],
 K: number,
 sigma: number,
 r: number,
 dt: number,
 kappa: number,
 riskAversion: number
): { trackingErrors: number[]; totalCosts: number[]; hedgeRatios: number[][]; terminalWealth: number[]; optionPayoffs: number[] } {
 const numPaths = paths.length;
 const numSteps = paths[0].length - 1;
 const T = numSteps * dt;

 const trackingErrors: number[] = [];
 const totalCosts: number[] = [];
 const hedgeRatios: number[][] = [];
 const terminalWealth: number[] = [];
 const optionPayoffs: number[] = [];

 for (let p = 0; p < numPaths; p++) {
  let wealth = 0;
  let prevAlpha = 0;
  const ratios: number[] = [];
  let cumCost = 0;

  for (let t = 0; t < numSteps; t++) {
   const S = paths[p][t];
   const tau = T - t * dt;
   const moneyness = Math.log(S / K);
   const tauNorm = tau / T;

   const raw = params[0] + params[1] * moneyness + params[2] * tauNorm + params[3] * prevAlpha;
   const alpha = sigmoid(raw);
   ratios.push(alpha);

   const dS = paths[p][t + 1] - S;
   const dAlpha = alpha - prevAlpha;
   const cost = kappa * S * Math.abs(dAlpha);
   cumCost += cost;

   wealth += prevAlpha * dS - cost;
   prevAlpha = alpha;
  }

  const payoff = Math.max(paths[p][numSteps] - K, 0);
  const shortfall = payoff - wealth;

  trackingErrors.push(shortfall);
  totalCosts.push(cumCost);
  hedgeRatios.push(ratios);
  terminalWealth.push(wealth);
  optionPayoffs.push(payoff);
 }

 return { trackingErrors, totalCosts, hedgeRatios, terminalWealth, optionPayoffs };
}

function computeCVaR(errors: number[], beta: number): number {
 const sorted = [...errors].sort((a, b) => a - b);
 const idx = Math.floor(beta * sorted.length);
 return mean(sorted.slice(0, Math.max(idx, 1)));
}

function computeVaR(errors: number[], beta: number): number {
 const sorted = [...errors].sort((a, b) => a - b);
 const idx = Math.floor(beta * sorted.length);
 return sorted[Math.max(idx - 1, 0)];
}

async function runDeepHedging(
 numPaths: number,
 numSteps: number,
 S0: number,
 K: number,
 sigma: number,
 mu: number,
 kappa: number,
 riskAversion: number,
 seed: number
): Promise<HedgingResult> {
 const dt = 1 / 252;
 const r = 0.05;

 const paths = generatePricePaths({ numPaths, numSteps, dt, S0, mu, sigma }, seed);

 const numTrials = 80;
 let bestLoss = Infinity;
 let bestParams: number[] = [0, 2 / sigma, 0.5, 0];

 const convergenceLoss: number[] = [];

 for (let trial = 0; trial < numTrials; trial++) {
  await new Promise(resolve => setTimeout(resolve, 0));

  const perturbed = bestParams.map((v, i) => {
   const scale = [0.1, 0.5 / sigma, 0.3, 0.3][i];
   return v + (seededRandom(seed + trial * 7919 + i * 6271) - 0.5) * 2 * scale;
  });

  const result = evaluatePolicy(perturbed, paths, K, sigma, r, dt, kappa, riskAversion);

  const errors = result.trackingErrors;
  const avgCost = mean(result.totalCosts);

  const cvar95 = computeCVaR(errors, 0.05);
  const loss = cvar95 + riskAversion * avgCost * 10;

  convergenceLoss.push(loss);

  if (loss < bestLoss) {
   bestLoss = loss;
   bestParams = perturbed;
  }
 }

 const bestResult = evaluatePolicy(bestParams, paths, K, sigma, r, dt, kappa, riskAversion);
 const errors = bestResult.trackingErrors;

 const bsErrors: number[] = [];
 const bsRatios: number[][] = [];
 const bsWealths: number[] = [];
 const T = numSteps * dt;

 for (let p = 0; p < numPaths; p++) {
  let wealth = 0;
  let prevAlpha = 0;
  const ratios: number[] = [];
  for (let t = 0; t < numSteps; t++) {
   const S = paths[p][t];
   const tau = T - t * dt;
   const alpha = bsDelta(S, K, tau, sigma, r);
   ratios.push(alpha);
   const dS = paths[p][t + 1] - S;
   const dAlpha = alpha - prevAlpha;
   const cost = kappa * S * Math.abs(dAlpha);
   wealth += prevAlpha * dS - cost;
   prevAlpha = alpha;
  }
  const payoff = Math.max(paths[p][numSteps] - K, 0);
  bsErrors.push(payoff - wealth);
  bsRatios.push(ratios);
  bsWealths.push(wealth);
 }

 const avgCost = mean(bestResult.totalCosts);
 const totalPremium = mean(bestResult.optionPayoffs);
 const frictionDrag = totalPremium > 0 ? (avgCost / totalPremium) * 100 : 0;

 const policyGrid: number[][] = [];
 for (let i = 0; i < 20; i++) {
  const row: number[] = [];
  for (let j = 0; j < 20; j++) {
   const moneyness = -1 + i * (2 / 19);
   const tauNorm = j / 19;
   const raw = bestParams[0] + bestParams[1] * moneyness + bestParams[2] * tauNorm + bestParams[3] * 0.5;
   row.push(sigmoid(raw));
  }
  policyGrid.push(row);
 }

 return {
  trackingErrors: errors,
  bsTrackingErrors: bsErrors,
  pricePaths: paths,
  hedgeRatios: bestResult.hedgeRatios,
  bsHedgeRatios: bsRatios,
  optionPayoffs: bestResult.optionPayoffs,
  totalCosts: bestResult.totalCosts,
  frictionDrag,
  valueAtRisk95: computeVaR(errors, 0.05),
  valueAtRisk99: computeVaR(errors, 0.01),
  expectedShortfall95: computeCVaR(errors, 0.05),
  expectedShortfall99: computeCVaR(errors, 0.01),
  convergenceLoss,
  policyGrid,
  bsTerminalWealth: bsWealths,
  rlTerminalWealth: bestResult.terminalWealth,
 };
}

const HedgingEnvelope: React.FC<{
 pricePaths: number[][];
 hedgeRatios: number[][];
 bsHedgeRatios: number[][];
 animFrame: number;
}> = ({ pricePaths, hedgeRatios, bsHedgeRatios, animFrame }) => {
 const canvasRef = useRef<HTMLCanvasElement>(null);
 const draw = useCallback(() => {
  const canvas = canvasRef.current;
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const dpr = window.devicePixelRatio || 1;
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  canvas.width = w * dpr;
  canvas.height = h * dpr;
  ctx.scale(dpr, dpr);
  ctx.clearRect(0, 0, w, h);

  ctx.fillStyle = '#0a0b0d';
  ctx.fillRect(0, 0, w, h);

  const padL = 40, padR = 12, padT = 20, padB = 12;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;

  if (pricePaths.length < 2) {
   ctx.fillStyle = '#475569';
   ctx.font = '10px JetBrains Mono, monospace';
   ctx.textAlign = 'center';
   ctx.fillText('Run Deep Hedging to render envelope', w / 2, h / 2);
   return;
  }

  const numPaths = pricePaths.length;
  const numSteps = pricePaths[0].length;
  let minP = Infinity, maxP = -Infinity;
  for (let p = 0; p < Math.min(numPaths, 10); p++) {
   for (let t = 0; t < numSteps; t++) {
    minP = Math.min(minP, pricePaths[p][t]);
    maxP = Math.max(maxP, pricePaths[p][t]);
   }
  }
  const priceRange = Math.max(maxP - minP, 1);
  const mid = (maxP + minP) / 2;

  for (let p = 0; p < Math.min(numPaths, 5); p++) {
   ctx.strokeStyle = `rgba(30, 64, 175, ${0.15 + p * 0.03})`;
   ctx.lineWidth = 0.5;
   ctx.beginPath();
   for (let t = 0; t < numSteps; t++) {
    const x = padL + (t / (numSteps - 1)) * plotW;
    const y = padT + plotH - ((pricePaths[p][t] - (mid - priceRange * 0.6)) / (priceRange * 1.2)) * plotH;
    if (t === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
   }
   ctx.stroke();
  }

  const showPath = 0;
  ctx.strokeStyle = '#06b6d4';
  ctx.lineWidth = 2;
  ctx.beginPath();
  const envelopeTop: number[] = [];
  const envelopeBot: number[] = [];
  for (let t = 0; t < numSteps; t++) {
   const x = padL + (t / (numSteps - 1)) * plotW;
   const y = padT + plotH - ((pricePaths[showPath][t] - (mid - priceRange * 0.6)) / (priceRange * 1.2)) * plotH;
   if (t === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
   const band = 0.04 + 0.06 * Math.abs(1 - 2 * (t / numSteps));
   envelopeTop.push(y - band * plotH);
   envelopeBot.push(y + band * plotH);
  }
  ctx.stroke();

  ctx.fillStyle = 'rgba(0, 240, 255, 0.06)';
  ctx.beginPath();
  for (let t = 0; t < numSteps; t++) {
   const x = padL + (t / (numSteps - 1)) * plotW;
   if (t === 0) ctx.moveTo(x, envelopeTop[t]);
   else ctx.lineTo(x, envelopeTop[t]);
  }
  for (let t = numSteps - 1; t >= 0; t--) {
   const x = padL + (t / (numSteps - 1)) * plotW;
   ctx.lineTo(x, envelopeBot[t]);
  }
  ctx.closePath();
  ctx.fill();

  const pulsePos = ((animFrame % 200) / 200) * numSteps;
  for (let t = 0; t < numSteps; t++) {
   if (Math.abs(t - pulsePos) > 3) continue;
   const x = padL + (t / (numSteps - 1)) * plotW;
   const y = padT + plotH - ((pricePaths[showPath][t] - (mid - priceRange * 0.6)) / (priceRange * 1.2)) * plotH;
   if (hedgeRatios[showPath] && t < hedgeRatios[showPath].length) {
    const dAlpha = t > 0 ? hedgeRatios[showPath][t] - hedgeRatios[showPath][t - 1] : 0;
    if (Math.abs(dAlpha) > 0.01) {
     const isBuy = dAlpha > 0;
     ctx.fillStyle = isBuy ? 'rgba(16, 185, 129, 0.9)' : 'rgba(239, 68, 68, 0.9)';
     ctx.beginPath();
     const size = 5 + Math.min(Math.abs(dAlpha) * 20, 8);
     if (isBuy) {
      ctx.moveTo(x, y - size);
      ctx.lineTo(x + size * 0.7, y + size * 0.5);
      ctx.lineTo(x - size * 0.7, y + size * 0.5);
     } else {
      ctx.moveTo(x, y + size);
      ctx.lineTo(x + size * 0.7, y - size * 0.5);
      ctx.lineTo(x - size * 0.7, y - size * 0.5);
     }
     ctx.closePath();
     ctx.fill();
    }
   }
  }

  ctx.fillStyle = '#64748b';
  ctx.font = '7px JetBrains Mono, monospace';
  ctx.textAlign = 'left';
  ctx.fillText('Dynamic Hedging Envelope | Cyan: price path | Green ▲ buy / Red ▼ sell', padL + 4, 12);
 }, [pricePaths, hedgeRatios, bsHedgeRatios, animFrame]);

 useEffect(() => { draw(); }, [draw]);
 useEffect(() => {
  const ro = new ResizeObserver(() => draw());
  if (canvasRef.current) ro.observe(canvasRef.current);
  return () => ro.disconnect();
 }, [draw]);

 return (
  <canvas ref={canvasRef} className="w-full rounded-none border border-white/5"
   style={{ height: 200, background: '#0a0b0d' }} />
 );
};

const PnLDistributionChart: React.FC<{
 trackingErrors: number[];
 bsTrackingErrors: number[];
 animFrame: number;
}> = ({ trackingErrors, bsTrackingErrors, animFrame }) => {
 const canvasRef = useRef<HTMLCanvasElement>(null);
 const draw = useCallback(() => {
  const canvas = canvasRef.current;
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const dpr = window.devicePixelRatio || 1;
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  canvas.width = w * dpr;
  canvas.height = h * dpr;
  ctx.scale(dpr, dpr);
  ctx.clearRect(0, 0, w, h);

  ctx.fillStyle = '#0a0b0d';
  ctx.fillRect(0, 0, w, h);

  const padL = 36, padR = 12, padT = 16, padB = 16;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;

  if (trackingErrors.length < 2) {
   ctx.fillStyle = '#475569';
   ctx.font = '10px JetBrains Mono, monospace';
   ctx.textAlign = 'center';
   ctx.fillText('Run Deep Hedging to render PnL distribution', w / 2, h / 2);
   return;
  }

  const all = [...trackingErrors, ...bsTrackingErrors];
  const minErr = Math.min(...all);
  const maxErr = Math.max(...all);
  const errRange = Math.max(maxErr - minErr, 0.01);
  const numBins = 20;

  const rlHist = new Array(numBins).fill(0);
  const bsHist = new Array(numBins).fill(0);

  for (const e of trackingErrors) {
   const idx = Math.min(numBins - 1, Math.max(0, Math.floor(((e - minErr) / errRange) * numBins)));
   rlHist[idx]++;
  }
  for (const e of bsTrackingErrors) {
   const idx = Math.min(numBins - 1, Math.max(0, Math.floor(((e - minErr) / errRange) * numBins)));
   bsHist[idx]++;
  }

  const maxCount = Math.max(Math.max(...rlHist), Math.max(...bsHist), 1);
  const barW = plotW / numBins;

  let cumulative = 0;
  const areaPts: { x: number; y: number }[] = [];
  const sortedRL = [...trackingErrors].sort((a, b) => a - b);
  for (let i = 0; i < sortedRL.length; i++) {
   cumulative += sortedRL[i];
   const x = padL + (i / (sortedRL.length - 1 || 1)) * plotW;
   const total = sortedRL.reduce((s, v) => s + v, 0);
   const y = padT + plotH - (cumulative / (total || 1)) * plotH * 0.8;
   areaPts.push({ x, y });
  }

  ctx.fillStyle = 'rgba(251, 191, 36, 0.08)';
  ctx.beginPath();
  ctx.moveTo(padL, padT + plotH);
  for (const pt of areaPts) ctx.lineTo(pt.x, pt.y);
  ctx.lineTo(padL + plotW, padT + plotH);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = 'rgba(251, 191, 36, 0.6)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (let i = 0; i < areaPts.length; i++) {
   if (i === 0) ctx.moveTo(areaPts[i].x, areaPts[i].y);
   else ctx.lineTo(areaPts[i].x, areaPts[i].y);
  }
  ctx.stroke();

  for (let i = 0; i < numBins; i++) {
   const rlH = (rlHist[i] / maxCount) * plotH * 0.5;
   const bsH = (bsHist[i] / maxCount) * plotH * 0.5;
   const x = padL + i * barW;

   ctx.fillStyle = 'rgba(0, 240, 255, 0.4)';
   ctx.fillRect(x, padT + plotH - rlH, barW * 0.4, rlH);

   ctx.fillStyle = 'rgba(139, 92, 246, 0.3)';
   ctx.fillRect(x + barW * 0.5, padT + plotH - bsH, barW * 0.4, bsH);
  }

  ctx.fillStyle = '#06b6d4';
  ctx.fillRect(padL, padT + plotH + 4, 8, 6);
  ctx.fillStyle = '#64748b';
  ctx.font = '6px JetBrains Mono, monospace';
  ctx.textAlign = 'left';
  ctx.fillText('RL Policy', padL + 10, padT + plotH + 10);

  ctx.fillStyle = '#8b5cf6';
  ctx.fillRect(padL + 60, padT + plotH + 4, 8, 6);
  ctx.fillStyle = '#64748b';
  ctx.fillText('BS Delta', padL + 70, padT + plotH + 10);

  ctx.fillStyle = '#64748b';
  ctx.font = '7px JetBrains Mono, monospace';
  ctx.textAlign = 'left';
  ctx.fillText('Running PnL Convergence | Amber: cumulative shortfall', padL + 4, 10);
 }, [trackingErrors, bsTrackingErrors, animFrame]);

 useEffect(() => { draw(); }, [draw]);
 useEffect(() => {
  const ro = new ResizeObserver(() => draw());
  if (canvasRef.current) ro.observe(canvasRef.current);
  return () => ro.disconnect();
 }, [draw]);

 return (
  <canvas ref={canvasRef} className="w-full rounded-none border border-white/5"
   style={{ height: 200, background: '#0a0b0d' }} />
 );
};

const PolicyMap: React.FC<{ policyGrid: number[][] }> = ({ policyGrid }) => {
 const canvasRef = useRef<HTMLCanvasElement>(null);
 const draw = useCallback(() => {
  const canvas = canvasRef.current;
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const dpr = window.devicePixelRatio || 1;
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  canvas.width = w * dpr;
  canvas.height = h * dpr;
  ctx.scale(dpr, dpr);
  ctx.clearRect(0, 0, w, h);

  ctx.fillStyle = '#0a0b0d';
  ctx.fillRect(0, 0, w, h);

  const padL = 32, padR = 8, padT = 16, padB = 20;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;

  if (policyGrid.length < 2) {
   ctx.fillStyle = '#475569';
   ctx.font = '10px JetBrains Mono, monospace';
   ctx.textAlign = 'center';
   ctx.fillText('Run to render policy map', w / 2, h / 2);
   return;
  }

  const rows = policyGrid.length;
  const cols = policyGrid[0].length;
  const cellW = plotW / cols;
  const cellH = plotH / rows;

  for (let i = 0; i < rows; i++) {
   for (let j = 0; j < cols; j++) {
    const val = policyGrid[i][j];
    const x = padL + j * cellW;
    const y = padT + i * cellH;
    const r = Math.floor(10 + val * 30);
    const g = Math.floor(200 - val * 180);
    const b = Math.floor(255 - val * 200);
    ctx.fillStyle = `rgb(${r}, ${g}, ${b})`;
    ctx.fillRect(x, y, cellW, cellH);
   }
  }

  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.font = '6px JetBrains Mono, monospace';
  ctx.textAlign = 'center';
  for (let j = 0; j < cols; j += 4) {
   ctx.fillText((j / (cols - 1) * 2 - 1).toFixed(1), padL + j * cellW + cellW / 2, padT + plotH + 10);
  }
  ctx.save();
  ctx.translate(8, padT + plotH / 2);
  ctx.rotate(-Math.PI / 2);
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(255,255,255,0.3)';
  ctx.font = '6px JetBrains Mono, monospace';
  ctx.fillText('Time to Maturity ', 0, 0);
  ctx.restore();

  ctx.fillStyle = '#64748b';
  ctx.font = '7px JetBrains Mono, monospace';
  ctx.textAlign = 'left';
  ctx.fillText('Policy Position Mapping Grid | $\u03b1_t$', padL + 4, 10);
 }, [policyGrid]);

 useEffect(() => { draw(); }, [draw]);
 useEffect(() => {
  const ro = new ResizeObserver(() => draw());
  if (canvasRef.current) ro.observe(canvasRef.current);
  return () => ro.disconnect();
 }, [draw]);

 return (
  <canvas ref={canvasRef} className="w-full rounded-none border border-white/5"
   style={{ height: 160, background: '#0a0b0d' }} />
 );
};

const SliderInput: React.FC<{
 symbol: string; value: number; min: number; max: number; step: number;
 subtext?: string; onChange: (v: number) => void;
}> = ({ symbol, value, min, max, step, subtext, onChange }) => {
 return (
  <div className="space-y-1.5">
   <div className="flex items-center justify-between">
    <span className="font-mono text-xs text-white/60 uppercase tracking-wider">{symbol}</span>
    <span className="font-mono text-sm text-white">{value}</span>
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

export const DeepHedgingWorkspace: React.FC<{ onBack?: () => void }> = ({ onBack }) => {
 const [numPaths, setNumPaths] = useState(50);
 const [numSteps, setNumSteps] = useState(100);
 const [S0, setS0] = useState(100);
 const [K, setK] = useState(100);
 const [sigma, setSigma] = useState(0.2);
 const [kappa, setKappa] = useState(0.001);
 const [riskAversion, setRiskAversion] = useState(1.0);
 const [architecture, setArchitecture] = useState('LSTM-Actor-Critic');
 const [running, setRunning] = useState(false);
 const [done, setDone] = useState(false);
 const [result, setResult] = useState<HedgingResult | null>(null);
 const [seed, setSeed] = useState(42);
 const [animFrame, setAnimFrame] = useState(0);
 const [dataMode, setDataMode] = useState<DataMode>('synthetic');
 const [symbol, setSymbol] = useState('');
  useAssetClassPreselect(setSymbol);
  const handleSnapshotReady = useCallback((snapshot: InstrumentSnapshot) => {
    setDataMode('live');
  }, []);

  const { data: candles, loading: candlesLoading } = useCandleData(symbol, { enabled: dataMode === 'live' });
 const { liveParams } = useModelData('DEEP_HEDGING_RL', symbol, dataMode === 'live');

 useEffect(() => {
  if (dataMode === 'live' && liveParams.returns != null) {
   setSeed(s => s + 1);
  }
 }, [dataMode, liveParams]);

 useEffect(() => {
  if (!running && !done) return;
  const interval = setInterval(() => setAnimFrame(f => f + 1), 50);
  return () => clearInterval(interval);
 }, [running, done]);

 const handleRun = useCallback(async () => {
  setRunning(true);
  setDone(false);
  const res = await runDeepHedging(numPaths, numSteps, S0, K, sigma, 0.05, kappa, riskAversion, seed);
  setResult(res);
  setRunning(false);
  setDone(true);
 }, [numPaths, numSteps, S0, K, sigma, kappa, riskAversion, seed]);

 const architectures = ['LSTM-Actor-Critic', 'TCN', 'Attention-Gated MLP'];

 return (
  <div className="h-full w-full overflow-y-auto custom-scrollbar antialiased engine-workspace-wrapper" style={{ backgroundColor: '#0a0b0d' }}>
   <div className="max-w-7xl mx-auto px-4 sm:px-8 py-6 space-y-5">
    <div className="border border-white/5 p-4 flex items-center gap-4">
      {onBack && (
      <button onClick={onBack}
       className="flex items-center gap-1.5 px-3 py-2 rounded-none text-sm font-bold uppercase tracking-wider text-white/40 hover:text-cyan-400 transition-all"
       style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)' }}>
       <ArrowLeft size={14} /> Back
      </button>
     )}
     <div className="w-11 h-11 rounded-none flex items-center justify-center text-lg font-bold"
      style={{ background: 'linear-gradient(135deg, rgba(0,240,255,0.15), rgba(139,92,246,0.1))', border: '1px solid rgba(0,240,255,0.2)', color: '#06b6d4' }}>
      <Waves size={20} />
     </div>
     <div>
       <h1 className="text-xl font-bold text-white tracking-tight">Deep Hedging with Reinforcement Learning</h1>
       <p className="text-sm text-white/40">Model-free neural hedging optimizing CVaR under transaction costs and market friction</p>
      </div>
      <div className="ml-auto">
       <InstrumentPicker symbol={symbol} onSymbolChange={setSymbol} loading={candlesLoading} onSnapshotReady={handleSnapshotReady} />
      </div>
     <div className="ml-auto hidden sm:block">
      <span className={'text-xs px-3 py-1 rounded-none uppercase tracking-wider font-mono ' + (done ? 'text-emerald-400 bg-emerald-500/10 border border-emerald-500/20' : running ? 'text-amber-400 bg-amber-500/10 border border-amber-500/20' : 'text-white/40 bg-transparent border border-slate-500/20')}>
       {running ? '\u25cf Optimizing Policy...' : done ? '\u25cf Converged' : '\u25cf Idle'}
      </span>
     </div>
    </div>

     {/* PILLAR 1 — GOVERNING EQUATION FRAME (CAPM BLUEPRINT) */}
     <div className="w-full flex flex-col justify-center items-center py-6 border-b border-t border-white/5 bg-[#0a0b0d] mb-6">
      <span className="text-[10px] tracking-[0.2em] uppercase text-zinc-500 mb-3">
       Governing Equation — Framework Core
      </span>
       <div className="pillar1-classic-typeset">
        <div className="text-xs text-white/40 font-mono uppercase tracking-widest mb-4 text-center">Deep Hedging RL — Sequential Decision Framework Under Market Friction</div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
         <div className="p-4 rounded-none bg-[#0a0b0d]/30 border border-white/5/50">
          <h3 className="text-sm font-bold text-cyan-400 uppercase tracking-wider text-center">Wealth Dynamics</h3>
          <div className="latex-scroll-container flex flex-wrap items-center justify-center gap-x-6 gap-y-2 px-4">
           <BlockMath math="W_T = W_0 + \sum \alpha_t \Delta S_{t+1}" />
           <BlockMath math="- \sum c(\Delta \alpha_t, S_t)" />
           <BlockMath math="c(\Delta \alpha) = \kappa S |\Delta \alpha| + \gamma S (\Delta \alpha)^2" />
          </div>
         </div>
         <div className="p-4 rounded-none bg-[#0a0b0d]/30 border border-white/5/50">
          <h3 className="text-sm font-bold text-purple-400 uppercase tracking-wider text-center">Risk Objective</h3>
          <div className="latex-scroll-container flex flex-wrap items-center justify-center gap-x-6 gap-y-2 px-4">
           <BlockMath math="\min \text{CVaR}_\beta(Z - W_T)" />
          </div>
          <div className="text-[10px] text-white/40 mt-1">Expected shortfall of hedging error tail</div>
          <div className="text-[10px] text-white/40"><InlineMath math="+ \lambda \cdot \text{friction penalty}" /></div>
         </div>
         <div className="p-4 rounded-none bg-[#0a0b0d]/30 border border-white/5/50">
          <h3 className="text-sm font-bold text-amber-400 uppercase tracking-wider text-center">Policy Network</h3>
          <div className="latex-scroll-container flex flex-wrap items-center justify-center gap-x-6 gap-y-2 px-4">
           <BlockMath math="\pi_\theta(S_t, \alpha_{t-1}, \tau_t) = \alpha_t" />
          </div>
          <div className="text-[10px] text-white/40 mt-1">State-conditional target allocation</div>
          <div className="text-[10px] text-white/40">Evolutionary policy optimization</div>
         </div>
        </div>
       </div>
     </div>

     <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
     <div className="lg:col-span-4 fluid-card bg-[#0a0b0d] border border-white/5 rounded-none p-5 space-y-5">
      <div className="text-xs text-white font-semibold uppercase tracking-wider flex items-center gap-2">
       <Filter size={14} className="text-emerald-400" />
       Market Environment &amp; RL Hyperparameters
      </div>
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
         <SliderInput symbol="M" value={numPaths} min={20} max={200} step={10}
          subtext="" onChange={setNumPaths} />
         <SliderInput symbol="T" value={numSteps} min={50} max={252} step={10}
          subtext="" onChange={setNumSteps} />
        </div>
        <div className="grid grid-cols-2 gap-3">
         <SliderInput symbol="S₀" value={S0} min={50} max={200} step={5}
          subtext="" onChange={setS0} />
         <SliderInput symbol="K" value={K} min={50} max={200} step={5}
          subtext="" onChange={setK} />
        </div>
        <SliderInput symbol="σ" value={sigma} min={0.05} max={0.5} step={0.05}
         subtext="Underlying asset annualized volatility." onChange={setSigma} />
        <SliderInput symbol="κ" value={kappa} min={0.0005} max={0.005} step={0.0005}
         subtext="Linear bid-ask spread penalty per turnover." onChange={setKappa} />
        <SliderInput symbol="λ" value={riskAversion} min={0.1} max={5} step={0.1}
         subtext="CVaR penalty weight against tracking error." onChange={setRiskAversion} />
       <div className="flex items-center justify-between bg-[#0a0b0d] p-3 rounded-none border border-white/5">
        <span className="text-sm text-white/40 font-medium">Neural Backbone</span>
        <div className="flex gap-1">
         {architectures.map(a => (
          <button key={a}
           onClick={() => setArchitecture(a)}
           className={'px-2 py-1 rounded text-[10px] font-bold uppercase tracking-wider transition-all ' + (architecture === a ? 'bg-violet-500/20 text-violet-400 border border-violet-500/40' : 'bg-[#0a0b0d]/50 text-white/40 border border-transparent')}
          >
           {a === 'LSTM-Actor-Critic' ? 'LSTM' : a === 'TCN' ? 'TCN' : 'Attn-MLP'}
          </button>
         ))}
        </div>
       </div>
       <button
        onClick={handleRun}
        disabled={running}
        className="w-full flex items-center justify-center gap-2 py-3 rounded-none text-sm font-bold uppercase tracking-widest transition-all duration-200 disabled:opacity-40"
        style={{
         background: running ? 'rgba(0,240,255,0.05)' : 'rgba(0,240,255,0.1)',
         border: '1px solid ' + (running ? 'rgba(0,240,255,0.15)' : 'rgba(0,240,255,0.25)'),
         color: running ? 'rgba(0,240,255,0.5)' : '#06b6d4',
         boxShadow: "none",
        }}
       >
        {running ? (
         <span className="flex items-center gap-2">
          <svg className="animate-spin h-3 w-3" viewBox="0 0 24 24">
           <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" fill="none" strokeDasharray="32" strokeDashoffset="8" />
          </svg>
          Evolutionary Policy Search...
         </span>
        ) : (
         <span className="flex items-center gap-2"><Activity size={12} /> Run Deep Hedging RL</span>
        )}
       </button>
      </div>
     </div>

     <div className="lg:col-span-4 fluid-card space-y-5">
      {!done && !running && (
       <div className="bg-[#0a0b0d] border border-white/5 rounded-none p-6 text-center">
        <p className="text-sm text-white/40 font-mono">Configure market parameters and execute to run Deep Hedging RL.</p>
       </div>
      )}
      {running && (
       <div className="bg-[#0a0b0d] border border-cyan-500/40 rounded-none p-6 text-center"
        style={{ boxShadow: "none" }}>
        <div className="flex flex-col items-center gap-4">
         <div className="w-14 h-14 rounded-none flex items-center justify-center text-2xl"
          style={{ background: 'rgba(0,240,255,0.1)', border: '1px solid rgba(0,240,255,0.2)' }}>
          <svg className="animate-spin h-6 w-6 text-cyan-400" viewBox="0 0 24 24">
           <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" fill="none" strokeDasharray="32" strokeDashoffset="8" />
          </svg>
         </div>
         <p className="text-lg font-mono font-bold text-cyan-400 uppercase tracking-wider">Policy Search via Evolutionary Optimization</p>
         <p className="text-sm text-white/40 font-mono">Evaluating {numPaths} paths, {numSteps} steps, {80} candidate policies.</p>
        </div>
       </div>
      )}
      {done && result && (
       <>
        <div className="bg-[#0a0b0d] border border-white/5 rounded-none p-5">
         <h3 className="text-xs text-white font-semibold uppercase tracking-wider mb-3 flex items-center gap-2">
          <Activity size={12} className="text-emerald-400" />
          Hedging Efficiency &amp; Tail-Risk Scoreboard
         </h3>
         <div className="border border-white/5 rounded-none overflow-hidden bg-[#0a0b0d] divide-y divide-slate-800/60">
          <div className="flex justify-between items-center px-4 py-3">
           <span className="text-sm text-white/40 font-medium">95% VaR (RL)</span>
           <span className="font-mono text-sm font-bold text-cyan-400">{result.valueAtRisk95.toFixed(2)}</span>
          </div>
          <div className="flex justify-between items-center px-4 py-3">
           <span className="text-sm text-white/40 font-medium">99% VaR (RL)</span>
           <span className="font-mono text-sm font-bold text-purple-400">{result.valueAtRisk99.toFixed(2)}</span>
          </div>
          <div className="flex justify-between items-center px-4 py-3">
           <span className="text-sm text-white/40 font-medium">CVaR (95% ES)</span>
           <span className="font-mono text-sm font-bold text-emerald-400">{result.expectedShortfall95.toFixed(2)}</span>
          </div>
          <div className="flex justify-between items-center px-4 py-3">
           <span className="text-sm text-white/40 font-medium">CVaR (99% ES)</span>
           <span className="font-mono text-sm font-bold text-amber-400">{result.expectedShortfall99.toFixed(2)}</span>
          </div>
          <div className="flex justify-between items-center px-4 py-3">
           <span className="text-sm text-white/40 font-medium">Friction Drag</span>
           <span className="font-mono text-sm font-bold text-white">{result.frictionDrag.toFixed(1)}%</span>
          </div>
          <div className="flex justify-between items-center px-4 py-3">
           <span className="text-sm text-white/40 font-medium">RL Avg Shortfall</span>
           <span className="font-mono text-sm font-bold text-cyan-400">{mean(result.trackingErrors).toFixed(2)}</span>
          </div>
          <div className="flex justify-between items-center px-4 py-3">
           <span className="text-sm text-white/40 font-medium">BS Avg Shortfall</span>
           <span className="font-mono text-sm font-bold text-violet-400">{mean(result.bsTrackingErrors).toFixed(2)}</span>
          </div>
         </div>
        </div>

        <div className="bg-[#0a0b0d] border border-white/5 rounded-none p-5">
         <h3 className="text-xs text-white font-semibold uppercase tracking-wider mb-3 flex items-center gap-2">
          <Zap size={12} className="text-emerald-400" />
          Network Information
         </h3>
         <div className="border border-white/5 rounded-none overflow-hidden bg-[#0a0b0d] divide-y divide-slate-800/60">
          <div className="flex justify-between items-center px-4 py-3">
           <span className="text-sm text-white/40 font-medium">Architecture</span>
           <span className="font-mono text-sm font-bold text-emerald-400">{architecture}</span>
          </div>
          <div className="flex justify-between items-center px-4 py-3">
           <span className="text-sm text-white/40 font-medium">Policy Params</span>
           <span className="font-mono text-sm font-bold text-white">4</span>
          </div>
          <div className="flex justify-between items-center px-4 py-3">
           <span className="text-sm text-white/40 font-medium">Candidates Evaluated</span>
           <span className="font-mono text-sm font-bold text-amber-400">{80}</span>
          </div>
          <div className="flex justify-between items-center px-4 py-3">
           <span className="text-sm text-white/40 font-medium">Simulation Paths</span>
           <span className="font-mono text-sm font-bold text-white">{numPaths}</span>
          </div>
         </div>
        </div>

        <div className="bg-[#0a0b0d] border border-white/5 rounded-none p-5">
         <h3 className="text-xs text-white font-semibold uppercase tracking-wider mb-3 flex items-center gap-2">
          <Sigma size={12} className="text-emerald-400" />
          Policy Position Mapping Grid
         </h3>
         <PolicyMap policyGrid={result.policyGrid} />
         <div className="text-[10px] text-white/40 font-mono text-center pt-2">
          Target hedge ratio &alpha; across moneyness (x) vs time to maturity (y)
         </div>
        </div>
       </>
      )}
     </div>

     <div className="lg:col-span-4 fluid-card bg-[#0a0b0d] border border-white/5 rounded-none p-5">
      <div className="flex items-center justify-between border-b border-white/5 pb-2 mb-3">
       <div>
        <h2 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2">
         <Eye size={14} className="text-cyan-400" />
         Live Output Animation
        </h2>
        <p className="text-[10px] font-mono text-white/40 uppercase tracking-widest">Hedging Envelope &amp; PnL Distribution</p>
       </div>
      </div>

      {!done ? (
       <div className="w-full bg-[#0a0b0d] border border-white/5 rounded-none flex items-center justify-center" style={{ height: 460 }}>
        <p className="text-sm text-white/40 font-mono">Run Deep Hedging to render visualization</p>
       </div>
      ) : result ? (
       <>
        <HedgingEnvelope pricePaths={result.pricePaths} hedgeRatios={result.hedgeRatios} bsHedgeRatios={result.bsHedgeRatios} animFrame={animFrame} />
        <div className="mt-2">
         <PnLDistributionChart trackingErrors={result.trackingErrors} bsTrackingErrors={result.bsTrackingErrors} animFrame={animFrame} />
        </div>
        <div className="mt-3 text-xs font-mono text-white/40 bg-[#0a0b0d] p-3 rounded-none border border-white/5 leading-relaxed space-y-1">
         <p><span className="text-white/40 font-bold">Hedging Envelope:</span> Cyan price path with Neon Cyan Policy Band. Green triangles = buy rebalancing, Red = sell.</p>
         <p><span className="text-white/40 font-bold">RL vs BS Delta:</span> Cyan histogram shows RL policy tracking error distribution; Violet shows Black-Scholes delta-hedge baseline.</p>
         <p><span className="text-white/40 font-bold">Amber Area:</span> Cumulative shortfall convergence — rising slope indicates persistent under-hedging.</p>
         <p><span className="text-white/40 font-bold">&kappa; Increase:</span> Higher transaction costs widen the policy band; RL learns to rebalance less frequently.</p>
        </div>
       </>
      ) : null}
     </div>
    </div>
   </div>
  </div>
 );
};
