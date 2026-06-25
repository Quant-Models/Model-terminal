import React, { useState, useMemo, useRef, useEffect, useCallback } from 'react';
import { ArrowLeft, Activity, Settings2, Play, AlertTriangle, BarChart3, DollarSign, Sigma, ShieldAlert, TrendingUp, Zap, Grid3x3 } from 'lucide-react';

const { exp, log, sqrt, abs, max, min, PI, pow, floor, round, cos, sin } = Math;

const RATING_LABELS = ['AAA', 'AA', 'A', 'BBB', 'BB', 'B', 'CCC', 'D'];
const K_RATINGS = 8;
const DEFAULT_M = 10;

const ONE_YEAR_TRANSITION_MATRIX: number[][] = [
 [0.9082, 0.0827, 0.0084, 0.0006, 0.0001, 0.0000, 0.0000, 0.0000],
 [0.0070, 0.9065, 0.0794, 0.0064, 0.0006, 0.0001, 0.0000, 0.0000],
 [0.0009, 0.0224, 0.9133, 0.0557, 0.0065, 0.0011, 0.0001, 0.0000],
 [0.0001, 0.0028, 0.0591, 0.8688, 0.0548, 0.0118, 0.0018, 0.0008],
 [0.0001, 0.0008, 0.0062, 0.0683, 0.8302, 0.0730, 0.0134, 0.0080],
 [0.0000, 0.0003, 0.0016, 0.0068, 0.0520, 0.8641, 0.0510, 0.0242],
 [0.0000, 0.0000, 0.0017, 0.0069, 0.0231, 0.1188, 0.6963, 0.1532],
 [0.0000, 0.0000, 0.0000, 0.0000, 0.0000, 0.0000, 0.0000, 1.0000],
];

const RATING_SPREADS: number[] = [0.0025, 0.0040, 0.0065, 0.0100, 0.0200, 0.0350, 0.0650, 0.4000];

function seededRandom(seed: number): () => number {
 let s = seed | 0;
 return () => {
  s = (s * 1664525 + 1013904223) | 0;
  return (s >>> 0) / 4294967296;
 };
}

function normInv(p: number): number {
 if (p <= 0) return -8;
 if (p >= 1) return 8;
 const a1 = -3.969683028665376e+00, a2 = 2.209460984245205e+00;
 const a3 = -2.759285104469687e-01, a4 = 1.383577518672690e-01;
 const a5 = -3.066479806614716e-01, a6 = 2.506628277459239e+00;
 const b1 = -5.447609879822406e-01, b2 = 1.615858368580409e+00;
 const b3 = -5.289127951331375e-01, b4 = -4.562147718496231e-02;
 const b5 = -2.196338539841887e-02, b6 = 1.373664961190518e-01;
 const c1 = 7.710887070548789e-02, c2 = 2.432443333131915e+00;
 const c3 = 2.610801609452121e+01, c4 = 1.088270290542224e+02;
 const c5 = 2.015151338873340e+02, c6 = 1.225820438287674e+02;
 const d1 = 1.290951420655689e+00, d2 = 1.276756216316653e+01;
 const d3 = 5.030779039489835e+01, d4 = 8.868365822868179e+01;
 const d5 = 5.680965677775899e+01, d6 = 0;
 const p_low = 0.02425, p_high = 1 - p_low;
 let x: number;
 if (p < p_low) {
  const q = sqrt(-2 * log(p));
  x = (((((c1 * q + c2) * q + c3) * q + c4) * q + c5) * q + c6) / ((((d1 * q + d2) * q + d3) * q + d4) * q + 1);
 } else if (p <= p_high) {
  const q = p - 0.5;
  const r = q * q;
  x = (((((a1 * r + a2) * r + a3) * r + a4) * r + a5) * r + a6) * q / (((((b1 * r + b2) * r + b3) * r + b4) * r + b5) * r + b6 * r + 1);
 } else {
  const q = sqrt(-2 * log(1 - p));
  x = -(((((c1 * q + c2) * q + c3) * q + c4) * q + c5) * q + c6) / ((((d1 * q + d2) * q + d3) * q + d4) * q + 1);
 }
 return x;
}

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

function cholesky(M: number, rho: number): number[][] {
 const L: number[][] = Array.from({ length: M }, () => Array(M).fill(0));
 for (let i = 0; i < M; i++) {
  for (let j = 0; j <= i; j++) {
   const r = i === j ? 1.0 : rho;
   let s = r;
   for (let k = 0; k < j; k++) s -= L[i][k] * L[j][k];
   if (i === j) L[i][j] = sqrt(max(s, 1e-10));
   else L[i][j] = s / max(L[j][j], 1e-10);
  }
 }
 return L;
}

function computeThresholds(currentRating: number, transMat: number[][]): number[] {
 const cumProbs: number[] = [];
 let sum = 0;
 for (let k = K_RATINGS - 1; k >= 0; k--) {
  sum += transMat[currentRating][k];
  cumProbs.push(sum);
 }
 cumProbs.reverse();
 const thresholds: number[] = [];
 for (let k = 0; k < K_RATINGS; k++) {
  thresholds.push(normInv(cumProbs[k]));
 }
 return thresholds;
}

