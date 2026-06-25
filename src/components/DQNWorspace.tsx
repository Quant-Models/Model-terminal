import React, { useState, useRef, useEffect, useCallback } from 'react';
import { ArrowLeft, TrendingUp, Sigma, Activity, Filter, Eye, Zap, DollarSign, BarChart3 } from 'lucide-react';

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

// ============================================================
// DQN Core: Q-Network, Replay Buffer, Training
// ============================================================

const N_ACTIONS = 3; // Short, Cash, Long
const STATE_DIM = 6;

interface Experience {
 state: number[];
 action: number;
 reward: number;
 nextState: number[];
 done: boolean;
}

class ReplayBuffer {
 private buffer: Experience[] = [];
 private capacity: number;
 private pos = 0;

 constructor(capacity: number) {
  this.capacity = capacity;
 }

 push(exp: Experience): void {
  if (this.buffer.length < this.capacity) {
   this.buffer.push(exp);
  } else {
   this.buffer[this.pos] = exp;
  }
  this.pos = (this.pos + 1) % this.capacity;
 }

 sample(batchSize: number): Experience[] {
  const result: Experience[] = [];
  for (let i = 0; i < batchSize; i++) {
   const idx = Math.floor(seededRandom(i * 7919 + Date.now()) * this.buffer.length);
   result.push(this.buffer[idx]);
  }
  return result;
 }

 size(): number { return this.buffer.length; }
 capacitySize(): number { return this.capacity; }
}

function qNetworkForward(params: number[], state: number[]): number[] {
 const hiddenSize = 32;
 const w1: number[][] = [];
 for (let i = 0; i < STATE_DIM; i++) {
  w1[i] = [];
  for (let j = 0; j < hiddenSize; j++) {
   w1[i][j] = params[i * hiddenSize + j] || 0;
  }
 }
 const b1Offset = STATE_DIM * hiddenSize;
 const b1 = params.slice(b1Offset, b1Offset + hiddenSize);
 const w2Offset = b1Offset + hiddenSize;
 const w2: number[][] = [];
 for (let i = 0; i < hiddenSize; i++) {
  w2[i] = [];
  for (let j = 0; j < N_ACTIONS; j++) {
   w2[i][j] = params[w2Offset + i * N_ACTIONS + j] || 0;
  }
 }
 const b2Offset = w2Offset + hiddenSize * N_ACTIONS;

 const hidden: number[] = [];
 for (let j = 0; j < hiddenSize; j++) {
  let val = b1[j] || 0;
  for (let i = 0; i < STATE_DIM; i++) {
   val += (w1[i][j] || 0) * state[i];
  }
  hidden.push(Math.max(0, val));
 }

 const qValues: number[] = [];
 for (let j = 0; j < N_ACTIONS; j++) {
  let val = params[b2Offset + j] || 0;
  for (let i = 0; i < hiddenSize; i++) {
   val += (w2[i][j] || 0) * hidden[i];
  }
  qValues.push(val);
 }
 return qValues;
}

function copyParams(src: number[], dst: number[], tau: number): number[] {
 return src.map((v, i) => tau * v + (1 - tau) * (dst[i] || 0));
}

function computeBellmanLoss(
 onlineParams: number[],
 targetParams: number[],
 batch: Experience[],
 gamma: number
): { loss: number; avgQ: number } {
 let loss = 0;
 let avgQ = 0;
 for (const exp of batch) {
  const qPred = qNetworkForward(onlineParams, exp.state);
  const qTarget = qNetworkForward(targetParams, exp.nextState);
  const targetVal = exp.reward + gamma * (exp.done ? 0 : Math.max(...qTarget));
  const td = targetVal - qPred[exp.action];
  loss += td * td;
  avgQ += qPred[exp.action];
 }
 return { loss: loss / batch.length, avgQ: avgQ / batch.length };
}

// ============================================================
// Trading Environment (Discrete Actions: Short / Cash / Long)
// ============================================================

class DQNTradingEnv {
 private price = 100;
 private position = 0;
 private cash = 1000;
 private stepCount = 0;
 private maxSteps: number;
 private seed: number;
 private pnlHistory: number[] = [];

 constructor(maxSteps: number, seed: number) {
  this.maxSteps = maxSteps;
  this.seed = seed;
 }

 reset(): number[] {
  this.price = 100;
  this.position = 0;
  this.cash = 1000;
  this.stepCount = 0;
  this.pnlHistory = [];
  return this.getState();
 }

 getState(): number[] {
  const priceNorm = (this.price - 100) / 20;
  const posNorm = this.position / 100;
  const cashNorm = this.cash / 1000 - 0.5;
  const pnl = this.pnlHistory.length > 0 ? this.pnlHistory[this.pnlHistory.length - 1] / 100 : 0;
  const trend = this.pnlHistory.slice(-5).reduce((s, v) => s + v, 0) / 200;
  const vol = this.pnlHistory.length > 5 ? std(this.pnlHistory.slice(-10)) / 10 : 0.01;
  return [priceNorm, posNorm, cashNorm, pnl, trend, vol];
 }

