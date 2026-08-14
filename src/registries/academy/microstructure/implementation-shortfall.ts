// ============================================================================
// Academy dossier — IMPLEMENTATION_SHORTFALL
// ============================================================================
import type { AcademyDossier } from '../index';
import { DOMAIN_COLORS } from '../../../shared/types/newModels';

const dossier: AcademyDossier = {
  id: 'IMPLEMENTATION_SHORTFALL',
  name: 'Implementation Shortfall Execution Model',
  domain: 'Market Microstructure & Execution',
  domainColor: DOMAIN_COLORS['Market Microstructure & Execution'],
  theoreticalContext: `Implementation Shortfall (IS) is the foundational benchmark-cost framework for institutional execution, measuring the total economic cost of a trade against the arrival price decision. It solves a fundamental problem faced by institutional traders: quantifying the cost of executing a large position while minimizing deviation from the price observed at the moment of the trading decision. The core operational trade-off balances executing aggressively to capture the arrival benchmark (reducing opportunity cost) against trading passively to minimize market impact (reducing execution cost). The model decomposes total shortfall into realized execution cost (fills worse than arrival) and opportunity cost (unfilled shares at window close), providing a complete accounting of alpha leakage. Unlike fixed-trajectory algorithms, IS adapts dynamically based on real-time tracking error, accelerating into liquidity when ahead of benchmark and decelerating when falling behind.`,
  baselineAssumptions: [
    'The arrival price P_arrival is a fair representation of the decision-time fair value',
    'Market impact is temporary and decays linearly within the execution horizon',
    'The adaptation sensitivity kappa provides stable control without oscillation',
    'Transaction costs are dominated by market impact rather than explicit commissions',
    'The trading window T is finite and the order must be completed within it'
  ],
  mathematicalFoundation: [
    'IS = sum((P_fill_i - P_arrival) * q_i) + (P_arrival - P_close) * (Q - sum(q_i))',
    'IS_bps = (IS / (P_arrival * Q)) * 10000',
    'v_tau = v_base * (1 + kappa * epsilon_tau / (sigma * sqrt(tau))), clamped to [v_min, v_max]',
    'Tracking error epsilon_tau = IS_realized_tau - IS_target_tau'
  ],
  implementationCode: `import numpy as np
from dataclasses import dataclass

@dataclass
class ISParams:
    order_size: float = 100000
    arrival_price: float = 100.0
    horizon_minutes: int = 60
    volatility: float = 0.02
    temp_impact_eta: float = 0.10
    participation_base: float = 0.10
    participation_max: float = 0.25
    adaptation_sensitivity: float = 0.5
    bin_size_minutes: int = 5

def compute_is(params: ISParams):
    np.random.seed(42)
    num_bins = int(params.horizon_minutes / params.bin_size_minutes)
    bin_shares = params.order_size / num_bins
    
    fills, fill_prices = [], []
    cumulative_filled = 0
    cumulative_cost = 0
    is_target = 0
    
    for t in range(num_bins):
        remaining = params.order_size - cumulative_filled
        if remaining <= 0:
            break
        
        tracking_error = cumulative_cost - is_target if cumulative_filled > 0 else 0
        tau = max(t, 1)
        vol_scalar = params.volatility * np.sqrt(tau)
        adj_factor = params.adaptation_sensitivity * tracking_error / (vol_scalar * params.arrival_price + 1e-10)
        participation = np.clip(
            params.participation_base * (1 + adj_factor),
            0.01, params.participation_max
        )
        
        shares_this_bin = min(bin_shares * (1 + 0.3 * np.random.randn()), remaining)
        shares_this_bin = max(shares_this_bin * participation / params.participation_base, shares_this_bin * 0.3)
        shares_this_bin = min(shares_this_bin, remaining)
        
        price_drift = params.volatility * params.arrival_price * np.random.randn() / np.sqrt(num_bins)
        impact = params.temp_impact_eta * params.volatility * params.arrival_price * shares_this_bin / params.order_size
        fill_price = params.arrival_price + price_drift + impact
        
        fills.append(shares_this_bin)
        fill_prices.append(fill_price)
        cumulative_filled += shares_this_bin
        cumulative_cost += (fill_price - params.arrival_price) * shares_this_bin
        is_target += params.temp_impact_eta * shares_this_bin
    
    close_price = params.arrival_price + params.volatility * params.arrival_price * np.random.randn()
    
    execution_cost = cumulative_cost
    opportunity_cost = (params.arrival_price - close_price) * (params.order_size - cumulative_filled)
    total_is = execution_cost + opportunity_cost
    is_bps = total_is / (params.arrival_price * params.order_size) * 10000
    
    return {
        'total_is': total_is,
        'is_bps': is_bps,
        'execution_cost': execution_cost,
        'opportunity_cost': opportunity_cost,
        'fill_rate': cumulative_filled / params.order_size,
        'avg_fill_price': np.average(fill_prices, weights=fills) if fills else params.arrival_price,
        'fills': fills,
        'fill_prices': fill_prices
    }`,
  inputOutputSpec: [
    { input: 'Total order size Q (number of shares)', output: 'Total implementation shortfall in dollars and basis points' },
    { input: 'Arrival benchmark price P_arrival (decision-time price)', output: 'Decomposed execution cost vs opportunity cost' },
    { input: 'Asset volatility sigma (localized price std dev)', output: 'Adaptive participation rate trajectory over time' },
    { input: 'Adaptation sensitivity kappa (aggressiveness of pace adjustment)', output: 'Cumulative IS P&L curve over execution horizon' },
    { input: 'Participation base rate and cap (v_base, v_max)', output: 'Fill rate and average fill price relative to arrival' },
  ],
  failureModes: [
    { condition: 'Adaptation sensitivity kappa too high (>1.0)', consequence: 'Algorithm oscillates between aggressive and passive, creating a sawtooth IS curve and higher total cost', mitigation: 'Clamp kappa to [0.1, 0.8] range; add exponential moving average smoothing to tracking error signal' },
    { condition: 'Volatility regime shift during execution', consequence: 'Tracking error becomes unreliable; algorithm chases phantom signals', mitigation: 'Implement volatility break detection; freeze adaptation and revert to constant-rate pacing during regime shifts' },
    { condition: 'Persistent information leakage detected (adverse selection)', consequence: 'Each fill is followed by adverse price movement, inflating realized IS beyond projections', mitigation: 'Switch to dark pool routing; reduce participation rate; implement fill-level adverse selection monitoring with automatic pause' },
  ],
};

export default dossier;
