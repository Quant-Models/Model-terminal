// ============================================================================
// Portfolio Calculator — VaR, CVaR, Sharpe, Sortino, correlation, beta
// ============================================================================

import type { PortfolioHolding, PortfolioMetrics } from '../types/portfolio.js';

// ── Statistical helpers ───────────────────────────────────────────────────

function mean(arr: number[]): number {
  if (arr.length === 0) return 0;
  return arr.reduce((s, x) => s + x, 0) / arr.length;
}

function std(arr: number[]): number {
  if (arr.length < 2) return 0;
  const m = mean(arr);
  const variance = arr.reduce((s, x) => s + (x - m) ** 2, 0) / (arr.length - 1);
  return Math.sqrt(variance);
}

function percentile(arr: number[], p: number): number {
  const sorted = [...arr].sort((a, b) => a - b);
  const idx = (p / 100) * (sorted.length - 1);
  const lo = Math.floor(idx);
  const hi = Math.ceil(idx);
  if (lo === hi) return sorted[lo];
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (idx - lo);
}

function covariance(a: number[], b: number[]): number {
  if (a.length < 2) return 0;
  const ma = mean(a);
  const mb = mean(b);
  let sum = 0;
  for (let i = 0; i < a.length; i++) {
    sum += (a[i] - ma) * (b[i] - mb);
  }
  return sum / (a.length - 1);
}

function correlation(a: number[], b: number[]): number {
  const cov = covariance(a, b);
  const sa = std(a);
  const sb = std(b);
  if (sa === 0 || sb === 0) return 0;
  return cov / (sa * sb);
}

// ── Portfolio metrics computation ─────────────────────────────────────────

export function computePortfolioMetrics(
  holdings: PortfolioHolding[],
  priceHistory: Record<string, number[]> = {},
  riskFreeRate: number = 0.04,
  benchmarkReturns: number[] = [],
): PortfolioMetrics {
  const totalValue = holdings.reduce((s, h) => s + h.marketValue, 0);
  const totalCostBasis = holdings.reduce((s, h) => s + h.quantity * h.avgCostBasis, 0);
  const totalReturn = totalCostBasis > 0 ? (totalValue - totalCostBasis) / totalCostBasis : 0;

  // Asset allocation
  const assetAllocation: Record<string, number> = {};
  for (const h of holdings) {
    assetAllocation[h.assetClass] = (assetAllocation[h.assetClass] ?? 0) + h.weight;
  }

  // Build return series from price history (if available)
  let portfolioReturns: number[] = [];
  const symbols = holdings.map((h) => h.symbol);
  const hasHistory = symbols.some((s) => (priceHistory[s]?.length ?? 0) > 2);

  if (hasHistory) {
    const minLen = Math.min(...symbols
      .map((s) => priceHistory[s]?.length ?? 0)
      .filter((l) => l > 0));
    if (minLen >= 2) {
      for (let i = 1; i < minLen; i++) {
        let dayReturn = 0;
        for (const h of holdings) {
          const hist = priceHistory[h.symbol];
          if (!hist || hist.length < i + 1) continue;
          const prev = hist[i - 1];
          const curr = hist[i];
          if (prev > 0) {
            dayReturn += h.weight * (curr - prev) / prev;
          }
        }
        portfolioReturns.push(dayReturn);
      }
    }
  }

  // Sharpe ratio
  const dailyRf = riskFreeRate / 252;
  const excessReturns = portfolioReturns.map((r) => r - dailyRf);
  const avgExcess = mean(excessReturns);
  const excessStd = std(excessReturns);
  const sharpeRatio = excessStd > 0 ? (avgExcess / excessStd) * Math.sqrt(252) : null;

  // Sortino ratio
  const downsideReturns = excessReturns.filter((r) => r < 0);
  const downsideStd = downsideReturns.length > 0 ? std(downsideReturns) : 0;
  const sortinoRatio = downsideStd > 0 ? (avgExcess / downsideStd) * Math.sqrt(252) : null;

  // Max drawdown
  let maxDrawdown: number | null = null;
  if (portfolioReturns.length > 0) {
    let peak = 1;
    let nav = 1;
    let worst = 0;
    for (const r of portfolioReturns) {
      nav *= (1 + r);
      if (nav > peak) peak = nav;
      const dd = (nav - peak) / peak;
      if (dd < worst) worst = dd;
    }
    maxDrawdown = worst;
  }

  // VaR & CVaR (historical simulation, 95%)
  let var95: number | null = null;
  let cvar95: number | null = null;
  if (portfolioReturns.length >= 10) {
    var95 = percentile(portfolioReturns, 5);
    const tailReturns = portfolioReturns.filter((r) => r <= var95!);
    cvar95 = tailReturns.length > 0 ? mean(tailReturns) : var95;
  }

  // Beta & Alpha (vs benchmark)
  let beta: number | null = null;
  let alpha: number | null = null;
  if (benchmarkReturns.length >= 2 && portfolioReturns.length >= 2) {
    const minLen2 = Math.min(portfolioReturns.length, benchmarkReturns.length);
    const pReturns = portfolioReturns.slice(0, minLen2);
    const bReturns = benchmarkReturns.slice(0, minLen2);
    const covPB = covariance(pReturns, bReturns);
    const varB = std(bReturns) ** 2;
    if (varB > 0) {
      beta = covPB / varB;
      alpha = (mean(pReturns) - riskFreeRate / 252 - beta * (mean(bReturns) - riskFreeRate / 252)) * 252;
    }
  }

  // Correlation matrix (if multiple holdings with history)
  let correlationMatrix: Record<string, Record<string, number>> | null = null;
  const histSymbols = symbols.filter((s) => (priceHistory[s]?.length ?? 0) >= 2);
  if (histSymbols.length >= 2) {
    correlationMatrix = {};
    for (const s1 of histSymbols) {
      correlationMatrix[s1] = {};
      for (const s2 of histSymbols) {
        if (s1 === s2) {
          correlationMatrix[s1][s2] = 1;
        } else if (correlationMatrix[s2]?.[s1] !== undefined) {
          correlationMatrix[s1][s2] = correlationMatrix[s2][s1];
        } else {
          const minLen3 = Math.min(priceHistory[s1].length, priceHistory[s2].length);
          const r1 = priceHistory[s1].slice(0, minLen3);
          const r2 = priceHistory[s2].slice(0, minLen3);
          const ret1 = r1.slice(1).map((v, i) => r1[i] > 0 ? (v - r1[i]) / r1[i] : 0);
          const ret2 = r2.slice(1).map((v, i) => r2[i] > 0 ? (v - r2[i]) / r2[i] : 0);
          correlationMatrix[s1][s2] = correlation(ret1, ret2);
        }
      }
    }
  }

  // Volatility
  const volatility = portfolioReturns.length >= 2 ? std(portfolioReturns) * Math.sqrt(252) : null;

  return {
    portfolioId: '',
    totalValue,
    totalReturn,
    sharpeRatio,
    sortinoRatio,
    maxDrawdown,
    var95,
    cvar95,
    beta,
    alpha,
    volatility,
    correlationMatrix,
    assetAllocation,
    computedAt: new Date().toISOString(),
  };
}
