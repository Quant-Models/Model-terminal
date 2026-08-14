// ============================================================================
// Academy dossier — SABR
// ============================================================================
import type { AcademyDossier } from '../index';
import { DOMAIN_COLORS } from '../../../shared/types/newModels';

const dossier: AcademyDossier = {
  id: 'SABR',
  name: 'SABR Model',
  domain: 'Derivatives Pricing & Volatility',
  domainColor: DOMAIN_COLORS['Derivatives Pricing & Volatility'],
  theoreticalContext: `The SABR (Stochastic Alpha, Beta, Rho) model is a two-factor stochastic volatility model used primarily for interest rate derivatives and for parameterising the volatility smile. It assumes the forward F follows a CEV-type process dF = σ_t F^β dW¹ while the instantaneous vol σ follows a geometric Brownian motion dσ = α σ dW², with correlation ρ between the two driving Brownian motions. The parameter β interpolates between normal (β=0) and lognormal (β=1) dynamics. The key advantage of SABR is the Hagan et al. (2002) closed-form approximation for Black implied volatility as a function of strike, which avoids costly numerical integration. This makes SABR the de facto standard for smile interpolation in rates derivatives, where traders quote implied vols at benchmark strikes and the model fills in the rest of the smile surface.`,
  baselineAssumptions: [
    'Forward price F follows a CEV process: dF = σ_t F^β dW¹',
    'Volatility σ follows a geometric Brownian motion: dσ = α σ dW²',
    'The exponent β ∈ [0,1] controls the backbone shape (normal to lognormal)',
    'Brownian motions W¹ and W² have constant instantaneous correlation ρ',
    'Risk-neutral drift is absorbed into the forward measure; no separate drift term needed',
  ],
  mathematicalFoundation: [
    'dF_t = σ_t F_t^β dW¹_t,  dσ_t = α σ_t dW²_t,  dW¹_t · dW²_t = ρ dt',
    'z = (α/σ)(FK)^((1-β)/2) ln(F/K)',
    'χ(z) = ln[(√(1-2ρz+z²) + z - ρ) / (1-ρ)]',
    'σ_imp(K) = α / [(FK)^((1-β)/2) (1 + (1-β)²/24 ln²(F/K))] × z/χ(z)',
  ],
  implementationCode: `
import numpy as np
from scipy.stats import norm

def sabr_implied_vol(F, K, T, alpha, beta, nu, rho):
    """Hagan et al. (2002) closed-form SABR implied volatility approximation."""
    if abs(F - K) < 1e-12:
        # ATM special case
        Fm = (F + K) / 2.0
        num1 = alpha / Fm**(1 - beta)
        den1 = 1.0 + ((1 - beta)**2 / 24.0) * alpha**2 / Fm**(2*(1-beta)) \
               + ((2 - 3*beta**2) / 24.0) * nu**2 * T
        sigma_mid = num1 / den1 * (1 + ((1-beta)**2/240)*np.log(F/K)**2 + (nu**2/240)*T)
        return sigma_mid

    lnFK = np.log(F / K)
    FK_mid = F * K
    zeta = (alpha / nu) * FK_mid**((1 - beta) / 2.0) * lnFK
    x_zeta = np.log((np.sqrt(1 - 2*rho*zeta + zeta**2) + zeta - rho) / (1 - rho))

    if abs(x_zeta) < 1e-12:
        zchi = 1.0
    else:
        zchi = zeta / x_zeta

    Fm = (F + K) / 2.0
    term1 = alpha / (Fm**(1 - beta))
    term2 = 1.0 + ((1 - beta)**2 / 24.0) * lnFK**2 \
            + ((2 - 3*beta**2) / 24.0) * (alpha / Fm**(1-beta))**2 * T

    sigma_imp = term1 * zchi / term2
    return sigma_imp

def black76_price(F, K, T, sigma, r, option_type='call'):
    """Black-76 formula for options on forwards."""
    d1 = (np.log(F / K) + 0.5 * sigma**2 * T) / (sigma * np.sqrt(T))
    d2 = d1 - sigma * np.sqrt(T)
    disc = np.exp(-r * T)
    if option_type == 'call':
        return disc * (F * norm.cdf(d1) - K * norm.cdf(d2))
    return disc * (K * norm.cdf(-d2) - F * norm.cdf(-d1))

def sabr_smile(F, T, alpha, beta, nu, rho, n_strikes=61, k_min=50, k_max=150):
    """Generate the full SABR implied vol smile across strikes."""
    strikes = np.linspace(k_min, k_max, n_strikes)
    vols = np.array([sabr_implied_vol(F, K, T, alpha, beta, nu, rho) for K in strikes])
    return strikes, vols

# Example
strikes, vols = sabr_smile(100, 1.0, 0.25, 0.5, 0.3, -0.3)
price = black76_price(100, 100, 1.0, sabr_implied_vol(100, 100, 1.0, 0.25, 0.5, 0.3, -0.3), 0.05)
print(f"ATM SABR Vol: {vols[30]:.4f}, ATM Price: {price:.4f}")
`,
  inputOutputSpec: [
    { input: 'F (Forward Rate) — Forward price of the underlying, range [0.01, 10000]', output: 'Implied Volatility σ_imp(K) — Black vol for any strike via Hagan approximation' },
    { input: 'α (Alpha/Vol Level) — Initial volatility of the forward, range [0.001, 2.0]', output: 'ATM Vol — At-the-forward implied volatility at K=F' },
    { input: 'β (Beta/Shape) — CEV exponent controlling normal-to-lognormal shape, range [0.0, 1.0]', output: 'Skew — First derivative ∂σ/∂lnK at ATM, measuring smile slope' },
    { input: 'ν (Nu/Vol of Vol) — Volatility of the volatility process, range [0.0, 2.0]', output: 'Butterfly — Second derivative ∂²σ/∂(lnK)², measuring smile convexity' },
    { input: 'ρ (Correlation) — Spot-vol correlation parameter, range [-1.0, 1.0]', output: 'Option Price — Black-76 price using SABR implied vol at each strike' },
    { input: 'T (Time to Maturity) — Time in years, range [0.01, 10]', output: 'Full Smile Curve — 61-point implied vol smile across the strike range' },
  ],
  failureModes: [
    { condition: 'νT (nu-T product) very large (> 5)', consequence: 'Hagan approximation accuracy degrades significantly, producing negative vols', mitigation: 'Apply the floor max(σ_imp, 1e-6) and warn user; consider Monte Carlo for extreme params' },
    { condition: 'β close to 0 with extreme strikes', consequence: 'Normal model limit produces poor approximation near zero rates', mitigation: 'Switch to normal SABR (Bachelier) pricing for β < 0.05' },
    { condition: 'ρ close to ±1 with small ν', consequence: 'χ(z) denominator approaches zero causing numerical blow-up', mitigation: 'Add Taylor expansion limit for |z| < 1e-8: z/χ(z) → 1' },
    { condition: 'Very short maturity T < 1 day', consequence: 'Implied vol smile becomes extremely sharp, approximation breaks down', mitigation: 'For T < 1/365, use direct SDE simulation or flat vol fallback' },
  ],
};

export default dossier;
