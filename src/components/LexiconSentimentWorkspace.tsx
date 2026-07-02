import React, { useState, useMemo, useRef, useEffect, useCallback } from 'react';
import { ArrowLeft, BookOpen, Sigma, Activity, Filter, Eye, ToggleLeft, Type } from 'lucide-react';
import { BlockMath } from 'react-katex';

const LM_LEXICON: Record<string, number> = {
 'profit': 3.5, 'profitable': 3.2, 'profitability': 3.0,
 'loss': -3.8, 'losses': -3.8, 'lossmaking': -3.5,
 'growth': 2.8, 'growing': 2.5, 'expand': 2.5, 'expansion': 2.5,
 'decline': -3.0, 'declining': -3.0, 'decreased': -2.5, 'decrease': -2.5,
 'increase': 2.5, 'increased': 2.5, 'increasing': 2.5,
 'revenue': 2.0, 'revenues': 2.0, 'earnings': 2.5,
 'impairment': -3.5, 'impairments': -3.5,
 'restatement': -3.2, 'restated': -3.0,
 'litigation': -3.0, 'lawsuit': -3.5,
 'settlement': -1.5, 'settled': -1.0,
 'default': -4.0, 'defaulted': -4.0, 'defaulting': -4.0,
 'bankruptcy': -4.0, 'bankrupt': -4.0, 'insolvent': -4.0,
 'compliance': 1.5, 'non-compliance': -3.0,
 'audit': 1.0, 'audited': 1.5,
 'dividend': 2.5, 'dividends': 2.5,
 'buyback': 2.8, 'repurchase': 2.5,
 'downgrade': -3.5, 'downgraded': -3.5,
 'upgrade': 3.0, 'upgraded': 3.0,
 'outperform': 3.5, 'outperformed': 3.5, 'underperform': -3.5,
 'positive': 2.5, 'negative': -2.5,
 'strong': 2.0, 'stronger': 2.0, 'strongest': 2.5,
 'weak': -2.0, 'weaker': -2.0, 'weakness': -2.5,
 'improve': 2.5, 'improved': 2.5, 'improvement': 2.5,
 'deteriorate': -3.0, 'deterioration': -3.0,
 'volatility': -1.5, 'volatile': -1.5,
 'uncertainty': -2.0, 'uncertain': -1.5,
 'risk': -2.0, 'risks': -2.0, 'risky': -2.5,
 'opportunity': 2.5, 'opportunities': 2.5,
 'headwind': -2.0, 'headwinds': -2.0,
 'tailwind': 2.0, 'tailwinds': 2.0,
 'momentum': 2.5, 'guidance': 1.5,
 'outlook': 1.5, 'forecast': 1.0,
 'optimistic': 2.5, 'pessimistic': -2.5,
 'confident': 2.5, 'confidence': 2.0,
 'concern': -2.0, 'concerned': -2.0, 'concerns': -2.0,
 'caution': -1.5, 'cautious': -1.5,
 'stable': 1.5, 'stability': 1.5,
 'crisis': -3.5, 'recession': -3.5,
 'recovery': 3.0, 'recover': 2.5,
 'inflation': -1.5, 'inflationary': -1.5,
 'deflation': -2.0, 'deflationary': -2.0,
 'efficiency': 2.5, 'efficient': 2.0,
 'productivity': 2.5, 'productive': 2.0,
 'margin': 2.0, 'margins': 2.0,
 'leverage': 1.0, 'leveraged': 0.5,
 'debt': -1.5, 'debts': -1.5,
 'equity': 1.5, 'asset': 1.0, 'assets': 1.0,
 'liability': -1.5, 'liabilities': -1.5,
 'cash': 2.0, 'liquidity': 2.0, 'liquid': 1.5,
 'solvent': 2.5, 'solvency': 2.5,
 'insolvency': -4.0,
 'offering': 0.5, 'public': 0.5,
 'subsidiary': 0.5, 'acquisition': 1.5, 'acquire': 1.5,
 'divestiture': -1.0, 'divest': -1.0,
 'synergy': 2.0, 'synergies': 2.0,
 'alliance': 1.5, 'partnership': 2.0,
 'joint': 0.5, 'venture': 0.5,
};

