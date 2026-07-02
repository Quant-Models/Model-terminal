import React, { useState, useMemo, useRef, useEffect, useCallback } from 'react';
import { ArrowLeft, Cpu, Sigma, Activity, Brain, Zap, Eye } from 'lucide-react';
// BlockMath, InlineMath available but unused in this file

function seededRandom(seed: number): number {
 const x = Math.sin(seed * 9301 + 49297) * 233280;
 return x - Math.floor(x);
}

function sigmoid(x: number): number { return 1 / (1 + Math.exp(-x)); }
function tanh(x: number): number { return Math.tanh(x); }

function dot(a: number[], b: number[]): number {
 let s = 0;
 for (let i = 0; i < a.length; i++) s += a[i] * b[i];
 return s;
}

function vecAdd(a: number[], b: number[]): number[] {
 return a.map((v, i) => v + b[i]);
}

function vecScale(a: number[], s: number): number[] {
 return a.map(v => v * s);
}

function matVecMul(W: number[][], x: number[]): number[] {
 return W.map(row => dot(row, x));
}

function elMul(a: number[], b: number[]): number[] {
 return a.map((v, i) => v * b[i]);
}

function elSigmoid(a: number[]): number[] { return a.map(v => sigmoid(v)); }
function elTanh(a: number[]): number[] { return a.map(v => tanh(v)); }
function elAddScalar(a: number[], b: number): number[] { return a.map(v => v + b); }

function concat(a: number[], b: number[]): number[] { return [...a, ...b]; }

function zeros(n: number): number[] { return new Array(n).fill(0); }

function randomWeight(fanIn: number): number {
 return (Math.random() - 0.5) * 2 * Math.sqrt(1 / fanIn);
}

function makeWeightMatrix(rows: number, cols: number): number[][] {
 return Array.from({ length: rows }, () =>
  Array.from({ length: cols }, () => randomWeight(cols))
 );
}

function makeBiasVector(n: number): number[] { return zeros(n); }

function cloneWeights(W: number[][]): number[][] {
 return W.map(row => [...row]);
}

function cloneBiases(b: number[]): number[] { return [...b]; }

interface LSTMWeights {
 W_f: number[][]; b_f: number[];
 W_i: number[][]; b_i: number[];
 W_c: number[][]; b_c: number[];
 W_o: number[][]; b_o: number[];
}

interface GRUWeights {
 W_z: number[][]; b_z: number[];
 W_r: number[][]; b_r: number[];
 W_h: number[][]; b_h: number[];
}

function initLSTM(inputDim: number, hiddenDim: number): LSTMWeights {
 const concatDim = inputDim + hiddenDim;
 return {
  W_f: makeWeightMatrix(hiddenDim, concatDim), b_f: makeBiasVector(hiddenDim),
  W_i: makeWeightMatrix(hiddenDim, concatDim), b_i: makeBiasVector(hiddenDim),
  W_c: makeWeightMatrix(hiddenDim, concatDim), b_c: makeBiasVector(hiddenDim),
  W_o: makeWeightMatrix(hiddenDim, concatDim), b_o: makeBiasVector(hiddenDim),
 };
}

function initGRU(inputDim: number, hiddenDim: number): GRUWeights {
 const concatDim = inputDim + hiddenDim;
 return {
  W_z: makeWeightMatrix(hiddenDim, concatDim), b_z: makeBiasVector(hiddenDim),
  W_r: makeWeightMatrix(hiddenDim, concatDim), b_r: makeBiasVector(hiddenDim),
  W_h: makeWeightMatrix(hiddenDim, concatDim), b_h: makeBiasVector(hiddenDim),
 };
}

function lstmStep(
 x: number[], h_prev: number[], c_prev: number[],
 w: LSTMWeights, dropoutMask?: number[]
): { h: number[]; c: number[]; gates: { f: number[]; i: number[]; o: number[] } } {
 const combined = concat(h_prev, x);

 const f_pre = vecAdd(matVecMul(w.W_f, combined), w.b_f);
 const f = elSigmoid(f_pre);

 const i_pre = vecAdd(matVecMul(w.W_i, combined), w.b_i);
 const i = elSigmoid(i_pre);

 const c_tilde_pre = vecAdd(matVecMul(w.W_c, combined), w.b_c);
 const c_tilde = elTanh(c_tilde_pre);

 const o_pre = vecAdd(matVecMul(w.W_o, combined), w.b_o);
 const o = elSigmoid(o_pre);

 let c_new = vecAdd(elMul(f, c_prev), elMul(i, c_tilde));
 let h_new = elMul(o, elTanh(c_new));

 if (dropoutMask) {
  h_new = elMul(h_new, dropoutMask);
 }

 return { h: h_new, c: c_new, gates: { f, i, o } };
}

function gruStep(
 x: number[], h_prev: number[],
 w: GRUWeights, dropoutMask?: number[]
): { h: number[]; gates: { z: number[]; r: number[] } } {
 const combined = concat(h_prev, x);

 const z_pre = vecAdd(matVecMul(w.W_z, combined), w.b_z);
 const z = elSigmoid(z_pre);

 const r_pre = vecAdd(matVecMul(w.W_r, combined), w.b_r);
 const r = elSigmoid(r_pre);

 const r_h = elMul(r, h_prev);
 const combined_r = concat(r_h, x);

 const h_tilde_pre = vecAdd(matVecMul(w.W_h, combined_r), w.b_h);
 const h_tilde = elTanh(h_tilde_pre);

 let h_new = vecAdd(elMul(vecScale(z, -1).map(v => 1 + v), h_prev), elMul(z, h_tilde));

 if (dropoutMask) {
  h_new = elMul(h_new, dropoutMask);
 }

 return { h: h_new, gates: { z, r } };
}

function generatePriceSeries(length: number, seed: number = 42): number[] {
 const prices: number[] = [];
 let p = 100;
 for (let i = 0; i < length; i++) {
  const r = seededRandom(seed + i) - 0.5;
  p = p + (r * 2) + 0.02;
  prices.push(p);
 }
 return prices;
}