interface ObligorState {
 faceValue: number;
 currentRating: number;
 thresholds: number[];
}

interface SimulationResult {
 portfolioValues: Float64Array;
 obligorStates: Int8Array[];
 sortedValues: Float64Array;
 meanValue: number;
 stdValue: number;
 var95: number;
 var99: number;
 var999: number;
 es95: number;
 es99: number;
 es999: number;
 expectedLoss: number;
 unexpectedLoss: number;
 skewness: number;
 kurtosis: number;
 marginalVaR: Float64Array;
 standaloneVaR: Float64Array;
 migrationCounts: Int32Array;
 obligorCount: number;
 nTrials: number;
 latencyMs: number;
}

function runSimulation(
 obligors: ObligorState[],
 rho: number,
 alpha: number,
 horizon: number,
 nTrials: number,
 recovScale: number,
): SimulationResult {
 const t0 = performance.now();
 const M = obligors.length;
 const rand = seededRandom(42);
 const L = cholesky(M, rho);

 const portfolioValues = new Float64Array(nTrials);
 const sortedValues = new Float64Array(nTrials);
 const obligorStates: Int8Array[] = [];
 const migrationCounts = new Int32Array(M * K_RATINGS);

 for (let trial = 0; trial < nTrials; trial++) {
  const Z = new Float64Array(M);
  for (let i = 0; i < M; i++) {
   let u1 = rand(), u2 = rand();
   while (u1 === 0) u1 = rand();
   while (u2 === 0) u2 = rand();
   Z[i] = sqrt(-2 * log(u1)) * cos(2 * PI * u2);
  }
  const X = new Float64Array(M);
  for (let i = 0; i < M; i++) {
   let s = 0;
   for (let j = 0; j <= i; j++) s += L[i][j] * Z[j];
   X[i] = s;
  }

  const trialStates = new Int8Array(M);
  let portfolioValue = 0;
  for (let i = 0; i < M; i++) {
   const thresh = obligors[i].thresholds;
   let state = K_RATINGS - 1;
   for (let k = 0; k < K_RATINGS; k++) {
    if (X[i] < thresh[k]) { state = k; break; }
   }
   trialStates[i] = state;
   migrationCounts[i * K_RATINGS + state]++;

   if (state === K_RATINGS - 1) {
    const a = recovScale * 5;
    const b = recovScale * 5;
    const rr = (() => {
     let u1 = rand(), u2 = rand();
     while (u1 === 0) u1 = rand();
     while (u2 === 0) u2 = rand();
     const g1 = sqrt(-2 * log(u1)) * cos(2 * PI * u2);
     const g2 = sqrt(-2 * log(u1)) * sin(2 * PI * u2);
     const x = a / (a + b);
     const s = 1 / sqrt(2 * (a + b + 1));
     const y = x + s * g1 * sqrt(2 * (a + b));
     return max(0, min(1, y));
    })();
    portfolioValue += obligors[i].faceValue * rr;
   } else {
    const spread = RATING_SPREADS[state];
    portfolioValue += obligors[i].faceValue * exp(-spread * horizon);
   }
  }
  portfolioValues[trial] = portfolioValue;
  sortedValues[trial] = portfolioValue;
  obligorStates.push(trialStates);
 }

 sortedValues.sort();
 const meanValue = portfolioValues.reduce((a, b) => a + b, 0) / nTrials;

 let variance = 0;
 for (let i = 0; i < nTrials; i++) {
  const d = portfolioValues[i] - meanValue;
  variance += d * d;
 }
 const stdValue = sqrt(variance / nTrials);

 const idx95 = round((1 - 0.95) * (nTrials - 1));
 const idx99 = round((1 - 0.99) * (nTrials - 1));
 const idx999 = round((1 - 0.999) * (nTrials - 1));
 const v95 = sortedValues[idx95];
 const v99 = sortedValues[idx99];
 const v999 = sortedValues[idx999];

 const var95 = meanValue - v95;
 const var99 = meanValue - v99;
 const var999 = meanValue - v999;

 let es95Sum = 0, es99Sum = 0, es999Sum = 0;
 let es95N = 0, es99N = 0, es999N = 0;
 for (let i = 0; i <= idx95; i++) { es95Sum += sortedValues[i]; es95N++; }
 for (let i = 0; i <= idx99; i++) { es99Sum += sortedValues[i]; es99N++; }
 for (let i = 0; i <= idx999; i++) { es999Sum += sortedValues[i]; es999N++; }
 const es95 = meanValue - (es95Sum / max(es95N, 1));
 const es99 = meanValue - (es99Sum / max(es99N, 1));
 const es999 = meanValue - (es999Sum / max(es999N, 1));

 const expectedLoss = meanValue - (portfolioValues.reduce((a, b) => a + b, 0) / nTrials);
 const unexpectedLoss = stdValue;

 let skew = 0, kurt = 0;
 for (let i = 0; i < nTrials; i++) {
  const d = (portfolioValues[i] - meanValue) / max(stdValue, 1e-10);
  skew += d * d * d;
  kurt += d * d * d * d;
 }
 skew /= nTrials;
 kurt /= nTrials;

 const marginalVaR = new Float64Array(M);
 const standaloneVaR = new Float64Array(M);
 const maxVal = max(...Array.from(portfolioValues));
 for (let i = 0; i < M; i++) {
  const shifted: number[] = [];
  for (let t = 0; t < nTrials; t++) {
   const state = obligorStates[t][i];
   let v: number;
   if (state === K_RATINGS - 1) {
    v = obligors[i].faceValue * 0.4;
   } else {
    v = obligors[i].faceValue * exp(-RATING_SPREADS[state] * horizon);
   }
   shifted.push(portfolioValues[t] - v + obligors[i].faceValue);
  }
  shifted.sort((a, b) => a - b);
  standaloneVaR[i] = max(obligors[i].faceValue - shifted[idx95], 0);
  marginalVaR[i] = var95 - (meanValue - shifted[idx95]);
 }

 const latencyMs = performance.now() - t0;
 return {
  portfolioValues, obligorStates, sortedValues,
  meanValue, stdValue,
  var95, var99, var999,
  es95, es99, es999,
  expectedLoss, unexpectedLoss,
  skewness: skew, kurtosis: kurt,
  marginalVaR, standaloneVaR,
  migrationCounts,
  obligorCount: M,
  nTrials,
  latencyMs,
 };
}

