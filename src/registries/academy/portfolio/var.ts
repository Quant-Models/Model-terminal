// ============================================================================
// Academy dossier — VAR
// ============================================================================
import type { AcademyDossier } from '../index';
import { DOMAIN_COLORS } from '../../../shared/types/newModels';

const dossier: AcademyDossier = {
  id: 'VAR',
  name: 'Value at Risk (VaR)',
  domain: 'Portfolio Construction & Risk Management',
  domainColor: DOMAIN_COLORS['Portfolio Construction & Risk Management'],
  theoreticalContext: `Value at Risk (VaR), standardized by the Basel Committee on Banking Supervision in 1996 and originally developed by J.P. Morgan's RiskMetrics division (1994), measures the maximum potential portfolio loss over a fixed time horizon at a specified confidence level α. For a given confidence α (typically 0.95 or 0.99), VaR answers: "What is the worst loss that will not be exceeded with probability α?" The parametric (variance-covariance) approach assumes normally distributed returns, yielding VaR_α = Φ^{-1}(α) · σ · √T − μ · T, where Φ^{-1} is the inverse normal CDF. While the parametric method is analytically tractable, it systematically underestimates tail risk for fat-tailed distributions — motivating the development of Monte Carlo simulation-based VaR, which draws N random paths and takes the empirical α-quantile. VaR is the dominant risk metric in bank regulatory capital computation (Basel II/III), portfolio risk reporting, and risk budgeting, though it has known theoretical limitations including failure to be a coherent risk measure (it is not sub-additive) and insensitivity to the shape of losses beyond the VaR threshold.`,
  baselineAssumptions: [
    'Portfolio returns are jointly normally distributed (parametric approach), with known mean μ and standard deviation σ.',
    'Returns are independent and identically distributed (i.i.d.) over the time horizon — no serial correlation or volatility clustering.',
    'The time horizon T is fixed and known, and the square-root-of-time scaling law σ√T is valid for aggregating daily VaR to T-day VaR.',
    'Portfolio composition and weights are constant over the horizon (no rebalancing or liquidity effects during the holding period).',
    'Transaction costs, bid-ask spreads, and market impact are negligible relative to the portfolio\'s market value.',
    'The risk-free rate and expected return are known and constant over the horizon period.',
  ],
  mathematicalFoundation: [
    '\\text{VaR}_\\alpha = \\Phi^{-1}(\\alpha) \\cdot \\sigma \\cdot \\sqrt{T} - \\mu \\cdot T',
    '\\text{VaR}_{0.95} = 1.645 \\cdot \\sigma \\cdot \\sqrt{T} - \\mu \\cdot T \\quad \\text{(parametric 95% VaR)}',
    '\\text{CVaR}_\\alpha = -\\frac{1}{1-\\alpha} \\int_\\alpha^1 F^{-1}(p) \\, dp \\quad \\text{(expected shortfall beyond VaR)}',
    '\\text{Dollar VaR} = V_0 \\cdot \\text{VaR}_\\alpha \\quad \\text{(loss in portfolio value terms)}',
    'F_{\\text{sim}}^{-1}(\\alpha) = \\text{empirical } \\alpha\\text{-quantile of } N \\text{ Monte Carlo draws}',
    '\\sigma_T = \\sigma_{\\text{daily}} \\cdot \\sqrt{T} \\quad \\text{(square-root-of-time scaling)}',
  ],
  implementationCode: `import numpy as np
from scipy.stats import norm

def value_at_risk(
    portfolio_value: float,
    daily_vol: float,
    horizon: int = 10,
    confidence: float = 0.95,
    daily_drift: float = 0.0005,
    n_simulations: int = 10000,
    seed: int = 42,
) -> dict:
    """
    Parametric and Monte Carlo Value at Risk.

    Parameters
    ----------
    portfolio_value : float — current portfolio value
    daily_vol       : float — daily return standard deviation
    horizon         : int   — holding period in days
    confidence      : float — VaR confidence level (e.g. 0.95)
    daily_drift     : float — expected daily return
    n_simulations   : int   — Monte Carlo sample count
    seed            : int   — random seed for reproducibility

    Returns
    -------
    dict with: var_parametric, var_mc, cvar_mc, dollar_var, loss_distribution
    """
    z_alpha = norm.ppf(confidence)

    # Parametric VaR
    horizon_vol = daily_vol * np.sqrt(horizon)
    horizon_drift = daily_drift * horizon
    var_parametric = z_alpha * horizon_vol - horizon_drift
    dollar_var = portfolio_value * var_parametric

    # Monte Carlo VaR
    rng = np.random.default_rng(seed)
    daily_returns = rng.normal(daily_drift, daily_vol, size=(n_simulations, horizon))
    cumulative_returns = np.prod(1 + daily_returns, axis=1) - 1
    loss_distribution = -cumulative_returns  # losses as positive numbers

    var_mc = np.percentile(loss_distribution, confidence * 100)
    tail_losses = loss_distribution[loss_distribution >= var_mc]
    cvar_mc = tail_losses.mean() if len(tail_losses) > 0 else var_mc

    return {
        "var_parametric": var_parametric,
        "var_mc": var_mc,
        "cvar_mc": cvar_mc,
        "dollar_var": dollar_var,
        "dollar_var_mc": portfolio_value * var_mc,
        "dollar_cvar_mc": portfolio_value * cvar_mc,
        "loss_distribution": loss_distribution,
        "horizon": horizon,
        "confidence": confidence,
    }
`,
  inputOutputSpec: [
    { input: 'portfolio_value — current total portfolio value in dollars', output: 'var_parametric — parametric VaR as a fraction of portfolio value' },
    { input: 'daily_vol — daily standard deviation of portfolio returns', output: 'var_mc — Monte Carlo VaR at the specified confidence level' },
    { input: 'horizon — holding period in trading days for the risk measure', output: 'cvar_mc — expected shortfall (CVaR) from Monte Carlo simulation' },
    { input: 'confidence — VaR confidence level (e.g. 0.95 for 95% or 0.99 for 99%)', output: 'dollar_var — VaR expressed as a dollar loss amount' },
    { input: 'daily_drift — expected daily portfolio return (annualize ÷ 252)', output: 'loss_distribution — full array of simulated losses for tail analysis' },
    { input: 'n_simulations — number of Monte Carlo paths to draw', output: 'dollar_cvar_mc — CVaR expressed as a dollar loss amount' },
  ],
  failureModes: [
    { condition: 'Fat-tailed return distribution (kurtosis > 3, normality violated)', consequence: 'Parametric VaR underestimates true tail risk by 30–50% for α = 0.99; backtest violation rate exceeds expected 1%', mitigation: 'Use Monte Carlo VaR with Student-t or historical bootstrap returns; apply Cornish-Fisher adjustment for skewness and excess kurtosis' },
    { condition: 'Volatility clustering (ARCH effects present in returns)', consequence: 'i.i.d. assumption is violated; VaR calculated at the wrong conditional volatility level', mitigation: 'Use GARCH(1,1)-conditional volatility as input to VaR; implement RiskMetrics EWMA with λ = 0.94 for adaptive volatility' },
    { condition: 'Very short historical sample (< 252 days)', consequence: 'Sample variance significantly underestimates true volatility; VaR is too optimistic', mitigation: 'Apply James-Stein or Black-Litterman shrinkage to the covariance matrix; use minimum 2 years of daily data for parametric VaR' },
    { condition: 'Portfolio contains options or nonlinear instruments', consequence: 'VaR computed from linear delta approximation ignores gamma and convexity effects in the tail', mitigation: 'Use full Monte Carlo revaluation of options at each simulated scenario; apply Delta-Gamma-VaR approximation for speed' },
    { condition: 'Simultaneous market-wide stress event (correlation spike to 1)', consequence: 'VaR models calibrated to normal conditions underestimate losses when diversification disappears', mitigation: 'Supplement VaR with stress testing using historical crisis periods (2008, 2020, 2022); apply stressed-covariance VaR (Basel III SREP)' },
  ],
};

export default dossier;
