// ============================================================================
// Academy dossier — RISK_PARITY
// ============================================================================
import type { AcademyDossier } from '../index';
import { DOMAIN_COLORS } from '../../../shared/types/newModels';

const dossier: AcademyDossier = {
  id: 'RISK_PARITY',
  name: 'Risk Parity / Equal Risk Contribution',
  domain: 'Portfolio Construction & Risk Management',
  domainColor: DOMAIN_COLORS['Portfolio Construction & Risk Management'],
  theoreticalContext: `Risk Parity, popularized by Ray Dalio's Bridgewater Associates "All Weather" portfolio (1996) and formalized by Qian (2005) and Maillard et al. (2010), constructs portfolios where every asset contributes equally to total portfolio risk. Unlike mean-variance optimization, which concentrates risk in the highest-returning assets, risk parity allocates capital such that the marginal risk contribution of each asset equals σ_p / n, where σ_p is total portfolio volatility and n is the number of assets. This is achieved by solving a non-linear convex optimization problem that minimizes the sum of squared deviations between each asset's risk contribution and the target equal contribution level. The resulting portfolios are typically overweight low-volatility assets (such as bonds) and underweight high-volatility assets (such as equities), producing allocations that are more robust to estimation error in expected returns because the objective function depends only on the covariance matrix. Risk parity has become a cornerstone of strategic asset allocation for pension funds and endowments seeking stable, crisis-resilient portfolios with balanced risk exposure across economic regimes.`,
  baselineAssumptions: [
    'The covariance matrix Σ is known and positive definite, estimated from a sufficiently long historical return series or factor model.',
    'Risk is measured by portfolio standard deviation (volatility), and marginal risk contributions are computed as RC_i = w_i (Σw)_i / σ_p.',
    'All assets are perfectly divisible with no short-selling constraints (w_i ≥ 0); the solution is a convex optimization problem.',
    'The objective function min Σ(RC_i − σ_p/n)² is differentiable and has a unique global minimum under the budget constraint Σw_i = 1.',
    'Leverage is permitted: the risk parity portfolio may require total exposure greater than 100% if bond allocation dominates; leverage cost is exogenous.',
    'The target risk level σ_t (annualized volatility) is specified exogenously and scales the final levered portfolio accordingly.',
  ],
  mathematicalFoundation: [
    'RC_i = w_i \\cdot \\frac{(\\Sigma w)_i}{\\sqrt{w^T \\Sigma w}} = \\frac{w_i (\\Sigma w)_i}{\\sigma_p}',
    '\\min_w \\sum_{i=1}^n \\left( RC_i - \\frac{\\sigma_p}{n} \\right)^2 \\quad \\text{s.t. } \\sum w_i = 1, \\; w_i \\geq 0',
    '\\sigma_p = \\sqrt{w^T \\Sigma w} \\quad \\text{(portfolio volatility)}',
    'L = \\frac{\\sigma_t}{\\sigma_{\\text{unlevered}}} \\quad \\text{(leverage factor to hit target risk)}',
    'w_{\\text{levered}} = L \\cdot w_{\\text{unlevered}} \\quad \\text{(scaled weights)}',
    '\\text{HHI} = \\sum_{i=1}^n w_i^2 \\quad \\text{(concentration index of final weights)}',
  ],
  implementationCode: `import numpy as np
from scipy.optimize import minimize

def risk_parity(
    cov_matrix: np.ndarray,
    risk_target: float = 0.05,
    max_iter: int = 1000,
) -> dict:
    """
    Risk parity portfolio via equal risk contribution optimization.

    Parameters
    ----------
    cov_matrix : np.ndarray  — n x n covariance matrix
    risk_target: float       — annualized target volatility (e.g. 0.05 = 5%)

    Returns
    -------
    dict with: weights, risk_contributions, portfolio_vol, leverage, hhi
    """
    n = cov_matrix.shape[0]

    def objective(w):
        port_var = w @ cov_matrix @ w
        port_vol = np.sqrt(port_var)
        rc = w * (cov_matrix @ w) / port_vol
        target_rc = port_vol / n
        return np.sum((rc - target_rc) ** 2)

    constraints = [{"type": "eq", "fun": lambda w: np.sum(w) - 1.0}]
    bounds = [(1e-8, 1.0)] * n
    x0 = np.ones(n) / n

    result = minimize(
        objective, x0, method="SLSQP",
        bounds=bounds, constraints=constraints,
        options={"maxiter": max_iter, "ftol": 1e-14},
    )

    w = result.x
    port_vol = np.sqrt(w @ cov_matrix @ w)
    rc = w * (cov_matrix @ w) / port_vol
    leverage = risk_target / port_vol if port_vol > 0 else 1.0
    w_levered = w * leverage

    return {
        "weights": w_levered,
        "unlevered_weights": w,
        "risk_contributions": rc * leverage,
        "portfolio_vol": risk_target,
        "unlevered_vol": port_vol,
        "leverage": leverage,
        "hhi": np.sum(w_levered ** 2),
        "converged": result.success,
    }
`,
  inputOutputSpec: [
    { input: 'cov_matrix — n x n asset return covariance matrix (annualized or per-period)', output: 'weights — levered portfolio weights targeting the desired volatility level' },
    { input: 'risk_target — desired annualized portfolio volatility (e.g. 0.05 for 5%)', output: 'risk_contributions — per-asset risk contribution amounts (should be approximately equal)' },
    { input: '(implicit) — number of assets n determines the equal risk target level', output: 'portfolio_vol — resulting portfolio volatility after optimization' },
    { input: '(implicit) — covariance matrix must be positive definite for SQP convergence', output: 'leverage — ratio of target vol to unlevered volatility (L > 1 means levered)' },
    { input: 'max_iter — maximum SQP iterations (default 1000)', output: 'hhi — Herfindahl concentration index measuring weight dispersion' },
  ],
  failureModes: [
    { condition: 'Nearly singular covariance matrix (condition number > 1e8)', consequence: 'SQP solver diverges; risk contributions become numerically meaningless with extreme weight oscillation', mitigation: 'Apply eigenvalue floor regularization to Σ (set smallest eigenvalues to max(eig) / 1e6); use factor-model covariance instead of sample Σ' },
    { condition: 'Universe dominated by a single low-volatility asset (e.g., 90% bonds)', consequence: 'Risk parity allocates >80% to the dominant asset; portfolio becomes effectively a single-asset bet', mitigation: 'Impose per-asset maximum weight constraints (w_i ≤ 0.4); add sector/factor diversification constraints on top of ERC' },
    { condition: 'Negative covariance estimates between assets', consequence: 'Risk contributions may become negative; the sum-of-squares objective loses its convexity guarantee', mitigation: 'Set negative off-diagonal covariances to zero before optimization; use Ledoit-Wolf shrinkage to ensure positive semi-definiteness' },
    { condition: 'Very high leverage required to hit risk target (L > 5)', consequence: 'Portfolio requires borrowing costs that erode net returns; leverage risk exceeds diversification benefit', mitigation: 'Report both unlevered and levered results; set a maximum leverage cap at 3x; use treasury repo rates for borrowing cost deduction' },
    { condition: 'Changing correlation regime across the estimation window', consequence: 'Optimized risk contributions are calibrated to a stale correlation structure; realized contributions diverge significantly in the next regime', mitigation: 'Use exponentially weighted covariance with a half-life calibrated to the asset class; stress-test risk contributions under historical crisis scenarios' },
  ],
};

export default dossier;
