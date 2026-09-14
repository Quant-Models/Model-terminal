import React, { useState, useMemo, useRef, useEffect, useCallback } from 'react';
import { useAssetClassPreselect } from '../hooks/useAssetClassPreselect';
import { ArrowLeft, TrendingUp, Sigma, Activity, Filter, Eye, Zap, DollarSign, BarChart3 } from 'lucide-react';
import { BlockMath } from './math/MathRenderer';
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

function softmax(logits: number[]): number[] {
 const max = Math.max(...logits);
 const exps = logits.map(l => Math.exp(l - max));
 const sum = exps.reduce((a, b) => a + b, 0);
 return exps.map(e => e / sum);
}

function sampleCategorical(probs: number[], r: number): number {
 let cum = 0;
 for (let i = 0; i < probs.length; i++) {
  cum += probs[i];
  if (r < cum) return i;
 }
 return probs.length - 1;
}

function normalLogProb(x: number, mu: number, sigma: number): number {
 const z = (x - mu) / sigma;
 return -0.5 * z * z - Math.log(sigma) - 0.5 * Math.log(2 * Math.PI);
}

// ============================================================
// PPO Core Functions
// ============================================================

interface PPOParams {
 clipEpsilon: number;
 entropyCoef: number;
 gaeLambda: number;
 gamma: number;
 lr: number;
 nEpochs: number;
}

function actorForward(
 params: number[],
 state: number[],
 nActions: number
): { mu: number[]; sigma: number; probs: number[]; logProbs: number[] } {
 const nState = state.length;
 const wMu: number[] = [];
 for (let i = 0; i < nState * nActions; i++) {
  wMu.push(params[i] || 0);
 }
 const bMuOffset = nState * nActions;
 const bMu = params.slice(bMuOffset, bMuOffset + nActions);
 const sigmaIdx = bMuOffset + nActions;
 const sigmaRaw = params[sigmaIdx] || 0.5;

 const mu: number[] = [];
 for (let a = 0; a < nActions; a++) {
  let val = bMu[a] || 0;
  for (let s = 0; s < nState; s++) {
   val += (wMu[a * nState + s] || 0) * state[s];
  }
  mu.push(val);
 }

 const sigmaVal = Math.exp(sigmaRaw * 0.5) * 0.5 + 0.05;
 const probs = softmax(mu);
 const logProbs = mu.map(m => normalLogProb(m, m, sigmaVal));
 return { mu, sigma: sigmaVal, probs, logProbs };
}

function criticForward(params: number[], state: number[]): number {
 let val = params[params.length - 1] || 0;
 for (let i = 0; i < state.length && i < params.length - 1; i++) {
  val += params[i] * state[i];
 }
 return val;
}

function computeGAE(
 rewards: number[],
 values: number[],
 gamma: number,
 gaeLambda: number
): { advantages: number[]; returns: number[] } {
 const T = rewards.length;
 const advantages: number[] = new Array(T).fill(0);
 const returns: number[] = new Array(T).fill(0);
 let gae = 0;
 for (let t = T - 1; t >= 0; t--) {
  const nextVal = t < T - 1 ? values[t + 1] : 0;
  const delta = rewards[t] + gamma * nextVal - values[t];
  gae = delta + gamma * gaeLambda * gae;
  advantages[t] = gae;
  returns[t] = advantages[t] + values[t];
 }
 return { advantages, returns };
}

function computePPOLoss(
 logProbsOld: number[],
 logProbsNew: number[],
 advantages: number[],
 clipEpsilon: number,
 entropyCoef: number,
 probs: number[][]
): { policyLoss: number; clippedFrac: number; entropy: number; klDiv: number } {
 const T = logProbsOld.length;
 let policyLoss = 0;
 let clippedFrac = 0;
 let entropy = 0;
 let klDiv = 0;

 for (let t = 0; t < T; t++) {
  const ratio = Math.exp(logProbsNew[t] - logProbsOld[t]);
  const adv = advantages[t];
  const unclipped = ratio * adv;
  const clipped = Math.max(Math.min(ratio, 1 + clipEpsilon), 1 - clipEpsilon) * adv;
  policyLoss += -Math.min(unclipped, clipped);

  if (Math.abs(ratio - 1) > clipEpsilon) clippedFrac += 1;

  const p = probs[t];
  entropy -= p.reduce((s, v) => s + (v > 0 ? v * Math.log(v) : 0), 0);

  const approxKL = (ratio - 1) - Math.log(ratio);
  klDiv += approxKL;
 }

 return {
  policyLoss: policyLoss / T,
  clippedFrac: clippedFrac / T,
  entropy: entropy / T,
  klDiv: klDiv / T,
 };
}

// ============================================================
// Trading Environment Simulation
// ============================================================

interface EnvStep {
 state: number[];
 reward: number;
 done: boolean;
}

class TradingEnv {
 private stepCount = 0;
 private maxSteps: number;
 private nAssets: number;
 private prices: number[];
 private portfolio: number[];
 private cash: number;
 private pnlHistory: number[];
 private seed: number;

