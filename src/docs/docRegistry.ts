export interface ModelDoc {
  modelId: string;
  title: string;
  domain: string;
  proofs: string[];
  params: DocParam[];
  whitepapers: WhitepaperLink[];
  codeSnippets: CodeSnippet[];
}

export interface DocParam {
  symbol: string;
  name: string;
  definition: string;
  typicalRange: string;
  unit: string;
}

export interface WhitepaperLink {
  title: string;
  authors: string;
  year: number;
  description: string;
}

export interface CodeSnippet {
  lang: 'curl' | 'python' | 'cpp' | 'javascript';
  label: string;
  code: string;
}

const DOCS: Record<string, ModelDoc> = {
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

  DDM: {
    modelId: 'DDM',
    title: 'Dividend Discount Model (Gordon Growth)',
    domain: 'Portfolio Optimization & Risk Analytics',
    proofs: [
      'P₀ = D₁ / (r - g) for constant growth (Gordon Growth)',
      'Multi-stage: P₀ = ∑ D_t / (1+r)^t + P_n / (1+r)^n',
      'Implied cost of equity: r = D₁/P₀ + g',
      'Assumes dividends grow at constant rate g forever',
    ],
    params: [
      { symbol: 'D₁', name: 'Next Dividend', definition: 'Expected dividend in the next period', typicalRange: '0 - 50', unit: 'USD' },
      { symbol: 'r', name: 'Discount Rate', definition: 'Required rate of return (cost of equity)', typicalRange: '0.05 - 0.20', unit: 'Decimal' },
      { symbol: 'g', name: 'Growth Rate', definition: 'Perpetual dividend growth rate', typicalRange: '0 - 0.10', unit: 'Decimal' },
    ],
    whitepapers: [
      { title: 'The Cost of Capital, Corporation Finance and the Theory of Investment', authors: 'J. Lintner', year: 1965, description: 'Extended the Gordon Growth framework to incorporate corporate finance theory.' },
    ],
    codeSnippets: [
      {
        lang: 'python',
        label: 'Gordon Growth Model',
        code: `def gordon_growth(D1, r, g):
    if r <= g:
        return float('inf')
    return D1 / (r - g)`,
      },
    ],
  },

  DCF: {
    modelId: 'DCF',
    title: 'Discounted Cash Flow Valuation',
    domain: 'Portfolio Optimization & Risk Analytics',
    proofs: [
      'EV = ∑ FCF_t / (1+WACC)^t + TV / (1+WACC)^n',
      'Terminal value: TV = FCF_n(1+g) / (WACC - g)',
      'Enterprise value = PV of all future free cash flows',
      'Equity value = EV - Net Debt + Cash',
    ],
    params: [
      { symbol: 'FCF', name: 'Free Cash Flow', definition: 'Projected free cash flow for the first period', typicalRange: '0 - 1e9', unit: 'USD' },
      { symbol: 'WACC', name: 'WACC', definition: 'Weighted average cost of capital', typicalRange: '0.05 - 0.20', unit: 'Decimal' },
      { symbol: 'g', name: 'Terminal Growth', definition: 'Perpetual growth rate in terminal phase', typicalRange: '0 - 0.05', unit: 'Decimal' },
      { symbol: 'n', name: 'Projection Horizon', definition: 'Number of years of explicit projections', typicalRange: '3 - 20', unit: 'Years' },
    ],
    whitepapers: [
      { title: 'Valuation: Measuring and Managing the Value of Companies', authors: 'T. Copeland, T. Koller, J. Murrin', year: 1990, description: 'Definitive reference on DCF valuation methodology and enterprise value analysis.' },
    ],
    codeSnippets: [
      {
        lang: 'python',
        label: 'DCF Valuation',
        code: `def dcf_valuation(fcf, wacc, g, n, terminal_growth):
    pv_fcf = sum(fcf_i / (1+wacc)**i for i, fcf_i in enumerate(fcf[:n], 1))
    tv = fcf[n-1] * (1 + terminal_growth) / (wacc - terminal_growth)
    pv_tv = tv / (1 + wacc)**n
    return pv_fcf + pv_tv`,
      },
    ],
  },

  GARCH: {
    modelId: 'GARCH',
    title: 'GARCH(1,1) Volatility Model',
    domain: 'Derivatives Pricing & Volatility',
    proofs: [
      'σ²_t = ω + α ε²_{t-1} + β σ²_{t-1}',
      'Stationarity condition: α + β < 1',
      'Unconditional variance: σ² = ω / (1 - α - β)',
      'Generalized Autoregressive Conditional Heteroskedasticity',
    ],
    params: [
      { symbol: 'ω', name: 'Omega', definition: 'Constant term in variance equation', typicalRange: '0 - 0.001', unit: 'Variance' },
      { symbol: 'α', name: 'Alpha', definition: 'ARCH coefficient (lagged return sensitivity)', typicalRange: '0.01 - 0.30', unit: 'Coefficient' },
      { symbol: 'β', name: 'Beta', definition: 'GARCH coefficient (persistence)', typicalRange: '0.50 - 0.98', unit: 'Coefficient' },
      { symbol: 'T', name: 'Forecast Horizon', definition: 'Number of steps to forecast volatility', typicalRange: '1 - 252', unit: 'Days' },
    ],
    whitepapers: [
      { title: 'Autoregressive Conditional Heteroskedasticity with Estimates of the Variance of United Kingdom Inflation', authors: 'R. Engle', year: 1982, description: 'Introduced the ARCH model, foundational for time-varying volatility estimation.' },
      { title: 'Generalized Autoregressive Conditional Heteroskedasticity', authors: 'T. Bollerslev', year: 1986, description: 'Extended ARCH to GARCH(1,1) enabling parsimonious volatility clustering.' },
    ],
    codeSnippets: [
      {
        lang: 'python',
        label: 'GARCH(1,1) Forecast',
        code: `def garch_forecast(omega, alpha, beta, last_var, last_return, steps):
    var = omega + alpha * last_return**2 + beta * last_var
    forecasts = [var]
    for _ in range(1, steps):
        var = omega + (alpha + beta) * var
        forecasts.append(var)
    return forecasts`,
      },
    ],
  },

  FAMA_FRENCH: {
    modelId: 'FAMA_FRENCH',
    title: 'Fama-French 3-Factor Model',
    domain: 'Portfolio Optimization & Risk Analytics',
    proofs: [
      'E(Rᵢ) - R_f = β_mkt[R_m - R_f] + β_smb SMB + β_hml HML',
      'SMB: Small Minus Big (size factor)',
      'HML: High Minus Low (value factor)',
      'Captures ~90% of cross-sectional variation in equity returns',
    ],
    params: [
      { symbol: 'β_mkt', name: 'Market Beta', definition: 'Sensitivity to overall market returns', typicalRange: '0.5 - 2.0', unit: 'Coefficient' },
      { symbol: 'β_smb', name: 'Size Beta (SMB)', definition: 'Sensitivity to small-cap premium', typicalRange: '-1.0 - 1.5', unit: 'Coefficient' },
      { symbol: 'β_hml', name: 'Value Beta (HML)', definition: 'Sensitivity to value premium', typicalRange: '-1.0 - 1.5', unit: 'Coefficient' },
    ],
    whitepapers: [
      { title: 'Common Risk Factors in the Returns on Stocks and Bonds', authors: 'E. Fama, K. French', year: 1993, description: 'Introduced the three-factor model extending CAPM with size and value factors.' },
    ],
    codeSnippets: [
      {
        lang: 'python',
        label: 'Fama-French 3-Factor',
        code: `def fama_french(rf, beta_mkt, beta_smb, beta_hml, mkt_ret, smb_ret, hml_ret):
    return rf + beta_mkt*(mkt_ret-rf) + beta_smb*smb_ret + beta_hml*hml_ret`,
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

  NELSON_SIEGEL: {
    modelId: 'NELSON_SIEGEL',
    title: 'Nelson-Siegel Yield Curve Model',
    domain: 'Fixed Income & Interest Rates',
    proofs: [
      'y(τ) = β₀ + β₁(1-e^{-λτ})/(λτ) + β₂[(1-e^{-λτ})/(λτ) - e^{-λτ}]',
      'β₀: long-term level factor (loading = 1)',
      'β₁: short-term slope factor (decays to 0)',
      'β₂: medium-term curvature factor (hump-shaped)',
      'λ: decay parameter controlling factor maturity peaks',
    ],
    params: [
      { symbol: 'β₀', name: 'Level', definition: 'Long-term interest rate level', typicalRange: '0.02 - 0.08', unit: 'Decimal' },
      { symbol: 'β₁', name: 'Slope', definition: 'Short-term rate deviation', typicalRange: '-0.04 - 0.04', unit: 'Decimal' },
      { symbol: 'β₂', name: 'Curvature', definition: 'Medium-term hump magnitude', typicalRange: '-0.03 - 0.03', unit: 'Decimal' },
      { symbol: 'λ', name: 'Decay', definition: 'Exponential decay rate', typicalRange: '0.1 - 3.0', unit: 'Rate' },
    ],
    whitepapers: [
      { title: 'Parsimonious Modeling of Yield Curves', authors: 'C. Nelson, A. Siegel', year: 1987, description: 'Introduced the parsimonious exponential components framework for yield curve fitting.' },
    ],
    codeSnippets: [
      {
        lang: 'python',
        label: 'Nelson-Siegel Yield',
        code: `def nelson_siegel(tau, beta0, beta1, beta2, lam):
    factor = (1 - np.exp(-lam*tau)) / (lam*tau)
    return beta0 + beta1*factor + beta2*(factor - np.exp(-lam*tau))`,
      },
    ],
  },

  MERTON_CREDIT: {
    modelId: 'MERTON_CREDIT',
    title: 'Merton Structural Credit Risk Model',
    domain: 'Fixed Income & Interest Rates',
    proofs: [
      'Equity = Black-Scholes call on firm assets with strike = debt',
      'Vₜ = Eₜ + Dₜ (asset = equity + debt)',
      'Default when V_T < D at maturity T',
      'Credit spread = -(1/T) ln(N(-d₂) + V/De^{-rT}N(d₁)) - r',
    ],
    params: [
      { symbol: 'V₀', name: 'Asset Value', definition: 'Current firm asset value', typicalRange: '1e6 - 1e12', unit: 'USD' },
      { symbol: 'D', name: 'Debt Face Value', definition: 'Total debt principal at maturity', typicalRange: '1e6 - 1e12', unit: 'USD' },
      { symbol: 'σ_V', name: 'Asset Vol', definition: 'Annualized asset volatility', typicalRange: '0.10 - 0.50', unit: 'Decimal' },
      { symbol: 'T', name: 'Maturity', definition: 'Time to debt maturity', typicalRange: '1 - 10', unit: 'Years' },
      { symbol: 'r', name: 'Risk-Free Rate', definition: 'Risk-free interest rate', typicalRange: '0 - 0.10', unit: 'Decimal' },
    ],
    whitepapers: [
      { title: 'On the Pricing of Corporate Debt: The Risk Structure of Interest Rates', authors: 'R. Merton', year: 1974, description: 'Seminal paper applying option pricing theory to corporate debt and credit risk.' },
    ],
    codeSnippets: [
      {
        lang: 'python',
        label: 'Merton Credit Spread',
        code: `def merton_credit_spread(V, D, sigma, T, r):
    d1 = (np.log(V/D) + (r + 0.5*sigma**2)*T) / (sigma*np.sqrt(T))
    d2 = d1 - sigma*np.sqrt(T)
    equity = V * norm.cdf(d1) - D * np.exp(-r*T) * norm.cdf(d2)
    debt = V - equity
    yield_to_maturity = -np.log(debt/D) / T
    return max(0, yield_to_maturity - r)`,
      },
    ],
  },

  BLACK_CAP_FLOOR: {
    modelId: 'BLACK_CAP_FLOOR',
    title: 'Black-76 Interest Rate Options Model',
    domain: 'Fixed Income & Interest Rates',
    proofs: [
      'Call = e^{-rT}[FN(d₁) - KN(d₂)]',
      'Put = e^{-rT}[KN(-d₂) - FN(-d₁)]',
      'd₁ = [ln(F/K) + (σ²/2)T] / (σ√T)',
      'd₂ = d₁ - σ√T',
      'Standard for caps, floors, and swaptions on forward rates',
    ],
    params: [
      { symbol: 'F', name: 'Forward Rate', definition: 'Underlying forward rate or futures price', typicalRange: '0.01 - 0.15', unit: 'Decimal' },
      { symbol: 'K', name: 'Strike Rate', definition: 'Cap/floor strike rate', typicalRange: '0.01 - 0.15', unit: 'Decimal' },
      { symbol: 'T', name: 'Time to Expiry', definition: 'Option expiry in years', typicalRange: '0.25 - 30', unit: 'Years' },
      { symbol: 'r', name: 'Discount Rate', definition: 'Risk-free rate for discounting', typicalRange: '0 - 0.10', unit: 'Decimal' },
      { symbol: 'σ', name: 'Volatility', definition: 'Forward rate volatility', typicalRange: '0.05 - 0.50', unit: 'Decimal' },
    ],
    whitepapers: [
      { title: 'The Pricing of Commodity Contracts', authors: 'F. Black', year: 1976, description: 'Extended Black-Scholes to futures and forward contracts, forming the basis for cap/floor pricing.' },
    ],
    codeSnippets: [
      {
        lang: 'python',
        label: 'Black-76 Price',
        code: `def black76_price(F, K, T, r, sigma, is_call=True):
    d1 = (np.log(F/K) + 0.5*sigma**2*T) / (sigma*np.sqrt(T))
    d2 = d1 - sigma*np.sqrt(T)
    if is_call:
        return np.exp(-r*T) * (F*norm.cdf(d1) - K*norm.cdf(d2))
    return np.exp(-r*T) * (K*norm.cdf(-d2) - F*norm.cdf(-d1))`,
      },
    ],
  },

  ARIMA: {
    modelId: 'ARIMA',
    title: 'ARIMA Time Series Model',
    domain: 'Econometric & Statistical Methods',
    proofs: [
      'ARIMA(p,d,q): (1-∑φᵢLⁱ)(1-L)ᵈyₜ = (1+∑θⱼLʲ)εₜ',
      'AR component: autoregressive terms capturing mean reversion',
      'I component: differencing for stationarity',
      'MA component: moving average of lagged forecast errors',
      'Box-Jenkins methodology for model identification',
    ],
    params: [
      { symbol: 'p', name: 'AR Order', definition: 'Autoregressive term count', typicalRange: '0 - 5', unit: 'Lags' },
      { symbol: 'd', name: 'Differencing', definition: 'Integration order for stationarity', typicalRange: '0 - 2', unit: 'Order' },
      { symbol: 'q', name: 'MA Order', definition: 'Moving average term count', typicalRange: '0 - 5', unit: 'Lags' },
    ],
    whitepapers: [
      { title: 'Time Series Analysis: Forecasting and Control', authors: 'G. Box, G. Jenkins', year: 1970, description: 'Foundational text on ARIMA modeling and the Box-Jenkins methodology.' },
    ],
    codeSnippets: [
      {
        lang: 'python',
        label: 'ARIMA Forecast',
        code: `from statsmodels.tsa.arima.model import ARIMA

def arima_forecast(data, p, d, q, steps):
    model = ARIMA(data, order=(p, d, q))
    res = model.fit()
    return res.forecast(steps)`,
      },
    ],
  },

  OU_PROCESS: {
    modelId: 'OU_PROCESS',
    title: 'Ornstein-Uhlenbeck Mean-Reverting Process',
    domain: 'Econometric & Statistical Methods',
    proofs: [
      'dXₜ = θ(μ - Xₜ)dt + σdWₜ',
      'E[Xₜ] = μ + (X₀ - μ)e^{-θt}',
      'Var[Xₜ] = σ²/(2θ)(1 - e^{-2θt})',
      'Stationary distribution: N(μ, σ²/2θ)',
      'Widely used for interest rates, FX, and spread trading',
    ],
    params: [
      { symbol: 'θ', name: 'Theta (Speed)', definition: 'Mean reversion strength', typicalRange: '0.01 - 10', unit: 'Rate' },
      { symbol: 'μ', name: 'Long-Run Mean', definition: 'Equilibrium level of the process', typicalRange: '10 - 200', unit: 'Level' },
      { symbol: 'σ', name: 'Sigma', definition: 'Instantaneous volatility', typicalRange: '0.1 - 20', unit: 'Vol' },
      { symbol: 'X₀', name: 'Initial Value', definition: 'Current value of the process', typicalRange: '10 - 200', unit: 'Level' },
      { symbol: 'T', name: 'Time Horizon', definition: 'Simulation time horizon', typicalRange: '0.1 - 10', unit: 'Years' },
    ],
    whitepapers: [
      { title: 'The Pricing of Options on Assets Subject to Indexation or Mean Reversion', authors: 'S. Heston, C. Loewenstein', year: 1990, description: 'Extended option pricing to mean-reverting processes including OU.' },
    ],
    codeSnippets: [
      {
        lang: 'python',
        label: 'OU Simulation',
        code: `def ou_process(X0, theta, mu, sigma, T, n=252):
    dt = T / n
    X = np.zeros(n+1)
    X[0] = X0
    for i in range(n):
        dW = np.random.normal(0, np.sqrt(dt))
        X[i+1] = X[i] + theta*(mu - X[i])*dt + sigma*dW
    return X`,
      },
    ],
  },

  BOLLINGER_BANDS: {
    modelId: 'BOLLINGER_BANDS',
    title: 'Bollinger Bands Technical Indicator',
    domain: 'Econometric & Statistical Methods',
    proofs: [
      'Middle Band = n-period SMA',
      'Upper Band = SMA + k × σ(SMA)',
      'Lower Band = SMA - k × σ(SMA)',
      'Standard: n = 20, k = 2 (95% confidence)',
      'Bands widen/shrink with volatility (adaptive)',
    ],
    params: [
      { symbol: 'n', name: 'Period', definition: 'SMA lookback window', typicalRange: '10 - 50', unit: 'Days' },
      { symbol: 'k', name: 'Multiplier', definition: 'Standard deviation multiple', typicalRange: '1 - 3', unit: 'Multiple' },
      { symbol: 'σ', name: 'Sigma', definition: 'Rolling standard deviation factor', typicalRange: '0.5 - 3', unit: 'Factor' },
    ],
    whitepapers: [
      { title: 'Bollinger on Bollinger Bands', authors: 'J. Bollinger', year: 2002, description: 'Definitive guide to the Bollinger Bands methodology and trading applications.' },
    ],
    codeSnippets: [
      {
        lang: 'python',
        label: 'Bollinger Bands',
        code: `def bollinger_bands(prices, n=20, k=2):
    sma = prices.rolling(n).mean()
    std = prices.rolling(n).std()
    upper = sma + k * std
    lower = sma - k * std
    return sma, upper, lower`,
      },
    ],
  },

  CAPM: {
    modelId: 'CAPM',
    title: 'Capital Asset Pricing Model',
    domain: 'Portfolio Optimization & Risk Analytics',
    proofs: [
      'E(Rᵢ) = R_f + βᵢ[E(R_m) - R_f]',
      'βᵢ = Cov(Rᵢ, R_m) / Var(R_m)',
      'Security Market Line: linear relationship between expected return and systematic risk',
      'Only undiversifiable market risk is priced in equilibrium',
    ],
    params: [
      { symbol: 'R_f', name: 'Risk-Free Rate', definition: 'Global sovereign risk-free benchmark yield', typicalRange: '0 - 0.15', unit: 'Decimal' },
      { symbol: 'β', name: 'Beta', definition: 'Asset sensitivity to market fluctuations', typicalRange: '0 - 3.0', unit: 'Coefficient' },
      { symbol: 'E(R_m)', name: 'Market Return', definition: 'Expected return of the broad market portfolio', typicalRange: '0 - 0.25', unit: 'Decimal' },
    ],
    whitepapers: [
      { title: 'Capital Asset Prices: A Theory of Market Equilibrium Under Conditions of Risk', authors: 'W. Sharpe', year: 1964, description: 'Introduced CAPM as an equilibrium pricing framework extending Markowitz portfolio theory.' },
    ],
    codeSnippets: [
      {
        lang: 'python',
        label: 'CAPM Expected Return',
        code: `def capm_expected_return(rf, beta, rm):
    return rf + beta * (rm - rf)`,
      },
    ],
  },

  FF3: {
    modelId: 'FF3',
    title: 'Fama-French Three-Factor Model',
    domain: 'Macro & Cross-Sectional Factor Models',
    proofs: [
      'E(Rᵢ) - R_f = β₁(R_m - R_f) + β₂·SMB + β₃·HML',
      'SMB = Small Minus Big (size premium)',
      'HML = High Minus Low (value premium)',
      'Extends CAPM by adding size and value factors to explain cross-section of returns',
    ],
    params: [
      { symbol: 'rf', name: 'Risk-Free Rate', definition: 'Annualized risk-free rate', typicalRange: '0 - 0.15', unit: 'Decimal' },
      { symbol: 'mkt_rf', name: 'Market Risk Premium', definition: 'Excess return of market over risk-free', typicalRange: '0 - 0.15', unit: 'Decimal' },
      { symbol: 'smb', name: 'SMB Factor', definition: 'Small minus big size factor return', typicalRange: '-0.10 - 0.10', unit: 'Decimal' },
      { symbol: 'hml', name: 'HML Factor', definition: 'High minus low value factor return', typicalRange: '-0.10 - 0.10', unit: 'Decimal' },
    ],
    whitepapers: [
      { title: 'Common Risk Factors in the Returns on Stocks and Bonds', authors: 'E. F. Fama, K. R. French', year: 1993, description: 'Proposed the three-factor model capturing size and value premia beyond market risk.' },
    ],
    codeSnippets: [
      {
        lang: 'python',
        label: 'FF3 Expected Return',
        code: `def ff3_expected_return(rf, mkt_rf, smb, hml, b1, b2, b3):
    return rf + b1*mkt_rf + b2*smb + b3*hml`,
      },
    ],
  },

  FAMA_FRENCH_5: {
    modelId: 'FAMA_FRENCH_5',
    title: 'Fama-French Five-Factor Model',
    domain: 'Macro & Cross-Sectional Factor Models',
    proofs: [
      'E(Rᵢ) - R_f = β₁(R_m-R_f) + β₂·SMB + β₃·HML + β₄·RMW + β₅·CMA',
      'RMW = Robust Minus Weak (profitability factor)',
      'CMA = Conservative Minus Aggressive (investment factor)',
      'Extends FF3 by adding profitability and investment factors',
    ],
    params: [
      { symbol: 'rf', name: 'Risk-Free Rate', definition: 'Annualized risk-free rate', typicalRange: '0 - 0.15', unit: 'Decimal' },
      { symbol: 'mkt_rf', name: 'Market Risk Premium', definition: 'Excess return of market over risk-free', typicalRange: '0 - 0.15', unit: 'Decimal' },
      { symbol: 'smb', name: 'SMB Factor', definition: 'Small minus big size factor', typicalRange: '-0.10 - 0.10', unit: 'Decimal' },
      { symbol: 'hml', name: 'HML Factor', definition: 'High minus low value factor', typicalRange: '-0.10 - 0.10', unit: 'Decimal' },
      { symbol: 'rmw', name: 'RMW Factor', definition: 'Robust minus weak profitability factor', typicalRange: '-0.10 - 0.10', unit: 'Decimal' },
      { symbol: 'cma', name: 'CMA Factor', definition: 'Conservative minus aggressive investment factor', typicalRange: '-0.10 - 0.10', unit: 'Decimal' },
    ],
    whitepapers: [
      { title: 'A Five-Factor Asset Pricing Model', authors: 'E. F. Fama, K. R. French', year: 2015, description: 'Extended the three-factor model with profitability and investment factors.' },
    ],
    codeSnippets: [
      {
        lang: 'python',
        label: 'FF5 Expected Return',
        code: `def ff5_expected_return(rf, mkt_rf, smb, hml, rmw, cma, b1, b2, b3, b4, b5):
    return rf + b1*mkt_rf + b2*smb + b3*hml + b4*rmw + b5*cma`,
      },
    ],
  },

  FCFE: {
    modelId: 'FCFE',
    title: 'Free Cash Flow to Equity',
    domain: 'Macro & Cross-Sectional Factor Models',
    proofs: [
      'V₀ = Σ FCFEₜ/(1+r_E)^t + TV/(1+r_E)^n',
      'FCFE = NI + Dep - Capex - ΔWC + ΔDebt',
      'Terminal Value: TV = FCFE_n × (1+g) / (r_E - g)',
      'Values equity directly by discounting cash flows available to shareholders',
    ],
    params: [
      { symbol: 'NI', name: 'Net Income', definition: 'Bottom-line earnings after tax', typicalRange: '10 - 10000', unit: 'USD' },
      { symbol: 'Capex', name: 'Capital Expenditure', definition: 'Investment in fixed assets', typicalRange: '0 - 5000', unit: 'USD' },
      { symbol: 'Dep', name: 'Depreciation', definition: 'Non-cash depreciation charge', typicalRange: '0 - 3000', unit: 'USD' },
      { symbol: 'DebtChange', name: 'Change in Debt', definition: 'Net new borrowing', typicalRange: '-5000 - 5000', unit: 'USD' },
      { symbol: 'growthRate', name: 'Growth Rate', definition: 'FCFE growth rate', typicalRange: '0 - 0.15', unit: 'Decimal' },
      { symbol: 'nYears', name: 'Projection Years', definition: 'Number of forecast years', typicalRange: '3 - 15', unit: 'Years' },
    ],
    whitepapers: [
      { title: 'Valuation: Measuring and Managing the Value of Companies', authors: 'T. Copeland, T. Koller, J. Murrin', year: 2000, description: 'Comprehensive framework for DCF valuation including FCFE methodology.' },
    ],
    codeSnippets: [
      {
        lang: 'python',
        label: 'FCFE Valuation',
        code: `def fcfe_valuation(net_income, capex, dep, debt_change, growth, r_e, n_years):
    fcfe = net_income + dep - capex + debt_change
    fcfes = [fcfe * (1 + growth)**t for t in range(1, n_years + 1)]
    tv = fcfes[-1] * (1 + growth) / (r_e - growth)
    return sum(cf / (1 + r_e)**t for t, cf in enumerate(fcfes, 1)) + tv / (1 + r_e)**n_years`,
      },
    ],
  },

  FCFF: {
    modelId: 'FCFF',
    title: 'Free Cash Flow to Firm',
    domain: 'Macro & Cross-Sectional Factor Models',
    proofs: [
      'V₀ = Σ FCFFₜ/(1+WACC)^t + TV/(1+WACC)^n',
      'FCFF = EBIT(1-τ) + Dep - Capex - ΔWC',
      'Terminal Value: TV = FCFF_n × (1+g) / (WACC - g)',
      'Values the entire firm by discounting unlevered free cash flows at WACC',
    ],
    params: [
      { symbol: 'EBIT', name: 'Earnings Before Interest & Tax', definition: 'Operating profit before financing costs', typicalRange: '10 - 10000', unit: 'USD' },
      { symbol: 'taxRate', name: 'Tax Rate', definition: 'Effective corporate tax rate', typicalRange: '0.10 - 0.40', unit: 'Decimal' },
      { symbol: 'Capex', name: 'Capital Expenditure', definition: 'Investment in fixed assets', typicalRange: '0 - 5000', unit: 'USD' },
      { symbol: 'Dep', name: 'Depreciation', definition: 'Non-cash depreciation charge', typicalRange: '0 - 3000', unit: 'USD' },
      { symbol: 'wcChange', name: 'Change in Working Capital', definition: 'Net change in operating WC', typicalRange: '-2000 - 2000', unit: 'USD' },
      { symbol: 'growthRate', name: 'Growth Rate', definition: 'FCFF growth rate', typicalRange: '0 - 0.15', unit: 'Decimal' },
      { symbol: 'wacc', name: 'WACC', definition: 'Weighted average cost of capital', typicalRange: '0.05 - 0.20', unit: 'Decimal' },
      { symbol: 'nYears', name: 'Projection Years', definition: 'Number of forecast years', typicalRange: '3 - 15', unit: 'Years' },
    ],
    whitepapers: [
      { title: 'Valuation: Measuring and Managing the Value of Companies', authors: 'T. Copeland, T. Koller, J. Murrin', year: 2000, description: 'Standard reference for FCFF-based enterprise valuation.' },
    ],
    codeSnippets: [
      {
        lang: 'python',
        label: 'FCFF Valuation',
        code: `def fcff_valuation(ebit, tax_rate, capex, dep, wc_change, growth, wacc, n_years):
    fcff = ebit * (1 - tax_rate) + dep - capex - wc_change
    fcffs = [fcff * (1 + growth)**t for t in range(1, n_years + 1)]
    tv = fcffs[-1] * (1 + growth) / (wacc - growth)
    return sum(cf / (1 + wacc)**t for t, cf in enumerate(fcffs, 1)) + tv / (1 + wacc)**n_years`,
      },
    ],
  },
};

export function getDocForModel(modelId: string): ModelDoc | null {
  return DOCS[modelId] || null;
}

export function getAllDocModelIds(): string[] {
  return Object.keys(DOCS);
}
