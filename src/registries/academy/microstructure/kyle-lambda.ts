// ============================================================================
// Academy dossier — KYLE_LAMBDA
// ============================================================================
import type { AcademyDossier } from '../index';
import { DOMAIN_COLORS } from '../../../shared/types/newModels';

const dossier: AcademyDossier = {
  id: 'KYLE_LAMBDA',
  name: "Kyle's Lambda Price Impact Model",
  domain: 'Market Microstructure & Execution',
  domainColor: DOMAIN_COLORS['Market Microstructure & Execution'],
  theoreticalContext: `Kyle's Lambda model is a foundational structural framework that quantifies permanent price impact and measures market illiquidity arising from asymmetric information in a single-period strategic trading game. The model considers an informed trader who observes the asset's true liquidation value and optimally trades to maximize profit while camouflage trading noise from uninformed participants provides cover. The competitive market maker, unable to distinguish informed from noise flow, sets prices as a linear function of net order flow, with the slope lambda capturing the price impact per unit of order imbalance. The closed-form Nash equilibrium yields lambda = sigma_v / (2*sigma_u), establishing that illiquidity is proportional to informational asymmetry and inversely proportional to noise trading intensity. Market depth is defined as the reciprocal of lambda, representing the order flow required to move price by one unit. The model elegantly demonstrates how noise trading benefits informed traders by providing camouflage while simultaneously making price discovery less efficient through information leakage.`,
  baselineAssumptions: [
    'The informed trader observes the true liquidation value v with perfect accuracy',
    'Noise trading volume u is normally distributed with zero mean and variance sigma_u^2',
    'Market makers are risk-neutral and operate under perfect competition',
    'The pricing rule is linear: P(y) = p_0 + lambda * y where y = x + u is aggregate order flow',
    'All parameters (sigma_v, sigma_u) are known to all participants (common knowledge)'
  ],
  mathematicalFoundation: [
    'Nash equilibrium: lambda = sigma_v / (2 * sigma_u) — closed-form price impact coefficient',
    'Informed aggressiveness: beta = sigma_u / sigma_v, optimal order x = beta * (v - p_0)',
    'Market depth: Depth = 1/lambda = 2 * sigma_u / sigma_v — order flow per unit price change',
    'Information leakage: Leakage = sigma_v^2 / (sigma_v^2 + 4*sigma_u^2) — fraction of private info revealed',
    'Pricing rule: P(y) = E[v|y] = p_0 + lambda * y, where y = x + u is observed aggregate flow'
  ],
  implementationCode: `import numpy as np
from dataclasses import dataclass

@dataclass
class KyleParams:
    fundamental_uncertainty: float = 0.25
    noise_trading_intensity: float = 500.0
    prior_mid_price: float = 100.0
    simulated_imbalance: float = 1000.0
    num_trials: int = 80

def compute_kyle(params: KyleParams):
    sigma_v = params.fundamental_uncertainty
    sigma_u = params.noise_trading_intensity
    p0 = params.prior_mid_price
    
    lam = sigma_v / (2 * sigma_u)
    beta = sigma_u / sigma_v
    depth = 1.0 / lam
    leakage = sigma_v**2 / (sigma_v**2 + 4 * sigma_u**2)
    impact = lam * params.simulated_imbalance
    
    np.random.seed(42)
    v_samples = np.random.normal(p0, sigma_v, params.num_trials)
    u_samples = np.random.normal(0, sigma_u, params.num_trials)
    x_samples = beta * (v_samples - p0)
    y_samples = x_samples + u_samples
    p_samples = p0 + lam * y_samples
    
    # Impact curve
    y_range = np.linspace(-3*sigma_u, 3*sigma_u, 61)
    impact_curve = p0 + lam * y_range
    
    return {
        'lambda': lam,
        'beta': beta,
        'depth': depth,
        'leakage': leakage,
        'impact': impact,
        'informed_order': beta * (p0 + sigma_v - p0),
        'v_samples': v_samples.tolist(),
        'u_samples': u_samples.tolist(),
        'x_samples': x_samples.tolist(),
        'y_samples': y_samples.tolist(),
        'p_samples': p_samples.tolist(),
        'impact_curve_x': y_range.tolist(),
        'impact_curve_y': impact_curve.tolist(),
        'regime': 'GREEN' if lam < 0.001 else ('AMBER' if lam <= 0.01 else 'RED')
    }`,
  inputOutputSpec: [
    { input: 'Fundamental uncertainty sigma_v (asset value std dev)', output: "Kyle's Lambda (lambda = sigma_v / 2*sigma_u) — permanent price impact" },
    { input: 'Noise trading intensity sigma_u (background volume variance)', output: 'Market depth (1/lambda) — order flow per unit price change' },
    { input: 'Prior mid-price p_0 (fair value anchor)', output: 'Price impact line slope and Monte Carlo realized price distribution' },
    { input: 'Simulated order imbalance y (net buy-sell volume)', output: 'Information leakage rate and informed aggressiveness coefficient beta' },
  ],
  failureModes: [
    { condition: 'Assumption of linear pricing rule violated in practice', consequence: 'Impact estimates deviate from observed market impact for large orders where nonlinearity dominates', mitigation: 'Use nonlinear extensions (e.g., power-law lambda) for orders exceeding 5% of daily volume; calibrate to realized market impact data' },
    { condition: 'Noise trading intensity sigma_u is time-varying', consequence: 'Lambda becomes non-stationary, making the static model unreliable during intraday volume patterns', mitigation: 'Estimate sigma_u using rolling 30-minute windows; implement regime-switching between high/low noise volume states' },
    { condition: 'Multiple informed traders with correlated signals', consequence: 'Single-informed-trader equilibrium underestimates total adverse selection and overestimates depth', mitigation: 'Extend to multi-agent informed trading model; use empirical PIN estimates to adjust lambda for observed informed activity levels' },
  ],
};

export default dossier;