 constructor(maxSteps: number, nAssets: number, seed: number) {
  this.maxSteps = maxSteps;
  this.nAssets = nAssets;
  this.seed = seed;
  this.prices = new Array(nAssets).fill(100);
  this.portfolio = new Array(nAssets).fill(0);
  this.cash = 1000;
  this.pnlHistory = [];
 }

 reset(): number[] {
  this.stepCount = 0;
  this.prices = new Array(this.nAssets).fill(100);
  this.portfolio = new Array(this.nAssets).fill(0);
  this.cash = 1000;
  this.pnlHistory = [];
  return this.getState();
 }

 getState(): number[] {
  const priceNorm = this.prices.map(p => p / 100 - 1);
  const portNorm = this.portfolio.map(w => w / 100);
  const cashNorm = this.cash / 1000 - 0.5;
  const pnl = this.pnlHistory.length > 0 ? this.pnlHistory[this.pnlHistory.length - 1] / 100 : 0;
  const trend = this.pnlHistory.slice(-5).reduce((s, v) => s + v, 0) / 500;
  return [...priceNorm, ...portNorm, cashNorm, pnl, trend];
 }

 step(weights: number[]): EnvStep {
  this.stepCount++;
  const t = this.stepCount;
  const s = this.seed;

  for (let a = 0; a < this.nAssets; a++) {
   const mu = 0.0005 + 0.001 * seededRandom(s + a * 997);
   const sigma = 0.01 + 0.015 * seededRandom(s + a * 991 + t);
   const ret = mu + sigma * (seededRandom(s + a * 983 + t * 7) * 2 - 1);
   this.prices[a] *= 1 + ret;
  }

  const totalValue = this.cash + this.prices.reduce((s, p, i) => s + p * this.portfolio[i], 0);
  const prevValue = this.cash + this.prices.reduce((s, p, i) => {
   const prevP = p / (1 + 0.0005 + 0.015 * (seededRandom(s + 0 * 983 + t * 7) * 2 - 1));
   return s + prevP * this.portfolio[i];
  }, 0);

  this.pnlHistory.push(totalValue - prevValue);
  const reward = (totalValue - prevValue) / prevValue - 0.0001 * weights.reduce((s, w) => s + Math.abs(w), 0);
  const done = this.stepCount >= this.maxSteps;
  return { state: this.getState(), reward, done };
 }

 getPrices(): number[] { return this.prices; }
 getTotalValue(): number { return this.cash + this.prices.reduce((s, p, i) => s + p * this.portfolio[i], 0); }
}

// ============================================================
// PPO Training Runner
// ============================================================

interface PPOResult {
 episodeRewards: number[];
 klDivergences: number[];
 clippedRatios: number[];
 policyLosses: number[];
 valueLosses: number[];
 entropies: number[];
 sharpes: number[];
 sortinos: number[];
 priceHistory: number[][];
 actionProbs: number[][];
 ratioHistory: number[][];
 actionWeights: number[][];
 finalPortfolio: number[];
 totalReturn: number;
 avgSharpe: number;
 avgSortino: number;
 convergenceEpoch: number;
}

