// ============================================================================
// Systemic Risk Mathematics — MES, LRMES, SRISK, CoVaR, Eisenberg-Noe,
// Network Centrality, Fire-Sale Amplification, Reverse Stress Testing
// ============================================================================

// ── Helpers ──────────────────────────────────────────────────────────────────

function boxMuller(s1: number, s2: number): number {
  const u1 = Math.max(prng(s1), 1e-14);
  const u2 = prng(s2);
  return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
}

function prng(seed: number): number {
  const x = Math.sin(seed * 9301 + 49297) * 233280;
  return x - Math.floor(x);
}

function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.floor(p * sorted.length)));
  return sorted[idx];
}

function mean(arr: number[]): number {
  return arr.length > 0 ? arr.reduce((s, v) => s + v, 0) / arr.length : 0;
}

// ── MES (Marginal Expected Shortfall) ───────────────────────────────────────

export interface MESResult {
  mes: number;
  firmReturns: number[];
  marketReturns: number[];
  conditionalMean: number;
  unconditionalMean: number;
  tailCorrelation: number;
  count: number;
}

export function computeMES(
  firmReturns: number[],
  marketReturns: number[],
  horizon: number = 1,
  alpha: number = 0.05
): MESResult {
  const n = Math.min(firmReturns.length, marketReturns.length);
  if (n === 0) return { mes: 0, firmReturns: [], marketReturns: [], conditionalMean: 0, unconditionalMean: 0, tailCorrelation: 0, count: 0 };

  const fr = firmReturns.slice(0, n);
  const mr = marketReturns.slice(0, n);

  const mrSorted = [...mr].sort((a, b) => a - b);
  const threshold = percentile(mrSorted, alpha);

  const tailFirmReturns: number[] = [];
  const tailMarketReturns: number[] = [];
  for (let i = 0; i < n; i++) {
    if (mr[i] <= threshold) {
      tailFirmReturns.push(fr[i]);
      tailMarketReturns.push(mr[i]);
    }
  }

  const conditionalMean = mean(tailFirmReturns);
  const unconditionalMean = mean(fr);

  let tailCorrelation = 0;
  if (tailFirmReturns.length > 2) {
    const mMean = mean(tailMarketReturns);
    const fMean = mean(tailFirmReturns);
    let cov = 0, mVar = 0, fVar = 0;
    for (let i = 0; i < tailFirmReturns.length; i++) {
      const dm = tailMarketReturns[i] - mMean;
      const df = tailFirmReturns[i] - fMean;
      cov += dm * df;
      mVar += dm * dm;
      fVar += df * df;
    }
    tailCorrelation = mVar > 0 && fVar > 0 ? cov / Math.sqrt(mVar * fVar) : 0;
  }

  return {
    mes: tailFirmReturns.length > 0 ? conditionalMean : 0,
    firmReturns: fr,
    marketReturns: mr,
    conditionalMean,
    unconditionalMean,
    tailCorrelation,
    count: tailFirmReturns.length,
  };
}

// ── LRMES (Long-run Marginal Expected Shortfall) ────────────────────────────

export interface LRMESResult {
  lrmes: number;
  halfLife: number;
  decayWeights: number[];
  weightedMES: number;
}

export function computeLRMES(
  mesSeries: number[],
  halfLife: number = 42,
): LRMESResult {
  const n = mesSeries.length;
  if (n === 0) return { lrmes: 0, halfLife, decayWeights: [], weightedMES: 0 };

  const lambda = Math.log(2) / halfLife;
  const weights: number[] = [];
  let totalWeight = 0;
  for (let i = 0; i < n; i++) {
    const w = Math.exp(-lambda * (n - 1 - i));
    weights.push(w);
    totalWeight += w;
  }

  let weightedMES = 0;
  for (let i = 0; i < n; i++) {
    weightedMES += (weights[i] / totalWeight) * mesSeries[i];
  }

  // LRMES = 1 - exp(MES * window) —Brownlees & Engle (2017) approximation
  const lrmes = Math.max(0, Math.min(1, 1 - Math.exp(weightedMES * 252)));

  return { lrmes, halfLife, decayWeights: weights, weightedMES };
}

// ── SRISK Analytical ────────────────────────────────────────────────────────

export interface SRISKFirmResult {
  name: string;
  debt: number;
  equity: number;
  beta: number;
  lrmes: number;
  srisk: number;
  sriskShare: number;
  mes: number;
  leverage: number;
  isSIFI: boolean;
}

