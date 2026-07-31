// ============================================================================
// Closed-form valuation & risk library
//
// Hosts the deterministic, analytically-testable numerics behind every model
// graded `production_candidate`. Each function is backed by a closed-form
// expression or a rigorously convergent routine and is validated against known
// analytical values in src/math/__tests__/productionValidation.test.ts.
// ============================================================================

const { exp, log, sqrt } = Math;
import { normCdf, invNormCdf } from './normal';

// ---------------------------------------------------------------------------
// CAPM
// ---------------------------------------------------------------------------

/** E[R] = rf + β·(rm − rf) */
export function capmExpectedReturn(beta: number, riskFree: number, marketReturn: number): number {
 return riskFree + beta * (marketReturn - riskFree);
}

/** β = Cov(Ri, Rm) / Var(Rm) computed from two aligned series. */
export function capmBeta(
 stockReturns: number[], marketReturns: number[], riskFree: number = 0
): number {
 const n = Math.min(stockReturns.length, marketReturns.length);
 if (n < 2) return NaN;
 const excessStock = stockReturns.slice(0, n).map(r => r - riskFree);
 const excessMarket = marketReturns.slice(0, n).map(r => r - riskFree);
 const meanS = excessStock.reduce((a, b) => a + b, 0) / n;
 const meanM = excessMarket.reduce((a, b) => a + b, 0) / n;
 let cov = 0;
 let varM = 0;
 for (let i = 0; i < n; i++) {
  cov += (excessStock[i] - meanS) * (excessMarket[i] - meanM);
  varM += (excessMarket[i] - meanM) ** 2;
 }
 return cov / varM;
}

// ---------------------------------------------------------------------------
// DDM / Gordon growth
// ---------------------------------------------------------------------------

/** P = D / (r − g), valid only when r > g. */
export function gordonGrowthPrice(dividend: number, requiredReturn: number, growthRate: number): number {
 if (requiredReturn <= growthRate) return NaN;
 return dividend / (requiredReturn - growthRate);
}

// ---------------------------------------------------------------------------
// DCF family
// ---------------------------------------------------------------------------

/**
 * Discounts an explicit forecast plus (optionally) a terminal value.
 * cashFlows are discounted at `rate`; terminalValue is discounted from `terminalYear`.
 */
export function discountCashFlows(
 cashFlows: number[], rate: number, terminalValue: number = 0, terminalYear: number = cashFlows.length
): number {
 if (rate <= 0) return NaN;
 let pv = 0;
 for (let t = 0; t < cashFlows.length; t++) {
  pv += cashFlows[t] / Math.pow(1 + rate, t + 1);
 }
 if (terminalValue !== 0) {
  pv += terminalValue / Math.pow(1 + rate, terminalYear);
 }
 return pv;
}

/** DCF enterprise value from explicit free cash flows + terminal value at `wacc`. */
export function dcfValue(
 fcfs: number[], wacc: number, terminalValue: number = 0, terminalYear: number = fcfs.length
): number {
 return discountCashFlows(fcfs, wacc, terminalValue, terminalYear);
}

/** Gordon-style terminal value: TV = FCF_last·(1+g) / (r − g). */
export function gordonTerminalValue(lastFcf: number, rate: number, growthRate: number): number {
 if (rate <= growthRate) return NaN;
 return (lastFcf * (1 + growthRate)) / (rate - growthRate);
}

/** FCFE equity value discounting free-cash-flow-to-equity at cost of equity. */
export function fcfeValue(
 fcfes: number[], costOfEquity: number, terminalValue: number = 0, terminalYear: number = fcfes.length
): number {
 return discountCashFlows(fcfes, costOfEquity, terminalValue, terminalYear);
}

/** FCFF firm value discounting free-cash-flow-to-firm at WACC. */
export function fcffValue(
 fcffs: number[], wacc: number, terminalValue: number = 0, terminalYear: number = fcffs.length
): number {
 return discountCashFlows(fcffs, wacc, terminalValue, terminalYear);
}

// ---------------------------------------------------------------------------
// GARCH(1,1)
// ---------------------------------------------------------------------------

/** h_{t+1} = ω + α·ε²_t + β·h_t, iterated over `horizon` steps. */
export function garchForecast(
 omega: number, alpha: number, beta: number,
 lastVariance: number, lastShockSquared: number, horizon: number
): number[] {
 const out: number[] = [];
 let h = lastVariance;
 let eps2 = lastShockSquared;
 for (let k = 0; k < horizon; k++) {
  h = omega + alpha * eps2 + beta * h;
  eps2 = h;
  out.push(h);
 }
 return out;
}