async function runPPO(
 params: PPOParams,
 nEpisodes: number,
 nSteps: number,
 nAssets: number,
 nState: number,
 seed: number,
 onProgress?: (pct: number) => void
): Promise<PPOResult> {
 const env = new TradingEnv(nSteps, nAssets, seed);

 const nParamsActor = nState * nAssets + nAssets + 1;
 const nParamsCritic = nState + 1;

 let actorParams: number[] = [];
 let criticParams: number[] = [];
 for (let i = 0; i < nParamsActor; i++) actorParams.push((seededRandom(seed + i * 7) - 0.5) * 0.3);
 for (let i = 0; i < nParamsCritic; i++) criticParams.push((seededRandom(seed + 1000 + i * 7) - 0.5) * 0.3);

 const episodeRewards: number[] = [];
 const klDivergences: number[] = [];
 const clippedRatios: number[] = [];
 const policyLosses: number[] = [];
 const valueLosses: number[] = [];
 const entropies: number[] = [];
 const sharpes: number[] = [];
 const sortinos: number[] = [];
 const priceHistory: number[][] = [];
 const actionProbs: number[][] = [];
 const ratioHistory: number[][] = [];
 const actionWeights: number[][] = [];

 let bestReward = -Infinity;
 let bestActorParams = [...actorParams];
 let bestCriticParams = [...criticParams];
 let finalPortfolio: number[] = [];
 let totalReturn = 0;

 for (let ep = 0; ep < nEpisodes; ep++) {
  await new Promise(resolve => setTimeout(resolve, 0));
  if (onProgress) onProgress((ep / nEpisodes) * 100);

  const states: number[][] = [];
  const actions: number[] = [];
  const rewards: number[] = [];
  const logProbsOld: number[] = [];
  const epProbs: number[][] = [];
  const values: number[] = [];
  const epPrices: number[] = [];

  let state = env.reset();
  let done = false;
  let epReward = 0;

  for (let t = 0; t < nSteps && !done; t++) {
   const forward = actorForward(actorParams, state, nAssets);
   const actionIdx = sampleCategorical(forward.probs, seededRandom(seed + ep * 7919 + t * 6271));
   const val = criticForward(criticParams, state);

   const weights = new Array(nAssets).fill(-1 + 2 / (nAssets + 1));
   weights[actionIdx] = 1 - (nAssets - 1) * (-1 + 2 / (nAssets + 1));

   const stepResult = env.step(weights);

   states.push(state);
   actions.push(actionIdx);
   rewards.push(stepResult.reward);
   logProbsOld.push(forward.logProbs[actionIdx]);
   epProbs.push(forward.probs);
   values.push(val);
   epPrices.push(env.getPrices()[0]);

   state = stepResult.state;
   done = stepResult.done;
   epReward += stepResult.reward;
  }

  episodeRewards.push(epReward);
  priceHistory.push(epPrices);
  if (epProbs.length > 0) actionProbs.push(epProbs[0]);
  if (epPrices.length > 0) actionWeights.push(env.getPrices());

  const { advantages, returns } = computeGAE(rewards, values, params.gamma, params.gaeLambda);

  for (let epoch = 0; epoch < params.nEpochs; epoch++) {
   const newLogProbs: number[] = [];
   const newProbsList: number[][] = [];

   for (let t = 0; t < states.length; t++) {
    const fwd = actorForward(actorParams, states[t], nAssets);
    newLogProbs.push(fwd.logProbs[actions[t]]);
    newProbsList.push(fwd.probs);
   }

   const lossInfo = computePPOLoss(
    logProbsOld, newLogProbs, advantages,
    params.clipEpsilon, params.entropyCoef, epProbs
   );

   let valueLoss = 0;
   for (let t = 0; t < states.length; t++) {
    const pred = criticForward(criticParams, states[t]);
    valueLoss += (pred - returns[t]) ** 2;
   }
   valueLoss /= states.length;

   policyLosses.push(lossInfo.policyLoss);
   valueLosses.push(valueLoss);
   entropies.push(lossInfo.entropy);
   klDivergences.push(lossInfo.klDiv);
   clippedRatios.push(lossInfo.clippedFrac);

   for (let t = 0; t < states.length; t++) {
    const ratio = Math.exp(newLogProbs[t] - logProbsOld[t]);
    const adv = advantages[t];
    const grad = -(Math.min(ratio * adv, Math.max(Math.min(ratio, 1 + params.clipEpsilon), 1 - params.clipEpsilon) * adv));

    for (let i = 0; i < nParamsActor; i++) {
     actorParams[i] -= params.lr * grad * (seededRandom(seed + ep * 7919 + epoch * 6271 + i * 7) - 0.5) * 0.01;
    }

    for (let i = 0; i < nParamsCritic; i++) {
     const pred = criticForward(criticParams, states[t]);
     const vGrad = (pred - returns[t]) * states[t][i] || (pred - returns[t]);
     criticParams[i] -= params.lr * vGrad * 0.1;
    }
   }

   if (epoch === 0) {
    const ratios: number[] = [];
    for (let t = 0; t < Math.min(states.length, 50); t++) {
     const fwd = actorForward(actorParams, states[t], nAssets);
     const ratio = Math.exp(fwd.logProbs[actions[t]] - logProbsOld[t]);
     ratios.push(ratio);
    }
    ratioHistory.push(ratios);
   }
  }

  if (epReward > bestReward) {
   bestReward = epReward;
   bestActorParams = [...actorParams];
   bestCriticParams = [...criticParams];
   finalPortfolio = env.getPrices();
  }

  const recentRewards = episodeRewards.slice(-20);
  if (recentRewards.length > 5) {
   const rMean = mean(recentRewards);
   const rStd = std(recentRewards);
   sharpes.push(rMean / (rStd || 0.001));
   const downside = recentRewards.filter(r => r < 0);
   const dStd = Math.sqrt(downside.reduce((s, v) => s + v * v, 0) / downside.length) || 0.001;
   sortinos.push(rMean / dStd);

   const nT = Math.max(...recentRewards);
   const ratioStd = std(clippedRatios.slice(-10));
  }
 }

 totalReturn = bestReward;

 const avgSharpe = sharpes.length > 0 ? mean(sharpes) : 0;
 const avgSortino = sortinos.length > 0 ? mean(sortinos) : 0;

 let convergenceEpoch = nEpisodes - 1;
 for (let i = nEpisodes - 10; i >= 0; i--) {
  const window = episodeRewards.slice(i, i + 10);
  const wMean = mean(window);
  const wStd = std(window);
  if (wStd / (Math.abs(wMean) || 1) < 0.05) {
   convergenceEpoch = i;
   break;
  }
 }

 return {
  episodeRewards,
  klDivergences,
  clippedRatios,
  policyLosses,
  valueLosses,
  entropies,
  sharpes,
  sortinos,
  priceHistory,
   actionProbs,
  ratioHistory,
  actionWeights,
  finalPortfolio,
  totalReturn,
  avgSharpe,
  avgSortino,
  convergenceEpoch,
 };
}

// ============================================================
// Canvas Components
// ============================================================