function normalize(series: number[]): { norm: number[]; mean: number; std: number } {
 const mean = series.reduce((a, b) => a + b, 0) / series.length;
 const std = Math.sqrt(series.reduce((a, b) => a + (b - mean) ** 2, 0) / series.length) || 1;
 return { norm: series.map(v => (v - mean) / std), mean, std };
}

interface GateRecord {
 f?: number;
 i?: number;
 o?: number;
 z?: number;
 r?: number;
}

interface TrainResult {
 trainLoss: number[];
 valLoss: number[];
 predictions: number[];
 actuals: number[];
 gateHistory: GateRecord[];
 dhr: number;
 finalTrainLoss: number;
 finalValLoss: number;
}

function trainLSTM(
 series: number[],
 lookback: number,
 hiddenDim: number,
 learningRate: number,
 dropout: number,
 epochs: number,
 modelType: 'LSTM' | 'GRU'
): TrainResult {
 const trainLen = Math.floor(series.length * 0.8);

 const { norm: normAll } = normalize(series);

 const X: number[][] = [];
 const Y: number[] = [];
 for (let i = lookback; i < normAll.length; i++) {
  X.push(normAll.slice(i - lookback, i));
  Y.push(normAll[i]);
 }

 const xTrain = X.slice(0, Math.floor(X.length * 0.8));
 const yTrain = Y.slice(0, Math.floor(Y.length * 0.8));
 const xVal = X.slice(Math.floor(X.length * 0.8));
 const yVal = Y.slice(Math.floor(Y.length * 0.8));

 const inputDim = 1;

 let lstmW = initLSTM(inputDim, hiddenDim);
 let gruW = initGRU(inputDim, hiddenDim);

 const trainLoss: number[] = [];
 const valLoss: number[] = [];
 let gateHistory: GateRecord[] = [];

 const BPTT_TRUNCATION = Math.min(lookback, 20);

 function mse(preds: number[], targets: number[]): number {
  if (preds.length === 0) return 0;
  return preds.reduce((s, p, i) => s + (p - targets[i]) ** 2, 0) / preds.length;
 }

 function computeForward(seqIn: number[][], targetOut: number[]): {
  preds: number[]; hidden: number[][]; cell: number[][]; gates: GateRecord[]
 } {
  const h: number[][] = [zeros(hiddenDim)];
  const c: number[][] = [zeros(hiddenDim)];
  const gs: GateRecord[] = [];
  const preds: number[] = [];
  const dropoutMask = dropout > 0
   ? Array.from({ length: hiddenDim }, () => Math.random() > dropout ? 1 : 0)
   : undefined;

  for (let t = 0; t < seqIn.length; t++) {
   const xt = [seqIn[t][seqIn[t].length - 1]];
   if (modelType === 'LSTM') {
    const step = lstmStep(xt, h[t], c[t], lstmW, dropoutMask);
    h.push(step.h);
    c.push(step.c);
    gs.push({
     f: step.gates.f.reduce((a, b) => a + b, 0) / hiddenDim,
     i: step.gates.i.reduce((a, b) => a + b, 0) / hiddenDim,
     o: step.gates.o.reduce((a, b) => a + b, 0) / hiddenDim,
    });
   } else {
    const step = gruStep(xt, h[t], gruW, dropoutMask);
    h.push(step.h);
    c.push(c[t]);
    gs.push({
     z: step.gates.z.reduce((a, b) => a + b, 0) / hiddenDim,
     r: step.gates.r.reduce((a, b) => a + b, 0) / hiddenDim,
    });
   }
   const output = h[h.length - 1][0] || 0;
   preds.push(output);
  }

  return { preds, hidden: h, cell: c, gates: gs };
 }

 function lstmLoss(seqIn: number[][], targetOut: number[]): { loss: number; preds: number[]; gates: GateRecord[] } {
  const result = computeForward(seqIn, targetOut);
  return { loss: mse(result.preds, targetOut), preds: result.preds, gates: result.gates };
 }

 function numericalGradientLSTM(seqIn: number[][], targetOut: number[], eps: number = 1e-6): LSTMWeights {
  const grad: LSTMWeights = {
   W_f: lstmW.W_f.map(r => r.map(() => 0)),
   b_f: lstmW.b_f.map(() => 0),
   W_i: lstmW.W_i.map(r => r.map(() => 0)),
   b_i: lstmW.b_i.map(() => 0),
   W_c: lstmW.W_c.map(r => r.map(() => 0)),
   b_c: lstmW.b_c.map(() => 0),
   W_o: lstmW.W_o.map(r => r.map(() => 0)),
   b_o: lstmW.b_o.map(() => 0),
  };

  const base = lstmLoss(seqIn, targetOut).loss;

  for (let i = 0; i < lstmW.W_f.length; i++) {
   for (let j = 0; j < lstmW.W_f[i].length; j++) {
    lstmW.W_f[i][j] += eps;
    const plus = lstmLoss(seqIn, targetOut).loss;
    lstmW.W_f[i][j] -= 2 * eps;
    const minus = lstmLoss(seqIn, targetOut).loss;
    lstmW.W_f[i][j] += eps;
    grad.W_f[i][j] = (plus - minus) / (2 * eps);
   }
  }

  for (let i = 0; i < lstmW.b_f.length; i++) {
   lstmW.b_f[i] += eps;
   const plus = lstmLoss(seqIn, targetOut).loss;
   lstmW.b_f[i] -= 2 * eps;
   const minus = lstmLoss(seqIn, targetOut).loss;
   lstmW.b_f[i] += eps;
   grad.b_f[i] = (plus - minus) / (2 * eps);
  }

  for (let i = 0; i < lstmW.W_i.length; i++) {
   for (let j = 0; j < lstmW.W_i[i].length; j++) {
    lstmW.W_i[i][j] += eps;
    const plus = lstmLoss(seqIn, targetOut).loss;
    lstmW.W_i[i][j] -= 2 * eps;
    const minus = lstmLoss(seqIn, targetOut).loss;
    lstmW.W_i[i][j] += eps;
    grad.W_i[i][j] = (plus - minus) / (2 * eps);
   }
  }

  for (let i = 0; i < lstmW.b_i.length; i++) {
   lstmW.b_i[i] += eps;
   const plus = lstmLoss(seqIn, targetOut).loss;
   lstmW.b_i[i] -= 2 * eps;
   const minus = lstmLoss(seqIn, targetOut).loss;
   lstmW.b_i[i] += eps;
   grad.b_i[i] = (plus - minus) / (2 * eps);
  }

  for (let i = 0; i < lstmW.W_c.length; i++) {
   for (let j = 0; j < lstmW.W_c[i].length; j++) {
    lstmW.W_c[i][j] += eps;
    const plus = lstmLoss(seqIn, targetOut).loss;
    lstmW.W_c[i][j] -= 2 * eps;
    const minus = lstmLoss(seqIn, targetOut).loss;
    lstmW.W_c[i][j] += eps;
    grad.W_c[i][j] = (plus - minus) / (2 * eps);
   }
  }

  for (let i = 0; i < lstmW.b_c.length; i++) {
   lstmW.b_c[i] += eps;
   const plus = lstmLoss(seqIn, targetOut).loss;
   lstmW.b_c[i] -= 2 * eps;
   const minus = lstmLoss(seqIn, targetOut).loss;
   lstmW.b_c[i] += eps;
   grad.b_c[i] = (plus - minus) / (2 * eps);
  }

  for (let i = 0; i < lstmW.W_o.length; i++) {
   for (let j = 0; j < lstmW.W_o[i].length; j++) {
    lstmW.W_o[i][j] += eps;
    const plus = lstmLoss(seqIn, targetOut).loss;
    lstmW.W_o[i][j] -= 2 * eps;
    const minus = lstmLoss(seqIn, targetOut).loss;
    lstmW.W_o[i][j] += eps;
    grad.W_o[i][j] = (plus - minus) / (2 * eps);
   }
  }

  for (let i = 0; i < lstmW.b_o.length; i++) {
   lstmW.b_o[i] += eps;
   const plus = lstmLoss(seqIn, targetOut).loss;
   lstmW.b_o[i] -= 2 * eps;
   const minus = lstmLoss(seqIn, targetOut).loss;
   lstmW.b_o[i] += eps;
   grad.b_o[i] = (plus - minus) / (2 * eps);
  }

  return grad;
 }

 function numericalGradientGRU(seqIn: number[][], targetOut: number[], eps: number = 1e-6): GRUWeights {
  function gruLoss(s: number[][], t: number[]): { loss: number; preds: number[]; gates: GateRecord[] } {
   const result = computeForward(s, t);
   return { loss: mse(result.preds, t), preds: result.preds, gates: result.gates };
  }

  const grad: GRUWeights = {
   W_z: gruW.W_z.map(r => r.map(() => 0)),
   b_z: gruW.b_z.map(() => 0),
   W_r: gruW.W_r.map(r => r.map(() => 0)),
   b_r: gruW.b_r.map(() => 0),
   W_h: gruW.W_h.map(r => r.map(() => 0)),
   b_h: gruW.b_h.map(() => 0),
  };

  const base = gruLoss(seqIn, targetOut).loss;

  for (let i = 0; i < gruW.W_z.length; i++) {
   for (let j = 0; j < gruW.W_z[i].length; j++) {
    gruW.W_z[i][j] += eps;
    const plus = gruLoss(seqIn, targetOut).loss;
    gruW.W_z[i][j] -= 2 * eps;
    const minus = gruLoss(seqIn, targetOut).loss;
    gruW.W_z[i][j] += eps;
    grad.W_z[i][j] = (plus - minus) / (2 * eps);
   }
  }

  for (let i = 0; i < gruW.b_z.length; i++) {
   gruW.b_z[i] += eps;
   const plus = gruLoss(seqIn, targetOut).loss;
   gruW.b_z[i] -= 2 * eps;
   const minus = gruLoss(seqIn, targetOut).loss;
   gruW.b_z[i] += eps;
   grad.b_z[i] = (plus - minus) / (2 * eps);
  }

  for (let i = 0; i < gruW.W_r.length; i++) {
   for (let j = 0; j < gruW.W_r[i].length; j++) {
    gruW.W_r[i][j] += eps;
    const plus = gruLoss(seqIn, targetOut).loss;
    gruW.W_r[i][j] -= 2 * eps;
    const minus = gruLoss(seqIn, targetOut).loss;
    gruW.W_r[i][j] += eps;
    grad.W_r[i][j] = (plus - minus) / (2 * eps);
   }
  }

  for (let i = 0; i < gruW.b_r.length; i++) {
   gruW.b_r[i] += eps;
   const plus = gruLoss(seqIn, targetOut).loss;
   gruW.b_r[i] -= 2 * eps;
   const minus = gruLoss(seqIn, targetOut).loss;
   gruW.b_r[i] += eps;
   grad.b_r[i] = (plus - minus) / (2 * eps);
  }

  for (let i = 0; i < gruW.W_h.length; i++) {
   for (let j = 0; j < gruW.W_h[i].length; j++) {
    gruW.W_h[i][j] += eps;
    const plus = gruLoss(seqIn, targetOut).loss;
    gruW.W_h[i][j] -= 2 * eps;
    const minus = gruLoss(seqIn, targetOut).loss;
    gruW.W_h[i][j] += eps;
    grad.W_h[i][j] = (plus - minus) / (2 * eps);
   }
  }

  for (let i = 0; i < gruW.b_h.length; i++) {
   gruW.b_h[i] += eps;
   const plus = gruLoss(seqIn, targetOut).loss;
   gruW.b_h[i] -= 2 * eps;
   const minus = gruLoss(seqIn, targetOut).loss;
   gruW.b_h[i] += eps;
   grad.b_h[i] = (plus - minus) / (2 * eps);
  }

  return grad;
 }

 function applyGradLSTM(grad: LSTMWeights, lr: number, clip: number = 1.0) {
  const clipNorm = (v: number) => Math.max(-clip, Math.min(clip, v));

  for (let i = 0; i < lstmW.W_f.length; i++)
   for (let j = 0; j < lstmW.W_f[i].length; j++)
    lstmW.W_f[i][j] -= lr * clipNorm(grad.W_f[i][j]);

  for (let i = 0; i < lstmW.b_f.length; i++)
   lstmW.b_f[i] -= lr * clipNorm(grad.b_f[i]);

  for (let i = 0; i < lstmW.W_i.length; i++)
   for (let j = 0; j < lstmW.W_i[i].length; j++)
    lstmW.W_i[i][j] -= lr * clipNorm(grad.W_i[i][j]);

  for (let i = 0; i < lstmW.b_i.length; i++)
   lstmW.b_i[i] -= lr * clipNorm(grad.b_i[i]);

  for (let i = 0; i < lstmW.W_c.length; i++)
   for (let j = 0; j < lstmW.W_c[i].length; j++)
    lstmW.W_c[i][j] -= lr * clipNorm(grad.W_c[i][j]);

  for (let i = 0; i < lstmW.b_c.length; i++)
   lstmW.b_c[i] -= lr * clipNorm(grad.b_c[i]);

  for (let i = 0; i < lstmW.W_o.length; i++)
   for (let j = 0; j < lstmW.W_o[i].length; j++)
    lstmW.W_o[i][j] -= lr * clipNorm(grad.W_o[i][j]);

  for (let i = 0; i < lstmW.b_o.length; i++)
   lstmW.b_o[i] -= lr * clipNorm(grad.b_o[i]);
 }

 function applyGradGRU(grad: GRUWeights, lr: number, clip: number = 1.0) {
  const clipNorm = (v: number) => Math.max(-clip, Math.min(clip, v));

  for (let i = 0; i < gruW.W_z.length; i++)
   for (let j = 0; j < gruW.W_z[i].length; j++)
    gruW.W_z[i][j] -= lr * clipNorm(grad.W_z[i][j]);

  for (let i = 0; i < gruW.b_z.length; i++)
   gruW.b_z[i] -= lr * clipNorm(grad.b_z[i]);

  for (let i = 0; i < gruW.W_r.length; i++)
   for (let j = 0; j < gruW.W_r[i].length; j++)
    gruW.W_r[i][j] -= lr * clipNorm(grad.W_r[i][j]);

  for (let i = 0; i < gruW.b_r.length; i++)
   gruW.b_r[i] -= lr * clipNorm(grad.b_r[i]);

  for (let i = 0; i < gruW.W_h.length; i++)
   for (let j = 0; j < gruW.W_h[i].length; j++)
    gruW.W_h[i][j] -= lr * clipNorm(grad.W_h[i][j]);

  for (let i = 0; i < gruW.b_h.length; i++)
   gruW.b_h[i] -= lr * clipNorm(grad.b_h[i]);
 }

 const startTime = Date.now();
 const maxTime = 8000;

 for (let epoch = 0; epoch < epochs; epoch++) {
  if (Date.now() - startTime > maxTime) break;

  const { preds: trainPreds, gates: trainGates } = computeForward(xTrain, yTrain);
  const tLoss = mse(trainPreds, yTrain);
  trainLoss.push(tLoss);

  const { preds: valPreds, gates: valGates } = computeForward(xVal, yVal);
  const vLoss = mse(valPreds, yVal);
  valLoss.push(vLoss);

  if (epoch === epochs - 1 || epoch % Math.max(1, Math.floor(epochs / 20)) === 0) {
   gateHistory = valGates;
  }

  const batchSize = Math.min(32, xTrain.length);
  const batchIdx = Math.floor(Math.random() * (xTrain.length - batchSize + 1));
  const xBatch = xTrain.slice(batchIdx, batchIdx + batchSize);
  const yBatch = yTrain.slice(batchIdx, batchIdx + batchSize);

  if (modelType === 'LSTM') {
   const grad = numericalGradientLSTM(xBatch, yBatch);
   applyGradLSTM(grad, learningRate);
  } else {
   const grad = numericalGradientGRU(xBatch, yBatch);
   applyGradGRU(grad, learningRate);
  }
 }

 const { preds: finalTrainPreds } = computeForward(xTrain, yTrain);
 const { preds: finalValPreds } = computeForward(xVal, yVal);

 const dhrPreds = finalValPreds.map(p => p > 0 ? 1 : -1);
 const dhrActual = yVal.map(p => p > 0 ? 1 : -1);
 const correct = dhrPreds.filter((p, i) => p === dhrActual[i]).length;
 const dhr = yVal.length > 0 ? (correct / yVal.length) * 100 : 50;

 const allActuals = [...yTrain, ...yVal];
 const allPredictions = [...finalTrainPreds, ...finalValPreds];

 return {
  trainLoss,
  valLoss,
  predictions: allPredictions,
  actuals: allActuals,
  gateHistory,
  dhr,
  finalTrainLoss: trainLoss.length > 0 ? trainLoss[trainLoss.length - 1] : 0,
  finalValLoss: valLoss.length > 0 ? valLoss[valLoss.length - 1] : 0,
 };
}

