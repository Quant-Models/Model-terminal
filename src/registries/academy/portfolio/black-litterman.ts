// ============================================================================
// Academy dossier — BLACK_LITTERMAN
// ============================================================================
import type { AcademyDossier } from '../index';
import { DOMAIN_COLORS } from '../../../shared/types/newModels';

const dossier: AcademyDossier = {
  id: 'BLACK_LITTERMAN',
  name: 'Black-Litterman Model',
  domain: 'Portfolio Construction & Risk Management',
  domainColor: DOMAIN_COLORS['Portfolio Construction & Risk Management'],
  theoreticalContext: `The Black-Litterman model, introduced by Fischer Black and Robert Litterman in 1990, resolves the well-known instability of mean-variance optimization by replacing ad-hoc expected return inputs with a Bayesian blend of CAPM equilibrium priors and subjective investor views. Rather than solving for absolute expected returns, the model begins with the market-implied equilibrium returns derived from the capital allocation line of a fully diversified market portfolio, then uses Bayes' theorem to posterior-update those returns given investor views expressed as linear constraints with quantified uncertainty. The resulting posterior expected returns are both intuitively anchored to equilibrium (preventing extreme allocations when views are weak) and responsive to genuine investment insights (shifting allocations meaningfully when views are strong). A critical practical advantage is that the model always produces well-behaved weights because the posterior covariance matrix is positive definite even when the number of views exceeds the number of assets, and the Woodbury matrix identity enables O(n²k) computation rather than O(n³) inversion. The Black-Litterman framework has become the dominant allocation methodology across institutional asset management, pension fund design, and tactical asset allocation overlays, precisely because it transforms subjective investment beliefs into a rigorous, reproducible, and allocation-stable framework.`,
  baselineAssumptions: [
    'The market portfolio is mean-variance efficient at equilibrium, and the implied equilibrium excess returns Π = λΣw_mkt are consistent with CAPM.',
    'Investor views are expressed as linear combinations of expected returns with Gaussian uncertainty, and the uncertainty matrix Ω is diagonal (views are independent).',
    'The scalar τ captures prior uncertainty about equilibrium returns and is typically set to a small value (0.01–0.05), reflecting high confidence in the prior.',
    'The covariance matrix Σ is estimated without estimation error (or has been shrunk/regularized), and remains constant across the prior-to-posterior update.',
    'Views are homogeneous across all investors participating in the Bayesian blend, and no information asymmetry exists between the market and the view-holder.',
    'The number of views k can be fewer than, equal to, or greater than the number of assets n; the model accommodates both absolute and relative views.',
  ],
  mathematicalFoundation: [
    'E[R] = [(τΣ)^{-1} + P^T Ω^{-1} P]^{-1} [(τΣ)^{-1} Π + P^T Ω^{-1} Q]',
    'Π = λ Σ w_mkt  (implied equilibrium excess returns)',
    'Σ_p = Σ + [(τΣ)^{-1} + P^T Ω^{-1} P]^{-1}  (posterior covariance)',
    'w* = (λ Σ_p)^{-1} E[R]  (optimal posterior weights)',
    'Ω_{jj} = δ (P Σ P^T)_{jj}  (view uncertainty proportional to prior variance)',
    'w* = w_mkt + Σ^{-1} P^T (P Σ P^T + τ^{-1} Ω)^{-1} (Q - P Π)  (weight deviation from market)',
  ],
  implementationCode: `import numpy as np

def black_litterman(
    market_caps: np.ndarray,
    cov_matrix: np.ndarray,
    risk_aversion: float = 2.5,
    tau: float = 0.05,
    P: np.ndarray = None,
    Q: np.ndarray = None,
    omega: np.ndarray = None,
    delta: float = 0.1,
) -> dict:
    """
    Black-Litterman Bayesian portfolio allocation.

    Parameters
    ----------
    market_caps   : np.ndarray  — market capitalization weights (n,)
    cov_matrix    : np.ndarray  — n x n covariance matrix
    risk_aversion : float       — λ, market price of risk
    tau           : float       — scalar uncertainty on prior
    P             : np.ndarray  — k x n view matrix
    Q             : np.ndarray  — k-vector of view expected returns
    omega         : np.ndarray  — k x k diagonal uncertainty of views
    delta         : float       — default view confidence factor

    Returns
    -------
    dict with: posterior_returns, posterior_cov, implied_weights, view_impact
    """
    n = len(market_caps)
    w_mkt = market_caps / market_caps.sum()
    Sigma = cov_matrix

    # Implied equilibrium returns
    Pi = risk_aversion * Sigma @ w_mkt

    if P is None or Q is None:
        return {
            "posterior_returns": Pi,
            "posterior_cov": Sigma,
            "implied_weights": w_mkt,
            "view_impact": np.zeros(n),
        }

    k = P.shape[0]

    # Uncertainty of views
    if omega is None:
        omega = np.diag(delta * np.diag(P @ (tau * Sigma) @ P.T))

    tau_Sigma_inv = np.linalg.inv(tau * Sigma)
    Omega_inv = np.linalg.inv(omega)

    # Posterior expected returns via Woodbury identity
    M_inv = np.linalg.inv(tau_Sigma_inv + P.T @ Omega_inv @ P)
    posterior_returns = M_inv @ (tau_Sigma_inv @ Pi + P.T @ Omega_inv @ Q)

    # Posterior covariance
    posterior_cov = Sigma + np.linalg.inv(tau_Sigma_inv + P.T @ Omega_inv @ P)

    # Optimal weights
    implied_weights = np.linalg.solve(
        risk_aversion * posterior_cov, posterior_returns
    )

    # View impact: deviation from market weights
    view_impact = implied_weights - w_mkt

    return {
        "posterior_returns": posterior_returns,
        "posterior_cov": posterior_cov,
        "implied_weights": implied_weights,
        "view_impact": view_impact,
    }
`,
  inputOutputSpec: [
    { input: 'market_caps — market capitalization vector for each asset (used to derive equilibrium Π)', output: 'posterior_returns — Bayesian-updated expected returns combining equilibrium and views' },
    { input: 'cov_matrix — n x n asset return covariance matrix Σ', output: 'posterior_cov — uncertainty-adjusted posterior covariance matrix Σ_p' },
    { input: 'P — k x n matrix mapping assets to each investor view', output: 'implied_weights — optimal Black-Litterman portfolio allocation weights' },
    { input: 'Q — k-vector of expected returns expressed in each view', output: 'view_impact — per-asset deviation from market-cap weights attributable to views' },
    { input: 'tau — scalar controlling prior confidence (small = confident in equilibrium)', output: 'omega — implied or user-specified view uncertainty matrix' },
    { input: 'delta — default per-view confidence factor when omega is not supplied', output: 'risk_aversion — λ parameter linking return to risk (higher = more conservative)' },
  ],
  failureModes: [
    { condition: 'Views are mutually contradictory (P Π ≠ Q in incompatible directions)', consequence: 'Posterior returns collapse toward prior equilibrium; view impact vanishes regardless of stated confidence', mitigation: 'Detect conflicting views by checking sign consistency of P^T Ω^{-1} Q; resolve by reducing confidence δ or reformulating views' },
    { condition: 'Very few observations for Σ estimation (n > T/2)', consequence: 'Covariance matrix is rank-deficient; posterior weights become singular or explode', mitigation: 'Apply Ledoit-Wolf shrinkage or factor-model covariance estimation before BL; use pseudo-inverse as fallback' },
    { condition: 'τ set too large (> 0.3)', consequence: 'Prior uncertainty overwhelms equilibrium; BL degrades into standard mean-variance with unstable weights', mitigation: 'Set τ ∈ [0.01, 0.05] per standard practice; use cross-validation or backtesting to calibrate τ to the asset universe' },
    { condition: 'Omega is near-singular (identical confidence on linearly dependent views)', consequence: 'Matrix inversion fails numerically; posterior computation diverges', mitigation: 'Regularize Ω with a small diagonal ridge term (ε = 1e-8); check rank(P) = k before proceeding' },
    { condition: 'Implied equilibrium returns Π are far from realized returns', consequence: 'BL posterior is biased toward a stale equilibrium that no longer reflects current market conditions', mitigation: 'Re-estimate Σ using a recent rolling window (63–252 days); blend realized returns with implied equilibrium via additional shrinkage' },
  ],
};

export default dossier;