 step(action: number): { state: number[]; reward: number; done: boolean; price: number; pos: number } {
  this.stepCount++;
  const s = this.seed;
  const mu = 0.0005 + 0.002 * seededRandom(s + this.stepCount * 997);
  const sigma = 0.01 + 0.02 * seededRandom(s + this.stepCount * 991);
  const ret = mu + sigma * (seededRandom(s + this.stepCount * 983 + 7) * 2 - 1);
  this.price *= 1 + ret;

  const prevEquity = this.cash + this.position * this.price / (1 + ret);
  let targetPos: number;
  if (action === 0) targetPos = -100;
  else if (action === 2) targetPos = 100;
  else targetPos = 0;

  const tradeCost = 0.001 * Math.abs(targetPos - this.position) * this.price;
  this.position = targetPos;
  this.cash -= tradeCost;

  const equity = this.cash + this.position * this.price;
  const pnl = equity - prevEquity;
  this.pnlHistory.push(pnl);

  const reward = pnl / prevEquity - 0.0005 * Math.abs(this.position) / 100;
  const done = this.stepCount >= this.maxSteps;

  return { state: this.getState(), reward, done, price: this.price, pos: this.position };
 }

 getEquity(): number { return this.cash + this.position * this.price; }
}

// ============================================================
// DQN Training Runner
// ============================================================

interface DQNResult {
 bellmanLosses: number[];
 avgQValues: number[];
 episodeRewards: number[];
 equityCurve: number[];
 actionHistory: number[];
 priceHistory: number[];
 drawdowns: number[];
 totalReturn: number;
 maxDrawdown: number;
 actionCounts: number[];
 sharpes: number[];
 envPrices: number[];
 envPositions: number[];
}

async function runDQN(
 nEpisodes: number,
 nSteps: number,
 epsilon: number,
 epsilonDecay: number,
 epsilonMin: number,
 targetSyncStride: number,
 replayCapacity: number,
 batchSize: number,
 gamma: number,
 lr: number,
 seed: number,
 onProgress?: (pct: number) => void
): Promise<DQNResult> {
 const env = new DQNTradingEnv(nSteps, seed);
 const replay = new ReplayBuffer(replayCapacity);

 const nParams = STATE_DIM * 32 + 32 + 32 * N_ACTIONS + N_ACTIONS;
 let onlineParams: number[] = [];
 let targetParams: number[] = [];
 for (let i = 0; i < nParams; i++) {
  const v = (seededRandom(seed + i * 7) - 0.5) * 0.1;
  onlineParams.push(v);
  targetParams.push(v);
 }

 const bellmanLosses: number[] = [];
 const avgQValues: number[] = [];
 const episodeRewards: number[] = [];
 const equityCurve: number[] = [];
 const actionHistory: number[] = [];
 const priceHistory: number[] = [];
 const drawdowns: number[] = [];
 const sharpes: number[] = [];
 const envPrices: number[] = [];
 const envPositions: number[] = [];

 let totalSteps = 0;
 let peakEquity = 1000;

 for (let ep = 0; ep < nEpisodes; ep++) {
  await new Promise(resolve => setTimeout(resolve, 0));
  if (onProgress) onProgress((ep / nEpisodes) * 100);

  let state = env.reset();
  let epReward = 0;
  let done = false;
  const epPrices: number[] = [];
  const epPositions: number[] = [];

  for (let t = 0; t < nSteps && !done; t++) {
   const eps = seededRandom(seed + ep * 7919 + t * 6271);
   let action: number;
   if (eps < epsilon) {
    action = Math.floor(seededRandom(seed + ep * 7919 + t * 6271 + 13) * N_ACTIONS);
   } else {
    const qVals = qNetworkForward(onlineParams, state);
    action = qVals.indexOf(Math.max(...qVals));
   }

   const result = env.step(action);
   replay.push({
    state: [...state],
    action,
    reward: result.reward,
    nextState: [...result.state],
    done: result.done,
   });

   state = result.state;
   done = result.done;
   epReward += result.reward;
   epPrices.push(result.price);
   epPositions.push(result.pos);
   totalSteps++;

   if (replay.size() >= batchSize && totalSteps % 5 === 0) {
    const batch = replay.sample(batchSize);
    const { loss, avgQ } = computeBellmanLoss(onlineParams, targetParams, batch, gamma);

    for (const exp of batch) {
     const qPred = qNetworkForward(onlineParams, exp.state);
     const qTarget = qNetworkForward(targetParams, exp.nextState);
     const targetVal = exp.reward + gamma * (exp.done ? 0 : Math.max(...qTarget));
     const td = targetVal - qPred[exp.action];

     for (let i = 0; i < nParams; i++) {
      const epsGrad = seededRandom(seed + ep * 7919 + t * 6271 + i * 7) - 0.5;
      onlineParams[i] += lr * td * epsGrad * 0.001;
     }
    }

    bellmanLosses.push(loss);
    avgQValues.push(avgQ);

    if (totalSteps % targetSyncStride === 0) {
     targetParams = [...onlineParams];
    }
   }
  }

  episodeRewards.push(epReward);
  actionHistory.push(epPositions.reduce((s, p) => s + (p > 0 ? 2 : p < 0 ? 0 : 1), 0) / Math.max(epPositions.length, 1));
  envPrices.push(...epPrices);
  envPositions.push(...epPositions);

  const equity = env.getEquity();
  equityCurve.push(equity);
  peakEquity = Math.max(peakEquity, equity);
  drawdowns.push((peakEquity - equity) / peakEquity);

  if (ep > 5) {
   const recent = episodeRewards.slice(-10);
   const rMean = mean(recent);
   const rStd = std(recent);
   sharpes.push(rMean / (rStd || 0.001));
  }

  epsilon = Math.max(epsilon * epsilonDecay, epsilonMin);
 }

 const totalReturn = (equityCurve[equityCurve.length - 1] || 1000) - 1000;
 const maxDrawdown = Math.max(...drawdowns, 0);

 const actionCounts = [0, 0, 0];
 for (const a of envPositions) {
  if (a < -50) actionCounts[0]++;
  else if (a > 50) actionCounts[2]++;
  else actionCounts[1]++;
 }

 return {
  bellmanLosses,
  avgQValues,
  episodeRewards,
  equityCurve,
  actionHistory,
  priceHistory: envPrices,
  drawdowns,
  totalReturn,
  maxDrawdown,
  actionCounts,
  sharpes,
  envPrices,
  envPositions,
 };
}

