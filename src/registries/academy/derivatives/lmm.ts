// ============================================================================
// Academy dossier — LMM
// ============================================================================
import type { AcademyDossier } from '../index';
import { DOMAIN_COLORS } from '../../../shared/types/newModels';

const dossier: AcademyDossier = {
  id: 'LMM',
  name: 'LIBOR Market Model (BGM)',
  domain: 'Derivatives Pricing & Volatility',
  domainColor: DOMAIN_COLORS['Derivatives Pricing & Volatility'],
  theoreticalContext: `The LIBOR Market Model (also called the BGM model after Brace, Gatarek, and Musiela) evolves a set of forward LIBOR rates F_k(t) as log-normal processes under their respective forward measures. Each forward rate corresponds to a specific tenor point (e.g., 3M, 6M, 12M LIBOR) and the model captures the full term structure of interest rates along with correlations between different tenor points. The instantaneous volatility σ_k(t) is decomposed into a product of a base level σ_f, a tenor-dependent function g_k(t), and a time-homogeneous scaling φ(t). This flexible parameterisation allows calibration to the cap/swaption vol surface. The model is the standard framework for pricing path-dependent interest rate exotics such as Bermudan swaptions, CMS spread options, and mountain range swaps, where the joint evolution of multiple rates matters.`,
  baselineAssumptions: [
    'Forward LIBOR rates F_k(t) follow log-normal dynamics under their T_k-forward measures',
    'Instantaneous volatility factorises as σ_k(t) = σ_f · g_k(t) · φ(t)',
    'Correlation structure is parameterised via a reduced-rank PCA factor model',
    'Tenors τ_k are regularly spaced from t=0 to terminal maturity T',
    'No-arbitrage ensures the relationship between forward rates and discount factors holds',
  ],
  mathematicalFoundation: [
    'dF_k(t) = σ_k(t) F_k(t) dW^k_t,  dW^i · dW^j = ρ_ij dt',
    'σ_k(t) = σ_f · g_k(t) · φ(t)  (factorised volatility structure)',
    'Correlation: ρ_ij = Σ_m λ_m e_i^(m) e_j^(m)  via PCA decomposition',
    'Caplet Price: Black-76 with σ_cap = √((1/T)∫₀ᵀ σ_k²(s)ds)',
  ],
  implementationCode: `
import numpy as np
from scipy.linalg import cholesky

def lmm_simulate(r0, sigma_f, n_tenors, n_factors, T, n_steps=1000, n_paths=100):
    """
    Simulate forward rate paths using the LIBOR Market Model.
    Returns array of shape (n_paths, n_steps+1, n_tenors).
    """
    dt = T / n_steps
    tenors = np.linspace(dt, T, n_tenors)
    tau = T / n_tenors  # tenor spacing

    # Volatility loadings g_k(t) — hump-shaped
    def g_k(k, t):
        return np.exp(-0.5 * ((t - tenors[min(k, n_tenors-1)]) / (T / 2))**2)

    # Time-homogeneous phi(t)
    def phi(t):
        return np.exp(-0.3 * t)

    # Build correlation matrix via exponential decay
    rho = np.zeros((n_tenors, n_tenors))
    for i in range(n_tenors):
        for j in range(n_tenors):
            rho[i, j] = np.exp(-0.1 * abs(i - j))

    # PCA factor reduction
    eigenvalues, eigenvectors = np.linalg.eigh(rho)
    idx = np.argsort(eigenvalues)[::-1][:n_factors]
    eigenvectors_red = eigenvectors[:, idx]
    sqrt_eigenvalues = np.sqrt(np.maximum(eigenvalues[idx], 0))
    L = eigenvectors_red @ np.diag(sqrt_eigenvalues)

    # Cholesky for correlated Brownian motions
    cov = L @ L.T
    try:
        chol = cholesky(cov, lower=True)
    except np.linalg.LinAlgError:
        cov += 1e-6 * np.eye(n_tenors)
        chol = cholesky(cov, lower=True)

    # Forward rate simulation (log-normal Euler)
    F = np.zeros((n_paths, n_steps + 1, n_tenors))
    F[:, 0, :] = r0  # all forward rates start at r0

    for step in range(n_steps):
        t = step * dt
        Z = np.random.standard_normal((n_paths, n_tenors))
        dW = Z @ chol.T

        sig_t = np.array([sigma_f * g_k(k, t) * phi(t) for k in range(n_tenors)])
        drift_corr = -0.5 * sig_t**2 * dt

        F[:, step + 1, :] = F[:, step, :] * np.exp(
            drift_corr[None, :] + sig_t[None, :] * np.sqrt(dt) * dW
        )
        # Ensure positivity
        F[:, step + 1, :] = np.maximum(F[:, step + 1, :], 1e-8)

    return F, tenors

def lmm_caplet_price(F0, sigma_f, K, T_expiry, tau, n_tenors):
    """Price a caplet using the LMM implied Black vol."""
    k_idx = int(T_expiry / tau) - 1
    k_idx = max(0, min(k_idx, n_tenors - 1))

    # Approximate caplet vol from integrated instantaneous vol
    sigma_cap = sigma_f * np.sqrt(T_expiry)  # simplified
    d1 = (np.log(F0 / K) + 0.5 * sigma_cap**2 * T_expiry) / (sigma_cap * np.sqrt(T_expiry))
    d2 = d1 - sigma_cap * np.sqrt(T_expiry)
    from scipy.stats import norm
    caplet = tau * F0 * norm.cdf(d1) - K * norm.cdf(d2)
    return caplet

# Example
F_paths, tenors = lmm_simulate(0.05, 0.01, 10, 3, 10.0, 500, 500)
avg_forwards = F_paths[:, -1, :].mean(axis=0)
print(f"Terminal forward rates: {np.round(avg_forwards, 4)}")
print(f"Tenors: {np.round(tenors, 2)}")
`,
  inputOutputSpec: [
    { input: 'r₀ (Initial Forward Rate) — Base LIBOR forward rate, range [0.001, 0.20]', output: 'Forward Rate Curves F_k(t) — Evolving term structure across all tenors over time' },
    { input: 'σ_f (Volatility Level) — Base forward rate volatility, range [0.001, 0.05]', output: 'Instantaneous Volatility σ_k(t) — Hump-shaped vol by tenor and time' },
    { input: 'n_Factors (Number of PCA Factors) — Principal component dimensions, range [1, 5]', output: 'Factor Loadings — PCA eigenvectors decomposing the correlation structure' },
    { input: 'n_Tenors (Number of Tenors) — Forward rate tenor points, range [5, 40]', output: 'Covariance Matrix Σ_ij — Full tenor-by-tenor covariance structure' },
    { input: 'T (Max Maturity) — Maximum time horizon in years, range [1, 30]', output: 'Caplet/Swaption Prices — Interest rate derivative prices from simulated paths' },
  ],
  failureModes: [
    { condition: 'Number of factors n_factors too small relative to n_tenors', consequence: 'Correlation structure is under-represented, mispricing correlations-sensitive exotics', mitigation: 'Ensure n_factors ≥ 3 for production; use Schoenmakers-Coffey parametrisation' },
    { condition: 'Euler time step Δt too large (Δt > τ_k for any tenor)', consequence: 'Forward rates can become negative in the log-normal discretisation', mitigation: 'Use Δt ≤ min(τ_k)/10; apply Brownian bridge correction for long steps' },
    { condition: 'Very high volatility σ_f × T > 1', consequence: 'Log-normal forward rates develop extreme values, destabilising the simulation', mitigation: 'Use log-Euler scheme with full truncation; cap individual rate moves' },
    { condition: 'Cholesky factorisation fails on correlation matrix', consequence: 'Negative eigenvalues from numerical errors prevent valid decomposition', mitigation: 'Add small ridge ε·I to the correlation matrix; use eigendecomposition with flooring' },
  ],
};

export default dossier;
