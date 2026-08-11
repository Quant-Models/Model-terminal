// ============================================================================
// Lexicon-based Sentiment Analysis — pure numerical core
//
// Dictionary-based sentiment scorer (Loughran-McDonald / VADER / General
// Inquirer lexicons) with negation handling and intensity boosters. Pure,
// side-effect-free NLP math extracted from the workspace component so it can
// be unit tested independently of React rendering state.
// ============================================================================

export type LexiconKind = 'loughran-mcdonald' | 'vader' | 'general-inquirer';

const LM_LEXICON: Record<string, number> = {
  profit: 3.5,
  profitable: 3.2,
  profitability: 3.0,
  loss: -3.8,
  losses: -3.8,
  lossmaking: -3.5,
  growth: 2.8,
  growing: 2.5,
  expand: 2.5,
  expansion: 2.5,
  decline: -3.0,
  declining: -3.0,
  decreased: -2.5,
  decrease: -2.5,
  increase: 2.5,
  increased: 2.5,
  increasing: 2.5,
  revenue: 2.0,
  revenues: 2.0,
  earnings: 2.5,
  impairment: -3.5,
  impairments: -3.5,
  restatement: -3.2,
  restated: -3.0,
  litigation: -3.0,
  lawsuit: -3.5,
  settlement: -1.5,
  settled: -1.0,
  default: -4.0,
  defaulted: -4.0,
  defaulting: -4.0,
  bankruptcy: -4.0,
  bankrupt: -4.0,
  insolvent: -4.0,
  compliance: 1.5,
  'non-compliance': -3.0,
  audit: 1.0,
  audited: 1.5,
  dividend: 2.5,
  dividends: 2.5,
  buyback: 2.8,
  repurchase: 2.5,
  downgrade: -3.5,
  downgraded: -3.5,
  upgrade: 3.0,
  upgraded: 3.0,
  outperform: 3.5,
  outperformed: 3.5,
  underperform: -3.5,
  positive: 2.5,
  negative: -2.5,
  strong: 2.0,
  stronger: 2.0,
  strongest: 2.5,
  weak: -2.0,
  weaker: -2.0,
  weakness: -2.5,
  improve: 2.5,
  improved: 2.5,
  improvement: 2.5,
  deteriorate: -3.0,
  deterioration: -3.0,
  volatility: -1.5,
  volatile: -1.5,
  uncertainty: -2.0,
  uncertain: -1.5,
  risk: -2.0,
  risks: -2.0,
  risky: -2.5,
  opportunity: 2.5,
  opportunities: 2.5,
  headwind: -2.0,
  headwinds: -2.0,
  tailwind: 2.0,
  tailwinds: 2.0,
  momentum: 2.5,
  guidance: 1.5,
  outlook: 1.5,
  forecast: 1.0,
  optimistic: 2.5,
  pessimistic: -2.5,
  confident: 2.5,
  confidence: 2.0,
  concern: -2.0,
  concerned: -2.0,
  concerns: -2.0,
  caution: -1.5,
  cautious: -1.5,
  stable: 1.5,
  stability: 1.5,
  crisis: -3.5,
  recession: -3.5,
  recovery: 3.0,
  recover: 2.5,
  inflation: -1.5,
  inflationary: -1.5,
  deflation: -2.0,
  deflationary: -2.0,
  efficiency: 2.5,
  efficient: 2.0,
  productivity: 2.5,
  productive: 2.0,
  margin: 2.0,
  margins: 2.0,
  leverage: 1.0,
  leveraged: 0.5,
  debt: -1.5,
  debts: -1.5,
  equity: 1.5,
  asset: 1.0,
  assets: 1.0,
  liability: -1.5,
  liabilities: -1.5,
  cash: 2.0,
  liquidity: 2.0,
  liquid: 1.5,
  solvent: 2.5,
  solvency: 2.5,
  insolvency: -4.0,
  offering: 0.5,
  public: 0.5,
  subsidiary: 0.5,
  acquisition: 1.5,
  acquire: 1.5,
  divestiture: -1.0,
  divest: -1.0,
  synergy: 2.0,
  synergies: 2.0,
  alliance: 1.5,
  partnership: 2.0,
  joint: 0.5,
  venture: 0.5,
};

