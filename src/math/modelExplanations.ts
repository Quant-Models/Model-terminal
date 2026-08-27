// ============================================================================
// modelExplanations — Domain-specific NLG rules for "Explain This Result"
//
// Pure functions, zero React deps. Each domain has a config factory,
// narrative generator, and pedagogical insight string.
// ============================================================================

import type { ParamDiff, OutputDiff, ExplainResult } from './explainResultEngine';

// ── Config Types ─────────────────────────────────────────────────────────────

export interface ModelExplanationConfig {
  modelId: string;
  domain: string;
  paramLabels: Record<string, string>;
  outputLabels: Record<string, string>;
  /** Maps param name → Greek/sensitivity name for NLG */
  greekMap?: Record<string, string>;
}

// ── Helper ───────────────────────────────────────────────────────────────────

function fmt(v: number, decimals = 2): string {
  if (Math.abs(v) >= 1e6) return `$${(v / 1e6).toFixed(1)}M`;
  if (Math.abs(v) >= 1e3) return `$${(v / 1e3).toFixed(1)}K`;
  if (Math.abs(v) < 0.01 && v !== 0) return v.toExponential(1);
  return v.toFixed(decimals);
}

function fmtPct(v: number): string {
  return `${v >= 0 ? '+' : ''}${v.toFixed(1)}%`;
}

function direction(v: number): string {
  return v > 0 ? 'increased' : v < 0 ? 'decreased' : 'remained unchanged';
}

// ── BSM / Options ────────────────────────────────────────────────────────────

export const BSM_CONFIG: ModelExplanationConfig = {
  modelId: 'BLACK_SCHOLES',
  domain: 'options',
  paramLabels: {
    S: 'Spot Price',
    K: 'Strike Price',
    days: 'Days to Expiration',
    r: 'Risk-Free Rate',
    sigma: 'Implied Volatility',
  },
  outputLabels: {
    callPrice: 'Call Price',
    putPrice: 'Put Price',
    callDelta: 'Call Delta',
    putDelta: 'Put Delta',
    gamma: 'Gamma',
    vega: 'Vega',
    thetaCall: 'Theta (Call)',
    thetaPut: 'Theta (Put)',
    rhoCall: 'Rho (Call)',
    rhoPut: 'Rho (Put)',
  },
  greekMap: {
    S: 'Delta',
    sigma: 'Vega',
    days: 'Theta',
    r: 'Rho',
    K: 'Strike-sensitivity',
  },
};

export function explainBSM(
  paramDiffs: ParamDiff[],
  outputDiffs: OutputDiff[],
): string {
  const primary = paramDiffs.reduce((b, c) => Math.abs(c.contribution) > Math.abs(b.contribution) ? c : b, paramDiffs[0]);
  const priceDiff = outputDiffs.find(d => d.key === 'callPrice') ?? outputDiffs[0];
  if (!primary || !priceDiff) return '';

  const greekName = BSM_CONFIG.greekMap?.[primary.param] ?? primary.label;
  const pctOfTotal = primary.contributionPct.toFixed(0);

  let narrative = `Option price ${direction(priceDiff.delta)} by ${fmt(Math.abs(priceDiff.delta))} (${fmtPct(priceDiff.pctChange)})`;
  narrative += ` mainly because ${primary.label} ${direction(primary.absoluteChange)}`;
  narrative += ` from ${fmt(primary.baseline, primary.param === 'sigma' || primary.param === 'r' ? 1 : 0)}`;
  narrative += ` to ${fmt(primary.current, primary.param === 'sigma' || primary.param === 'r' ? 1 : 0)}.`;
  narrative += ` The ${greekName} contribution accounted for ~${pctOfTotal}% of the total price movement.`;

  return narrative;
}

export const BSM_INSIGHT =
  'Near-the-money options exhibit maximum Vega and Gamma because the probability density N(d₁) peaks where S ≈ K. ' +
  'Small volatility changes create outsized price swings when the option is At-The-Money with moderate time to expiry. ' +
  'Theta (time decay) accelerates as expiration approaches, especially for ATM contracts. ' +
  'Deep in-the-money options behave more like the underlying stock (Delta ≈ 1), making them less sensitive to volatility.';

// ── Markowitz / Portfolio Optimization ────────────────────────────────────────

