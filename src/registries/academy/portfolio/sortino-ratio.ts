// ============================================================================
// Academy dossier — SORTINO_RATIO
// ============================================================================
import type { AcademyDossier } from '../index';
import { DOMAIN_COLORS } from '../../../shared/types/newModels';

const dossier: AcademyDossier = {
  id: 'SORTINO_RATIO',
  name: 'Sortino Ratio Optimization',
  domain: 'Portfolio Construction & Risk Management',
  domainColor: DOMAIN_COLORS['Portfolio Construction & Risk Management'],
  theoreticalContext: `The Sortino Ratio, introduced by Frank Sortino and Pieter van der Meer in 1991, extends the Sharpe Ratio by replacing total volatility (standard deviation) with downside deviation — measuring only the dispersion of returns that fall below a Minimum Acceptable Return (MAR). The fundamental insight is that upside volatility is not risk but rather the source of returns that investors seek, so penalizing it equally with downside volatility is inappropriate for asymmetric return distributions. Formally, S = (R_p − MAR) / σ_d, where σ_d = √(E[min(R_t − MAR, 0)²]) captures only the second lower partial moment of the return distribution. This makes the Sortino Ratio the natural performance metric for strategies with skewed or fat-tailed return profiles, including hedge funds, options-based strategies, and leveraged portfolios where upside jumps contribute to total variance but are not true "risk." In portfolio optimization, maximizing the Sortino Ratio produces allocations that are robust to downside scenarios while preserving full upside capture — a property that mean-variance optimization cannot guarantee because it treats all deviations from the mean as equally undesirable.`,
  baselineAssumptions: [
    'The Minimum Acceptable Return (MAR) is a known, constant threshold representing the investor\'s return floor — returns below MAR are considered "bad" risk.',
    'Upside deviations (returns above MAR) are beneficial and should not be penalized — only downside semi-deviation enters the denominator.',
    'The return distribution is not necessarily symmetric; the Sortino Ratio is valid for skewed, fat-tailed, or multimodal distributions.',
    'Returns are i.i.d. over the evaluation period, making the empirical downside deviation a consistent estimator of the population parameter.',
    'The MAR is typically set at the risk-free rate, zero, or a target return — the choice of MAR affects the ratio but not its mathematical validity.',
    'The optimization objective is to maximize (R_p − MAR) / σ_d subject to weight constraints.',
  ],
  mathematicalFoundation: [
    'S = \\frac{R_p - \\text{MAR}}{\\sigma_d} \\quad \\text{(Sortino Ratio definition)}',
    '\\sigma_d = \\sqrt{\\frac{1}{T} \\sum_{t=1}^T \\min(R_t - \\text{MAR}, 0)^2} \\quad \\text{(downside deviation)}',
    '\\sigma_u = \\sqrt{\\frac{1}{T} \\sum_{t=1}^T \\max(R_t - \\text{MAR}, 0)^2} \\quad \\text{(upside semi-deviation)}',
    'w^* = \\arg\\max_w \\frac{w^T \\mu - \\text{MAR}}{\\sqrt{\\frac{1}{T}\\sum_{t=1}^T \\min(w^T R_t - \\text{MAR}, 0)^2}}',
    '\\text{Sortino Ratio} \\geq \\text{Sharpe Ratio} \\quad \\text{for negatively skewed distributions (typically)}',
    '\\text{Downside Ratio} = \\frac{\\sigma_d}{\\sigma_u} \\quad \\text{(asymmetry measure; < 1 = favorable skew)}',
  ],
  implementationCode: `import numpy as np
from scipy.optimize import minimize

def sortino_ratio_optimize(
    returns: np.ndarray,
    mar: float = 0.02,
    allow_short: bool = False,
) -> dict:
    """
    Maximum Sortino Ratio portfolio optimization.

    Parameters
    ----------
    returns    : np.ndarray — T x n matrix of historical asset returns
    mar        : float      — minimum acceptable return (MAR, per period)
    allow_short: bool       — whether negative weights are permitted

    Returns
    -------
    dict with: weights, sortino_ratio, downside_deviation, upside_deviation,
               sharpe_comparison, mar, portfolio_returns
    """
    T, n = returns.shape

    def downside_deviation(w):
        port_returns = returns @ w
        downside = np.minimum(port_returns - mar, 0)
        return np.sqrt(np.mean(downside ** 2))

    def neg_sortino(w):
        port_return = np.mean(returns @ w)  # annualize separately
        dd = downside_deviation(w)
        if dd < 1e-12:
            return 0.0  # avoid division by zero
        return -(port_return - mar) / dd

    bounds = [(0.0, 1.0)] * n if not allow_short else [(-1.0, 1.0)] * n
    constraints = [{"type": "eq", "fun": lambda w: np.sum(w) - 1.0}]
    x0 = np.ones(n) / n

    result = minimize(
        neg_sortino, x0, method="SLSQP",
        bounds=bounds, constraints=constraints,
        options={"maxiter": 1000, "ftol": 1e-14},
    )

    w = result.x
    port_returns = returns @ w
    port_mean = np.mean(port_returns)
    dd = downside_deviation(w)
    sortino = (port_mean - mar) / dd if dd > 1e-12 else 0.0

    # Upside semi-deviation for comparison
    upside = np.maximum(port_returns - mar, 0)
    ud = np.sqrt(np.mean(upside ** 2))

    # Sharpe for comparison
    port_std = np.std(port_returns, ddof=1)
    sharpe = (port_mean - mar) / port_std if port_std > 0 else 0.0

    return {
        "weights": w,
        "sortino_ratio": sortino,
        "downside_deviation": dd,
        "upside_deviation": ud,
        "downside_ratio": dd / ud if ud > 0 else 1.0,
        "sharpe_ratio": sharpe,
        "portfolio_return": port_mean,
        "portfolio_vol": port_std,
        "mar": mar,
        "portfolio_returns": port_returns,
    }
`,
  inputOutputSpec: [
    { input: 'returns — T x n matrix of historical asset returns (each column is one asset)', output: 'weights — optimal portfolio weights maximizing the Sortino Ratio' },
    { input: 'mar — minimum acceptable return threshold per period (e.g. daily or monthly)', output: 'sortino_ratio — maximum achievable Sortino Ratio at optimal weights' },
    { input: 'allow_short — whether negative weights are allowed in the optimized portfolio', output: 'downside_deviation — downside semi-standard deviation at optimal weights' },
    { input: '(implicit) — MAR choice affects which downside returns are penalized', output: 'upside_deviation — upside semi-standard deviation (for asymmetry comparison)' },
    { input: '(implicit) — number of assets n and periods T determine optimization difficulty', output: 'sharpe_ratio — Sharpe Ratio at the same optimal weights for direct comparison' },
    { input: '(implicit) — SLSQP solver enforces the budget constraint Σw_i = 1', output: 'portfolio_returns — full return series of the optimized portfolio' },
  ],
  failureModes: [
    { condition: 'All returns are above MAR (no downside observations)', consequence: 'Downside deviation is zero; Sortino Ratio is undefined (division by zero)', mitigation: 'Set a minimum downside deviation floor at 1e-8; use a slightly negative MAR if all returns are non-negative' },
    { condition: 'MAR is set too high (> 90th percentile of returns)', consequence: 'Almost all observations are classified as "downside"; Sortino degenerates into a constant-shifted Sharpe ratio', mitigation: 'Set MAR at the risk-free rate, zero, or the median return; validate MAR is within the interquartile range of observed returns' },
    { condition: 'Very few downside observations (T × downside frequency < 30)', consequence: 'Downside deviation estimate is unreliable with wide confidence intervals; optimization is unstable', mitigation: 'Use a longer lookback period (≥ 5 years of monthly data); apply Bayesian shrinkage of downside deviation toward total volatility' },
    { condition: 'Extreme positive outliers inflate upside deviation disproportionately', consequence: 'The ratio σ_d/σ_u becomes very small; the optimization overweights assets with convex payoff structures', mitigation: 'Winsorize returns at the 1st/99th percentile before computing semi-deviations; apply maximum weight constraints per asset' },
    { condition: 'Negative correlation between MAR and realized portfolio returns', consequence: 'The Sortino Ratio overweights assets that have consistently low returns just above MAR, missing genuine growth opportunities', mitigation: 'Use the risk-free rate as MAR rather than an arbitrary positive target; supplement Sortino with Calmar ratio (return / max drawdown)' },
  ],
};

export default dossier;
