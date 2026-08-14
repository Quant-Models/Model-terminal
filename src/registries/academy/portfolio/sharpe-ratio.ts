// ============================================================================
// Academy dossier — SHARPE_RATIO
// ============================================================================
import type { AcademyDossier } from '../index';
import { DOMAIN_COLORS } from '../../../shared/types/newModels';

const dossier: AcademyDossier = {
  id: 'SHARPE_RATIO',
  name: 'Sharpe Ratio Optimization',
  domain: 'Portfolio Construction & Risk Management',
  domainColor: DOMAIN_COLORS['Portfolio Construction & Risk Management'],
  theoreticalContext: `The Sharpe Ratio, introduced by William F. Sharpe in 1966 and foundational to modern portfolio theory, measures the excess return earned per unit of total portfolio risk (volatility). Formally, SR = (R_p − R_f) / σ_p, and the maximum Sharpe ratio portfolio — known as the tangency portfolio — is the unique portfolio on the efficient frontier with the steepest slope from the risk-free rate in risk-return space. The tangency portfolio is found analytically via w* = Σ^{-1}(μ − R_f · 1) / [1^T Σ^{-1}(μ − R_f · 1)], which requires only the covariance matrix and excess return vector — no quadratic programming is needed. This closed-form solution makes maximum Sharpe ratio optimization the single most computationally efficient portfolio construction method, and it is the basis for the Capital Allocation Line (CAL), which all rational mean-variance investors hold in combination with the risk-free asset. Despite its simplicity, the tangency portfolio is notoriously sensitive to estimation error in expected returns: small errors in μ produce large swings in w*. In practice, Black-Litterman blending, shrinkage estimators, or resampled efficient frontiers are used to stabilize the tangency portfolio weights.`,
  baselineAssumptions: [
    'Asset returns are jointly normally distributed, making the first two moments (mean and variance) fully sufficient statistics for portfolio optimization.',
    'The covariance matrix Σ is positive definite and known without estimation error (or has been shrunk/regularized).',
    'The risk-free rate R_f is known, constant, and the same for borrowing and lending (no credit spread on borrowing).',
    'All assets are perfectly divisible with no transaction costs, taxes, or constraints on short selling.',
    'The single-period optimization horizon is appropriate — returns are i.i.d. across periods with no serial correlation.',
    'The objective is to maximize the slope of the Capital Allocation Line: (R_p − R_f) / σ_p.',
  ],
  mathematicalFoundation: [
    '\\text{SR} = \\frac{R_p - R_f}{\\sigma_p} = \\frac{w^T \\mu - R_f}{\\sqrt{w^T \\Sigma w}}',
    'w^* = \\frac{\\Sigma^{-1}(\\mu - R_f \\cdot \\mathbf{1})}{\\mathbf{1}^T \\Sigma^{-1}(\\mu - R_f \\cdot \\mathbf{1})} \\quad \\text{(tangency portfolio weights)}',
    '\\text{SR}_{\\max} = \\sqrt{(\\mu - R_f \\mathbf{1})^T \\Sigma^{-1} (\\mu - R_f \\mathbf{1})} \\quad \\text{(maximum achievable Sharpe)}',
    'R_p^* = w^{*T} \\mu, \\quad \\sigma_p^* = \\sqrt{w^{*T} \\Sigma w^*} \\quad \\text{(optimal return and risk)}',
    '\\text{CAL}: \\; R_f + \\text{SR}_{\\max} \\cdot \\sigma_p \\quad \\text{(Capital Allocation Line equation)}',
    't_{\\text{SR}} = \\frac{\\widehat{\\text{SR}}}{\\sqrt{\\frac{1}{T} + \\frac{\\widehat{\\text{SR}}^2}{2T}}} \\quad \\text{(annualized Sharpe t-statistic)}',
  ],
  implementationCode: `import numpy as np
from scipy.linalg import inv

def sharpe_ratio_optimize(
    expected_returns: np.ndarray,
    cov_matrix: np.ndarray,
    risk_free_rate: float = 0.04,
    allow_short: bool = False,
) -> dict:
    """
    Maximum Sharpe Ratio (tangency portfolio) optimization.

    Parameters
    ----------
    expected_returns : np.ndarray — n-vector of expected annual returns
    cov_matrix       : np.ndarray — n x n annual covariance matrix
    risk_free_rate   : float      — annual risk-free rate
    allow_short      : bool       — whether negative weights are allowed

    Returns
    -------
    dict with: weights, sharpe_ratio, portfolio_return, portfolio_risk,
               cal_equation, sharpe_tstat, individual_sharpes
    """
    n = len(expected_returns)
    excess_returns = expected_returns - risk_free_rate

    # Analytical tangency portfolio (closed-form)
    Sigma_inv = inv(cov_matrix)
    w_raw = Sigma_inv @ excess_returns
    w_tangency = w_raw / np.sum(w_raw)

    if not allow_short:
        # Apply non-negativity by clipping and renormalizing
        w_tangency = np.maximum(w_tangency, 0)
        if np.sum(w_tangency) > 0:
            w_tangency = w_tangency / np.sum(w_tangency)
        else:
            w_tangency = np.ones(n) / n

    port_ret = w_tangency @ expected_returns
    port_risk = np.sqrt(w_tangency @ cov_matrix @ w_tangency)
    sharpe = (port_ret - risk_free_rate) / port_risk if port_risk > 0 else 0.0

    # Sharpe t-statistic (Lo, 2002)
    T = 252  # assume annualization from daily
    sharpe_tstat = sharpe / np.sqrt(1.0 / T + sharpe ** 2 / (2 * T))

    # Individual asset Sharpe ratios for comparison
    individual_sharpes = excess_returns / np.sqrt(np.diag(cov_matrix))

    return {
        "weights": w_tangency,
        "sharpe_ratio": sharpe,
        "portfolio_return": port_ret,
        "portfolio_risk": port_risk,
        "risk_free_rate": risk_free_rate,
        "sharpe_tstat": sharpe_tstat,
        "individual_sharpes": individual_sharpes,
        "max_sharpe_achievable": np.sqrt(excess_returns @ Sigma_inv @ excess_returns),
    }
`,
  inputOutputSpec: [
    { input: 'expected_returns — n-vector of expected annual returns for each asset', output: 'weights — tangency portfolio weights (max Sharpe allocation)' },
    { input: 'cov_matrix — n x n annualized covariance matrix (must be positive definite)', output: 'sharpe_ratio — maximum achievable Sharpe ratio for the asset universe' },
    { input: 'risk_free_rate — annual risk-free rate (constant for borrowing and lending)', output: 'portfolio_return — expected annual return of the tangency portfolio' },
    { input: 'allow_short — whether negative weights are permitted in the tangency portfolio', output: 'portfolio_risk — annualized volatility of the tangency portfolio' },
    { input: '(implicit) — number of assets n determines matrix inversion complexity', output: 'sharpe_tstat — Lo (2002) t-statistic testing whether SR is statistically significant' },
    { input: '(implicit) — return frequency must match covariance frequency for consistency', output: 'individual_sharpes — per-asset Sharpe ratios for relative comparison' },
  ],
  failureModes: [
    { condition: 'Near-singular covariance matrix (condition number > 1e8)', consequence: 'Σ^{-1} amplifies estimation error in μ; tangency weights are extreme and unstable with large positive and negative positions', mitigation: 'Apply Ledoit-Wolf shrinkage to Σ; use SVD-based pseudo-inverse with truncation of smallest eigenvalues below 1e-6' },
    { condition: 'Expected return estimation error exceeds 100 bps', consequence: 'Tangency portfolio weights are highly sensitive to small changes in μ; out-of-sample Sharpe ratio is far below in-sample', mitigation: 'Use Black-Litterman blending to anchor μ toward equilibrium; resample the efficient frontier 500 times and average the tangency weights' },
    { condition: 'Risk-free rate is miscalibrated or time-varying', consequence: 'Excess returns are incorrectly computed; tangency portfolio is mispositioned relative to the true Capital Allocation Line', mitigation: 'Use the current 3-month T-bill rate as R_f; if R_f is changing, compute the rolling Sharpe ratio to assess stability' },
    { condition: 'Non-normal return distribution with significant skewness', consequence: 'Volatility understates tail risk; the Sharpe ratio overweights positively-skewed assets that have fat left tails', mitigation: 'Supplement Sharpe with Sortino ratio for asymmetric risk comparison; use Cornish-Fisher adjusted volatility for non-normal assets' },
    { condition: 'Universe contains < 5 assets with correlated returns', consequence: 'Tangency portfolio is underdiversified and concentrated in 1–2 assets; Sharpe ratio is unstable across estimation windows', mitigation: 'Expand the asset universe; apply minimum diversification constraints (no single weight > 30%); use hierarchical clustering to pre-group similar assets' },
  ],
};

export default dossier;