export interface SRISKSystemResult {
  firms: SRISKFirmResult[];
  totalSRISK: number;
  aggregateLeverage: number;
  sifiCount: number;
  concentrationTop5: number;
  concentrationTop10: number;
  giniCoefficient: number;
  riskFreeRate: number;
  marketReturn: number;
  stressHorizon: number;
  capitalRequirement: number;
}

export function computeSRISKAnalytical(
  firms: { name: string; debt: number; equity: number; beta: number; returns: number[] }[],
  k: number = 0.08,
  marketReturns: number[] = [],
  riskFreeRate: number = 0.02,
  marketReturn: number = -0.40,
  stressHorizon: number = 6,
): SRISKSystemResult {
  const totalEquity = firms.reduce((s, f) => s + f.equity, 0);
  let totalSRISK = 0;

  const results: SRISKFirmResult[] = firms.map(f => {
    const mesResult = computeMES(f.returns, marketReturns, 1, 0.05);
    const mes = Math.abs(mesResult.mes);

    // LRMES from Brownlees & Engle: LRMES = 1 - exp(MES * T * beta / (1 - alpha))
    const annualBeta = f.beta;
    const lrmes = Math.max(0, Math.min(1, 1 - Math.exp(mes * stressHorizon * annualBeta)));

    // SRISK_i = k * (D_i + E_i) - (1 - LRMES_i) * E_i
    const leverage = f.debt / Math.max(f.equity, 1);
    const rawSRISK = k * (f.debt + f.equity) - (1 - lrmes) * f.equity;
    const srisk = Math.max(0, rawSRISK);
    totalSRISK += srisk;

    return {
      name: f.name,
      debt: f.debt,
      equity: f.equity,
      beta: f.beta,
      lrmes,
      srisk,
      sriskShare: 0,
      mes,
      leverage,
      isSIFI: false,
    };
  });

  // Compute shares and flag SIFIs
  for (const r of results) {
    r.sriskShare = totalSRISK > 0 ? r.srisk / totalSRISK : 0;
    r.isSIFI = r.srisk > 0;
  }

  results.sort((a, b) => b.srisk - a.srisk);

  const aggregateLeverage = totalEquity > 0
    ? firms.reduce((s, f) => s + f.debt, 0) / totalEquity
    : 0;

  const sifiCount = results.filter(r => r.srisk > 0).length;
  const top5Share = results.slice(0, 5).reduce((s, r) => s + r.sriskShare, 0);
  const top10Share = results.slice(0, 10).reduce((s, r) => s + r.sriskShare, 0);

  // Gini coefficient of SRISK distribution
  const sriskValues = results.map(r => r.srisk).sort((a, b) => a - b);
  const gini = computeGini(sriskValues);

  return {
    firms: results,
    totalSRISK,
    aggregateLeverage,
    sifiCount,
    concentrationTop5: top5Share,
    concentrationTop10: top10Share,
    giniCoefficient: gini,
    riskFreeRate,
    marketReturn,
    stressHorizon,
    capitalRequirement: k,
  };
}

function computeGini(sorted: number[]): number {
  const n = sorted.length;
  if (n === 0) return 0;
  const total = sorted.reduce((s, v) => s + v, 0);
  if (total === 0) return 0;
  let sum = 0;
  for (let i = 0; i < n; i++) {
    sum += (2 * (i + 1) - n - 1) * sorted[i];
  }
  return sum / (n * total);
}

// ── Rolling Quantile Regression (CoVaR) ─────────────────────────────────────

export interface RollingQuantileResult {
  timestamps: number[];
  VaRq: number[];
  CoVaR: number[];
  deltaCoVaR: number[];
  beta: number[];
  rollingAlpha: number[];
}

