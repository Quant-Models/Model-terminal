// ============================================================================
// FinBERT — Financial sentiment classification simulation core
//
// Dictionary-driven transformer-style sentiment scorer: seeded token priors
// (Financial PhraseBank-style lexicon), attention-weighted saliency, temperature
// softmax over {Positive, Negative, Neutral} classes. Pure, side-effect-free
// NLP math extracted from the workspace component so it can be unit tested
// independently of React rendering state.
// ============================================================================

function seededRandom(seed: number): number {
  const x = Math.sin(seed * 9301 + 49297) * 233280;
  return x - Math.floor(x);
}

function softmax(logits: number[], T: number = 1.0): number[] {
  const scaled = logits.map((l) => l / T);
  const max = Math.max(...scaled);
  const exps = scaled.map((l) => Math.exp(l - max));
  const sum = exps.reduce((a, b) => a + b, 0);
  return exps.map((e) => e / sum);
}

const FINANCIAL_LEXICON: Record<string, { pos: number; neg: number }> = {
  profit: { pos: 0.9, neg: 0.05 },
  loss: { pos: 0.05, neg: 0.9 },
  growth: { pos: 0.85, neg: 0.05 },
  decline: { pos: 0.05, neg: 0.85 },
  record: { pos: 0.8, neg: 0.1 },
  plunge: { pos: 0.05, neg: 0.9 },
  surge: { pos: 0.85, neg: 0.05 },
  beat: { pos: 0.8, neg: 0.1 },
  miss: { pos: 0.05, neg: 0.85 },
  bullish: { pos: 0.95, neg: 0.02 },
  bearish: { pos: 0.02, neg: 0.95 },
  upgrade: { pos: 0.85, neg: 0.05 },
  downgrade: { pos: 0.05, neg: 0.85 },
  strong: { pos: 0.75, neg: 0.1 },
  weak: { pos: 0.1, neg: 0.75 },
  outperform: { pos: 0.9, neg: 0.03 },
  underperform: { pos: 0.03, neg: 0.9 },
  expansion: { pos: 0.8, neg: 0.08 },
  contraction: { pos: 0.08, neg: 0.8 },
  positive: { pos: 0.9, neg: 0.03 },
  negative: { pos: 0.03, neg: 0.9 },
  revenue: { pos: 0.7, neg: 0.15 },
  earnings: { pos: 0.7, neg: 0.15 },
  dividend: { pos: 0.75, neg: 0.1 },
  volatility: { pos: 0.3, neg: 0.5 },
  uncertainty: { pos: 0.1, neg: 0.7 },
  risk: { pos: 0.2, neg: 0.65 },
  opportunity: { pos: 0.85, neg: 0.05 },
  catalyst: { pos: 0.8, neg: 0.08 },
  headwind: { pos: 0.1, neg: 0.8 },
  tailwind: { pos: 0.85, neg: 0.05 },
  momentum: { pos: 0.7, neg: 0.15 },
  downturn: { pos: 0.05, neg: 0.9 },
  rally: { pos: 0.9, neg: 0.03 },
  selloff: { pos: 0.03, neg: 0.92 },
  buyback: { pos: 0.8, neg: 0.08 },
  default: { pos: 0.02, neg: 0.95 },
  bankruptcy: { pos: 0.01, neg: 0.98 },
  lawsuit: { pos: 0.05, neg: 0.85 },
  settlement: { pos: 0.5, neg: 0.3 },
  innovation: { pos: 0.85, neg: 0.05 },
  efficiency: { pos: 0.8, neg: 0.08 },
  margin: { pos: 0.65, neg: 0.2 },
  ebitda: { pos: 0.6, neg: 0.2 },
  guidance: { pos: 0.55, neg: 0.25 },
  forecast: { pos: 0.5, neg: 0.3 },
  outlook: { pos: 0.55, neg: 0.25 },
  inflation: { pos: 0.15, neg: 0.65 },
  recession: { pos: 0.02, neg: 0.92 },
  recovery: { pos: 0.85, neg: 0.05 },
  boom: { pos: 0.85, neg: 0.08 },
  bubble: { pos: 0.1, neg: 0.75 },
  correction: { pos: 0.3, neg: 0.5 },
  allocation: { pos: 0.55, neg: 0.2 },
  diversify: { pos: 0.7, neg: 0.1 },
  hedge: { pos: 0.5, neg: 0.3 },
  leverage: { pos: 0.4, neg: 0.4 },
  liquid: { pos: 0.65, neg: 0.15 },
  insolvent: { pos: 0.01, neg: 0.97 },
  solvent: { pos: 0.8, neg: 0.05 },
  credit: { pos: 0.4, neg: 0.35 },
  debt: { pos: 0.25, neg: 0.55 },
  equity: { pos: 0.6, neg: 0.2 },
  yield: { pos: 0.55, neg: 0.25 },
  compression: { pos: 0.2, neg: 0.6 },
  bottleneck: { pos: 0.05, neg: 0.8 },
  supply: { pos: 0.4, neg: 0.3 },
  demand: { pos: 0.65, neg: 0.2 },
  shortage: { pos: 0.1, neg: 0.75 },
  surplus: { pos: 0.55, neg: 0.25 },
  acquisition: { pos: 0.55, neg: 0.25 },
  merger: { pos: 0.5, neg: 0.25 },
  IPO: { pos: 0.5, neg: 0.3 },
  stabilize: { pos: 0.7, neg: 0.1 },
  turmoil: { pos: 0.03, neg: 0.9 },
  sanction: { pos: 0.1, neg: 0.75 },
  tariff: { pos: 0.15, neg: 0.65 },
  subsidy: { pos: 0.65, neg: 0.15 },
  rate: { pos: 0.4, neg: 0.35 },
  hike: { pos: 0.15, neg: 0.6 },
  cut: { pos: 0.55, neg: 0.25 },
  stable: { pos: 0.7, neg: 0.08 },
  volatile: { pos: 0.15, neg: 0.6 },
  confidence: { pos: 0.8, neg: 0.05 },
  sentiment: { pos: 0.5, neg: 0.3 },
  optimism: { pos: 0.9, neg: 0.02 },
  pessimism: { pos: 0.02, neg: 0.9 },
  concern: { pos: 0.1, neg: 0.7 },
  caution: { pos: 0.25, neg: 0.5 },
  aggressive: { pos: 0.45, neg: 0.35 },
  conservative: { pos: 0.5, neg: 0.25 },
  breakthrough: { pos: 0.9, neg: 0.03 },
  setback: { pos: 0.03, neg: 0.9 },
  accelerate: { pos: 0.85, neg: 0.05 },
  decelerate: { pos: 0.05, neg: 0.8 },
};