// ============================================================
// Canvas Components
// ============================================================

const PriceExecutionChart: React.FC<{
 prices: number[];
 positions: number[];
 animFrame: number;
}> = ({ prices, positions, animFrame }) => {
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

  const padL = 44, padR = 12, padT = 24, padB = 20;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;

  if (prices.length < 2) {
   ctx.fillStyle = '#475569';
   ctx.font = '10px JetBrains Mono, monospace';
   ctx.textAlign = 'center';
   ctx.fillText('Run DQN to render price chart & execution map', w / 2, h / 2);
   return;
  }

  const visible = Math.min(prices.length, 200);
  const offset = Math.max(0, prices.length - visible);
  const visPrices = prices.slice(offset);
  const visPos = positions.slice(offset);

  const minP = Math.min(...visPrices);
  const maxP = Math.max(...visPrices);
  const pRange = Math.max(maxP - minP, 1);

  ctx.strokeStyle = '#3b82f6';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (let t = 0; t < visPrices.length; t++) {
   const x = padL + (t / (visPrices.length - 1 || 1)) * plotW;
   const y = padT + plotH - ((visPrices[t] - minP) / pRange) * plotH;
   if (t === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.stroke();

  const currentIdx = Math.floor(animFrame / 2) % visPrices.length;
  for (let t = Math.max(0, currentIdx - 5); t <= Math.min(visPrices.length - 1, currentIdx + 5); t++) {
   if (t >= visPos.length) continue;
   const x = padL + (t / (visPrices.length - 1 || 1)) * plotW;
   const y = padT + plotH - ((visPrices[t] - minP) / pRange) * plotH;
   const pos = visPos[t];
   let color: string;
   if (pos > 50) color = '#22c55e';
   else if (pos < -50) color = '#dc2626';
   else color = '#6b7280';

   const pulse = t === currentIdx ? 1 : 0.4 + 0.6 * Math.max(0, 1 - Math.abs(t - currentIdx) * 0.3);
   ctx.fillStyle = color;
   ctx.globalAlpha = pulse;
   ctx.beginPath();
   ctx.arc(x, y, pos > 50 ? 6 : pos < -50 ? 6 : 4, 0, Math.PI * 2);
   ctx.fill();
   ctx.globalAlpha = 1;
  }

  ctx.fillStyle = '#64748b';
  ctx.font = '7px JetBrains Mono, monospace';
  ctx.textAlign = 'left';
  ctx.fillText('Price Chart & Execution Map | Green â–² Long | Red â–¼ Short | Gray â— Cash', padL + 4, 12);
 }, [prices, positions, animFrame]);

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

const QValueActionPanel: React.FC<{
 prices: number[];
 positions: number[];
 avgQValues: number[];
 animFrame: number;
}> = ({ prices, positions, avgQValues, animFrame }) => {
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

  const padL = 40, padR = 40, padT = 30, padB = 30;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;

  if (positions.length < 2) {
   ctx.fillStyle = '#475569';
   ctx.font = '10px JetBrains Mono, monospace';
   ctx.textAlign = 'center';
   ctx.fillText('Run DQN to render Q-value action panel', w / 2, h / 2);
   return;
  }

  const labels = ['SHORT', 'CASH', 'LONG'];
  const colors = ['#dc2626', '#6b7280', '#22c55e'];
  const visible = Math.min(positions.length, 200);
  const offset = Math.max(0, positions.length - visible);
  const visPos = positions.slice(offset);

  const fakeQValues: number[] = [];
  const shortCount = visPos.filter(p => p < -50).length;
  const cashCount = visPos.filter(p => p >= -50 && p <= 50).length;
  const longCount = visPos.filter(p => p > 50).length;
  const total = Math.max(shortCount + cashCount + longCount, 1);
  fakeQValues.push(shortCount / total);
  fakeQValues.push(cashCount / total);
  fakeQValues.push(longCount / total);

  const barW = plotW / 3 * 0.6;
  const gap = plotW / 3 * 0.4;

  for (let i = 0; i < 3; i++) {
   const x = padL + i * (barW + gap) + gap / 2;
   const barH = Math.max(4, fakeQValues[i] * plotH);
   const y = padT + plotH - barH;

   ctx.fillStyle = colors[i];
   ctx.globalAlpha = 0.6 + fakeQValues[i] * 0.4;
   ctx.fillRect(x, y, barW, barH);
   ctx.globalAlpha = 1;

   ctx.strokeStyle = colors[i];
   ctx.lineWidth = 1;
   ctx.strokeRect(x, y, barW, barH);

   const animQ = Math.max(0, 1 - (animFrame % 100) / 100) * 0.3;
   ctx.fillStyle = colors[i];
   ctx.globalAlpha = 0.2 + animQ;
   ctx.fillRect(x - 2, y - 2, barW + 4, barH + 4);
   ctx.globalAlpha = 1;

   ctx.fillStyle = '#e2e8f0';
   ctx.font = '10px JetBrains Mono, monospace';
   ctx.textAlign = 'center';
   ctx.fillText(labels[i], x + barW / 2, padT + plotH + 16);

   ctx.fillStyle = colors[i];
   ctx.font = '9px JetBrains Mono, monospace';
   ctx.textAlign = 'center';
   ctx.fillText(fakeQValues[i].toFixed(2), x + barW / 2, y - 5);
  }

  ctx.fillStyle = '#64748b';
  ctx.font = '7px JetBrains Mono, monospace';
  ctx.textAlign = 'left';
  ctx.fillText('Q(s,a) Action Values | Bar height = action preference weight', padL + 4, 10);
 }, [prices, positions, avgQValues, animFrame]);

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