export function rollingQuantileRegression(
  systemReturns: number[],
  firmReturns: number[],
  quantile: number = 0.05,
  window: number = 250,
  laggedState: number[] = [],
): RollingQuantileResult {
  const n = Math.min(systemReturns.length, firmReturns.length);
  const timestamps: number[] = [];
  const VaRq: number[] = [];
  const CoVaR: number[] = [];
  const deltaCoVaR: number[] = [];
  const beta: number[] = [];
  const rollingAlpha: number[] = [];

  for (let t = window; t < n; t++) {
    const sysWin = systemReturns.slice(t - window, t);
    const firmWin = firmReturns.slice(t - window, t);
    const stateWin = laggedState.length > 0 ? laggedState.slice(t - window, t) : new Array(window).fill(0);

    // Simple quantile regression via weighted least squares approximation
    const firmSorted = [...firmWin].sort((a, b) => a - b);
    const sysSorted = [...sysWin].sort((a, b) => a - b);
    const varFirm = percentile(firmSorted, quantile);
    const varSys = percentile(sysSorted, quantile);
    const medianFirm = percentile(firmSorted, 0.5);

    // Tail observations (below quantile)
    const tailIdx: number[] = [];
    for (let i = 0; i < window; i++) {
      if (firmWin[i] <= varFirm) tailIdx.push(i);
    }

    // Estimate beta via weighted regression on tail
    let sumXY = 0, sumX2 = 0, sumX = 0, sumY = 0;
    const tailN = tailIdx.length;
    for (const i of tailIdx) {
      const x = firmWin[i];
      const y = sysWin[i];
      const weight = quantile / (firmWin[i] <= varFirm ? quantile : 1 - quantile);
      sumXY += weight * x * y;
      sumX2 += weight * x * x;
      sumX += weight * x;
      sumY += weight * y;
    }

    const betaQ = tailN > 2 && sumX2 * tailN - sumX * sumX !== 0
      ? (sumXY * tailN - sumX * sumY) / (sumX2 * tailN - sumX * sumX)
      : 0;
    const alphaQ = tailN > 0 ? (sumY - betaQ * sumX) / tailN : 0;

    // CoVaR at firm median
    const coVarVal = alphaQ + betaQ * varFirm;
    const coVarMedian = alphaQ + betaQ * medianFirm;
    const delta = coVarVal - coVarMedian;

    timestamps.push(t);
    VaRq.push(varFirm);
    CoVaR.push(coVarVal);
    deltaCoVaR.push(delta);
    beta.push(betaQ);
    rollingAlpha.push(alphaQ);
  }

  return { timestamps, VaRq, CoVaR, deltaCoVaR, beta, rollingAlpha };
}

// ── Eisenberg-Noe Clearing Vector ────────────────────────────────────────────

export interface ClearingResult {
  clearingVector: number[];
  defaultedBanks: boolean[];
  totalDefaultLoss: number;
  rounds: number;
  lossGivenDefault: number;
}

export function eisenbergNoeClearing(
  liabilities: number[][],
  externalAssets: number[],
  lossGivenDefault: number = 0.4,
  maxIterations: number = 100,
  tolerance: number = 1e-10,
): ClearingResult {
  const n = liabilities.length;
  const totalLiabilities = liabilities.map(row => row.reduce((s, v) => s + v, 0));

  // Compute liability shares matrix Pi
  const Pi: number[][] = [];
  for (let i = 0; i < n; i++) {
    Pi.push([]);
    const t = totalLiabilities[i];
    for (let j = 0; j < n; j++) {
      Pi[i].push(t > 0 ? liabilities[i][j] / t : 0);
    }
  }

  let p = new Array(n).fill(0);
  let defaulted = new Array(n).fill(false);
  let rounds = 0;

  for (let iter = 0; iter < maxIterations; iter++) {
    const pn = new Array(n).fill(0);
    const newDefaulted = new Array(n).fill(false);

    for (let i = 0; i < n; i++) {
      let inflows = 0;
      for (let j = 0; j < n; j++) {
        const recovery = defaulted[j] ? (1 - lossGivenDefault) : 1;
        inflows += p[j] * Pi[j][i] * recovery;
      }
      pn[i] = Math.min(totalLiabilities[i], inflows + externalAssets[i]);
      newDefaulted[i] = pn[i] < totalLiabilities[i] - 1e-8;
    }

    rounds = iter + 1;

    let diff = 0;
    for (let i = 0; i < n; i++) {
      diff = Math.max(diff, Math.abs(pn[i] - p[i]));
    }
    p = pn;
    defaulted = newDefaulted;

    if (diff < tolerance) break;
  }

  let totalDefaultLoss = 0;
  for (let i = 0; i < n; i++) {
    if (defaulted[i]) {
      totalDefaultLoss += (externalAssets[i] + sumRow(liabilities, i)) * lossGivenDefault;
    }
  }

  return {
    clearingVector: p,
    defaultedBanks: defaulted,
    totalDefaultLoss,
    rounds,
    lossGivenDefault,
  };
}

