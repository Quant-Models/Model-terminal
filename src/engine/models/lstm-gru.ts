// ============================================================================
// LSTM / GRU Time-Series Trainer — pure numerical core
//
// From-scratch recurrent network trainer (forward pass + numerical-gradient
// BPTT with gradient clipping) for LSTM and GRU cells. Pure, side-effect-free
// math extracted from the workspace component so it can be unit tested
// independently of React rendering state.
// ============================================================================

function seededRandom(seed: number): number {
  const x = Math.sin(seed * 9301 + 49297) * 233280;
  return x - Math.floor(x);
}

function sigmoid(x: number): number {
  return 1 / (1 + Math.exp(-x));
}
function tanh(x: number): number {
  return Math.tanh(x);
}

function dot(a: number[], b: number[]): number {
  let s = 0;
  for (let i = 0; i < a.length; i++) s += a[i] * b[i];
  return s;
}

function vecAdd(a: number[], b: number[]): number[] {
  return a.map((v, i) => v + b[i]);
}

function vecScale(a: number[], s: number): number[] {
  return a.map((v) => v * s);
}

function matVecMul(W: number[][], x: number[]): number[] {
  return W.map((row) => dot(row, x));
}

function elMul(a: number[], b: number[]): number[] {
  return a.map((v, i) => v * b[i]);
}

function elSigmoid(a: number[]): number[] {
  return a.map((v) => sigmoid(v));
}
function elTanh(a: number[]): number[] {
  return a.map((v) => tanh(v));
}
function elAddScalar(a: number[], b: number): number[] {
  return a.map((v) => v + b);
}

function concat(a: number[], b: number[]): number[] {
  return [...a, ...b];
}

function zeros(n: number): number[] {
  return new Array(n).fill(0);
}

function randomWeight(fanIn: number): number {
  return (Math.random() - 0.5) * 2 * Math.sqrt(1 / fanIn);
}

function makeWeightMatrix(rows: number, cols: number): number[][] {
  return Array.from({ length: rows }, () =>
    Array.from({ length: cols }, () => randomWeight(cols)),
  );
}

function makeBiasVector(n: number): number[] {
  return zeros(n);
}

function cloneWeights(W: number[][]): number[][] {
  return W.map((row) => [...row]);
}

function cloneBiases(b: number[]): number[] {
  return [...b];
}

interface LSTMWeights {
  W_f: number[][];
  b_f: number[];
  W_i: number[][];
  b_i: number[];
  W_c: number[][];
  b_c: number[];
  W_o: number[][];
  b_o: number[];
}

interface GRUWeights {
  W_z: number[][];
  b_z: number[];
  W_r: number[][];
  b_r: number[];
  W_h: number[][];
  b_h: number[];
}

function initLSTM(inputDim: number, hiddenDim: number): LSTMWeights {
  const concatDim = inputDim + hiddenDim;
  return {
    W_f: makeWeightMatrix(hiddenDim, concatDim),
    b_f: makeBiasVector(hiddenDim),
    W_i: makeWeightMatrix(hiddenDim, concatDim),
    b_i: makeBiasVector(hiddenDim),
    W_c: makeWeightMatrix(hiddenDim, concatDim),
    b_c: makeBiasVector(hiddenDim),
    W_o: makeWeightMatrix(hiddenDim, concatDim),
    b_o: makeBiasVector(hiddenDim),
  };
}

function initGRU(inputDim: number, hiddenDim: number): GRUWeights {
  const concatDim = inputDim + hiddenDim;
  return {
    W_z: makeWeightMatrix(hiddenDim, concatDim),
    b_z: makeBiasVector(hiddenDim),
    W_r: makeWeightMatrix(hiddenDim, concatDim),
    b_r: makeBiasVector(hiddenDim),
    W_h: makeWeightMatrix(hiddenDim, concatDim),
    b_h: makeBiasVector(hiddenDim),
  };
}

function lstmStep(
  x: number[],
  h_prev: number[],
  c_prev: number[],
  w: LSTMWeights,
  dropoutMask?: number[],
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
  x: number[],
  h_prev: number[],
  w: GRUWeights,
  dropoutMask?: number[],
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

  let h_new = vecAdd(
    elMul(
      vecScale(z, -1).map((v) => 1 + v),
      h_prev,
    ),
    elMul(z, h_tilde),
  );

  if (dropoutMask) {
    h_new = elMul(h_new, dropoutMask);
  }

  return { h: h_new, gates: { z, r } };
}

export function generatePriceSeries(length: number, seed: number = 42): number[] {
  const prices: number[] = [];
  let p = 100;
  for (let i = 0; i < length; i++) {
    const r = seededRandom(seed + i) - 0.5;
    p = p + r * 2 + 0.02;
    prices.push(p);
  }
  return prices;
}

function normalize(series: number[]): { norm: number[]; mean: number; std: number } {
  const mean = series.reduce((a, b) => a + b, 0) / series.length;
  const std = Math.sqrt(series.reduce((a, b) => a + (b - mean) ** 2, 0) / series.length) || 1;
  return { norm: series.map((v) => (v - mean) / std), mean, std };
}

export interface GateRecord {
  f?: number;
  i?: number;
  o?: number;
  z?: number;
  r?: number;
}

export interface TrainResult {
  trainLoss: number[];
  valLoss: number[];
  predictions: number[];
  actuals: number[];
  gateHistory: GateRecord[];
  dhr: number;
  finalTrainLoss: number;
  finalValLoss: number;
}