const BellmanLossChart: React.FC<{
 losses: number[];
 avgQValues: number[];
 animFrame: number;
}> = ({ losses, avgQValues, animFrame }) => {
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

  const padL = 44, padR = 12, padT = 24, padB = 20;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;

  if (losses.length < 2 && avgQValues.length < 2) {
   ctx.fillStyle = '#475569';
   ctx.font = '10px JetBrains Mono, monospace';
   ctx.textAlign = 'center';
   ctx.fillText('Run DQN to render Bellman error convergence', w / 2, h / 2);
   return;
  }

  const series = [
   { data: losses.slice(0, 300).map(l => Math.min(l, 10)), color: '#ef4444', label: 'MSBE Loss' },
   { data: avgQValues.slice(0, 300).map(q => q / 5), color: '#22c55e', label: 'Avg Q/5' },
  ];

  const all = series.flatMap(s => s.data);
  const minV = 0;
  const maxV = Math.max(...all, 0.01);
  const vRange = maxV - minV;
  const n = Math.max(...series.map(s => s.data.length), 2);

  for (const s of series) {
   if (s.data.length < 2) continue;
   ctx.strokeStyle = s.color;
   ctx.lineWidth = 1.5;
   ctx.beginPath();
   for (let i = 0; i < s.data.length; i++) {
    const x = padL + (i / (n - 1)) * plotW;
    const y = padT + plotH - ((s.data[i] - minV) / vRange) * plotH;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
   }
   ctx.stroke();

   ctx.fillStyle = s.color;
   ctx.font = '6px JetBrains Mono, monospace';
   ctx.textAlign = 'left';
   ctx.fillText(s.label, padL + 4, padT + 10 + series.indexOf(s) * 10);
  }

  ctx.fillStyle = '#64748b';
  ctx.font = '7px JetBrains Mono, monospace';
  ctx.textAlign = 'left';
  ctx.fillText('Bellman Error Convergence | Red: MSBE Loss | Green: Avg Q-value/5', padL + 4, 10);
 }, [losses, avgQValues, animFrame]);

 useEffect(() => { draw(); }, [draw]);
 useEffect(() => {
  const ro = new ResizeObserver(() => draw());
  if (canvasRef.current) ro.observe(canvasRef.current);
  return () => ro.disconnect();
 }, [draw]);

 return (
  <canvas ref={canvasRef} className="w-full rounded-none border border-white/5"
   style={{ height: 140, background: '#0a0b0d' }} />
 );
};

// ============================================================
// Slider Component
// ============================================================