export const MARKOWITZ_CONFIG: ModelExplanationConfig = {
  modelId: 'PORTFOLIO_OPTIMIZATION',
  domain: 'portfolio',
  paramLabels: {
    nAssets: 'Universe Size',
    riskAversion: 'Risk Aversion (λ)',
    targetReturn: 'Target Return',
    mu: 'Expected Returns',
    sigma: 'Covariance Matrix',
  },
  outputLabels: {
    portfolioReturn: 'Portfolio Return',
    portfolioVol: 'Portfolio Volatility',
    sharpeRatio: 'Sharpe Ratio',
  },
};

export function explainMarkowitz(
  paramDiffs: ParamDiff[],
  outputDiffs: OutputDiff[],
): string {
  const primary = paramDiffs.reduce((b, c) => Math.abs(c.contribution) > Math.abs(b.contribution) ? c : b, paramDiffs[0]);
  const sharpeDiff = outputDiffs.find(d => d.key === 'sharpeRatio') ?? outputDiffs[0];
  if (!primary || !sharpeDiff) return '';

  let narrative = `Sharpe ratio ${direction(sharpeDiff.delta)} from ${sharpeDiff.baseline.toFixed(2)} to ${sharpeDiff.current.toFixed(2)}`;
  narrative += ` primarily due to ${primary.label} ${direction(primary.absoluteChange)}.`;
  narrative += ` This parameter contributed ~${primary.contributionPct.toFixed(0)}% to the total change.`;

  return narrative;
}

export const MARKOWITZ_INSIGHT =
  'The efficient frontier is most sensitive to correlation assumptions because portfolio variance depends on ' +
  'pairwise covariances. When asset correlations rise, diversification benefits erode and the minimum-variance ' +
  'boundary shifts upward. Risk aversion (λ) directly controls the trade-off between return and variance — ' +
  'higher λ pushes the optimal portfolio toward lower-volatility assets.';

// ── Nelson-Siegel / Yield Curve ───────────────────────────────────────────────

export const NELSON_SIEGEL_CONFIG: ModelExplanationConfig = {
  modelId: 'NELSON_SIEGEL',
  domain: 'fixed_income',
  paramLabels: {
    lambda: 'Decay Rate (λ)',
    ridge: 'Ridge Regularization',
    beta0: 'Level Factor (β₀)',
    beta1: 'Slope Factor (β₁)',
    beta2: 'Curvature Factor (β₂)',
  },
  outputLabels: {
    rmse: 'RMSE',
    mae: 'MAE',
    beta0: 'Level (β₀)',
    beta1: 'Slope (β₁)',
    beta2: 'Curvature (β₂)',
  },
};

export function explainNelsonSiegel(
  paramDiffs: ParamDiff[],
  outputDiffs: OutputDiff[],
): string {
  const rmseDiff = outputDiffs.find(d => d.key === 'rmse');
  const primary = paramDiffs.reduce((b, c) => Math.abs(c.contribution) > Math.abs(b.contribution) ? c : b, paramDiffs[0]);
  if (!primary) return '';

  let narrative = `Yield curve calibration ${rmseDiff ? (rmseDiff.delta > 0 ? 'degraded' : 'improved') : 'changed'}`;
  if (rmseDiff) narrative += ` (RMSE ${direction(rmseDiff.delta)} by ${Math.abs(rmseDiff.delta).toFixed(4)})`;
  narrative += ` mainly because ${primary.label} ${direction(primary.absoluteChange)}.`;
  narrative += ` This factor contributed ~${primary.contributionPct.toFixed(0)}% to the total calibration shift.`;

  return narrative;
}

export const NELSON_SIEGEL_INSIGHT =
  'The Nelson-Siegel model decomposes the yield curve into three factors: Level (β₀, long-term rate), ' +
  'Slope (β₁, term spread), and Curvature (β₂, medium-term hump). The decay parameter λ controls how quickly ' +
  'the slope and curvature factors load across maturities — small λ gives slow decay (long-term loading), ' +
  'large λ gives fast decay (short-term loading). RMSE measures the average fitting error across all tenors.';

// ── Value-at-Risk ─────────────────────────────────────────────────────────────