const ObligorPresets: { faceValues: number[]; ratings: number[] }[] = [
 { faceValues: [100, 80, 60, 50, 40, 30, 25, 20, 15, 10], ratings: [0, 1, 2, 3, 4, 5, 3, 2, 4, 6] },
 { faceValues: [200, 150, 100, 80, 60, 50, 40, 30, 20, 10], ratings: [3, 3, 4, 2, 5, 4, 1, 6, 3, 2] },
 { faceValues: [50, 50, 50, 50, 50, 50, 50, 50, 50, 50], ratings: [0, 1, 2, 3, 4, 5, 6, 3, 4, 2] },
 { faceValues: [300, 200, 100, 50, 30, 20, 15, 10, 5, 3], ratings: [6, 5, 4, 3, 2, 1, 0, 4, 5, 6] },
];

const HistogramCanvas: React.FC<{ result: SimulationResult | null; animFrame: number; alpha: number }> = ({ result, animFrame, alpha }) => {
 const canvasRef = useRef<HTMLCanvasElement>(null);
 const draw = useCallback(() => {
  const canvas = canvasRef.current;
  if (!canvas || !result) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const W = canvas.width, H = canvas.height;
  const pad = { t: 24, b: 28, l: 56, r: 20 };
  const pw = W - pad.l - pad.r, ph = H - pad.t - pad.b;

  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = '#0a0b0d';
  ctx.fillRect(0, 0, W, H);

  const vals = result.sortedValues;
  const nBins = 40;
  const vMin = vals[0], vMax = vals[vals.length - 1];
  const vRange = max(vMax - vMin, 1);
  const binWidth = vRange / nBins;
  const bins = new Float64Array(nBins);
  for (let i = 0; i < vals.length; i++) {
   const idx = min(floor((vals[i] - vMin) / binWidth), nBins - 1);
   bins[idx]++;
  }
  const freqMax = max(...Array.from(bins)) * 1.15;

  const toX = (v: number) => pad.l + ((v - vMin) / vRange) * pw;
  const toY = (f: number) => pad.t + ph - (f / freqMax) * ph;

  ctx.strokeStyle = 'rgba(255,255,255,0.04)';
  ctx.lineWidth = 0.5;
  for (let i = 0; i <= 5; i++) {
   const y = pad.t + (i / 5) * ph;
   ctx.beginPath(); ctx.moveTo(pad.l, y); ctx.lineTo(pad.l + pw, y); ctx.stroke();
  }

  const grad = ctx.createLinearGradient(0, pad.t, 0, pad.t + ph);
  grad.addColorStop(0, 'rgba(16,185,129,0.6)');
  grad.addColorStop(0.7, 'rgba(16,185,129,0.25)');
  grad.addColorStop(1, 'rgba(245,158,11,0.1)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  for (let i = 0; i < nBins; i++) {
   const x = toX(vMin + i * binWidth);
   const w = max(toX(vMin + (i + 1) * binWidth) - toX(vMin + i * binWidth) - 0.5, 0.5);
   const h = toY(bins[i]);
   if (i === 0) ctx.moveTo(x, pad.t + ph);
   ctx.rect(x, toY(bins[i]), w, ph - toY(bins[i]) + pad.t);
  }
  ctx.fill();

  ctx.strokeStyle = 'rgba(16,185,129,0.3)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let i = 0; i < nBins; i++) {
   const x = toX(vMin + i * binWidth);
   const w = max(toX(vMin + (i + 1) * binWidth) - toX(vMin + i * binWidth) - 0.5, 0.5);
   ctx.rect(x, toY(bins[i]), w, ph - toY(bins[i]) + pad.t);
  }
  ctx.stroke();

  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.font = '9px monospace';
  ctx.textAlign = 'right';
  for (let i = 0; i <= 5; i++) {
   const v = vMin + (i / 5) * vRange;
   ctx.fillText(v >= 1000 ? (v / 1000).toFixed(0) + 'K' : v.toFixed(0), pad.l - 6, pad.t + ph - (i / 5) * ph + 3);
  }
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(255,255,255,0.2)';
  ctx.font = '8px monospace';
  ctx.fillText('Portfolio Terminal Value ($)', pad.l + pw / 2, H - 4);
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  ctx.font = '8px monospace';
  ctx.textAlign = 'left';
  ctx.fillText('Freq', pad.l + 2, pad.t + 10);

  const idxAlpha = round((1 - alpha) * (result.nTrials - 1));
  const varVal = result.sortedValues[idxAlpha];
  const varX = toX(varVal);

  const pulse = 0.7 + 0.3 * sin(animFrame * 0.05);
  ctx.strokeStyle = `rgba(220,38,38,${pulse})`;
  ctx.lineWidth = 2.5;
  ctx.shadowColor = `rgba(220,38,38,${0.4 * pulse})`;
  ctx.shadowBlur = 12;
  ctx.beginPath();
  ctx.moveTo(varX, pad.t);
  ctx.lineTo(varX, pad.t + ph);
  ctx.stroke();
  ctx.shadowBlur = 0;

  ctx.fillStyle = `rgba(220,38,38,${pulse})`;
  ctx.font = 'bold 9px monospace';
  ctx.textAlign = 'center';
  const label = 'CVaR' + (alpha * 100).toFixed(0) + '% =' + (result.var95 > 0 ? ' $' + (result.var95 >= 1000 ? (result.var95 / 1000).toFixed(1) + 'K' : result.var95.toFixed(0)) : ' $0');
  ctx.fillText(label, varX, pad.t - 4);

  const meanX = toX(result.meanValue);
  ctx.strokeStyle = 'rgba(0,240,255,0.4)';
  ctx.lineWidth = 1;
  ctx.setLineDash([4, 3]);
  ctx.beginPath();
  ctx.moveTo(meanX, pad.t);
  ctx.lineTo(meanX, pad.t + ph);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = 'rgba(0,240,255,0.5)';
  ctx.font = '8px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('E[V]', meanX, pad.t + ph + 12);
 }, [result, animFrame, alpha]);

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

