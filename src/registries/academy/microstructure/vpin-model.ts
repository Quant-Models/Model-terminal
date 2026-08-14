// ============================================================================
// Academy dossier — VPIN_MODEL
// ============================================================================
import type { AcademyDossier } from '../index';
import { DOMAIN_COLORS } from '../../../shared/types/newModels';

const dossier: AcademyDossier = {
  id: 'VPIN_MODEL',
  name: 'Volume-Synchronized PIN (VPIN)',
  domain: 'Market Microstructure & Execution',
  domainColor: DOMAIN_COLORS['Market Microstructure & Execution'],
  theoreticalContext: `Volume-Synchronized PIN (VPIN) adapts the PIN framework to volume time instead of calendar time, enabling real-time monitoring of order flow toxicity without requiring trade-by-trade classification. The model groups trades into equal-volume buckets and measures the fraction of volume that is order-imbalanced — the proportion of volume where buy and sell volumes differ, serving as a proxy for toxic informed flow. The standardized toxicity z-score detects regime shifts by comparing current VPIN against its historical mean and standard deviation, with values exceeding 2 indicating statistically significant flow toxicity. VPIN's key advantage over traditional PIN is its ability to operate in real-time with volume-bucketed data, making it suitable for high-frequency monitoring of market stress. The model gained prominence after being identified as an early warning signal for the 2010 Flash Crash.`,
  baselineAssumptions: [
    'Volume buckets of equal size provide a time-consistent basis for toxicity measurement',
    'The buy-sell classification can be approximated by volume imbalance within each bucket',
    'The VPIN distribution is approximately stationary over the warm-up period for z-score calibration',
    'Informed trading manifests as systematic volume imbalance within volume buckets',
    'A rolling window of 50 buckets is sufficient to capture recent toxicity dynamics'
  ],
  mathematicalFoundation: [
    'VPIN_tau = sum_{k=tau-n+1}^{tau} |V_k^B - V_k^S| / (n * V_bucket) — fraction of imbalanced volume',
    'Z_tau = (VPIN_tau - mu_VPIN) / sigma_VPIN — standardized toxicity deviation',
    'Volume bucketing: sum(v_i in bucket tau) approx V_bucket using tick-rule classification',
    'Toxicity threshold: |Z| > 2 indicates statistically significant flow toxicity event'
  ],
  implementationCode: `import numpy as np
from dataclasses import dataclass

@dataclass
class VPINParams:
    bucket_size: int = 5000
    window_length: int = 50
    total_buckets: int = 100
    volatility: float = 0.002
    base_volume: float = 200.0
    shock_intensity: float = 0.0

def compute_vpin(params: VPINParams):
    np.random.seed(42)
    
    buy_volumes, sell_volumes = [], []
    for tau in range(params.total_buckets):
        n_trades = int(np.random.poisson(params.base_volume))
        
        if params.shock_intensity > 0 and np.random.random() < 0.1:
            shock_sign = np.random.choice([-1, 1])
            n_trades = int(n_trades * (1 + params.shock_intensity))
        else:
            shock_sign = 0
        
        v_bucket = 0
        v_b, v_s = 0, 0
        while v_bucket < params.bucket_size and n_trades > 0:
            trade_size = np.random.exponential(50)
            if shock_sign != 0 and np.random.random() < 0.7:
                if shock_sign > 0:
                    v_b += trade_size
                else:
                    v_s += trade_size
            else:
                if np.random.random() < 0.5:
                    v_b += trade_size
                else:
                    v_s += trade_size
            v_bucket += trade_size
            n_trades -= 1
        
        buy_volumes.append(v_b)
        sell_volumes.append(v_s)
    
    buy_volumes = np.array(buy_volumes)
    sell_volumes = np.array(sell_volumes)
    imbalances = np.abs(buy_volumes - sell_volumes)
    
    vpin_series = []
    for tau in range(params.window_length, params.total_buckets):
        window = imbalances[tau - params.window_length:tau]
        vpin = np.mean(window) / params.bucket_size
        vpin_series.append(vpin)
    
    vpin_series = np.array(vpin_series)
    
    if len(vpin_series) > 10:
        mu_vpin = np.mean(vpin_series[:20])
        sigma_vpin = np.std(vpin_series[:20]) + 1e-10
        z_scores = (vpin_series - mu_vpin) / sigma_vpin
    else:
        z_scores = np.zeros_like(vpin_series)
        mu_vpin, sigma_vpin = 0.5, 0.1
    
    current_vpin = vpin_series[-1] if len(vpin_series) > 0 else 0
    current_z = z_scores[-1] if len(z_scores) > 0 else 0
    
    if current_z > 2:
        category = 'EXTREME'
    elif current_z > 1:
        category = 'HIGH'
    elif current_z > 0:
        category = 'MODERATE'
    else:
        category = 'LOW'
    
    direction_skew = np.sum(buy_volumes - sell_volumes) / (np.sum(buy_volumes + sell_volumes) + 1e-10)
    
    return {
        'current_vpin': current_vpin,
        'current_z': current_z,
        'mean_vpin': np.mean(vpin_series) if len(vpin_series) > 0 else 0,
        'category': category,
        'direction_skew': direction_skew,
        'vpin_series': vpin_series.tolist(),
        'z_scores': z_scores.tolist(),
        'imbalances': imbalances.tolist(),
        'buy_volumes': buy_volumes.tolist(),
        'sell_volumes': sell_volumes.tolist()
    }`,
  inputOutputSpec: [
    { input: 'Bucket size V_bucket (shares per volume bucket)', output: 'Current VPIN value (fraction of imbalanced volume)' },
    { input: 'Window length n (rolling window of buckets)', output: 'Toxicity z-score and category (LOW/MODERATE/HIGH/EXTREME)' },
    { input: 'Volatility sigma (tick-level price std dev)', output: 'VPIN time series across all buckets' },
    { input: 'Shock intensity S (informed flow burst magnitude)', output: 'Buy-sell imbalance ratio and directional skew' },
  ],
  failureModes: [
    { condition: 'Volume bucket size too small (<1000 shares)', consequence: 'Individual buckets contain too few trades for reliable buy-sell classification; VPIN is noisy', mitigation: 'Set minimum bucket size of 2000 shares; smooth VPIN with 3-period moving average before z-score computation' },
    { condition: 'Window length too long (>100 buckets)', consequence: 'VPIN reacts slowly to regime changes; toxic events are averaged out and missed', mitigation: 'Use adaptive window length that shortens during high-variability periods; report multi-window VPIN (short/medium/long)' },
    { condition: 'Tick rule classification error in high-frequency data', consequence: 'Buy-sell volumes are misclassified; VPIN loses correlation with true informed trading', mitigation: 'Use Lee-Ready algorithm with quote adjustment; validate against bulk volume classification method' },
  ],
};

export default dossier;