function sumRow(matrix: number[][], row: number): number {
  return matrix[row].reduce((s, v) => s + v, 0);
}

// ── Network Centrality ──────────────────────────────────────────────────────

export type CentralityMethod = 'eigenvector' | 'pagerank' | 'degree';

export interface CentralityResult {
  centrality: number[];
  method: CentralityMethod;
  dampingFactor: number;
  iterations: number;
  convergenceError: number;
}

export function computeNetworkCentrality(
  adjacencyMatrix: number[][],
  method: CentralityMethod = 'eigenvector',
  dampingFactor: number = 0.85,
  maxIterations: number = 100,
  tolerance: number = 1e-8,
): CentralityResult {
  const n = adjacencyMatrix.length;
  if (n === 0) return { centrality: [], method, dampingFactor, iterations: 0, convergenceError: 0 };

  let centrality = new Array(n).fill(1 / n);

  for (let iter = 0; iter < maxIterations; iter++) {
    const next = new Array(n).fill(0);

    if (method === 'eigenvector') {
      for (let i = 0; i < n; i++) {
        for (let j = 0; j < n; j++) {
          if (adjacencyMatrix[j][i] > 0) {
            next[i] += centrality[j];
          }
        }
      }
    } else if (method === 'pagerank') {
      const danglingSum = centrality.reduce((s, c, i) => {
        const hasOut = adjacencyMatrix[i].some(v => v > 0);
        return s + (hasOut ? 0 : c / n);
      }, 0);

      for (let i = 0; i < n; i++) {
        let linkContribution = 0;
        for (let j = 0; j < n; j++) {
          if (adjacencyMatrix[j][i] > 0) {
            const outDegree = adjacencyMatrix[j].filter(v => v > 0).length;
            if (outDegree > 0) {
              linkContribution += centrality[j] / outDegree;
            }
          }
        }
        next[i] = (1 - dampingFactor) / n + dampingFactor * (linkContribution + danglingSum);
      }
    } else {
      // Degree centrality
      for (let i = 0; i < n; i++) {
        next[i] = adjacencyMatrix[i].filter(v => v > 0).length / Math.max(n - 1, 1);
      }
      centrality = next;
      return { centrality, method, dampingFactor, iterations: 1, convergenceError: 0 };
    }

    // Normalize
    const norm = Math.sqrt(next.reduce((s, v) => s + v * v, 0));
    for (let i = 0; i < n; i++) {
      next[i] = norm > 0 ? next[i] / norm : 0;
    }

    let error = 0;
    for (let i = 0; i < n; i++) error = Math.max(error, Math.abs(next[i] - centrality[i]));
    centrality = next;

    if (error < tolerance) {
      return { centrality, method, dampingFactor, iterations: iter + 1, convergenceError: error };
    }
  }

  return { centrality, method, dampingFactor, iterations: maxIterations, convergenceError: tolerance };
}

// ── Fire-Sale Amplification ──────────────────────────────────────────────────

export interface FireSaleResult {
  initialEquity: number[];
  postShockEquity: number[];
  assetPriceImpact: number[];
  totalAmplification: number;
  feedbackLoops: number;
  convergenceRound: number;
}