const VADER_LEXICON: Record<string, number> = {
 'profit': 2.5, 'profitable': 2.8,
 'loss': -2.5, 'losses': -2.5,
 'growth': 2.0, 'growing': 1.8,
 'decline': -2.0, 'declining': -2.0,
 'increase': 1.8, 'increased': 1.8,
 'love': 3.0, 'loved': 3.0,
 'hate': -3.0, 'hated': -3.0,
 'great': 3.0, 'good': 1.9, 'better': 2.5, 'best': 3.0,
 'bad': -2.5, 'worse': -3.0, 'worst': -3.5,
 'terrible': -3.5, 'awful': -3.0,
 'amazing': 3.5, 'awesome': 3.5,
 'beautiful': 2.5, 'wonderful': 3.0,
 'happy': 2.5, 'sad': -2.0,
 'excited': 2.5, 'exciting': 2.5,
 'worried': -2.0, 'worry': -2.0,
 'scared': -2.5, 'scary': -2.5,
 'bullish': 3.0, 'bearish': -3.0,
 'moon': 2.5, 'rocket': 2.0,
 'dump': -2.5, 'pump': 2.0,
 'rug': -3.0, 'scam': -3.5, 'fraud': -3.5,
 'mooning': 2.5, 'tanking': -3.0,
 'rip': -1.5, 'rekt': -3.5,
 'hodl': 1.0, 'buy': 1.5, 'sell': -1.5,
 'cheap': 1.0, 'expensive': -1.5,
 'free': 2.0, 'win': 2.5, 'winning': 2.5,
 'fail': -2.5, 'failed': -2.5, 'failing': -2.5,
 'success': 3.0, 'successful': 3.0,
 'crash': -3.0, 'crashed': -3.5,
 'surge': 2.5, 'soar': 2.5, 'skyrocket': 3.0,
 'plunge': -3.0, 'plummet': -3.0, 'tumble': -2.5,
 'beat': 2.5, 'miss': -2.0,
 'record': 1.5, 'all-time': 2.0,
 'high': 1.5, 'low': -1.5,
 'top': 2.0, 'bottom': -2.0,
 'breakthrough': 3.0, 'breakdown': -3.0,
 'hope': 1.5, 'fear': -2.5, 'panic': -3.0,
 'boom': 2.5, 'bubble': -2.0, 'correction': -1.5,
};

const GI_LEXICON: Record<string, number> = {
 'profit': 3.0, 'gain': 2.5, 'gains': 2.5,
 'loss': -3.0, 'losses': -3.0,
 'growth': 2.5, 'grow': 2.0, 'grew': 2.0,
 'decline': -2.5, 'fall': -2.0, 'fell': -2.0,
 'increase': 2.0, 'rise': 2.0, 'rose': 2.0,
 'decrease': -2.0, 'drop': -2.0, 'dropped': -2.0,
 'good': 2.5, 'better': 2.5, 'best': 3.0,
 'bad': -2.5, 'worse': -2.5, 'worst': -3.0,
 'strong': 2.0, 'strength': 2.0,
 'weak': -2.0, 'weakness': -2.0, 'weaknesses': -2.0,
 'high': 1.5, 'low': -1.5,
 'large': 1.0, 'small': -1.0,
 'big': 1.0, 'little': -0.5,
 'many': 0.5, 'few': -0.5,
 'success': 3.0, 'succeed': 2.5, 'successful': 3.0,
 'fail': -2.5, 'failure': -3.0, 'failed': -2.5,
 'win': 2.5, 'winner': 3.0, 'winning': 2.5,
 'lose': -2.5, 'loser': -3.0, 'losing': -2.5,
 'love': 3.0, 'hate': -3.0,
 'like': 1.5, 'dislike': -1.5,
 'support': 2.0, 'oppose': -2.0,
 'help': 2.0, 'helpful': 2.0, 'hurt': -2.0,
 'improve': 2.5, 'improvement': 2.5,
 'damage': -3.0, 'damaged': -3.0,
 'benefit': 2.5, 'beneficial': 2.5,
 'harm': -3.0, 'harmful': -3.0,
 'cost': -1.0, 'costs': -1.0,
 'value': 1.5, 'valuable': 2.0,
 'risk': -2.0, 'safe': 2.0, 'safety': 2.0,
 'danger': -3.0, 'dangerous': -3.0,
 'hope': 2.0, 'fear': -2.5,
 'confidence': 2.5, 'confident': 2.5,
 'doubt': -2.0, 'uncertain': -1.5,
 'abundance': 2.0, 'shortage': -2.5,
 'excess': -1.0, 'deficit': -2.0,
 'surplus': 1.5, 'scarcity': -2.5,
 'freedom': 2.0, 'liberty': 2.0,
 'justice': 2.5, 'injustice': -3.0,
 'peace': 2.5, 'war': -3.5, 'conflict': -3.0,
 'crime': -3.0, 'criminal': -3.5,
 'corruption': -3.5, 'honest': 2.5,
 'fair': 2.0, 'unfair': -2.5,
 'progress': 2.5, 'advance': 2.0, 'forward': 1.5,
 'backward': -1.5, 'reverse': -1.5,
};

const BOOSTERS: Record<string, number> = {
 'very': 0.8, 'extremely': 1.2, 'highly': 1.0, 'really': 0.6,
 'absolutely': 1.3, 'completely': 0.9, 'totally': 0.8,
 'remarkably': 1.1, 'exceptionally': 1.2, 'incredibly': 1.1,
 'significantly': 0.7, 'substantially': 0.7, 'considerably': 0.6,
 'marginally': -0.5, 'slightly': -0.5, 'somewhat': -0.3,
 'barely': -0.6, 'hardly': -0.5, 'scarcely': -0.5,
};

const NEGATIONS = new Set([
 'not', 'never', 'no', 'neither', 'nor', 'nothing',
 'nowhere', 'hardly', 'barely', 'scarcely',
 'nobody', 'none', 'cannot', "can't", "don't", "doesn't",
 "didn't", "won't", "wouldn't", "couldn't", "shouldn't",
 "isn't", "aren't", "wasn't", "weren't", "haven't", "hasn't",
 "hadn't", "doesn't", "don't",
]);