const MigrationHeatmapCanvas: React.FC<{ result: SimulationResult | null; animFrame: number; obligors: ObligorState[] }> = ({ result, animFrame, obligors }) => {
 const canvasRef = useRef<HTMLCanvasElement>(null);
 const draw = useCallback(() => {
  const canvas = canvasRef.current;
  if (!canvas || !result || obligors.length === 0) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const W = canvas.width, H = canvas.height;
  const M = obligors.length;
  const gap = 1.5;
  const side = min((W - gap) / M - gap, (H - gap) / M - gap, 18);
  const totalW = M * (side + gap) + gap;
  const totalH = M * (side + gap) + gap;
  const ox = (W - totalW) / 2;
  const oy = (H - totalH) / 2;

  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = '#0a0b0d';
  ctx.fillRect(0, 0, W, H);

  const trialIdx = floor(animFrame / 2) % result.nTrials;
  const states = result.obligorStates[trialIdx];

  if (ox > 10) {
   ctx.fillStyle = 'rgba(255,255,255,0.15)';
   ctx.font = '7px monospace';
   ctx.textAlign = 'right';
   for (let i = 0; i < M; i++) {
    ctx.fillText(RATING_LABELS[i], ox - 3, oy + i * (side + gap) + side / 2 + 2);
   }
   ctx.textAlign = 'center';
   for (let j = 0; j < M; j++) {
    ctx.fillText(RATING_LABELS[j], ox + j * (side + gap) + side / 2, oy - 6);
   }
   ctx.fillStyle = 'rgba(255,255,255,0.08)';
   ctx.font = '6px monospace';
   ctx.textAlign = 'left';
   ctx.fillText('To \\ From', ox - 2, oy - 8);
  }

  for (let i = 0; i < M; i++) {
   for (let j = 0; j < M; j++) {
    const x = ox + gap + j * (side + gap);
    const y = oy + gap + i * (side + gap);
    const stateI = states ? states[i] : 0;
    const stateJ = states ? states[j] : 0;
    const avgState = (stateI + stateJ) / 2;

    let color: string;
    if (stateI === K_RATINGS - 1 || stateJ === K_RATINGS - 1) {
     const pulse = 0.6 + 0.4 * sin(animFrame * 0.1 + i * 0.5 + j * 0.3);
     color = `rgba(220,38,38,${pulse})`;
    } else if (avgState <= 1.5) {
     color = 'rgba(59,130,246,0.7)';
    } else if (avgState <= 3.5) {
     color = 'rgba(16,185,129,0.6)';
    } else if (avgState <= 5.5) {
     const pulse = 0.6 + 0.4 * sin(animFrame * 0.08 + i * 0.7 + j * 0.2);
     color = `rgba(245,158,11,${pulse})`;
    } else if (avgState <= 6.5) {
     const pulse = 0.5 + 0.5 * sin(animFrame * 0.06 + i * 0.3 + j * 0.7);
     color = `rgba(147,51,234,${pulse})`;
    } else {
     const pulse = 0.5 + 0.5 * sin(animFrame * 0.12 + i * 0.9 + j * 0.5);
     color = `rgba(220,38,38,${0.5 + 0.3 * pulse})`;
    }
    ctx.fillStyle = color;
    ctx.fillRect(x, y, side, side);
   }
  }

  if (ox > 10) {
   ctx.fillStyle = 'rgba(255,255,255,0.06)';
   ctx.font = '7px monospace';
   ctx.textAlign = 'left';
   ctx.fillText('Trial ' + (trialIdx + 1) + '/' + result.nTrials, ox, oy + totalH + 12);
   const legX = ox + 100;
   const legItems = [
    { label: 'â–² Upgrade', color: 'rgba(59,130,246,0.8)' },
    { label: 'Stable', color: 'rgba(16,185,129,0.7)' },
    { label: 'â–¼ Downgrade', color: 'rgba(245,158,11,0.8)' },
    { label: 'âš  Multi-notch', color: 'rgba(147,51,234,0.8)' },
    { label: 'âœ– Default', color: 'rgba(220,38,38,0.9)' },
   ];
   for (let l = 0; l < legItems.length; l++) {
    const lx = legX + l * 80;
    ctx.fillStyle = legItems[l].color;
    ctx.fillRect(lx, oy + totalH + 8, 8, 8);
    ctx.fillStyle = 'rgba(255,255,255,0.3)';
    ctx.font = '6px monospace';
    ctx.textAlign = 'left';
    ctx.fillText(legItems[l].label, lx + 10, oy + totalH + 15);
   }
  }
 }, [result, animFrame, obligors]);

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
 symbol: string; value: number; min: number; max: number; step: number;
 decimals?: number; suffix?: string; onChange: (v: number) => void; desc?: string;
}> = ({ symbol, value, min, max, step, decimals = 3, suffix = '', onChange, desc }) => {
 const displayVal = decimals === 0 ? value.toString() : value.toFixed(decimals);
 return (
  <div className="space-y-1">
   <div className="flex items-center justify-between">
    <span className="font-mono text-xs text-white/60 uppercase tracking-wider">{symbol}</span>
    <span className="font-mono text-sm text-white">{displayVal}{suffix}</span>
   </div>
   {desc && <div className="font-mono text-[10px] text-white/40 leading-tight">{desc}</div>}
   <input type="range" min={min} max={max} step={step} value={value}
    onChange={e => onChange(parseFloat(e.target.value))}
    className="w-full h-1 appearance-none cursor-pointer"
    style={{ background: 'rgba(255,255,255,0.08)', outline: 'none' }}
   />
   <style>{'input[type=range]::-webkit-slider-thumb { -webkit-appearance: none; width: 10px; height: 10px; background: rgba(255,255,255,0.5); cursor: pointer; border: none; } input[type=range]::-moz-range-thumb { width: 10px; height: 10px; background: rgba(255,255,255,0.5); cursor: pointer; border: none; } input[type=range] { -webkit-appearance: none; appearance: none; }'}</style>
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

export const CreditMetricsWorkspace: React.FC<{ onBack?: () => void }> = ({ onBack }) => {
 const [portfolioPreset, setPortfolioPreset] = useState(0);
 const [rho, setRho] = useState(0.25);
 const [alpha, setAlpha] = useState(0.99);
 const [horizon, setHorizon] = useState(1.0);
 const [nTrials, setNTrials] = useState(5000);
 const [recovScale, setRecovScale] = useState(1.0);
 const [animFrame, setAnimFrame] = useState(0);
 const [running, setRunning] = useState(false);

 const obligors = useMemo(() => {
  const preset = ObligorPresets[portfolioPreset % ObligorPresets.length];
  return preset.faceValues.map((fv, i) => ({
   faceValue: fv,
   currentRating: preset.ratings[i],
   thresholds: computeThresholds(preset.ratings[i], ONE_YEAR_TRANSITION_MATRIX),
  }));
 }, [portfolioPreset]);

 const totalFaceValue = useMemo(() => obligors.reduce((a, b) => a + b.faceValue, 0), [obligors]);

 const result = useMemo(() => {
  setRunning(true);
  const sim = runSimulation(obligors, rho, alpha, horizon, nTrials, recovScale);
  setRunning(false);
  return sim;
 }, [obligors, rho, alpha, horizon, nTrials, recovScale]);

 useEffect(() => {
  let id: number;
  const loop = () => { setAnimFrame(f => f + 1); id = requestAnimationFrame(loop); };
  id = requestAnimationFrame(loop);
  return () => cancelAnimationFrame(id);
 }, []);

 const formatDollar = (v: number) => {
  if (v >= 1e6) return '$' + (v / 1e6).toFixed(2) + 'M';
  if (v >= 1e3) return '$' + (v / 1e3).toFixed(1) + 'K';
  return '$' + v.toFixed(0);
 };

 const formatPct = (v: number, base: number) => {
  if (base <= 0) return '0%';
  return (v / base * 100).toFixed(2) + '%';
 };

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
       background: 'linear-gradient(135deg, rgba(245,158,11,0.15), rgba(220,38,38,0.1))',
       border: '1px solid rgba(245,158,11,0.2)',
       boxShadow: "none",
       color: '#f59e0b',
      }}>
      CM
     </div>
     <div>
      <h1 className="text-xl font-bold text-white tracking-tight flex items-center gap-2 flex-wrap">
       CreditMetrics Portfolio Risk Framework
       <span className="text-xs bg-[#0a0b0d] border border-white/5 text-white/40 px-1.5 py-0.5 rounded uppercase tracking-widest font-mono" style={{ color: '#f59e0b', borderColor: 'rgba(245,158,11,0.15)' }}>
        MULTI-OBLIGOR CREDIT VAR
       </span>
      </h1>
      <p className="text-sm text-white/40">Non-linear credit VaR via joint migration probabilities &mdash; Cholesky-correlated Monte Carlo simulation</p>
     </div>
     <div className="ml-auto hidden sm:flex items-center gap-3">
      <div className={`w-1.5 h-1.5 rounded-none ${running ? 'bg-yellow-400 animate-pulse' : 'bg-[#f59e0b]'}`}
       style={{ boxShadow: "none" }} />
      <span className="text-[10px] font-mono text-white/40">LATENCY:</span>
      <span className="text-xs font-mono font-bold text-[#f59e0b]">{result.latencyMs.toFixed(1)}ms</span>
     </div>
    </div>

    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
     <div className="lg:col-span-12 bg-[#0a0b0d] border border-white/5 rounded-none p-6 text-center">
      <div className="text-xs text-white/40 font-mono uppercase tracking-widest mb-4">
       Governing Equations &mdash; CreditMetrics Portfolio Risk Framework
      </div>
      <div className="space-y-3">
       <div className="pb-2 border-b border-white/5">
        <p className="text-xs text-[#f59e0b] font-mono uppercase tracking-wider mb-2">Credit Migration Thresholds (Latent Asset Return Space)</p>
        <div className="flex items-center justify-center gap-1.5 flex-wrap text-base sm:text-lg leading-relaxed font-mono">
         <span className="text-white font-semibold">Z</span>
         <span className="text-sm text-white/40 align-sub">ik</span>
         <span className="text-white font-semibold"> = N</span>
         <span className="text-sm text-white/40 align-sub">&minus;1</span>
         <span className="text-white font-semibold">( </span>
         <span className="text-cyan-400 font-bold">&sum;</span>
         <span className="text-sm text-white/40 align-sub">j=k</span>
         <span className="text-sm text-white/40 align-sub" style={{ marginLeft: '-2px' }}>K</span>
         <span className="text-white font-semibold"> p</span>
         <span className="text-sm text-white/40 align-sub">ij</span>
         <span className="text-white font-semibold"> ) &nbsp;&nbsp;|&nbsp;&nbsp; Z</span>
         <span className="text-sm text-white/40 align-sub">i,k+1</span>
         <span className="text-white font-semibold"> &le; X</span>
         <span className="text-sm text-white/40 align-sub">i</span>
         <span className="text-white font-semibold"> &lt; Z</span>
         <span className="text-sm text-white/40 align-sub">ik</span>
        </div>
       </div>
       <div className="pb-2 border-b border-white/5">
        <p className="text-xs text-[#8b5cf6] font-mono uppercase tracking-wider mb-2">Joint Multivariate Simulation &amp; Portfolio Revaluation</p>
        <div className="flex items-center justify-center gap-1.5 flex-wrap text-base sm:text-lg leading-relaxed font-mono">
         <span className="text-white font-semibold">X = [X</span>
         <span className="text-sm text-white/40 align-sub">1</span>
         <span className="text-white font-semibold">, ..., X</span>
         <span className="text-sm text-white/40 align-sub">M</span>
         <span className="text-white font-semibold">]</span>
         <span className="text-sm text-white/40 align-sub">T</span>
         <span className="text-white font-semibold"> ~ N(0, &Sigma;) &nbsp;&nbsp;|&nbsp;&nbsp; V</span>
         <span className="text-sm text-white/40 align-sub">n</span>
         <span className="text-white font-semibold"> = </span>
         <span className="text-cyan-400 font-bold">&sum;</span>
         <span className="text-sm text-white/40 align-sub">i=1</span>
         <span className="text-sm text-white/40 align-sub" style={{ marginLeft: '-2px' }}>M</span>
         <span className="text-white font-semibold"> v</span>
         <span className="text-sm text-white/40 align-sub">i</span>
         <span className="text-white font-semibold">(k) </span>
        </div>
       </div>
       <div>
        <p className="text-xs text-[#f43f5e] font-mono uppercase tracking-wider mb-2">Credit Value-at-Risk &amp; Expected Shortfall</p>
        <div className="flex items-center justify-center gap-1.5 flex-wrap text-base sm:text-base leading-relaxed font-mono">
         <span className="text-white font-semibold">CVaR</span>
         <span className="text-sm text-white/40 align-sub">&alpha;</span>
         <span className="text-white font-semibold"> = E[V] &minus; V</span>
         <span className="text-sm text-white/40 align-sub">1&minus;&alpha;</span>
         <span className="text-white font-semibold"> &nbsp;&nbsp;|&nbsp;&nbsp; ES</span>
         <span className="text-sm text-white/40 align-sub">&alpha;</span>
         <span className="text-white font-semibold"> = E[V] &minus; E[V | V &le; V</span>
         <span className="text-sm text-white/40 align-sub">1&minus;&alpha;</span>
         <span className="text-white font-semibold">]</span>
        </div>
       </div>
      </div>
     </div>

     <div className="lg:col-span-4 bg-[#0a0b0d] border border-white/5 rounded-none p-5 space-y-4">
      <div className="text-xs text-white font-semibold uppercase tracking-wider flex items-center gap-2">
       <Settings2 size={14} className="text-[#f59e0b]" />
       Portfolio Configuration &amp; Control Parameters
      </div>

      <div className="pb-2 border-b border-white/5">
       <p className="text-[10px] text-white/40 font-bold uppercase tracking-wider font-mono mb-2">Portfolio Selection</p>
       <div className="flex items-center gap-2">
        <select value={portfolioPreset} onChange={e => setPortfolioPreset(parseInt(e.target.value))}
         className="flex-1 bg-[#0a0b0d] border border-white/5 rounded text-xs font-mono px-2 py-2 outline-none focus:border-[#f59e0b]/50 transition-colors text-white/40">
         <option value={0}>Diversified Investment Grade</option>
         <option value={1}>Concentrated High-Yield</option>
         <option value={2}>Equal Weight Sovereign</option>
         <option value={3}>Distressed / Crossover</option>
        </select>
       </div>
       <div className="mt-2 flex flex-wrap gap-1">
        {obligors.map((o, i) => (
         <span key={i} className="text-[9px] font-mono px-1.5 py-0.5 rounded"
          style={{
           background: `rgba(245,158,11,0.08)`,
           border: '1px solid rgba(245,158,11,0.12)',
           color: '#f59e0b',
          }}>
          {RATING_LABELS[o.currentRating]}: ${o.faceValue}M
         </span>
        ))}
       </div>
       <p className="text-[10px] text-white/40 font-mono mt-1">Total Notional: ${totalFaceValue}M &bull; {obligors.length} obligors</p>
      </div>

      <div>
       <p className="text-[10px] text-white/40 font-bold uppercase tracking-wider font-mono mb-2">Structural Correlation Parameters</p>
        <SliderInput symbol="Ï" value={rho} min={0.0} max={0.80} step={0.01} decimals={2} onChange={setRho} desc="Systemic linkage between obligor asset returns" />
      </div>

      <div>
       <p className="text-[10px] text-white/40 font-bold uppercase tracking-wider font-mono mb-2">Risk &amp; Simulation Control</p>
        <SliderInput symbol="Î±" value={alpha} min={0.90} max={0.999} step={0.001} decimals={3} onChange={setAlpha} desc="VaR confidence ceiling (95% - 99.9%)" />
        <SliderInput symbol="T" value={horizon} min={0.25} max={5.0} step={0.25} decimals={2} suffix="yr" onChange={setHorizon} desc="Forward evaluation window" />
        <SliderInput symbol="N" value={nTrials} min={500} max={50000} step={500} decimals={0} onChange={setNTrials} desc="Number of simulated portfolio paths" />
        <SliderInput symbol="Ïƒ_R" value={recovScale} min={0.2} max={2.0} step={0.1} decimals={1} onChange={setRecovScale} desc="Beta distribution scale for recovery rates" />
      </div>

      <div className="pt-2 border-t border-white/5/60">
       <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5">
         <Zap size={10} className="text-[#f59e0b]" />
         <span className="text-xs font-mono font-semibold text-[#f59e0b] uppercase tracking-wider">SIMULATION STATUS</span>
        </div>
        <span className="text-[10px] font-mono text-emerald-400">
         {nTrials.toLocaleString()} TRIALS
        </span>
       </div>
      </div>
     </div>

     <div className="lg:col-span-4 space-y-5">
      <div className="text-xs text-white font-semibold uppercase tracking-wider flex items-center gap-2">
       <ShieldAlert size={14} className="text-[#f43f5e]" />
       Portfolio Risk Metrics &amp; Value-at-Risk
      </div>

      <div className="grid grid-cols-3 gap-2">
       <MetricBlock label="CVaR 95" value={formatDollar(result.var95)} color="#06b6d4"
        sub={formatPct(result.var95, totalFaceValue)} />
       <MetricBlock label="CVaR 99" value={formatDollar(result.var99)} color="#f59e0b"
        sub={formatPct(result.var99, totalFaceValue)} />
       <MetricBlock label="CVaR 99.9" value={formatDollar(result.var999)} color="#f43f5e"
        sub={formatPct(result.var999, totalFaceValue)} />
      </div>

      <div className="grid grid-cols-3 gap-2">
       <MetricBlock label="ES 95" value={formatDollar(result.es95)} color="#06b6d4"
        sub={formatPct(result.es95, totalFaceValue)} />
       <MetricBlock label="ES 99" value={formatDollar(result.es99)} color="#f59e0b"
        sub={formatPct(result.es99, totalFaceValue)} />
       <MetricBlock label="ES 99.9" value={formatDollar(result.es999)} color="#f43f5e"
        sub={formatPct(result.es999, totalFaceValue)} />
      </div>

      <div className="text-xs text-white font-semibold uppercase tracking-wider flex items-center gap-2 mt-2">
       <Sigma size={14} className="text-[#8b5cf6]" />
       Portfolio Loss Moments
      </div>

      <div className="grid grid-cols-4 gap-2">
       <MetricBlock label="E[V]" value={formatDollar(result.meanValue)} color="#10b981"
        sub={'Expected value'} />
       <MetricBlock label="Std Dev" value={formatDollar(result.stdValue)} color="#06b6d4"
        sub={'Portfolio vol'} />
       <MetricBlock label="Skewness" value={result.skewness.toFixed(3)} color={result.skewness < 0 ? '#f43f5e' : '#10b981'}
        sub={result.skewness < 0 ? 'Left-tail heavy' : 'Right-tail heavy'} />
       <MetricBlock label="Kurtosis" value={result.kurtosis.toFixed(2)} color="#f59e0b"
        sub={result.kurtosis > 3 ? 'Fat tails' : 'Normal-like'} />
      </div>

      <div className="text-xs text-white font-semibold uppercase tracking-wider flex items-center gap-2 mt-2">
       <BarChart3 size={14} className="text-[#3b82f6]" />
       Marginal Risk Contributions
      </div>

      <div className="bg-[#0a0b0d] border border-white/5 rounded-none p-3">
       <div className="max-h-40 overflow-y-auto space-y-1">
        {obligors.map((o, i) => (
         <div key={i} className="flex items-center justify-between text-[10px] font-mono border-b border-white/5 pb-1 last:border-0">
          <span className="text-white/40">
           <span className="inline-block w-5 text-center rounded text-[8px] font-bold px-1 py-0.5 mr-1"
            style={{
             background: o.currentRating >= 6 ? 'rgba(220,38,38,0.15)' : o.currentRating >= 4 ? 'rgba(245,158,11,0.15)' : 'rgba(16,185,129,0.15)',
             color: o.currentRating >= 6 ? '#f43f5e' : o.currentRating >= 4 ? '#f59e0b' : '#10b981',
            }}>
            {RATING_LABELS[o.currentRating]}
           </span>
           ${o.faceValue}M
          </span>
          <span className="flex items-center gap-3">
           <span className="text-white/40">Standalone: <span className="text-cyan-400 font-bold">{formatDollar(result.standaloneVaR[i])}</span></span>
           <span className="text-white/40">Marginal: <span className="text-[#f59e0b] font-bold">{formatDollar(result.marginalVaR[i])}</span></span>
          </span>
         </div>
        ))}
       </div>
      </div>
     </div>

     <div className="lg:col-span-4 bg-[#0a0b0d] border border-white/5 rounded-none p-5 space-y-4">
      <div className="flex items-center justify-between border-b border-white/5 pb-2">
       <div>
        <h2 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2">
         <Activity size={14} className="text-[#f59e0b]" />
         Live Output Animation
        </h2>
        <p className="text-[10px] font-mono text-white/40 uppercase tracking-widest">Distribution Histogram &bull; Migration Heatmap</p>
       </div>
      </div>

      <div className="bg-[#0a0b0d] border border-white/5 rounded-none p-1">
       <p className="text-[10px] font-mono text-white/40 mb-0.5 text-center">
        Portfolio Value Distribution &mdash; {nTrials.toLocaleString()} MC paths &bull; &alpha; = {(alpha * 100).toFixed(1)}%
       </p>
       <div style={{ height: 200 }}>
        <HistogramCanvas result={result} animFrame={animFrame} alpha={alpha} />
       </div>
      </div>

      <div className="bg-[#0a0b0d] border border-white/5 rounded-none p-1">
       <p className="text-[10px] font-mono text-white/40 mb-0.5 text-center">
        Multi-Obligor Joint Migration Grid &mdash; Color tracks credit state per trial
       </p>
       <div style={{ height: 240 }}>
        <MigrationHeatmapCanvas result={result} animFrame={animFrame} obligors={obligors} />
       </div>
      </div>

      <div className="text-xs font-mono text-white/40 bg-[#0a0b0d] p-3 rounded-none border border-white/5 leading-relaxed text-center">
       <span className="text-white/40 font-bold">Interactive Physics:</span> Raising <span className="text-cyan-400 font-bold">&rho;</span> compresses the histogram peak and extends the left tail (cascading defaults). The Crimson <span className="text-[#f43f5e] font-bold">CVaR</span> line tracks deeper into the tail as <span className="text-[#f43f5e] font-bold">&alpha;</span> climbs.
      </div>
     </div>
    </div>
   </div>
   <style>{`.blink { animation: blinkWarning 1.2s ease-in-out infinite; } @keyframes blinkWarning { 0%, 100% { opacity: 1; } 50% { opacity: 0.4; } }`}</style>
  </div>
 );
};
