// ============================================================================
// Academy dossier — PRICE_IMPACT_AMIHUD
// ============================================================================
import type { AcademyDossier } from '../index';
import { DOMAIN_COLORS } from '../../../shared/types/newModels';

const dossier: AcademyDossier = {
  id: 'PRICE_IMPACT_AMIHUD',
  name: 'Amihud Illiquidity Ratio',
  domain: 'Market Microstructure & Execution',
  domainColor: DOMAIN_COLORS['Market Microstructure & Execution'],
  theoreticalContext: `The Amihud illiquidity ratio is the most widely used daily proxy for market (il)liquidity in empirical asset pricing, measuring the absolute price impact per dollar of trading volume. The ratio captures the fundamental relationship between trading activity and price movement, where illiquid assets exhibit larger price changes for a given volume of trades. The daily ratio I_d = |r_d| / (P_d * V_d) is computed over a sample window and averaged to produce a cross-sectionally comparable illiquidity score. Values are typically scaled by 10^6 for readability, with values above 1.0 indicating severe illiquidity and below 0.01 indicating deep liquidity. The ratio has been validated across multiple asset classes and market conditions, serving as a key explanatory variable in asset pricing models and as a liquidity risk factor in portfolio construction.`,
  baselineAssumptions: [
    'Daily returns are approximately proportional to dollar volume (linear impact model holds at daily frequency)',
    'The ratio of absolute return to dollar volume is stationary over the estimation window',
    'Trading volume is a reasonable proxy for the intensity of price discovery activity',
    'The absolute value of returns captures impact regardless of direction (symmetric model)',
    'A 252-day estimation window is sufficient to produce stable cross-sectional estimates'
  ],
  mathematicalFoundation: [
    'Daily illiquidity: I_d = |r_d| / (P_d * V_d) = |r_d| / DVol_d',
    'Annualized Amihud: Amihud = (1/D) * sum(I_d) for d = 1 to D',
    'Scaled score: Amihud_10^6 = Amihud * 10^6 for cross-asset comparability',
    'Liquidity inverse: Liquidity = 1 / Amihud — higher values indicate more liquid assets'
  ],
  implementationCode: `import numpy as np
from dataclasses import dataclass

@dataclass
class AmihudParams:
    days: int = 252
    volume: float = 1000000.0
    volatility: float = 0.02
    price_level: float = 100.0

def compute_amihud(params: AmihudParams):
    np.random.seed(42)
    
    prices = [params.price_level]
    for d in range(1, params.days):
        ret = np.random.normal(0, params.volatility)
        prices.append(prices[-1] * (1 + ret))
    prices = np.array(prices)
    
    returns = np.diff(prices) / prices[:-1]
    daily_volume = np.random.lognormal(
        mean=np.log(params.volume), sigma=0.3, size=params.days - 1
    )
    dollar_volume = prices[1:] * daily_volume
    
    daily_illiquidity = np.abs(returns) / dollar_volume
    amihud_raw = np.mean(daily_illiquidity)
    amihud_scaled = amihud_raw * 1e6
    
    if amihud_scaled > 1.0:
        category = 'Illiquid'
    elif amihud_scaled > 0.1:
        category = 'Moderate'
    else:
        category = 'Deep'
    
    rolling_21 = np.convolve(daily_illiquidity, np.ones(21)/21, mode='valid')
    
    return {
        'amihud_raw': amihud_raw,
        'amihud_scaled': amihud_scaled,
        'liquidity_score': 1.0 / amihud_raw,
        'category': category,
        'mean_daily_return': np.mean(returns),
        'daily_illiquidity': daily_illiquidity.tolist(),
        'rolling_21d': rolling_21.tolist(),
        'prices': prices.tolist(),
        'returns': returns.tolist(),
        'dollar_volume': dollar_volume.tolist()
    }`,
  inputOutputSpec: [
    { input: 'Number of trading days D (estimation window)', output: 'Amihud ratio (raw and scaled by 10^6)' },
    { input: 'Average daily share volume V', output: 'Liquidity category (Deep / Moderate / Illiquid)' },
    { input: 'Daily volatility sigma (return standard deviation)', output: 'Daily illiquidity time series I_d' },
    { input: 'Price level P_0 (starting price anchor)', output: 'Liquidity score (inverse of Amihud) and mean daily return' },
  ],
  failureModes: [
    { condition: 'Zero-volume days present in estimation window', consequence: 'Division by zero in I_d computation; the ratio becomes undefined or infinite', mitigation: 'Filter out zero-volume days before averaging; use pseudo-volume floor of minimum 1 share for affected days' },
    { condition: 'Extreme outlier days dominate the average', consequence: 'Single large-move day inflates Amihud, misrepresenting typical liquidity conditions', mitigation: 'Winsorize daily I_d values at 99th percentile before averaging; report both trimmed and untrimmed estimates' },
    { condition: 'Estimation window too short (<60 days)', consequence: 'Amihud estimate has high variance and is not statistically reliable for cross-sectional comparison', mitigation: 'Require minimum 60 trading days for valid estimate; report confidence intervals using bootstrap resampling' },
  ],
};

export default dossier;