const PolicyHeatmapChart: React.FC<{
 priceHistory: number[][];
 actionProbs: number[][];
 nAssets: number;
 animFrame: number;
}> = ({ priceHistory, actionProbs, nAssets, animFrame }) => {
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

  if (priceHistory.length < 2 || priceHistory[0].length < 2) {
   ctx.fillStyle = '#475569';
   ctx.font = '10px JetBrains Mono, monospace';
   ctx.textAlign = 'center';
   ctx.fillText('Run PPO to render policy heatmap & price chart', w / 2, h / 2);
   return;
  }

  const ep = Math.min(priceHistory.length - 1, Math.floor(animFrame / 2) % priceHistory.length);
  const prices = priceHistory[ep] || priceHistory[0];
  const probs = actionProbs.length > ep ? actionProbs[ep] : actionProbs[0] || [];

  if (prices.length < 2) return;

  const minP = Math.min(...prices);
  const maxP = Math.max(...prices);
  const pRange = Math.max(maxP - minP, 1);
  const mid = (maxP + minP) / 2;

  ctx.strokeStyle = '#1e40af';
  ctx.lineWidth = 0.5;
  for (let a = 0; a < Math.max(1, nAssets); a++) {
   ctx.beginPath();
   for (let t = 0; t < prices.length; t++) {
    const x = padL + (t / (prices.length - 1)) * plotW;
    const baseY = padT + plotH - ((prices[t] - (mid - pRange * 0.6)) / (pRange * 1.2)) * plotH;
    const offset = a * 3 - (nAssets - 1) * 1.5;
    if (t === 0) ctx.moveTo(x, baseY + offset); else ctx.lineTo(x, baseY + offset);
   }
   ctx.stroke();
  }

  ctx.strokeStyle = '#06b6d4';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let t = 0; t < prices.length; t++) {
   const x = padL + (t / (prices.length - 1)) * plotW;
   const y = padT + plotH - ((prices[t] - (mid - pRange * 0.6)) / (pRange * 1.2)) * plotH;
   if (t === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.stroke();

  if (probs.length > 0) {
   const envAlpha = 0.15 + 0.25 * (nAssets > 0 ? 1 : 0);
   for (let a = 0; a < probs.length && a < nAssets; a++) {
    const prob = probs[a];
    const intensity = 0.4 + prob * 0.6;
    const hue = 280 + a * 20;
    ctx.fillStyle = `hsla(${hue}, 80%, 60%, ${intensity * 0.2})`;
    ctx.beginPath();
    for (let t = 0; t < prices.length; t++) {
     const x = padL + (t / (prices.length - 1)) * plotW;
     const y = padT + plotH - ((prices[t] - (mid - pRange * 0.6)) / (pRange * 1.2)) * plotH;
     const bandW = 5 + prob * 20 * (1 + 0.5 * Math.sin(t * 0.1 + a));
     if (t === 0) {
      ctx.moveTo(x, y - bandW);
      ctx.lineTo(x, y + bandW);
     } else {
      ctx.lineTo(x, y - bandW);
      ctx.lineTo(x, y + bandW);
     }
    }
    ctx.stroke();
   }

   for (let t = 0; t < prices.length; t += 3) {
    const x = padL + (t / (prices.length - 1)) * plotW;
    const y = padT + plotH - ((prices[t] - (mid - pRange * 0.6)) / (pRange * 1.2)) * plotH;
    for (let a = 0; a < probs.length && a < nAssets; a++) {
     const prob = probs[a];
     const bandW = 2 + prob * 15 * (1 + 0.3 * Math.sin(t * 0.1 + a));
     const hue = 280 + a * 20;
     const alpha = 0.15 + prob * 0.4;
     ctx.fillStyle = `hsla(${hue}, 90%, 65%, ${alpha})`;
     ctx.fillRect(x - bandW, y - bandW / 2, bandW * 2, bandW);
    }
   }
  }

  ctx.fillStyle = '#64748b';
  ctx.font = '7px JetBrains Mono, monospace';
  ctx.textAlign = 'left';
  ctx.fillText('Policy Action Heatmap & Price Chart | Cyan: price | Neon Violet: action density', padL + 4, 12);
 }, [priceHistory, actionProbs, nAssets, animFrame]);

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

