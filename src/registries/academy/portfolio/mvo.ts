// ============================================================================
// Academy dossier — MVO
// ============================================================================
import type { AcademyDossier } from '../index';
import { DOMAIN_COLORS } from '../../../shared/types/newModels';

const dossier: AcademyDossier = {
  id: 'MVO',
  name: 'Markowitz Mean-Variance Optimization',
  domain: 'Portfolio Construction & Risk Management',
  domainColor: DOMAIN_COLORS['Portfolio Construction & Risk Management'],
  theoreticalContext: `Modern Portfolio Theory (MPT), introduced by Harry Markowitz in his seminal 1952 paper "Portfolio Selection," formalized the trade-off between risk and return in investment decisions. Markowitz demonstrated that by combining assets with imperfect correlations, investors can construct portfolios that offer the maximum expected return for a given level of risk, or equivalently, the minimum risk for a given expected return. The set of all such optimal portfolios traces the efficient frontier in risk-return space. The mathematics reduce to a quadratic optimization problem: minimizing portfolio variance subject to target return and budget constraints. MPT's key insight — that portfolio risk depends not on the weighted average of individual asset risks but on the covariances between assets — established the theoretical foundation for diversification. Despite practical limitations including estimation error in expected returns and covariances, the mean-variance framework remains the core paradigm for asset allocation, risk budgeting, and portfolio construction across institutional asset management.`,
  baselineAssumptions: [
    'Investors are rational, risk-averse, and make decisions based solely on the first two moments of portfolio return distributions (mean and variance).',
    'All asset returns are jointly elliptically distributed (e.g., multivariate normal), making mean-variance analysis fully consistent with expected utility maximization.',
    'The input parameters — expected returns, variances, and pairwise covariances — are known with certainty (or can be accurately estimated).',
    'Investors face no taxes, transaction costs, or liquidity constraints that would impede portfolio rebalancing to optimal weights.',
    'All investors share a common single-period investment horizon, ignoring multi-period dynamic considerations.',
    'Assets are perfectly divisible, and short positions are either unrestricted or subject only to specified constraints.',
    'No market frictions, price impact, or execution costs; all positions can be established at current market prices.',
    'The covariance matrix is positive definite and invertible, ensuring a unique global minimum variance portfolio exists.',
  ],
  mathematicalFoundation: [
    '\\min_w w^T \\Sigma w \\quad \\text{s.t. } w^T \\mu = \\mu_p, \\quad w^T 1 = 1',
    '\\Sigma_{ij} = \\rho_{ij} \\sigma_i \\sigma_j \\quad \\text{(covariance matrix decomposition)}',
    '\\sigma_p^2 = w^T \\Sigma w = \\sum_{i=1}^n \\sum_{j=1}^n w_i w_j \\sigma_{ij}',
    'w_{\\text{GMV}} = \\frac{\\Sigma^{-1} 1}{1^T \\Sigma^{-1} 1} \\quad \\text{(global minimum variance weights)}',
    '\\text{Sharpe}_{\\text{Tangency}} = \\max_w \\frac{w^T \\mu - r_f}{\\sqrt{w^T \\Sigma w}}',
    'w_{\\text{Tan}} = \\frac{\\Sigma^{-1} (\\mu - r_f 1)}{1^T \\Sigma^{-1} (\\mu - r_f 1)} \\quad \\text{(tangency portfolio weights)}',
    '\\text{Efficient Frontier: } \\sigma_p(\\mu_p) = \\sqrt{\\frac{A\\mu_p^2 - 2B\\mu_p + C}{\\Delta}}',
    '\\text{where } A = 1^T\\Sigma^{-1}1, B = 1^T\\Sigma^{-1}\\mu, C = \\mu^T\\Sigma^{-1}\\mu, \\Delta = AC - B^2',
  ],
  implementationCode: `import numpy as np
import pandas as pd
from typing import Optional, Tuple

def mean_variance_optimize(expected_returns: np.ndarray, cov_matrix: np.ndarray,
                          target_return: Optional[float] = None,
                          risk_free_rate: float = 0.0,
                          allow_short: bool = False,
                          bounds: Optional[list] = None):
    \"\"\"
    Mean-Variance Optimization via quadratic programming.

    Parameters
    ----------
    expected_returns : np.ndarray — vector of n expected asset returns
    cov_matrix       : np.ndarray — n x n covariance matrix
    target_return    : float      — desired portfolio return (None = max Sharpe)
    risk_free_rate   : float      — risk-free rate for Sharpe maximization
    allow_short      : bool       — if False, impose w >= 0
    bounds           : list       — list of (min, max) bounds per asset

    Returns
    -------
    dict with keys: weights (allocations), ret (expected return),
                    risk (volatility), sharpe (ratio)
    \"\"\"
    n = len(expected_returns)

    # Set bounds
    if bounds is None:
        bounds = [(0.0, 1.0) if not allow_short else (-1.0, 1.0)] * n

    if target_return is not None:
        # Minimize variance for target return
        from scipy.optimize import minimize

        def portfolio_var(w):
            return w.T @ cov_matrix @ w

        constraints = [
            {"type": "eq", "fun": lambda w: np.sum(w) - 1.0},
            {"type": "eq", "fun": lambda w: w.T @ expected_returns - target_return}
        ]
        result = minimize(portfolio_var, x0=np.ones(n) / n,
                          bounds=bounds, constraints=constraints,
                          method="SLSQP", options={"ftol": 1e-12, "maxiter": 1000})
        weights = result.x
    else:
        # Maximize Sharpe ratio
        from scipy.optimize import minimize

        def neg_sharpe(w):
            ret = w.T @ expected_returns
            risk = np.sqrt(w.T @ cov_matrix @ w)
            return -(ret - risk_free_rate) / risk

        constraints = [{"type": "eq", "fun": lambda w: np.sum(w) - 1.0}]
        result = minimize(neg_sharpe, x0=np.ones(n) / n,
                          bounds=bounds, constraints=constraints,
                          method="SLSQP", options={"ftol": 1e-12, "maxiter": 1000})
        weights = result.x

    port_ret = weights.T @ expected_returns
    port_risk = np.sqrt(weights.T @ cov_matrix @ weights)
    sharpe = (port_ret - risk_free_rate) / port_risk if port_risk > 0 else 0.0

    return {"weights": weights, "return": port_ret, "risk": port_risk, "sharpe": sharpe}

def efficient_frontier(expected_returns: np.ndarray, cov_matrix: np.ndarray,
                       n_points: int = 50, allow_short: bool = False):
    \"\"\"
    Generate the full efficient frontier from GMV to max-return portfolio.
    \"\"\"
    n = len(expected_returns)
    bounds = [(0.0, 1.0) if not allow_short else (-1.0, 1.0)] * n

    # GMV portfolio
    gmv = mean_variance_optimize(expected_returns, cov_matrix, allow_short=allow_short)
    max_ret = expected_returns.max()

    frontiers = []
    for target in np.linspace(gmv["return"], max_ret, n_points):
        try:
            result = mean_variance_optimize(expected_returns, cov_matrix, target_return=target, allow_short=allow_short)
            frontiers.append({"return": target, "risk": result["risk"]})
        except Exception:
            continue
    return frontiers

def black_litterman_combine(prior_returns: np.ndarray, cov_matrix: np.ndarray,
                           views: np.ndarray, view_assets: list,
                           view_confidences: np.ndarray, tau: float = 0.05):
    \"\"\"
    Black-Litterman Bayesian blend of CAPM equilibrium returns with investor views.
    \"\"\"
    n = len(prior_returns)
    tau_sigma = tau * cov_matrix

    # View specification matrix P (k x n)
    k = len(view_assets)
    P = np.zeros((k, n))
    for i, assets in enumerate(view_assets):
        for a in assets:
            P[i, a] = 1.0 / len(assets)

    # Uncertainty of views (diagonal)
    Omega = np.diag(1.0 / view_confidences)

    # Posterior returns
    M_inv = np.linalg.inv(np.linalg.inv(tau_sigma) + P.T @ Omega @ P)
    post = M_inv @ (np.linalg.inv(tau_sigma) @ prior_returns + P.T @ Omega @ views)
    post_cov = cov_matrix + M_inv
    return {"posterior_returns": post, "posterior_cov": post_cov}`,
  inputOutputSpec: [
    { input: 'expected_returns — n-vector of asset expected returns (annualized)', output: 'weights — optimal portfolio allocation weights for each asset' },
    { input: 'cov_matrix — n x n positive-definite covariance matrix', output: 'return — expected portfolio return (annualized) at optimal weights' },
    { input: 'target_return — desired portfolio return (None = max Sharpe)', output: 'risk — portfolio standard deviation (annualized) at optimal weights' },
    { input: 'risk_free_rate — risk-free rate for Sharpe ratio computation', output: 'sharpe — portfolio Sharpe ratio at optimal weights' },
    { input: 'allow_short — whether negative weights are permitted', output: 'frontier — list of {return, risk} points tracing the efficient frontier' },
    { input: 'bounds — per-asset weight constraints (list of (min, max) tuples)', output: 'posterior_returns (BL) — Black-Litterman posterior expected returns' },
  ],
  failureModes: [
    { condition: 'Ill-conditioned covariance matrix (near-singular, condition number > 1e6)', consequence: 'Matrix inversion becomes numerically unstable; weights exhibit extreme leverage and sign oscillation', mitigation: 'Apply shrinkage estimation (Ledoit-Wolf) or pseudo-inverse (SVD truncation); use a risk-factor model to reduce dimensionality' },
    { condition: 'Extreme estimation error in expected returns', consequence: 'Maximizing Sharpe ratio produces concentrated, unstable weights with poor out-of-sample performance (the "Markowitz curse")', mitigation: 'Use Black-Litterman Bayesian shrinkage toward cap-weighted equilibrium; impose diversification constraints (max weight < 10%)' },
    { condition: 'Nearly collinear assets (correlation > 0.99)', consequence: 'Covariance matrix is numerically singular; optimization weights become non-unique and arbitrary', mitigation: 'Detect and merge highly correlated assets; apply regularization (ridge penalty) to the covariance matrix' },
    { condition: 'Target return set beyond achievable range', consequence: 'Quadratic programming solver fails with infeasible constraint; no solution exists', mitigation: 'Compute the maximum achievable return from the asset universe first; set target_return to max_return * 0.99 as a practical upper bound' },
    { condition: 'Short-selling constraints with high return dispersion', consequence: 'The no-short-constraint frontier collapses; many assets receive exactly zero weight, reducing diversification', mitigation: 'Allow partial shorting through box-constrained optimization with -0.5 floor; use unconstrained optimization followed by clipping and re-normalization' },
    { condition: 'Regime-dependent correlation structure (crisis correlations)', consequence: 'Historical covariance estimate understates tail dependence; the optimal portfolio fails precisely when diversification is most needed', mitigation: 'Use regime-switching covariance models (Markov-switching or threshold correlations); stress-test with worst-case correlation scenarios' },
  ],
};

export default dossier;