const VADER_LEXICON: Record<string, number> = {
  profit: 2.5,
  profitable: 2.8,
  loss: -2.5,
  losses: -2.5,
  growth: 2.0,
  growing: 1.8,
  decline: -2.0,
  declining: -2.0,
  increase: 1.8,
  increased: 1.8,
  love: 3.0,
  loved: 3.0,
  hate: -3.0,
  hated: -3.0,
  great: 3.0,
  good: 1.9,
  better: 2.5,
  best: 3.0,
  bad: -2.5,
  worse: -3.0,
  worst: -3.5,
  terrible: -3.5,
  awful: -3.0,
  amazing: 3.5,
  awesome: 3.5,
  beautiful: 2.5,
  wonderful: 3.0,
  happy: 2.5,
  sad: -2.0,
  excited: 2.5,
  exciting: 2.5,
  worried: -2.0,
  worry: -2.0,
  scared: -2.5,
  scary: -2.5,
  bullish: 3.0,
  bearish: -3.0,
  moon: 2.5,
  rocket: 2.0,
  dump: -2.5,
  pump: 2.0,
  rug: -3.0,
  scam: -3.5,
  fraud: -3.5,
  mooning: 2.5,
  tanking: -3.0,
  rip: -1.5,
  rekt: -3.5,
  hodl: 1.0,
  buy: 1.5,
  sell: -1.5,
  cheap: 1.0,
  expensive: -1.5,
  free: 2.0,
  win: 2.5,
  winning: 2.5,
  fail: -2.5,
  failed: -2.5,
  failing: -2.5,
  success: 3.0,
  successful: 3.0,
  crash: -3.0,
  crashed: -3.5,
  surge: 2.5,
  soar: 2.5,
  skyrocket: 3.0,
  plunge: -3.0,
  plummet: -3.0,
  tumble: -2.5,
  beat: 2.5,
  miss: -2.0,
  record: 1.5,
  'all-time': 2.0,
  high: 1.5,
  low: -1.5,
  top: 2.0,
  bottom: -2.0,
  breakthrough: 3.0,
  breakdown: -3.0,
  hope: 1.5,
  fear: -2.5,
  panic: -3.0,
  boom: 2.5,
  bubble: -2.0,
  correction: -1.5,
};

const GI_LEXICON: Record<string, number> = {
  profit: 3.0,
  gain: 2.5,
  gains: 2.5,
  loss: -3.0,
  losses: -3.0,
  growth: 2.5,
  grow: 2.0,
  grew: 2.0,
  decline: -2.5,
  fall: -2.0,
  fell: -2.0,
  increase: 2.0,
  rise: 2.0,
  rose: 2.0,
  decrease: -2.0,
  drop: -2.0,
  dropped: -2.0,
  good: 2.5,
  better: 2.5,
  best: 3.0,
  bad: -2.5,
  worse: -2.5,
  worst: -3.0,
  strong: 2.0,
  strength: 2.0,
  weak: -2.0,
  weakness: -2.0,
  weaknesses: -2.0,
  high: 1.5,
  low: -1.5,
  large: 1.0,
  small: -1.0,
  big: 1.0,
  little: -0.5,
  many: 0.5,
  few: -0.5,
  success: 3.0,
  succeed: 2.5,
  successful: 3.0,
  fail: -2.5,
  failure: -3.0,
  failed: -2.5,
  win: 2.5,
  winner: 3.0,
  winning: 2.5,
  lose: -2.5,
  loser: -3.0,
  losing: -2.5,
  love: 3.0,
  hate: -3.0,
  like: 1.5,
  dislike: -1.5,
  support: 2.0,
  oppose: -2.0,
  help: 2.0,
  helpful: 2.0,
  hurt: -2.0,
  improve: 2.5,
  improvement: 2.5,
  damage: -3.0,
  damaged: -3.0,
  benefit: 2.5,
  beneficial: 2.5,
  harm: -3.0,
  harmful: -3.0,
  cost: -1.0,
  costs: -1.0,
  value: 1.5,
  valuable: 2.0,
  risk: -2.0,
  safe: 2.0,
  safety: 2.0,
  danger: -3.0,
  dangerous: -3.0,
  hope: 2.0,
  fear: -2.5,
  confidence: 2.5,
  confident: 2.5,
  doubt: -2.0,
  uncertain: -1.5,
  abundance: 2.0,
  shortage: -2.5,
  excess: -1.0,
  deficit: -2.0,
  surplus: 1.5,
  scarcity: -2.5,
  freedom: 2.0,
  liberty: 2.0,
  justice: 2.5,
  injustice: -3.0,
  peace: 2.5,
  war: -3.5,
  conflict: -3.0,
  crime: -3.0,
  criminal: -3.5,
  corruption: -3.5,
  honest: 2.5,
  fair: 2.0,
  unfair: -2.5,
  progress: 2.5,
  advance: 2.0,
  forward: 1.5,
  backward: -1.5,
  reverse: -1.5,
};

