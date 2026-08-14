// ============================================================================
// Academy dossier — BINOMIAL
// ============================================================================
import type { AcademyDossier } from '../index';
import { DOMAIN_COLORS } from '../../../shared/types/newModels';

const dossier: AcademyDossier = {
  id: 'BINOMIAL',
  name: 'Binomial Tree (CRR)',
  domain: 'Derivatives Pricing & Volatility',
  domainColor: DOMAIN_COLORS['Derivatives Pricing & Volatility'],
  theoreticalContext: `The Cox-Ross-Rubinstein binomial tree discretises the asset price evolution into a recombining lattice and prices options via risk-neutral backward induction. The model builds a tree of possible asset price paths over N time steps, where at each step the price can move up by factor u = exp(σ√Δt) or down by factor d = 1/u. A risk-neutral probability p = (exp(rΔt) - d)/(u - d) governs the branching. Options are priced by computing payoffs at terminal nodes and discounting backwards through the tree. The model naturally handles American-style early exercise by comparing the immediate exercise value against the continuation value at each node. It converges to the Black-Scholes closed form as the number of steps increases, with oscillating even/odd step bias.`,
  baselineAssumptions: [
    'Asset prices follow a geometric random walk with constant volatility σ',
    'Risk-free interest rate r is constant and continuously compounded',
    'No dividends are paid during the option lifetime (European case)',
    'The binomial tree is recombining — up-then-down equals down-then-up',
    'Trading is frictionless with no transaction costs or taxes',
  ],
  mathematicalFoundation: [
    'u = exp(σ√Δt), d = exp(-σ√Δt) = 1/u, Δt = T/n',
    'p = (exp(rΔt) - d) / (u - d)',
    'C = exp(-rΔt) · [p · Cu + (1-p) · Cd]',
    'American: V = max(K - S, exp(-rΔt) · [pVu + (1-p)Vd])',
  ],
  implementationCode: `
import numpy as np
from scipy.stats import norm

def binomial_tree_crr(S0, K, T, r, sigma, n, option_type='call', american=False):
    dt = T / n
    u = np.exp(sigma * np.sqrt(dt))
    d = 1.0 / u
    p = (np.exp(r * dt) - d) / (u - d)
    disc = np.exp(-r * dt)

    # Terminal asset prices
    ST = S0 * u ** np.arange(n, -1, -1) * d ** np.arange(0, n + 1, 1)

    # Terminal option values
    if option_type == 'call':
        V = np.maximum(ST - K, 0.0)
    else:
        V = np.maximum(K - ST, 0.0)

    # Backward induction
    for i in range(n - 1, -1, -1):
        Si = S0 * u ** np.arange(i, -1, -1) * d ** np.arange(0, i + 1, 1)
        continuation = disc * (p * V[:-1] + (1 - p) * V[1:])
        if american:
            if option_type == 'call':
                exercise = np.maximum(Si - K, 0.0)
            else:
                exercise = np.maximum(K - Si, 0.0)
            V = np.maximum(continuation, exercise)
        else:
            V = continuation

    # Greeks from root nodes
    delta = (V[0] - V[1]) / (S0 * u - S0 * d)

    return V[0], delta

def black_scholes(S0, K, T, r, sigma, option_type='call'):
    d1 = (np.log(S0 / K) + (r + 0.5 * sigma**2) * T) / (sigma * np.sqrt(T))
    d2 = d1 - sigma * np.sqrt(T)
    if option_type == 'call':
        return S0 * norm.cdf(d1) - K * np.exp(-r * T) * norm.cdf(d2)
    return K * np.exp(-r * T) * norm.cdf(-d2) - S0 * norm.cdf(-d1)

# Example
price, delta = binomial_tree_crr(100, 100, 0.25, 0.04, 0.22, 50)
bs_ref = black_scholes(100, 100, 0.25, 0.04, 0.22)
print(f"Binomial: {price:.4f}, BS Reference: {bs_ref:.4f}, Error: {abs(price-bs_ref):.6f}")
`,
  inputOutputSpec: [
    { input: 'S0 (Spot Price) — Current underlying asset price, range [0.01, 10000]', output: 'Call/Put Price — European option price from lattice backward induction' },
    { input: 'K (Strike Price) — Option strike price, range [0.01, 10000]', output: 'American Premium — Extra value from early exercise right' },
    { input: 'T (Time to Maturity) — Time to expiration in years, range [0.01, 10]', output: 'Delta — Hedge ratio (V_u - V_d)/(S_u - S_d) from lattice root' },
    { input: 'r (Risk-Free Rate) — Continuously compounded rate, range [-0.05, 0.20]', output: 'Convergence Error — Difference vs Black-Scholes closed form' },
    { input: 'σ (Volatility) — Annualised volatility, range [0.01, 2.00]', output: 'Full Price Tree — Complete lattice of option values at every node' },
    { input: 'n (Tree Steps) — Number of time steps, range [10, 500]', output: 'Early Exercise Boundary — Critical asset price S*(t) for American options' },
  ],
  failureModes: [
    { condition: 'Number of steps n is too small (n < 20)', consequence: 'Large approximation error with visible even/odd oscillation bias', mitigation: 'Use n ≥ 100 for production pricing; convergence error decays as O(1/n)' },
    { condition: 'Very high volatility σ > 1.5 with large T', consequence: 'Extreme tree spreading causes numerical instability and negative continuation values', mitigation: 'Cap tree width by using log-price space or limit σ*T product' },
    { condition: 'Deep in-the-money American puts with high rates', consequence: 'Early exercise boundary may be missed with coarse discretisation', mitigation: 'Increase n or use adaptive stepping near the exercise boundary' },
  ],
};

export default dossier;
