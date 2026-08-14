// ============================================================================
// Academy dossier — VANNA_VOLGA
// ============================================================================
import type { AcademyDossier } from '../index';
import { DOMAIN_COLORS } from '../../../shared/types/newModels';

const dossier: AcademyDossier = {
  id: 'VANNA_VOLGA',
  name: 'Vanna-Volga Method',
  domain: 'Derivatives Pricing & Volatility',
  domainColor: DOMAIN_COLORS['Derivatives Pricing & Volatility'],
  theoreticalContext: `The Vanna-Volga method is a smile-adjusted option pricing technique that corrects the flat Black-Scholes price by hedging three main risks: delta (Δ), vanna (∂Δ/∂σ), and volga (∂²C/∂σ²). The correction is proportional to the cost of hedging these risks using three liquid benchmark options (typically the 25-delta put, ATM straddle, and 25-delta call). The method originated in FX options markets where the smile is pronounced and three benchmark quotes are standard. The key insight is that the smile-adjusted price equals the Black-Scholes price at ATM vol plus a linear combination of vanna and volga exposures, where the weights are determined by matching the market prices of the three benchmarks. This produces an analytically tractable smile interpolation that requires no calibration to a model — it directly uses the observable market prices.`,
  baselineAssumptions: [
    'Three liquid benchmark options (25Δ put, ATM, 25Δ call) accurately represent the smile',
    'The smile correction is linear in the vanna and volga exposures',
    'Vanna and Volga are computed from the flat-vol Black-Scholes Greeks',
    'The benchmark option prices are consistent (no arbitrage between the three)',
    'The method works best for vanilla European options near the benchmark strikes',
  ],
  mathematicalFoundation: [
    'C(K) = C_BS(K, σ_ATM) + Vanna(K)·x + Volga(K)·y',
    'Vanna = ∂Δ/∂σ = e^{-rT} φ(d₁) d₂/σ',
    'Volga = ∂²C/∂σ² = e^{-rT} S₀ φ(d₁) √T · d₁d₂/σ',
    '[x, y]ᵀ = (Vanna/Volga matrix at 25P, ATM, 25C)⁺ × [C_mkt - C_BS at benchmarks]',
  ],
  implementationCode: `
import numpy as np
from scipy.stats import norm

def black_scholes_greeks(S, K, T, r, sigma, option_type='call'):
    """Compute Black-Scholes price and Greeks including Vanna and Volga."""
    d1 = (np.log(S / K) + (r + 0.5 * sigma**2) * T) / (sigma * np.sqrt(T))
    d2 = d1 - sigma * np.sqrt(T)
    phi = norm.pdf(d1)
    Phi = norm.cdf(d1)
    disc = np.exp(-r * T)

    if option_type == 'call':
        price = S * Phi - K * disc * norm.cdf(d2)
        delta = Phi
    else:
        price = K * disc * norm.cdf(-d2) - S * norm.cdf(-d1)
        delta = Phi - 1

    vega = S * phi * np.sqrt(T)
    vanna = disc * phi * d2 / sigma
    volga = S * phi * np.sqrt(T) * d1 * d2 / sigma

    return {'price': price, 'delta': delta, 'vega': vega, 'vanna': vanna, 'volga': volga}

def vanna_volga_price(S, K, T, r, sigma_atm, skew, option_type='call'):
    """
    Vanna-Volga smile-adjusted option price.
    skew: controls the 25Δ call/put vol spread (negative = put vol > call vol)
    """
    # Generate benchmark strikes (25-delta put, ATM, 25-delta call)
    # Approximate 25-delta strikes
    F = S * np.exp(r * T)
    d1_atm = (np.log(F / F) + 0.5 * sigma_atm**2 * T) / (sigma_atm * np.sqrt(T))

    # 25-delta put and call approximate strikes
    K_put = F * np.exp(-0.25 * sigma_atm * np.sqrt(T))
    K_atm = F
    K_call = F * np.exp(0.25 * sigma_atm * np.sqrt(T))

    # Benchmark vols with skew
    vol_put = sigma_atm - skew * 0.25 * sigma_atm
    vol_atm = sigma_atm
    vol_call = sigma_atm + skew * 0.25 * sigma_atm

    # Benchmark Greeks
    g_put = black_scholes_greeks(S, K_put, T, r, vol_put, option_type)
    g_atm = black_scholes_greeks(S, K_atm, T, r, vol_atm, option_type)
    g_call = black_scholes_greeks(S, K_call, T, r, vol_call, option_type)

    # Benchmark Black-Scholes prices at ATM vol
    bs_put = black_scholes_greeks(S, K_put, T, r, sigma_atm, option_type)['price']
    bs_atm = black_scholes_greeks(S, K_atm, T, r, sigma_atm, option_type)['price']
    bs_call = black_scholes_greeks(S, K_call, T, r, sigma_atm, option_type)['price']

    # Market prices (using skew-adjusted vol)
    mkt_put = g_put['price']
    mkt_atm = g_atm['price']
    mkt_call = g_call['price']

    # Build matrix and solve for weights x, y
    V = np.array([
        [g_put['vanna'], g_put['volga']],
        [g_atm['vanna'], g_atm['volga']],
        [g_call['vanna'], g_call['volga']],
    ])
    b = np.array([
        mkt_put - bs_put,
        mkt_atm - bs_atm,
        mkt_call - bs_call,
    ])

    # Pseudo-inverse solution
    VtV = V.T @ V
    Vtb = V.T @ b
    try:
        xy = np.linalg.solve(VtV, Vtb)
    except np.linalg.LinAlgError:
        xy = np.linalg.lstsq(V, b, rcond=None)[0]

    # Apply correction to target strike
    g_target = black_scholes_greeks(S, K, T, r, sigma_atm, option_type)
    bs_target = g_target['price']
    corrected = bs_target + xy[0] * g_target['vanna'] + xy[1] * g_target['volga']

    return corrected, g_target['vanna'], g_target['volga'], xy

# Example
price, vanna, volga, weights = vanna_volga_price(100, 105, 1.0, 0.05, 0.20, -0.5)
print(f"Vanna-Volga Price: {price:.4f}")
print(f"Vanna: {vanna:.6f}, Volga: {volga:.6f}")
print(f"Weights x={weights[0]:.4f}, y={weights[1]:.4f}")
`,
  inputOutputSpec: [
    { input: 'skew (Skew Intensity) — Controls the 25Δ call/put vol spread, range [-2.0, 2.0]', output: 'Smile-Adjusted Price C(K) — Vanna-Volga corrected option price at the target strike' },
    { input: 'S (Spot Price) — Current underlying price, fixed context from model', output: 'Vanna Cost — Price adjustment from vanna (skew) hedging: Vanna(K) × x' },
    { input: 'K (Target Strike) — The strike to price with smile correction', output: 'Volga Cost — Price adjustment from volga (convexity) hedging: Volga(K) × y' },
    { input: 'σ_ATM (ATM Volatility) — At-the-money Black vol, base for flat-vol BS price', output: 'Correction Percentage — (C_corrected - C_BS) / C_BS showing smile impact' },
    { input: 'T, r — Time to maturity and risk-free rate for BS Greeks computation', output: 'Risk Decomposition — Δ, Γ, Vanna, Volga exposures at each strike' },
  ],
  failureModes: [
    { condition: 'Benchmark option vols are inconsistent (no arbitrage violation)', consequence: 'The pseudo-inverse produces negative or nonsensical correction weights', mitigation: 'Validate that vol_put ≥ vol_call for negative skew; enforce SVI-consistent benchmark vols' },
    { condition: 'Target strike K is far from all three benchmarks', consequence: 'Linear extrapolation of the smile correction becomes unreliable', mitigation: 'Limit Vanna-Volga to K within ±50% of ATM; use SABR or SVI for far-wing interpolation' },
    { condition: 'Very short maturity T < 1 week', consequence: 'Vanna and Volga blow up (both ∝ 1/σ), making corrections dominate the price', mitigation: 'Scale corrections by σ√T; switch to Bachelier normal model for very short expiries' },
    { condition: 'ATM vol σ_ATM approaches zero', consequence: 'Division by σ in Vanna and Volga formulas produces infinities', mitigation: 'Floor σ_ATM at 0.5% for computation; warn user that near-zero vol is unrealistic' },
  ],
};

export default dossier;