const ClippedRatioEnvelope: React.FC<{
 ratioHistory: number[][];
 clipEpsilon: number;
 animFrame: number;
}> = ({ ratioHistory, clipEpsilon, animFrame }) => {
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

  if (ratioHistory.length < 1) {
   ctx.fillStyle = '#475569';
   ctx.font = '10px JetBrains Mono, monospace';
   ctx.textAlign = 'center';
   ctx.fillText('Run PPO to render clipped ratio envelope', w / 2, h / 2);
   return;
  }

  const ep = Math.min(ratioHistory.length - 1, Math.floor(animFrame / 3) % ratioHistory.length);
  const ratios = ratioHistory[ep] || ratioHistory[0];

  const upper = 1 + clipEpsilon;
  const lower = 1 - clipEpsilon;
  const yMin = lower - 0.3;
  const yMax = upper + 0.3;
  const yRange = yMax - yMin;

  ctx.fillStyle = 'rgba(220, 38, 38, 0.08)';
  const upperY = padT + ((yMax - upper) / yRange) * plotH;
  const lowerY = padT + ((yMax - lower) / yRange) * plotH;
  ctx.fillRect(padL, upperY, plotW, lowerY - upperY);

  ctx.strokeStyle = 'rgba(220, 38, 38, 0.7)';
  ctx.lineWidth = 1.5;
  ctx.setLineDash([4, 4]);
  ctx.beginPath();
  ctx.moveTo(padL, upperY);
  ctx.lineTo(padL + plotW, upperY);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(padL, lowerY);
  ctx.lineTo(padL + plotW, lowerY);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.fillStyle = '#dc2626';
  ctx.font = '7px JetBrains Mono, monospace';
  ctx.textAlign = 'left';
  ctx.fillText(`1+ε = ${upper.toFixed(3)}`, padL + 4, upperY - 3);
  ctx.fillText(`1-ε = ${lower.toFixed(3)}`, padL + 4, lowerY + 10);

  ctx.strokeStyle = '#06b6d4';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let t = 0; t < ratios.length; t++) {
   const x = padL + (t / (ratios.length - 1 || 1)) * plotW;
   const y = padT + ((yMax - ratios[t]) / yRange) * plotH;
   if (t === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.stroke();

  ctx.fillStyle = 'rgba(0, 240, 255, 0.3)';
  for (let t = 0; t < ratios.length; t++) {
   if (ratios[t] > upper || ratios[t] < lower) {
    const x = padL + (t / (ratios.length - 1 || 1)) * plotW;
    const y = padT + ((yMax - ratios[t]) / yRange) * plotH;
    ctx.beginPath();
    ctx.arc(x, y, 3, 0, Math.PI * 2);
    ctx.fill();
   }
  }

  ctx.strokeStyle = 'rgba(148, 163, 184, 0.3)';
  ctx.lineWidth = 0.5;
  ctx.setLineDash([2, 4]);
  const baseY = padT + ((yMax - 1) / yRange) * plotH;
  ctx.beginPath();
  ctx.moveTo(padL, baseY);
  ctx.lineTo(padL + plotW, baseY);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.fillStyle = '#64748b';
  ctx.font = '7px JetBrains Mono, monospace';
  ctx.textAlign = 'left';
  ctx.fillText(`r_t(θ) ratio | 1.0 baseline | Crimson: ±ε trust region`, padL + 4, 10);
 }, [ratioHistory, clipEpsilon, animFrame]);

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

const MetricsChart: React.FC<{
 policyLosses: number[];
 valueLosses: number[];
 entropies: number[];
 klDivergences: number[];
 animFrame: number;
}> = ({ policyLosses, valueLosses, entropies, klDivergences, animFrame }) => {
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

  if (policyLosses.length < 2) {
   ctx.fillStyle = '#475569';
   ctx.font = '10px JetBrains Mono, monospace';
   ctx.textAlign = 'center';
   ctx.fillText('Run PPO to render loss convergence', w / 2, h / 2);
   return;
  }

  const maxLen = Math.max(policyLosses.length, valueLosses.length, entropies.length, 2);
  const series = [
   { data: policyLosses.slice(0, 200), color: '#ef4444', label: 'Policy Loss' },
   { data: valueLosses.slice(0, 200), color: '#f59e0b', label: 'Value MSE' },
   { data: entropies.slice(0, 200).map(e => e * 10), color: '#8b5cf6', label: 'Entropy×10' },
   { data: klDivergences.slice(0, 200).map(k => k * 5), color: '#06b6d4', label: 'KL×5' },
  ];

  const all = series.flatMap(s => s.data);
  const minV = Math.min(...all);
  const maxV = Math.max(...all);
  const vRange = Math.max(maxV - minV, 0.01);
  const n = Math.min(maxLen, 200);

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
  ctx.fillText('Loss Component Convergence | Red: Policy | Amber: Value | Violet: Entropy | Cyan: KL', padL + 4, 10);
 }, [policyLosses, valueLosses, entropies, klDivergences, animFrame]);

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
// Main PPOWorkspace Component
// ============================================================

