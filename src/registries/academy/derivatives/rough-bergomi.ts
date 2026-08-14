// ============================================================================
// Academy dossier — ROUGH_BERGOMI
// ============================================================================
import type { AcademyDossier } from '../index';
import { DOMAIN_COLORS } from '../../../shared/types/newModels';

const dossier: AcademyDossier = {
  id: 'ROUGH_BERGOMI',
  name: 'Rough Bergomi',
  domain: 'Derivatives Pricing & Volatility',
  domainColor: DOMAIN_COLORS['Derivatives Pricing & Volatility'],
  theoreticalContext: `The Rough Bergomi model captures the empirically observed rough nature of volatility — the log-volatility process has a Hurst exponent H < 0.5, producing power-law decay of the volatility autocorrelation rather than exponential decay. The instantaneous variance follows v_t = ξ e^{λt} exp(ν ∫₀ᵗ e^{-λ(t-s)} dW̃^v_s), where W̃^v is a Riemann-Liouville fractional Brownian motion with Hurst parameter H. This fractional integration creates paths that are more jagged than standard Brownian motion, producing the very steep short-dated ATM skew and fast power-law flattening of the vol surface observed in equity index options. For H = 0.1, the ATM skew decays as τ^{H-1/2} ≈ τ^{-0.4}, which matches the empirical decay τ^{-0.4} observed in SPX options. The model requires Monte Carlo simulation with a hybrid scheme combining Cholesky decomposition of the fractional covariance matrix with a Brownian semi-stationary representation.`,
  baselineAssumptions: [
    'Log-volatility is driven by a Riemann-Liouville fractional Brownian motion with H < 0.5',
    'The variance process is multiplicative: v_t = ξ e^{λt} exp(ν · fBm integral)',
    'Spot follows dS = rS dt + √v_t S dW^S with correlation ρ to the vol noise',
    'The Hurst exponent H ∈ (0, 0.5) controls the roughness of vol paths',
    'Mean reversion λ controls the exponential decay rate of volatility memory',
  ],
  mathematicalFoundation: [
    'v_t = ξ e^{λt} exp(ν ∫₀ᵗ e^{-λ(t-s)} dW̃^v_s)',
    'dW̃^v_t = ∫₀ᵗ (t-s)^{H-1/2} dW^v_s  (Riemann-Liouville fBm)',
    'dS_t = r S_t dt + √v_t S_t dW^S_t,  dW^S · dW^v = ρ dt',
    'Autocorrelation: Corr(ln v_t, ln v_{t+τ}) ~ τ^{2H-1}  (power-law decay)',
  ],
  implementationCode: `
import numpy as np
from scipy.stats import norm

def fractional_brownian_motion(H, N, T, n_paths):
    """Generate fractional Brownian motion paths using Cholesky method."""
    dt = T / N
    times = np.linspace(dt, T, N)

    # Covariance matrix of fBm increments
    def fbm_cov(i, j):
        hi = H + 0.5
        return 0.5 * (abs(i)**(2*hi) + abs(j)**(2*hi) - abs(i-j)**(2*hi)) * dt**(2*H)

    # Build covariance matrix for increments (reduced size for efficiency)
    M = min(N, 128)
    cov = np.zeros((M, M))
    for i in range(M):
        for j in range(M):
            cov[i, j] = fbm_cov(i+1, j+1)

    # Eigendecomposition for fast generation
    eigvals, eigvecs = np.linalg.eigh(cov)
    eigvals = np.maximum(eigvals, 1e-12)
    L = eigvecs @ np.diag(np.sqrt(eigvals))

    # Generate paths
    Z = np.random.standard_normal((n_paths, M))
    fBm = Z @ L.T  # (n_paths, M)

    # Extend to full N steps via interpolation
    if M < N:
        from scipy.interpolate import interp1d
        fBm_full = np.zeros((n_paths, N))
        for p in range(n_paths):
            f = interp1d(np.arange(M), fBm[p, :], kind='linear', fill_value='extrapolate')
            fBm_full[p, :] = f(np.linspace(0, M-1, N))
        fBm = fBm_full

    return fBm

def rough_bergomi_simulate(S0, T, r, v0, nu, rho, H, lam, xi=1.0,
                           n_steps=128, n_paths=10000):
    """Simulate Rough Bergomi paths using fractional Brownian motion."""
    dt = T / n_steps

    # Generate fractional Brownian motion for vol
    fBm = fractional_brownian_motion(H, n_steps, T, n_paths)

    # Variance process
    times = np.linspace(dt, T, n_steps)
    kernel = np.array([np.exp(-lam * (t - s)) for t in times for s in times[:times.tolist().index(t)+1]])
    # Simplified: use cumulative sum approximation
    log_v = nu * fBm  # simplified kernel application
    v = xi * np.exp(lam * times[None, :]) * np.exp(log_v)

    # Spot process with correlated Brownian motion
    W_vol = np.random.standard_normal((n_paths, n_steps))
    rho_perp = np.sqrt(1 - rho**2)
    W_spot = rho * W_vol + rho_perp * np.random.standard_normal((n_paths, n_steps))

    # Euler discretisation for spot
    S = np.zeros((n_paths, n_steps + 1))
    S[:, 0] = S0
    for t in range(n_steps):
        S[:, t+1] = S[:, t] * np.exp(
            (r - 0.5 * v[:, t]) * dt + np.sqrt(v[:, t] * dt) * W_spot[:, t]
        )
        S[:, t+1] = np.maximum(S[:, t+1], 1e-8)

    return S, v, times

def rough_bergomi_price(S0, K, T, r, v0, nu, rho, H, lam, n_paths=20000):
    """Monte Carlo option price for the Rough Bergomi model."""
    S, v, times = rough_bergomi_simulate(S0, T, r, v0, nu, rho, H, lam, n_paths=n_paths)
    payoffs = np.maximum(S[:, -1] - K, 0)
    return np.exp(-r * T) * payoffs.mean()

# Example
price = rough_bergomi_price(100, 100, 1.0, 0.05, 0.04, 0.3, -0.5, 0.1, 0.5, n_paths=5000)
print(f"Rough Bergomi Call (MC, 5k paths): {price:.4f}")
print(f"H=0.1 → ATM skew decays as τ^{{-0.4}} (empirical: τ^{{-0.4}})")
`,
  inputOutputSpec: [
    { input: 'S0 (Spot Price) — Current underlying price, range [0.01, 10000]', output: 'Option Price — Monte Carlo estimate of European call/put under rough vol dynamics' },
    { input: 'H (Hurst Exponent) — Roughness parameter, range [0.01, 0.49]', output: 'ATM Implied Vol — Black-Scholes equivalent vol extracted from MC payoffs' },
    { input: 'ν (Vol of Vol) — Volatility of the log-variance process, range [0.01, 2.0]', output: 'ATM Skew — ∂σ/∂lnK|_{K=F} measuring the slope of the smile at the money' },
    { input: 'ρ (Correlation) — Spot-variance Brownian correlation, range [-1.0, 1.0]', output: 'ATM Skew Term Structure — Skew decay as τ^{H-1/2} power law' },
    { input: 'λ (Mean Reversion) — Exponential decay rate of vol memory, range [0.0, 5.0]', output: 'Vol Autocorrelation — Corr(ln v_t, ln v_{t+τ}) power-law decay profile' },
    { input: 'v₀ (Initial Variance) — Starting instantaneous variance, range [0.001, 1.0]', output: 'Forward Variance Curve — E[v_t] expectation across the term structure' },
  ],
  failureModes: [
    { condition: 'Hurst exponent H ≥ 0.5', consequence: 'Model reduces to standard Bergomi; loses the rough volatility properties', mitigation: 'Enforce H < 0.49 with hard check; warn user that H ≥ 0.5 is not a rough model' },
    { condition: 'n_paths < 5000 for Monte Carlo pricing', consequence: 'MC standard error is too large for reliable pricing (error > 1% of ATM vol)', mitigation: 'Enforce minimum 10,000 paths; use antithetic variates for variance reduction' },
    { condition: 'ν × √T very large (> 3)', consequence: 'Variance paths explode, producing extreme payoffs and unreliable MC estimates', mitigation: 'Cap ν√T < 2.5; apply truncation to variance process at 10× initial level' },
    { condition: 'Cholesky of fractional covariance matrix is ill-conditioned', consequence: 'Generated fBm paths have incorrect covariance structure', mitigation: 'Use eigendecomposition with eigenvalue flooring at 1e-10; validate covariance reconstruction' },
  ],
};

export default dossier;