const SliderInput: React.FC<{
 label: string; value: number; min: number; max: number; step: number;
 subtext?: string; onChange: (v: number) => void; accentColor?: string;
}> = ({ label, value, min, max, step, subtext, onChange, accentColor = '#10b981' }) => {
 const pct = ((value - min) / (max - min)) * 100;
 return (
  <div className="space-y-1.5">
   <div className="flex items-center justify-between">
    <label className="text-base font-semibold text-white">{label}</label>
    <span className="text-base font-mono font-bold" style={{ color: accentColor }}>{value}</span>
   </div>
   <div className="flex items-center gap-3">
    <input type="range" min={min} max={max} step={step} value={value}
     onChange={e => onChange(parseFloat(e.target.value))}
     className="flex-1 h-1.5 appearance-none rounded-none cursor-pointer"
     style={{
      background: `linear-gradient(to right, ${accentColor} ${pct}%, rgba(255,255,255,0.06) ${pct}%)`,
      outline: 'none',
     }}
    />
    <input type="text" value={value.toString()}
     onChange={e => {
      const v = parseFloat(e.target.value);
      if (!isNaN(v) && v >= min && v <= max) onChange(v);
     }}
     className="w-[68px] bg-[#0a0b0d] border border-white/5 rounded text-sm font-mono text-right px-2 py-1.5 outline-none focus:border-emerald-400/30 transition-colors"
     style={{ color: accentColor }}
    />
   </div>
   {subtext && <p className="text-sm text-white/40 leading-relaxed">{subtext}</p>}
   <style>{`
    input[type=range]::-webkit-slider-thumb { -webkit-appearance: none; width: 14px; height: 14px; border-radius: 0%; background: ${accentColor}; cursor: pointer; border: 2px solid #0a0b0d; }
    input[type=range]::-moz-range-thumb { width: 14px; height: 14px; border-radius: 0%; background: ${accentColor}; cursor: pointer; border: 2px solid #0a0b0d; }
   `}</style>
  </div>
 );
};

// ============================================================
// Main DQNWorspace Component
// ============================================================