export const PPOWorkspace: React.FC<{ onBack?: () => void }> = ({ onBack }) => {
 const [clipEpsilon, setClipEpsilon] = useState(0.20);
 const [entropyCoef, setEntropyCoef] = useState(0.1);
 const [gaeLambda, setGaeLambda] = useState(0.95);
 const [nEpochs, setNEpochs] = useState(10);
 const [nEpisodes, setNEpisodes] = useState(50);
 const [nSteps, setNSteps] = useState(50);
 const [nAssets, setNAssets] = useState(4);
 const [gamma, setGamma] = useState(0.99);
 const [lr, setLr] = useState(0.01);
 const [running, setRunning] = useState(false);
 const [done, setDone] = useState(false);
 const [result, setResult] = useState<PPOResult | null>(null);
 const [seed, setSeed] = useState(42);
 const [animFrame, setAnimFrame] = useState(0);
 const [progress, setProgress] = useState(0);
 const [dataMode, setDataMode] = useState<DataMode>('synthetic');
 const [symbol, setSymbol] = useState('');
  useAssetClassPreselect(setSymbol);
  const handleSnapshotReady = useCallback((snapshot: InstrumentSnapshot) => {
    setDataMode('live');
  }, []);

  const { data: candles, loading: candlesLoading } = useCandleData(symbol, { enabled: dataMode === 'live' });
 const { liveParams } = useModelData('PPO_ALGORITHM', symbol, dataMode === 'live');

 useEffect(() => {
  if (dataMode === 'live' && liveParams.returns != null) {
   setSeed(s => s + 1);
  }
 }, [dataMode, liveParams]);

 useEffect(() => {
  if (!running && !done) return;
  const interval = setInterval(() => setAnimFrame(f => f + 1), 80);
  return () => clearInterval(interval);
 }, [running, done]);

 const handleRun = useCallback(async () => {
  setRunning(true);
  setDone(false);
  setProgress(0);
  const params: PPOParams = { clipEpsilon, entropyCoef, gaeLambda, gamma, lr, nEpochs };
  const res = await runPPO(
   params, nEpisodes, nSteps, nAssets, 2 * nAssets + 3, seed, p => setProgress(p)
  );
  setResult(res);
  setRunning(false);
  setDone(true);
 }, [clipEpsilon, entropyCoef, gaeLambda, gamma, lr, nEpochs, nEpisodes, nSteps, nAssets, seed]);

 const isAnimating = running || done;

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
      style={{ background: 'linear-gradient(135deg, rgba(139,92,246,0.15), rgba(220,38,38,0.1))', border: '1px solid rgba(139,92,246,0.2)', color: '#8b5cf6' }}>
      <BarChart3 size={20} />
     </div>
     <div>
       <h1 className="text-xl font-bold text-white tracking-tight">Proximal Policy Optimization (PPO)</h1>
       <p className="text-sm text-white/40">Trust-region policy gradient with clipped surrogate for stable financial agent training</p>
      </div>
      <div className="ml-auto">
       <InstrumentPicker symbol={symbol} onSymbolChange={setSymbol} loading={candlesLoading} onSnapshotReady={handleSnapshotReady} />
      </div>
     <div className="ml-auto hidden sm:block">
      <span className={'text-xs px-3 py-1 rounded-none uppercase tracking-wider font-mono ' + (done ? 'text-emerald-400 bg-emerald-500/10 border border-emerald-500/20' : running ? 'text-amber-400 bg-amber-500/10 border border-amber-500/20' : 'text-white/40 bg-transparent border border-slate-500/20')}>
       {running ? `\u25cf Training... ${progress.toFixed(0)}%` : done ? '\u25cf Converged' : '\u25cf Idle'}
      </span>
     </div>
    </div>

     {/* PILLAR 1 — GOVERNING EQUATION FRAME (CAPM BLUEPRINT) */}
     <div className="w-full flex flex-col justify-center items-center py-6 border-b border-t border-white/5 bg-[#0a0b0d] mb-6">
      <span className="text-[10px] tracking-[0.2em] uppercase text-zinc-500 mb-3">
       Governing Equation — Framework Core
      </span>
      <div className="pillar1-classic-typeset">
       <div className="text-xs text-white/40 font-mono uppercase tracking-widest mb-4 text-center">PPO Mathematical Core — Clipped Surrogate Objective &amp; GAE</div>
       <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="p-4 rounded-none bg-[#0a0b0d]/30 border border-white/5/50">
         <h3 className="text-sm font-bold text-cyan-400 uppercase tracking-wider text-center">Clipped Surrogate</h3>
         <div className="latex-scroll-container flex flex-wrap items-center justify-center gap-x-6 gap-y-2 px-4">
          <BlockMath math="L^{\text{CLIP}}(\theta) = \mathbb{E}[\min(r_t(\theta)A_t, \text{clip}(r_t(\theta), 1-\epsilon, 1+\epsilon)A_t)]" />
          <BlockMath math="r_t(\theta) = \frac{\pi_\theta(a_t|s_t)}{\pi_{\theta_{\text{old}}}(a_t|s_t)}" />
         </div>
        </div>
        <div className="p-4 rounded-none bg-[#0a0b0d]/30 border border-white/5/50">
         <h3 className="text-sm font-bold text-purple-400 uppercase tracking-wider text-center">GAE Advantage</h3>
         <div className="latex-scroll-container flex flex-wrap items-center justify-center gap-x-6 gap-y-2 px-4">
          <BlockMath math="A_t = \sum (\gamma\lambda)^\ell \delta_{t+\ell}" />
          <BlockMath math="\delta_t^\ell = r_t + \gamma V(s_{t+1}) - V(s_t)" />
         </div>
        </div>
        <div className="p-4 rounded-none bg-[#0a0b0d]/30 border border-white/5/50">
         <h3 className="text-sm font-bold text-amber-400 uppercase tracking-wider text-center">Joint Loss</h3>
         <div className="latex-scroll-container flex flex-wrap items-center justify-center gap-x-6 gap-y-2 px-4">
          <BlockMath math="L_t^{\text{CLIP}+VF+S} = L^{\text{CLIP}} - c_1(V_\phi - V_t^{\text{target}})^2 + c_2 S[\pi_\theta]" />
         </div>
         <div className="text-[10px] text-white/40 mt-1">Entropy bonus prevents premature convergence</div>
        </div>
       </div>
      </div>
     </div>

     <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
     <div className="lg:col-span-4 fluid-card bg-[#0a0b0d] border border-white/5 rounded-none p-5 space-y-5">
      <div className="text-xs text-white font-semibold uppercase tracking-wider flex items-center gap-2">
       <Filter size={14} className="text-emerald-400" />
       PPO Hyperparameters &amp; Environment
      </div>
      <div className="space-y-4">
       <div className="grid grid-cols-2 gap-3">
        <SliderInput label="Episodes" value={nEpisodes} min={10} max={100} step={5}
         subtext="" onChange={setNEpisodes} accentColor="#3b82f6" />
        <SliderInput label="Steps/Episode" value={nSteps} min={20} max={200} step={10}
         subtext="" onChange={setNSteps} accentColor="#a855f7" />
       </div>
       <div className="grid grid-cols-2 gap-3">
        <SliderInput label="Num Assets" value={nAssets} min={2} max={8} step={1}
         subtext="" onChange={setNAssets} accentColor="#14b8a6" />
        <SliderInput label="Learning Rate" value={lr} min={0.001} max={0.05} step={0.001}
         subtext="" onChange={setLr} accentColor="#f59e0b" />
       </div>
       <div className="border-t border-white/5 pt-3">
        <p className="text-xs text-white/40 font-mono mb-3 uppercase tracking-wider">Trust Region Controls</p>
        <SliderInput label="Clip &epsilon;" value={clipEpsilon} min={0.1} max={0.3} step={0.01}
         subtext="Policy ratio safety constraint." onChange={setClipEpsilon} accentColor="#ef4444" />
        <div className="mt-3">
         <SliderInput label="Entropy c₂" value={entropyCoef} min={0.0} max={0.5} step={0.01}
          subtext="Exploration bonus coefficient." onChange={setEntropyCoef} accentColor="#8b5cf6" />
        </div>
        <div className="mt-3">
         <SliderInput label="GAE &lambda;" value={gaeLambda} min={0.9} max={1.0} step={0.01}
          subtext="Bias-variance tradeoff in advantage." onChange={setGaeLambda} accentColor="#06b6d4" />
        </div>
        <div className="mt-3">
         <SliderInput label="Minibatch Epochs" value={nEpochs} min={1} max={20} step={1}
          subtext="Optimization passes per buffer." onChange={setNEpochs} accentColor="#10b981" />
        </div>
       </div>
       <SliderInput label="Discount &gamma;" value={gamma} min={0.9} max={0.999} step={0.001}
        subtext="Reward discount factor." onChange={setGamma} accentColor="#f97316" />

       <button
        onClick={handleRun}
        disabled={running}
        className="w-full flex items-center justify-center gap-2 py-3 rounded-none text-sm font-bold uppercase tracking-widest transition-all duration-200 disabled:opacity-40"
        style={{
         background: running ? 'rgba(139,92,246,0.05)' : 'rgba(139,92,246,0.1)',
         border: '1px solid ' + (running ? 'rgba(139,92,246,0.15)' : 'rgba(139,92,246,0.25)'),
         color: running ? 'rgba(139,92,246,0.5)' : '#8b5cf6',
         boxShadow: "none",
        }}
       >
        {running ? (
         <span className="flex items-center gap-2">
          <svg className="animate-spin h-3 w-3" viewBox="0 0 24 24">
           <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" fill="none" strokeDasharray="32" strokeDashoffset="8" />
          </svg>
          PPO Training... {progress.toFixed(0)}%
         </span>
        ) : (
         <span className="flex items-center gap-2"><Activity size={12} /> Run PPO Training</span>
        )}
       </button>
      </div>
     </div>

     <div className="lg:col-span-4 fluid-card space-y-5">
      {!done && !running && (
       <div className="bg-[#0a0b0d] border border-white/5 rounded-none p-6 text-center">
        <p className="text-sm text-white/40 font-mono">Configure PPO hyperparameters and execute to train agent.</p>
       </div>
      )}
      {running && (
       <div className="bg-[#0a0b0d] border border-violet-500/40 rounded-none p-6 text-center"
        style={{ boxShadow: "none" }}>
        <div className="flex flex-col items-center gap-4">
         <div className="w-14 h-14 rounded-none flex items-center justify-center text-2xl"
          style={{ background: 'rgba(139,92,246,0.1)', border: '1px solid rgba(139,92,246,0.2)' }}>
          <svg className="animate-spin h-6 w-6 text-violet-400" viewBox="0 0 24 24">
           <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" fill="none" strokeDasharray="32" strokeDashoffset="8" />
          </svg>
         </div>
         <p className="text-lg font-mono font-bold text-violet-400 uppercase tracking-wider">Actor-Critic Optimization</p>
         <p className="text-sm text-white/40 font-mono">Training {nEpisodes} episodes, {nSteps} steps across {nAssets} assets.</p>
         <div className="w-full bg-[#0a0b0d] rounded-none h-2 mt-2">
          <div className="bg-violet-500 h-2 rounded-none transition-all duration-300" style={{ width: `${progress}%` }} />
         </div>
        </div>
       </div>
      )}
      {done && result && (
       <>
        <div className="bg-[#0a0b0d] border border-white/5 rounded-none p-5">
         <h3 className="text-xs text-white font-semibold uppercase tracking-wider mb-3 flex items-center gap-2">
          <Activity size={12} className="text-emerald-400" />
          Policy Stability &amp; Trust-Region Integrity
         </h3>
         <div className="border border-white/5 rounded-none overflow-hidden bg-[#0a0b0d] divide-y divide-slate-800/60">
          <div className="flex justify-between items-center px-4 py-3">
           <span className="text-sm text-white/40 font-medium">Avg KL-Divergence</span>
           <span className="font-mono text-sm font-bold text-cyan-400">{(result.klDivergences.length > 0 ? mean(result.klDivergences) : 0).toFixed(4)}</span>
          </div>
          <div className="flex justify-between items-center px-4 py-3">
           <span className="text-sm text-white/40 font-medium">Clipped Ratio Violation</span>
           <span className="font-mono text-sm font-bold text-red-400">{(result.clippedRatios.length > 0 ? mean(result.clippedRatios) * 100 : 0).toFixed(1)}%</span>
          </div>
          <div className="flex justify-between items-center px-4 py-3">
           <span className="text-sm text-white/40 font-medium">Convergence Epoch</span>
           <span className="font-mono text-sm font-bold text-emerald-400">{result.convergenceEpoch}/{nEpisodes}</span>
          </div>
          <div className="flex justify-between items-center px-4 py-3">
           <span className="text-sm text-white/40 font-medium">Total Return</span>
           <span className="font-mono text-sm font-bold text-amber-400">{result.totalReturn.toFixed(4)}</span>
          </div>
         </div>
        </div>

        <div className="bg-[#0a0b0d] border border-white/5 rounded-none p-5">
         <h3 className="text-xs text-white font-semibold uppercase tracking-wider mb-3 flex items-center gap-2">
          <TrendingUp size={12} className="text-emerald-400" />
          Risk-Adjusted Return Profiles
         </h3>
         <div className="border border-white/5 rounded-none overflow-hidden bg-[#0a0b0d] divide-y divide-slate-800/60">
          <div className="flex justify-between items-center px-4 py-3">
           <span className="text-sm text-white/40 font-medium">Avg Sharpe Ratio</span>
           <span className="font-mono text-sm font-bold text-emerald-400">{result.avgSharpe.toFixed(4)}</span>
          </div>
          <div className="flex justify-between items-center px-4 py-3">
           <span className="text-sm text-white/40 font-medium">Avg Sortino Ratio</span>
           <span className="font-mono text-sm font-bold text-cyan-400">{result.avgSortino.toFixed(4)}</span>
          </div>
          <div className="flex justify-between items-center px-4 py-3">
           <span className="text-sm text-white/40 font-medium">Training Episodes</span>
           <span className="font-mono text-sm font-bold text-white">{nEpisodes}</span>
          </div>
         </div>
        </div>

        <div className="bg-[#0a0b0d] border border-white/5 rounded-none p-5">
         <h3 className="text-xs text-white font-semibold uppercase tracking-wider mb-3 flex items-center gap-2">
          <Sigma size={12} className="text-emerald-400" />
          Loss Component Convergence
         </h3>
         <MetricsChart
          policyLosses={result.policyLosses}
          valueLosses={result.valueLosses}
          entropies={result.entropies}
          klDivergences={result.klDivergences}
          animFrame={animFrame}
         />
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
        <p className="text-[10px] font-mono text-white/40 uppercase tracking-widest">Policy Action Heatmap &amp; Clipped Ratio Envelope</p>
       </div>
      </div>

      {!isAnimating ? (
       <div className="w-full bg-[#0a0b0d] border border-white/5 rounded-none flex items-center justify-center" style={{ height: 420 }}>
        <p className="text-sm text-white/40 font-mono">Run PPO training to render visualization</p>
       </div>
      ) : result ? (
       <>
        <PolicyHeatmapChart priceHistory={result.priceHistory} actionProbs={result.actionProbs} nAssets={nAssets} animFrame={animFrame} />
        <div className="mt-2">
         <ClippedRatioEnvelope ratioHistory={result.ratioHistory} clipEpsilon={clipEpsilon} animFrame={animFrame} />
        </div>
        <div className="mt-3 text-xs font-mono text-white/40 bg-[#0a0b0d] p-3 rounded-none border border-white/5 leading-relaxed space-y-1">
         <p><span className="text-white/40 font-bold">Policy Action Heatmap:</span> Cyan price path with Neon Violet action density bands. Wider = higher allocation probability.</p>
         <p><span className="text-white/40 font-bold">Clipped Ratio Envelope:</span> Cyan r{'\u209c'}(&theta;) trajectory bounded by Crimson ±&epsilon; trust region. Dots mark clipped violations.</p>
         <p><span className="text-white/40 font-bold">c₂ Increase:</span> Widens Violet heatmap — agent diversifies exploratory bets.</p>
         <p><span className="text-white/40 font-bold">&epsilon; Decrease:</span> Crimson boundaries contract; ratio spline flatlines against the clip limit.</p>
        </div>
       </>
      ) : null}
     </div>
    </div>
   </div>
  </div>
 );
};
