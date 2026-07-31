// ============================================================================
// derivatives — Model documentation registry (domain slice)
// ============================================================================
import type { ModelDoc } from './index';

export const DERIVATIVES_DOCS: Record<string, ModelDoc> = {

  BLACK_SCHOLES: {
    modelId: 'BLACK_SCHOLES',
    title: 'Black-Scholes-Merton Option Pricing Model',
    domain: 'Derivatives Pricing & Volatility',
    proofs: [
      'The Black-Scholes PDE: ∂V/∂t + ½σ²S²∂²V/∂S² + rS∂V/∂S - rV = 0',
      'Closed-form call: C = S₀N(d₁) - Ke^{-rT}N(d₂)',
      'Closed-form put: P = Ke^{-rT}N(-d₂) - S₀N(-d₁)',
      'where d₁ = [ln(S₀/K) + (r + σ²/2)T] / (σ√T), d₂ = d₁ - σ√T',
      'Assumptions: continuous trading, no arbitrage, lognormal returns, constant volatility and rate.',
    ],
    params: [
      { symbol: 'S₀', name: 'Spot Price', definition: 'Current underlying asset price', typicalRange: '10 - 200,000', unit: 'USD' },
      { symbol: 'K', name: 'Strike Price', definition: 'Option exercise price', typicalRange: '10 - 200,000', unit: 'USD' },
      { symbol: 'T', name: 'Time to Expiry', definition: 'Annualized time until option expiration', typicalRange: '0.01 - 10', unit: 'Years' },
      { symbol: 'r', name: 'Risk-Free Rate', definition: 'Continuously compounded risk-free interest rate', typicalRange: '0 - 0.15', unit: 'Decimal' },
      { symbol: 'σ', name: 'Volatility', definition: 'Annualized standard deviation of log returns', typicalRange: '0.05 - 1.50', unit: 'Decimal' },
    ],
    whitepapers: [
      { title: 'The Pricing of Options and Corporate Liabilities', authors: 'F. Black, M. Scholes', year: 1973, description: 'Foundational paper deriving the Black-Scholes PDE and closed-form solutions for European options.' },
      { title: 'Theory of Rational Option Pricing', authors: 'R. C. Merton', year: 1973, description: 'Extended the Black-Scholes framework to include continuous dividends and jump-diffusion processes.' },
    ],
    codeSnippets: [
      {
        lang: 'python',
        label: 'BSM Price (Python)',
        code: `import numpy as np
from scipy.stats import norm

def bsm_price(S, K, T, r, sigma, option_type='call'):
    d1 = (np.log(S/K) + (r + 0.5*sigma**2)*T) / (sigma*np.sqrt(T))
    d2 = d1 - sigma*np.sqrt(T)
    if option_type == 'call':
        return S*norm.cdf(d1) - K*np.exp(-r*T)*norm.cdf(d2)
    return K*np.exp(-r*T)*norm.cdf(-d2) - S*norm.cdf(-d1)`,
      },
      {
        lang: 'curl',
        label: 'REST API (cURL)',
        code: `curl -X POST https://api.model-terminal.io/v1/options/black-scholes \\
  -H "Authorization: Bearer $TOKEN" \\
  -H "Content-Type: application/json" \\
  -d '{"S0":100,"K":105,"T":0.5,"r":0.05,"sigma":0.25}'`,
      },
      {
        lang: 'cpp',
        label: 'Realtime (C++)',
        code: `#include <cmath>

double normCDF(double x) {
    return 0.5 * std::erfc(-x * M_SQRT1_2);
}

double bsmCall(double S, double K, double T, double r, double sigma) {
    double d1 = (std::log(S/K) + (r + 0.5*sigma*sigma)*T) / (sigma*std::sqrt(T));
    double d2 = d1 - sigma*std::sqrt(T);
    return S*normCDF(d1) - K*std::exp(-r*T)*normCDF(d2);
}`,
      },
    ],
  },


  HESTON: {
    modelId: 'HESTON',
    title: 'Heston Stochastic Volatility Model',
    domain: 'Derivatives Pricing & Volatility',
    proofs: [
      'dS = μS dt + √v S dW₁',
      'dv = κ(θ - v) dt + σ√v dW₂',
      'dW₁ dW₂ = ρ dt',
      'Characteristic function via Fourier inversion',
      'Feller condition: 2κθ > σ² ensures v > 0',
    ],
    params: [
      { symbol: 'S₀', name: 'Spot Price', definition: 'Initial asset price', typicalRange: '10 - 500', unit: 'USD' },
      { symbol: 'v₀', name: 'Initial Variance', definition: 'Current instantaneous variance', typicalRange: '0.01 - 1.0', unit: 'Decimal' },
      { symbol: 'κ', name: 'Mean Reversion Speed', definition: 'Rate at which variance reverts to long-run mean', typicalRange: '0.1 - 10.0', unit: 'Rate' },
      { symbol: 'θ', name: 'Long-Run Variance', definition: 'Long-term mean variance level', typicalRange: '0.01 - 1.0', unit: 'Decimal' },
      { symbol: 'σ', name: 'Vol of Vol', definition: 'Volatility of the variance process', typicalRange: '0.01 - 2.0', unit: 'Decimal' },
      { symbol: 'ρ', name: 'Correlation', definition: 'Spot-variance correlation', typicalRange: '-0.99 - 0.99', unit: 'Correlation' },
    ],
    whitepapers: [
      { title: 'A Closed-Form Solution for Options with Stochastic Volatility', authors: 'S. Heston', year: 1993, description: 'Introduced semi-analytical pricing for stochastic volatility using characteristic functions.' },
    ],
    codeSnippets: [
      {
        lang: 'python',
        label: 'Heston Price (Python)',
        code: `import numpy as np
from scipy.integrate import quad

def heston_price(S, K, T, r, v0, kappa, theta, sigma, rho):
    # Numerical integration of characteristic function
    # See Heston 1993 for full implementation
    pass`,
      },
    ],
  },


  BINOMIAL: {
    modelId: 'BINOMIAL',
    title: 'Binomial Option Pricing Model (Lattice)',
    domain: 'Derivatives Pricing & Volatility',
    proofs: [
      'u = e^{σ√Δt}, d = e^{-σ√Δt} (Cox-Ross-Rubinstein)',
      'Risk-neutral probability: p = (e^{rΔt} - d) / (u - d)',
      'Option price computed by backward induction',
      'Converges to Black-Scholes as n → ∞',
    ],
    params: [
      { symbol: 'S₀', name: 'Spot Price', definition: 'Current underlying asset price', typicalRange: '10 - 500', unit: 'USD' },
      { symbol: 'K', name: 'Strike Price', definition: 'Option exercise price', typicalRange: '10 - 500', unit: 'USD' },
      { symbol: 'T', name: 'Time to Expiry', definition: 'Annualized time to expiration', typicalRange: '0.01 - 5', unit: 'Years' },
      { symbol: 'r', name: 'Risk-Free Rate', definition: 'Continuously compounded risk-free rate', typicalRange: '0 - 0.15', unit: 'Decimal' },
      { symbol: 'σ', name: 'Volatility', definition: 'Annualized volatility', typicalRange: '0.05 - 1.50', unit: 'Decimal' },
      { symbol: 'n', name: 'Steps', definition: 'Number of binomial time steps', typicalRange: '50 - 500', unit: 'Steps' },
    ],
    whitepapers: [
      { title: 'Option Pricing: A Simplified Approach', authors: 'J. Cox, S. Ross, M. Rubinstein', year: 1979, description: 'Introduced the binomial lattice method for American and European option pricing.' },
    ],
    codeSnippets: [
      {
        lang: 'python',
        label: 'Binomial Tree (CRR)',
        code: `def binomial_price(S, K, T, r, sigma, n, is_call=True):
    dt = T / n
    u = np.exp(sigma * np.sqrt(dt))
    d = 1 / u
    p = (np.exp(r*dt) - d) / (u - d)
    # Terminal payoffs
    C = np.maximum(0, S * u**np.arange(n, -1, -1) * d**np.arange(0, n+1, 1) - K) if is_call else np.maximum(0, K - S * u**np.arange(n, -1, -1) * d**np.arange(0, n+1, 1))
    # Backward induction
    for i in range(n, 0, -1):
        C = np.exp(-r*dt) * (p * C[1:i+1] + (1-p) * C[0:i])
    return C[0]`,
      },
    ],
  },


  SABR: {
    modelId: 'SABR',
    title: 'SABR Stochastic Volatility Model',
    domain: 'Derivatives Pricing & Volatility',
    proofs: [
      'dF = σF^β dW₁, dσ = ασ dW₂, dW₁dW₂ = ρdt',
      'Closed-form implied volatility approximation (Hagan 2002)',
      'Captures volatility smile dynamics for fixed income and FX',
      'β controls the backbone (0 = stochastic, 1 = lognormal)',
    ],
    params: [
      { symbol: 'F', name: 'Forward Price', definition: 'Current forward/futures price', typicalRange: '50 - 200', unit: 'USD' },
      { symbol: 'K', name: 'Strike Price', definition: 'Option strike price', typicalRange: '50 - 200', unit: 'USD' },
      { symbol: 'T', name: 'Time to Expiry', definition: 'Time to option expiration', typicalRange: '0.01 - 10', unit: 'Years' },
      { symbol: 'α', name: 'Alpha', definition: 'Initial volatility level', typicalRange: '0.01 - 0.50', unit: 'Decimal' },
      { symbol: 'β', name: 'Beta', definition: 'Shape parameter (CEV exponent)', typicalRange: '0 - 1', unit: 'Coefficient' },
      { symbol: 'ρ', name: 'Correlation', definition: 'Forward-volatility correlation', typicalRange: '-0.99 - 0.99', unit: 'Correlation' },
      { symbol: 'ν', name: 'Vol of Vol', definition: 'Volatility of volatility', typicalRange: '0.01 - 2.0', unit: 'Decimal' },
    ],
    whitepapers: [
      { title: 'Managing Smile Risk', authors: 'P. Hagan, D. Kumar, A. Lesniewski, D. Woodward', year: 2002, description: 'Introduced SABR model and closed-form implied vol approximation for smile management.' },
    ],
    codeSnippets: [
      {
        lang: 'cpp',
        label: 'SABR Implied Vol (C++)',
        code: `double sabrImpliedVol(double F, double K, double T, double alpha, double beta, double rho, double nu) {
    double z = nu / alpha * pow(F*K, (1-beta)/2) * log(F/K);
    double xz = log((sqrt(1-2*rho*z+z*z)+z-rho)/(1-rho));
    double num = alpha / (pow(F*K, (1-beta)/2) * (1 + pow(1-beta,2)/24*pow(log(F/K),2) + pow(1-beta,4)/1920*pow(log(F/K),4)));
    double denom = 1 + (pow(1-beta,2)/24*alpha*alpha/(pow(F*K,1-beta)) + 0.25*rho*beta*nu*alpha/pow(F*K,(1-beta)/2) + (2-3*rho*rho)/24*nu*nu)*T;
    return num * (z/xz) * denom;
}`,
      },
    ],
  },


  LOCAL_VOL: {
    modelId: 'LOCAL_VOL',
    title: 'Local Volatility Model (Dupire)',
    domain: 'Derivatives Pricing & Volatility',
    proofs: [
      'Dupire formula: σ²_loc(K,T) = 2∂C/∂T / (K²∂²C/∂K²)',
      'Captures full volatility surface from option prices',
      'Each node in the surface follows a deterministic function of S and t',
      'Maintains no-arbitrage condition across strikes and maturities',
    ],
    params: [
      { symbol: 'S₀', name: 'Spot Price', definition: 'Current underlying price', typicalRange: '50 - 200', unit: 'USD' },
      { symbol: 'K', name: 'Strike Range', definition: 'Base strike for surface', typicalRange: '50 - 200', unit: 'USD' },
      { symbol: 'σ_ATM', name: 'ATM Vol', definition: 'At-the-money base volatility', typicalRange: '0.10 - 0.40', unit: 'Decimal' },
      { symbol: '∂σ/∂K', name: 'Skew Slope', definition: 'Volatility skew per unit strike', typicalRange: '-0.005 - 0.005', unit: 'Skew' },
      { symbol: '∂σ/∂T', name: 'Term Structure', definition: 'Volatility change per unit time', typicalRange: '-0.01 - 0.01', unit: 'Slope' },
    ],
    whitepapers: [
      { title: 'Pricing with a Smile', authors: 'B. Dupire', year: 1994, description: 'Derived the local volatility formula, enabling non-parametric volatility surface construction.' },
    ],
    codeSnippets: [
      {
        lang: 'python',
        label: 'Dupire Local Vol',
        code: `def dupire_local_vol(S, K, T, r, q, sigma_atm, dSigmaDK, dSigmaDT):
    sigma = sigma_atm + dSigmaDK*(K-S) + dSigmaDT*(T-0.5)
    d1 = (np.log(S/K) + (r - q + 0.5*sigma**2)*T) / (sigma*np.sqrt(T))
    return sigma  # Used in PDE or MC simulation`,
      },
    ],
  },


  VIX_VARIANCE: {
    modelId: 'VIX_VARIANCE',
    title: 'VIX Variance Swap & Volatility Index Model',
    domain: 'Derivatives Pricing & Volatility',
    proofs: [
      'VIX² = 2/T ∑ ΔK/K² e^{rT} Q(K) - 1/T [F/K₀-1]²',
      'SPX option portfolio replicating variance swap',
      'Model-free implied variance from out-of-money options',
      '30-day forward-looking risk-neutral volatility',
    ],
    params: [
      { symbol: 'S₀', name: 'Spot Price', definition: 'Current underlying index level', typicalRange: '3000 - 6000', unit: 'Index' },
      { symbol: 'r', name: 'Risk-Free Rate', definition: 'Short-term risk-free rate', typicalRange: '0 - 0.10', unit: 'Decimal' },
      { symbol: 'σ', name: 'Base Vol', definition: 'ATM volatility for VIX calculation', typicalRange: '0.10 - 0.40', unit: 'Decimal' },
      { symbol: 'T', name: 'Time to Expiry', definition: 'Days to VIX settlement', typicalRange: '7 - 365', unit: 'Days' },
    ],
    whitepapers: [
      { title: 'More Than You Ever Wanted to Know About Volatility Swaps', authors: 'K. Demeterfi, E. Derman, M. Kamal, J. Zou', year: 1999, description: 'Comprehensive treatment of variance swaps and the VIX methodology.' },
    ],
    codeSnippets: [
      {
        lang: 'python',
        label: 'VIX Calculation',
        code: `def vix_calculation(options, r, T):
    # options: list of (strike, call_price, put_price)
    variance = 0
    F = estimate_forward(options, r, T)
    for K, call, put in options:
        Q = call if K >= F else put
        variance += (np.exp(r*T) / K**2) * Q
    return np.sqrt(2 / T * variance) * 100`,
      },
    ],
  },


  LMM: {
    modelId: 'LMM',
    title: 'LIBOR Market Model (Brace-Gatarek-Musiela)',
    domain: 'Derivatives Pricing & Volatility',
    proofs: [
      'dF_k(t) = σ_k(t) F_k(t) dW_t^k (forward rate dynamics)',
      'σ_k(t) = γ_k(t)(1 - ρ_k)/(1 - F_k(t)) (skew parameterization)',
      'Caplet pricing via lognormal assumption on individual forwards',
      'Swaption pricing via Monte Carlo simulation of forward rate paths',
    ],
    params: [
      { symbol: 'r0', name: 'Initial Short Rate', definition: 'Starting short rate', typicalRange: '0.01 - 0.10', unit: 'Decimal' },
      { symbol: 'sigma_f', name: 'Volatility', definition: 'Forward rate volatility', typicalRange: '0.005 - 0.05', unit: 'Decimal' },
      { symbol: 'nFactors', name: 'Factors', definition: 'Number of Brownian factors', typicalRange: '1 - 5', unit: 'Integer' },
      { symbol: 'nTenors', name: 'Tenors', definition: 'Number of forward rate tenors', typicalRange: '5 - 20', unit: 'Integer' },
      { symbol: 'T', name: 'Maturity', definition: 'Time to maturity in years', typicalRange: '0.5 - 30', unit: 'Years' },
    ],
    whitepapers: [
      { title: 'Pricing Interest Rate Derivatives', authors: 'A. Brace, D. Gatarek, M. Musiela', year: 1997, description: 'Introduced the LIBOR Market Model for swaption and caplet pricing.' },
    ],
    codeSnippets: [
      {
        lang: 'python',
        label: 'LMM Forward Simulation',
        code: `import numpy as np

def lmm_simulate(F0, sigma, n_tenors, T, n_paths=10000, n_steps=100):
    dt = T / n_steps
    F = np.tile(F0, (n_paths, 1))
    for _ in range(n_steps):
        dW = np.random.standard_normal((n_paths, n_tenors)) * np.sqrt(dt)
        F += sigma * F * dW
    return F`,
      },
    ],
  },


  HESTON_NANDI: {
    modelId: 'HESTON_NANDI',
    title: 'Heston-Nandi GARCH Option Pricing',
    domain: 'Derivatives Pricing & Volatility',
    proofs: [
      'ln(S_{t+1}/S_t) = r + λh_{t+1} + √h_{t+1} · Z_{t+1}',
      'h_{t+1} = ω + α(Z_t - γ√h_t)² + βh_t',
      'Semi-closed form option price via characteristic function',
      'Captures volatility feedback and leverage effect',
    ],
    params: [
      { symbol: 'S0', name: 'Spot Price', definition: 'Current underlying price', typicalRange: '10 - 200000', unit: 'USD' },
      { symbol: 'K', name: 'Strike Price', definition: 'Option exercise price', typicalRange: '10 - 200000', unit: 'USD' },
      { symbol: 'T', name: 'Time to Expiry', definition: 'Annualized time to expiration', typicalRange: '0.01 - 10', unit: 'Years' },
      { symbol: 'r', name: 'Risk-Free Rate', definition: 'Continuously compounded risk-free rate', typicalRange: '0 - 0.15', unit: 'Decimal' },
      { symbol: 'omega', name: 'Omega', definition: 'GARCH constant term', typicalRange: '0.00001 - 0.001', unit: 'Decimal²' },
      { symbol: 'alpha', name: 'Alpha', definition: 'GARCH news impact coefficient', typicalRange: '0.01 - 0.50', unit: 'Coefficient' },
      { symbol: 'beta', name: 'Beta', definition: 'GARCH persistence parameter', typicalRange: '0.50 - 0.99', unit: 'Coefficient' },
      { symbol: 'gamma', name: 'Gamma', definition: 'Asymmetry (leverage) parameter', typicalRange: '-2.0 - 2.0', unit: 'Coefficient' },
      { symbol: 'lambda', name: 'Lambda', definition: 'Risk premium of volatility', typicalRange: '0 - 0.10', unit: 'Coefficient' },
    ],
    whitepapers: [
      { title: 'Option Pricing with GARCH Models', authors: 'S. L. Heston, G. Nandi', year: 2000, description: 'GARCH-based option pricing with semi-closed form solutions via characteristic functions.' },
    ],
    codeSnippets: [
      {
        lang: 'python',
        label: 'Heston-Nandi GARCH',
        code: `import numpy as np

def heston_nandi_garch(S0, K, T, r, omega, alpha, beta, gamma, lam, n_sims=10000):
    dt = T
    h0 = omega / (1 - alpha - beta)
    Z = np.random.standard_normal(n_sims)
    h1 = omega + alpha * (Z - np.sqrt(h0))**2 + beta * h0
    lnF = r - 0.5*h1 + (lam + 0.5)*h1 + np.sqrt(h1)*Z
    ST = S0 * np.exp(lnF)
    call = np.exp(-r*T) * np.mean(np.maximum(ST - K, 0))
    return call`,
      },
    ],
  },


  ROUGH_BERGOMI: {
    modelId: 'ROUGH_BERGOMI',
    title: 'Rough Bergomani Model',
    domain: 'Derivatives Pricing & Volatility',
    proofs: [
      'dS_t = μS_t dt + √v_t S_t dW_t^s',
      'v_t = ξ e^{λt} exp(ν ∫₀ᵗ e^{-λ(t-s)} dW_s^v)',
      'Hurst exponent H ≈ 0.1 (rough volatility, far below Brownian H=0.5)',
      'Captures very short-dated skew and term structure of skew',
    ],
    params: [
      { symbol: 'S0', name: 'Spot Price', definition: 'Current underlying price', typicalRange: '10 - 200000', unit: 'USD' },
      { symbol: 'K', name: 'Strike Price', definition: 'Option exercise price', typicalRange: '10 - 200000', unit: 'USD' },
      { symbol: 'T', name: 'Time to Expiry', definition: 'Annualized time to expiration', typicalRange: '0.01 - 5', unit: 'Years' },
      { symbol: 'r', name: 'Risk-Free Rate', definition: 'Continuously compounded risk-free rate', typicalRange: '0 - 0.15', unit: 'Decimal' },
      { symbol: 'v0', name: 'Initial Variance', definition: 'Starting variance level', typicalRange: '0.01 - 0.10', unit: 'Decimal²' },
      { symbol: 'nu', name: 'Nu', definition: 'Vol-of-vol parameter', typicalRange: '0.1 - 1.0', unit: 'Coefficient' },
      { symbol: 'rho', name: 'Rho', definition: 'Spot-variance correlation', typicalRange: '-1.0 - 0', unit: 'Correlation' },
      { symbol: 'H', name: 'Hurst Exponent', definition: 'Roughness of volatility path', typicalRange: '0.05 - 0.15', unit: 'Coefficient' },
      { symbol: 'lambda', name: 'Lambda', definition: 'Mean reversion of variance', typicalRange: '0.1 - 2.0', unit: 'Coefficient' },
    ],
    whitepapers: [
      { title: 'Rough Volatility', authors: 'M. El Euch, M. Rosenbaum', year: 2018, description: 'Introduced the rough Bergomani model with Hurst exponent H < 0.5 for volatility.' },
    ],
    codeSnippets: [
      {
        lang: 'python',
        label: 'Rough Bergomani MC',
        code: `import numpy as np

def rough_bergomi_mc(S0, v0, nu, rho, H, T, n_steps=100, n_sims=5000):
    dt = T / n_steps
    v = np.zeros((n_sims, n_steps + 1))
    v[:, 0] = v0
    for i in range(n_steps):
        t = (i + 1) * dt
        dW = np.random.standard_normal(n_sims)
        v[:, i+1] = v0 * np.exp(nu * np.random.standard_normal(n_sims) * t**(H-0.5) * np.sqrt(dt))
    S = S0 * np.cumprod(np.exp(-0.5*v[:, :-1]*dt + np.sqrt(v[:, :-1]*dt)*np.random.standard_normal((n_sims, n_steps))))
    return S[:, -1]`,
      },
    ],
  },


  VANNA_VOLGA: {
    modelId: 'VANNA_VOLGA',
    title: 'Vanna-Volga Pricing',
    domain: 'Derivatives Pricing & Volatility',
    proofs: [
      'Price = BS + adjustment for vanna, volga, and skew',
      'Vanna = ∂²V/∂S∂σ, Volga = ∂²V/∂σ²',
      'Adjustment = vanna × (σ_impl - σ_ATM) + volga × (σ_impl² - σ_ATM²)',
      'First-order correction to BS implied volatility smile',
    ],
    params: [
      { symbol: 'skew', name: 'Skew', definition: 'Implied volatility skew parameter', typicalRange: '-1.0 - 0', unit: 'Coefficient' },
    ],
    whitepapers: [
      { title: 'The Vanna-Volga Method for Exotic Options', authors: 'I. Clark', year: 2006, description: 'Heuristic method for pricing exotic FX options using vanna, volga, and skew adjustments.' },
    ],
    codeSnippets: [
      {
        lang: 'python',
        label: 'Vanna-Volga Adjustment',
        code: `import numpy as np
from scipy.stats import norm

def vanna_volga_adjustment(S, K, T, r, sigma, skew):
    d1 = (np.log(S/K) + (r + 0.5*sigma**2)*T) / (sigma*np.sqrt(T))
    d2 = d1 - sigma*np.sqrt(T)
    vanna = -S*norm.pdf(d1)*np.sqrt(T)
    volga = S*norm.pdf(d1)*np.sqrt(T)*d1*d2/sigma
    return vanna * skew + volga * skew**2`,
      },
    ],
  },


  HULL_WHITE: {
    modelId: 'HULL_WHITE',
    title: 'Hull-White Short Rate Model',
    domain: 'Derivatives Pricing & Volatility',
    proofs: [
      'dr_t = (θ(t) - a·r_t)dt + σ·dW_t',
      'θ(t) calibrated to fit initial term structure exactly',
      'Bond price: P(t,T) = A(t,T)e^{-B(t,T)r(t)}',
      'B(t,T) = (1 - e^{-a(T-t)})/a',
    ],
    params: [
      { symbol: 'r0', name: 'Initial Short Rate', definition: 'Starting short rate', typicalRange: '0.01 - 0.10', unit: 'Decimal' },
      { symbol: 'a', name: 'Mean Reversion Speed', definition: 'Speed of mean reversion', typicalRange: '0.01 - 1.0', unit: 'Coefficient' },
      { symbol: 'sigma', name: 'Volatility', definition: 'Short rate volatility', typicalRange: '0.005 - 0.05', unit: 'Decimal' },
      { symbol: 'T', name: 'Maturity', definition: 'Time to maturity in years', typicalRange: '0.5 - 30', unit: 'Years' },
    ],
    whitepapers: [
      { title: 'Pricing Interest-Rate-Dependent Securities', authors: 'J. Hull, A. White', year: 1990, description: 'Extended Vasicek model with time-dependent parameters to fit initial yield curve.' },
    ],
    codeSnippets: [
      {
        lang: 'python',
        label: 'Hull-White Bond Price',
        code: `import numpy as np

def hull_white_bond(r0, a, sigma, t, T):
    tau = T - t
    B = (1 - np.exp(-a * tau)) / a
    A = np.exp((B - tau) * (r0 - sigma**2 / (4*a)) - sigma**2 * B**2 / (4*a))
    return A * np.exp(-B * r0)`,
      },
    ],
  },


  BLACK_KARASINSKI: {
    modelId: 'BLACK_KARASINSKI',
    title: 'Black-Karasinski Short Rate Model',
    domain: 'Derivatives Pricing & Volatility',
    proofs: [
      'ln(r_t) follows Ornstein-Uhlenbeck: d(ln r_t) = (θ(t) - a·ln r_t)dt + σ·dW_t',
      'Ensures non-negative short rates (unlike Vasicek/Hull-White)',
      'No closed-form bond pricing; requires numerical methods',
      'Calibrated to cap/swaption volatilities',
    ],
    params: [
      { symbol: 'r0', name: 'Initial Short Rate', definition: 'Starting short rate', typicalRange: '0.01 - 0.10', unit: 'Decimal' },
      { symbol: 'a', name: 'Mean Reversion Speed', definition: 'Mean reversion of log-rate', typicalRange: '0.05 - 1.0', unit: 'Coefficient' },
      { symbol: 'sigma', name: 'Volatility', definition: 'Volatility of log-rate', typicalRange: '0.05 - 0.50', unit: 'Decimal' },
      { symbol: 'T', name: 'Maturity', definition: 'Time to maturity in years', typicalRange: '0.5 - 30', unit: 'Years' },
    ],
    whitepapers: [
      { title: 'Nonparametric Kernel Regression Approximations of Risk Measures', authors: 'F. Black, P. Karasinski', year: 1991, description: 'Log-normal short rate model ensuring non-negative rates with tree-based calibration.' },
    ],
    codeSnippets: [
      {
        lang: 'python',
        label: 'Black-Karasinski Simulation',
        code: `import numpy as np

def black_karasinski_sim(r0, a, sigma, T, n_steps=500, n_paths=5000):
    dt = T / n_steps
    log_r = np.zeros((n_paths, n_steps + 1))
    log_r[:, 0] = np.log(r0)
    for i in range(n_steps):
        dW = np.random.standard_normal(n_paths)
        log_r[:, i+1] = log_r[:, i] + (0.0 - a * log_r[:, i]) * dt + sigma * np.sqrt(dt) * dW
    return np.exp(log_r)`,
      },
    ],
  },


  LSV_MODEL: {
    modelId: 'LSV_MODEL',
    title: 'Local-Stochastic Volatility (LSV) Model',
    domain: 'Derivatives Pricing & Volatility',
    proofs: [
      'dS_t = μS_t dt + σ_local(S_t,t)·√v_t·S_t dW_t^s',
      'dv_t = κ(θ - v_t)dt + ξ√v_t dW_t^v (Heston stochastic vol component)',
      'σ_local calibrated via Monte Carlo regression to match market smile',
      'Combines local vol flexibility with stochastic vol dynamics',
    ],
    params: [
      { symbol: 'S0', name: 'Spot Price', definition: 'Current underlying price', typicalRange: '10 - 200000', unit: 'USD' },
      { symbol: 'K', name: 'Strike Price', definition: 'Option exercise price', typicalRange: '10 - 200000', unit: 'USD' },
      { symbol: 'T', name: 'Time to Expiry', definition: 'Annualized time to expiration', typicalRange: '0.01 - 10', unit: 'Years' },
      { symbol: 'r', name: 'Risk-Free Rate', definition: 'Continuously compounded risk-free rate', typicalRange: '0 - 0.15', unit: 'Decimal' },
      { symbol: 'v0', name: 'Initial Variance', definition: 'Starting variance level', typicalRange: '0.01 - 0.10', unit: 'Decimal²' },
      { symbol: 'kappa', name: 'Kappa', definition: 'Variance mean reversion speed', typicalRange: '0.5 - 10', unit: 'Coefficient' },
      { symbol: 'theta', name: 'Theta', definition: 'Long-run variance level', typicalRange: '0.01 - 0.10', unit: 'Decimal²' },
      { symbol: 'sigma_v', name: 'Vol of Vol', definition: 'Volatility of variance process', typicalRange: '0.1 - 1.0', unit: 'Coefficient' },
      { symbol: 'rho', name: 'Rho', definition: 'Spot-variance correlation', typicalRange: '-1.0 - 0', unit: 'Correlation' },
    ],
    whitepapers: [
      { title: 'The Local Volatility Model: Pricing and Risk Management', authors: 'E. Hagan et al.', year: 2002, description: 'Combines local and stochastic volatility for accurate smile dynamics.' },
    ],
    codeSnippets: [
      {
        lang: 'python',
        label: 'LSV Hybrid Simulation',
        code: `import numpy as np

def lsv_simulate(S0, v0, kappa, theta, sigma_v, rho, T, n_steps=50, n_paths=5000):
    dt = T / n_steps
    S = np.full(n_paths, S0)
    v = np.full(n_paths, v0)
    for _ in range(n_steps):
        z1 = np.random.standard_normal(n_paths)
        z2 = rho * z1 + np.sqrt(1-rho**2) * np.random.standard_normal(n_paths)
        v = np.maximum(v + kappa*(theta - v)*dt + sigma_v*np.sqrt(v)*np.sqrt(dt)*z2, 0)
        S = S * np.exp(-0.5*v*dt + np.sqrt(v)*np.sqrt(dt)*z1)
    return S`,
      },
    ],
  },
};