export const VAR_CONFIG: ModelExplanationConfig = {
  modelId: 'VALUE_AT_RISK',
  domain: 'risk',
  paramLabels: {
    v0: 'Portfolio Value',
    alpha: 'Confidence Level',
    horizon: 'Holding Period (days)',
    sigma: 'Annual Volatility',
    mu: 'Annual Return',
  },
  outputLabels: {
    varFinal: 'Value-at-Risk',
    cvarFinal: 'Expected Shortfall (CVaR)',
    varPct: 'VaR (% of portfolio)',
  },
};

export function explainVaR(
  paramDiffs: ParamDiff[],
  outputDiffs: OutputDiff[],
): string {
  const varDiff = outputDiffs.find(d => d.key === 'varFinal') ?? outputDiffs[0];
  const primary = paramDiffs.reduce((b, c) => Math.abs(c.contribution) > Math.abs(b.contribution) ? c : b, paramDiffs[0]);
  if (!primary || !varDiff) return '';

  let narrative = `Value-at-Risk ${direction(varDiff.delta)} by ${fmt(Math.abs(varDiff.delta))} (${fmtPct(varDiff.pctChange)})`;
  narrative += ` primarily because ${primary.label} ${direction(primary.absoluteChange)} from ${fmt(primary.baseline, primary.param === 'v0' ? 0 : 2)} to ${fmt(primary.current, primary.param === 'v0' ? 0 : 2)}.`;
  narrative += ` This parameter contributed ~${primary.contributionPct.toFixed(0)}% to the total risk change.`;

  return narrative;
}

export const VAR_INSIGHT =
  'Parametric VaR assumes normally distributed returns. In practice, financial returns exhibit fat tails ' +
  '(leptokurtosis) and volatility clustering, causing parametric VaR to underestimate tail risk. ' +
  'Expected Shortfall (CVaR) captures the average loss beyond VaR, providing a more conservative risk measure. ' +
  'The Basel regulatory zones (GREEN/AMBER/RED) flag when exception counts exceed backtesting thresholds.';

// ── Generic Fallback ──────────────────────────────────────────────────────────

export function genericExplanation(
  paramDiffs: ParamDiff[],
  outputDiffs: OutputDiff[],
): string {
  const primary = paramDiffs.reduce((b, c) => Math.abs(c.contribution) > Math.abs(b.contribution) ? c : b, paramDiffs[0]);
  const mainOutput = outputDiffs[0];
  if (!primary || !mainOutput) return '';

  let narrative = `${mainOutput.label} ${direction(mainOutput.delta)} by ${fmt(Math.abs(mainOutput.delta))} (${fmtPct(mainOutput.pctChange)})`;
  narrative += ` mainly because ${primary.label} ${direction(primary.absoluteChange)} from ${fmt(primary.baseline)} to ${fmt(primary.current)}.`;
  narrative += ` This parameter contributed ~${primary.contributionPct.toFixed(0)}% of the total change.`;

  return narrative;
}

export const GENERIC_INSIGHT =
  'The model output is driven by the interaction of multiple input parameters. ' +
  'Sensitivity analysis identifies which parameter changes have the largest first-order effect. ' +
  'Non-linear responses (high elasticity) indicate the model operates near an inflection point.';

// ── Registry ─────────────────────────────────────────────────────────────────

export const MODEL_EXPLANATIONS: Record<string, {
  config: ModelExplanationConfig;
  narrate: (paramDiffs: ParamDiff[], outputDiffs: OutputDiff[]) => string;
  insight: string;
}> = {
  BLACK_SCHOLES: { config: BSM_CONFIG, narrate: explainBSM, insight: BSM_INSIGHT },
  PORTFOLIO_OPTIMIZATION: { config: MARKOWITZ_CONFIG, narrate: explainMarkowitz, insight: MARKOWITZ_INSIGHT },
  NELSON_SIEGEL: { config: NELSON_SIEGEL_CONFIG, narrate: explainNelsonSiegel, insight: NELSON_SIEGEL_INSIGHT },
  VALUE_AT_RISK: { config: VAR_CONFIG, narrate: explainVaR, insight: VAR_INSIGHT },
};

export function getModelExplanation(modelId: string): {
  config: ModelExplanationConfig;
  narrate: (paramDiffs: ParamDiff[], outputDiffs: OutputDiff[]) => string;
  insight: string;
} | null {
  return MODEL_EXPLANATIONS[modelId] ?? null;
}