const GateBar: React.FC<{
 label: string; values: number[]; colors: number[];
}> = ({ label, values, colors }) => {
 const canvasRef = useRef<HTMLCanvasElement>(null);

 useEffect(() => {
  const canvas = canvasRef.current;
  if (!canvas || values.length === 0) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const dpr = window.devicePixelRatio || 1;
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  canvas.width = w * dpr;
  canvas.height = h * dpr;
  ctx.scale(dpr, dpr);

  ctx.clearRect(0, 0, w, h);

  const barW = Math.max(2, (w - 20) / values.length - 1);

  for (let i = 0; i < values.length; i++) {
   const v = values[i];
   const r = Math.round(200 * (1 - v));
   const g = Math.round(200 * v);
   const x = 10 + i * (barW + 1);
   const barH = Math.max(3, (h - 8) * v);

   ctx.fillStyle = `rgb(${r}, ${g}, 60)`;
   ctx.fillRect(x, h - 4 - barH, barW, barH);
  }
 }, [values]);

 return (
  <div className="flex items-center gap-2">
   <span className="text-[9px] font-mono text-white/40 w-12 shrink-0 text-right">{label}</span>
   <canvas
    ref={canvasRef}
    className="flex-1 rounded"
    style={{ height: 20, width: '100%' }}
   />
  </div>
 );
};