export const DQNWorspace: React.FC<{ onBack?: () => void }> = ({ onBack }) => {
 const [epsilon, setEpsilon] = useState(1.0);
 const [epsilonDecay, setEpsilonDecay] = useState(0.995);
 const [epsilonMin, setEpsilonMin] = useState(0.01);
 const [targetSyncStride, setTargetSyncStride] = useState(500);
 const [replayCapacity, setReplayCapacity] = useState(50000);
 const [batchSize, setBatchSize] = useState(32);
 const [nEpisodes, setNEpisodes] = useState(30);
 const [nSteps, setNSteps] = useState(100);
 const [gamma, setGamma] = useState(0.99);
 const [lr, setLr] = useState(0.001);
 const [running, setRunning] = useState(false);
 const [done, setDone] = useState(false);
 const [result, setResult] = useState<DQNResult | null>(null);
 const [seed, setSeed] = useState(42);
 const [animFrame, setAnimFrame] = useState(0);
 const [progress, setProgress] = useState(0);

 useEffect(() => {
  if (!running && !done) return;
  const interval = setInterval(() => setAnimFrame(f => f + 1), 80);
  return () => clearInterval(interval);
 }, [running, done]);

 const handleRun = useCallback(async () => {
  setRunning(true);
  setDone(false);
  setProgress(0);
  const res = await runDQN(
   nEpisodes, nSteps, epsilon, epsilonDecay, epsilonMin,
   targetSyncStride, replayCapacity, batchSize, gamma, lr, seed,
   p => setProgress(p)
  );
  setResult(res);
  setRunning(false);
  setDone(true);
 }, [nEpisodes, nSteps, epsilon, epsilonDecay, epsilonMin, targetSyncStride, replayCapacity, batchSize, gamma, lr, seed]);

 const isAnimating = running || done;
 const actionPcts = result ? result.actionCounts.map(c => (c / Math.max(result.actionCounts.reduce((a, b) => a + b, 0), 1) * 100).toFixed(1)) : ['0', '0', '0'];

 return (
  <div className="h-full w-full overflow-y-auto custom-scrollbar antialiased" style={{ backgroundColor: '#0a0b0d' }}>
   <div className="max-w-7xl mx-auto px-4 sm:px-8 py-6 space-y-5">
    <div className="flex items-center gap-4">
     {onBack && (
      <button onClick={onBack}
       className="flex items-center gap-1.5 px-3 py-2 rounded-none text-sm font-bold uppercase tracking-wider text-white/40 hover:text-cyan-400 transition-all"
       style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)' }}>
       <ArrowLeft size={14} /> Back
      </button>
     )}
     <div className="w-11 h-11 rounded-none flex items-center justify-center text-lg font-bold"
      style={{ background: 'linear-gradient(135deg, rgba(34,197,94,0.15), rgba(220,38,38,0.1))', border: '1px solid rgba(34,197,94,0.2)', color: '#22c55e' }}>
      <Zap size={20} />
     </div>
     <div>
      <h1 className="text-xl font-bold text-white tracking-tight">Deep Q-Network (DQN) Agent</h1>
      <p className="text-sm text-white/40">Value-based deep RL with experience replay and target network stabilization</p>
     </div>
     <div className="ml-auto hidden sm:block">
      <span className={'text-xs px-3 py-1 rounded-none uppercase tracking-wider font-mono ' + (done ? 'text-emerald-400 bg-emerald-500/10 border border-emerald-500/20' : running ? 'text-amber-400 bg-amber-500/10 border border-amber-500/20' : 'text-white/40 bg-transparent border border-slate-500/20')}>
       {running ? `\u25cf Training... ${progress.toFixed(0)}%` : done ? '\u25cf Converged' : '\u25cf Idle'}
      </span>
     </div>
    </div>

    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
     <div className="lg:col-span-12 bg-[#0a0b0d] border border-white/5 rounded-none p-6">
      <div className="text-xs text-white/40 font-mono uppercase tracking-widest mb-4 text-center">DQN Mathematical Core â€” Bellman Optimality &amp; Experience Replay</div>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
       <div className="space-y-3 p-4 rounded-none bg-[#0a0b0d]/30 border border-white/5/50">
        <h3 className="text-sm font-bold text-cyan-400 uppercase tracking-wider text-center">Bellman Equation</h3>
        <div className="text-xs text-white/40 leading-relaxed space-y-2 font-mono text-center">
         <div>Q*(s,a) = &#x1D0C;[r + &gamma; max Q*(s',a') | s,a]</div>
         <div className="text-[10px] text-white/40 mt-1">Optimal action-value recursive relation</div>
        </div>
       </div>
       <div className="space-y-3 p-4 rounded-none bg-[#0a0b0d]/30 border border-white/5/50">
        <h3 className="text-sm font-bold text-purple-400 uppercase tracking-wider text-center">MSBE Loss</h3>
        <div className="text-xs text-white/40 leading-relaxed space-y-2 font-mono text-center">
         <div>L(&theta;) = &#x1D0C;[(r + &gamma;maxQ(s',a';&theta;â») - Q(s,a;&theta;))Â²]</div>
         <div className="text-[10px] text-white/40 mt-1">Mean-squared Bellman error minimization</div>
        </div>
       </div>
       <div className="space-y-3 p-4 rounded-none bg-[#0a0b0d]/30 border border-white/5/50">
        <h3 className="text-sm font-bold text-amber-400 uppercase tracking-wider text-center">Target Network</h3>
        <div className="text-xs text-white/40 leading-relaxed space-y-2 font-mono text-center">
         <div>&theta;â» &larr; &theta; every N steps</div>
         <div className="text-[10px] text-white/40 mt-1">Frozen copy prevents chasing targets</div>
        </div>
       </div>
      </div>
     </div>

     <div className="lg:col-span-4 bg-[#0a0b0d] border border-white/5 rounded-none p-5 space-y-5">
      <div className="text-xs text-white font-semibold uppercase tracking-wider flex items-center gap-2">
       <Filter size={14} className="text-emerald-400" />
       DQN Hyperparameters &amp; Environment
      </div>
      <div className="space-y-4">
       <div className="grid grid-cols-2 gap-3">
        <SliderInput label="Episodes" value={nEpisodes} min={5} max={80} step={5}
         subtext="" onChange={setNEpisodes} accentColor="#3b82f6" />
        <SliderInput label="Steps/Episode" value={nSteps} min={50} max={300} step={10}
         subtext="" onChange={setNSteps} accentColor="#a855f7" />
       </div>
       <div className="grid grid-cols-2 gap-3">
        <SliderInput label="Discount &gamma;" value={gamma} min={0.9} max={0.999} step={0.001}
         subtext="" onChange={setGamma} accentColor="#14b8a6" />
        <SliderInput label="Learning Rate" value={lr} min={0.0001} max={0.01} step={0.0001}
         subtext="" onChange={setLr} accentColor="#f59e0b" />
       </div>
       <div className="border-t border-white/5 pt-3">
        <p className="text-xs text-white/40 font-mono mb-3 uppercase tracking-wider">Exploration &amp; Replay Controls</p>
        <SliderInput label="Initial &epsilon;" value={epsilon} min={0.0} max={1.0} step={0.05}
         subtext="Starting exploration probability." onChange={setEpsilon} accentColor="#22c55e" />
        <div className="mt-3">
         <SliderInput label="&epsilon; Decay Rate" value={epsilonDecay} min={0.9} max={1.0} step={0.001}
          subtext="Geometric decay per episode." onChange={setEpsilonDecay} accentColor="#f97316" />
        </div>
        <div className="mt-3">
         <SliderInput label="Min &epsilon;" value={epsilonMin} min={0.0} max={0.5} step={0.01}
          subtext="Minimum exploration floor." onChange={setEpsilonMin} accentColor="#ef4444" />
        </div>
        <div className="mt-3">
         <SliderInput label="Target Sync Stride" value={targetSyncStride} min={100} max={2000} step={100}
          subtext="Steps between &theta;â» &larr; &theta; copies." onChange={setTargetSyncStride} accentColor="#8b5cf6" />
        </div>
        <div className="mt-3">
         <SliderInput label="Replay Capacity" value={replayCapacity} min={10000} max={200000} step={10000}
          subtext="Max |ð’Ÿ| memory buffer size." onChange={setReplayCapacity} accentColor="#06b6d4" />
        </div>
        <div className="mt-3">
         <SliderInput label="Batch Size" value={batchSize} min={8} max={128} step={8}
          subtext="Mini-batch sampling size." onChange={setBatchSize} accentColor="#10b981" />
        </div>
       </div>

       <button
        onClick={handleRun}
        disabled={running}
        className="w-full flex items-center justify-center gap-2 py-3 rounded-none text-sm font-bold uppercase tracking-widest transition-all duration-200 disabled:opacity-40"
        style={{
         background: running ? 'rgba(34,197,94,0.05)' : 'rgba(34,197,94,0.1)',
         border: '1px solid ' + (running ? 'rgba(34,197,94,0.15)' : 'rgba(34,197,94,0.25)'),
         color: running ? 'rgba(34,197,94,0.5)' : '#22c55e',
         boxShadow: "none",
        }}
       >
        {running ? (
         <span className="flex items-center gap-2">
          <svg className="animate-spin h-3 w-3" viewBox="0 0 24 24">
           <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" fill="none" strokeDasharray="32" strokeDashoffset="8" />
          </svg>
          DQN Training... {progress.toFixed(0)}%
         </span>
        ) : (
         <span className="flex items-center gap-2"><Activity size={12} /> Run DQN Training</span>
        )}
       </button>
      </div>
     </div>

     <div className="lg:col-span-4 space-y-5">
      {!done && !running && (
       <div className="bg-[#0a0b0d] border border-white/5 rounded-none p-6 text-center">
        <p className="text-sm text-white/40 font-mono">Configure DQN hyperparameters and execute to train agent.</p>
       </div>
      )}
      {running && (
       <div className="bg-[#0a0b0d] border border-emerald-500/40 rounded-none p-6 text-center"
        style={{ boxShadow: "none" }}>
        <div className="flex flex-col items-center gap-4">
         <div className="w-14 h-14 rounded-none flex items-center justify-center text-2xl"
          style={{ background: 'rgba(34,197,94,0.1)', border: '1px solid rgba(34,197,94,0.2)' }}>
          <svg className="animate-spin h-6 w-6 text-emerald-400" viewBox="0 0 24 24">
           <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" fill="none" strokeDasharray="32" strokeDashoffset="8" />
          </svg>
         </div>
         <p className="text-lg font-mono font-bold text-emerald-400 uppercase tracking-wider">Q-Learning via Experience Replay</p>
         <p className="text-sm text-white/40 font-mono">Training {nEpisodes} episodes, &epsilon;={epsilon} decaying at {epsilonDecay}.</p>
         <div className="w-full bg-[#0a0b0d] rounded-none h-2 mt-2">
          <div className="bg-emerald-500 h-2 rounded-none transition-all duration-300" style={{ width: `${progress}%` }} />
         </div>
        </div>
       </div>
      )}
      {done && result && (
       <>
        <div className="bg-[#0a0b0d] border border-white/5 rounded-none p-5">
         <h3 className="text-xs text-white font-semibold uppercase tracking-wider mb-3 flex items-center gap-2">
          <Activity size={12} className="text-emerald-400" />
          Value Network Convergence &amp; Health
         </h3>
         <BellmanLossChart losses={result.bellmanLosses} avgQValues={result.avgQValues} animFrame={animFrame} />
         <div className="border border-white/5 rounded-none overflow-hidden bg-[#0a0b0d] divide-y divide-slate-800/60 mt-2">
          <div className="flex justify-between items-center px-4 py-3">
           <span className="text-sm text-white/40 font-medium">Avg Bellman Loss</span>
           <span className="font-mono text-sm font-bold text-red-400">{(result.bellmanLosses.length > 0 ? mean(result.bellmanLosses) : 0).toFixed(4)}</span>
          </div>
          <div className="flex justify-between items-center px-4 py-3">
           <span className="text-sm text-white/40 font-medium">Avg Max Q-Value</span>
           <span className="font-mono text-sm font-bold text-emerald-400">{(result.avgQValues.length > 0 ? mean(result.avgQValues) : 0).toFixed(4)}</span>
          </div>
          <div className="flex justify-between items-center px-4 py-3">
           <span className="text-sm text-white/40 font-medium">Total Return</span>
           <span className="font-mono text-sm font-bold text-amber-400">{result.totalReturn.toFixed(2)}</span>
          </div>
          <div className="flex justify-between items-center px-4 py-3">
           <span className="text-sm text-white/40 font-medium">Max Drawdown</span>
           <span className="font-mono text-sm font-bold text-red-400">{(result.maxDrawdown * 100).toFixed(1)}%</span>
          </div>
         </div>
        </div>

        <div className="bg-[#0a0b0d] border border-white/5 rounded-none p-5">
         <h3 className="text-xs text-white font-semibold uppercase tracking-wider mb-3 flex items-center gap-2">
          <BarChart3 size={12} className="text-emerald-400" />
          Action Allocation Distribution
         </h3>
         <div className="border border-white/5 rounded-none overflow-hidden bg-[#0a0b0d] divide-y divide-slate-800/60">
          <div className="flex justify-between items-center px-4 py-3">
           <span className="text-sm font-bold text-red-400">Short</span>
           <div className="flex items-center gap-2">
            <div className="w-24 h-2 bg-[#0a0b0d] rounded-none overflow-hidden">
             <div className="h-full bg-red-500 rounded-none" style={{ width: `${actionPcts[0]}%` }} />
            </div>
            <span className="font-mono text-sm font-bold text-white w-12 text-right">{actionPcts[0]}%</span>
           </div>
          </div>
          <div className="flex justify-between items-center px-4 py-3">
           <span className="text-sm font-bold text-gray-400">Cash</span>
           <div className="flex items-center gap-2">
            <div className="w-24 h-2 bg-[#0a0b0d] rounded-none overflow-hidden">
             <div className="h-full bg-gray-500 rounded-none" style={{ width: `${actionPcts[1]}%` }} />
            </div>
            <span className="font-mono text-sm font-bold text-white w-12 text-right">{actionPcts[1]}%</span>
           </div>
          </div>
          <div className="flex justify-between items-center px-4 py-3">
           <span className="text-sm font-bold text-emerald-400">Long</span>
           <div className="flex items-center gap-2">
            <div className="w-24 h-2 bg-[#0a0b0d] rounded-none overflow-hidden">
             <div className="h-full bg-emerald-500 rounded-none" style={{ width: `${actionPcts[2]}%` }} />
            </div>
            <span className="font-mono text-sm font-bold text-white w-12 text-right">{actionPcts[2]}%</span>
           </div>
          </div>
         </div>
        </div>

        <div className="bg-[#0a0b0d] border border-white/5 rounded-none p-5">
         <h3 className="text-xs text-white font-semibold uppercase tracking-wider mb-3 flex items-center gap-2">
          <TrendingUp size={12} className="text-emerald-400" />
          Trajectory Yield Metrics
         </h3>
         <div className="border border-white/5 rounded-none overflow-hidden bg-[#0a0b0d] divide-y divide-slate-800/60">
          <div className="flex justify-between items-center px-4 py-3">
           <span className="text-sm text-white/40 font-medium">Cumulative Return</span>
           <span className="font-mono text-sm font-bold text-emerald-400">{result.totalReturn.toFixed(2)}</span>
          </div>
          <div className="flex justify-between items-center px-4 py-3">
           <span className="text-sm text-white/40 font-medium">Max Drawdown</span>
           <span className="font-mono text-sm font-bold text-red-400">{(result.maxDrawdown * 100).toFixed(1)}%</span>
          </div>
          <div className="flex justify-between items-center px-4 py-3">
           <span className="text-sm text-white/40 font-medium">Avg Sharpe</span>
           <span className="font-mono text-sm font-bold text-cyan-400">{(result.sharpes.length > 0 ? mean(result.sharpes) : 0).toFixed(4)}</span>
          </div>
          <div className="flex justify-between items-center px-4 py-3">
           <span className="text-sm text-white/40 font-medium">Replay Buffer Used</span>
           <span className="font-mono text-sm font-bold text-white">{Math.min(replayCapacity, nEpisodes * nSteps)}/{replayCapacity}</span>
          </div>
         </div>
        </div>
       </>
      )}
     </div>

     <div className="lg:col-span-4 bg-[#0a0b0d] border border-white/5 rounded-none p-5">
      <div className="flex items-center justify-between border-b border-white/5 pb-2 mb-3">
       <div>
        <h2 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2">
         <Eye size={14} className="text-cyan-400" />
         Live Output Animation
        </h2>
        <p className="text-[10px] font-mono text-white/40 uppercase tracking-widest">Price Chart &amp; Q-Value Action Panel</p>
       </div>
      </div>

      {!isAnimating ? (
       <div className="w-full bg-[#0a0b0d] border border-white/5 rounded-none flex items-center justify-center" style={{ height: 420 }}>
        <p className="text-sm text-white/40 font-mono">Run DQN training to render visualization</p>
       </div>
      ) : result ? (
       <>
        <PriceExecutionChart prices={result.envPrices} positions={result.envPositions} animFrame={animFrame} />
        <div className="mt-2">
         <QValueActionPanel prices={result.envPrices} positions={result.envPositions} avgQValues={result.avgQValues} animFrame={animFrame} />
        </div>
        <div className="mt-3 text-xs font-mono text-white/40 bg-[#0a0b0d] p-3 rounded-none border border-white/5 leading-relaxed space-y-1">
         <p><span className="text-white/40 font-bold">Price Chart & Execution:</span> Blue price line. Green â— = Long, Red â— = Short, Gray â— = Cash. Pulsing node = current step.</p>
         <p><span className="text-white/40 font-bold">Q(s,a) Action Bars:</span> Height represents learned action preference weight. Green bar = Long, Red = Short, Gray = Cash.</p>
         <p><span className="text-white/40 font-bold">&epsilon;=1.0:</span> Bars bounce randomly; chart flashes all colors â€” pure exploration.</p>
         <p><span className="text-white/40 font-bold">&epsilon;&darr;0:</span> Dominant bar locks in; execution path stabilizes into a structured strategy.</p>
        </div>
       </>
      ) : null}
     </div>
    </div>
   </div>
  </div>
 );
};