export type RNNCellType = 'LSTM' | 'GRU';

export function trainLSTM(
  series: number[],
  lookback: number,
  hiddenDim: number,
  learningRate: number,
  dropout: number,
  epochs: number,
  modelType: RNNCellType,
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
    preds: number[];
    hidden: number[][];
    cell: number[][];
    gates: GateRecord[];
  } {
    const h: number[][] = [zeros(hiddenDim)];
    const c: number[][] = [zeros(hiddenDim)];
    const gs: GateRecord[] = [];
    const preds: number[] = [];
    const dropoutMask =
      dropout > 0
        ? Array.from({ length: hiddenDim }, () => (Math.random() > dropout ? 1 : 0))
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

  function lstmLoss(
    seqIn: number[][],
    targetOut: number[],
  ): { loss: number; preds: number[]; gates: GateRecord[] } {
    const result = computeForward(seqIn, targetOut);
    return { loss: mse(result.preds, targetOut), preds: result.preds, gates: result.gates };
  }

  function numericalGradientLSTM(
    seqIn: number[][],
    targetOut: number[],
    eps: number = 1e-6,
  ): LSTMWeights {
    const grad: LSTMWeights = {
      W_f: lstmW.W_f.map((r) => r.map(() => 0)),
      b_f: lstmW.b_f.map(() => 0),
      W_i: lstmW.W_i.map((r) => r.map(() => 0)),
      b_i: lstmW.b_i.map(() => 0),
      W_c: lstmW.W_c.map((r) => r.map(() => 0)),
      b_c: lstmW.b_c.map(() => 0),
      W_o: lstmW.W_o.map((r) => r.map(() => 0)),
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

  function numericalGradientGRU(
    seqIn: number[][],
    targetOut: number[],
    eps: number = 1e-6,
  ): GRUWeights {
    function gruLoss(s: number[][], t: number[]): {
      loss: number;
      preds: number[];
      gates: GateRecord[];
    } {
      const result = computeForward(s, t);
      return { loss: mse(result.preds, t), preds: result.preds, gates: result.gates };
    }

    const grad: GRUWeights = {
      W_z: gruW.W_z.map((r) => r.map(() => 0)),
      b_z: gruW.b_z.map(() => 0),
      W_r: gruW.W_r.map((r) => r.map(() => 0)),
      b_r: gruW.b_r.map(() => 0),
      W_h: gruW.W_h.map((r) => r.map(() => 0)),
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

    for (let i = 0; i < lstmW.b_f.length; i++) lstmW.b_f[i] -= lr * clipNorm(grad.b_f[i]);

    for (let i = 0; i < lstmW.W_i.length; i++)
      for (let j = 0; j < lstmW.W_i[i].length; j++)
        lstmW.W_i[i][j] -= lr * clipNorm(grad.W_i[i][j]);

    for (let i = 0; i < lstmW.b_i.length; i++) lstmW.b_i[i] -= lr * clipNorm(grad.b_i[i]);

    for (let i = 0; i < lstmW.W_c.length; i++)
      for (let j = 0; j < lstmW.W_c[i].length; j++)
        lstmW.W_c[i][j] -= lr * clipNorm(grad.W_c[i][j]);

    for (let i = 0; i < lstmW.b_c.length; i++) lstmW.b_c[i] -= lr * clipNorm(grad.b_c[i]);

    for (let i = 0; i < lstmW.W_o.length; i++)
      for (let j = 0; j < lstmW.W_o[i].length; j++)
        lstmW.W_o[i][j] -= lr * clipNorm(grad.W_o[i][j]);

    for (let i = 0; i < lstmW.b_o.length; i++) lstmW.b_o[i] -= lr * clipNorm(grad.b_o[i]);
  }

  function applyGradGRU(grad: GRUWeights, lr: number, clip: number = 1.0) {
    const clipNorm = (v: number) => Math.max(-clip, Math.min(clip, v));

    for (let i = 0; i < gruW.W_z.length; i++)
      for (let j = 0; j < gruW.W_z[i].length; j++)
        gruW.W_z[i][j] -= lr * clipNorm(grad.W_z[i][j]);

    for (let i = 0; i < gruW.b_z.length; i++) gruW.b_z[i] -= lr * clipNorm(grad.b_z[i]);

    for (let i = 0; i < gruW.W_r.length; i++)
      for (let j = 0; j < gruW.W_r[i].length; j++)
        gruW.W_r[i][j] -= lr * clipNorm(grad.W_r[i][j]);

    for (let i = 0; i < gruW.b_r.length; i++) gruW.b_r[i] -= lr * clipNorm(grad.b_r[i]);

    for (let i = 0; i < gruW.W_h.length; i++)
      for (let j = 0; j < gruW.W_h[i].length; j++)
        gruW.W_h[i][j] -= lr * clipNorm(grad.W_h[i][j]);

    for (let i = 0; i < gruW.b_h.length; i++) gruW.b_h[i] -= lr * clipNorm(grad.b_h[i]);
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

  const dhrPreds = finalValPreds.map((p) => (p > 0 ? 1 : -1));
  const dhrActual = yVal.map((p) => (p > 0 ? 1 : -1));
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

/** MACD indicator: 12/26 EMA crossover plus 9-period signal line. */
export function computeMACD(prices: number[]): { macd: number[]; signal: number[] } {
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