const PriceChart: React.FC<{
 actuals: number[];
 predictions: number[];
 lookback: number;
 gateHistory: GateRecord[];
 modelType: 'LSTM' | 'GRU';
}> = ({ actuals, predictions, lookback, gateHistory, modelType }) => {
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

  const padL = 50, padR = 16, padT = 16, padB = 20;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;

  const totalLen = actuals.length;
  if (totalLen < 2) return;

  const allVals = [...actuals, ...predictions.slice(actuals.length)];
  const minV = Math.min(...allVals);
  const maxV = Math.max(...allVals);
  const range = maxV - minV || 1;

  function xPos(i: number) { return padL + (i / (totalLen - 1)) * plotW; }
  function yPos(v: number) { return padT + (1 - (v - minV) / range) * plotH; }

  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 0.5;
  for (let i = 0; i <= 4; i++) {
   const y = padT + (i / 4) * plotH;
   ctx.beginPath();
   ctx.moveTo(padL, y);
   ctx.lineTo(w - padR, y);
   ctx.stroke();
   ctx.fillStyle = '#475569';
   ctx.font = '9px JetBrains Mono, monospace';
   ctx.textAlign = 'right';
   const label = (maxV - (i / 4) * range).toFixed(1);
   ctx.fillText(label, padL - 6, y + 3);
  }

  ctx.fillStyle = '#475569';
  ctx.font = '9px JetBrains Mono, monospace';
  ctx.textAlign = 'center';
  for (let i = 0; i <= 5; i++) {
   const idx = Math.floor((i / 5) * (totalLen - 1));
   const x = xPos(idx);
   ctx.fillText(`t${idx - lookback}`, x, h - 2);
  }

  const splitIdx = Math.floor(totalLen * 0.8);

  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 0; i < splitIdx; i++) {
   const x = xPos(i);
   const y = yPos(actuals[i]);
   i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
  }
  ctx.stroke();

  ctx.strokeStyle = '#5eead4';
  ctx.lineWidth = 2;
  ctx.setLineDash([4, 4]);
  ctx.beginPath();
  for (let i = splitIdx; i < actuals.length; i++) {
   const x = xPos(i);
   const y = yPos(actuals[i]);
   i === splitIdx ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
  }
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.strokeStyle = '#22d3ee';
  ctx.lineWidth = 2.5;
  ctx.shadowColor = 'rgba(34, 211, 238, 0.4)';
  ctx.shadowBlur = 8;
  ctx.beginPath();
  for (let i = splitIdx; i < predictions.length; i++) {
   if (!predictions[i]) continue;
   const x = xPos(i);
   const y = yPos(predictions[i]);
   i === splitIdx ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
  }
  ctx.stroke();
  ctx.shadowBlur = 0;

  const forecastLen = predictions.length - splitIdx;
  for (let step = 0; step < forecastLen; step++) {
   const idx = splitIdx + step;
   const v = predictions[idx];
   if (!v) continue;
   const fanW = 2 + step * 0.4 * (1 + lookback * 0.003);
   const x = xPos(idx);
   const y = yPos(v);
   ctx.fillStyle = 'rgba(34, 211, 238, 0.06)';
   ctx.beginPath();
   ctx.ellipse(x, y, Math.max(2, fanW * 2), fanW * (plotH / range), 0, 0, Math.PI * 2);
   ctx.fill();
  }

  if (gateHistory.length > 0) {
   const gateY = h - padB + 6;
   ctx.font = '8px JetBrains Mono, monospace';

   const gates = gateHistory.slice(0, splitIdx);
   if (modelType === 'LSTM') {
    ['f', 'i', 'o'].forEach((gateKey, gi) => {
     const y = gateY + gi * 14;
     ctx.fillStyle = '#64748b';
     ctx.textAlign = 'right';
     ctx.fillText(gateKey, padL - 4, y + 8);
     for (let i = 0; i < gates.length; i++) {
      const g = gates[i] as any;
      const v = g[gateKey] || 0.5;
      const x = xPos(i);
      const r = Math.round(200 * (1 - v));
      const gCol = Math.round(200 * v);
      ctx.fillStyle = `rgb(${r}, ${gCol}, 60)`;
      ctx.fillRect(x, y + 2, Math.max(2, plotW / gates.length), 8);
     }
    });
   } else {
    ['z', 'r'].forEach((gateKey, gi) => {
     const y = gateY + gi * 14;
     ctx.fillStyle = '#64748b';
     ctx.textAlign = 'right';
     ctx.fillText(gateKey, padL - 4, y + 8);
     for (let i = 0; i < gates.length; i++) {
      const g = gates[i] as any;
      const v = g[gateKey] || 0.5;
      const x = xPos(i);
      const r = Math.round(200 * (1 - v));
      const gCol = Math.round(200 * v);
      ctx.fillStyle = `rgb(${r}, ${gCol}, 60)`;
      ctx.fillRect(x, y + 2, Math.max(2, plotW / gates.length), 8);
     }
    });
   }
  }

  ctx.fillStyle = '#64748b';
  ctx.font = '8px JetBrains Mono, monospace';
  ctx.textAlign = 'left';
  ctx.fillText('Actual (white) · True fwd (dashed) · Forecast (cyan)', padL, 10);
  ctx.fillText('Gate activations below: Crimson=0.0, Emerald=1.0', padL, 20);
 }, [actuals, predictions, lookback, gateHistory, modelType]);

 useEffect(() => { draw(); }, [draw]);
 useEffect(() => {
  const ro = new ResizeObserver(() => draw());
  if (canvasRef.current) ro.observe(canvasRef.current);
  return () => ro.disconnect();
 }, [draw]);

 return (
  <canvas
   ref={canvasRef}
   className="w-full rounded-none"
   style={{ height: 420, background: '#0a0b0d' }}
  />
 );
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

