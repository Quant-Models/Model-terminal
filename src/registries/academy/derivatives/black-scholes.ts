// ============================================================================
// Academy dossier — BLACK_SCHOLES
// ============================================================================
import type { AcademyDossier } from '../index';
import { DOMAIN_COLORS } from '../../../shared/types/newModels';

const dossier: AcademyDossier = {
  id: 'BLACK_SCHOLES',
  name: 'Black-Scholes-Merton (BSM)',
  domain: 'Derivatives Pricing & Volatility',
  domainColor: DOMAIN_COLORS['Derivatives Pricing & Volatility'],
  theoreticalContext: `The Black-Scholes-Merton (BSM) model, developed by Fischer Black, Myron Scholes (1973), and Robert Merton (1973), provides a closed-form analytical solution for European option pricing under a set of idealized assumptions. The model revolutionized financial markets by demonstrating that options could be perfectly hedged through continuous delta-hedging, leading to a no-arbitrage pricing PDE. The key insight is the transformation of the pricing problem via Ito's lemma and the construction of a risk-free portfolio consisting of the option and its underlying asset, which eliminates stochastic price risk. This yields the Black-Scholes PDE, which admits a closed-form solution for European calls and puts using the cumulative normal distribution function. The model's influence extends beyond options pricing to corporate finance (Merton's structural credit model), real options valuation, and the broader framework of derivatives market-making. While empirical violations — including the volatility smile, fat tails, and volatility clustering — limit its descriptive accuracy, BSM remains the indispensable benchmark and lingua franca of options markets worldwide.`,
  baselineAssumptions: [
    'The underlying asset price follows a geometric Brownian motion (GBM) with constant drift μ and constant volatility σ.',
    'Continuous-time trading is possible with no transaction costs, taxes, or bid-ask spreads impeding portfolio rebalancing.',
    'The risk-free interest rate r is known and constant over the option\'s life, with continuous compounding.',
    'Short selling of all assets (including the underlying and options) is permitted without restriction or cost.',
    'No arbitrage opportunities exist; financial markets are in equilibrium with frictionless capital mobility.',
    'The underlying asset pays no dividends during the option\'s life (later extended by Merton for continuous dividend yields).',
    'All securities are perfectly divisible, and markets are perfectly liquid with unlimited trading capacity at quoted prices.',
    'Option exercise occurs only at expiration (European-style); American-style early exercise requires separate treatment.',
  ],
  mathematicalFoundation: [
    'C(S,t) = SN(d_1) - Ke^{-r(T-t)}N(d_2)',
    'P(S,t) = Ke^{-r(T-t)}N(-d_2) - SN(-d_1)',
    'd_1 = \\frac{\\ln(S/K) + (r + \\sigma^2/2)(T-t)}{\\sigma\\sqrt{T-t}}',
    'd_2 = d_1 - \\sigma\\sqrt{T-t}',
    '\\frac{\\partial V}{\\partial t} + \\frac{1}{2}\\sigma^2 S^2 \\frac{\\partial^2 V}{\\partial S^2} + r S \\frac{\\partial V}{\\partial S} - rV = 0 \\quad \\text{(Black-Scholes PDE)}',
    '\\Delta_{\\text{call}} = N(d_1), \\quad \\Delta_{\\text{put}} = N(d_1) - 1',
    '\\Gamma = \\frac{N\'(d_1)}{S\\sigma\\sqrt{T-t}} \\quad \\text{(Gamma: same for call and put)}',
    '\\text{Vega} = S\\sqrt{T-t} N\'(d_1) \\quad \\text{(sensitivity to volatility, same for call and put)}',
  ],
  implementationCode: `import numpy as np
from scipy.stats import norm

def black_scholes_price(S: float, K: float, T: float, r: float, sigma: float,
                        option_type: str = "call", dividend_yield: float = 0.0) -> float:
    \"\"\"
    Black-Scholes-Merton European option price with optional continuous dividend.

    Parameters
    ----------
    S             : float — current spot price of underlying
    K             : float — strike price
    T             : float — time to expiration in years
    r             : float — risk-free interest rate (annualized, continuous)
    sigma         : float — annualized volatility of underlying returns
    option_type   : str   — "call" or "put"
    dividend_yield: float — continuous dividend yield (q)

    Returns
    -------
    float — option premium
    \"\"\"
    d1 = (np.log(S / K) + (r - dividend_yield + 0.5 * sigma ** 2) * T) / (sigma * np.sqrt(T))
    d2 = d1 - sigma * np.sqrt(T)

    if option_type == "call":
        price = S * np.exp(-dividend_yield * T) * norm.cdf(d1) - K * np.exp(-r * T) * norm.cdf(d2)
    else:
        price = K * np.exp(-r * T) * norm.cdf(-d2) - S * np.exp(-dividend_yield * T) * norm.cdf(-d1)
    return price

def black_scholes_greeks(S: float, K: float, T: float, r: float, sigma: float,
                         option_type: str = "call", dividend_yield: float = 0.0) -> dict:
    \"\"\"
    Compute all first-order and second-order Greeks for a European option.
    \"\"\"
    sqrt_T = np.sqrt(T)
    d1 = (np.log(S / K) + (r - dividend_yield + 0.5 * sigma ** 2) * T) / (sigma * sqrt_T)
    d2 = d1 - sigma * sqrt_T
    phi = norm.pdf(d1)

    if option_type == "call":
        delta = np.exp(-dividend_yield * T) * norm.cdf(d1)
        theta = (-S * phi * sigma * np.exp(-dividend_yield * T) / (2 * sqrt_T)
                 - r * K * np.exp(-r * T) * norm.cdf(d2)
                 + dividend_yield * S * np.exp(-dividend_yield * T) * norm.cdf(d1))
    else:
        delta = np.exp(-dividend_yield * T) * (norm.cdf(d1) - 1)
        theta = (-S * phi * sigma * np.exp(-dividend_yield * T) / (2 * sqrt_T)
                 + r * K * np.exp(-r * T) * norm.cdf(-d2)
                 - dividend_yield * S * np.exp(-dividend_yield * T) * norm.cdf(-d1))

    gamma = phi * np.exp(-dividend_yield * T) / (S * sigma * sqrt_T)
    vega = S * sqrt_T * phi * np.exp(-dividend_yield * T)
    rho_call = K * T * np.exp(-r * T) * norm.cdf(d2)
    rho_put = -K * T * np.exp(-r * T) * norm.cdf(-d2)

    return {"delta": delta, "gamma": gamma, "vega": vega / 100.0,
            "theta": theta / 365.0, "rho": (rho_call if option_type == "call" else rho_put) / 100.0,
            "d1": d1, "d2": d2}

def black_scholes_implied_vol(market_price: float, S: float, K: float, T: float, r: float,
                               option_type: str = "call", dividend_yield: float = 0.0,
                               initial_guess: float = 0.3, tol: float = 1e-8, max_iter: int = 100) -> float:
    \"\"\"
    Compute implied volatility via Newton-Raphson root-finding on the BSM pricing function.
    \"\"\"
    sigma = initial_guess
    for i in range(max_iter):
        d1 = (np.log(S / K) + (r - dividend_yield + 0.5 * sigma ** 2) * T) / (sigma * np.sqrt(T))
        if option_type == "call":
            price = S * np.exp(-dividend_yield * T) * norm.cdf(d1) - K * np.exp(-r * T) * norm.cdf(d1 - sigma * np.sqrt(T))
            vega = S * np.sqrt(T) * norm.pdf(d1) * np.exp(-dividend_yield * T)
        else:
            price = K * np.exp(-r * T) * norm.cdf(-d1 + sigma * np.sqrt(T)) - S * np.exp(-dividend_yield * T) * norm.cdf(-d1)
            vega = S * np.sqrt(T) * norm.pdf(d1) * np.exp(-dividend_yield * T)
        diff = price - market_price
        if abs(diff) < tol:
            return sigma
        sigma = sigma - diff / vega
        if sigma <= 0:
            sigma = initial_guess / 2.0
    raise ValueError("Implied volatility did not converge within max_iter iterations")`,
  inputOutputSpec: [
    { input: 'S — current spot price of underlying asset', output: 'option_price — fair value premium for the European option' },
    { input: 'K — option strike price', output: 'delta — first-order sensitivity of option price to underlying price' },
    { input: 'T — time to expiration in fractional years', output: 'gamma — second-order sensitivity (delta curvature)' },
    { input: 'r — continuously compounded risk-free rate', output: 'vega — sensitivity to a 1% change in implied volatility' },
    { input: 'sigma — annualized volatility of log-returns', output: 'theta — daily time decay (negative for long options)' },
    { input: 'option_type — "call" or "put"', output: 'rho — sensitivity to a 1% change in interest rates' },
    { input: 'market_price — observed option premium (for IV)', output: 'implied_volatility — volatility that equates model price to market price' },
  ],
  failureModes: [
    { condition: 'Near-zero time to expiration (T < 1 day)', consequence: 'Gamma and vega become numerically unstable; delta approaches a step function', mitigation: 'Floor T at a minimum of 0.005 (approximately 2 days); use asymptotic approximations for very short-dated options' },
    { condition: 'Deep out-of-the-money options (|log(S/K)| >> sigma*sqrt(T))', consequence: 'Vega approaches zero; Newton-Raphson implied volatility solver diverges', mitigation: 'Switch to bisection or Brent root-finding for IV; apply cutoff for options with vega below machine epsilon' },
    { condition: 'Zero or negative volatility input', consequence: 'Division by zero in d1/d2; price degenerates to intrinsic value', mitigation: 'Validate sigma > 0 before computation; floor at 0.001 (10 bps) as minimum volatility' },
    { condition: 'Extreme interest rate environments (>20%)', consequence: 'Exponential terms dominate; floating-point overflow in exp(rT) for long-dated options', mitigation: 'Use high-precision math in log-space; reformulate in terms of forward price F = S*exp((r-q)T)' },
    { condition: 'Dividend yield > risk-free rate (q > r)', consequence: 'Call prices may fall below intrinsic value; early exercise on American calls becomes rational', mitigation: 'Flag American-style early exercise boundary; add Merton\'s continuous dividend adjustment to put-call parity checks' },
    { condition: 'Discrete dividends (non-continuous)', consequence: 'Continuous dividend yield assumption introduces mispricing around ex-dividend dates', mitigation: 'Subtract present value of known discrete dividends from spot price before BSM evaluation; use Black\'s approximation for short-dated options' },
  ],
};

export default dossier;