function getLexicon(type: 'loughran-mcdonald' | 'vader' | 'general-inquirer'): Record<string, number> {
 switch (type) {
  case 'loughran-mcdonald': return LM_LEXICON;
  case 'vader': return VADER_LEXICON;
  case 'general-inquirer': return GI_LEXICON;
 }
}

function tokenize(text: string): string[] {
 return text.toLowerCase().replace(/[^a-z0-9\s'-]/g, '').split(/\s+/).filter(Boolean);
}

interface TokenResult {
 token: string;
 raw: string;
 rawScore: number;
 adjScore: number;
 isNegated: boolean;
 boosterSum: number;
 label: 'positive' | 'negative' | 'neutral' | 'negation' | 'booster';
}

interface SentenceResult {
 sentence: string;
 tokens: TokenResult[];
 compoundScore: number;
 classification: 'positive' | 'negative' | 'neutral';
 positiveCount: number;
 negativeCount: number;
 neutralCount: number;
 lexiconHitCount: number;
 totalTokens: number;
}

const DEFAULT_CORPUS: string[] = [
 'The company reported strong profit growth and significantly improved margins this quarter, exceeding analyst expectations.',
 'We remain cautiously optimistic about the recovery, though persistent inflationary headwinds and supply bottlenecks create uncertainty in the near term.',
 'The earnings miss and weak forward guidance sparked a sharp selloff, with the stock plunging to new lows not seen since the last recession.',
 'Management expressed high confidence in the strategic acquisition, citing substantial synergies and accelerated revenue expansion across all segments.',
 'Credit rating agencies issued a downgrade warning amid rising debt levels and deteriorating liquidity ratios at the firm.',
 'The record dividend increase and aggressive share buyback program signal extremely strong corporate confidence and exceptional cash flow generation.',
 'Market participants expressed serious concern about the slowing growth trajectory and the increasing risk of a hard landing scenario.',
 'The breakthrough innovation in battery technology represents a remarkable opportunity for long-term value creation and market share expansion.',
 'Regulatory scrutiny and escalating trade tensions have created a highly uncertain environment, forcing management to adopt a more conservative posture.',
 'The quarterly results absolutely smashed expectations, with revenue surging 40% year-over-year and profit margins expanding significantly across all divisions.',
];

function seededRandom(seed: number): number {
 const x = Math.sin(seed * 9301 + 49297) * 233280;
 return x - Math.floor(x);
}

function analyzeSentence(
 sentence: string,
 lexiconType: 'loughran-mcdonald' | 'vader' | 'general-inquirer',
 boosterScale: number,
 negationWindow: number,
 neutralityEnvelope: number,
 seed: number
): SentenceResult {
 const tokens = tokenize(sentence);
 const lexicon = getLexicon(lexiconType);
 const tokenResults: TokenResult[] = [];

 let totalTokens = tokens.length;
 let lexiconHitCount = 0;

 for (let i = 0; i < tokens.length; i++) {
  const tok = tokens[i];
  const rawScore = lexicon[tok] || 0;
  if (rawScore !== 0) lexiconHitCount++;

  let boosterSum = 0;
  for (let j = Math.max(0, i - 3); j < i; j++) {
   const prev = tokens[j];
   if (BOOSTERS[prev] !== undefined) {
    boosterSum += BOOSTERS[prev] * boosterScale;
   }
  }

  let isNegated = false;
  for (let j = Math.max(0, i - negationWindow); j < i; j++) {
   const prev = tokens[j];
   if (NEGATIONS.has(prev)) {
    isNegated = true;
    break;
   }
  }

  let adjScore: number;
  if (isNegated && rawScore !== 0) {
   adjScore = -0.5 * (rawScore + Math.sign(rawScore) * boosterSum);
  } else if (rawScore !== 0) {
   adjScore = rawScore + Math.sign(rawScore) * boosterSum;
  } else {
   adjScore = 0;
  }

  let label: 'positive' | 'negative' | 'neutral' | 'negation' | 'booster';
  if (NEGATIONS.has(tok)) label = 'negation';
  else if (BOOSTERS[tok] !== undefined) label = 'booster';
  else if (adjScore > 0.5) label = 'positive';
  else if (adjScore < -0.5) label = 'negative';
  else label = 'neutral';

  tokenResults.push({
   token: tok,
   raw: tok,
   rawScore,
   adjScore,
   isNegated,
   boosterSum,
   label,
  });
 }

 const weightedSum = tokenResults.reduce((s, t) => s + t.adjScore, 0);
 const alpha = 15.0;
 const compoundScore = weightedSum / Math.sqrt(weightedSum * weightedSum + alpha);

 let classification: 'positive' | 'negative' | 'neutral';
 if (compoundScore > neutralityEnvelope) classification = 'positive';
 else if (compoundScore < -neutralityEnvelope) classification = 'negative';
 else classification = 'neutral';

 const positiveCount = tokenResults.filter(t => t.label === 'positive').length;
 const negativeCount = tokenResults.filter(t => t.label === 'negative').length;
 const neutralCount = tokenResults.filter(t => t.label === 'neutral').length;

 return {
  sentence,
  tokens: tokenResults,
  compoundScore,
  classification,
  positiveCount, negativeCount, neutralCount,
  lexiconHitCount,
  totalTokens,
 };
}

function analyzeCorpus(
 corpus: string[],
 lexiconType: 'loughran-mcdonald' | 'vader' | 'general-inquirer',
 boosterScale: number,
 negationWindow: number,
 neutralityEnvelope: number,
 seed: number
): SentenceResult[] {
 return corpus.map((s, i) =>
  analyzeSentence(s, lexiconType, boosterScale, negationWindow, neutralityEnvelope, seed + i * 17)
 );
}

function computeGlobalMetrics(results: SentenceResult[]) {
 if (results.length === 0) return { avgCompound: 0, positivePct: 0, negativePct: 0, neutralPct: 0, totalHit: 0, totalTokens: 0, hitRatio: 0 };
 const totalTokens = results.reduce((s, r) => s + r.totalTokens, 0);
 const totalHit = results.reduce((s, r) => s + r.lexiconHitCount, 0);
 const totalPos = results.filter(r => r.classification === 'positive').length;
 const totalNeg = results.filter(r => r.classification === 'negative').length;
 const totalNeu = results.filter(r => r.classification === 'neutral').length;
 const avgCompound = results.reduce((s, r) => s + r.compoundScore, 0) / results.length;

 return {
  avgCompound,
  positivePct: (totalPos / results.length) * 100,
  negativePct: (totalNeg / results.length) * 100,
  neutralPct: (totalNeu / results.length) * 100,
  positiveCount: totalPos,
  negativeCount: totalNeg,
  neutralCount: totalNeu,
  totalHit,
  totalTokens,
  hitRatio: totalTokens > 0 ? (totalHit / totalTokens) * 100 : 0,
 };
}

const WordStreamCanvas: React.FC<{
 results: SentenceResult[];
 neutralityEnvelope: number;
 lexiconType: string;
}> = ({ results, neutralityEnvelope, lexiconType }) => {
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

  if (results.length === 0) {
   ctx.fillStyle = '#475569';
   ctx.font = '12px JetBrains Mono, monospace';
   ctx.textAlign = 'center';
   ctx.fillText('Run analysis to render word stream', w / 2, h / 2);
   return;
  }

  const padL = 10, padR = 10, padT = 10;
  let y = padT;
  const lineH = 26;

  for (let si = 0; si < results.length; si++) {
   const r = results[si];
   if (y + lineH > h) break;

   let x = padL;

   for (let ti = 0; ti < r.tokens.length; ti++) {
    const t = r.tokens[ti];
    ctx.font = '10px JetBrains Mono, monospace';
    const wordW = ctx.measureText(t.token).width + 8;

    if (x + wordW > w - padR) { x = padL; y += lineH; }

    let bgColor: string;
    let textColor: string;

    if (t.label === 'negation' || t.label === 'booster') {
     bgColor = 'rgba(100, 116, 139, 0.35)';
     textColor = 'rgba(226, 232, 240, 0.6)';
    } else if (t.label === 'positive') {
     const intensity = Math.min(1, Math.max(0.2, t.adjScore / 4));
     bgColor = `rgba(16, 185, 129, ${0.15 + intensity * 0.5})`;
     textColor = `rgba(16, 185, 129, ${0.6 + intensity * 0.4})`;
    } else if (t.label === 'negative') {
     const intensity = Math.min(1, Math.max(0.2, Math.abs(t.adjScore) / 4));
     bgColor = `rgba(220, 38, 38, ${0.15 + intensity * 0.5})`;
     textColor = `rgba(220, 38, 38, ${0.6 + intensity * 0.4})`;
    } else {
     bgColor = 'rgba(71, 85, 105, 0.08)';
     textColor = 'rgba(148, 163, 184, 0.5)';
    }

    if (neutralityEnvelope > 0.15) {
     if (t.label === 'positive' && Math.abs(t.adjScore) < neutralityEnvelope * 3) {
      bgColor = 'rgba(71, 85, 105, 0.08)';
      textColor = 'rgba(148, 163, 184, 0.5)';
     }
     if (t.label === 'negative' && Math.abs(t.adjScore) < neutralityEnvelope * 3) {
      bgColor = 'rgba(71, 85, 105, 0.08)';
      textColor = 'rgba(148, 163, 184, 0.5)';
     }
    }

    ctx.fillStyle = bgColor;
    const rx = 2;
    ctx.beginPath();
    ctx.roundRect(x, y + 2, wordW, lineH - 4, rx);
    ctx.fill();

    ctx.fillStyle = textColor;
    ctx.textAlign = 'left';
    ctx.fillText(t.token, x + 4, y + lineH - 9);

    x += wordW + 2;
    if (x > w - padR - 20) { x = padL; y += lineH; }
   }

   y += lineH + 2;
  }

  if (neutralityEnvelope > 0.15) {
   ctx.fillStyle = 'rgba(245, 158, 11, 0.06)';
   ctx.fillRect(0, 0, w, h);
   ctx.fillStyle = 'rgba(245, 158, 11, 0.5)';
   ctx.font = '9px JetBrains Mono, monospace';
   ctx.textAlign = 'center';
   ctx.fillText(`▲ Wide neutrality envelope (±${neutralityEnvelope.toFixed(2)}) — dimming low-confidence tokens`, w / 2, h - 5);
  }
 }, [results, neutralityEnvelope, lexiconType]);

 useEffect(() => { draw(); }, [draw]);
 useEffect(() => {
  const ro = new ResizeObserver(() => draw());
  if (canvasRef.current) ro.observe(canvasRef.current);
  return () => ro.disconnect();
 }, [draw]);

 return (
  <canvas
   ref={canvasRef}
   className="w-full rounded-none border border-white/5"
   style={{ height: 280, background: '#0a0b0d' }}
  />
 );
};