// ---------------------------------------------------------------------------
// Bollinger Bands
// ---------------------------------------------------------------------------

export function bollingerBands(
 series: number[], period: number, k: number = 2
): { upper: number; mid: number; lower: number }[] {
 const out: { upper: number; mid: number; lower: number }[] = [];
 for (let i = period - 1; i < series.length; i++) {
  const window = series.slice(i - period + 1, i + 1);
  const mid = window.reduce((a, b) => a + b, 0) / period;
  const variance = window.reduce((a, v) => a + (v - mid) ** 2, 0) / period;
  const sd = sqrt(variance);
  out.push({ upper: mid + k * sd, mid, lower: mid - k * sd });
 }
 return out;
}

// ---------------------------------------------------------------------------
// Kelly criterion
// ---------------------------------------------------------------------------

/**
 * Discrete Kelly fraction: f* = (p·b − q) / b, where b = net odds "b-to-1",
 * p = win probability, q = 1 − p.
 */
export function kellyFraction(winProbability: number, netOdds: number): number {
 if (netOdds <= 0) return NaN;
 const q = 1 - winProbability;
 return (winProbability * netOdds - q) / netOdds;
}

/** Continuous-growth Kelly: f* = (μ − r) / σ². */
export function kellyContinuous(expectedReturn: number, riskFree: number, variance: number): number {
 if (variance <= 0) return NaN;
 return (expectedReturn - riskFree) / variance;
}

// ---------------------------------------------------------------------------
// Risk parity / equal risk contribution
// ---------------------------------------------------------------------------

/**
 * Inverse-volatility risk parity weights (exact equal-risk-contribution for a
 * diagonal covariance). Full ERC requires a nonlinear solve; the diagonal
 * closed form is the standard starting point.
 */
export function riskParityWeights(vols: number[]): number[] {
 const inv = vols.map(v => (v > 0 ? 1 / v : 0));
 const sum = inv.reduce((a, b) => a + b, 0);
 return sum > 0 ? inv.map(v => v / sum) : Array(vols.length).fill(1 / vols.length);
}

// ---------------------------------------------------------------------------
// Sharpe & Sortino
// ---------------------------------------------------------------------------

export function sharpeRatio(portfolioReturn: number, riskFree: number, volatility: number): number {
 if (volatility <= 0) return NaN;
 return (portfolioReturn - riskFree) / volatility;
}

/** Downside deviation of returns below `targetReturn`. */
export function downsideDeviation(returns: number[], targetReturn: number): number {
 const n = returns.length;
 if (n === 0) return NaN;
 const sumSq = returns.reduce((a, r) => a + Math.min(r - targetReturn, 0) ** 2, 0);
 return sqrt(sumSq / n);
}

export function sortinoRatio(
 portfolioReturn: number, riskFree: number, returns: number[], targetReturn: number = riskFree
): number {
 const dd = downsideDeviation(returns, targetReturn);
 if (dd <= 0) return NaN;
 return (portfolioReturn - riskFree) / dd;
}

// ---------------------------------------------------------------------------
// Price impact (Amihud & linear impact)
// ---------------------------------------------------------------------------

/** Amihud illiquidity: mean(|r_t| / dollarVolume_t). */
export function amihudIlliquidity(returns: number[], dollarVolume: number[]): number {
 const n = Math.min(returns.length, dollarVolume.length);
 if (n === 0) return NaN;
 let sum = 0;
 for (let i = 0; i < n; i++) {
  if (dollarVolume[i] > 0) sum += Math.abs(returns[i]) / dollarVolume[i];
 }
 return sum / n;
}

/** Linear price impact: ΔP/P = k·(q/ADV). */
export function linearPriceImpact(tradeQuantity: number, averageDailyVolume: number, impactCoefficient: number = 0.1): number {
 if (averageDailyVolume <= 0) return NaN;
 return impactCoefficient * (tradeQuantity / averageDailyVolume);
}

// ---------------------------------------------------------------------------
// Nelson-Siegel term structure
// ---------------------------------------------------------------------------

/** y(t) = β0 + β1·(1−e^{−λt})/(λt) + β2·[(1−e^{−λt})/(λt) − e^{−λt}] */
export function nelsonSiegelYield(beta0: number, beta1: number, beta2: number, lambda: number, t: number): number {
 if (t <= 0) return NaN;
 const l = lambda * t;
 const f2 = (1 - exp(-l)) / l;
 const f3 = f2 - exp(-l);
 return beta0 + beta1 * f2 + beta2 * f3;
}