export function computeFireSaleAmplification(
  equity: number[],
  interbankAssets: number[][],
  interbankLiabilities: number[][],
  assetCorrelation: number = 0.6,
  liquidationSpeed: number = 0.3,
  maxRounds: number = 20,
  tolerance: number = 1e-6,
): FireSaleResult {
  const n = equity.length;
  const initialEquity = [...equity];
  let currentEquity = [...equity];
  let totalAmplification = 0;

  for (let round = 0; round < maxRounds; round++) {
    const totalAssets = currentEquity.reduce((s, e, i) => {
      return s + e + interbankAssets[i].reduce((a, v) => a + v, 0);
    }, 0);

    const avgEquity = mean(currentEquity);
    const assetPriceImpact: number[] = [];

    let maxDiff = 0;
    const newEquity = [...currentEquity];

    for (let i = 0; i < n; i++) {
      // Fire-sale: distress → forced liquidation → price decline
      const distress = Math.max(0, (interbankLiabilities[i].reduce((s, v) => s + v, 0) - currentEquity[i]) / Math.max(currentEquity[i], 1));
      const liquidationImpact = distress * liquidationSpeed;
      const contagionImpact = assetCorrelation * (1 - currentEquity[i] / Math.max(avgEquity, 1)) * 0.1;
      const priceImpact = Math.min(0.5, liquidationImpact + contagionImpact);

      assetPriceImpact.push(priceImpact);
      newEquity[i] = currentEquity[i] * (1 - priceImpact);
      maxDiff = Math.max(maxDiff, Math.abs(newEquity[i] - currentEquity[i]));
    }

    const roundAmplification = currentEquity.reduce((s, e, i) => s + (e - newEquity[i]), 0);
    totalAmplification += roundAmplification;
    currentEquity = newEquity;

    if (maxDiff < tolerance) {
      return {
        initialEquity,
        postShockEquity: currentEquity,
        assetPriceImpact: Array(n).fill(0),
        totalAmplification,
        feedbackLoops: round + 1,
        convergenceRound: round + 1,
      };
    }
  }

  return {
    initialEquity,
    postShockEquity: currentEquity,
    assetPriceImpact: new Array(n).fill(0),
    totalAmplification,
    feedbackLoops: maxRounds,
    convergenceRound: maxRounds,
  };
}

// ── Reverse Stress Test ──────────────────────────────────────────────────────

export interface ReverseStressResult {
  minimumShock: number;
  targetDefaultRate: number;
  achievedDefaultRate: number;
  shocksByBank: number[];
  iterations: number;
  converged: boolean;
}

export function reverseStressTest(
  nBanks: number,
  baseEquity: number[],
  liabilities: number[][],
  targetDefaultRate: number,
  lossGivenDefault: number = 0.4,
  maxShock: number = 1.0,
  tolerance: number = 0.01,
  maxBisection: number = 30,
): ReverseStressResult {
  let lo = 0, hi = maxShock;
  let bestShock = 0;
  let bestDefaultRate = 0;

  for (let iter = 0; iter < maxBisection; iter++) {
    const mid = (lo + hi) / 2;
    const testEquity = baseEquity.map(e => e * (1 - mid));

    const result = eisenbergNoeClearing(liabilities, testEquity, lossGivenDefault);
    const defaultRate = result.defaultedBanks.filter(Boolean).length / nBanks;

    if (Math.abs(defaultRate - targetDefaultRate) < tolerance) {
      return {
        minimumShock: mid,
        targetDefaultRate,
        achievedDefaultRate: defaultRate,
        shocksByBank: testEquity.map((e, i) => baseEquity[i] > 0 ? (baseEquity[i] - e) / baseEquity[i] : 0),
        iterations: iter + 1,
        converged: true,
      };
    }

    if (defaultRate < targetDefaultRate) {
      lo = mid;
    } else {
      hi = mid;
    }

    if (Math.abs(defaultRate - bestDefaultRate) < Math.abs(defaultRate - targetDefaultRate)) {
      bestShock = mid;
      bestDefaultRate = defaultRate;
    }
  }

  return {
    minimumShock: bestShock,
    targetDefaultRate,
    achievedDefaultRate: bestDefaultRate,
    shocksByBank: baseEquity.map(e => e > 0 ? bestShock : 0),
    iterations: maxBisection,
    converged: false,
  };
}

// ── Tail Dependence Coefficient (Copula-based) ──────────────────────────────

export interface TailDependenceResult {
  lowerTailDependence: number;
  upperTailDependence: number;
  kendallTau: number;
  spearmanRho: number;
  empiricalTailCounts: { lower: number; upper: number; total: number };
}