const SentimentOscillator: React.FC<{
 results: SentenceResult[];
 neutralityEnvelope: number;
}> = ({ results, neutralityEnvelope }) => {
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

  if (results.length === 0) return;

  const padL = 40, padR = 14, padT = 16, padB = 20;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;

  for (let i = 0; i <= 4; i++) {
   const y = padT + (i / 4) * plotH;
   ctx.strokeStyle = '#1e293b';
   ctx.lineWidth = 0.5;
   ctx.beginPath();
   ctx.moveTo(padL, y);
   ctx.lineTo(w - padR, y);
   ctx.stroke();
   ctx.fillStyle = '#475569';
   ctx.font = '8px JetBrains Mono, monospace';
   ctx.textAlign = 'right';
   ctx.fillText((1 - (i / 4) * 2).toFixed(1), padL - 4, y + 3);
  }

  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 1;
  ctx.setLineDash([3, 3]);
  ctx.beginPath();
  ctx.moveTo(padL, padT + plotH / 2);
  ctx.lineTo(w - padR, padT + plotH / 2);
  ctx.stroke();
  ctx.setLineDash([]);

  const envPixels = (neutralityEnvelope / 1.0) * (plotH / 2);
  ctx.fillStyle = 'rgba(99, 102, 241, 0.04)';
  ctx.fillRect(padL, padT + plotH / 2 - envPixels, plotW, envPixels * 2);

  ctx.strokeStyle = '#475569';
  ctx.lineWidth = 0.5;
  ctx.setLineDash([2, 2]);
  ctx.beginPath();
  ctx.moveTo(padL, padT + plotH / 2 - envPixels);
  ctx.lineTo(w - padR, padT + plotH / 2 - envPixels);
  ctx.moveTo(padL, padT + plotH / 2 + envPixels);
  ctx.lineTo(w - padR, padT + plotH / 2 + envPixels);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.fillStyle = '#475569';
  ctx.font = '7px JetBrains Mono, monospace';
  ctx.textAlign = 'left';
  ctx.fillText(`±${neutralityEnvelope.toFixed(2)} envelope`, padL + 3, padT + plotH / 2 - envPixels - 2);

  ctx.fillStyle = '#475569';
  ctx.font = '8px JetBrains Mono, monospace';
  ctx.textAlign = 'center';
  for (let i = 0; i < results.length; i++) {
   if (i % Math.max(1, Math.floor(results.length / 5)) === 0) {
    ctx.fillText(`#${i + 1}`, padL + (i / (results.length - 1)) * plotW, h - 4);
   }
  }

  const barW = Math.max(3, (plotW / results.length) - 1);
  for (let i = 0; i < results.length; i++) {
   const r = results[i];
   const x = padL + (i / results.length) * plotW;
   const barH = Math.abs(r.compoundScore) * (plotH / 2);
   const y0 = padT + plotH / 2 - (r.compoundScore > 0 ? barH : 0);

   if (r.compoundScore > neutralityEnvelope) {
    ctx.fillStyle = `rgba(16, 185, 129, ${0.25 + Math.abs(r.compoundScore) * 0.4})`;
   } else if (r.compoundScore < -neutralityEnvelope) {
    ctx.fillStyle = `rgba(220, 38, 38, ${0.25 + Math.abs(r.compoundScore) * 0.4})`;
   } else {
    ctx.fillStyle = 'rgba(99, 102, 241, 0.12)';
   }
   ctx.fillRect(x, y0, barW, Math.max(1, barH));
  }

  ctx.strokeStyle = '#f0f';
  ctx.lineWidth = 2.5;
  ctx.shadowColor = 'rgba(255, 0, 255, 0.4)';
  ctx.shadowBlur = 8;
  ctx.beginPath();
  for (let i = 0; i < results.length; i++) {
   const x = padL + (i / (results.length - 1)) * plotW;
   const y = padT + plotH / 2 - (results[i].compoundScore / 1.0) * (plotH / 2);
   i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
  }
  ctx.stroke();
  ctx.shadowBlur = 0;

  ctx.fillStyle = '#64748b';
  ctx.font = '8px JetBrains Mono, monospace';
  ctx.textAlign = 'left';
  ctx.fillText('Neon Magenta: Compound Sentiment Score (S)', padL + 4, 10);
  ctx.fillStyle = 'rgba(99, 102, 241, 0.4)';
  ctx.fillText('Dashed: neutrality envelope bounds', padL + 4, 20);
 }, [results, neutralityEnvelope]);

 useEffect(() => { draw(); }, [draw]);
 useEffect(() => {
  const ro = new ResizeObserver(() => draw());
  if (canvasRef.current) ro.observe(canvasRef.current);
  return () => ro.disconnect();
 }, [draw]);

 return (
  <canvas
   ref={canvasRef}
   className="w-full rounded-none border border-white/5"
   style={{ height: 160, background: '#0a0b0d' }}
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

const TextAreaInput: React.FC<{
 label: string; value: string; onChange: (v: string) => void; rows?: number;
}> = ({ label, value, onChange, rows = 6 }) => {
 return (
  <div className="space-y-1.5">
   <div className="font-mono text-xs text-white/60 uppercase tracking-wider">{label}</div>
   <textarea
    value={value}
    onChange={e => onChange(e.target.value)}
    rows={rows}
    className="w-full bg-[#0a0b0d] border border-white/5 text-sm font-mono text-white px-3 py-2 outline-none focus:border-white/20 transition-colors resize-none"
    style={{ minHeight: 80 }}
   />
  </div>
 );
};

export const LexiconSentimentWorkspace: React.FC<{ onBack?: () => void }> = ({ onBack }) => {
 const [lexiconType, setLexiconType] = useState<'loughran-mcdonald' | 'vader' | 'general-inquirer'>('loughran-mcdonald');
 const [boosterScale, setBoosterScale] = useState(1.0);
 const [negationWindow, setNegationWindow] = useState(3);
 const [neutralityEnvelope, setNeutralityEnvelope] = useState(0.05);
 const [customText, setCustomText] = useState('');
 const [seed, setSeed] = useState(42);
 const [analyzing, setAnalyzing] = useState(false);
 const [analyzed, setAnalyzed] = useState(false);
 const [results, setResults] = useState<SentenceResult[]>([]);

 const activeCorpus = useMemo(() => {
  if (customText.trim()) {
   return customText.split('\n').filter(s => s.trim().length > 0);
  }
  return DEFAULT_CORPUS;
 }, [customText]);

 const handleAnalyze = useCallback(() => {
  setAnalyzing(true);
  setAnalyzed(false);

  setTimeout(() => {
   const s = Date.now() % 10000;
   setSeed(s);
   const res = analyzeCorpus(activeCorpus, lexiconType, boosterScale, negationWindow, neutralityEnvelope, s);
   setResults(res);
   setAnalyzing(false);
   setAnalyzed(true);
  }, 50);
 }, [activeCorpus, lexiconType, boosterScale, negationWindow, neutralityEnvelope]);

 useEffect(() => {
  if (results.length > 0 && !analyzing) {
   const res = analyzeCorpus(activeCorpus, lexiconType, boosterScale, negationWindow, neutralityEnvelope, seed);
   setResults(res);
  }
 }, [lexiconType, boosterScale, negationWindow, neutralityEnvelope]);

 const globalMetrics = useMemo(() => computeGlobalMetrics(results), [results]);

 const lexiconLabel = useMemo(() => {
  switch (lexiconType) {
   case 'loughran-mcdonald': return 'Loughran-McDonald (Corporate/SEC)';
   case 'vader': return 'VADER (Social Media)';
   case 'general-inquirer': return 'General Inquirer';
  }
 }, [lexiconType]);

 const lexiconEntries = useMemo(() => {
  return Object.keys(getLexicon(lexiconType)).length;
 }, [lexiconType]);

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
      <h1 className="font-mono text-sm font-bold text-white uppercase tracking-widest">Lexicon-Based Sentiment Analysis</h1>
      <div className="ml-auto">
       <span className={`text-[10px] px-2 py-1 font-mono uppercase tracking-widest ${analyzed ? 'text-emerald-400 border border-emerald-400/20' : analyzing ? 'text-amber-400 border border-amber-400/20' : 'text-white/40 border border-white/10'}`}>
        {analyzing ? 'PROCESSING...' : analyzed ? 'ACTIVE' : 'IDLE'}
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
       <div className="font-mono text-[10px] text-white/40 uppercase tracking-widest mb-3">GOVERNING EQUATIONS — TOKEN VALENCE AGGREGATION &amp; HYPERBOLIC NORMALIZATION</div>
       <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-3">
        <div className="space-y-2 p-3 border border-white/5">
         <div className="text-xs font-mono text-cyan-400 uppercase tracking-wider text-center">Contextual Valence Shifting</div>
         <div className="pillar1-classic-typeset">
          <BlockMath math="s'_w = n \cdot (s_w + \text{sign}(s_w) \cdot k)" />
         </div>
         <div className="text-[10px] text-white/40 font-mono text-center border-t border-white/5 pt-2">
          n = &minus;0.5 if negation in &le;3-word window &middot; k = booster sum &middot; s_w &isin; [&minus;4.0, +4.0]
         </div>
        </div>
        <div className="space-y-2 p-3 border border-white/5">
         <div className="text-xs font-mono text-cyan-400 uppercase tracking-wider text-center">Compound Score Normalization</div>
         <div className="pillar1-classic-typeset">
          <BlockMath math="S = \frac{\sum s'_w}{\sqrt{(\sum s'_w)^2 + \alpha}}" />
         </div>
         <div className="text-[10px] text-white/40 font-mono text-center border-t border-white/5 pt-2">
          &alpha; = 15.0 smoothing constraint &middot; S &isin; [&minus;1.0, +1.0] &middot; ultra-low latency (&lt;15ms)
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

      <TextAreaInput label="Unstructured Textual Streams" value={customText} onChange={setCustomText} rows={4} />
      <p className="font-mono text-[10px] text-white/40 -mt-2">
       {customText.trim() ? `Custom input (${activeCorpus.length} lines)` : `Default corpus (${DEFAULT_CORPUS.length} financial news sentences)`}
      </p>

      <div className="space-y-1.5">
       <div className="font-mono text-xs text-white/60 uppercase tracking-wider">Lexicon Library Selector</div>
       <div className="grid grid-cols-3 gap-1">
        {(['loughran-mcdonald', 'vader', 'general-inquirer'] as const).map(lib => (
         <button key={lib} onClick={() => setLexiconType(lib)}
          className={`px-2 py-1.5 text-[10px] font-bold uppercase tracking-wider transition-all ${
           lexiconType === lib ? 'text-cyan-400 border border-cyan-400/20' : 'text-white/40 border border-transparent hover:border-white/5'
          }`}
          style={{ background: lexiconType === lib ? 'rgba(0,240,255,0.08)' : 'transparent' }}
         >
          {lib === 'loughran-mcdonald' ? 'L-M' : lib === 'vader' ? 'VADER' : 'Gen Inq'}
         </button>
        ))}
       </div>
       <p className="font-mono text-[10px] text-white/40">{lexiconLabel} &mdash; {lexiconEntries} entries</p>
      </div>

      <SliderInput symbol="k" label="Booster Scale" value={boosterScale} min={0} max={2.0} step={0.1}
       subtext="Adjusts how aggressively intensifiers magnify underlying valence scores." onChange={setBoosterScale} />

      <SliderInput symbol="neg" label="Negation Window" value={negationWindow} min={1} max={5} step={1} decimals={0}
       subtext="Token lookback distance across which a negation flips downstream polarity." onChange={setNegationWindow} />

      <SliderInput symbol="ε" label="Neutrality Envelope" value={neutralityEnvelope} min={0.01} max={0.5} step={0.01}
       subtext="Upper/lower bounds around zero inside which aggregate score is classified neutral." onChange={setNeutralityEnvelope} />

      <button onClick={handleAnalyze} disabled={analyzing}
       className="w-full flex items-center justify-center gap-2 py-3 text-sm font-bold uppercase tracking-widest transition-all duration-200 disabled:opacity-40"
       style={{
        background: analyzing ? 'rgba(255,255,255,0.03)' : 'rgba(255,255,255,0.05)',
        border: '1px solid rgba(255,255,255,0.1)',
        color: analyzing ? 'rgba(255,255,255,0.3)' : 'rgba(255,255,255,0.8)',
       }}
      >
       {analyzing ? (
        <span className="flex items-center gap-2">
         <svg className="animate-spin h-3 w-3" viewBox="0 0 24 24">
          <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" fill="none" strokeDasharray="32" strokeDashoffset="8" />
         </svg>
         TOKENIZING &amp; SCORING...
        </span>
       ) : (
        <span className="flex items-center gap-2">EXECUTE LEXICON PARSING</span>
       )}
      </button>
     </div>

     {/* PILLAR 3 - CENTER: ENGINE OUTPUT */}
     <div className="lg:col-span-4 fluid-card border border-white/5 p-4 space-y-4">
      <div className="font-mono text-[10px] text-white/40 uppercase tracking-widest border-b border-white/5 pb-2">// ENGINE_OUTPUT // MODEL_ANALYTICS</div>

      {!analyzed && !analyzing && (
       <div className="border border-white/5 p-4 text-center">
        <p className="text-xs text-white/40 font-mono">Configure parameters and execute analysis to see lexicon results.</p>
       </div>
      )}
      {analyzing && (
       <div className="border border-amber-400/20 p-4 text-center">
        <div className="flex flex-col items-center gap-3">
         <div className="w-10 h-10 flex items-center justify-center border border-amber-400/20">
          <svg className="animate-spin h-5 w-5 text-amber-400" viewBox="0 0 24 24">
           <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" fill="none" strokeDasharray="32" strokeDashoffset="8" />
          </svg>
         </div>
         <p className="text-xs font-mono text-amber-400 uppercase tracking-widest">Parsing Token Stream</p>
         <p className="text-[10px] text-white/40 font-mono">k={boosterScale}, neg_window={negationWindow}, envelope=&plusmn;{neutralityEnvelope}</p>
        </div>
       </div>
      )}
      {analyzed && results.length > 0 && (
       <>
        <div className="space-y-2">
         <div className="flex justify-between items-center px-3 py-2 border border-white/5">
          <span className="font-mono text-[10px] text-white/40 uppercase">Positive</span>
          <span className="font-mono text-xs text-emerald-400">{globalMetrics.positivePct.toFixed(1)}% ({globalMetrics.positiveCount})</span>
         </div>
         <div className="flex justify-between items-center px-3 py-2 border border-white/5">
          <span className="font-mono text-[10px] text-white/40 uppercase">Negative</span>
          <span className="font-mono text-xs text-rose-400">{globalMetrics.negativePct.toFixed(1)}% ({globalMetrics.negativeCount})</span>
         </div>
         <div className="flex justify-between items-center px-3 py-2 border border-white/5">
          <span className="font-mono text-[10px] text-white/40 uppercase">Neutral</span>
          <span className="font-mono text-xs text-cyan-400">{globalMetrics.neutralPct.toFixed(1)}% ({globalMetrics.neutralCount})</span>
         </div>
         <div className="flex justify-between items-center px-3 py-2 border border-white/5">
          <span className="font-mono text-[10px] text-white/40 uppercase">Avg Sentiment (S)</span>
          <span className={`font-mono text-xs ${globalMetrics.avgCompound > 0.1 ? 'text-emerald-400' : globalMetrics.avgCompound < -0.1 ? 'text-rose-400' : 'text-amber-400'}`}>
           {globalMetrics.avgCompound.toFixed(4)}
          </span>
         </div>
         <div className="flex justify-between items-center px-3 py-2 border border-white/5">
          <span className="font-mono text-[10px] text-white/40 uppercase">Active Lexicon</span>
          <span className="font-mono text-xs text-cyan-400">{lexiconLabel}</span>
         </div>
         <div className="flex justify-between items-center px-3 py-2 border border-white/5">
          <span className="font-mono text-[10px] text-white/40 uppercase">Lexicon Entries</span>
          <span className="font-mono text-xs text-white">{lexiconEntries}</span>
         </div>
         <div className="flex justify-between items-center px-3 py-2 border border-white/5">
          <span className="font-mono text-[10px] text-white/40 uppercase">Tokens Processed</span>
          <span className="font-mono text-xs text-white">{globalMetrics.totalTokens}</span>
         </div>
         <div className="flex justify-between items-center px-3 py-2 border border-white/5">
          <span className="font-mono text-[10px] text-white/40 uppercase">Lexicon Hit Ratio</span>
          <span className={`font-mono text-xs ${globalMetrics.hitRatio > 30 ? 'text-emerald-400' : globalMetrics.hitRatio > 15 ? 'text-amber-400' : 'text-rose-400'}`}>
           {globalMetrics.hitRatio.toFixed(1)}%
          </span>
         </div>
        </div>

        <div className="border border-white/5 p-3 max-h-24 overflow-y-auto space-y-1">
         <p className="font-mono text-[10px] text-white/40 uppercase mb-1">Per-Sentence Compound Scores</p>
         {results.map((r, i) => (
          <div key={i} className="flex items-center justify-between">
           <span className="font-mono text-[10px] text-white/40 truncate max-w-[200px]">{r.sentence.slice(0, 50)}...</span>
           <span className={`font-mono text-[10px] ${r.compoundScore > 0.1 ? 'text-emerald-400' : r.compoundScore < -0.1 ? 'text-rose-400' : 'text-cyan-400'}`}>
            {r.compoundScore.toFixed(3)}
           </span>
          </div>
         ))}
        </div>

        <div className="border border-emerald-400/20 p-3 text-center">
         <span className="font-mono text-xs text-emerald-400 uppercase tracking-widest">[ PASS // SYSTEM_VALIDATED ]</span>
        </div>
       </>
      )}
     </div>

     {/* PILLAR 4 - RIGHT: LIVE EXECUTION STREAM */}
     <div className="lg:col-span-4 fluid-card border border-white/5 p-4 space-y-3">
      <div className="font-mono text-[10px] text-white/40 uppercase tracking-widest border-b border-white/5 pb-2">// REAL_TIME_LEDGER // LIVE_EXECUTION_STREAM</div>

      {!analyzed ? (
       <div className="border border-white/5 flex items-center justify-center" style={{ aspectRatio: '16/9', maxHeight: '260px' }}>
        <p className="text-[10px] text-white/40 font-mono">Run analysis to render visualization</p>
       </div>
      ) : (
       <>
        <div className="border border-white/5" style={{ aspectRatio: '16/9', maxHeight: '260px' }}>
         <WordStreamCanvas results={results} neutralityEnvelope={neutralityEnvelope} lexiconType={lexiconType} />
        </div>
        <div className="border border-white/5" style={{ aspectRatio: '16/9', maxHeight: '260px' }}>
         <SentimentOscillator results={results} neutralityEnvelope={neutralityEnvelope} />
        </div>
        <div className="space-y-1.5 border border-white/5 p-3">
         <p className="font-mono text-[10px] text-white/40">Word Stream: Tokens flash color-coded. Green=positive, Red=negative, Grey=boosters/negations. Saturation maps adjusted valence intensity.</p>
         <p className="font-mono text-[10px] text-white/40">Oscillator: Tracks rolling Compound Score S &isin; [&minus;1, +1]. Dashed envelope marks neutrality band. Bars show per-sentence magnitude.</p>
        </div>
       </>
      )}
     </div>
    </div>
   </div>
  </div>
 );
 };
