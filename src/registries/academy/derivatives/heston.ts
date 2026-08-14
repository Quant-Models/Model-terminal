// ============================================================================
// Academy dossier — HESTON
// ============================================================================
import type { AcademyDossier } from '../index';
import { DOMAIN_COLORS } from '../../../shared/types/newModels';

const dossier: AcademyDossier = {
  id: 'HESTON',
  name: 'Heston Stochastic Volatility',
  domain: 'Derivatives Pricing & Volatility',
  domainColor: DOMAIN_COLORS['Derivatives Pricing & Volatility'],
  theoreticalContext: `The Heston model extends Black-Scholes by modelling volatility as a mean-reverting square-root (CIR) process correlated with the asset price. This captures the empirically observed volatility smile and skew that constant-vol models cannot reproduce. Under the risk-neutral measure, the asset follows dS = rS dt + √v S dW^S while variance follows dv = κ(θ - v) dt + σ_v √v dW^v with correlation ρ between the two Brownian motions. The model admits semi-closed-form European option prices via Fourier inversion of a characteristic function in Gatheral form. The Feller condition 2κθ > σ_v² ensures the variance process stays strictly positive. The model naturally produces negative skew (ρ < 0) and smile convexity (σ_v > 0), making it the industry-standard stochastic volatility framework.`,
  baselineAssumptions: [
    'Variance follows a CIR (square-root) process: dv = κ(θ-v)dt + σ_v√v dW^v',
    'Spot-variance correlation ρ is constant, capturing leverage effect',
    'Feller condition 2κθ > σ_v² ensures variance stays strictly positive',
    'Risk-free rate r is constant and deterministic',
    'No dividend yield or stochastic interest rates in the base specification',
  ],
  mathematicalFoundation: [
    'dS_t = r S_t dt + √v_t S_t dW^S_t,  dv_t = κ(θ-v_t)dt + σ_v√v_t dW^v_t',
    'φ(u) = exp(C(u,τ) + D(u,τ)v₀ + iu ln S₀)  (Gatheral characteristic function)',
    'C(S₀,K,T) = S₀ - (√(S₀K)/π) ∫₀^∞ Re[e^{-iu ln(K/S₀)} φ(u-i/2) / (u²+¼)] du',
    'Feller ratio: 2κθ/σ_v² must exceed 1 for positivity of variance',
  ],
  implementationCode: `
import numpy as np
from scipy.integrate import quad
from scipy.optimize import brentq

def heston_cf(u, T, r, v0, kappa, theta, sigma_v, rho):
    """Gatheral-form characteristic function of the Heston model."""
    a = kappa * theta
    d = np.sqrt((rho * sigma_v * u * 1j - kappa)**2 - sigma_v**2 * (-u * 1j - u**2))
    g = (kappa - rho * sigma_v * u * 1j - d) / (kappa - rho * sigma_v * u * 1j + d)
    C = r * u * 1j * T + (a / sigma_v**2) * ((kappa - rho * sigma_v * u * 1j - d) * T
        - 2.0 * np.log((1 - g * np.exp(-d * T)) / (1 - g)))
    D = ((kappa - rho * sigma_v * u * 1j - d) / sigma_v**2
         * (1 - np.exp(-d * T)) / (1 - g * np.exp(-d * T)))
    return np.exp(C + D * v0)

def heston_price(S0, K, T, r, v0, kappa, theta, sigma_v, rho, option_type='call'):
    """European option price via Fourier inversion (Carr-Madan)."""
    k = np.log(K / S0)

    def integrand(u):
        phi = heston_cf(u - 1j, T, r, v0, kappa, theta, sigma_v, rho)
        return np.real(np.exp(-1j * u * k) * phi / (1j * u + u**2 / 1))

    integral, _ = quad(integrand, 1e-8, 200, limit=200)
    call = S0 - np.sqrt(S0 * K) / np.pi * integral

    if option_type == 'put':
        call = call - S0 + K * np.exp(-r * T)
    return call

def implied_vol_bs(price, S0, K, T, r, option_type='call'):
    """Extract Black-Scholes implied volatility via Brent root-finding."""
    intrinsic = max(S0 - K * np.exp(-r * T), 0) if option_type == 'call' else max(K * np.exp(-r * T) - S0, 0)
    if price <= intrinsic + 1e-10:
        return 1e-6

    def bs_price(sigma):
        d1 = (np.log(S0 / K) + (r + 0.5 * sigma**2) * T) / (sigma * np.sqrt(T))
        d2 = d1 - sigma * np.sqrt(T)
        if option_type == 'call':
            return S0 * norm.cdf(d1) - K * np.exp(-r * T) * norm.cdf(d2)
        return K * np.exp(-r * T) * norm.cdf(-d2) - S0 * norm.cdf(-d1)

    from scipy.stats import norm
    return brentq(lambda s: bs_price(s) - price, 0.001, 5.0)

# Example
price = heston_price(100, 100, 1.0, 0.05, 0.04, 2.0, 0.04, 0.3, -0.5)
iv = implied_vol_bs(price, 100, 100, 1.0, 0.05)
print(f"Heston Call: {price:.4f}, Implied Vol: {iv:.4f}")
`,
  inputOutputSpec: [
    { input: 'S0 (Spot Price) — Current underlying price, range [0.01, 10000]', output: 'Call/Put Price — European option price under stochastic volatility via Fourier inversion' },
    { input: 'v0 (Initial Variance) — Starting instantaneous variance, range [0.001, 1.0]', output: 'Implied Volatility — Black-Scholes equivalent vol from root-solving the price' },
    { input: 'κ (Mean Reversion Speed) — Rate of reversion to long-run variance θ, range [0.1, 10.0]', output: 'Volatility Term Structure — Deterministic variance trajectory θ + (v₀-θ)e^{-κt}' },
    { input: 'θ (Long-Run Variance) — Long-term mean variance level, range [0.001, 1.0]', output: 'Forward Volatility — √E[v_T] representing expected future volatility' },
    { input: 'σ_v (Vol of Vol) — Volatility of the variance process, range [0.01, 2.0]', output: 'Volatility Surface — Full smile across strikes and tenors' },
    { input: 'ρ (Correlation) — Spot-variance Brownian correlation, range [-1.0, 1.0]', output: 'Path Simulations — Sample joint paths of spot and instantaneous variance' },
  ],
  failureModes: [
    { condition: 'Feller condition violated: 2κθ ≤ σ_v²', consequence: 'Variance process can hit zero, causing numerical instability in characteristic function', mitigation: 'Check Feller condition on input; warn user and apply small-boundary correction if violated' },
    { condition: 'Very short maturity T < 1/365', consequence: 'Fourier integral oscillates rapidly, causing quadrature inaccuracy', mitigation: 'Switch to asymptotic expansion or increase integration points to 512+' },
    { condition: 'Correlation ρ near ±1', consequence: 'Extreme skew may cause implied vol root-finding to fail', mitigation: 'Bracket Brent search more carefully; use Black76 normal vol as fallback' },
    { condition: 'Deep OTM options with large |ln(K/S)|', consequence: 'Fourier integrand decays slowly, requiring larger integration domain', mitigation: 'Use Carr-Madan dampening with α=1.25 and extend upper bound to 500' },
  ],
};

export default dossier;
