// ============================================================================
// Academy dossier — CAPM
// ============================================================================
import type { AcademyDossier } from '../index';
import { DOMAIN_COLORS } from '../../../shared/types/newModels';

const dossier: AcademyDossier = {
  id: 'CAPM',
  name: 'Capital Asset Pricing Model (CAPM)',
  domain: 'Macro & Cross-Sectional Factor Models',
  domainColor: DOMAIN_COLORS['Macro & Cross-Sectional Factor Models'],
  theoreticalContext: `The Capital Asset Pricing Model (CAPM), developed by William Sharpe (1964), John Lintner (1965), and Jan Mossin (1966), extends Harry Markowitz's mean-variance portfolio theory into an equilibrium pricing framework. CAPM posits that in a frictionless market where all investors share identical investment horizons and expectations, the expected return of any asset is linearly related to its systematic risk, measured by beta (β). The model predicts that only undiversifiable market risk is priced in equilibrium — idiosyncratic risk carries zero risk premium because it can be eliminated through diversification. CAPM remains the foundational benchmark for estimating the cost of equity capital, evaluating portfolio manager performance (via Jensen's alpha), and conducting event studies in empirical corporate finance. Despite extensive empirical challenges — including the low-beta anomaly, size and value effects documented by Fama and French, and cross-sectional return predictability unexplained by market beta alone — CAPM persists as the theoretical starting point for asset pricing pedagogy and practice.`,
  baselineAssumptions: [
    'Investors are risk-averse and seek to maximize expected utility of terminal wealth using mean-variance criteria over a single-period horizon.',
    'All investors have homogeneous expectations about asset return distributions (identical means, variances, and covariances).',
    'Capital markets are perfectly competitive and frictionless — no taxes, transaction costs, or borrowing/lending restrictions exist.',
    'All assets are infinitely divisible and tradeable, with no private information or information asymmetry among participants.',
    'There exists a risk-free asset offering a known, constant return, and investors can borrow and lend unlimited amounts at this rate.',
    'Asset quantities are fixed in the short run, and all investors are price-takers with no individual ability to influence market prices.',
    'Returns are joint-normally distributed, ensuring that mean-variance analysis fully captures investor risk preferences.',
    'Unlimited short selling is permitted, and asset holdings are not subject to any institutional or regulatory constraints.',
  ],
  mathematicalFoundation: [
    'E(R_i) = R_f + \\beta_i (E(R_m) - R_f)',
    '\\beta_i = \\frac{\\text{Cov}(R_i, R_m)}{\\text{Var}(R_m)} = \\frac{\\sigma_{im}}{\\sigma_m^2}',
    'E(R_m) - R_f = \\text{Market Risk Premium (MRP)}',
    'R_i - R_f = \\alpha_i + \\beta_i (R_m - R_f) + \\epsilon_i \\quad \\text{(ex-post return decomposition)}',
    '\\text{Sharpe Ratio} = \\frac{E(R_p) - R_f}{\\sigma_p} \\leq \\frac{E(R_m) - R_f}{\\sigma_m}',
    '\\text{Security Market Line (SML): } \\bar{R}_i = R_f + (\\bar{R}_m - R_f) \\beta_i',
    "\\alpha_i = (R_i - R_f) - \\beta_i (R_m - R_f) \\quad \\text{(Jensen's alpha)}",
    't(\\alpha_i) = \\frac{\\hat{\\alpha}_i}{\\text{SE}(\\hat{\\alpha}_i)} \\sim t_{n-2} \\quad \\text{(alpha significance test)}',
  ],
  implementationCode: `import numpy as np
import pandas as pd
from scipy import stats

def capm_estimate(asset_returns: np.ndarray, market_returns: np.ndarray, rf_rate: float = 0.0, annualize: bool = True):
    \"\"\"
    Estimate CAPM parameters via OLS regression.

    Parameters
    ----------
    asset_returns : np.ndarray  — periodic returns of the asset
    market_returns : np.ndarray — periodic returns of the market proxy
    rf_rate       : float      — risk-free rate (same period as returns)
    annualize     : bool       — if True, annualize risk premium output

    Returns
    -------
    dict with keys: alpha, beta, r_squared, t_stat_alpha, t_stat_beta, p_value_alpha, p_value_beta, se_alpha, se_beta
    \"\"\"
    excess_asset = asset_returns - rf_rate
    excess_mkt   = market_returns - rf_rate
    X = np.column_stack([np.ones_like(excess_mkt), excess_mkt])
    coef, residuals, rank, s = np.linalg.lstsq(X, excess_asset, rcond=None)
    n = len(excess_asset)
    dof = n - 2
    mse = np.sum(residuals ** 2) / dof
    var_beta = mse / (np.sum((excess_mkt - excess_mkt.mean()) ** 2))
    var_alpha = mse * (1.0 / n + excess_mkt.mean() ** 2 / np.sum((excess_mkt - excess_mkt.mean()) ** 2))
    alpha, beta = coef[0], coef[1]
    se_alpha, se_beta = np.sqrt(var_alpha), np.sqrt(var_beta)
    t_alpha, t_beta = alpha / se_alpha, beta / se_beta
    p_alpha = 2 * (1 - stats.t.cdf(abs(t_alpha), dof))
    p_beta  = 2 * (1 - stats.t.cdf(abs(t_beta), dof))
    r_squared = 1 - np.sum(residuals ** 2) / np.sum((excess_asset - excess_asset.mean()) ** 2)
    factor = 12 if annualize else 1  # monthly to annual
    return {
        "alpha": alpha * factor, "beta": beta, "r_squared": r_squared,
        "t_stat_alpha": t_alpha, "t_stat_beta": t_beta,
        "p_value_alpha": p_alpha, "p_value_beta": p_beta,
        "se_alpha": se_alpha, "se_beta": se_beta
    }

def capm_cost_of_equity(beta: float, expected_market_return: float, rf_rate: float) -> float:
    \"\"\"Compute E(R_i) = R_f + beta * MRP\"\"\"
    return rf_rate + beta * (expected_market_return - rf_rate)

def fama_macbeth_cross_section(asset_returns: pd.DataFrame, factor_returns: pd.DataFrame, min_periods: int = 60):
    \"\"\"
    Two-pass Fama-MacBeth procedure for testing whether beta is priced.
    Stage 1: Time-series regression for each asset to estimate betas.
    Stage 2: Cross-sectional regression each period of returns on estimated betas.
    \"\"\"
    n_assets = asset_returns.shape[1]
    betas = np.empty(n_assets)
    for i in range(n_assets):
        y = asset_returns.iloc[:, i].values
        X = np.column_stack([np.ones_like(y), factor_returns.values.ravel()])
        coef = np.linalg.lstsq(X, y, rcond=None)[0]
        betas[i] = coef[1]
    t = asset_returns.shape[0]
    gamma = np.empty(t)
    for period in range(t):
        y_cross = asset_returns.iloc[period, :].values
        X_cross = np.column_stack([np.ones(n_assets), betas])
        coef = np.linalg.lstsq(X_cross, y_cross, rcond=None)[0]
        gamma[period] = coef[1]
    gamma_bar = gamma.mean()
    se = gamma.std(ddof=1) / np.sqrt(t)
    t_stat = gamma_bar / se
    return {"risk_premium": gamma_bar, "se": se, "t_statistic": t_stat}`,
  inputOutputSpec: [
    { input: 'asset_returns — 1D array of periodic asset returns (e.g., daily or monthly)', output: 'alpha — estimated abnormal return (Jensen\'s alpha), annualized if requested' },
    { input: 'market_returns — 1D array of periodic market proxy returns (same frequency)', output: 'beta — estimated systematic risk coefficient' },
    { input: 'rf_rate — risk-free rate matching the return periodicity (default 0.0)', output: 'r_squared — proportion of asset variance explained by market exposure' },
    { input: 'annualize — boolean flag to scale outputs to annual terms (default True)', output: 't_stat_alpha, t_stat_beta — t-statistics for alpha and beta significance tests' },
    { input: 'min_periods (Fama-MacBeth) — minimum periods for first-stage estimation', output: 'p_value_alpha, p_value_beta — two-sided p-values against the null of zero' },
    { input: 'factor_returns (Fama-MacBeth) — DataFrame of factor returns per period', output: 'risk_premium — estimated market risk premium from second-stage regression' },
  ],
  failureModes: [
    { condition: 'Insufficient time-series length (< 30 periods)', consequence: 'Beta estimates become unreliable with wide confidence intervals exceeding ±0.5', mitigation: 'Require minimum 36 monthly or 252 daily observations; use Bayesian shrinkage toward 1.0 for short histories' },
    { condition: 'Non-stationary return distributions (regime shifts)', consequence: 'Rolling betas exhibit structural breaks that violate OLS stationarity assumptions', mitigation: 'Apply rolling-window estimation with 60-month windows or use Kalman-filter time-varying beta estimation' },
    { condition: 'Extreme market movements (outliers > 5 sigma)', consequence: 'OLS beta is disproportionately influenced by single observations, producing biased estimates', mitigation: 'Use robust regression (Huber or MM-estimator) with downweighted outliers or winsorize returns at the 1st/99th percentile' },
    { condition: 'Thin trading / non-synchronous observations', consequence: 'Beta estimates are biased downward (Scholes-Williams bias) for illiquid securities', mitigation: 'Apply Scholes-Williams or Dimson aggregated-beta corrections using lead/lag market return adjustments' },
    { condition: 'Heteroskedastic residuals (volatility clustering)', consequence: 'Standard errors are understated, inflating t-statistics and false positive alpha detection', mitigation: 'Report Newey-West heteroskedasticity-and-autocorrelation-consistent (HAC) standard errors' },
    { condition: 'Look-ahead bias in event study applications', consequence: 'Forward-looking information contaminates beta estimation period, producing spurious abnormal returns', mitigation: 'Estimate beta over a pure pre-event estimation window ending at least 1 month before the event date' },
  ],
};

export default dossier;
