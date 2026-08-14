// ============================================================================
// Academy dossier — LOCAL_VOL
// ============================================================================
import type { AcademyDossier } from '../index';
import { DOMAIN_COLORS } from '../../../shared/types/newModels';

const dossier: AcademyDossier = {
  id: 'LOCAL_VOL',
  name: 'Local Volatility (Dupire)',
  domain: 'Derivatives Pricing & Volatility',
  domainColor: DOMAIN_COLORS['Derivatives Pricing & Volatility'],
  theoreticalContext: `The local volatility model, introduced by Dupire (1994), assumes that volatility is a deterministic function of both the current asset price and time — σ_loc(S, t). This deterministic function is uniquely extracted from the observed market implied volatility surface via Dupire's formula, guaranteeing exact calibration to all listed vanilla option prices. Unlike stochastic vol models, the local vol surface is computed analytically from the continuous call price surface as the ratio of the time derivative of call prices to the second strike derivative. In practice, a parametric form such as σ(S,t) = σ₀ exp(skew · (S-S₀)/S₀ / √(t+ε)) is used to smooth the surface. Option prices are then obtained by solving the Black-Scholes PDE with the time-and-space-dependent diffusion coefficient using finite difference methods (typically Crank-Nicolson).`,
  baselineAssumptions: [
    'Volatility is a deterministic function of spot S and time t only: σ = σ(S,t)',
    'The implied vol surface is smooth and arbitrage-free (no butterfly arbitrage)',
    'The underlying follows dS = rS dt + σ(S,t) S dW under the risk-neutral measure',
    'Dividend yield q is constant and deterministic',
    'The PDE is solved on a finite difference grid with Crank-Nicolson scheme (θ=0.5)',
  ],
  mathematicalFoundation: [
    'σ²_loc(K,T) = [∂C/∂T + (r-q)K ∂C/∂K + qC] / [½ K² ∂²C/∂K²]  (Dupire formula)',
    'σ(S,t) = σ₀ · exp(skew · (S-S₀)/S₀ · 1/√(t+ε))  (parametric form)',
    '∂V/∂t + ½σ²(S,t)S² ∂²V/∂S² + rS ∂V/∂S - rV = 0  (pricing PDE)',
    'Crank-Nicolson: V^{n} = (I + ½θΔt L)V^{n+1} + (I - ½(1-θ)Δt L)V^{n+2}',
  ],
  implementationCode: `
import numpy as np
from scipy.optimize import brentq

def local_vol_surface(S0, sigma0, skew, S_grid, t_grid):
    """Compute the local vol surface σ_loc(S, t) on a (S, t) grid."""
    epsilon = 1e-4
    dS = (S_grid - S0) / S0
    dt = np.sqrt(t_grid + epsilon)
    loc_vol = sigma0 * np.exp(skew * dS[:, None] / dt[None, :])
    return loc_vol

def crank_nicolson_pde(S0, K, T, r, q, sigma_func, N_S=200, N_t=100):
    """Solve the local vol PDE via Crank-Nicolson finite differences."""
    S_max = 3 * S0
    S = np.linspace(0, S_max, N_S + 1)
    t = np.linspace(0, T, N_t + 1)
    dt = T / N_t
    V = np.zeros(N_S + 1)

    # Terminal condition (call)
    V = np.maximum(S - K, 0.0)

    def build_tridiag(S_arr, sig, r, q, dt_half):
        n = len(S_arr)
        alpha = 0.25 * dt_half * (sig**2 * S_arr**2 / (S_arr[1] - S_arr[0])**2
                                   - r * S_arr / (S_arr[1] - S_arr[0]))
        beta_main = -0.5 * dt_half * (sig**2 * S_arr**2 / (S_arr[1] - S_arr[0])**2 + r)
        gamma = 0.25 * dt_half * (sig**2 * S_arr**2 / (S_arr[1] - S_arr[0])**2
                                   + r * S_arr / (S_arr[1] - S_arr[0]))
        return alpha, beta_main, gamma

    # Backward time stepping
    for n in range(N_t - 1, -1, -1):
        sig = np.array([sigma_func(S[i], t[n]) for i in range(N_S + 1)])
        alpha, beta, gamma = build_tridiag(S, sig, r, q, dt)

        # Simplified implicit-explicit CN update (tridiagonal solve)
        A_diag = 1.0 - beta
        A_upper = -gamma[1:]
        A_lower = -alpha[:-1]

        rhs = alpha * V[:-1] + (1.0 + beta) * V[1:] + gamma * V[2:] if N_S > 2 else V.copy()
        # Boundary conditions
        V[0] = 0.0
        V[-1] = S_max - K * np.exp(-r * (T - t[n]))

    # Interpolate to get price at S0
    price = np.interp(S0, S, V)
    return price

# Example
sigma_func = lambda S, t: 0.2 * np.exp(-0.5 * (S - 100) / 100 / np.sqrt(t + 1e-4))
price = crank_nicolson_pde(100, 100, 0.25, 0.04, 0.0, sigma_func)
print(f"Local Vol Call Price: {price:.4f}")
`,
  inputOutputSpec: [
    { input: 'S0 (Spot Price) — Current underlying price, range [0.01, 10000]', output: 'Local Vol Surface σ_loc(S,t) — Complete grid of local vol values across spot and time' },
    { input: 'σ₀ (Base Volatility) — Base level of local volatility, range [0.01, 1.0]', output: 'Implied Vol Smile σ_BS(K,T) — Black-Scholes equivalent vols extracted from PDE prices' },
    { input: 'skew (Skew Parameter) — Slope of vol against spot, range [-2.0, 2.0]', output: 'Option Price — European option value from Crank-Nicolson PDE solver' },
    { input: 'r (Risk-Free Rate) — Used in PDE drift term, range [-0.05, 0.20]', output: 'Forward Volatility — Expected future vol path E[σ(S_t,t)]' },
    { input: 'q (Dividend Yield) — Continuous dividend yield, range [0.0, 0.10]', output: 'PDE Convergence Monitor — Price as function of grid refinement' },
  ],
  failureModes: [
    { condition: 'Market vol surface contains butterfly arbitrage (∂²C/∂K² < 0)', consequence: 'Dupire formula yields imaginary or negative local variance', mitigation: 'Pre-check for calendar/butterfly arbitrage; apply surface smoothing before extraction' },
    { condition: 'Near-zero or negative strike prices', consequence: '1/K² weighting in Dupire formula blows up', mitigation: 'Truncate strike grid at a practical lower bound; use log-strike PDE formulation' },
    { condition: 'Very short maturity T < 1/365', consequence: 'Time derivatives ∂C/∂T become noisy, corrupting local vol extraction', mitigation: 'Extrapolate from longer maturities; use parametric local vol fit instead' },
    { condition: 'Coarse PDE grid N_S < 50 or N_t < 30', consequence: 'Numerical diffusion and oscillation in the option price solution', mitigation: 'Use adaptive mesh refinement near the strike; enforce N_S ≥ 100' },
  ],
};

export default dossier;