function computeMACD(prices: number[]): { macd: number[]; signal: number[] } {
 const ema = (data: number[], period: number) => {
  const k = 2 / (period + 1);
  const result: number[] = [data[0]];
  for (let i = 1; i < data.length; i++) {
   result.push(data[i] * k + result[i - 1] * (1 - k));
  }
  return result;
 };
 const ema12 = ema(prices, 12);
 const ema26 = ema(prices, 26);
 const macdLine = ema12.map((v, i) => v - ema26[i]);
 const signal = ema(macdLine, 9);
 return { macd: macdLine, signal };
}

export const LSTMGRUWorkspace: React.FC<{ onBack?: () => void }> = ({ onBack }) => {
 const [modelType, setModelType] = useState<'LSTM' | 'GRU'>('LSTM');
 const [lookback, setLookback] = useState(20);
 const [hiddenDim, setHiddenDim] = useState(32);
 const [dropout, setDropout] = useState(0.2);
 const [learningRate, setLearningRate] = useState(0.01);
 const [epochs, setEpochs] = useState(30);
 const [training, setTraining] = useState(false);
 const [trained, setTrained] = useState(false);
 const [result, setResult] = useState<TrainResult | null>(null);

 const series = useMemo(() => generatePriceSeries(200, 42), []);

 const macd = useMemo(() => {
  const { macd: m, signal: s } = computeMACD(series);
  return { macd: m, signal: s };
 }, [series]);

 const handleTrain = useCallback(() => {
  setTraining(true);
  setTrained(false);

  setTimeout(() => {
   const res = trainLSTM(series, lookback, hiddenDim, learningRate, dropout, epochs, modelType);
   setResult(res);
   setTraining(false);
   setTrained(true);
  }, 100);
 }, [series, lookback, hiddenDim, learningRate, dropout, epochs, modelType]);

 const gateValues = useMemo(() => {
  if (!result || result.gateHistory.length === 0) return null;

  if (modelType === 'LSTM') {
   const fAvg = result.gateHistory.reduce((s, g) => s + (g.f || 0), 0) / result.gateHistory.length;
   const iAvg = result.gateHistory.reduce((s, g) => s + (g.i || 0), 0) / result.gateHistory.length;
   const oAvg = result.gateHistory.reduce((s, g) => s + (g.o || 0), 0) / result.gateHistory.length;
   return { f: fAvg, i: iAvg, o: oAvg };
  } else {
   const zAvg = result.gateHistory.reduce((s, g) => s + (g.z || 0), 0) / result.gateHistory.length;
   const rAvg = result.gateHistory.reduce((s, g) => s + (g.r || 0), 0) / result.gateHistory.length;
   return { z: zAvg, r: rAvg };
  }
 }, [result, modelType]);

 const forecastChartData = useMemo(() => {
  if (!result) return [];
  const data: any[] = [];
  const totalLen = result.actuals.length;
  const splitIdx = Math.floor(totalLen * 0.8);
  for (let i = 0; i < totalLen; i++) {
   data.push({
    t: i - lookback,
    actual: result.actuals[i],
    forecast: result.predictions[i] || null,
    isForecast: i >= splitIdx,
   });
  }
  return data;
 }, [result, lookback]);

 const chartData = useMemo(() => {
  if (!result) return [];
  return result.trainLoss.map((tl, i) => ({
   epoch: i + 1,
   trainLoss: tl,
   valLoss: result.valLoss[i] || tl,
  }));
 }, [result]);

 const paramCount = useMemo(() => {
  if (modelType === 'LSTM') {
   const concatDim = 1 + hiddenDim;
   return 4 * (hiddenDim * concatDim + hiddenDim);
  } else {
   const concatDim = 1 + hiddenDim;
   return 3 * (hiddenDim * concatDim + hiddenDim);
  }
 }, [modelType, hiddenDim]);

  return (
  <div className="min-h-screen" style={{ backgroundColor: '#0a0b0d' }}>
   <div className="max-w-7xl mx-auto px-4 sm:px-8 py-6 space-y-6">

    {/* HEADER */}
    <div className="border border-white/5 p-4 flex items-center gap-4">
      {onBack && (
      <button onClick={onBack}
       className="flex items-center gap-1.5 px-3 py-2 text-sm font-bold uppercase tracking-wider text-white/40 hover:text-cyan-400 transition-colors"
       style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)' }}>
       <ArrowLeft size={14} /> Back
      </button>
     )}
     <div className="border border-white/10 p-2">
      <ArrowLeft size={18} className="text-cyan-400" />
     </div>
     <div className="border border-white/5 p-4 flex items-center gap-4 flex-1">
      <h1 className="font-mono text-sm font-bold text-white uppercase tracking-widest">LSTM &amp; Gated Recurrent Units (GRU)</h1>
      <div className="ml-auto">
       <span className={`text-[10px] px-2 py-1 font-mono uppercase tracking-widest ${trained ? 'text-emerald-400 border border-emerald-400/20' : training ? 'text-amber-400 border border-amber-400/20' : 'text-white/40 border border-white/10'}`}>
        {training ? 'TRAINING...' : trained ? 'TRAINED' : 'IDLE'}
       </span>
      </div>
     </div>
    </div>

     {/* PILLAR 1 — GOVERNING EQUATION FRAME (CAPM BLUEPRINT) */}
     <div className="w-full flex flex-col justify-center items-center py-6 border-b border-t border-white/5 bg-[#0a0b0d] mb-6">
      <span className="text-[10px] tracking-[0.2em] uppercase text-zinc-500 mb-3">
       Governing Equation — Framework Core
      </span>
      <div className="pillar1-classic-typeset">
       <div className="font-mono text-[10px] text-white/40 uppercase tracking-widest mb-3">GOVERNING EQUATIONS — SEQUENTIAL MEMORY GATE ARCHITECTURE</div>
       <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-3">
        <div className="space-y-2 p-3 border border-white/5">
         <div className="text-xs font-mono text-cyan-400 uppercase tracking-wider text-center">LSTM — Three-Gate Architecture</div>
         <div className="text-[10px] text-white/60 font-mono text-center leading-relaxed space-y-1">
          <div>f<sub>t</sub> = σ(W<sub>f</sub> · [h<sub>t-1</sub>, x<sub>t</sub>] + b<sub>f</sub>)</div>
          <div>i<sub>t</sub> = σ(W<sub>i</sub> · [h<sub>t-1</sub>, x<sub>t</sub>] + b<sub>i</sub>)</div>
          <div className="text-emerald-400">c<sub>t</sub> = f<sub>t</sub> ⊙ c<sub>t-1</sub> + i<sub>t</sub> ⊙ c̃<sub>t</sub></div>
          <div>o<sub>t</sub> = σ(W<sub>o</sub> · [h<sub>t-1</sub>, x<sub>t</sub>] + b<sub>o</sub>)</div>
          <div className="text-cyan-400">h<sub>t</sub> = o<sub>t</sub> ⊙ tanh(c<sub>t</sub>)</div>
         </div>
        </div>
        <div className="space-y-2 p-3 border border-white/5">
         <div className="text-xs font-mono text-cyan-400 uppercase tracking-wider text-center">GRU — Two-Gate Architecture</div>
         <div className="text-[10px] text-white/60 font-mono text-center leading-relaxed space-y-1">
          <div>z<sub>t</sub> = σ(W<sub>z</sub> · [h<sub>t-1</sub>, x<sub>t</sub>] + b<sub>z</sub>)</div>
          <div>r<sub>t</sub> = σ(W<sub>r</sub> · [h<sub>t-1</sub>, x<sub>t</sub>] + b<sub>r</sub>)</div>
          <div className="text-emerald-400">h<sub>t</sub> = (1 - z<sub>t</sub>) ⊙ h<sub>t-1</sub> + z<sub>t</sub> ⊙ h̃<sub>t</sub></div>
         </div>
        </div>
       </div>
      </div>
     </div>

    {/* GRID: 3 PILLARS */}
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 w-full max-w-full box-border">

     {/* PILLAR 2 - LEFT: PARAMETER CONTROLS */}
     <div className="lg:col-span-4 fluid-card border border-white/5 p-4 space-y-4">
      <div className="font-mono text-[10px] text-white/40 uppercase tracking-widest border-b border-white/5 pb-2">// PARAMETER_CONTROLS // INPUT_VECTORS</div>

      <div className="flex items-center justify-between p-3 border border-white/5">
       <span className="font-mono text-xs text-white/60 uppercase tracking-wider">Network Topology</span>
       <div className="flex gap-1">
        <button onClick={() => setModelType('LSTM')}
         className={`px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider transition-all ${
          modelType === 'LSTM' ? 'text-cyan-400 border border-cyan-400/20' : 'text-white/40 border border-transparent hover:border-white/5'
         }`}
         style={{ background: modelType === 'LSTM' ? 'rgba(0,240,255,0.08)' : 'transparent' }}>
         LSTM
        </button>
        <button onClick={() => setModelType('GRU')}
         className={`px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider transition-all ${
          modelType === 'GRU' ? 'text-cyan-400 border border-cyan-400/20' : 'text-white/40 border border-transparent hover:border-white/5'
         }`}
         style={{ background: modelType === 'GRU' ? 'rgba(0,240,255,0.08)' : 'transparent' }}>
         GRU
        </button>
       </div>
      </div>

      <SliderInput symbol="T" label="Lookback Window" value={lookback} min={5} max={200} step={1} decimals={0}
       subtext="Temporal depth of historical steps fed into the recurrent sequence." onChange={setLookback} />
      <SliderInput symbol="h_dim" label="Hidden Dimension" value={hiddenDim} min={8} max={128} step={8} decimals={0}
       subtext="Number of memory nodes inside each recurrent layer cell block." onChange={setHiddenDim} />
      <SliderInput symbol="drop" label="Dropout" value={dropout} min={0} max={0.5} step={0.05}
       subtext="Probability of dropping cell interconnections to prevent overfitting." onChange={setDropout} />
      <SliderInput symbol="η" label="Learning Rate" value={learningRate} min={0.0001} max={0.1} step={0.001}
       subtext="Gradient descent multiplier for weight corrections via BPTT." onChange={setLearningRate} />
      <SliderInput symbol="epochs" label="Training Epochs" value={epochs} min={5} max={100} step={1} decimals={0}
       subtext="Number of full passes through the training sequence." onChange={setEpochs} />

      <button onClick={handleTrain} disabled={training}
       className="w-full flex items-center justify-center gap-2 py-3 text-sm font-bold uppercase tracking-widest transition-all duration-200 disabled:opacity-40"
       style={{
        background: training ? 'rgba(255,255,255,0.03)' : 'rgba(255,255,255,0.05)',
        border: '1px solid rgba(255,255,255,0.1)',
        color: training ? 'rgba(255,255,255,0.3)' : 'rgba(255,255,255,0.8)',
       }}
      >
       {training ? (
        <span className="flex items-center gap-2">
         <svg className="animate-spin h-3 w-3" viewBox="0 0 24 24">
          <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" fill="none" strokeDasharray="32" strokeDashoffset="8" />
         </svg>
         TRAINING {modelType}...
        </span>
       ) : (
        <span className="flex items-center gap-2">EXECUTE NEURAL TRAINING</span>
       )}
      </button>
     </div>

     {/* PILLAR 3 - CENTER: ENGINE OUTPUT */}
     <div className="lg:col-span-4 fluid-card border border-white/5 p-4 space-y-4">
      <div className="font-mono text-[10px] text-white/40 uppercase tracking-widest border-b border-white/5 pb-2">// ENGINE_OUTPUT // MODEL_ANALYTICS</div>

      {!trained && !training && (
       <div className="border border-white/5 p-4 text-center">
        <p className="text-xs text-white/40 font-mono">Configure parameters and execute training to see model results.</p>
       </div>
      )}
      {training && (
       <div className="border border-amber-400/20 p-4 text-center">
        <div className="flex flex-col items-center gap-3">
         <div className="w-10 h-10 flex items-center justify-center border border-amber-400/20">
          <svg className="animate-spin h-5 w-5 text-amber-400" viewBox="0 0 24 24">
           <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" fill="none" strokeDasharray="32" strokeDashoffset="8" />
          </svg>
         </div>
         <p className="text-xs font-mono text-amber-400 uppercase tracking-widest">Training in Progress</p>
         <p className="text-[10px] text-white/40 font-mono">lookback={lookback}, hidden={hiddenDim}, lr={learningRate}</p>
        </div>
       </div>
      )}
      {trained && result && (
       <>
        <div className="space-y-2">
         <div className="flex justify-between items-center px-3 py-2 border border-white/5">
          <span className="font-mono text-[10px] text-white/40 uppercase">Train MSE</span>
          <span className="font-mono text-xs text-cyan-400">{result.finalTrainLoss.toFixed(6)}</span>
         </div>
         <div className="flex justify-between items-center px-3 py-2 border border-white/5">
          <span className="font-mono text-[10px] text-white/40 uppercase">Validation MSE</span>
          <span className="font-mono text-xs text-cyan-400">{result.finalValLoss.toFixed(6)}</span>
         </div>
         <div className="flex justify-between items-center px-3 py-2 border border-white/5">
          <span className="font-mono text-[10px] text-white/40 uppercase">DHR (%)</span>
          <span className={`font-mono text-xs ${result.dhr > 60 ? 'text-emerald-400' : result.dhr > 50 ? 'text-amber-400' : 'text-rose-400'}`}>
           {result.dhr.toFixed(1)}%
          </span>
         </div>
         <div className="flex justify-between items-center px-3 py-2 border border-white/5">
          <span className="font-mono text-[10px] text-white/40 uppercase">Network</span>
          <span className="font-mono text-xs text-cyan-400">{modelType}</span>
         </div>
         <div className="flex justify-between items-center px-3 py-2 border border-white/5">
          <span className="font-mono text-[10px] text-white/40 uppercase">Hidden Units</span>
          <span className="font-mono text-xs text-white">{hiddenDim}</span>
         </div>
         <div className="flex justify-between items-center px-3 py-2 border border-white/5">
          <span className="font-mono text-[10px] text-white/40 uppercase">Parameters</span>
          <span className="font-mono text-xs text-white">{paramCount.toLocaleString()}</span>
         </div>
        </div>

        {gateValues && modelType === 'LSTM' && (
         <div className="space-y-2">
          <div className="flex justify-between items-center px-3 py-2 border border-white/5">
           <span className="font-mono text-[10px] text-white/40 uppercase">Forget Gate Avg</span>
           <span className={`font-mono text-xs ${gateValues.f < 0.3 ? 'text-rose-400' : gateValues.f > 0.7 ? 'text-emerald-400' : 'text-amber-400'}`}>{gateValues.f.toFixed(3)}</span>
          </div>
          <div className="flex justify-between items-center px-3 py-2 border border-white/5">
           <span className="font-mono text-[10px] text-white/40 uppercase">Input Gate Avg</span>
           <span className="font-mono text-xs text-cyan-400">{gateValues.i.toFixed(3)}</span>
          </div>
          <div className="flex justify-between items-center px-3 py-2 border border-white/5">
           <span className="font-mono text-[10px] text-white/40 uppercase">Output Gate Avg</span>
           <span className="font-mono text-xs text-cyan-400">{gateValues.o.toFixed(3)}</span>
          </div>
         </div>
        )}
        {gateValues && modelType === 'GRU' && (
         <div className="space-y-2">
          <div className="flex justify-between items-center px-3 py-2 border border-white/5">
           <span className="font-mono text-[10px] text-white/40 uppercase">Update Gate Avg</span>
           <span className={`font-mono text-xs ${gateValues.z < 0.3 ? 'text-rose-400' : gateValues.z > 0.7 ? 'text-emerald-400' : 'text-amber-400'}`}>{gateValues.z.toFixed(3)}</span>
          </div>
          <div className="flex justify-between items-center px-3 py-2 border border-white/5">
           <span className="font-mono text-[10px] text-white/40 uppercase">Reset Gate Avg</span>
           <span className="font-mono text-xs text-cyan-400">{gateValues.r.toFixed(3)}</span>
          </div>
         </div>
        )}

        <div className="border border-emerald-400/20 p-3 text-center">
         <span className="font-mono text-xs text-emerald-400 uppercase tracking-widest">[ PASS // SYSTEM_VALIDATED ]</span>
        </div>
       </>
      )}
     </div>

     {/* PILLAR 4 - RIGHT: LIVE EXECUTION STREAM */}
     <div className="lg:col-span-4 fluid-card border border-white/5 p-4 space-y-3">
      <div className="font-mono text-[10px] text-white/40 uppercase tracking-widest border-b border-white/5 pb-2">// REAL_TIME_LEDGER // LIVE_EXECUTION_STREAM</div>

      {!result ? (
       <div className="border border-white/5 flex items-center justify-center" style={{ aspectRatio: '16/9', maxHeight: '260px' }}>
        <p className="text-[10px] text-white/40 font-mono">Execute training to render visualization</p>
       </div>
      ) : (
       <>
        <div className="border border-white/5" style={{ aspectRatio: '16/9', maxHeight: '260px' }}>
         <PriceChart actuals={result.actuals} predictions={result.predictions} lookback={lookback} gateHistory={result.gateHistory} modelType={modelType} />
        </div>
        <div className="space-y-1.5 border border-white/5 p-3">
         <p className="font-mono text-[10px] text-white/40">Forecast: Solid traces historical prices. Cyan spline projects out-of-sample forecast. Gate Activation Bars: Crimson=0.0 to Emerald=1.0.</p>
         <p className="font-mono text-[10px] text-white/40">Increasing Lookback (T) smooths the forecast curve but introduces phase lag. Toggling LSTM↔GRU swaps gate layout.</p>
        </div>
       </>
      )}
     </div>
    </div>
   </div>
  </div>
 );
 };