export const FINANCIAL_CORPUS: string[] = [
  'The company reported record quarterly profit margins driven by strong revenue growth and operational efficiency gains across all business segments.',
  'Investor sentiment turned bearish following the earnings miss as management cited persistent inflationary headwinds and supply chain bottlenecks.',
  'The Federal Reserve decision to hike interest rates introduces near-term uncertainty but the long-term outlook remains stable with gradual recovery expected.',
  'Merger talks between the two pharmaceutical giants have accelerated following breakthrough trial results that exceeded analyst expectations.',
  'Credit default swaps surged as the energy sector faced mounting debt concerns amid declining oil prices and recession fears.',
  'The equity buyback program signals strong corporate confidence and positive cash flow momentum going into the next fiscal quarter.',
  'Regulatory sanctions and trade tariff disputes continue to create volatility in emerging market allocations, prompting defensive positioning.',
  'Earnings guidance was upgraded after the company delivered operational leverage improvements and margin expansion above consensus estimates.',
  'Market pessimism deepened as the labor market contraction signaled potential economic downturn ahead of the central bank meeting.',
  'The acquisition target reported a surge in quarterly sales driven by innovation in cloud infrastructure and artificial intelligence solutions.',
];

export function tokenize(text: string): string[] {
  return text.toLowerCase().replace(/[^a-z0-9\s'-]/g, '').split(/\s+/).filter(Boolean);
}

export interface TokenSentiment {
  token: string;
  pos: number;
  neg: number;
  neu: number;
  saliency: number;
  attention: number;
}

export interface SentimentResult {
  tokens: TokenSentiment[];
  sentence: string;
  posProb: number;
  negProb: number;
  neuProb: number;
  sNet: number;
  dominantLabel: 'positive' | 'negative' | 'neutral';
}

export function analyzeSentence(
  sentence: string,
  threshold: number,
  maxSeqLen: number,
  temperature: number,
  corpusSeed: number,
): SentimentResult {
  let tokens = tokenize(sentence);
  if (tokens.length > maxSeqLen) tokens = tokens.slice(0, maxSeqLen);
  if (tokens.length === 0) {
    return {
      tokens: [],
      sentence,
      posProb: 0.33,
      negProb: 0.33,
      neuProb: 0.34,
      sNet: 0,
      dominantLabel: 'neutral',
    };
  }

  const baseLogits = [0, 0, 0];
  const tokenResults: TokenSentiment[] = [];

  const n = tokens.length;
  const seed = corpusSeed + sentence.length;

  for (let i = 0; i < tokens.length; i++) {
    const tok = tokens[i];
    const lexicon = FINANCIAL_LEXICON[tok];

    let posScore: number;
    let negScore: number;

    if (lexicon) {
      posScore = lexicon.pos + (seededRandom(seed + i * 7) - 0.5) * 0.1;
      negScore = lexicon.neg + (seededRandom(seed + i * 13) - 0.5) * 0.1;
    } else {
      const genericPos = seededRandom(seed + i * 3) * 0.4;
      const genericNeg = seededRandom(seed + i * 5) * 0.4;
      posScore = 0.1 + genericPos;
      negScore = 0.1 + genericNeg;
    }

    posScore = Math.max(0, Math.min(1, posScore));
    negScore = Math.max(0, Math.min(1, negScore));
    const neuScore = Math.max(0, 1 - posScore - negScore);

    tokenResults.push({
      token: tokens[i],
      pos: posScore,
      neg: negScore,
      neu: neuScore,
      saliency: Math.abs(posScore - negScore),
      attention: 0,
    });

    baseLogits[0] += posScore * 2 - 1;
    baseLogits[1] += negScore * 2 - 1;
    baseLogits[2] += neuScore * 2 - 1;
  }

  for (let i = 0; i < tokens.length; i++) {
    let attnSum = 0;
    for (let j = 0; j < tokens.length; j++) {
      const sim = 1 - Math.abs(i - j) / n;
      const semantic = tokenResults[i].saliency * tokenResults[j].saliency;
      attnSum += sim * (0.5 + semantic * 0.5);
    }
    tokenResults[i].attention = attnSum / n;
  }

  const probs = softmax(baseLogits, temperature);

  const posProb = probs[0];
  const negProb = probs[1];
  const neuProb = probs[2];
  const sNet = posProb - negProb;

  let dominantLabel: 'positive' | 'negative' | 'neutral';
  const maxProb = Math.max(posProb, negProb, neuProb);

  if (maxProb === posProb && posProb >= threshold) {
    dominantLabel = 'positive';
  } else if (maxProb === negProb && negProb >= threshold) {
    dominantLabel = 'negative';
  } else {
    dominantLabel = 'neutral';
  }

  return {
    tokens: tokenResults,
    sentence,
    posProb,
    negProb,
    neuProb,
    sNet,
    dominantLabel,
  };
}

export function analyzeCorpus(
  corpus: string[],
  threshold: number,
  maxSeqLen: number,
  temperature: number,
  corpusSeed: number,
): SentimentResult[] {
  return corpus.map((s, i) =>
    analyzeSentence(s, threshold, maxSeqLen, temperature, corpusSeed + i * 31),
  );
}

export function computeGlobalMetrics(results: SentimentResult[]) {
  if (results.length === 0) {
    return { avgPos: 0, avgNeg: 0, avgNeu: 0, avgSNet: 0, positiveCount: 0, negativeCount: 0, neutralCount: 0 };
  }
  const avgPos = results.reduce((s, r) => s + r.posProb, 0) / results.length;
  const avgNeg = results.reduce((s, r) => s + r.negProb, 0) / results.length;
  const avgNeu = results.reduce((s, r) => s + r.neuProb, 0) / results.length;
  const avgSNet = results.reduce((s, r) => s + r.sNet, 0) / results.length;
  const positiveCount = results.filter((r) => r.dominantLabel === 'positive').length;
  const negativeCount = results.filter((r) => r.dominantLabel === 'negative').length;
  const neutralCount = results.filter((r) => r.dominantLabel === 'neutral').length;
  return { avgPos, avgNeg, avgNeu, avgSNet, positiveCount, negativeCount, neutralCount };
}

export function extractTopSalientTokens(
  results: SentimentResult[],
  topN: number = 8,
): { token: string; score: number; label: string }[] {
  const tokenMap = new Map<string, { posSum: number; negSum: number; count: number }>();
  for (const r of results) {
    for (const t of r.tokens) {
      const existing = tokenMap.get(t.token) || { posSum: 0, negSum: 0, count: 0 };
      existing.posSum += t.pos;
      existing.negSum += t.neg;
      existing.count += 1;
      tokenMap.set(t.token, existing);
    }
  }
  const scored = Array.from(tokenMap.entries())
    .map(([token, data]) => {
      const avgPos = data.posSum / data.count;
      const avgNeg = data.negSum / data.count;
      const saliency = Math.abs(avgPos - avgNeg);
      const label = avgPos > avgNeg + 0.15 ? 'positive' : avgNeg > avgPos + 0.15 ? 'negative' : 'neutral';
      return { token, score: saliency, label };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, topN);
  return scored;
}
