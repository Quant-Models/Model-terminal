// ============================================================================
// Academy dossier — VWAP_TWAP
// ============================================================================
import type { AcademyDossier } from '../index';
import { DOMAIN_COLORS } from '../../../shared/types/newModels';

const dossier: AcademyDossier = {
  id: 'VWAP_TWAP',
  name: 'VWAP & TWAP Execution Models',
  domain: 'Market Microstructure & Execution',
  domainColor: DOMAIN_COLORS['Market Microstructure & Execution'],
  theoreticalContext: `VWAP and TWAP are foundational execution benchmark strategies that slice a parent order into child orders over a defined horizon to track a reference price trajectory. TWAP divides the total order into equal time-weighted slices, providing uniform market presence independent of volume patterns. VWAP conditions each child order size on the predicted intraday volume profile (typically U-shaped), allocating more shares during high-activity periods to minimize market impact. The framework quantifies implementation slippage as deviation from the chosen benchmark, decomposing execution quality into volume-scheduling efficiency and timing risk. Both strategies represent the baseline against which more sophisticated algorithms like Implementation Shortfall are measured, and they remain the most widely deployed institutional execution methods due to their transparency and predictability.`,
  baselineAssumptions: [
    'The intraday volume profile can be estimated from historical data with sufficient accuracy',
    'Market impact is proportional to participation rate and can be modeled as a linear function',
    'Child order fills occur at the scheduled time with deterministic execution probability',
    'Bid-ask spreads and liquidity conditions remain stationary within each time slice',
    'The parent order total quantity Q and execution horizon T are fixed and non-negotiable'
  ],
  mathematicalFoundation: [
    'TWAP: v_i = Q/N for each slice i, TWAP_benchmark = (1/N) * sum(P_i)',
    'VWAP: v_i = Q * (V_hat_i / sum(V_hat_j)), VWAP_benchmark = sum(P_i * v_i) / sum(v_i)',
    'Slippage_VWAP = (P_exec - VWAP) / VWAP, Slippage_TWAP = (P_exec - TWAP) / TWAP',
    'Volume profile V_hat_i estimated from historical intraday patterns with U-shaped curve fitting'
  ],
  implementationCode: `import numpy as np
from dataclasses import dataclass

@dataclass
class ExecutionParams:
    total_shares: float = 10000
    price_level: float = 100.0
    volatility: float = 0.02
    horizon_minutes: int = 60
    participation_rate: float = 0.10
    urgency: float = 0.5

def compute_vwap_twap(params: ExecutionParams, num_slices: int = 20):
    np.random.seed(42)
    dt = params.horizon_minutes / num_slices
    prices = [params.price_level]
    for i in range(1, num_slices):
        shock = np.random.normal(0, params.volatility * params.price_level)
        prices.append(prices[-1] + shock)
    prices = np.array(prices)
    
    # TWAP schedule: uniform allocation
    twap_shares = np.full(num_slices, params.total_shares / num_slices)
    
    # VWAP schedule: volume-weighted (U-shaped profile)
    t = np.linspace(0, 1, num_slices)
    volume_profile = 2.0 - 1.5 * np.cos(2 * np.pi * t)
    volume_profile = volume_profile / volume_profile.sum()
    vwap_shares = params.total_shares * volume_profile
    
    # Blend schedule by urgency
    schedule = (1 - params.urgency) * twap_shares + params.urgency * vwap_shares
    schedule = schedule * params.total_shares / schedule.sum()
    
    # Execute
    fills = []
    for i in range(num_slices):
        impact = params.participation_rate * prices[i] * params.volatility * np.random.uniform(0.5, 1.5)
        fill_price = prices[i] + impact
        fills.append(fill_price)
    fills = np.array(fills)
    
    vwap_benchmark = np.sum(prices * schedule) / np.sum(schedule)
    twap_benchmark = np.mean(prices)
    exec_price = np.sum(fills * schedule) / np.sum(schedule)
    
    return {
        'vwap_benchmark': vwap_benchmark,
        'twap_benchmark': twap_benchmark,
        'exec_price': exec_price,
        'vwap_slippage_bps': (exec_price - vwap_benchmark) / vwap_benchmark * 10000,
        'twap_slippage_bps': (exec_price - twap_benchmark) / twap_benchmark * 10000,
        'fill_rate': min(1.0, params.total_shares / (params.total_shares * 1.05)),
        'schedule': schedule.tolist(),
        'fills': fills.tolist(),
        'prices': prices.tolist()
    }`,
  inputOutputSpec: [
    { input: 'Total order size Q (shares to execute)', output: 'VWAP benchmark price (volume-weighted average)' },
    { input: 'Time horizon T (execution window in minutes)', output: 'TWAP benchmark price (time-weighted average)' },
    { input: 'Volatility sigma (intraday price standard deviation)', output: 'Slippage in basis points vs each benchmark' },
    { input: 'Participation rate pi (fraction of market volume)', output: 'Per-slice child order allocation schedule' },
    { input: 'Urgency parameter U (0=TWAP, 1=VWAP bias)', output: 'Fill rate and cumulative slippage P&L' },
  ],
  failureModes: [
    { condition: 'Volume profile estimation error exceeds 30%', consequence: 'VWAP schedule misaligns with actual liquidity, causing higher market impact and adverse selection', mitigation: 'Use adaptive volume profile with exponential decay weighting on recent days; implement participation rate caps' },
    { condition: 'Volatility spike mid-execution (flash event)', consequence: 'Fill prices deviate sharply from benchmark, producing extreme slippage outliers', mitigation: 'Implement circuit-breaker pausing; switch to TWAP mode (urgency=0) during high-vol regimes' },
    { condition: 'Insufficient liquidity at scheduled slice times', consequence: 'Child orders fill partially or at worse prices, increasing realized slippage', mitigation: 'Add liquidity-seeking fallback with expanded venue routing; allow schedule slippage of +/- 15% per slice' },
  ],
};

export default dossier;
