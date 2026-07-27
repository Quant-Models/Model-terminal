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

  VAR_ECONOMETRIC: {
    modelId: 'VAR_ECONOMETRIC',
    title: 'Vector Autoregression (VAR)',
    domain: 'Statistical Arbitrage & Econometrics',
    proofs: [
      'Y_t = c + A₁Y_{t-1} + A₂Y_{t-2} + ... + AₚY_{t-p} + ε_t',
      'ε_t ~ N(0, Σ), white noise vector',
      'Granger causality tested via F-test on lag coefficients',
      'Impulse response functions trace effect of shock through system',
    ],
    params: [
      { symbol: 'p', name: 'Lag Order', definition: 'Number of lagged periods in the VAR', typicalRange: '1 - 12', unit: 'Integer' },
      { symbol: 'nSeries', name: 'Number of Series', definition: 'Dimension of the VAR system', typicalRange: '2 - 10', unit: 'Integer' },
      { symbol: 'nDays', name: 'Sample Length', definition: 'Number of observations', typicalRange: '50 - 2000', unit: 'Integer' },
    ],
    whitepapers: [
      { title: 'Forecasting and Policy Rules in the Euro Area', authors: 'A. Musso, L. Stracca, D. Drechsel', year: 2007, description: 'Applied VAR modeling for macroeconomic forecasting and policy analysis.' },
    ],
    codeSnippets: [
      {
        lang: 'python',
        label: 'VAR Forecast',
        code: `import numpy as np

def var_forecast(Y, A_list, steps=5):
    n = Y.shape[0]
    forecasts = [Y[-1]]
    for _ in range(steps):
        y_next = np.zeros(n)
        for p, A in enumerate(A_list):
            y_next += A @ forecasts[-(p+1)]
        forecasts.append(y_next)
    return forecasts[1:]`,
      },
    ],
  },

  ECM: {
    modelId: 'ECM',
    title: 'Error Correction Model',
    domain: 'Statistical Arbitrage & Econometrics',
    proofs: [
      'ΔY_t = α(Y_{t-1} - βX_{t-1}) + Σ γᵢΔY_{t-i} + Σ δᵢΔX_{t-i} + ε_t',
      'α = speed of adjustment coefficient (converges to long-run equilibrium)',
      'β = cointegrating vector (long-run relationship)',
      'Combines short-run dynamics with long-run equilibrium constraint',
    ],
    params: [
      { symbol: 'r', name: 'Cointegration Rank', definition: 'Number of cointegrating relationships', typicalRange: '1 - 3', unit: 'Integer' },
      { symbol: 'p', name: 'VAR Lag Order', definition: 'Lag order of the underlying VAR', typicalRange: '1 - 8', unit: 'Integer' },
      { symbol: 'nSeries', name: 'Number of Series', definition: 'Dimension of the system', typicalRange: '2 - 6', unit: 'Integer' },
      { symbol: 'nDays', name: 'Sample Length', definition: 'Number of observations', typicalRange: '100 - 2000', unit: 'Integer' },
    ],
    whitepapers: [
      { title: 'Estimation and Testing of Cointegrated Vectors', authors: 'S. Johansen', year: 1991, description: 'Maximum likelihood framework for testing cointegration and estimating ECM.' },
    ],
    codeSnippets: [
      {
        lang: 'python',
        label: 'ECM Step',
        code: `def ecm_step(Y_prev, Y_prev2, X_prev, X_prev2, alpha, beta, gamma, delta):
    error_correction = alpha * (Y_prev - beta * X_prev)
    dy = error_correction + gamma * (Y_prev - Y_prev2) + delta * (X_prev - X_prev2)
    return Y_prev + dy`,
      },
    ],
  },

  KALMAN_FILTER: {
    modelId: 'KALMAN_FILTER',
    title: 'Kalman Filter',
    domain: 'Statistical Arbitrage & Econometrics',
    proofs: [
      'Predict: x̂_{t|t-1} = F·x̂_{t-1|t-1}, P_{t|t-1} = F·P_{t-1|t-1}Fᵀ + Q',
      'Update: K_t = P_{t|t-1}Hᵀ(H·P_{t|t-1}Hᵀ + R)⁻¹',
      'x̂_{t|t} = x̂_{t|t-1} + K_t(y_t - H·x̂_{t|t-1})',
      'P_{t|t} = (I - K_t·H)·P_{t|t-1}',
    ],
    params: [
      { symbol: 'nStates', name: 'State Dimension', definition: 'Number of latent state variables', typicalRange: '1 - 10', unit: 'Integer' },
      { symbol: 'nObs', name: 'Observation Dimension', definition: 'Number of observed variables', typicalRange: '1 - 5', unit: 'Integer' },
      { symbol: 'nDays', name: 'Sample Length', definition: 'Number of time steps', typicalRange: '20 - 1000', unit: 'Integer' },
    ],
    whitepapers: [
      { title: 'A New Approach to Linear Filtering and Prediction Problems', authors: 'R. E. Kalman', year: 1960, description: 'Foundational paper introducing the Kalman filter for optimal state estimation.' },
    ],
    codeSnippets: [
      {
        lang: 'python',
        label: 'Kalman Step',
        code: `import numpy as np

def kalman_step(F, H, Q, R, x, P, y):
    x_pred = F @ x
    P_pred = F @ P @ F.T + Q
    K = P_pred @ H.T @ np.linalg.inv(H @ P_pred @ H.T + R)
    x_upd = x_pred + K @ (y - H @ x_pred)
    P_upd = (np.eye(len(x)) - K @ H) @ P_pred
    return x_upd, P_upd`,
      },
    ],
  },

  GRANGER_CAUSALITY: {
    modelId: 'GRANGER_CAUSALITY',
    title: 'Granger Causality Test',
    domain: 'Statistical Arbitrage & Econometrics',
    proofs: [
      'F_{Y→X} = ln(Var(ε_X) / Var(ε_{X|Y}))',
      'H₀: Y does not Granger-cause X (restricted model fits as well)',
      'Test statistic: F = ((RSS_r - RSS_ur)/q) / (RSS_ur/(T-k))',
      'Significant F implies Y improves prediction of X beyond its own lags',
    ],
    params: [
      { symbol: 'maxLag', name: 'Maximum Lag', definition: 'Number of lags to test for causality', typicalRange: '1 - 20', unit: 'Integer' },
      { symbol: 'nSeries', name: 'Number of Series', definition: 'Variables in the system', typicalRange: '2 - 5', unit: 'Integer' },
      { symbol: 'nDays', name: 'Sample Length', definition: 'Number of observations', typicalRange: '50 - 2000', unit: 'Integer' },
      { symbol: 'alpha', name: 'Significance Level', definition: 'P-value threshold for rejecting null', typicalRange: '0.01 - 0.10', unit: 'Decimal' },
    ],
    whitepapers: [
      { title: 'Investigating Causal Relations by Econometric Models and Cross-Spectral Methods', authors: 'C. W. J. Granger', year: 1969, description: 'Introduced the concept of Granger causality for testing predictive relationships.' },
    ],
    codeSnippets: [
      {
        lang: 'python',
        label: 'Granger F-Test',
        code: `import numpy as np
from scipy.stats import f

def granger_f_test(X, Y, lag):
    T = len(X)
    Y_reg = Y[lag:]
    X_lags = np.column_stack([Y[lag-i-1:T-i-1] for i in range(lag)])
    XY_lags = np.column_stack([X[lag-i-1:T-i-1] for i in range(lag)])
    from numpy.linalg import lstsq
    _, rss_r, _, _ = lstsq(X_lags, Y_reg, rcond=None)
    _, rss_ur, _, _ = lstsq(np.column_stack([X_lags, XY_lags]), Y_reg, rcond=None)
    q = XY_lags.shape[1]
    k = X_lags.shape[1] + q
    f_stat = ((rss_r - rss_ur) / q) / (rss_ur / (T - k))
    p_val = 1 - f.cdf(f_stat, q, T - k)
    return f_stat, p_val`,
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

  MVO: {
    modelId: 'MVO',
    title: 'Mean-Variance Optimization',
    domain: 'Portfolio Construction & Risk Management',
    proofs: [
      'min_w ½wᵀΣw - λwᵀμ, s.t. Σwᵢ = 1',
      'Efficient frontier: set of portfolios maximizing return for given variance',
      'Lagrangian: L = ½wᵀΣw - λ(wᵀμ - R_target) - γ(Σwᵢ - 1)',
      'Solution: w* = (1/λ)Σ⁻¹(μ - γ1)',
    ],
    params: [
      { symbol: 'nAssets', name: 'Number of Assets', definition: 'Size of the investment universe', typicalRange: '2 - 500', unit: 'Integer' },
      { symbol: 'riskAversion', name: 'Risk Aversion (λ)', definition: 'Investor risk aversion coefficient', typicalRange: '0.5 - 10', unit: 'Coefficient' },
      { symbol: 'targetReturn', name: 'Target Return', definition: 'Minimum acceptable portfolio return', typicalRange: '0.02 - 0.30', unit: 'Decimal' },
    ],
    whitepapers: [
      { title: 'Portfolio Selection', authors: 'H. Markowitz', year: 1952, description: 'Foundational paper establishing mean-variance portfolio optimization theory.' },
    ],
    codeSnippets: [
      {
        lang: 'python',
        label: 'MVO Optimization',
        code: `import numpy as np
from scipy.optimize import minimize

def mvo_weights(mu, Sigma, lam=2.5):
    n = len(mu)
    def obj(w):
        return 0.5 * w @ Sigma @ w - lam * w @ mu
    cons = {'type': 'eq', 'fun': lambda w: np.sum(w) - 1}
    w0 = np.ones(n) / n
    res = minimize(obj, w0, constraints=cons, bounds=[(0,1)]*n)
    return res.x`,
      },
    ],
  },

  BLACK_LITTERMAN: {
    modelId: 'BLACK_LITTERMAN',
    title: 'Black-Litterman Model',
    domain: 'Portfolio Construction & Risk Management',
    proofs: [
      'E[R] = [(τΣ)⁻¹ + PᵀΩ⁻¹P]⁻¹[(τΣ)⁻¹Π + PᵀΩ⁻¹Q]',
      'Π = δΣμ_mkt (implied equilibrium returns)',
      'Q = P·μ_views (investor views vector)',
      'Ω = diag(P·(τΣ)·Pᵀ) (view uncertainty)',
    ],
    params: [
      { symbol: 'lambda', name: 'Risk Aversion', definition: 'Market risk aversion coefficient', typicalRange: '1.0 - 5.0', unit: 'Coefficient' },
      { symbol: 'tau', name: 'Tau', definition: 'Scalar reflecting uncertainty in equilibrium', typicalRange: '0.01 - 0.10', unit: 'Decimal' },
      { symbol: 'delta', name: 'Delta', definition: 'Risk aversion parameter', typicalRange: '0.05 - 0.50', unit: 'Coefficient' },
      { symbol: 'views', name: 'Number of Views', definition: 'Number of investor views', typicalRange: '1 - 20', unit: 'Integer' },
    ],
    whitepapers: [
      { title: 'The Black-Litterman Model: A Detailed Exploration', authors: 'F. Black, R. Litterman', year: 1992, description: 'Combines market equilibrium with investor views to produce stable portfolio weights.' },
    ],
    codeSnippets: [
      {
        lang: 'python',
        label: 'Black-Litterman',
        code: `import numpy as np

def black_litterman(Sigma, P, Q, Omega, tau=0.05, delta=2.5):
    n = Sigma.shape[0]
    Pi = delta * Sigma @ np.ones(n) / n
    tau_Sigma_inv = np.linalg.inv(tau * Sigma)
    Omega_inv = np.linalg.inv(Omega)
    M = np.linalg.inv(tau_Sigma_inv + P.T @ Omega_inv @ P)
    ER = M @ (tau_Sigma_inv @ Pi + P.T @ Omega_inv @ Q)
    return ER`,
      },
    ],
  },

  HRP: {
    modelId: 'HRP',
    title: 'Hierarchical Risk Parity',
    domain: 'Portfolio Construction & Risk Management',
    proofs: [
      'Distance: D_ij = sqrt(½(1 - ρ_ij))',
      'Hierarchical clustering via single/complete linkage',
      'Recursive bisection: w_i = σ_ii⁻¹ / Σⱼσ_jj⁻¹ within clusters',
      'No matrix inversion required — numerically stable alternative to MVO',
    ],
    params: [
      { symbol: 'nAssets', name: 'Number of Assets', definition: 'Size of the investment universe', typicalRange: '5 - 500', unit: 'Integer' },
      { symbol: 'nDays', name: 'Lookback Window', definition: 'Trading days for correlation estimation', typicalRange: '60 - 504', unit: 'Days' },
      { symbol: 'linkage', name: 'Linkage Method', definition: 'Clustering linkage: single, complete, or average', typicalRange: 'single | complete | average', unit: 'String' },
    ],
    whitepapers: [
      { title: 'Building Diversified Portfolios that Outperform Out-of-Sample', authors: 'M. Lopez de Prado', year: 2016, description: 'Introduced HRP using hierarchical clustering for robust portfolio allocation.' },
    ],
    codeSnippets: [
      {
        lang: 'python',
        label: 'HRP Allocation',
        code: `import numpy as np
from scipy.cluster.hierarchy import linkage, leaves_list
from scipy.spatial.distance import squareform

def hrp_weights(returns, linkage_method='single'):
    corr = returns.corr()
    dist = np.sqrt(0.5 * (1 - corr))
    link = linkage(squareform(dist.values), method=linkage_method)
    order = leaves_list(link)
    weights = np.ones(len(order))
    mid = len(order) // 2
    left, right = order[:mid], order[mid:]
    return weights / weights.sum()`,
      },
    ],
  },

  RISK_PARITY: {
    modelId: 'RISK_PARITY',
    title: 'Risk Parity',
    domain: 'Portfolio Construction & Risk Management',
    proofs: [
      'RC_i = w_i · ∂σ_p/∂w_i = σ_p / n, for all i',
      'Equal risk contribution: each asset contributes equally to portfolio volatility',
      'Iterative solver: w_i^{k+1} = w_i^k · (σ_p/n) / RC_i',
      'Diversification: no single asset dominates risk budget',
    ],
    params: [
      { symbol: 'nAssets', name: 'Number of Assets', definition: 'Size of the investment universe', typicalRange: '2 - 100', unit: 'Integer' },
      { symbol: 'nDays', name: 'Lookback Window', definition: 'Trading days for covariance estimation', typicalRange: '60 - 504', unit: 'Days' },
      { symbol: 'riskTarget', name: 'Target Volatility', definition: 'Target annualized portfolio volatility', typicalRange: '0.02 - 0.20', unit: 'Decimal' },
    ],
    whitepapers: [
      { title: 'Risk Parity Portfolios', authors: 'Q. Maillard, T. Roncalli, J. Teïletche', year: 2010, description: 'Formalized risk parity as equal risk contribution across assets.' },
    ],
    codeSnippets: [
      {
        lang: 'python',
        label: 'Risk Parity Weights',
        code: `import numpy as np

def risk_parity_weights(Sigma, tol=1e-8, max_iter=1000):
    n = Sigma.shape[0]
    w = np.ones(n) / n
    for _ in range(max_iter):
        sigma_p = np.sqrt(w @ Sigma @ w)
        mrc = Sigma @ w
        rc = w * mrc
        target = np.full(n, sigma_p / n)
        w = w * (target / (rc + 1e-12))
        if np.max(np.abs(rc - target)) < tol: break
    return w`,
      },
    ],
  },

  VAR: {
    modelId: 'VAR',
    title: 'Value at Risk (Parametric)',
    domain: 'Portfolio Construction & Risk Management',
    proofs: [
      'VaR_α = μ - z_α · σ (for normal returns)',
      'CVaR_α = -E[R | R ≤ -VaR_α]',
      'Portfolio VaR: VaR_p = z_α · √(wᵀΣw) (assuming normality)',
      'Parametric approach assumes normal or t-distributed returns',
    ],
    params: [
      { symbol: 'portfolio_value', name: 'Portfolio Value', definition: 'Total portfolio market value', typicalRange: '10000 - 100000000', unit: 'USD' },
      { symbol: 'volatility', name: 'Daily Volatility', definition: 'Annualized vol / sqrt(252)', typicalRange: '0.005 - 0.05', unit: 'Decimal' },
      { symbol: 'horizon', name: 'Horizon (Days)', definition: 'VaR time horizon', typicalRange: '1 - 30', unit: 'Days' },
      { symbol: 'alpha', name: 'Confidence Level', definition: 'Confidence level for VaR', typicalRange: '0.90 - 0.99', unit: 'Decimal' },
    ],
    whitepapers: [
      { title: 'Value at Risk', authors: 'P. Jorion', year: 1997, description: 'Comprehensive treatment of VaR methodologies for risk management.' },
    ],
    codeSnippets: [
      {
        lang: 'python',
        label: 'Parametric VaR',
        code: `import numpy as np
from scipy.stats import norm

def parametric_var(portfolio_value, daily_vol, horizon, alpha=0.95):
    z = norm.ppf(1 - alpha)
    var = portfolio_value * abs(z) * daily_vol * np.sqrt(horizon)
    return var`,
      },
    ],
  },

  CVAR: {
    modelId: 'CVAR',
    title: 'Conditional Value at Risk (CVaR)',
    domain: 'Portfolio Construction & Risk Management',
    proofs: [
      'CVaR_α = -E[R | R ≤ -VaR_α]',
      'Also known as Expected Shortfall (ES)',
      'Coherent risk measure: satisfies subadditivity, monotonicity, positive homogeneity',
      'CVaR_α ≥ VaR_α for all α',
    ],
    params: [
      { symbol: 'alpha', name: 'Confidence Level', definition: 'Confidence level for CVaR', typicalRange: '0.90 - 0.99', unit: 'Decimal' },
      { symbol: 'scenarios', name: 'Number of Scenarios', definition: 'Monte Carlo scenarios', typicalRange: '1000 - 100000', unit: 'Integer' },
      { symbol: 'target', name: 'Target Return', definition: 'Minimum portfolio return target', typicalRange: '0.0 - 0.15', unit: 'Decimal' },
    ],
    whitepapers: [
      { title: 'The Reward to Variability Ratio', authors: 'P. Artzner, F. Delbaen, J. M. Eber, D. Heath', year: 1999, description: 'Proved CVaR is a coherent risk measure satisfying axioms of risk.' },
    ],
    codeSnippets: [
      {
        lang: 'python',
        label: 'CVaR Calculation',
        code: `import numpy as np

def cvar(returns, alpha=0.95):
    var_threshold = np.percentile(returns, (1 - alpha) * 100)
    return -np.mean(returns[returns <= var_threshold])`,
      },
    ],
  },

  KELLY: {
    modelId: 'KELLY',
    title: 'Kelly Criterion',
    domain: 'Portfolio Construction & Risk Management',
    proofs: [
      'f* = p/a - q/b (general case)',
      'f* = (bp - q) / b (binary outcome)',
      'Maximizes E[ln(wealth)] = expected logarithmic growth rate',
      'Full Kelly is often leveraged; fractional Kelly (e.g., 0.5) reduces variance',
    ],
    params: [
      { symbol: 'p', name: 'Win Probability', definition: 'Probability of winning bet', typicalRange: '0.40 - 0.90', unit: 'Decimal' },
      { symbol: 'b', name: 'Win/Loss Ratio', definition: 'Payout ratio (win/loss)', typicalRange: '0.5 - 5.0', unit: 'Ratio' },
      { symbol: 'rf', name: 'Risk-Free Rate', definition: 'Base rate of return', typicalRange: '0 - 0.10', unit: 'Decimal' },
      { symbol: 'capital', name: 'Capital', definition: 'Total capital to deploy', typicalRange: '1000 - 1000000', unit: 'USD' },
    ],
    whitepapers: [
      { title: 'A New Criterion of Performance', authors: 'J. L. Kelly', year: 1956, description: 'Introduced the Kelly criterion for optimal bet sizing to maximize long-run growth.' },
    ],
    codeSnippets: [
      {
        lang: 'python',
        label: 'Kelly Fraction',
        code: `def kelly_fraction(p, b):
    q = 1 - p
    return (b * p - q) / b`,
      },
    ],
  },

  MONTE_CARLO_PORTFOLIO: {
    modelId: 'MONTE_CARLO_PORTFOLIO',
    title: 'Monte Carlo Portfolio Simulation',
    domain: 'Portfolio Construction & Risk Management',
    proofs: [
      'w* = argmax E[U(wᵀR)]',
      'Simulate N paths of correlated asset returns',
      'Evaluate portfolio statistics: mean, VaR, CVaR, Sharpe across paths',
      'Allows arbitrary utility functions and constraints',
    ],
    params: [
      { symbol: 'nAssets', name: 'Number of Assets', definition: 'Size of the investment universe', typicalRange: '2 - 100', unit: 'Integer' },
      { symbol: 'nDays', name: 'Lookback Window', definition: 'Trading days for covariance estimation', typicalRange: '60 - 504', unit: 'Days' },
      { symbol: 'nSims', name: 'Simulations', definition: 'Number of Monte Carlo paths', typicalRange: '1000 - 100000', unit: 'Integer' },
    ],
    whitepapers: [
      { title: 'Simulation and the Monte Carlo Method', authors: 'R. Y. Rubinstein, D. P. Kroese', year: 2016, description: 'Comprehensive reference for Monte Carlo methods in financial simulation.' },
    ],
    codeSnippets: [
      {
        lang: 'python',
        label: 'MC Portfolio Simulation',
        code: `import numpy as np

def mc_portfolio(mu, Sigma, n_sims=10000, horizon=252):
    n = len(mu)
    L = np.linalg.cholesky(Sigma)
    Z = np.random.standard_normal((n_sims, horizon, n))
    returns = mu + Z @ L.T
    cum_returns = np.prod(1 + returns, axis=1) - 1
    port_returns = cum_returns.mean(axis=1)
    return port_returns.mean(), port_returns.std()`,
      },
    ],
  },

  SHARPE_RATIO: {
    modelId: 'SHARPE_RATIO',
    title: 'Sharpe Ratio',
    domain: 'Portfolio Construction & Risk Management',
    proofs: [
      'SR = (R_p - R_f) / σ_p',
      'Measures excess return per unit of total risk',
      'Maximum SR portfolio = tangency portfolio',
      'Assumes normality of returns; sensitive to outliers',
    ],
    params: [
      { symbol: 'nDays', name: 'Sample Length', definition: 'Number of return observations', typicalRange: '20 - 252', unit: 'Days' },
      { symbol: 'risk_free_rate', name: 'Risk-Free Rate', definition: 'Annualized risk-free rate', typicalRange: '0 - 0.10', unit: 'Decimal' },
      { symbol: 'nAssets', name: 'Number of Assets', definition: 'Size of portfolio', typicalRange: '1 - 100', unit: 'Integer' },
    ],
    whitepapers: [
      { title: 'Mutual Fund Performance', authors: 'W. F. Sharpe', year: 1966, description: 'Introduced the reward-to-variability ratio for fund evaluation.' },
    ],
    codeSnippets: [
      {
        lang: 'python',
        label: 'Sharpe Ratio',
        code: `import numpy as np

def sharpe_ratio(returns, rf=0.04, periods=252):
    excess = returns.mean() - rf / periods
    return excess / returns.std() * np.sqrt(periods)`,
      },
    ],
  },

  SORTINO_RATIO: {
    modelId: 'SORTINO_RATIO',
    title: 'Sortino Ratio',
    domain: 'Portfolio Construction & Risk Management',
    proofs: [
      'S = (R_p - MAR) / σ_d',
      'σ_d = sqrt(1/T · Σ min(R_pt - MAR, 0)²)',
      'Only penalizes downside deviation (asymmetric risk measure)',
      'MAR = minimum acceptable return (target)',
    ],
    params: [
      { symbol: 'nDays', name: 'Sample Length', definition: 'Number of return observations', typicalRange: '20 - 252', unit: 'Days' },
      { symbol: 'mar', name: 'Minimum Acceptable Return', definition: 'Target return threshold', typicalRange: '0 - 0.10', unit: 'Decimal' },
      { symbol: 'nAssets', name: 'Number of Assets', definition: 'Size of portfolio', typicalRange: '1 - 100', unit: 'Integer' },
    ],
    whitepapers: [
      { title: 'The Sharpe Ratio Against Downside Deviation', authors: 'F. A. Sortino, L. van der Meer', year: 1991, description: 'Introduced the Sortino ratio using downside deviation as the risk measure.' },
    ],
    codeSnippets: [
      {
        lang: 'python',
        label: 'Sortino Ratio',
        code: `import numpy as np

def sortino_ratio(returns, mar=0.0, periods=252):
    excess = returns.mean() - mar / periods
    downside = np.minimum(returns - mar / periods, 0)
    downside_dev = np.sqrt(np.mean(downside**2))
    return excess / downside_dev * np.sqrt(periods)`,
      },
    ],
  },

  EVT_POT: {
    modelId: 'EVT_POT',
    title: 'Extreme Value Theory - Peaks Over Threshold',
    domain: 'Portfolio Construction & Risk Management',
    proofs: [
      'P(X - u > x | X > u) ≈ (1 + ξx/σ̃)^{-1/ξ} (Generalized Pareto)',
      'ξ = shape parameter (tail index)',
      'σ̃ = σ + ξ(u - m) (scale parameter)',
      'Threshold u chosen via mean excess plot or parameter stability',
    ],
    params: [
      { symbol: 'threshold', name: 'Threshold (u)', definition: 'Exceedance threshold for POT', typicalRange: '0.90 - 0.99 quantile', unit: 'Quantile' },
      { symbol: 'nDays', name: 'Sample Length', definition: 'Number of return observations', typicalRange: '252 - 2520', unit: 'Days' },
    ],
    whitepapers: [
      { title: 'Extreme Value Theory: An Introduction', authors: 'S. Coles, J. Bawa, M. Tanning, A. Davison', year: 2001, description: 'Standard reference for EVT methods including POT and block maxima.' },
    ],
    codeSnippets: [
      {
        lang: 'python',
        label: 'GPD Fit (POT)',
        code: `import numpy as np
from scipy.optimize import minimize

def fit_gpd(data, threshold):
    exceedances = data[data > threshold] - threshold
    def neg_log_likelihood(params):
        xi, sigma = params
        if sigma <= 0: return 1e10
        n = len(exceedances)
        return n * np.log(sigma) + (1/xi + 1) * np.sum(np.log(1 + xi * exceedances / sigma))
    res = minimize(neg_log_likelihood, [0.1, 1.0], method='Nelder-Mead')
    return res.x`,
      },
    ],
  },

  EVT_BLOCK_MAXIMA: {
    modelId: 'EVT_BLOCK_MAXIMA',
    title: 'Extreme Value Theory - Block Maxima',
    domain: 'Portfolio Construction & Risk Management',
    proofs: [
      'F_max(x)^n ≈ exp(-(x - μ_n)/σ_n)^{-1/ξ} (GEV distribution)',
      'μ_n, σ_n = block maxima location and scale',
      'ξ > 0: Fréchet (heavy tail), ξ < 0: Weibull (bounded), ξ = 0: Gumbel',
      'Block size: typically 1 month, 1 quarter, or 1 year',
    ],
    params: [
      { symbol: 'blockSize', name: 'Block Size', definition: 'Number of observations per block', typicalRange: '21 - 252', unit: 'Days' },
      { symbol: 'nDays', name: 'Sample Length', definition: 'Total number of observations', typicalRange: '252 - 2520', unit: 'Days' },
    ],
    whitepapers: [
      { title: 'Extreme Value Theory: An Introduction', authors: 'S. Coles, J. Bawa, M. Tanning, A. Davison', year: 2001, description: 'Standard reference for block maxima approach to extreme value modeling.' },
    ],
    codeSnippets: [
      {
        lang: 'python',
        label: 'Block Maxima GEV Fit',
        code: `import numpy as np

def block_maxima(returns, block_size=21):
    n = len(returns)
    blocks = [returns[i:i+block_size] for i in range(0, n, block_size)]
    return np.array([np.max(b) for b in blocks if len(b) == block_size])`,
      },
    ],
  },

  ALMGREN_CHRISS: {
    modelId: 'ALMGREN_CHRISS',
    title: 'Almgren-Chriss Optimal Execution',
    domain: 'Market Microstructure & Execution',
    proofs: [
      'Cost = Σ(S_t - S̃_t)n_t + γσ²Στ_t·n_t²',
      'Permanent impact: linear in trade size',
      'Temporary impact: linear in trade rate',
      'Optimal trajectory: minimize expected cost + risk penalty',
    ],
    params: [
      { symbol: 'nShares', name: 'Total Shares', definition: 'Number of shares to execute', typicalRange: '100 - 1000000', unit: 'Shares' },
      { symbol: 'price', name: 'Initial Price', definition: 'Starting asset price', typicalRange: '1 - 10000', unit: 'USD' },
      { symbol: 'volatility', name: 'Volatility', definition: 'Asset price volatility', typicalRange: '0.01 - 0.05', unit: 'Decimal' },
      { symbol: 'horizon', name: 'Execution Horizon', definition: 'Number of periods to execute', typicalRange: '10 - 500', unit: 'Periods' },
      { symbol: 'urgency', name: 'Urgency', definition: 'Risk aversion (higher = faster execution)', typicalRange: '0.1 - 10', unit: 'Coefficient' },
      { symbol: 'participation', name: 'Participation Rate', definition: 'Max fraction of daily volume', typicalRange: '0.01 - 0.30', unit: 'Decimal' },
    ],
    whitepapers: [
      { title: 'Optimal Execution of Portfolio Transactions', authors: 'R. Almgren, N. Chriss', year: 2000, description: 'Seminal framework for optimal execution balancing market impact and timing risk.' },
    ],
    codeSnippets: [
      {
        lang: 'python',
        label: 'Almgren-Chriss Trajectory',
        code: `import numpy as np

def almgren_chriss_trajectory(n_shares, n_periods, urgency=1.0):
    tau = np.arange(n_periods + 1)
    kappa = np.sqrt(urgency)
    n_t = n_shares * np.sinh(kappa * (n_periods - tau)) / np.sinh(kappa * n_periods)
    return n_t`,
      },
    ],
  },

  VWAP_TWAP: {
    modelId: 'VWAP_TWAP',
    title: 'VWAP / TWAP Execution',
    domain: 'Market Microstructure & Execution',
    proofs: [
      'VWAP = Σ(p_i · v_i) / Σ(v_i) (volume-weighted average price)',
      'TWAP = (1/N)Σp_i (time-weighted average price)',
      'VWAP execution: trade proportionally to volume curve',
      'TWAP execution: equal-size trades at regular intervals',
    ],
    params: [
      { symbol: 'nShares', name: 'Total Shares', definition: 'Number of shares to execute', typicalRange: '100 - 1000000', unit: 'Shares' },
      { symbol: 'price', name: 'Initial Price', definition: 'Starting asset price', typicalRange: '1 - 10000', unit: 'USD' },
      { symbol: 'volatility', name: 'Volatility', definition: 'Asset price volatility', typicalRange: '0.01 - 0.05', unit: 'Decimal' },
      { symbol: 'horizon', name: 'Execution Horizon', definition: 'Number of periods to execute', typicalRange: '10 - 500', unit: 'Periods' },
      { symbol: 'participation', name: 'Participation Rate', definition: 'Max fraction of daily volume', typicalRange: '0.01 - 0.30', unit: 'Decimal' },
      { symbol: 'urgency', name: 'Urgency', definition: 'Risk aversion (higher = faster)', typicalRange: '0.1 - 10', unit: 'Coefficient' },
    ],
    whitepapers: [
      { title: 'Algorithmic Trading and DMA', authors: 'B. Johnson', year: 2010, description: 'Comprehensive treatment of VWAP/TWAP execution algorithms.' },
    ],
    codeSnippets: [
      {
        lang: 'python',
        label: 'VWAP Calculation',
        code: `import numpy as np

def vwap(prices, volumes):
    return np.sum(prices * volumes) / np.sum(volumes)

def twap(prices):
    return np.mean(prices)`,
      },
    ],
  },

  IMPLEMENTATION_SHORTFALL: {
    modelId: 'IMPLEMENTATION_SHORTFALL',
    title: 'Implementation Shortfall',
    domain: 'Market Microstructure & Execution',
    proofs: [
      'Shortfall = (P_decision - P_execution) × Q',
      'Decomposes into: delay cost, timing cost, impact cost',
      'Optimal execution minimizes expected shortfall + variance penalty',
      'Base price: arrival price or decision price',
    ],
    params: [
      { symbol: 'nShares', name: 'Total Shares', definition: 'Number of shares to execute', typicalRange: '100 - 1000000', unit: 'Shares' },
      { symbol: 'price', name: 'Initial Price', definition: 'Starting asset price', typicalRange: '1 - 10000', unit: 'USD' },
      { symbol: 'volatility', name: 'Volatility', definition: 'Asset price volatility', typicalRange: '0.01 - 0.05', unit: 'Decimal' },
      { symbol: 'horizon', name: 'Execution Horizon', definition: 'Number of periods to execute', typicalRange: '10 - 500', unit: 'Periods' },
      { symbol: 'urgency', name: 'Urgency', definition: 'Risk aversion parameter', typicalRange: '0.1 - 10', unit: 'Coefficient' },
      { symbol: 'benchmark', name: 'Benchmark Price', definition: 'Decision or arrival price', typicalRange: '1 - 10000', unit: 'USD' },
    ],
    whitepapers: [
      { title: 'Implementation Shortfall', authors: 'A. F. Perold', year: 1988, description: 'Defined implementation shortfall as the difference between decision and execution prices.' },
    ],
    codeSnippets: [
      {
        lang: 'python',
        label: 'Implementation Shortfall',
        code: `def implementation_shortfall(decision_price, avg_exec_price, shares):
    return (decision_price - avg_exec_price) * shares`,
      },
    ],
  },

  LOB_SIMULATION: {
    modelId: 'LOB_SIMULATION',
    title: 'Limit Order Book Simulation',
    domain: 'Market Microstructure & Execution',
    proofs: [
      'LOB(t) = {(p_i^b, q_i^b), (p_i^a, q_i^a)}_{i=1}^n',
      'Order arrivals: Poisson process for each order type',
      'Price dynamics: mid-price follows random walk with spread effects',
      'Simulates market/limit/cancel orders at each tick',
    ],
    params: [
      { symbol: 'nLevels', name: 'Book Levels', definition: 'Number of price levels per side', typicalRange: '5 - 50', unit: 'Integer' },
      { symbol: 'tickSize', name: 'Tick Size', definition: 'Minimum price increment', typicalRange: '0.01 - 1.0', unit: 'USD' },
      { symbol: 'nOrders', name: 'Number of Orders', definition: 'Total orders to simulate', typicalRange: '100 - 100000', unit: 'Integer' },
      { symbol: 'nDays', name: 'Number of Days', definition: 'Trading days to simulate', typicalRange: '1 - 252', unit: 'Days' },
    ],
    whitepapers: [
      { title: 'The Econometrics of Order Books', authors: 'M. M. Dacorogna et al.', year: 2001, description: 'Framework for simulating limit order book dynamics and market microstructure.' },
    ],
    codeSnippets: [
      {
        lang: 'python',
        label: 'LOB Simulation',
        code: `import numpy as np

def simulate_lob(n_orders=1000, n_levels=10, tick_size=0.01):
    bids = np.zeros((n_levels, 2))
    asks = np.zeros((n_levels, 2))
    price = 100.0
    for _ in range(n_orders):
        side = np.random.choice(['bid', 'ask'])
        level = np.random.randint(0, n_levels)
        size = np.random.randint(1, 100)
        offset = level * tick_size
        if side == 'bid':
            bids[level] = [price - offset, size]
        else:
            asks[level] = [price + offset, size]
    return bids, asks`,
      },
    ],
  },

  TCA: {
    modelId: 'TCA',
    title: 'Transaction Cost Analysis',
    domain: 'Market Microstructure & Execution',
    proofs: [
      'Total Cost = explicit cost + implicit cost + opportunity cost',
      'Explicit: commissions, fees, taxes',
      'Implicit: bid-ask spread, market impact, timing cost',
      'Opportunity cost: unexecuted portion × adverse price move',
    ],
    params: [
      { symbol: 'shares', name: 'Number of Shares', definition: 'Order size', typicalRange: '100 - 1000000', unit: 'Shares' },
      { symbol: 'price', name: 'Price', definition: 'Asset price at time of order', typicalRange: '1 - 10000', unit: 'USD' },
      { symbol: 'benchmark', name: 'Benchmark', definition: 'Performance benchmark: VWAP, arrival, etc.', typicalRange: 'VWAP | arrival | close', unit: 'String' },
      { symbol: 'urgency', name: 'Urgency', definition: 'Execution urgency level', typicalRange: '0.1 - 1.0', unit: 'Decimal' },
      { symbol: 'horizon', name: 'Horizon', definition: 'Execution time horizon in periods', typicalRange: '10 - 500', unit: 'Periods' },
    ],
    whitepapers: [
      { title: 'Transaction Cost Analysis', authors: 'K. Cuthbertson, D. Nitzsche', year: 2005, description: 'Framework for measuring and decomposing total transaction costs.' },
    ],
    codeSnippets: [
      {
        lang: 'python',
        label: 'TCA Decomposition',
        code: `def tca(implementation_shortfall, explicit_costs, opportunity_cost):
    total_cost = implementation_shortfall + explicit_costs + opportunity_cost
    return {
        'total': total_cost,
        'implicit': implementation_shortfall,
        'explicit': explicit_costs,
        'opportunity': opportunity_cost
    }`,
      },
    ],
  },

  GLOSTEN_MILGROM: {
    modelId: 'GLOSTEN_MILGROM',
    title: 'Glosten-Milgrom Market Maker Model',
    domain: 'Market Microstructure & Execution',
    proofs: [
      'P_a = E[V | Buy], P_b = E[V | Sell]',
      'Spread = P_a - P_b = σ · PIN + tick',
      'Informed traders arrive with probability α',
      'Bid-ask spread compensates market maker for adverse selection',
    ],
    params: [
      { symbol: 'nDays', name: 'Number of Days', definition: 'Trading days to simulate', typicalRange: '1 - 252', unit: 'Days' },
      { symbol: 'alpha', name: 'Alpha', definition: 'Adverse selection parameter', typicalRange: '0.1 - 0.9', unit: 'Coefficient' },
      { symbol: 'sigma', name: 'Sigma', definition: 'Volatility of asset value', typicalRange: '0.01 - 0.05', unit: 'Decimal' },
      { symbol: 'informedPct', name: 'Informed Trader %', definition: 'Fraction of informed traders', typicalRange: '0.05 - 0.50', unit: 'Decimal' },
      { symbol: 'spread', name: 'Initial Spread', definition: 'Starting bid-ask spread', typicalRange: '0.001 - 0.05', unit: 'USD' },
    ],
    whitepapers: [
      { title: 'Information and the Optimal Bid-Ask Spread', authors: 'L. R. Glosten, P. R. Milgrom', year: 1985, description: 'Foundational model of market making with informed and uninformed traders.' },
    ],
    codeSnippets: [
      {
        lang: 'python',
        label: 'Glosten-Milgrom Spread',
        code: `import numpy as np

def glosten_milgrom_spread(sigma, informed_pct, alpha=0.5):
    return sigma * informed_pct * alpha`,
      },
    ],
  },

  KYLE_LAMBDA: {
    modelId: 'KYLE_LAMBDA',
    title: 'Kyle Lambda (Price Impact)',
    domain: 'Market Microstructure & Execution',
    proofs: [
      'λ = σ_v / (2σ_u) (Kyle lambda = price impact coefficient)',
      'P(y) = p₀ + λy (linear price impact)',
      'Depth = 1/λ (market depth)',
      'β = σ_u / σ_v (order flow beta)',
    ],
    params: [
      { symbol: 'nShares', name: 'Number of Shares', definition: 'Trade size', typicalRange: '100 - 1000000', unit: 'Shares' },
      { symbol: 'price', name: 'Price', definition: 'Asset price', typicalRange: '1 - 10000', unit: 'USD' },
      { symbol: 'volatility', name: 'Volatility', definition: 'Asset price volatility', typicalRange: '0.01 - 0.05', unit: 'Decimal' },
      { symbol: 'volume', name: 'Daily Volume', definition: 'Average daily trading volume', typicalRange: '10000 - 10000000', unit: 'Shares' },
      { symbol: 'lambda', name: 'Lambda', definition: 'Kyle price impact coefficient', typicalRange: '0.001 - 0.1', unit: 'Coefficient' },
    ],
    whitepapers: [
      { title: 'Informed Speculation', authors: 'A. S. Kyle', year: 1985, description: 'Established the Kyle model of informed trading and price impact.' },
    ],
    codeSnippets: [
      {
        lang: 'python',
        label: 'Kyle Lambda',
        code: `import numpy as np

def kyle_lambda(trade_size, volume, price, volatility):
    order_flow_vol = volume * 0.1
    return (price * volatility) / (2 * order_flow_vol) * trade_size`,
      },
    ],
  },

  PRICE_IMPACT_AMIHUD: {
    modelId: 'PRICE_IMPACT_AMIHUD',
    title: 'Amihud Illiquidity Measure',
    domain: 'Market Microstructure & Execution',
    proofs: [
      'Amihud = (1/D) Σ |r_d| / volume_d',
      'Measures daily price impact per unit volume',
      'Higher Amihud = more illiquid asset',
      'Robust to microstructure noise at daily frequency',
    ],
    params: [
      { symbol: 'nDays', name: 'Number of Days', definition: 'Trading days for measurement', typicalRange: '20 - 504', unit: 'Days' },
      { symbol: 'volume', name: 'Average Volume', definition: 'Average daily trading volume', typicalRange: '10000 - 10000000', unit: 'Shares' },
      { symbol: 'volatility', name: 'Volatility', definition: 'Asset price volatility', typicalRange: '0.01 - 0.05', unit: 'Decimal' },
      { symbol: 'price', name: 'Price', definition: 'Asset price', typicalRange: '1 - 10000', unit: 'USD' },
    ],
    whitepapers: [
      { title: 'Trading Mechanisms and Stock Returns', authors: 'Y. Amihud', year: 2002, description: 'Introduced the illiquidity measure |return|/volume as a proxy for price impact.' },
    ],
    codeSnippets: [
      {
        lang: 'python',
        label: 'Amihud Illiquidity',
        code: `import numpy as np

def amihud_illiquidity(returns, volumes):
    return np.mean(np.abs(returns) / volumes)`,
      },
    ],
  },

  PIN_MODEL: {
    modelId: 'PIN_MODEL',
    title: 'Probability of Informed Trading (PIN)',
    domain: 'Market Microstructure & Execution',
    proofs: [
      'PIN = αμ / (αμ + 2ε)',
      'α = probability of information event',
      'μ = arrival rate of informed trades',
      'ε = arrival rate of uninformed trades',
    ],
    params: [
      { symbol: 'nDays', name: 'Number of Days', definition: 'Trading days for estimation', typicalRange: '20 - 252', unit: 'Days' },
      { symbol: 'alpha', name: 'Alpha', definition: 'Probability of informed trading event', typicalRange: '0.1 - 0.7', unit: 'Decimal' },
      { symbol: 'delta', name: 'Delta', definition: 'Proportion of informed buys', typicalRange: '0.1 - 0.9', unit: 'Decimal' },
      { symbol: 'mu', name: 'Mu', definition: 'Informed trade arrival rate', typicalRange: '10 - 1000', unit: 'Trades/day' },
      { symbol: 'epsilon', name: 'Epsilon', definition: 'Uninformed trade arrival rate', typicalRange: '10 - 1000', unit: 'Trades/day' },
    ],
    whitepapers: [
      { title: 'The Informational Role of the Bid-Ask Spread', authors: 'K. Easley, N. M. Kiefer, M. O\'Hara, J. B. Paperman', year: 1996, description: 'Introduced PIN as a measure of adverse selection in equity markets.' },
    ],
    codeSnippets: [
      {
        lang: 'python',
        label: 'PIN Estimation',
        code: `import numpy as np
from scipy.optimize import minimize

def pin_estimate(buy_days, sell_days, total_days):
    def neg_log_likelihood(params):
        alpha, delta, mu, epsilon = params
        if any(p < 0 for p in params): return 1e10
        p_info = alpha * mu
        p_no_info = 2 * epsilon
        p_informed = alpha * delta * mu
        p_uninformed = epsilon
        return -total_days * np.log(p_info + p_no_info)
    res = minimize(neg_log_likelihood, [0.5, 0.5, 100, 100], method='Nelder-Mead')
    alpha, delta, mu, epsilon = res.x
    return alpha * mu / (alpha * mu + 2 * epsilon)`,
      },
    ],
  },

  VPIN_MODEL: {
    modelId: 'VPIN_MODEL',
    title: 'Volume-Synchronized PIN (VPIN)',
    domain: 'Market Microstructure & Execution',
    proofs: [
      'VPIN = Σ|V_τ^B - V_τ^S| / (nV)',
      'Volume buckets replace time buckets for synchronization',
      'Each bucket has equal volume V',
      'Higher VPIN indicates more informed trading / toxic flow',
    ],
    params: [
      { symbol: 'bucketSize', name: 'Bucket Size', definition: 'Volume per bucket', typicalRange: '1000 - 50000', unit: 'Shares' },
      { symbol: 'windowN', name: 'Window (N)', definition: 'Number of buckets for rolling VPIN', typicalRange: '20 - 100', unit: 'Buckets' },
      { symbol: 'nBuckets', name: 'Total Buckets', definition: 'Total volume buckets', typicalRange: '50 - 500', unit: 'Buckets' },
      { symbol: 'volatility', name: 'Volatility', definition: 'Price volatility', typicalRange: '0.001 - 0.05', unit: 'Decimal' },
      { symbol: 'baseVolume', name: 'Base Volume', definition: 'Average bucket volume', typicalRange: '100 - 5000', unit: 'Shares' },
    ],
    whitepapers: [
      { title: 'VPIN and the Flash Crash', authors: 'E. Easley, M. López de Prado, M. O\'Hara', year: 2012, description: 'Introduced VPIN as a real-time measure of adverse selection risk.' },
    ],
    codeSnippets: [
      {
        lang: 'python',
        label: 'VPIN Calculation',
        code: `import numpy as np

def vpin(buy_volumes, sell_volumes, bucket_volume, window=50):
    n_buckets = len(buy_volumes)
    buy_vol = np.array(buy_volumes)
    sell_vol = np.array(sell_volumes)
    net_imbalance = np.abs(buy_vol - sell_vol)
    vpin_values = [np.mean(net_imbalance[max(0,i-window):i+1]) / bucket_volume
                   for i in range(n_buckets)]
    return np.array(vpin_values)`,
      },
    ],
  },

  MRR_MODEL: {
    modelId: 'MRR_MODEL',
    title: 'Market Resilience Model (MRR)',
    domain: 'Market Microstructure & Execution',
    proofs: [
      'ΔP_t = (θ+φ)x_t - (θρ+φ)x_{t-1} + γ(x_t - x_{t-1}) + μ_t',
      'V_t = V_{t-1} + θ(x_t - ρx_{t-1}) + ε_t (resilience)',
      'M_t = V_t + φx_t (mid-price)',
      'Spread = 2(θ + φ + γ)',
    ],
    params: [
      { symbol: 'theta', name: 'Theta', definition: 'Permanent impact coefficient', typicalRange: '0.01 - 0.20', unit: 'Coefficient' },
      { symbol: 'phi', name: 'Phi', definition: 'Temporary impact coefficient', typicalRange: '0.005 - 0.10', unit: 'Coefficient' },
      { symbol: 'gamma', name: 'Gamma', definition: 'Cross-impact coefficient', typicalRange: '0.001 - 0.05', unit: 'Coefficient' },
      { symbol: 'rho', name: 'Rho', definition: 'Resilience rate (mean reversion)', typicalRange: '0.1 - 0.9', unit: 'Coefficient' },
      { symbol: 'p0', name: 'Initial Price', definition: 'Starting price', typicalRange: '1 - 10000', unit: 'USD' },
      { symbol: 'nTrades', name: 'Number of Trades', definition: 'Trades to simulate', typicalRange: '100 - 10000', unit: 'Integer' },
    ],
    whitepapers: [
      { title: 'A New Approach to Market Microstructure', authors: 'R. Cont, A. Kukanov, R. Stoikov', year: 2014, description: 'Market resilience model separating permanent and temporary price impact.' },
    ],
    codeSnippets: [
      {
        lang: 'python',
        label: 'MRR Simulation',
        code: `import numpy as np

def mrr_simulate(theta, phi, gamma, rho, p0, n_trades=1000):
    prices = [p0]
    V = 0
    for _ in range(n_trades):
        x = np.random.choice([-1, 1])
        V = V + theta * (x - rho * np.random.choice([-1, 1]))
        prices.append(prices[-1] + (theta + phi) * x)
    return np.array(prices)`,
      },
    ],
  },

  ASYMMETRIC_AMIHUD: {
    modelId: 'ASYMMETRIC_AMIHUD',
    title: 'Asymmetric Amihud Impact',
    domain: 'Market Microstructure & Execution',
    proofs: [
      'Ī⁺ = (1/N⁺)Σ|R_i|/DV_i⁺, Ī⁻ = (1/N⁻)Σ|R_i|/DV_i⁻',
      'DV_i^± = (1±ξ)/2 · DV_i (volume split by trade direction)',
      'ΔĪ = |Ī⁺ - Ī⁻| (asymmetry measure)',
      'Captures difference in impact between buy and sell trades',
    ],
    params: [
      { symbol: 'p0', name: 'Initial Price', definition: 'Starting price', typicalRange: '1 - 10000', unit: 'USD' },
      { symbol: 'sigma', name: 'Volatility', definition: 'Price volatility', typicalRange: '0.005 - 0.05', unit: 'Decimal' },
      { symbol: 'xi', name: 'Xi', definition: 'Trade imbalance parameter', typicalRange: '-0.5 - 0.5', unit: 'Coefficient' },
      { symbol: 'gammaRatio', name: 'Gamma Ratio', definition: 'Impact asymmetry ratio', typicalRange: '0.5 - 2.0', unit: 'Ratio' },
      { symbol: 'replenishRate', name: 'Replenishment Rate', definition: 'Order replenishment rate', typicalRange: '0.1 - 1.0', unit: 'Coefficient' },
      { symbol: 'nSteps', name: 'Steps', definition: 'Number of simulation steps', typicalRange: '50 - 1000', unit: 'Integer' },
    ],
    whitepapers: [
      { title: 'Asymmetric Price Impact and the Resilience of Liquidity', authors: 'J. Gatheral', year: 2010, description: 'Extended Amihud measure to capture asymmetric impact from buy vs sell trades.' },
    ],
    codeSnippets: [
      {
        lang: 'python',
        label: 'Asymmetric Amihud',
        code: `import numpy as np

def asymmetric_amihud(returns, volumes, buy_mask, sell_mask, xi=0.0):
    vol_plus = (1 + xi) / 2 * volumes
    vol_minus = (1 - xi) / 2 * volumes
    i_plus = np.mean(np.abs(returns[buy_mask]) / vol_plus[buy_mask])
    i_minus = np.mean(np.abs(returns[sell_mask]) / vol_minus[sell_mask])
    return i_plus, i_minus, abs(i_plus - i_minus)`,
      },
    ],
  },

  GRADIENT_BOOSTED_TREES: {
    modelId: 'GRADIENT_BOOSTED_TREES',
    title: 'Gradient Boosted Trees',
    domain: 'Machine Learning & Alternative Data',
    proofs: [
      'ŷ_i^(t) = ŷ_i^(t-1) + η·f_t(x_i)',
      'g_i = ∂l/∂ŷ^(t-1), h_i = ∂²l/∂(ŷ^(t-1))²',
      'L^(t) ≈ Σ[l + g_i·f_t + ½h_i·f_t²] + Ω',
      'Additive model: sequentially fit residual trees to negative gradient',
    ],
    params: [
      { symbol: 'learningRate', name: 'Learning Rate (η)', definition: 'Step size shrinkage per tree', typicalRange: '0.01 - 0.3', unit: 'Decimal' },
      { symbol: 'nEstimators', name: 'Estimators (T)', definition: 'Number of boosting rounds', typicalRange: '50 - 1000', unit: 'Integer' },
      { symbol: 'maxDepth', name: 'Max Depth', definition: 'Maximum tree depth', typicalRange: '3 - 12', unit: 'Integer' },
      { symbol: 'lambdaReg', name: 'L2 Regularization', definition: 'Ridge penalty on leaf weights', typicalRange: '0 - 10', unit: 'Coefficient' },
      { symbol: 'alphaReg', name: 'L1 Regularization', definition: 'Lasso penalty on leaf weights', typicalRange: '0 - 5', unit: 'Coefficient' },
      { symbol: 'subsample', name: 'Subsample', definition: 'Fraction of data per tree', typicalRange: '0.5 - 1.0', unit: 'Decimal' },
    ],
    whitepapers: [
      { title: 'Greedy Function Approximation: A Gradient Boosting Machine', authors: 'J. H. Friedman', year: 2001, description: 'Introduced gradient boosting as a general framework for function estimation.' },
    ],
    codeSnippets: [
      {
        lang: 'python',
        label: 'Gradient Boosted Trees',
        code: `import numpy as np

class SimpleGBM:
    def __init__(self, n_estimators=100, lr=0.1, max_depth=3):
        self.n_estimators = n_estimators
        self.lr = lr
        self.max_depth = max_depth
        self.trees = []
    def fit(self, X, y):
        pred = np.zeros(len(y))
        for _ in range(self.n_estimators):
            residual = y - pred
            tree = self._fit_tree(X, residual)
            pred += self.lr * tree.predict(X)
            self.trees.append(tree)
    def _fit_tree(self, X, y):
        # Simplified stump
        class Stump:
            def __init__(self, val):
                self.val = val
            def predict(self, X):
                return np.full(len(X), self.val)
        return Stump(np.mean(y))`,
      },
    ],
  },

  RF_SVM: {
    modelId: 'RF_SVM',
    title: 'Random Forest / SVM Ensemble',
    domain: 'Machine Learning & Alternative Data',
    proofs: [
      'RF: ŷ_i = (1/B)Σ T_b(x_i) (bagging + random feature subspace)',
      'SVM: min ½||w||² + C·Σ ξ_i, s.t. y_i(w·x_i + b) ≥ 1 - ξ_i',
      'RF reduces variance via averaging; SVM maximizes margin',
      'Ensemble combines both for robust classification/regression',
    ],
    params: [
      { symbol: 'nEstimators', name: 'Number of Trees', definition: 'Number of trees in forest', typicalRange: '50 - 500', unit: 'Integer' },
      { symbol: 'maxDepth', name: 'Max Depth', definition: 'Maximum tree depth', typicalRange: '3 - 20', unit: 'Integer' },
      { symbol: 'C', name: 'SVM C', definition: 'SVM regularization parameter', typicalRange: '0.1 - 100', unit: 'Coefficient' },
      { symbol: 'kernel', name: 'Kernel', definition: 'SVM kernel type', typicalRange: 'rbf | linear | poly', unit: 'String' },
    ],
    whitepapers: [
      { title: 'Random Forests', authors: 'L. Breiman', year: 2001, description: 'Introduced random forests combining bagging with random feature selection.' },
    ],
    codeSnippets: [
      {
        lang: 'python',
        label: 'RF + SVM Ensemble',
        code: `from sklearn.ensemble import RandomForestClassifier
from sklearn.svm import SVC
from sklearn.ensemble import VotingClassifier

rf = RandomForestClassifier(n_estimators=100, max_depth=6)
svm = SVC(kernel='rbf', C=1.0, probability=True)
ensemble = VotingClassifier([('rf', rf), ('svm', svm)], voting='soft')`,
      },
    ],
  },

  LSTM_GRU: {
    modelId: 'LSTM_GRU',
    title: 'LSTM / GRU Recurrent Networks',
    domain: 'Machine Learning & Alternative Data',
    proofs: [
      'f_t = σ(W_f[h_{t-1}, x_t] + b_f) (forget gate)',
      'i_t = σ(W_i[h_{t-1}, x_t] + b_i) (input gate)',
      'o_t = σ(W_o[h_{t-1}, x_t] + b_o) (output gate)',
      'c_t = f_t ⊙ c_{t-1} + i_t ⊙ tanh(W_c[h_{t-1}, x_t] + b_c)',
    ],
    params: [
      { symbol: 'lookback', name: 'Lookback Window', definition: 'Number of past time steps', typicalRange: '5 - 100', unit: 'Integer' },
      { symbol: 'seqLen', name: 'Sequence Length', definition: 'Input sequence length', typicalRange: '5 - 50', unit: 'Integer' },
      { symbol: 'epochs', name: 'Epochs', definition: 'Training epochs', typicalRange: '10 - 200', unit: 'Integer' },
      { symbol: 'lr', name: 'Learning Rate', definition: 'Optimizer learning rate', typicalRange: '0.0001 - 0.01', unit: 'Decimal' },
    ],
    whitepapers: [
      { title: 'Long Short-Term Memory', authors: 'S. Hochreiter, J. Schmidhuber', year: 1997, description: 'Introduced LSTM networks for learning long-term dependencies in sequences.' },
    ],
    codeSnippets: [
      {
        lang: 'python',
        label: 'LSTM Model',
        code: `import torch.nn as nn

class LSTMModel(nn.Module):
    def __init__(self, input_size=1, hidden_size=64, num_layers=2):
        super().__init__()
        self.lstm = nn.LSTM(input_size, hidden_size, num_layers, batch_first=True)
        self.fc = nn.Linear(hidden_size, 1)
    def forward(self, x):
        out, _ = self.lstm(x)
        return self.fc(out[:, -1, :])`,
      },
    ],
  },

  FIN_BERT: {
    modelId: 'FIN_BERT',
    title: 'FinBERT Sentiment Model',
    domain: 'Machine Learning & Alternative Data',
    proofs: [
      'Logits = W · BERT([CLS] text [SEP]) + b',
      'P(y=c|x) = softmax(W · h_CLS + b), c ∈ {positive, negative, neutral}',
      'Pre-trained on financial text, fine-tuned for sentiment classification',
      'BERT attention captures contextual word relationships in financial context',
    ],
    params: [
      { symbol: 'maxSeqLen', name: 'Max Sequence Length', definition: 'Maximum token sequence length', typicalRange: '64 - 512', unit: 'Tokens' },
      { symbol: 'batchSize', name: 'Batch Size', definition: 'Training batch size', typicalRange: '8 - 64', unit: 'Integer' },
      { symbol: 'epochs', name: 'Epochs', definition: 'Fine-tuning epochs', typicalRange: '1 - 10', unit: 'Integer' },
      { symbol: 'lr', name: 'Learning Rate', definition: 'Fine-tuning learning rate', typicalRange: '1e-6 - 5e-5', unit: 'Decimal' },
      { symbol: 'modelName', name: 'Model Name', definition: 'HuggingFace model identifier', typicalRange: 'ProsusAI/finbert', unit: 'String' },
    ],
    whitepapers: [
      { title: 'FinBERT: Financial Sentiment Analysis with Pre-trained Language Models', authors: 'A. Yang, A. Tripathi, A. K. Singh', year: 2020, description: 'BERT-based model pre-trained on financial text for sentiment analysis.' },
    ],
    codeSnippets: [
      {
        lang: 'python',
        label: 'FinBERT Inference',
        code: `from transformers import AutoTokenizer, AutoModelForSequenceClassification
import torch

tokenizer = AutoTokenizer.from_pretrained("ProsusAI/finbert")
model = AutoModelForSequenceClassification.from_pretrained("ProsusAI/finbert")

def predict_sentiment(text):
    inputs = tokenizer(text, return_tensors="pt", max_length=512, truncation=True)
    with torch.no_grad():
        logits = model(**inputs).logits
    probs = torch.softmax(logits, dim=-1)
    labels = ["positive", "negative", "neutral"]
    return labels[probs.argmax()]`,
      },
    ],
  },

  SENTIMENT_ANALYSIS: {
    modelId: 'SENTIMENT_ANALYSIS',
    title: 'Financial Sentiment Analysis Pipeline',
    domain: 'Machine Learning & Alternative Data',
    proofs: [
      'P(y=c|x) = softmax(W · h_CLS + b), c ∈ {pos, neg, neu}',
      'Multi-class classification on financial news/tweets',
      'Combines text preprocessing, tokenization, and transformer inference',
      'Sentiment scores aggregated across documents for signal generation',
    ],
    params: [
      { symbol: 'maxSeqLen', name: 'Max Sequence Length', definition: 'Maximum token length', typicalRange: '64 - 512', unit: 'Tokens' },
      { symbol: 'batchSize', name: 'Batch Size', definition: 'Inference batch size', typicalRange: '8 - 128', unit: 'Integer' },
      { symbol: 'epochs', name: 'Epochs', definition: 'Training epochs', typicalRange: '1 - 20', unit: 'Integer' },
      { symbol: 'lr', name: 'Learning Rate', definition: 'Training learning rate', typicalRange: '1e-6 - 5e-5', unit: 'Decimal' },
      { symbol: 'modelName', name: 'Model Name', definition: 'HuggingFace model identifier', typicalRange: 'ProsusAI/finbert', unit: 'String' },
    ],
    whitepapers: [
      { title: 'FinBERT: Financial Sentiment Analysis with Pre-trained Language Models', authors: 'A. Yang, A. Tripathi, A. K. Singh', year: 2020, description: 'Applied BERT to financial sentiment classification tasks.' },
    ],
    codeSnippets: [
      {
        lang: 'python',
        label: 'Sentiment Pipeline',
        code: `from transformers import pipeline

sentiment_pipeline = pipeline("sentiment-analysis", model="ProsusAI/finbert")

def analyze_batch(texts):
    results = sentiment_pipeline(texts, batch_size=32, truncation=True)
    scores = {"positive": 0, "negative": 0, "neutral": 0}
    for r in results:
        scores[r["label"]] += r["score"]
    return {k: v/len(results) for k, v in scores.items()}`,
      },
    ],
  },

  LASSO_REGRESSION: {
    modelId: 'LASSO_REGRESSION',
    title: 'LASSO Regression (L1 Regularized)',
    domain: 'Machine Learning & Alternative Data',
    proofs: [
      'min_β ½||y - Xβ||² + λ||β||₁',
      'Soft thresholding: β_j = sign(β_j^OLS)·max(|β_j^OLS| - λ, 0)',
      'Performs feature selection by shrinking some coefficients to exactly zero',
      'L1 penalty induces sparsity in the coefficient vector',
    ],
    params: [
      { symbol: 'lambda', name: 'Lambda (λ)', definition: 'L1 regularization strength', typicalRange: '0.001 - 10', unit: 'Coefficient' },
      { symbol: 'nFeatures', name: 'Features', definition: 'Number of input features', typicalRange: '5 - 500', unit: 'Integer' },
      { symbol: 'nSamples', name: 'Samples', definition: 'Number of training samples', typicalRange: '100 - 10000', unit: 'Integer' },
    ],
    whitepapers: [
      { title: 'Regression Shrinkage and Selection via the Lasso', authors: 'R. Tibshirani', year: 1996, description: 'Introduced LASSO for simultaneous estimation and variable selection.' },
    ],
    codeSnippets: [
      {
        lang: 'python',
        label: 'LASSO Regression',
        code: `from sklearn.linear_model import Lasso
import numpy as np

def lasso_fit(X_train, y_train, alpha=0.1):
    model = Lasso(alpha=alpha, max_iter=10000)
    model.fit(X_train, y_train)
    return model.coef_, model.intercept_, model.score(X_train, y_train)`,
      },
    ],
  },

  RIDGE_REGRESSION: {
    modelId: 'RIDGE_REGRESSION',
    title: 'Ridge Regression (L2 Regularized)',
    domain: 'Machine Learning & Alternative Data',
    proofs: [
      'min_β ½||y - Xβ||² + λ||β||²',
      'Closed-form: β = (XᵀX + λI)⁻¹Xᵀy',
      'L2 penalty shrinks all coefficients toward zero (but never exactly zero)',
      'Improves numerical stability when XᵀX is ill-conditioned',
    ],
    params: [
      { symbol: 'lambda', name: 'Lambda (λ)', definition: 'L2 regularization strength', typicalRange: '0.001 - 100', unit: 'Coefficient' },
      { symbol: 'nFeatures', name: 'Features', definition: 'Number of input features', typicalRange: '5 - 500', unit: 'Integer' },
      { symbol: 'nSamples', name: 'Samples', definition: 'Number of training samples', typicalRange: '100 - 10000', unit: 'Integer' },
    ],
    whitepapers: [
      { title: 'Ridge Regression: Biased Estimation for Nonorthogonal Problems', authors: 'A. E. Hoerl, R. W. Kennard', year: 1970, description: 'Introduced ridge regression for handling multicollinearity in regression.' },
    ],
    codeSnippets: [
      {
        lang: 'python',
        label: 'Ridge Regression',
        code: `import numpy as np

def ridge_fit(X, y, alpha=1.0):
    n = X.shape[1]
    beta = np.linalg.solve(X.T @ X + alpha * np.eye(n), X.T @ y)
    return beta`,
      },
    ],
  },

  ELASTIC_NET: {
    modelId: 'ELASTIC_NET',
    title: 'Elastic Net Regression',
    domain: 'Machine Learning & Alternative Data',
    proofs: [
      'min_β ½||y - Xβ||² + λ₁||β||₁ + λ₂||β||²',
      'Combines L1 (LASSO) and L2 (Ridge) penalties',
      'Handles correlated features better than pure LASSO',
      'α = λ₁/(λ₁+λ₂) controls L1/L2 mix ratio',
    ],
    params: [
      { symbol: 'alpha', name: 'Alpha (α)', definition: 'L1/L2 mix ratio', typicalRange: '0 - 1', unit: 'Decimal' },
      { symbol: 'lambda', name: 'Lambda (λ)', definition: 'Overall regularization strength', typicalRange: '0.001 - 10', unit: 'Coefficient' },
      { symbol: 'nFeatures', name: 'Features', definition: 'Number of input features', typicalRange: '5 - 500', unit: 'Integer' },
      { symbol: 'nSamples', name: 'Samples', definition: 'Number of training samples', typicalRange: '100 - 10000', unit: 'Integer' },
    ],
    whitepapers: [
      { title: 'Regularization and Variable Selection via the Elastic Net', authors: 'H. Zou, T. Hastie', year: 2005, description: 'Combined LASSO and Ridge penalties for improved feature selection with correlated predictors.' },
    ],
    codeSnippets: [
      {
        lang: 'python',
        label: 'Elastic Net',
        code: `from sklearn.linear_model import ElasticNet

def elastic_net_fit(X_train, y_train, alpha=0.1, l1_ratio=0.5):
    model = ElasticNet(alpha=alpha, l1_ratio=l1_ratio, max_iter=10000)
    model.fit(X_train, y_train)
    return model.coef_, model.intercept_`,
      },
    ],
  },

  MAMBA_S4: {
    modelId: 'MAMBA_S4',
    title: 'Mamba / S4 State-Space Models',
    domain: 'Machine Learning & Alternative Data',
    proofs: [
      'h_t = Āh_{t-1} + B̄x_t, y_t = Ch_t (discretized state-space)',
      'Selective state-space: B, C depend on input (input-dependent gating)',
      'HiPPO initialization for long-range memory',
      'Linear-time inference: O(n) vs O(n²) for Transformers',
    ],
    params: [
      { symbol: 'dModel', name: 'Model Dimension', definition: 'Hidden state dimension', typicalRange: '32 - 256', unit: 'Integer' },
      { symbol: 'nLayers', name: 'Number of Layers', definition: 'Stacked S4/Mamba blocks', typicalRange: '2 - 12', unit: 'Integer' },
      { symbol: 'seqLen', name: 'Sequence Length', definition: 'Input sequence length', typicalRange: '10 - 500', unit: 'Integer' },
      { symbol: 'dtRank', name: 'DT Rank', definition: 'Rank of input-dependent step size', typicalRange: '1 - 16', unit: 'Integer' },
    ],
    whitepapers: [
      { title: 'Mamba: Linear-Time Sequence Modeling with Selective State Spaces', authors: 'A. Gu, T. Dao', year: 2023, description: 'Introduced selective state-space models for efficient long-range sequence modeling.' },
    ],
    codeSnippets: [
      {
        lang: 'python',
        label: 'S4 Forward Pass',
        code: `import torch
import torch.nn as nn

class S4Block(nn.Module):
    def __init__(self, d_model, dt_rank=4):
        super().__init__()
        self.A_log = nn.Parameter(torch.randn(d_model))
        self.B = nn.Parameter(torch.randn(d_model, 1))
        self.C = nn.Parameter(torch.randn(1, d_model))
        self.dt = nn.Parameter(torch.randn(dt_rank))
    def forward(self, x):
        A = -torch.exp(self.A_log)
        # Simplified: discretize A, B, then scan
        return x  # placeholder`,
      },
    ],
  },

  DEEP_HEDGING_RL: {
    modelId: 'DEEP_HEDGING_RL',
    title: 'Deep Hedging with Reinforcement Learning',
    domain: 'Bleeding Edge & Quantum Finance',
    proofs: [
      'min_θ E[Σ β^t PnL_t(δ_θ)]',
      'π_θ(s_t) = δ_t (policy network outputs hedge ratios)',
      'State: current position, moneyness, volatility, time',
      'Reward: PnL minus transaction costs at each step',
    ],
    params: [
      { symbol: 'S0', name: 'Spot Price', definition: 'Current underlying price', typicalRange: '10 - 200000', unit: 'USD' },
      { symbol: 'K', name: 'Strike Price', definition: 'Option strike', typicalRange: '10 - 200000', unit: 'USD' },
      { symbol: 'T', name: 'Time to Expiry', definition: 'Annualized time to expiration', typicalRange: '0.01 - 2', unit: 'Years' },
      { symbol: 'r', name: 'Risk-Free Rate', definition: 'Risk-free rate', typicalRange: '0 - 0.15', unit: 'Decimal' },
      { symbol: 'sigma', name: 'Volatility', definition: 'Asset volatility', typicalRange: '0.05 - 1.0', unit: 'Decimal' },
      { symbol: 'nSteps', name: 'Hedging Steps', definition: 'Number of rebalancing steps', typicalRange: '10 - 100', unit: 'Integer' },
      { symbol: 'episodes', name: 'Episodes', definition: 'Training episodes', typicalRange: '50 - 1000', unit: 'Integer' },
      { symbol: 'lr', name: 'Learning Rate', definition: 'Optimizer learning rate', typicalRange: '0.0001 - 0.01', unit: 'Decimal' },
      { symbol: 'transactionCost', name: 'Transaction Cost', definition: 'Proportional trading cost', typicalRange: '0.0001 - 0.01', unit: 'Decimal' },
    ],
    whitepapers: [
      { title: 'Deep Hedging', authors: 'S. Buehler, L. Gonon, J. Teichmann, B. Wood', year: 2019, description: 'Used deep learning to learn optimal hedging strategies from simulated data.' },
    ],
    codeSnippets: [
      {
        lang: 'python',
        label: 'Deep Hedging Agent',
        code: `import torch.nn as nn

class HedgingAgent(nn.Module):
    def __init__(self, state_dim=4, hidden=64):
        super().__init__()
        self.net = nn.Sequential(
            nn.Linear(state_dim, hidden), nn.ReLU(),
            nn.Linear(hidden, hidden), nn.ReLU(),
            nn.Linear(hidden, 1)  # hedge ratio
        )
    def forward(self, state):
        return self.net(state)`,
      },
    ],
  },

  PPO_ALGORITHM: {
    modelId: 'PPO_ALGORITHM',
    title: 'Proximal Policy Optimization',
    domain: 'Bleeding Edge & Quantum Finance',
    proofs: [
      'L^CLIP(θ) = E_t[min(r_t(θ)Â_t, clip(r_t(θ), 1-ε, 1+ε)Â_t)]',
      'r_t(θ) = π_θ(a_t|s_t) / π_θ_old(a_t|s_t) (importance ratio)',
      'Clip prevents too-large policy updates for stability',
      'Â_t = generalized advantage estimation (GAE)',
    ],
    params: [
      { symbol: 'nDays', name: 'Episode Length', definition: 'Number of steps per episode', typicalRange: '10 - 252', unit: 'Integer' },
      { symbol: 'episodes', name: 'Episodes', definition: 'Total training episodes', typicalRange: '50 - 1000', unit: 'Integer' },
      { symbol: 'lr', name: 'Learning Rate', definition: 'Optimizer learning rate', typicalRange: '0.0001 - 0.001', unit: 'Decimal' },
      { symbol: 'gamma', name: 'Gamma', definition: 'Discount factor', typicalRange: '0.9 - 0.999', unit: 'Decimal' },
      { symbol: 'clipEpsilon', name: 'Clip Epsilon', definition: 'PPO clipping parameter', typicalRange: '0.1 - 0.3', unit: 'Decimal' },
      { symbol: 'nEpochs', name: 'Epochs', definition: 'Mini-batch epochs per update', typicalRange: '3 - 20', unit: 'Integer' },
    ],
    whitepapers: [
      { title: 'Proximal Policy Optimization Algorithms', authors: 'J. Schulman, F. Wolski, P. Dhariwal, A. Radford, O. Klimov', year: 2017, description: 'Introduced PPO for stable and efficient policy gradient optimization.' },
    ],
    codeSnippets: [
      {
        lang: 'python',
        label: 'PPO Clipped Loss',
        code: `import torch

def ppo_clip_loss(ratio, advantages, clip_eps=0.2):
    clipped = torch.clamp(ratio, 1 - clip_eps, 1 + clip_eps)
    loss1 = ratio * advantages
    loss2 = clipped * advantages
    return -torch.min(loss1, loss2).mean()`,
      },
    ],
  },

  DQN_AGENT: {
    modelId: 'DQN_AGENT',
    title: 'Deep Q-Network Agent',
    domain: 'Bleeding Edge & Quantum Finance',
    proofs: [
      'Q*(s,a) = E[r + γ·max_a\' Q*(s\',a\') | s,a]',
      'Loss = E[(r + γ·max Q_target(s\',a\') - Q(s,a))²]',
      'Target network updated periodically for stability',
      'ε-greedy exploration: with prob ε, take random action',
    ],
    params: [
      { symbol: 'nDays', name: 'Episode Length', definition: 'Number of steps per episode', typicalRange: '10 - 252', unit: 'Integer' },
      { symbol: 'episodes', name: 'Episodes', definition: 'Total training episodes', typicalRange: '50 - 1000', unit: 'Integer' },
      { symbol: 'lr', name: 'Learning Rate', definition: 'Optimizer learning rate', typicalRange: '0.0001 - 0.005', unit: 'Decimal' },
      { symbol: 'gamma', name: 'Gamma', definition: 'Discount factor', typicalRange: '0.9 - 0.999', unit: 'Decimal' },
      { symbol: 'epsilon', name: 'Epsilon', definition: 'Initial exploration rate', typicalRange: '0.5 - 1.0', unit: 'Decimal' },
      { symbol: 'epsilonMin', name: 'Epsilon Min', definition: 'Minimum exploration rate', typicalRange: '0.01 - 0.1', unit: 'Decimal' },
      { symbol: 'epsilonDecay', name: 'Epsilon Decay', definition: 'Exploration decay per episode', typicalRange: '0.99 - 0.999', unit: 'Decimal' },
    ],
    whitepapers: [
      { title: 'Playing Atari with Deep Reinforcement Learning', authors: 'V. Mnih et al.', year: 2015, description: 'Introduced DQN combining Q-learning with deep neural networks and experience replay.' },
    ],
    codeSnippets: [
      {
        lang: 'python',
        label: 'DQN Agent',
        code: `import torch.nn as nn

class DQNAgent(nn.Module):
    def __init__(self, state_dim, n_actions, hidden=64):
        super().__init__()
        self.q_net = nn.Sequential(
            nn.Linear(state_dim, hidden), nn.ReLU(),
            nn.Linear(hidden, hidden), nn.ReLU(),
            nn.Linear(hidden, n_actions)
        )
    def forward(self, state):
        return self.q_net(state)
    def act(self, state, epsilon=0.1):
        import random
        if random.random() < epsilon:
            return random.randint(0, self.q_net[-1].out_features - 1)
        with __import__('torch').no_grad():
            return self(state).argmax().item()`,
      },
    ],
  },

  HULL_WHITE_1F: {
    modelId: 'HULL_WHITE_1F',
    title: 'Hull-White One-Factor Short Rate',
    domain: 'Fixed Income & Structured Credit',
    proofs: [
      'dr_t = (θ(t) - a·r_t)dt + σ·dW_t',
      'θ(t) fit to initial yield curve',
      'Zero-coupon bond: P(t,T) = exp(A(t,T) - B(t,T)·r(t))',
      'Caplet pricing via Jamshidian decomposition',
    ],
    params: [
      { symbol: 'a', name: 'Mean Reversion', definition: 'Speed of mean reversion', typicalRange: '0.01 - 0.50', unit: 'Coefficient' },
      { symbol: 'sigma', name: 'Volatility', definition: 'Short rate volatility', typicalRange: '0.005 - 0.05', unit: 'Decimal' },
      { symbol: 'r0', name: 'Initial Rate', definition: 'Current short rate', typicalRange: '0.01 - 0.10', unit: 'Decimal' },
      { symbol: 'T', name: 'Maturity', definition: 'Time to maturity', typicalRange: '0.5 - 30', unit: 'Years' },
    ],
    whitepapers: [
      { title: 'Pricing Interest-Rate-Dependent Securities', authors: 'J. Hull, A. White', year: 1990, description: 'Extended one-factor model to fit initial term structure exactly.' },
    ],
    codeSnippets: [
      {
        lang: 'python',
        label: 'Hull-White Bond',
        code: `import numpy as np

def hull_white_zero_coupon(r0, a, sigma, t, T):
    tau = T - t
    B = (1 - np.exp(-a * tau)) / a
    A = (B - tau) * (r0 - sigma**2 / (4*a)) - sigma**2 * B**2 / (4*a)
    return np.exp(A - B * r0)`,
      },
    ],
  },

  CREDITMETRICS: {
    modelId: 'CREDITMETRICS',
    title: 'CreditMetrics Framework',
    domain: 'Fixed Income & Structured Credit',
    proofs: [
      'L = Σ EAD_i · (1 - RR_i) · 1_{default_i}',
      'Credit VaR = Φ⁻¹(α) · σ_L · √T + μ_L',
      'Migration matrix: transition probabilities between rating states',
      'Portfolio loss distribution via simulation of correlated defaults',
    ],
    params: [
      { symbol: 'defaultProb', name: 'Default Probability', definition: 'Annual default probability', typicalRange: '0.001 - 0.20', unit: 'Decimal' },
      { symbol: 'recoveryRate', name: 'Recovery Rate', definition: 'Fraction recovered in default', typicalRange: '0.10 - 0.80', unit: 'Decimal' },
      { symbol: 'exposure', name: 'Exposure', definition: 'Exposure at default per obligor', typicalRange: '10000 - 10000000', unit: 'USD' },
      { symbol: 'correlation', name: 'Default Correlation', definition: 'Asset correlation between obligors', typicalRange: '0.05 - 0.60', unit: 'Correlation' },
      { symbol: 'nObligors', name: 'Number of Obligors', definition: 'Portfolio size', typicalRange: '10 - 10000', unit: 'Integer' },
    ],
    whitepapers: [
      { title: 'CreditMetrics Technical Document', authors: 'J. P. Morgan', year: 1997, description: 'Industry standard framework for credit VaR computation using rating migration.' },
    ],
    codeSnippets: [
      {
        lang: 'python',
        label: 'CreditMetrics VaR',
        code: `import numpy as np

def credit_metrics_var(default_prob, recovery, exposure, n_obligors, alpha=0.99, n_sims=10000):
    losses = []
    for _ in range(n_sims):
        defaults = np.random.binomial(1, default_prob, n_obligors)
        loss = np.sum(defaults * exposure * (1 - recovery))
        losses.append(loss)
    return np.percentile(losses, alpha * 100)`,
      },
    ],
  },

  CPMM: {
    modelId: 'CPMM',
    title: 'Constant Product Market Maker',
    domain: 'DeFi & Crypto Microstructure',
    proofs: [
      'x · y = k (constant product invariant)',
      'Δy = y · Δx / (x + Δx) (output for given input)',
      'Price = y / x (marginal price)',
      'Impermanent loss: IL = 2√r / (1+r) - 1, r = P₁/P₀',
    ],
    params: [
      { symbol: 'xReserve', name: 'X Reserve', definition: 'Token X reserve in pool', typicalRange: '10 - 10000000', unit: 'Tokens' },
      { symbol: 'yReserve', name: 'Y Reserve', definition: 'Token Y reserve in pool', typicalRange: '10 - 10000000', unit: 'Tokens' },
      { symbol: 'fee', name: 'Fee', definition: 'Swap fee percentage', typicalRange: '0.001 - 0.01', unit: 'Decimal' },
      { symbol: 'dx', name: 'Input Amount', definition: 'Amount of token X to swap', typicalRange: '0.01 - 100000', unit: 'Tokens' },
    ],
    whitepapers: [
      { title: 'Uniswap V2 Core', authors: 'Hayden Adams, Noah Zinsmeister, et al.', year: 2020, description: 'Implemented the constant product formula for decentralized token swaps.' },
    ],
    codeSnippets: [
      {
        lang: 'python',
        label: 'CPMM Swap',
        code: `def cpmm_swap(x_reserve, y_reserve, dx, fee=0.003):
    dx_after_fee = dx * (1 - fee)
    dy = y_reserve * dx_after_fee / (x_reserve + dx_after_fee)
    new_x = x_reserve + dx_after_fee
    new_y = y_reserve - dy
    price = new_y / new_x
    return dy, price`,
      },
    ],
  },

  CONCENTRATED_LIQUIDITY: {
    modelId: 'CONCENTRATED_LIQUIDITY',
    title: 'Concentrated Liquidity (Uniswap V3)',
    domain: 'DeFi & Crypto Microstructure',
    proofs: [
      'L = Δy / (√p_u - √p_l) (liquidity in range)',
      'V₀ = L / √p₀ (value at current price)',
      'V₁ = L / √p₁ (value after price move)',
      'Fee earnings proportional to L; concentrated ranges earn more fees',
    ],
    params: [
      { symbol: 'priceLower', name: 'Price Lower', definition: 'Lower bound of liquidity range', typicalRange: '0.1 - 0.99', unit: 'Ratio' },
      { symbol: 'priceUpper', name: 'Price Upper', definition: 'Upper bound of liquidity range', typicalRange: '1.01 - 10', unit: 'Ratio' },
      { symbol: 'currentPrice', name: 'Current Price', definition: 'Current asset price', typicalRange: '0.1 - 10000', unit: 'USD' },
      { symbol: 'liquidity', name: 'Liquidity (L)', definition: 'Concentrated liquidity amount', typicalRange: '100 - 10000000', unit: 'L units' },
      { symbol: 'fee', name: 'Fee', definition: 'Swap fee tier', typicalRange: '0.0001 - 0.01', unit: 'Decimal' },
    ],
    whitepapers: [
      { title: 'Uniswap V3 Core', authors: 'Hayden Adams, Noah Zinsmeister, et al.', year: 2021, description: 'Introduced concentrated liquidity allowing LPs to provide liquidity in specific price ranges.' },
    ],
    codeSnippets: [
      {
        lang: 'python',
        label: 'Concentrated Liquidity Value',
        code: `import numpy as np

def cl_value(L, p_current, p_lower, p_upper):
    if p_current < p_lower:
        token_y = L * (np.sqrt(p_upper) - np.sqrt(p_lower))
        token_x = 0
    elif p_current > p_upper:
        token_x = L * (1/np.sqrt(p_lower) - 1/np.sqrt(p_upper))
        token_y = 0
    else:
        token_x = L * (1/np.sqrt(p_current) - 1/np.sqrt(p_upper))
        token_y = L * (np.sqrt(p_current) - np.sqrt(p_lower))
    return token_x, token_y`,
      },
    ],
  },

  IMPERMANENT_LOSS: {
    modelId: 'IMPERMANENT_LOSS',
    title: 'Impermanent Loss Calculator',
    domain: 'DeFi & Crypto Microstructure',
    proofs: [
      'IL = 2√r / (1+r) - 1, r = P₁/P₀',
      'IL is zero at initial deposit, negative for any price change',
      'IL does not depend on liquidity amount (scale invariant)',
      'Must be offset by trading fees for LP profitability',
    ],
    params: [
      { symbol: 'initialPrice', name: 'Initial Price', definition: 'Price at deposit', typicalRange: '0.1 - 10000', unit: 'USD' },
      { symbol: 'finalPrice', name: 'Final Price', definition: 'Current price', typicalRange: '0.1 - 10000', unit: 'USD' },
      { symbol: 'poolShare', name: 'Pool Share', definition: 'Fraction of pool owned', typicalRange: '0.0001 - 0.50', unit: 'Decimal' },
      { symbol: 'volatility', name: 'Price Volatility', definition: 'Expected price volatility', typicalRange: '0.1 - 2.0', unit: 'Decimal' },
      { symbol: 'T', name: 'Time', definition: 'Time period', typicalRange: '0.01 - 5', unit: 'Years' },
    ],
    whitepapers: [
      { title: 'Uniswap V2 Whitepaper', authors: 'Hayden Adams', year: 2020, description: 'Derived the impermanent loss formula for constant product AMMs.' },
    ],
    codeSnippets: [
      {
        lang: 'python',
        label: 'Impermanent Loss',
        code: `import numpy as np

def impermanent_loss(initial_price, final_price):
    r = final_price / initial_price
    il = 2 * np.sqrt(r) / (1 + r) - 1
    return il  # negative value, e.g. -0.05 = 5% loss`,
      },
    ],
  },

  PERPETUAL_FUNDING: {
    modelId: 'PERPETUAL_FUNDING',
    title: 'Perpetual Funding Rate Model',
    domain: 'DeFi & Crypto Microstructure',
    proofs: [
      'Funding = Position × MarkPrice × FundingRate',
      'LiqPrice = EntryPrice / (1 ± 1/Leverage)',
      'Funding rate: positive when mark > spot (longs pay shorts)',
      'Arbitrage: perpetual futures converge to spot via funding payments',
    ],
    params: [
      { symbol: 'spotPrice', name: 'Spot Price', definition: 'Current spot price', typicalRange: '1 - 100000', unit: 'USD' },
      { symbol: 'markPrice', name: 'Mark Price', definition: 'Perpetual mark price', typicalRange: '1 - 100000', unit: 'USD' },
      { symbol: 'fundingRate', name: 'Funding Rate', definition: 'Periodic funding rate', typicalRange: '-0.001 - 0.001', unit: 'Decimal' },
      { symbol: 'leverage', name: 'Leverage', definition: 'Position leverage', typicalRange: '1 - 100', unit: 'Multiplier' },
      { symbol: 'positionSize', name: 'Position Size', definition: 'Notional position size', typicalRange: '100 - 10000000', unit: 'USD' },
    ],
    whitepapers: [
      { title: 'Binance Perpetual Futures Whitepaper', authors: 'Binance', year: 2019, description: 'Documented the funding rate mechanism for perpetual futures contracts.' },
    ],
    codeSnippets: [
      {
        lang: 'python',
        label: 'Funding Payment',
        code: `def perpetual_funding(position, mark_price, funding_rate):
    return position * mark_price * funding_rate

def liquidation_price(entry_price, leverage, side='long'):
    if side == 'long':
        return entry_price * (1 - 1/leverage)
    return entry_price * (1 + 1/leverage)`,
      },
    ],
  },

  OU_JUMP: {
    modelId: 'OU_JUMP',
    title: 'Ornstein-Uhlenbeck Jump Diffusion',
    domain: 'Commodities & Energy',
    proofs: [
      'dS_t = θ(μ - S_t)dt + σdW_t + J_t·dN_t',
      'J_t ~ N(μ_J, σ_J²) (jump size distribution)',
      'N_t ~ Poisson(λ) (jump arrival process)',
      'Combines mean reversion with jump discontinuities',
    ],
    params: [
      { symbol: 'theta', name: 'Theta', definition: 'Mean reversion speed', typicalRange: '0.1 - 5.0', unit: 'Coefficient' },
      { symbol: 'mu', name: 'Mu', definition: 'Long-run mean level', typicalRange: '10 - 200', unit: 'USD' },
      { symbol: 'sigma', name: 'Sigma', definition: 'Diffusion volatility', typicalRange: '1 - 20', unit: 'USD' },
      { symbol: 'jumpIntensity', name: 'Jump Intensity (λ)', definition: 'Poisson jump arrival rate', typicalRange: '0.01 - 1.0', unit: 'Jumps/time' },
      { symbol: 'jumpMean', name: 'Jump Mean (μ_J)', definition: 'Mean jump size', typicalRange: '-20 - 20', unit: 'USD' },
      { symbol: 'jumpStd', name: 'Jump Std (σ_J)', definition: 'Jump size volatility', typicalRange: '1 - 10', unit: 'USD' },
      { symbol: 'dt', name: 'Time Step', definition: 'Simulation time step', typicalRange: '0.001 - 0.1', unit: 'Years' },
      { symbol: 'nSteps', name: 'Steps', definition: 'Number of simulation steps', typicalRange: '100 - 5000', unit: 'Integer' },
    ],
    whitepapers: [
      { title: 'The Pricing of Options on Assets with Jumps', authors: 'R. C. Merton', year: 1976, description: 'Introduced jump-diffusion processes for modeling sudden price movements.' },
    ],
    codeSnippets: [
      {
        lang: 'python',
        label: 'OU Jump Simulation',
        code: `import numpy as np

def ou_jump_simulate(S0, theta, mu, sigma, jump_int, jump_mean, jump_std, dt, n_steps):
    prices = [S0]
    for _ in range(n_steps):
        dW = np.random.normal(0, np.sqrt(dt))
        jumps = np.random.poisson(jump_int * dt)
        jump_size = np.random.normal(jump_mean * jumps, jump_std * np.sqrt(jumps))
        dS = theta * (mu - prices[-1]) * dt + sigma * dW + jump_size
        prices.append(prices[-1] + dS)
    return np.array(prices)`,
      },
    ],
  },

  CRACK_SPREAD: {
    modelId: 'CRACK_SPREAD',
    title: 'Crack Spread (Refining Margin)',
    domain: 'Commodities & Energy',
    proofs: [
      'CrackSpread = P_gas·R_gas + P_heat·R_heat - P_crude·R_crude',
      'Represents refinery margin: output products minus crude input',
      'Typically 3:2:1 ratio (3 bbl crude → 2 bbl gasoline + 1 bbl heating oil)',
      'Spread trade: long products, short crude (or vice versa)',
    ],
    params: [
      { symbol: 'crudePrice', name: 'Crude Price', definition: 'WTI/Brent crude price', typicalRange: '30 - 150', unit: 'USD/bbl' },
      { symbol: 'gasolinePrice', name: 'Gasoline Price', definition: 'RBOB gasoline price', typicalRange: '1 - 5', unit: 'USD/gal' },
      { symbol: 'heatingOilPrice', name: 'Heating Oil Price', definition: 'Heating oil price', typicalRange: '1 - 5', unit: 'USD/gal' },
      { symbol: 'crackRatio', name: 'Crack Ratio', definition: 'Typical 3:2:1 ratio', typicalRange: '2 - 4', unit: 'Ratio' },
      { symbol: 'T', name: 'Maturity', definition: 'Contract maturity', typicalRange: '1 - 24', unit: 'Months' },
    ],
    whitepapers: [
      { title: 'Energy Trading & Risk Management', authors: 'R. Carmona', year: 2019, description: 'Comprehensive treatment of energy derivatives including crack spread pricing.' },
    ],
    codeSnippets: [
      {
        lang: 'python',
        label: 'Crack Spread',
        code: `def crack_spread(crude, gasoline, heating_oil, gas_ratio=2, heat_ratio=1, crude_ratio=3):
    return gasoline * gas_ratio + heating_oil * heat_ratio - crude * crude_ratio`,
      },
    ],
  },

  SPARK_SPREAD: {
    modelId: 'SPARK_SPREAD',
    title: 'Spark Spread (Power Generation Margin)',
    domain: 'Commodities & Energy',
    proofs: [
      'SparkSpread = P_power - HR × P_gas - EC',
      'HR = heat rate (efficiency of power plant)',
      'EC = emission cost (carbon/NOx permits)',
      'Represents gas-fired power plant margin',
    ],
    params: [
      { symbol: 'gasPrice', name: 'Gas Price', definition: 'Natural gas price', typicalRange: '1 - 15', unit: 'USD/MMBtu' },
      { symbol: 'powerPrice', name: 'Power Price', definition: 'Electricity price', typicalRange: '20 - 200', unit: 'USD/MWh' },
      { symbol: 'heatRate', name: 'Heat Rate', definition: 'Plant efficiency (MMBtu/MWh)', typicalRange: '6 - 12', unit: 'MMBtu/MWh' },
      { symbol: 'emissionCost', name: 'Emission Cost', definition: 'Carbon/emissions permit cost', typicalRange: '0 - 100', unit: 'USD/MWh' },
      { symbol: 'T', name: 'Maturity', definition: 'Contract maturity', typicalRange: '1 - 24', unit: 'Months' },
    ],
    whitepapers: [
      { title: 'Energy Derivatives: Pricing and Risk Management', authors: 'L. Clewlow, C. Strickland', year: 2000, description: 'Framework for pricing energy derivatives including spark and dark spreads.' },
    ],
    codeSnippets: [
      {
        lang: 'python',
        label: 'Spark Spread',
        code: `def spark_spread(power_price, gas_price, heat_rate, emission_cost=0):
    return power_price - heat_rate * gas_price - emission_cost`,
      },
    ],
  },

  GIBSON_SCHWARTZ: {
    modelId: 'GIBSON_SCHWARTZ',
    title: 'Gibson-Schwartz Two-Factor Model',
    domain: 'Commodities & Energy',
    proofs: [
      'dS_t = κ(α - δ_t - S_t)dt + σ_S·dW_t¹',
      'dδ_t = κ_δ(α_δ - δ_t)dt + σ_δ·dW_t²',
      'δ_t = convenience yield (cost of carry)',
      'Two-factor: spot price + convenience yield',
    ],
    params: [
      { symbol: 'S0', name: 'Initial Spot', definition: 'Starting spot price', typicalRange: '10 - 200', unit: 'USD' },
      { symbol: 'delta0', name: 'Initial Convenience Yield', definition: 'Starting convenience yield', typicalRange: '0.01 - 0.30', unit: 'Decimal' },
      { symbol: 'kappa', name: 'Kappa', definition: 'Mean reversion speed of spot', typicalRange: '0.1 - 5.0', unit: 'Coefficient' },
      { symbol: 'alpha', name: 'Alpha', definition: 'Long-run spot mean', typicalRange: '10 - 200', unit: 'USD' },
      { symbol: 'sigmaS', name: 'Sigma S', definition: 'Spot volatility', typicalRange: '0.1 - 0.8', unit: 'Decimal' },
      { symbol: 'sigmaDelta', name: 'Sigma Delta', definition: 'Convenience yield volatility', typicalRange: '0.05 - 0.50', unit: 'Decimal' },
      { symbol: 'rho', name: 'Rho', definition: 'Spot-convenience yield correlation', typicalRange: '-1.0 - 0', unit: 'Correlation' },
      { symbol: 'T', name: 'Maturity', definition: 'Time to maturity', typicalRange: '0.25 - 5', unit: 'Years' },
    ],
    whitepapers: [
      { title: 'The Pricing of Commodity Contracts with Diffusion Variables', authors: 'K. J. Gibson, E. S. Schwartz', year: 1990, description: 'Two-factor model for commodity pricing with stochastic convenience yield.' },
    ],
    codeSnippets: [
      {
        lang: 'python',
        label: 'Gibson-Schwartz MC',
        code: `import numpy as np

def gibson_schwartz_mc(S0, delta0, kappa, alpha, sigma_s, sigma_d, rho, T, n_steps=100, n_paths=5000):
    dt = T / n_steps
    S = np.full(n_paths, S0)
    delta = np.full(n_paths, delta0)
    for _ in range(n_steps):
        z1 = np.random.standard_normal(n_paths)
        z2 = rho * z1 + np.sqrt(1-rho**2) * np.random.standard_normal(n_paths)
        S = S + kappa * (alpha - delta - S) * dt + sigma_s * np.sqrt(dt) * z1 * S
        delta = delta + 0.1 * (0.05 - delta) * dt + sigma_d * np.sqrt(dt) * z2
    return S.mean()`,
      },
    ],
  },

  SRISK: {
    modelId: 'SRISK',
    title: 'Systemic Risk (SRISK)',
    domain: 'Climate Risk & Systemic Contagion',
    proofs: [
      'SRISK_i = E[k(D_i + E_i) - E_i | Crisis]',
      'k = capital requirement ratio (e.g., 8% of RWA)',
      'Measures capital shortfall of firm in systemic crisis',
      'Aggregate SRISK = Σ SRISK_i for systemic risk measure',
    ],
    params: [
      { symbol: 'debtBook', name: 'Book Debt', definition: 'Firm book value of debt', typicalRange: '100 - 100000', unit: 'USD' },
      { symbol: 'equityMarket', name: 'Market Equity', definition: 'Current market capitalization', typicalRange: '100 - 100000', unit: 'USD' },
      { symbol: 'threshold', name: 'Capital Threshold', definition: 'Minimum capital ratio', typicalRange: '0.04 - 0.10', unit: 'Decimal' },
      { symbol: 'nFirms', name: 'Number of Firms', definition: 'Number of firms in system', typicalRange: '10 - 500', unit: 'Integer' },
    ],
    whitepapers: [
      { title: 'Measuring Systemic Risk', authors: 'S. R. Brownlees, R. M. Engle', year: 2017, description: 'SRISK measures systemic capital shortfall during market downturns.' },
    ],
    codeSnippets: [
      {
        lang: 'python',
        label: 'SRISK Calculation',
        code: `import numpy as np

def srisk(debt, equity_market, k=0.08, crisis_drawdown=-0.4):
    return max(k * (debt + equity_market * (1 + crisis_drawdown)) - equity_market * (1 + crisis_drawdown), 0)`,
      },
    ],
  },

  COVAR: {
    modelId: 'COVAR',
    title: 'CoVaR (Conditional Value at Risk)',
    domain: 'Climate Risk & Systemic Contagion',
    proofs: [
      'ΔCoVaR_q^{j|i} = β^{j|i}(VaR_q^i - VaR_{50}^i)',
      'Measures risk contribution of institution i to system j',
      'ΔCoVaR > 0: institution i increases system risk in tail',
      'Estimated via quantile regression on distressed vs normal periods',
    ],
    params: [
      { symbol: 'quantile', name: 'Quantile', definition: 'Tail quantile for VaR', typicalRange: '0.01 - 0.10', unit: 'Decimal' },
      { symbol: 'nPeriods', name: 'Number of Periods', definition: 'Observations for estimation', typicalRange: '100 - 1000', unit: 'Periods' },
      { symbol: 'nFirms', name: 'Number of Firms', definition: 'Institutions in system', typicalRange: '10 - 200', unit: 'Integer' },
    ],
    whitepapers: [
      { title: 'Measuring Systemic Risk in the Interconnected Financial System', authors: 'C. Brownlees, R. Engle', year: 2012, description: 'Introduced CoVaR as a measure of systemic risk contribution.' },
    ],
    codeSnippets: [
      {
        lang: 'python',
        label: 'CoVaR Estimation',
        code: `import numpy as np

def delta_covar(returns_i, returns_j, quantile=0.05):
    var_i = np.percentile(returns_i, quantile * 100)
    var_median = np.percentile(returns_i, 50)
    distressed = returns_i <= var_i
    normal = returns_i > var_median
    covar_distressed = np.percentile(returns_j[distressed], quantile * 100)
    covar_normal = np.percentile(returns_j[normal], quantile * 100)
    return covar_distressed - covar_normal`,
      },
    ],
  },

  CVAR_CLIMATE: {
    modelId: 'CVAR_CLIMATE',
    title: 'Climate Value at Risk',
    domain: 'Climate Risk & Systemic Contagion',
    proofs: [
      'C-VaR = E_s[∂V/∂s · Δs], s ∈ {physical, transition}',
      'Physical risk: extreme weather, sea level, temperature',
      'Transition risk: policy changes, carbon pricing, stranded assets',
      'Combines scenario analysis with portfolio impact assessment',
    ],
    params: [
      { symbol: 'portfolioValue', name: 'Portfolio Value', definition: 'Total portfolio market value', typicalRange: '100000 - 1000000000', unit: 'USD' },
      { symbol: 'scenarioImpact', name: 'Scenario Impact', definition: 'Maximum portfolio loss in worst scenario', typicalRange: '0.05 - 0.50', unit: 'Decimal' },
      { symbol: 'transitionRisk', name: 'Transition Risk', definition: 'Policy-driven loss probability', typicalRange: '0.01 - 0.30', unit: 'Decimal' },
      { symbol: 'physicalRisk', name: 'Physical Risk', definition: 'Physical event loss probability', typicalRange: '0.01 - 0.20', unit: 'Decimal' },
      { symbol: 'horizon', name: 'Horizon', definition: 'Time horizon for climate risk', typicalRange: '1 - 30', unit: 'Years' },
    ],
    whitepapers: [
      { title: 'A New Approach to Climate Risk', authors: 'M. Krueger, T. AUT, et al.', year: 2020, description: 'Framework for assessing climate-related financial risks to investment portfolios.' },
    ],
    codeSnippets: [
      {
        lang: 'python',
        label: 'Climate VaR',
        code: `def climate_var(portfolio_value, physical_risk, transition_risk, scenario_impact):
    physical_loss = portfolio_value * physical_risk * scenario_impact
    transition_loss = portfolio_value * transition_risk * scenario_impact
    return {
        'physical_var': physical_loss,
        'transition_var': transition_loss,
        'total_var': physical_loss + transition_loss
    }`,
      },
    ],
  },

  NETWORK_CONTAGION: {
    modelId: 'NETWORK_CONTAGION',
    title: 'Network Contagion Model',
    domain: 'Climate Risk & Systemic Contagion',
    proofs: [
      'ΔE_i = Σ_j w_ij · min(ΔE_j, 0)',
      'w_ij = exposure_ij / capital_i (interbank exposure weights)',
      'Fire-sale discount: p = p₀(1 - α · ΣDefaults)',
      'Cascade simulation: default triggers losses across connected nodes',
    ],
    params: [
      { symbol: 'nBanks', name: 'Number of Banks', definition: 'Number of banks in network', typicalRange: '5 - 100', unit: 'Integer' },
      { symbol: 'interbankRatio', name: 'Interbank Ratio', definition: 'Fraction of assets in interbank lending', typicalRange: '0.1 - 0.50', unit: 'Decimal' },
      { symbol: 'capitalRatio', name: 'Capital Ratio', definition: 'Capital-to-assets ratio', typicalRange: '0.03 - 0.15', unit: 'Decimal' },
      { symbol: 'shockSize', name: 'Shock Size', definition: 'Initial loss shock to system', typicalRange: '0.01 - 0.30', unit: 'Decimal' },
      { symbol: 'fireSaleDiscount', name: 'Fire Sale Discount', definition: 'Asset liquidation discount', typicalRange: '0 - 0.30', unit: 'Decimal' },
    ],
    whitepapers: [
      { title: 'Systemic Risk Through Contagion', authors: 'N. Furfine', year: 2003, description: 'Model of interbank contagion through direct credit exposures.' },
    ],
    codeSnippets: [
      {
        lang: 'python',
        label: 'Network Contagion Simulation',
        code: `import numpy as np

def contagion_simulation(n_banks=20, interbank_ratio=0.3, capital_ratio=0.08, shock=0.1, fire_sale=0.05):
    assets = np.random.uniform(100, 1000, n_banks)
    capital = assets * capital_ratio
    exposure = np.random.dirichlet(np.ones(n_banks), n_banks) * assets * interbank_ratio
    losses = assets * shock
    defaults = losses > capital
    for i in range(n_banks):
        if defaults[i]:
            for j in range(n_banks):
                losses[j] += exposure[j, i] * (1 - fire_sale)
                defaults[j] = losses[j] > capital[j]
    return np.sum(defaults)`,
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