export function computeTailDependence(
  x: number[],
  y: number[],
  quantile: number = 0.1,
): TailDependenceResult {
  const n = Math.min(x.length, y.length);
  if (n < 10) return { lowerTailDependence: 0, upperTailDependence: 0, kendallTau: 0, spearmanRho: 0, empiricalTailCounts: { lower: 0, upper: 0, total: n } };

  // Rank-based approach
  const rankX = computeRanks(x.slice(0, n));
  const rankY = computeRanks(y.slice(0, n));

  // Kendall's tau
  let concordant = 0, discordant = 0;
  for (let i = 0; i < Math.min(n, 500); i++) {
    for (let j = i + 1; j < Math.min(n, 500); j++) {
      const dx = rankX[i] - rankX[j];
      const dy = rankY[i] - rankY[j];
      if (dx * dy > 0) concordant++;
      else if (dx * dy < 0) discordant++;
    }
  }
  const kendallTau = (concordant - discordant) / Math.max(concordant + discordant, 1);

  // Spearman's rho (Pearson of ranks)
  const rhoX = pearsonCorrelation(rankX, rankY);

  // Empirical tail dependence
  const xSorted = [...x.slice(0, n)].sort((a, b) => a - b);
  const ySorted = [...y.slice(0, n)].sort((a, b) => a - b);
  const xThreshold = percentile(xSorted, quantile);
  const yThreshold = percentile(ySorted, quantile);
  const xUpperThreshold = percentile(xSorted, 1 - quantile);
  const yUpperThreshold = percentile(ySorted, 1 - quantile);

  let lowerCount = 0, upperCount = 0;
  for (let i = 0; i < n; i++) {
    if (x[i] <= xThreshold && y[i] <= yThreshold) lowerCount++;
    if (x[i] >= xUpperThreshold && y[i] >= yUpperThreshold) upperCount++;
  }

  const lowerTailDependence = lowerCount / (n * quantile);
  const upperTailDependence = upperCount / (n * quantile);

  return {
    lowerTailDependence: Math.min(1, lowerTailDependence),
    upperTailDependence: Math.min(1, upperTailDependence),
    kendallTau,
    spearmanRho: rhoX,
    empiricalTailCounts: { lower: lowerCount, upper: upperCount, total: n },
  };
}

function computeRanks(data: number[]): number[] {
  const sorted = data.map((v, i) => ({ v, i })).sort((a, b) => a.v - b.v);
  const ranks = new Array(data.length);
  for (let i = 0; i < sorted.length; i++) {
    ranks[sorted[i].i] = i + 1;
  }
  return ranks;
}

function pearsonCorrelation(x: number[], y: number[]): number {
  const n = Math.min(x.length, y.length);
  const mx = mean(x.slice(0, n));
  const my = mean(y.slice(0, n));
  let num = 0, dx = 0, dy = 0;
  for (let i = 0; i < n; i++) {
    const a = x[i] - mx;
    const b = y[i] - my;
    num += a * b;
    dx += a * a;
    dy += b * b;
  }
  return dx > 0 && dy > 0 ? num / Math.sqrt(dx * dy) : 0;
}

// ── Systemic Risk Composite Index ────────────────────────────────────────────

export interface SystemicRiskComposite {
  index: number;
  regime: 'NORMAL' | 'ELEVATED' | 'HIGH' | 'CRITICAL';
  components: {
    sriskContribution: number;
    covarContribution: number;
    contagionContribution: number;
    climateContribution: number;
  };
  trend: 'rising' | 'falling' | 'stable';
  alertLevel: number;
}

export function computeSystemicRiskComposite(
  sriskTotal: number,
  sriskMax: number,
  avgDeltaCoVaR: number,
  cascadeSizePct: number,
  climateCVaR: number,
  weights: { srisk: number; covar: number; contagion: number; climate: number } = {
    srisk: 0.35, covar: 0.25, contagion: 0.25, climate: 0.15,
  },
): SystemicRiskComposite {
  // Normalize each component to 0-1
  const sriskNorm = Math.min(1, sriskTotal / 50000);
  const covarNorm = Math.min(1, Math.abs(avgDeltaCoVaR) / 0.15);
  const contagionNorm = cascadeSizePct;
  const climateNorm = Math.min(1, climateCVaR / 0.30);

  const index =
    weights.srisk * sriskNorm +
    weights.covar * covarNorm +
    weights.contagion * contagionNorm +
    weights.climate * climateNorm;

  let regime: SystemicRiskComposite['regime'] = 'NORMAL';
  if (index > 0.75) regime = 'CRITICAL';
  else if (index > 0.50) regime = 'HIGH';
  else if (index > 0.25) regime = 'ELEVATED';

  const components = {
    sriskContribution: weights.srisk * sriskNorm / Math.max(index, 0.001),
    covarContribution: weights.covar * covarNorm / Math.max(index, 0.001),
    contagionContribution: weights.contagion * contagionNorm / Math.max(index, 0.001),
    climateContribution: weights.climate * climateNorm / Math.max(index, 0.001),
  };

  return {
    index,
    regime,
    components,
    trend: 'stable',
    alertLevel: Math.floor(index * 100),
  };
}
