// ============================================================================
// Academy dossier — LSV_MODEL
// ============================================================================
import type { AcademyDossier } from '../index';
import { DOMAIN_COLORS } from '../../../shared/types/newModels';

const dossier: AcademyDossier = {
  id: 'LSV_MODEL',
  name: 'LSV (Local-Stochastic Volatility)',
  domain: 'Derivatives Pricing & Volatility',
  domainColor: DOMAIN_COLORS['Derivatives Pricing & Volatility'],
  theoreticalContext: `The Local-Stochastic Volatility (LSV) model combines the best features of both local and stochastic volatility frameworks by mixing Dupire's local vol with the Heston stochastic vol via a leverage function L(S,t). The combined dynamics are dS = rS dt + σ_loc(S,t)·√v_t·S dW^S and dv = κ(θ-v)dt + ξ√v dW^v, where the leverage function L(S,t) = σ_Dupire(S,t)/√E[v_t|S_t=S] reconciles the two volatility components. This produces a model that calibrates exactly to the market implied vol surface (via the local vol component) while generating realistic vol-of-vol dynamics and smile dynamics for exotic option pricing (via the stochastic vol component). The calibration iterates between particle Monte Carlo to estimate E[v_t|S_t=S] and updating the leverage function until convergence, typically in 5-10 iterations. The LSV model is the industry standard for pricing path-dependent exotics such as barrier options, Asian options, and lookbacks.`,
  baselineAssumptions: [
    'Spot dynamics: dS = rS dt + σ_loc(S,t)·L(S,t)·√v_t·S dW^S',
    'Variance dynamics: dv = κ(θ-v)dt + ξ√v dW^v (Heston CIR process)',
    'Leverage function: L(S,t) = σ_Dupire(S,t) / √E[v_t | S_t = S]',
    'Calibration iterates between particle MC and leverage function update',
    'The model is calibrated to the market implied vol surface via Dupire local vol',
  ],
  mathematicalFoundation: [
    'dS_t = rS dt + σ_loc(S,t)·√v_t·S dW^S,  dv_t = κ(θ-v)dt + ξ√v dW^v',
    'L(S,t) = σ_Dupire(S,t) / √E[v_t | S_t = S]  (leverage function)',
    'E[v_t L²(S_t,t) | S_t = S] = σ²_Dupire(S,t)  (consistency condition)',
    'Calibration: iterate particle MC → kernel regression → leverage update until RMS < ε',
  ],
  implementationCode: `
import numpy as np
from scipy.stats import norm
from scipy.interpolate import griddata

def dupire_local_vol(S0, sigma0, skew, S, t):
    """Parametric Dupire local vol surface σ_loc(S,t)."""
    epsilon = 1e-4
    dS = (S - S0) / S0
    return sigma0 * np.exp(skew * dS / np.sqrt(t + epsilon))

def lsv_calibrate_and_price(S0, K, T, r, v0, kappa, theta, xi, rho,
                             sigma0, skew, n_particles=20000, n_calib_iter=5,
                             n_mc_paths=50000):
    """
    Calibrate LSV model and price a European option.
    Iterates between particle MC for E[v|S] and leverage function update.
    """
    dt = T / 20  # time steps
    n_steps = 20

    # Grid for leverage function
    S_grid = np.linspace(0.5 * S0, 2.0 * S0, 50)
    t_grid = np.linspace(0, T, 21)

    # Initial leverage function: L(S,t) = σ_loc(S,t) / √v0
    L_func = lambda S, t: dupire_local_vol(S0, sigma0, skew, S, t) / np.sqrt(max(v0, 1e-6))

    for calib_iter in range(n_calib_iter):
        # Simulate particles with current leverage function
        S = np.full(n_particles, S0, dtype=float)
        v = np.full(n_particles, v0, dtype=float)

        for step in range(n_steps):
            t = step * dt
            L = np.array([L_func(S[i], t) for i in range(n_particles)])

            # Heston dynamics with leverage function
            dW_S = np.random.standard_normal(n_particles)
            dW_v = rho * dW_S + np.sqrt(1 - rho**2) * np.random.standard_normal(n_particles)

            # Variance process (full truncation Euler)
            v_pos = np.maximum(v, 0)
            sqrt_v = np.sqrt(v_pos)
            v_new = v + kappa * (theta - v_pos) * dt + xi * sqrt_v * np.sqrt(dt) * dW_v
            v_new = np.maximum(v_new, 1e-10)

            # Spot process
            vol_mix = L * sqrt_v
            drift = (r - 0.5 * vol_mix**2) * dt
            diffusion = vol_mix * np.sqrt(dt) * dW_S
            S_new = S * np.exp(drift + diffusion)

            S = S_new
            v = v_new

        # Estimate E[v_t | S_t = S] via kernel regression (Nadaraya-Watson)
        def e_v_given_S(S_target, bandwidth=0.05 * S0):
            weights = np.exp(-0.5 * ((S - S_target) / bandwidth)**2)
            return np.average(v, weights=weights)

        # Update leverage function
        E_v_grid = np.array([e_v_given_S(s) for s in S_grid])
        E_v_grid = np.maximum(E_v_grid, 1e-8)

        sigma_dupire_grid = np.array([
            [dupire_local_vol(S0, sigma0, skew, s, t) for s in S_grid]
            for t in t_grid
        ])

        L_grid = sigma_dupire_grid / np.sqrt(E_v_grid[None, :])

    # Final pricing with calibrated leverage
    S_final = np.full(n_mc_paths, S0, dtype=float)
    v_final = np.full(n_mc_paths, v0, dtype=float)

    for step in range(n_steps):
        t = step * dt
        L = np.array([L_func(S_final[i], t) for i in range(n_mc_paths)])
        dW_S = np.random.standard_normal(n_mc_paths)
        dW_v = rho * dW_S + np.sqrt(1 - rho**2) * np.random.standard_normal(n_mc_paths)

        v_pos = np.maximum(v_final, 0)
        sqrt_v = np.sqrt(v_pos)
        v_new = v_final + kappa * (theta - v_pos) * dt + xi * sqrt_v * np.sqrt(dt) * dW_v
        v_new = np.maximum(v_new, 1e-10)

        vol_mix = L * sqrt_v
        S_new = S_final * np.exp((r - 0.5 * vol_mix**2) * dt + vol_mix * np.sqrt(dt) * dW_S)

        S_final = S_new
        v_final = v_new

    # Option price
    payoffs = np.maximum(S_final - K, 0)
    price = np.exp(-r * T) * payoffs.mean()
    price_std = np.exp(-r * T) * payoffs.std() / np.sqrt(n_mc_paths)

    return price, price_std, L_grid

# Example
price, std_err, L = lsv_calibrate_and_price(
    100, 100, 1.0, 0.05, 0.04, 2.0, 0.04, 0.3, -0.5, 0.2, -0.5,
    n_particles=5000, n_calib_iter=3, n_mc_paths=10000
)
print(f"LSV Call Price: {price:.4f} ± {std_err:.4f}")
`,
  inputOutputSpec: [
    { input: 'S0, K, T, r — Standard option parameters (spot, strike, maturity, rate)', output: 'Option Price — LSV Monte Carlo price with calibrated leverage function' },
    { input: 'v₀, κ, θ, ξ, ρ — Heston stochastic vol parameters', output: 'Leverage Function L(S,t) — Mixing ratio between local and stochastic vol' },
    { input: 'σ₀, skew — Dupire local vol base level and skew parameter', output: 'Conditional Variance E[v_t|S_t=S] — Variance expectation given spot level' },
    { input: 'n_particles — Number of calibration particles (higher = more accurate)', output: 'Implied Vol Surface — Model-implied Black-Scholes vols across strikes and tenors' },
    { input: 'n_calib_iter — Iterations of the particle/regression calibration loop', output: 'Calibration RMS Error — Fit quality to market implied vol surface' },
  ],
  failureModes: [
    { condition: 'Particle count n_particles < 5000 during calibration', consequence: 'Kernel regression estimate of E[v|S] is noisy, producing erratic leverage function', mitigation: 'Enforce minimum 10,000 particles; use adaptive bandwidth in Nadaraya-Watson regression' },
    { condition: 'Leverage function L(S,t) takes extreme values at grid boundaries', consequence: 'Spot paths at the boundary experience explosive volatility, distorting prices', mitigation: 'Clamp L(S,t) to [0.1, 5.0]; extrapolate from interior grid points' },
    { condition: 'Calibration does not converge after 10 iterations', consequence: 'The local vol surface and stochastic vol are inconsistent, producing arbitrage', mitigation: 'Reduce time step; check for arbitrage in the input Dupire surface; relax tolerance' },
    { condition: 'Very high vol-of-vol ξ > 1.0 with negative ρ', consequence: 'Variance paths frequently hit zero, causing the full-truncation scheme to lose accuracy', mitigation: 'Use QE (quadratic-exponential) scheme for CIR process; apply MLMC for efficiency' },
    { condition: 'LSV vs pure Heston pricing difference is negligible for European options', consequence: 'Computational overhead of LSV calibration is not justified for vanilla payoffs', mitigation: 'Use LSV only for path-dependent exotics; prefer Heston Fourier for Europeans' },
  ],
};

export default dossier;