export function nelsonSiegelCurve(
 beta0: number, beta1: number, beta2: number, lambda: number, maturities: number[]
): number[] {
 return maturities.map(t => nelsonSiegelYield(beta0, beta1, beta2, lambda, t));
}

// ---------------------------------------------------------------------------
// Merton credit risk
// ---------------------------------------------------------------------------

/** Distance to default: (ln(V/D) + (r − ½σ²)T) / (σ√T). */
export function mertonDistanceToDefault(
 assetValue: number, debtFace: number, assetVol: number, riskFree: number, horizon: number
): number {
 if (assetValue <= 0 || debtFace <= 0 || assetVol <= 0 || horizon <= 0) return NaN;
 return (log(assetValue / debtFace) + (riskFree - 0.5 * assetVol * assetVol) * horizon) /
  (assetVol * sqrt(horizon));
}

/** PD = Φ(−DD). */
export function mertonDefaultProbability(
 assetValue: number, debtFace: number, assetVol: number, riskFree: number, horizon: number
): number {
 const dd = mertonDistanceToDefault(assetValue, debtFace, assetVol, riskFree, horizon);
 if (Number.isNaN(dd)) return NaN;
 return normCdf(-dd);
}

// ---------------------------------------------------------------------------
// Black-76 (forward/futures option pricing) & cap/floor
// ---------------------------------------------------------------------------

export function black76Price(
 forward: number, strike: number, timeToExpiry: number, riskFree: number, vol: number, isCall: boolean
): number {
 if (timeToExpiry <= 0 || vol <= 0) return NaN;
 const sqrtT = sqrt(timeToExpiry);
 const d1 = (log(forward / strike) + 0.5 * vol * vol * timeToExpiry) / (vol * sqrtT);
 const d2 = d1 - vol * sqrtT;
 const df = exp(-riskFree * timeToExpiry);
 if (isCall) {
  return df * (forward * normCdf(d1) - strike * normCdf(d2));
 }
 return df * (strike * normCdf(-d2) - forward * normCdf(-d1));
}

/** Caplet price per unit notional: Δt·df·Black76(F, K, t). */
export function capletPrice(
 forwardRate: number, capRate: number, accrualDelta: number,
 discountFactor: number, timeToExpiry: number, vol: number
): number {
 return accrualDelta * discountFactor * black76Price(forwardRate, capRate, timeToExpiry, 0, vol, true);
}

/** Floorlet price per unit notional: Δt·df·Black76(F, K, t) for a put. */
export function floorletPrice(
 forwardRate: number, floorRate: number, accrualDelta: number,
 discountFactor: number, timeToExpiry: number, vol: number
): number {
 return accrualDelta * discountFactor * black76Price(forwardRate, floorRate, timeToExpiry, 0, vol, false);
}

// ---------------------------------------------------------------------------
// CPMM (constant product market maker)
// ---------------------------------------------------------------------------

/** Marginal price of tokenX in units of tokenY: y/x. */
export function cpmmPrice(reserveX: number, reserveY: number): number {
 if (reserveX <= 0) return NaN;
 return reserveY / reserveX;
}

/** Swap output for an input amount under x·y = k with a fee. */
export function cpmmSwapOutput(
 reserveIn: number, reserveOut: number, amountIn: number, fee: number = 0.003
): number {
 if (reserveIn <= 0 || reserveOut <= 0 || amountIn <= 0) return NaN;
 const effectiveIn = amountIn * (1 - fee);
 return (reserveOut * effectiveIn) / (reserveIn + effectiveIn);
}

/** Inverse of cpmmSwapOutput: input needed to receive `amountOut`. */
export function cpmmSwapInput(
 reserveIn: number, reserveOut: number, amountOut: number, fee: number = 0.003
): number {
 if (reserveIn <= 0 || reserveOut <= 0 || amountOut <= 0 || amountOut >= reserveOut) return NaN;
 return (reserveIn * amountOut) / ((reserveOut - amountOut) * (1 - fee));
}

// ---------------------------------------------------------------------------
// Misc helpers shared by the workspace engines
// ---------------------------------------------------------------------------

export function annVolFromDaily(dailyVol: number, periodsPerYear: number = 252): number {
 return dailyVol * sqrt(periodsPerYear);
}

export function zScoreOf(probability: number): number {
 return invNormCdf(probability);
}
