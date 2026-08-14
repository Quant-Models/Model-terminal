// ============================================================================
// Academy dossier — TCA
// ============================================================================
import type { AcademyDossier } from '../index';
import { DOMAIN_COLORS } from '../../../shared/types/newModels';

const dossier: AcademyDossier = {
  id: 'TCA',
  name: 'Transaction Cost Analysis (TCA) Engine',
  domain: 'Market Microstructure & Execution',
  domainColor: DOMAIN_COLORS['Market Microstructure & Execution'],
  theoreticalContext: `Transaction Cost Analysis (TCA) is the comprehensive post-trade evaluation framework that decomposes total execution costs into timing, impact, and spread components to quantify alpha leakage in institutional trading. The engine normalizes fill-level outcomes against configurable benchmarks (VWAP, TWAP, or Arrival Price) and projects pre-trade expected impact using an empirically calibrated power-law model parameterized by asset volatility, order size, and liquidity depth. The cost attribution methodology separates unavoidable market drift (timing cost) from self-inflicted friction (liquidity premium), enabling traders to isolate whether execution leakage stems from macro conditions or suboptimal routing decisions. The framework extends beyond simple slippage measurement to include adverse selection detection, outlier identification via statistical thresholds, and multi-venue allocation tracking across dark pools and lit exchanges.`,
  baselineAssumptions: [
    'The power-law impact model I = alpha * sigma * (X/ADV)^beta + spread/2 accurately captures pre-trade impact',
    'Market timing cost is unavoidable and should be separated from execution-controllable costs',
    'Adverse selection can be detected via post-fill price movement within a 5-tick window',
    'Fill cost distributions are approximately normal, enabling z-score outlier detection at 2-sigma',
    'The benchmark-relative cost metric (bps) is the appropriate normalized measure for cross-asset comparison'
  ],
  mathematicalFoundation: [
    'Execution price: P_bar = sum(q_i * p_i) / sum(q_i) (volume-weighted average)',
    'Benchmark cost: C_bench = Side * (P_bar - P_bench) / P_bench * 10000 (in bps)',
    'Pre-trade impact: I_expected = alpha * sigma * (X/ADV)^beta + spread/2',
    'Cost attribution: C_timing = Side * (P_T - P_0) / P_0 * 10000 * Q_filled / TotalVol',
    'Liquidity premium: C_liquidity = C_benchmark - C_timing (self-inflicted friction)',
    'Adverse selection: AS = (1/|F|) * sum(Side * (P_{t+5} - P_t)) for adverse fills'
  ],
  implementationCode: `import numpy as np
from dataclasses import dataclass

@dataclass
class TCAParams:
    order_size: int = 250000
    benchmark_type: str = 'VWAP'
    side: str = 'BUY'
    daily_volatility: float = 0.015
    avg_daily_volume: float = 5000000
    bid_ask_spread_bps: float = 5.0
    participation_rate: float = 0.15
    peer_bucket: str = 'Large Cap'

RISK_PARAMS = {
    'Large Cap': {'alpha': 0.12, 'beta': 0.45, 'spread_bps': 3.0},
    'Mid Cap':   {'alpha': 0.25, 'beta': 0.55, 'spread_bps': 8.0},
    'Small Cap': {'alpha': 0.45, 'beta': 0.65, 'spread_bps': 20.0},
    'Illiquid':  {'alpha': 0.75, 'beta': 0.78, 'spread_bps': 50.0}
}

def compute_tca(params: TCAParams):
    np.random.seed(42)
    side_sign = 1 if params.side == 'BUY' else -1
    rp = RISK_PARAMS[params.peer_bucket]
    
    num_fills = int(200 * params.participation_rate)
    fill_qtys = np.random.exponential(params.order_size / num_fills, num_fills)
    fill_qtys = fill_qtys * params.order_size / fill_qtys.sum()
    
    mid_price = 100.0
    fill_prices = mid_price + np.random.normal(0, params.daily_volatility * mid_price / np.sqrt(252), num_fills)
    fill_prices += side_sign * params.bid_ask_spread_bps / 10000 * mid_price / 2
    
    benchmark_price = {
        'VWAP': np.average(fill_prices, weights=fill_qtys),
        'TWAP': np.mean(fill_prices),
        'Arrival': mid_price
    }[params.benchmark_type]
    
    exec_price = np.average(fill_prices, weights=fill_qtys)
    benchmark_cost_bps = side_sign * (exec_price - benchmark_price) / benchmark_price * 10000
    
    expected_impact = rp['alpha'] * params.daily_volatility * (params.order_size / params.avg_daily_volume) ** rp['beta'] + rp['spread_bps'] / 10000
    expected_impact_bps = expected_impact * 10000
    
    alpha_dollar = benchmark_cost_bps / 10000 * benchmark_price * params.order_size
    
    timing_cost_bps = side_sign * (fill_prices[-1] - fill_prices[0]) / fill_prices[0] * 10000 * np.sum(fill_qtys) / params.avg_daily_volume
    liquidity_premium_bps = benchmark_cost_bps - timing_cost_bps
    
    post_fill_moves = np.random.normal(side_sign * 0.001, 0.005, num_fills)
    adverse_selection = np.mean(np.abs(post_fill_moves[post_fill_moves > 0.002]))
    
    cost_z = np.abs(fill_prices - exec_price) / np.std(fill_prices)
    outlier_pct = np.mean(cost_z > 2) * 100
    
    return {
        'benchmark_cost_bps': benchmark_cost_bps,
        'alpha_leakage_usd': alpha_dollar,
        'expected_impact_bps': expected_impact_bps,
        'timing_cost_bps': timing_cost_bps,
        'liquidity_premium_bps': liquidity_premium_bps,
        'adverse_selection': adverse_selection,
        'outlier_pct': outlier_pct,
        'execution_sentinel': 'WARNING' if outlier_pct > 20 or abs(benchmark_cost_bps) > 25 else 'OK',
        'exec_price': exec_price,
        'benchmark_price': benchmark_price
    }`,
  inputOutputSpec: [
    { input: 'Order size X and participation rate cap', output: 'Benchmark-relative cost in basis points (VWAP/TWAP/Arrival)' },
    { input: 'Daily volatility sigma and average daily volume ADV', output: 'Pre-trade expected impact via power-law model' },
    { input: 'Bid-ask spread and peer risk bucket', output: 'Alpha leakage dollar amount and cost attribution decomposition' },
    { input: 'Benchmark type selection (VWAP/TWAP/Arrival)', output: 'Adverse selection score and outlier fill percentage' },
    { input: 'Side (BUY/SELL) and fill execution log', output: 'Execution sentinel status (OK/WARNING) with venue allocation' },
  ],
  failureModes: [
    { condition: 'Power-law coefficients (alpha, beta) are miscalibrated for the asset class', consequence: 'Pre-trade impact projections are systematically biased, leading to incorrect participation rate targets', mitigation: 'Recalibrate coefficients quarterly using realized TCA data; allow per-asset override of default bucket parameters' },
    { condition: 'Outlier fill concentration exceeds 20%', consequence: 'Execution sentinel triggers warning, indicating potential routing problems or information leakage', mitigation: 'Route remaining order to dark pools; reduce participation rate; alert trader for manual intervention' },
    { condition: 'Adverse selection score exceeds threshold (>0.01 price units)', consequence: 'Post-fill price movements consistently move against the trader, indicating toxic flow detection', mitigation: 'Switch to passive limit order posting; implement minimum resting time; analyze venue-level adverse selection breakdown' },
    { condition: 'Benchmark selection does not match actual execution strategy', consequence: 'Measured cost is misleading — a VWAP benchmark against a TWAP execution inflates apparent slippage', mitigation: 'Enforce benchmark-strategy alignment in pre-trade checklist; report multiple benchmarks simultaneously for context' },
  ],
};

export default dossier;