const BOOSTERS: Record<string, number> = {
  very: 0.8,
  extremely: 1.2,
  highly: 1.0,
  really: 0.6,
  absolutely: 1.3,
  completely: 0.9,
  totally: 0.8,
  remarkably: 1.1,
  exceptionally: 1.2,
  incredibly: 1.1,
  significantly: 0.7,
  substantially: 0.7,
  considerably: 0.6,
  marginally: -0.5,
  slightly: -0.5,
  somewhat: -0.3,
  barely: -0.6,
  hardly: -0.5,
  scarcely: -0.5,
};

const NEGATIONS = new Set([
  'not',
  'never',
  'no',
  'neither',
  'nor',
  'nothing',
  'nowhere',
  'hardly',
  'barely',
  'scarcely',
  'nobody',
  'none',
  'cannot',
  "can't",
  "don't",
  "doesn't",
  "didn't",
  "won't",
  "wouldn't",
  "couldn't",
  "shouldn't",
  "isn't",
  "aren't",
  "wasn't",
  "weren't",
  "haven't",
  "hasn't",
  "hadn't",
]);

export function getLexicon(type: LexiconKind): Record<string, number> {
  switch (type) {
    case 'loughran-mcdonald':
      return LM_LEXICON;
    case 'vader':
      return VADER_LEXICON;
    case 'general-inquirer':
      return GI_LEXICON;
  }
}

export function tokenize(text: string): string[] {
  return text.toLowerCase().replace(/[^a-z0-9\s'-]/g, '').split(/\s+/).filter(Boolean);
}

export interface TokenResult {
  token: string;
  raw: string;
  rawScore: number;
  adjScore: number;
  isNegated: boolean;
  boosterSum: number;
  label: 'positive' | 'negative' | 'neutral' | 'negation' | 'booster';
}

export interface SentenceResult {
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

export const DEFAULT_CORPUS: string[] = [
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

export function analyzeSentence(
  sentence: string,
  lexiconType: LexiconKind,
  boosterScale: number,
  negationWindow: number,
  neutralityEnvelope: number,
  seed: number,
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

  const positiveCount = tokenResults.filter((t) => t.label === 'positive').length;
  const negativeCount = tokenResults.filter((t) => t.label === 'negative').length;
  const neutralCount = tokenResults.filter((t) => t.label === 'neutral').length;

  return {
    sentence,
    tokens: tokenResults,
    compoundScore,
    classification,
    positiveCount,
    negativeCount,
    neutralCount,
    lexiconHitCount,
    totalTokens,
  };
}

export function analyzeCorpus(
  corpus: string[],
  lexiconType: LexiconKind,
  boosterScale: number,
  negationWindow: number,
  neutralityEnvelope: number,
  seed: number,
): SentenceResult[] {
  return corpus.map((s, i) =>
    analyzeSentence(s, lexiconType, boosterScale, negationWindow, neutralityEnvelope, seed + i * 17),
  );
}

export function computeGlobalMetrics(results: SentenceResult[]) {
  if (results.length === 0) {
    return {
      avgCompound: 0,
      positivePct: 0,
      negativePct: 0,
      neutralPct: 0,
      totalHit: 0,
      totalTokens: 0,
      hitRatio: 0,
    };
  }
  const totalTokens = results.reduce((s, r) => s + r.totalTokens, 0);
  const totalHit = results.reduce((s, r) => s + r.lexiconHitCount, 0);
  const totalPos = results.filter((r) => r.classification === 'positive').length;
  const totalNeg = results.filter((r) => r.classification === 'negative').length;
  const totalNeu = results.filter((r) => r.classification === 'neutral').length;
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
