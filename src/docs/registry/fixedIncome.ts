// ============================================================================
// fixedIncome — Model documentation registry (domain slice)
// ============================================================================
import type { ModelDoc } from './index';

export const FIXED_INCOME_DOCS: Record<string, ModelDoc> = {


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
};
