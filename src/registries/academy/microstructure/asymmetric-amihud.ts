// ============================================================================
// Academy dossier — ASYMMETRIC_AMIHUD
// ============================================================================
import type { AcademyDossier } from '../index';
import { DOMAIN_COLORS } from '../../../shared/types/newModels';

const dossier: AcademyDossier = {
  id: 'ASYMMETRIC_AMIHUD',
  name: 'Asymmetric Amihud Illiquidity Ratio',
  domain: 'Market Microstructure & Execution',
  domainColor: DOMAIN_COLORS['Market Microstructure & Execution'],
  theoreticalContext: `The Asymmetric Amihud extends the classic illiquidity ratio by decomposing price impact into buy-side and sell-side components, capturing directional asymmetry in market microstructure that the symmetric model ignores. The framework introduces volume skew parameter xi to split dollar volume into bullish and bearish components, computing separate illiquidity scores for positive and negative returns. A non-linear power-law elasticity with convexity multiplier kappa penalizes extreme illiquidity super-linearly, making the metric sensitive to tail-risk liquidity events. The model additionally incorporates inventory replenishment dynamics via a mean-reverting liquidity process, capturing the time dimension of microstructure recovery after consumption shocks. This extension is particularly valuable for understanding asymmetric information environments where buy-side and sell-side liquidity provision differ systematically, as observed in short-sale-constrained markets or during directional momentum regimes.`,
  baselineAssumptions: [
    'Buy-side and sell-side liquidity provision can be separated via the volume skew parameter xi',
    'The directional illiquidity scores I+ and I- are independently estimable from return-volume data',
    'The convexity parameter kappa provides a meaningful amplification of extreme illiquidity events',
    'The mean-reverting liquidity process captures realistic microstructure recovery dynamics',
    'The power-law elasticity exp(kappa*I) correctly penalizes non-linear liquidity risk'
  ],
  mathematicalFoundation: [
    'Volume decomposition: DV_i^+ = (1+xi)/2 * DV_i, DV_i^- = (1-xi)/2 * DV_i',
    'Directional illiquidity: I_i^+ = |R_i|/DV_i^+ for R_i > 0, I_i^- = |R_i|/DV_i^- for R_i < 0',
    'Asymmetry gap: Delta_I = |I_bar^+ - I_bar^-| — directional illiquidity differential',
    'Convexity score: I_convex = I_bar^+ * exp(kappa*I_bar^+) + I_bar^- * exp(kappa*I_bar^-)',
    'Liquidity replenishment: L_t = L_{t-1} + psi*(I_bar - L_{t-1}) + eta_t — mean-reverting process'
  ],
  implementationCode: `import numpy as np
from dataclasses import dataclass

@dataclass
class AsymAmihudParams:
    base_price: float = 100.0
    volatility: float = 0.02
    volume_skew: float = 0.0
    kappa: float = 1.0
    replenish_rate: float = 0.3
    num_steps: int = 100

def compute_asymmetric_amihud(params: AsymAmihudParams):
    np.random.seed(42)
    
    returns = np.random.normal(0, params.volatility, params.num_steps)
    dollar_volume = np.random.lognormal(mean=np.log(params.base_price * 1e6), sigma=0.3, size=params.num_steps)
    
    # Decompose by sign
    pos_mask = returns > 0
    neg_mask = returns < 0
    
    DV_pos = dollar_volume.copy()
    DV_neg = dollar_volume.copy()
    DV_pos[pos_mask] *= (1 + params.volume_skew) / 2
    DV_neg[pos_mask] *= (1 - params.volume_skew) / 2
    DV_pos[neg_mask] *= (1 - params.volume_skew) / 2
    DV_neg[neg_mask] *= (1 + params.volume_skew) / 2
    
    I_plus = np.abs(returns[pos_mask]) / (DV_pos[pos_mask] + 1e-10) if pos_mask.any() else np.array([0])
    I_minus = np.abs(returns[neg_mask]) / (DV_neg[neg_mask] + 1e-10) if neg_mask.any() else np.array([0])
    
    I_bar_plus = np.mean(I_plus)
    I_bar_minus = np.mean(I_minus)
    asymmetry_gap = abs(I_bar_plus - I_bar_minus)
    
    convexity = I_bar_plus * np.exp(params.kappa * I_bar_plus) + I_bar_minus * np.exp(params.kappa * I_bar_minus)
    
    half_life = -np.log(2) / np.log(1 - params.replenish_rate) if params.replenish_rate < 1 else float('inf')
    
    # Liquidity replenishment trace
    liquidity = [np.mean(I_plus) if I_bar_plus > I_bar_minus else I_bar_minus]
    for t in range(1, params.num_steps):
        target = (I_bar_plus + I_bar_minus) / 2
        shock = np.random.normal(0, 0.01)
        liquidity.append(liquidity[-1] + params.replenish_rate * (target - liquidity[-1]) + shock)
    
    skew_direction = 'BULLISH' if params.volume_skew > 0 else ('BEARISH' if params.volume_skew < 0 else 'NEUTRAL')
    
    return {
        'buy_side_illiquidity': I_bar_plus,
        'sell_side_illiquidity': I_bar_minus,
        'asymmetry_gap': asymmetry_gap,
        'convexity_score': convexity,
        'skew_direction': skew_direction,
        'half_life': half_life,
        'liquidity_trace': liquidity,
        'returns': returns.tolist(),
        'I_plus': I_plus.tolist(),
        'I_minus': I_minus.tolist(),
        'dollar_volume': dollar_volume.tolist()
    }`,
  inputOutputSpec: [
    { input: 'Volume skew xi (-1 to +1, buy/sell asymmetry)', output: 'Buy-side and sell-side illiquidity scores I+ and I-' },
    { input: 'Convexity multiplier kappa (non-linear penalty)', output: 'Asymmetry gap Delta_I = |I+ - I-| measuring directional toxicity' },
    { input: 'Replenishment rate psi (mean-reversion speed)', output: 'Convexity score I_convex with exponential penalty on extreme values' },
    { input: 'Volatility sigma (return std dev per interval)', output: 'Liquidity half-life and replenishment trace over simulation steps' },
    { input: 'Number of simulation steps N', output: 'Skew direction indicator and directional illiquidity time series' },
  ],
  failureModes: [
    { condition: 'Volume skew xi is miscalibrated (true asymmetry unknown)', consequence: 'Directional illiquidity scores are biased; asymmetry gap does not reflect true microstructure', mitigation: 'Estimate xi from realized tick data using Lee-Ready classification; allow time-varying xi via rolling regression' },
    { condition: 'Convexity kappa set too high (>5.0)', consequence: 'I_convex is dominated by single outlier days; metric loses cross-sectional comparability', mitigation: 'Cap kappa at 3.0; winsorize I_bar values before applying convexity transformation; report sensitivity to kappa choice' },
    { condition: 'Insufficient positive or negative return days for estimation', consequence: 'One directional score has high variance due to small sample; asymmetry gap is unreliable', mitigation: 'Require minimum 20 observations per direction; use Bayesian shrinkage toward cross-sectional mean for sparse estimates' },
  ],
};

export default dossier;
