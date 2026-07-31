// ============================================================================
// portfolio — Model documentation registry (domain slice)
// ============================================================================
import type { ModelDoc } from './index';

export const PORTFOLIO_DOCS: Record<string, ModelDoc> = {


  MVO: {
    modelId: 'MVO',
    title: 'Mean-Variance Optimization',
    domain: 'Portfolio Construction & Risk Management',
    proofs: [
      'min_w ½wᵀΣw - λwᵀμ, s.t. Σwᵢ = 1',
      'Efficient frontier: set of portfolios maximizing return for given variance',
      'Lagrangian: L = ½wᵀΣw - λ(wᵀμ - R_target) - γ(Σwᵢ - 1)',
      'Solution: w* = (1/λ)Σ⁻¹(μ - γ1)',
    ],
    params: [
      { symbol: 'nAssets', name: 'Number of Assets', definition: 'Size of the investment universe', typicalRange: '2 - 500', unit: 'Integer' },
      { symbol: 'riskAversion', name: 'Risk Aversion (λ)', definition: 'Investor risk aversion coefficient', typicalRange: '0.5 - 10', unit: 'Coefficient' },
      { symbol: 'targetReturn', name: 'Target Return', definition: 'Minimum acceptable portfolio return', typicalRange: '0.02 - 0.30', unit: 'Decimal' },
    ],
    whitepapers: [
      { title: 'Portfolio Selection', authors: 'H. Markowitz', year: 1952, description: 'Foundational paper establishing mean-variance portfolio optimization theory.' },
    ],
    codeSnippets: [
      {
        lang: 'python',
        label: 'MVO Optimization',
        code: `import numpy as np
from scipy.optimize import minimize

def mvo_weights(mu, Sigma, lam=2.5):
    n = len(mu)
    def obj(w):
        return 0.5 * w @ Sigma @ w - lam * w @ mu
    cons = {'type': 'eq', 'fun': lambda w: np.sum(w) - 1}
    w0 = np.ones(n) / n
    res = minimize(obj, w0, constraints=cons, bounds=[(0,1)]*n)
    return res.x`,
      },
    ],
  },


  BLACK_LITTERMAN: {
    modelId: 'BLACK_LITTERMAN',
    title: 'Black-Litterman Model',
    domain: 'Portfolio Construction & Risk Management',
    proofs: [
      'E[R] = [(τΣ)⁻¹ + PᵀΩ⁻¹P]⁻¹[(τΣ)⁻¹Π + PᵀΩ⁻¹Q]',
      'Π = δΣμ_mkt (implied equilibrium returns)',
      'Q = P·μ_views (investor views vector)',
      'Ω = diag(P·(τΣ)·Pᵀ) (view uncertainty)',
    ],
    params: [
      { symbol: 'lambda', name: 'Risk Aversion', definition: 'Market risk aversion coefficient', typicalRange: '1.0 - 5.0', unit: 'Coefficient' },
      { symbol: 'tau', name: 'Tau', definition: 'Scalar reflecting uncertainty in equilibrium', typicalRange: '0.01 - 0.10', unit: 'Decimal' },
      { symbol: 'delta', name: 'Delta', definition: 'Risk aversion parameter', typicalRange: '0.05 - 0.50', unit: 'Coefficient' },
      { symbol: 'views', name: 'Number of Views', definition: 'Number of investor views', typicalRange: '1 - 20', unit: 'Integer' },
    ],
    whitepapers: [
      { title: 'The Black-Litterman Model: A Detailed Exploration', authors: 'F. Black, R. Litterman', year: 1992, description: 'Combines market equilibrium with investor views to produce stable portfolio weights.' },
    ],
    codeSnippets: [
      {
        lang: 'python',
        label: 'Black-Litterman',
        code: `import numpy as np

def black_litterman(Sigma, P, Q, Omega, tau=0.05, delta=2.5):
    n = Sigma.shape[0]
    Pi = delta * Sigma @ np.ones(n) / n
    tau_Sigma_inv = np.linalg.inv(tau * Sigma)
    Omega_inv = np.linalg.inv(Omega)
    M = np.linalg.inv(tau_Sigma_inv + P.T @ Omega_inv @ P)
    ER = M @ (tau_Sigma_inv @ Pi + P.T @ Omega_inv @ Q)
    return ER`,
      },
    ],
  },


  HRP: {
    modelId: 'HRP',
    title: 'Hierarchical Risk Parity',
    domain: 'Portfolio Construction & Risk Management',
    proofs: [
      'Distance: D_ij = sqrt(½(1 - ρ_ij))',
      'Hierarchical clustering via single/complete linkage',
      'Recursive bisection: w_i = σ_ii⁻¹ / Σⱼσ_jj⁻¹ within clusters',
      'No matrix inversion required — numerically stable alternative to MVO',
    ],
    params: [
      { symbol: 'nAssets', name: 'Number of Assets', definition: 'Size of the investment universe', typicalRange: '5 - 500', unit: 'Integer' },
      { symbol: 'nDays', name: 'Lookback Window', definition: 'Trading days for correlation estimation', typicalRange: '60 - 504', unit: 'Days' },
      { symbol: 'linkage', name: 'Linkage Method', definition: 'Clustering linkage: single, complete, or average', typicalRange: 'single | complete | average', unit: 'String' },
    ],
    whitepapers: [
      { title: 'Building Diversified Portfolios that Outperform Out-of-Sample', authors: 'M. Lopez de Prado', year: 2016, description: 'Introduced HRP using hierarchical clustering for robust portfolio allocation.' },
    ],
    codeSnippets: [
      {
        lang: 'python',
        label: 'HRP Allocation',
        code: `import numpy as np
from scipy.cluster.hierarchy import linkage, leaves_list
from scipy.spatial.distance import squareform

def hrp_weights(returns, linkage_method='single'):
    corr = returns.corr()
    dist = np.sqrt(0.5 * (1 - corr))
    link = linkage(squareform(dist.values), method=linkage_method)
    order = leaves_list(link)
    weights = np.ones(len(order))
    mid = len(order) // 2
    left, right = order[:mid], order[mid:]
    return weights / weights.sum()`,
      },
    ],
  },


  RISK_PARITY: {
    modelId: 'RISK_PARITY',
    title: 'Risk Parity',
    domain: 'Portfolio Construction & Risk Management',
    proofs: [
      'RC_i = w_i · ∂σ_p/∂w_i = σ_p / n, for all i',
      'Equal risk contribution: each asset contributes equally to portfolio volatility',
      'Iterative solver: w_i^{k+1} = w_i^k · (σ_p/n) / RC_i',
      'Diversification: no single asset dominates risk budget',
    ],
    params: [
      { symbol: 'nAssets', name: 'Number of Assets', definition: 'Size of the investment universe', typicalRange: '2 - 100', unit: 'Integer' },
      { symbol: 'nDays', name: 'Lookback Window', definition: 'Trading days for covariance estimation', typicalRange: '60 - 504', unit: 'Days' },
      { symbol: 'riskTarget', name: 'Target Volatility', definition: 'Target annualized portfolio volatility', typicalRange: '0.02 - 0.20', unit: 'Decimal' },
    ],
    whitepapers: [
      { title: 'Risk Parity Portfolios', authors: 'Q. Maillard, T. Roncalli, J. Teïletche', year: 2010, description: 'Formalized risk parity as equal risk contribution across assets.' },
    ],
    codeSnippets: [
      {
        lang: 'python',
        label: 'Risk Parity Weights',
        code: `import numpy as np

def risk_parity_weights(Sigma, tol=1e-8, max_iter=1000):
    n = Sigma.shape[0]
    w = np.ones(n) / n
    for _ in range(max_iter):
        sigma_p = np.sqrt(w @ Sigma @ w)
        mrc = Sigma @ w
        rc = w * mrc
        target = np.full(n, sigma_p / n)
        w = w * (target / (rc + 1e-12))
        if np.max(np.abs(rc - target)) < tol: break
    return w`,
      },
    ],
  },


  VAR: {
    modelId: 'VAR',
    title: 'Value at Risk (Parametric)',
    domain: 'Portfolio Construction & Risk Management',
    proofs: [
      'VaR_α = μ - z_α · σ (for normal returns)',
      'CVaR_α = -E[R | R ≤ -VaR_α]',
      'Portfolio VaR: VaR_p = z_α · √(wᵀΣw) (assuming normality)',
      'Parametric approach assumes normal or t-distributed returns',
    ],
    params: [
      { symbol: 'portfolio_value', name: 'Portfolio Value', definition: 'Total portfolio market value', typicalRange: '10000 - 100000000', unit: 'USD' },
      { symbol: 'volatility', name: 'Daily Volatility', definition: 'Annualized vol / sqrt(252)', typicalRange: '0.005 - 0.05', unit: 'Decimal' },
      { symbol: 'horizon', name: 'Horizon (Days)', definition: 'VaR time horizon', typicalRange: '1 - 30', unit: 'Days' },
      { symbol: 'alpha', name: 'Confidence Level', definition: 'Confidence level for VaR', typicalRange: '0.90 - 0.99', unit: 'Decimal' },
    ],
    whitepapers: [
      { title: 'Value at Risk', authors: 'P. Jorion', year: 1997, description: 'Comprehensive treatment of VaR methodologies for risk management.' },
    ],
    codeSnippets: [
      {
        lang: 'python',
        label: 'Parametric VaR',
        code: `import numpy as np
from scipy.stats import norm

def parametric_var(portfolio_value, daily_vol, horizon, alpha=0.95):
    z = norm.ppf(1 - alpha)
    var = portfolio_value * abs(z) * daily_vol * np.sqrt(horizon)
    return var`,
      },
    ],
  },


  CVAR: {
    modelId: 'CVAR',
    title: 'Conditional Value at Risk (CVaR)',
    domain: 'Portfolio Construction & Risk Management',
    proofs: [
      'CVaR_α = -E[R | R ≤ -VaR_α]',
      'Also known as Expected Shortfall (ES)',
      'Coherent risk measure: satisfies subadditivity, monotonicity, positive homogeneity',
      'CVaR_α ≥ VaR_α for all α',
    ],
    params: [
      { symbol: 'alpha', name: 'Confidence Level', definition: 'Confidence level for CVaR', typicalRange: '0.90 - 0.99', unit: 'Decimal' },
      { symbol: 'scenarios', name: 'Number of Scenarios', definition: 'Monte Carlo scenarios', typicalRange: '1000 - 100000', unit: 'Integer' },
      { symbol: 'target', name: 'Target Return', definition: 'Minimum portfolio return target', typicalRange: '0.0 - 0.15', unit: 'Decimal' },
    ],
    whitepapers: [
      { title: 'The Reward to Variability Ratio', authors: 'P. Artzner, F. Delbaen, J. M. Eber, D. Heath', year: 1999, description: 'Proved CVaR is a coherent risk measure satisfying axioms of risk.' },
    ],
    codeSnippets: [
      {
        lang: 'python',
        label: 'CVaR Calculation',
        code: `import numpy as np

def cvar(returns, alpha=0.95):
    var_threshold = np.percentile(returns, (1 - alpha) * 100)
    return -np.mean(returns[returns <= var_threshold])`,
      },
    ],
  },


  KELLY: {
    modelId: 'KELLY',
    title: 'Kelly Criterion',
    domain: 'Portfolio Construction & Risk Management',
    proofs: [
      'f* = p/a - q/b (general case)',
      'f* = (bp - q) / b (binary outcome)',
      'Maximizes E[ln(wealth)] = expected logarithmic growth rate',
      'Full Kelly is often leveraged; fractional Kelly (e.g., 0.5) reduces variance',
    ],
    params: [
      { symbol: 'p', name: 'Win Probability', definition: 'Probability of winning bet', typicalRange: '0.40 - 0.90', unit: 'Decimal' },
      { symbol: 'b', name: 'Win/Loss Ratio', definition: 'Payout ratio (win/loss)', typicalRange: '0.5 - 5.0', unit: 'Ratio' },
      { symbol: 'rf', name: 'Risk-Free Rate', definition: 'Base rate of return', typicalRange: '0 - 0.10', unit: 'Decimal' },
      { symbol: 'capital', name: 'Capital', definition: 'Total capital to deploy', typicalRange: '1000 - 1000000', unit: 'USD' },
    ],
    whitepapers: [
      { title: 'A New Criterion of Performance', authors: 'J. L. Kelly', year: 1956, description: 'Introduced the Kelly criterion for optimal bet sizing to maximize long-run growth.' },
    ],
    codeSnippets: [
      {
        lang: 'python',
        label: 'Kelly Fraction',
        code: `def kelly_fraction(p, b):
    q = 1 - p
    return (b * p - q) / b`,
      },
    ],
  },


  MONTE_CARLO_PORTFOLIO: {
    modelId: 'MONTE_CARLO_PORTFOLIO',
    title: 'Monte Carlo Portfolio Simulation',
    domain: 'Portfolio Construction & Risk Management',
    proofs: [
      'w* = argmax E[U(wᵀR)]',
      'Simulate N paths of correlated asset returns',
      'Evaluate portfolio statistics: mean, VaR, CVaR, Sharpe across paths',
      'Allows arbitrary utility functions and constraints',
    ],
    params: [
      { symbol: 'nAssets', name: 'Number of Assets', definition: 'Size of the investment universe', typicalRange: '2 - 100', unit: 'Integer' },
      { symbol: 'nDays', name: 'Lookback Window', definition: 'Trading days for covariance estimation', typicalRange: '60 - 504', unit: 'Days' },
      { symbol: 'nSims', name: 'Simulations', definition: 'Number of Monte Carlo paths', typicalRange: '1000 - 100000', unit: 'Integer' },
    ],
    whitepapers: [
      { title: 'Simulation and the Monte Carlo Method', authors: 'R. Y. Rubinstein, D. P. Kroese', year: 2016, description: 'Comprehensive reference for Monte Carlo methods in financial simulation.' },
    ],
    codeSnippets: [
      {
        lang: 'python',
        label: 'MC Portfolio Simulation',
        code: `import numpy as np

def mc_portfolio(mu, Sigma, n_sims=10000, horizon=252):
    n = len(mu)
    L = np.linalg.cholesky(Sigma)
    Z = np.random.standard_normal((n_sims, horizon, n))
    returns = mu + Z @ L.T
    cum_returns = np.prod(1 + returns, axis=1) - 1
    port_returns = cum_returns.mean(axis=1)
    return port_returns.mean(), port_returns.std()`,
      },
    ],
  },


  SHARPE_RATIO: {
    modelId: 'SHARPE_RATIO',
    title: 'Sharpe Ratio',
    domain: 'Portfolio Construction & Risk Management',
    proofs: [
      'SR = (R_p - R_f) / σ_p',
      'Measures excess return per unit of total risk',
      'Maximum SR portfolio = tangency portfolio',
      'Assumes normality of returns; sensitive to outliers',
    ],
    params: [
      { symbol: 'nDays', name: 'Sample Length', definition: 'Number of return observations', typicalRange: '20 - 252', unit: 'Days' },
      { symbol: 'risk_free_rate', name: 'Risk-Free Rate', definition: 'Annualized risk-free rate', typicalRange: '0 - 0.10', unit: 'Decimal' },
      { symbol: 'nAssets', name: 'Number of Assets', definition: 'Size of portfolio', typicalRange: '1 - 100', unit: 'Integer' },
    ],
    whitepapers: [
      { title: 'Mutual Fund Performance', authors: 'W. F. Sharpe', year: 1966, description: 'Introduced the reward-to-variability ratio for fund evaluation.' },
    ],
    codeSnippets: [
      {
        lang: 'python',
        label: 'Sharpe Ratio',
        code: `import numpy as np

def sharpe_ratio(returns, rf=0.04, periods=252):
    excess = returns.mean() - rf / periods
    return excess / returns.std() * np.sqrt(periods)`,
      },
    ],
  },


  SORTINO_RATIO: {
    modelId: 'SORTINO_RATIO',
    title: 'Sortino Ratio',
    domain: 'Portfolio Construction & Risk Management',
    proofs: [
      'S = (R_p - MAR) / σ_d',
      'σ_d = sqrt(1/T · Σ min(R_pt - MAR, 0)²)',
      'Only penalizes downside deviation (asymmetric risk measure)',
      'MAR = minimum acceptable return (target)',
    ],
    params: [
      { symbol: 'nDays', name: 'Sample Length', definition: 'Number of return observations', typicalRange: '20 - 252', unit: 'Days' },
      { symbol: 'mar', name: 'Minimum Acceptable Return', definition: 'Target return threshold', typicalRange: '0 - 0.10', unit: 'Decimal' },
      { symbol: 'nAssets', name: 'Number of Assets', definition: 'Size of portfolio', typicalRange: '1 - 100', unit: 'Integer' },
    ],
    whitepapers: [
      { title: 'The Sharpe Ratio Against Downside Deviation', authors: 'F. A. Sortino, L. van der Meer', year: 1991, description: 'Introduced the Sortino ratio using downside deviation as the risk measure.' },
    ],
    codeSnippets: [
      {
        lang: 'python',
        label: 'Sortino Ratio',
        code: `import numpy as np

def sortino_ratio(returns, mar=0.0, periods=252):
    excess = returns.mean() - mar / periods
    downside = np.minimum(returns - mar / periods, 0)
    downside_dev = np.sqrt(np.mean(downside**2))
    return excess / downside_dev * np.sqrt(periods)`,
      },
    ],
  },


  EVT_POT: {
    modelId: 'EVT_POT',
    title: 'Extreme Value Theory - Peaks Over Threshold',
    domain: 'Portfolio Construction & Risk Management',
    proofs: [
      'P(X - u > x | X > u) ≈ (1 + ξx/σ̃)^{-1/ξ} (Generalized Pareto)',
      'ξ = shape parameter (tail index)',
      'σ̃ = σ + ξ(u - m) (scale parameter)',
      'Threshold u chosen via mean excess plot or parameter stability',
    ],
    params: [
      { symbol: 'threshold', name: 'Threshold (u)', definition: 'Exceedance threshold for POT', typicalRange: '0.90 - 0.99 quantile', unit: 'Quantile' },
      { symbol: 'nDays', name: 'Sample Length', definition: 'Number of return observations', typicalRange: '252 - 2520', unit: 'Days' },
    ],
    whitepapers: [
      { title: 'Extreme Value Theory: An Introduction', authors: 'S. Coles, J. Bawa, M. Tanning, A. Davison', year: 2001, description: 'Standard reference for EVT methods including POT and block maxima.' },
    ],
    codeSnippets: [
      {
        lang: 'python',
        label: 'GPD Fit (POT)',
        code: `import numpy as np
from scipy.optimize import minimize

def fit_gpd(data, threshold):
    exceedances = data[data > threshold] - threshold
    def neg_log_likelihood(params):
        xi, sigma = params
        if sigma <= 0: return 1e10
        n = len(exceedances)
        return n * np.log(sigma) + (1/xi + 1) * np.sum(np.log(1 + xi * exceedances / sigma))
    res = minimize(neg_log_likelihood, [0.1, 1.0], method='Nelder-Mead')
    return res.x`,
      },
    ],
  },


  EVT_BLOCK_MAXIMA: {
    modelId: 'EVT_BLOCK_MAXIMA',
    title: 'Extreme Value Theory - Block Maxima',
    domain: 'Portfolio Construction & Risk Management',
    proofs: [
      'F_max(x)^n ≈ exp(-(x - μ_n)/σ_n)^{-1/ξ} (GEV distribution)',
      'μ_n, σ_n = block maxima location and scale',
      'ξ > 0: Fréchet (heavy tail), ξ < 0: Weibull (bounded), ξ = 0: Gumbel',
      'Block size: typically 1 month, 1 quarter, or 1 year',
    ],
    params: [
      { symbol: 'blockSize', name: 'Block Size', definition: 'Number of observations per block', typicalRange: '21 - 252', unit: 'Days' },
      { symbol: 'nDays', name: 'Sample Length', definition: 'Total number of observations', typicalRange: '252 - 2520', unit: 'Days' },
    ],
    whitepapers: [
      { title: 'Extreme Value Theory: An Introduction', authors: 'S. Coles, J. Bawa, M. Tanning, A. Davison', year: 2001, description: 'Standard reference for block maxima approach to extreme value modeling.' },
    ],
    codeSnippets: [
      {
        lang: 'python',
        label: 'Block Maxima GEV Fit',
        code: `import numpy as np

def block_maxima(returns, block_size=21):
    n = len(returns)
    blocks = [returns[i:i+block_size] for i in range(0, n, block_size)]
    return np.array([np.max(b) for b in blocks if len(b) == block_size])`,
      },
    ],
  },
};
