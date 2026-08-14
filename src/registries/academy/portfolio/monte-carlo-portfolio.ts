// ============================================================================
// Academy dossier — MONTE_CARLO_PORTFOLIO
// ============================================================================
import type { AcademyDossier } from '../index';
import { DOMAIN_COLORS } from '../../../shared/types/newModels';

const dossier: AcademyDossier = {
  id: 'MONTE_CARLO_PORTFOLIO',
  name: 'Monte Carlo Portfolio Simulation',
  domain: 'Portfolio Construction & Risk Management',
  domainColor: DOMAIN_COLORS['Portfolio Construction & Risk Management'],
  theoreticalContext: `Monte Carlo portfolio simulation uses stochastic modeling to generate thousands of possible future return paths for a portfolio, enabling probabilistic analysis of terminal wealth distributions, risk metrics, and optimal allocation under uncertainty. The method was pioneered in finance by Phelim Boyle (1977) for option pricing and extended to portfolio optimization by Clewlow and Strickland (1998). The approach draws correlated asset returns from an estimated multivariate distribution — typically using Cholesky decomposition of the covariance matrix to induce the correct correlation structure — then rolls forward each path day-by-day or period-by-period to produce a distribution of terminal portfolio values. The key advantage of Monte Carlo over analytical methods is its flexibility: it accommodates any return distribution, any portfolio rebalancing rule, any fee structure, and any complex payoff or constraint, making it the universal tool for stress testing, scenario analysis, and long-horizon wealth planning. Under CRRA (Constant Relative Risk Aversion) utility, Monte Carlo simulation enables direct maximization of expected utility across the full distribution of outcomes, producing allocations that are robust to tail risk rather than merely optimizing mean-variance statistics.`,
  baselineAssumptions: [
    'Asset returns are drawn from a multivariate normal distribution with known mean vector μ and covariance matrix Σ.',
    'Cholesky decomposition of Σ is well-defined (Σ must be positive definite) and induces the correct pairwise correlation structure.',
    'All N simulation paths are independent draws from the same stationary distribution — no regime switching within a single path.',
    'Portfolio rebalancing occurs at a fixed frequency (daily or monthly) with no transaction costs or market impact.',
    'The CRRA utility function U(W) = (W^{1−γ} − 1)/(1 − γ) correctly represents the investor\'s risk preferences.',
    'The time horizon (number of simulated days) is fixed and known in advance; terminal wealth is the objective function argument.',
  ],
  mathematicalFoundation: [
    'w^* = \\arg\\max_w \\mathbb{E}[U(w^T R)] \\quad \\text{(expected utility maximization)}',
    'R = \\mu + L \\cdot Z, \\quad L = \\text{Chol}(\\Sigma), \\quad Z \\sim \\mathcal{N}(0, I_n) \\quad \\text{(correlated draws)}',
    'U(W) = \\frac{W^{1-\\gamma} - 1}{1 - \\gamma} \\quad \\text{(CRRA utility with risk aversion γ)}',
    'W_T = w^T \\prod_{t=1}^T (1 + R_t) \\quad \\text{(terminal wealth as compounded product)}',
    '\\mathbb{E}[U(W_T)] = \\frac{1}{N} \\sum_{j=1}^N U(W_T^{(j)}) \\quad \\text{(sample average over N paths)}',
    '\\text{VaR}_\\alpha = -W_0 \\cdot F^{-1}_{W_T}(1 - \\alpha) \\quad \\text{(wealth-based VaR from terminal distribution)}',
  ],
  implementationCode: `import numpy as np
from scipy.linalg import cholesky

def monte_carlo_portfolio(
    expected_returns: np.ndarray,
    cov_matrix: np.ndarray,
    n_sims: int = 10_000,
    horizon_days: int = 252,
    risk_aversion: float = 3.0,
    initial_wealth: float = 1.0,
    seed: int = 42,
) -> dict:
    """
    Monte Carlo portfolio simulation with CRRA utility optimization.

    Parameters
    ----------
    expected_returns : np.ndarray — n-vector of daily expected returns
    cov_matrix       : np.ndarray — n x n daily covariance matrix
    n_sims           : int        — number of simulation paths
    horizon_days     : int        — number of trading days to simulate
    risk_aversion    : float      — CRRA gamma coefficient
    initial_wealth   : float      — starting portfolio value (normalized to 1.0)
    seed             : int        — random seed

    Returns
    -------
    dict with: terminal_wealth, paths, optimal_weights, expected_utility, risk_metrics
    """
    n_assets = len(expected_returns)
    rng = np.random.default_rng(seed)

    # Cholesky decomposition for correlated returns
    L = cholesky(cov_matrix, lower=True)

    # Generate all correlated return paths: (n_sims, horizon_days, n_assets)
    Z = rng.standard_normal((n_sims, horizon_days, n_assets))
    returns = expected_returns[np.newaxis, np.newaxis, :] + Z @ L.T

    # Grid search for optimal weights (simplified optimization)
    n_grid = 2000
    best_utility = -np.inf
    best_weights = np.ones(n_assets) / n_assets

    for _ in range(n_grid):
        w = rng.dirichlet(np.ones(n_assets))
        # Compute terminal wealth for each path
        portfolio_returns = returns @ w  # (n_sims, horizon_days)
        cumulative = np.prod(1 + portfolio_returns, axis=1) * initial_wealth

        # CRRA utility (handle gamma ≈ 1 with log)
        if abs(risk_aversion - 1.0) < 1e-6:
            utility = np.log(np.maximum(cumulative, 1e-12))
        else:
            utility = (np.maximum(cumulative, 1e-12) ** (1 - risk_aversion) - 1) / (1 - risk_aversion)

        mean_utility = np.mean(utility)
        if mean_utility > best_utility:
            best_utility = mean_utility
            best_weights = w.copy()

    # Re-simulate with optimal weights
    port_returns_opt = returns @ best_weights
    cum_wealth_opt = np.prod(1 + port_returns_opt, axis=1) * initial_wealth
    paths_opt = np.cumprod(1 + port_returns_opt, axis=1) * initial_wealth

    return {
        "optimal_weights": best_weights,
        "terminal_wealth": cum_wealth_opt,
        "paths": paths_opt,
        "expected_utility": best_utility,
        "mean_wealth": np.mean(cum_wealth_opt),
        "median_wealth": np.median(cum_wealth_opt),
        "std_wealth": np.std(cum_wealth_opt),
        "var_95": np.percentile(cum_wealth_opt, 5),
        "cvar_95": np.mean(cum_wealth_opt[cum_wealth_opt <= np.percentile(cum_wealth_opt, 5)]),
        "max_drawdown": np.max(1 - paths_opt / np.maximum.accumulate(paths_opt)),
    }
`,
  inputOutputSpec: [
    { input: 'expected_returns — n-vector of expected daily returns for each asset', output: 'optimal_weights — CRRA utility-maximizing portfolio weights from simulation' },
    { input: 'cov_matrix — n x n daily covariance matrix for Cholesky decomposition', output: 'terminal_wealth — array of terminal portfolio values across all N paths' },
    { input: 'n_sims — number of independent Monte Carlo simulation paths', output: 'paths — n_sims × horizon_days matrix of portfolio value trajectories' },
    { input: 'horizon_days — number of trading days to simulate forward', output: 'expected_utility — maximum expected CRRA utility achieved at optimal weights' },
    { input: 'risk_aversion — CRRA gamma (higher = more risk averse, more conservative allocation)', output: 'var_95 — 5th percentile terminal wealth (95% VaR in wealth terms)' },
    { input: 'initial_wealth — starting portfolio value for path normalization', output: 'max_drawdown — worst peak-to-trough decline across all simulated paths' },
  ],
  failureModes: [
    { condition: 'Covariance matrix is not positive definite (eigenvalues ≤ 0)', consequence: 'Cholesky decomposition fails with LinAlgError; no correlated paths can be generated', mitigation: 'Apply nearest positive-definite matrix projection via higham algorithm; use eigenvalue floor at max(eig) × 1e-8' },
    { condition: 'Number of simulations too small (N < 1000)', consequence: 'Terminal wealth distribution has high sampling noise; optimal weights are not statistically distinguishable from random', mitigation: 'Use at least 10,000 paths for utility optimization; increase to 100,000 for stable tail risk metrics' },
    { condition: 'CRRA gamma is extremely high (γ > 20)', consequence: 'Utility function becomes nearly risk-neutral toward ruin; terminal wealth paths with zero wealth dominate the average', mitigation: 'Floor terminal wealth at 1e-10 in utility computation; cap gamma at 10 for practical portfolio optimization' },
    { condition: 'Grid search does not converge to global optimum', consequence: 'Suboptimal weights are selected; expected utility is underestimated and portfolio is inefficiently diversified', mitigation: 'Use gradient-based optimization (L-BFGS-B) on the expected utility objective instead of random grid search' },
    { condition: 'Returns exhibit strong skewness or kurtosis not captured by multivariate normal', consequence: 'Simulation underestimates tail risk; CRRA utility overweights moderate outcomes relative to extreme losses', mitigation: 'Use Student-t copula or historical bootstrap resampling for non-Gaussian return generation; fit marginal distributions separately' },
  ],
};

export default dossier;
