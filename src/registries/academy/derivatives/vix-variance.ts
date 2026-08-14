// ============================================================================
// Academy dossier — VIX_VARIANCE
// ============================================================================
import type { AcademyDossier } from '../index';
import { DOMAIN_COLORS } from '../../../shared/types/newModels';

const dossier: AcademyDossier = {
  id: 'VIX_VARIANCE',
  name: 'VIX Variance Swap',
  domain: 'Derivatives Pricing & Volatility',
  domainColor: DOMAIN_COLORS['Derivatives Pricing & Volatility'],
  theoreticalContext: `The VIX Variance model computes the model-free implied variance from a portfolio of out-of-the-money SPX options, replicating the payoff of a variance swap. The CBOE VIX index is derived from this variance replication formula, which weights OTM option prices by 1/K² across a range of strikes. The key insight is that a variance swap payoff can be replicated by a static portfolio of OTM options plus a dynamic position in the underlying, and the fair variance strike equals the annualised variance implied by this replicating portfolio. The model-free formula sums (2/T)(ΔK/K²)Q(K)e^{rT} over all strikes, where Q(K) is the mid-price of the OTM option at strike K. This eliminates model dependence — the fair variance is a direct market quantity independent of any specific pricing model.`,
  baselineAssumptions: [
    'The option market is liquid and continuous across strikes, with no gaps',
    'The replicating portfolio of OTM options perfectly synthesises the variance swap payoff',
    'Forward index level F is known and equals the ATM forward strike K₀',
    'Risk-free rate r is constant over the swap horizon T',
    'The option prices Q(K) used are mid-market bid-ask midpoints',
  ],
  mathematicalFoundation: [
    'σ² = (2/T) Σᵢ (ΔKᵢ/Kᵢ²) e^{rT} Q(Kᵢ) - (1/T)(F/K₀ - 1)²',
    'VIX = 100 × √(σ² × N₃₆₅/N₃₀)  where N₃₆₅=525600, N₃₀=43200 minutes',
    'Forward Variance: σ²₁,₂ = (σ²₂T₂ - σ²₁T₁) / (T₂ - T₁)',
    'ATM variance contribution: weighted by 1/K_ATM² from the nearest strike tier',
  ],
  implementationCode: `
import numpy as np

def vix_variance_swap(days_to_expiry, n_tiers, F, r, strikes_otm, prices_otm):
    """
    Compute the model-free implied variance and VIX level.
    strikes_otm: array of strike prices (must span OTM puts and calls)
    prices_otm: array of corresponding mid-option prices
    """
    T = days_to_expiry / 365.0
    K0 = F  # ATM forward strike
    sigma_sq = 0.0

    for i in range(len(strikes_otm)):
        if i == 0:
            dK = strikes_otm[1] - strikes_otm[0]
        elif i == len(strikes_otm) - 1:
            dK = strikes_otm[-1] - strikes_otm[-2]
        else:
            dK = (strikes_otm[i + 1] - strikes_otm[i - 1]) / 2.0

        K = strikes_otm[i]
        Q = prices_otm[i]
        sigma_sq += (2.0 / T) * (dK / K**2) * np.exp(r * T) * Q

    # ATM adjustment term
    sigma_sq -= (1.0 / T) * (F / K0 - 1.0)**2

    # VIX level (annualised)
    vix = 100.0 * np.sqrt(sigma_sq)
    return sigma_sq, vix

def generate_otm_options(F, T, r, base_vol, n_tiers, skew=-0.5):
    """Generate synthetic OTM option prices using Black-Scholes for demo purposes."""
    strikes = []
    prices = []
    delta_K = F * 0.05  # 5% strike spacing

    for i in range(-n_tiers, n_tiers + 1):
        K = F + i * delta_K
        if K <= 0:
            continue
        strikes.append(K)

        # Local vol smile
        vol_k = base_vol * np.exp(skew * (K - F) / F)
        d1 = (np.log(F / K) + 0.5 * vol_k**2 * T) / (vol_k * np.sqrt(T))
        d2 = d1 - vol_k * np.sqrt(T)

        from scipy.stats import norm
        if K < F:  # OTM put
            price = np.exp(-r * T) * (K * norm.cdf(-d2) - F * norm.cdf(-d1))
        else:  # OTM call
            price = np.exp(-r * T) * (F * norm.cdf(d1) - K * norm.cdf(d2))
        prices.append(price)

    return np.array(strikes), np.array(prices)

# Example
strikes, prices = generate_otm_options(100, 30/365, 0.05, 0.20, 5)
sigma_sq, vix = vix_variance_swap(30, 5, 100, 0.05, strikes, prices)
print(f"Implied Variance: {sigma_sq:.6f}, VIX Level: {vix:.2f}")
`,
  inputOutputSpec: [
    { input: 'T (Days to Expiry) — Days to option expiration, range [7, 180]', output: 'Implied Variance σ² — Model-free forward variance from option portfolio replication' },
    { input: 'n_Tiers (Number of Strike Tiers) — Strike intervals above/below ATM, range [3, 15]', output: 'VIX Level — 100 × σ annualised in vol points, the headline VIX index value' },
    { input: 'F (Forward Index Level) — SPX forward price, range [500, 10000]', output: 'ATM Variance Contribution — Percentage of total variance from nearest ATM strike' },
    { input: 'r (Risk-Free Rate) — Used in discounting, range [-0.05, 0.20]', output: 'Skew Adjustment — OTM put contribution to total variance (fear premium)' },
    { input: 'Option Prices Q(K_i) — Mid-market OTM option prices at each tier', output: 'Forward Variance Curve — Term structure of forward variances across maturities' },
  ],
  failureModes: [
    { condition: 'Insufficient strike liquidity far from ATM', consequence: 'The sum truncates early, underestimating true variance (wing bias)', mitigation: 'Extrapolate option prices using a parametric model (e.g., SVI) for unobservable strikes' },
    { condition: 'Days to expiry T < 7', consequence: 'Strike spacing ΔK becomes large relative to T, increasing discretisation error', mitigation: 'Increase n_tiers to compensate; use finer strike increments for near-term VIX' },
    { condition: 'Forward level F differs significantly from ATM strike', consequence: 'The (F/K₀-1)² adjustment term becomes large and volatile', mitigation: 'Choose K₀ closest to F; interpolate if exact F is not quoted' },
    { condition: 'Stale or stale option quotes at market close', consequence: 'Variance computation uses outdated prices, misrepresenting current fear', mitigation: 'Use real-time bid-ask midpoints; apply staleness filter removing quotes > 30s old' },
  ],
};

export default dossier;
