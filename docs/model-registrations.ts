// =============================================================================
// MODEL REGISTRATIONS — Domain: Market Microstructure & Execution
// Generated from spec files in docs/
// =============================================================================

import { DOMAIN_COLORS } from '../src/shared/types/newModels';

const ACADEMY_DATA: Record<string, any> = {};
const register = (d: any) => { ACADEMY_DATA[d.id] = d; };

// ─── 1. VWAP & TWAP Execution Models ────────────────────────────────────────
register({
  id: 'vwap-twap',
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
});

// ─── 2. Implementation Shortfall ────────────────────────────────────────────
register({
  id: 'implementation-shortfall',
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
});

// ─── 3. LOB Simulation ─────────────────────────────────────────────────────
register({
  id: 'lob-simulation',
  name: 'Limit Order Book (LOB) Simulation',
  domain: 'Market Microstructure & Execution',
  domainColor: DOMAIN_COLORS['Market Microstructure & Execution'],
  theoreticalContext: `The Limit Order Book (LOB) simulation models the continuous double auction mechanism that underpins modern electronic equity markets, where buy and sell orders arrive stochastically and are matched by price-time priority. The model captures the microstructural dynamics of price formation through the interaction of limit orders (passive liquidity provision) and market orders (aggressive demand), producing emergent phenomena such as bid-ask spread fluctuation, temporary price impact, and order book resilience. Each market order consumes liquidity at the best available prices, causing discrete price movements whose magnitude depends on the order size relative to available depth at each price level. The simulation tracks the full book state including price levels, queued quantities, and fill events, enabling analysis of market quality metrics such as depth, breadth, and the speed of liquidity replenishment after consumption events.`,
  baselineAssumptions: [
    'Orders arrive as independent Poisson processes with constant intensity over the simulation window',
    'Limit order sizes are drawn from a heavy-tailed distribution reflecting realistic institutional sizing',
    'Price-time priority governs order matching with FIFO queuing at each price level',
    'The fundamental value follows a random walk with drift, anchoring the mid-price equilibrium',
    'Market makers continuously replenish liquidity at distances proportional to current volatility'
  ],
  mathematicalFoundation: [
    'Market order arrival: n_MO(t) ~ Poisson(lambda_MO * dt), where lambda_MO is market order intensity',
    'Limit order placement: n_LO(t) ~ Poisson(lambda_LO * dt), placed at P_mid +/- (spread/2 + offset)',
    'Price impact: delta_P = sum(q_i / D_i) for each consumed level i, where D_i is depth at level i',
    'Spread dynamics: S(t) = S_min + beta * sqrt(sigma^2 / lambda_LO) representing inventory risk premium',
    'Book resilience: D(t+tau) = D(t) * exp(-lambda_replenish * tau) modeling exponential liquidity recovery'
  ],
  implementationCode: `import numpy as np
from dataclasses import dataclass, field
from typing import List, Tuple

@dataclass
class LOBParams:
    initial_price: float = 100.0
    initial_spread: float = 0.02
    market_order_rate: float = 5.0
    limit_order_rate: float = 20.0
    volatility: float = 0.001
    replenish_rate: float = 0.3
    num_steps: int = 1000
    book_depth_levels: int = 10

def simulate_lob(params: LOBParams):
    np.random.seed(42)
    mid = params.initial_price
    spread = params.initial_spread
    
    # Initialize book
    bid_book = [(mid - spread/2 - i*0.005, np.random.exponential(500)) 
                for i in range(params.book_depth_levels)]
    ask_book = [(mid + spread/2 + i*0.005, np.random.exponential(500)) 
                for i in range(params.book_depth_levels)]
    
    trade_prices, spreads, depths_bid, depths_ask = [], [], [], []
    
    for t in range(params.num_steps):
        # Fundamental value drift
        mid += params.volatility * mid * np.random.randn()
        
        # Market order arrival
        if np.random.random() < params.market_order_rate / params.num_steps:
            side = np.random.choice(['buy', 'sell'])
            qty = np.random.exponential(200)
            book = ask_book if side == 'buy' else bid_book
            remaining = qty
            fill_prices = []
            while remaining > 0 and book:
                price, depth = book[0]
                fill = min(remaining, depth)
                book[0] = (price, depth - fill)
                remaining -= fill
                fill_prices.append(price)
                if book[0][1] <= 0:
                    book.pop(0)
            if fill_prices:
                trade_prices.append(np.average(fill_prices, weights=[1]*len(fill_prices)))
        
        # Limit order replenishment
        for _ in range(int(params.limit_order_rate / params.num_steps * np.random.poisson(1))):
            side = np.random.choice(['bid', 'ask'])
            offset = spread/2 + np.random.exponential(0.01)
            price = (mid - offset) if side == 'bid' else (mid + offset)
            qty = np.random.exponential(300)
            book = bid_book if side == 'bid' else ask_book
            book.append((price, qty))
            book.sort(key=lambda x: -x[0] if side == 'bid' else x[0])
            if len(book) > params.book_depth_levels:
                book.pop()
        
        best_bid = bid_book[0][0] if bid_book else mid - spread/2
        best_ask = ask_book[0][0] if ask_book else mid + spread/2
        spreads.append(best_ask - best_bid)
        depths_bid.append(sum(d for _, d in bid_book[:5]))
        depths_ask.append(sum(d for _, d in ask_book[:5]))
    
    return {
        'final_mid': mid,
        'avg_spread': np.mean(spreads) if spreads else params.initial_spread,
        'avg_depth_bid': np.mean(depths_bid) if depths_bid else 0,
        'avg_depth_ask': np.mean(depths_ask) if depths_ask else 0,
        'trade_count': len(trade_prices),
        'spreads': spreads,
        'depths_bid': depths_bid,
        'depths_ask': depths_ask
    }`,
  inputOutputSpec: [
    { input: 'Market order arrival rate (lambda_MO)', output: 'Trade execution prices and fill quantities at each level' },
    { input: 'Limit order arrival rate (lambda_LO)', output: 'Order book depth and spread dynamics over time' },
    { input: 'Volatility of fundamental value', output: 'Price impact magnitude per unit of market order volume' },
    { input: 'Book depth levels and initial spread', output: 'Book resilience metrics (recovery time after consumption)' },
    { input: 'Replenishment rate (market maker activity)', output: 'Spreads, depth, and trade count per simulation step' },
  ],
  failureModes: [
    { condition: 'Market order rate exceeds limit order replenishment', consequence: 'Book becomes depleted, spread widens to maximum, market becomes illiquid', mitigation: 'Implement minimum depth threshold; pause simulation if spread exceeds 10x initial; add market-maker incentive mechanism' },
    { condition: 'Poisson order arrival assumption violated (clustering)', consequence: 'Simulation underestimates extreme price movements and liquidity droughts', mitigation: 'Use Hawkes self-exciting process for order arrivals during volatile regimes; calibrate intensity to realized data' },
    { condition: 'Fundamental value drift dominates microstructure noise', consequence: 'Price impact measurements are contaminated by trending mid-price', mitigation: 'Detrend mid-price using rolling window; report impact relative to VWAP of simulation window rather than absolute prices' },
  ],
});

// ─── 4. Transaction Cost Analysis (TCA) ────────────────────────────────────
register({
  id: 'tca',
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
});

// ─── 5. Glosten-Milgrom Model ──────────────────────────────────────────────
register({
  id: 'glosten-milgrom',
  name: 'Glosten-Milgrom Bid-Ask Spread Model',
  domain: 'Market Microstructure & Execution',
  domainColor: DOMAIN_COLORS['Market Microstructure & Execution'],
  theoreticalContext: `The Glosten-Milgrom model is a seminal structural framework for understanding bid-ask spread formation under asymmetric information, where the market maker faces the adverse selection problem of trading against both informed and uninformed participants. The model operates on Bayesian updating principles: upon observing each trade direction, the market maker adjusts posterior beliefs about whether the asset is in a high or low fundamental state, subsequently recalibrating bid and ask quotes accordingly. The equilibrium spread decomposes into an adverse selection component (proportional to information sensitivity and probability of informed trading) and a structural base spread (reflecting tick size constraints). As the sequence of trades progresses, the market maker's belief converges toward certainty about the true state, causing the spread to narrow and price discovery to complete. The model provides the theoretical foundation for understanding how information asymmetry is priced into market microstructure and how trading activity facilitates price convergence to fundamental value.`,
  baselineAssumptions: [
    'The asset fundamental value V is either V_H or V_L, known to informed traders but not to the market maker',
    'Informed traders always trade in the direction consistent with their private information',
    'Market makers are risk-neutral and operate under perfect competition (zero expected profit)',
    'The probability of informed trading PIN = alpha * p_inf is constant across the simulation horizon',
    'Trade arrivals are sequential and the market maker observes each trade direction before setting the next quote'
  ],
  mathematicalFoundation: [
    'V_H = V + sigma*V, V_L = V - sigma*V defining the two-state fundamental value space',
    'P(Buy) = mu * P(Buy|V_H) + (1-mu) * P(Buy|V_L) where mu = P(V_H)',
    'Posterior update: mu_post = P(V_H|Buy) = P(Buy|V_H)*mu / P(Buy) via Bayes rule',
    'Equilibrium spread: Spread = sigma * PIN + baseSpread where PIN = alpha * p_inf',
    'Price discovery efficiency: eta_PD = max(mu_T, 1 - mu_T) approaching 1.0 as information resolves'
  ],
  implementationCode: `import numpy as np
from dataclasses import dataclass

@dataclass
class GMParams:
    true_value: float = 100.0
    num_steps: int = 100
    alpha: float = 0.30
    sigma: float = 0.02
    p_inf: float = 0.20
    base_spread: float = 0.005

def simulate_glosten_milgrom(params: GMParams):
    np.random.seed(42)
    V_H = params.true_value * (1 + params.sigma)
    V_L = params.true_value * (1 - params.sigma)
    PIN = params.alpha * params.p_inf
    
    mu = 0.5
    belief_history = [mu]
    bids, asks, mids, spreads = [], [], [], []
    trade_types = []
    
    for t in range(params.num_steps):
        # Order flow probabilities
        p_buy_VH = params.alpha * params.p_inf + (1 - params.alpha * params.p_inf) * 0.5
        p_sell_VH = (1 - params.alpha * params.p_inf) * 0.5
        p_buy_VL = (1 - params.alpha * params.p_inf) * 0.5
        p_sell_VL = params.alpha * params.p_inf + (1 - params.alpha * params.p_inf) * 0.5
        
        p_buy = mu * p_buy_VH + (1 - mu) * p_buy_VL
        p_sell = mu * p_sell_VH + (1 - mu) * p_sell_VL
        
        # Generate trade
        is_buy = np.random.random() < p_buy
        if is_buy:
            mu_post = p_buy_VH * mu / p_buy if p_buy > 0 else mu
            trade_types.append('BUY')
        else:
            mu_post = p_sell_VH * mu / p_sell if p_sell > 0 else mu
            trade_types.append('SELL')
        
        mu = mu_post
        belief_history.append(mu)
        
        # Quotes
        ask_price = mu * V_H + (1 - mu) * V_L
        bid_price = mu * V_H + (1 - mu) * V_L  # symmetric for simplicity
        spread = params.sigma * PIN + params.base_spread
        
        mid = (ask_price + bid_price) / 2
        asks.append(ask_price + spread/2)
        bids.append(mid - spread/2)
        mids.append(mid)
        spreads.append(spread)
    
    final_belief = belief_history[-1]
    price_discovery = max(final_belief, 1 - final_belief)
    adverse_selection = np.mean(np.abs(np.diff(mids))) if len(mids) > 1 else 0
    
    return {
        'final_bid': bids[-1],
        'final_ask': asks[-1],
        'final_mid': mids[-1],
        'mean_spread': np.mean(spreads),
        'price_discovery_efficiency': price_discovery,
        'PIN': PIN,
        'adverse_selection_penalty': adverse_selection,
        'informed_pct': sum(1 for tt in trade_types if tt == 'BUY' and np.random.random() < params.alpha) / len(trade_types) * 100,
        'belief_history': belief_history,
        'spreads': spreads,
        'mids': mids,
        'bids': bids,
        'asks': asks
    }`,
  inputOutputSpec: [
    { input: 'True fundamental value V and information sensitivity sigma', output: 'Bid and ask quotes at each sequential trade step' },
    { input: 'Informed probability alpha and informed density p_inf', output: 'PIN (Probability of Informed Trading) and mean equilibrium spread' },
    { input: 'Base spread (tick size constraint)', output: 'Price discovery efficiency eta_PD approaching 1.0 at convergence' },
    { input: 'Number of simulation steps n', output: 'Bayesian belief trajectory mu_t from prior to posterior certainty' },
  ],
  failureModes: [
    { condition: 'PIN is miscalibrated (true alpha much higher than modeled)', consequence: 'Market maker quotes are too tight, leading to persistent adverse selection losses', mitigation: 'Implement adaptive PIN estimation from recent trade data; add automatic spread widening when realized adverse selection exceeds threshold' },
    { condition: 'Simulation steps too few for belief convergence (<25)', consequence: 'Price discovery efficiency remains low; model output is dominated by initialization bias', mitigation: 'Report convergence diagnostics alongside results; require minimum 50 steps for valid output; flag low eta_PD values' },
    { condition: 'Assumption of risk-neutral competitive market makers violated', consequence: 'Equilibrium spread does not match observed market spreads, reducing predictive validity', mitigation: 'Extend model with inventory risk aversion parameter; calibrate to realized spread data rather than relying solely on structural parameters' },
  ],
});

// ─── 6. Kyle's Lambda Model ────────────────────────────────────────────────
register({
  id: 'kyle-lambda',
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
});

// ─── 7. Price Impact — Amihud Illiquidity Ratio ────────────────────────────
register({
  id: 'price-impact-amihud',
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
});

// ─── 8. PIN Model ──────────────────────────────────────────────────────────
register({
  id: 'pin-model',
  name: 'Probability of Informed Trading (PIN)',
  domain: 'Market Microstructure & Execution',
  domainColor: DOMAIN_COLORS['Market Microstructure & Execution'],
  theoreticalContext: `The Probability of Informed Trading (PIN) estimates the fraction of trades originating from informed participants using the Easley-Kiefer-O'Hara-Paperman (EKOP) structural model of order arrival. The model posits that each trading day begins with nature selecting an information state — good news (informed buying), bad news (informed selling), or no news — after which informed and uninformed orders arrive according to independent Poisson processes. The maximum likelihood estimator jointly estimates the probability of an information event (alpha), the informed order arrival rate (mu), and the uninformed order arrival rate (epsilon), from which PIN is computed as alpha*mu / (alpha*mu + 2*epsilon). The EKOP likelihood function captures the mixture of Poisson processes generating the observed daily buy and sell counts, providing a theoretically grounded structural decomposition of order flow toxicity. PIN has become the industry standard metric for measuring adverse selection risk and information asymmetry in equity markets.`,
  baselineAssumptions: [
    'Each trading day starts with an independent information event (good, bad, or no news)',
    'Informed and uninformed orders arrive according to independent Poisson processes',
    'The probability of a news event (alpha) is constant across the sample period',
    'Informed traders always trade in the direction consistent with their private information',
    'Buy and sell counts are sufficient statistics for the latent information state'
  ],
  mathematicalFoundation: [
    'EKOP likelihood: L(B,S) = (1-alpha)*e^{-2eps}*eps^{B+S}/(B!*S!) + alpha*e^{-(mu+2eps)}*(eps^B*(mu+eps)^S + (mu+eps)^B*eps^S)/(B!*S!)',
    'PIN = alpha*mu / (alpha*mu + 2*epsilon) — probability that a random trade is informed',
    'MLE estimation: theta_hat = argmax L_total = prod_d L(B_d, S_d | theta)',
    'Bootstrap SE: resample D days with replacement, re-estimate PIN, compute std dev of estimates'
  ],
  implementationCode: `import numpy as np
from dataclasses import dataclass

@dataclass
class PINParams:
    days: int = 252
    simulations: int = 1000
    alpha: float = 0.05
    mu: float = 1000.0
    epsilon: float = 500.0
    signal_direction: float = 0.5

def compute_pin(params: PINParams):
    np.random.seed(42)
    
    pin_true = params.alpha * params.mu / (params.alpha * params.mu + 2 * params.epsilon)
    
    daily_buys, daily_sells = [], []
    for d in range(params.days):
        news = np.random.random() < params.alpha
        if news:
            good = np.random.random() < params.signal_direction
            if good:
                buys = np.random.poisson(params.mu + params.epsilon)
                sells = np.random.poisson(params.epsilon)
            else:
                buys = np.random.poisson(params.epsilon)
                sells = np.random.poisson(params.mu + params.epsilon)
        else:
            buys = np.random.poisson(params.epsilon)
            sells = np.random.poisson(params.epsilon)
        daily_buys.append(buys)
        daily_sells.append(sells)
    
    daily_buys = np.array(daily_buys)
    daily_sells = np.array(daily_sells)
    
    # Bootstrap PIN estimate
    pin_bootstrap = []
    for _ in range(min(params.simulations, 500)):
        idx = np.random.choice(params.days, params.days, replace=True)
        b_sample, s_sample = daily_buys[idx], daily_sells[idx]
        b_bar, s_bar = np.mean(b_sample), np.mean(s_sample)
        mu_hat = max(b_bar + s_bar - 2 * params.epsilon, 1)
        pin_est = params.alpha * mu_hat / (params.alpha * mu_hat + 2 * params.epsilon)
        pin_bootstrap.append(np.clip(pin_est, 0, 1))
    
    pin_bootstrap = np.array(pin_bootstrap)
    pin_std = np.std(pin_bootstrap)
    ci_lower = np.percentile(pin_bootstrap, 2.5)
    ci_upper = np.percentile(pin_bootstrap, 97.5)
    
    order_imbalance = np.mean(daily_buys - daily_sells)
    
    return {
        'pin_true': pin_true,
        'pin_std': pin_std,
        'ci_lower': ci_lower,
        'ci_upper': ci_upper,
        'mean_buys': np.mean(daily_buys),
        'mean_sells': np.mean(daily_sells),
        'order_imbalance': order_imbalance,
        'daily_buys': daily_buys.tolist(),
        'daily_sells': daily_sells.tolist(),
        'pin_bootstrap': pin_bootstrap.tolist()
    }`,
  inputOutputSpec: [
    { input: 'Information event probability alpha (news arrival rate)', output: 'PIN estimate (probability of informed trading)' },
    { input: 'Informed order rate mu (arrival intensity of informed traders)', output: 'PIN standard error via bootstrap resampling' },
    { input: 'Uninformed order rate epsilon (noise trader arrival rate)', output: '95% confidence interval for PIN estimate' },
    { input: 'Number of days D and Monte Carlo replications N', output: 'Mean daily buy/sell counts and order imbalance statistics' },
    { input: 'Signal direction delta (probability of good vs bad news)', output: 'Daily buy-sell distribution and convergence trace of PIN as D increases' },
  ],
  failureModes: [
    { condition: 'Non-stationary alpha (information events cluster during earnings)', consequence: 'Constant-alpha assumption violated; PIN estimate is biased downward during high-activity periods', mitigation: 'Estimate PIN using rolling 60-day windows; report time-varying PIN trajectory alongside static estimate' },
    { condition: 'Very low trade counts (penny stocks, <50 trades/day)', consequence: 'Poisson assumption breaks down; MLE becomes unstable with high variance', mitigation: 'Apply Bayesian shrinkage estimator toward cross-sectional mean; flag low-count days with reliability warnings' },
    { condition: 'Trade classification error (tick rule misclassifies 15-20% of trades)', consequence: 'Buy/sell counts are noisy, biasing PIN estimates toward 0.5', mitigation: 'Use Lee-Ready algorithm with 5-tick quote rule; validate against NASDAQ ITCH data when available; report classification confidence' },
  ],
});

// ─── 9. VPIN Model ─────────────────────────────────────────────────────────
register({
  id: 'vpin-model',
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
});

// ─── 10. MRR Model ─────────────────────────────────────────────────────────
register({
  id: 'mrr-model',
  name: 'Madhavan-Richardson-Roomans (MRR) Spread Decomposition',
  domain: 'Market Microstructure & Execution',
  domainColor: DOMAIN_COLORS['Market Microstructure & Execution'],
  theoreticalContext: `The Madhavan-Richardson-Roomans (MRR) model provides a structural decomposition of the bid-ask spread into three economically interpretable components: adverse selection cost (theta), inventory holding cost (phi), and order processing cost (gamma). Unlike Glosten-Milgrom which focuses on informational asymmetry alone, the MRR framework captures the full cost structure faced by market makers in a dynamic trade-by-trade setting. The model posits that fundamental value evolves with persistence rho driven by order flow, while the transaction price deviates from the midpoint by a processing fee. The reduced-form price change equation enables direct estimation of the three spread components from observed trade data, providing empirical decompositions that inform market quality assessment. The effective spread equals 2*(theta + phi + gamma), and the model uniquely separates permanent impact (theta) from temporary concession (phi + gamma), enabling precise measurement of how much of the observed spread is attributable to information asymmetry versus operational costs.`,
  baselineAssumptions: [
    'Fundamental value V_t evolves as a random walk with order-flow-driven permanent impact theta',
    'The midpoint M_t equals V_t plus a temporary inventory premium phi proportional to trade direction',
    'Transaction price P_t deviates from midpoint by a fixed processing fee gamma per unit of trade direction',
    'Trade direction x_t follows a first-order Markov chain with persistence parameter rho',
    'The price change equation delta_P_t = (theta+phi)*x_t - (theta*rho+phi)*x_{t-1} + gamma*(x_t - x_{t-1}) + mu_t is estimable'
  ],
  mathematicalFoundation: [
    'Value dynamics: V_t = V_{t-1} + theta*(x_t - rho*x_{t-1}) + epsilon_t, epsilon_t ~ N(0, sigma^2)',
    'Midpoint: M_t = V_t + phi*x_t, Transaction price: P_t = M_t + gamma*x_t',
    'Price change: delta_P_t = (theta+phi)*x_t - (theta*rho+phi)*x_{t-1} + gamma*(x_t-x_{t-1}) + mu_t',
    'Effective spread: 2*(theta + phi + gamma) — total round-trip cost',
    'Permanent impact: theta*(1-rho) — price impact per unit of unexpected order flow'
  ],
  implementationCode: `import numpy as np
from dataclasses import dataclass

@dataclass
class MRRParams:
    theta: float = 0.05
    phi: float = 0.02
    gamma: float = 0.01
    rho: float = 0.35
    base_price: float = 100.0
    num_trades: int = 100

def simulate_mrr(params: MRRParams):
    np.random.seed(42)
    
    # Generate trade directions via Markov chain
    x = [1 if np.random.random() < 0.5 else -1]
    for t in range(1, params.num_trades):
        if np.random.random() < params.rho:
            x.append(x[-1])
        else:
            x.append(-x[-1])
    x = np.array(x)
    
    # Value dynamics
    V = [params.base_price]
    epsilon = np.random.normal(0, params.theta * 0.5, params.num_trades)
    for t in range(1, params.num_trades):
        V.append(V[-1] + params.theta * (x[t] - params.rho * x[t-1]) + epsilon[t])
    V = np.array(V)
    
    # Midpoint and transaction price
    M = V + params.phi * x
    P = M + params.gamma * x
    
    # Spread decomposition
    effective_spread = 2 * (params.theta + params.phi + params.gamma)
    total_component = params.theta + params.phi + params.gamma
    adverse_pct = params.theta / total_component * 100
    inventory_pct = params.phi / total_component * 100
    processing_pct = params.gamma / total_component * 100
    permanent_impact = params.theta * (1 - params.rho)
    
    # Trade direction runs
    runs = []
    current_run = 1
    for t in range(1, params.num_trades):
        if x[t] == x[t-1]:
            current_run += 1
        else:
            runs.append(current_run)
            current_run = 1
    runs.append(current_run)
    
    return {
        'effective_spread': effective_spread,
        'adverse_pct': adverse_pct,
        'inventory_pct': inventory_pct,
        'processing_pct': processing_pct,
        'permanent_impact': permanent_impact,
        'mean_run_length': np.mean(runs),
        'V': V.tolist(),
        'M': M.tolist(),
        'P': P.tolist(),
        'x': x.tolist(),
        'spreads': (P - (M + params.gamma * x) + params.gamma * x).tolist(),
        'component_values': {
            'adverse_selection': params.theta,
            'inventory': params.phi,
            'processing': params.gamma
        }
    }`,
  inputOutputSpec: [
    { input: 'Adverse selection coefficient theta (permanent impact)', output: 'Effective spread = 2*(theta + phi + gamma)' },
    { input: 'Inventory premium phi (temporary liquidity concession)', output: 'Spread decomposition percentages (adverse/inventory/processing)' },
    { input: 'Processing fee gamma (fixed cost per trade)', output: 'Price path decomposition: V_t (value), M_t (midpoint), P_t (transaction)' },
    { input: 'Flow persistence rho (serial correlation in trade direction)', output: 'Permanent impact per unit of unexpected flow: theta*(1-rho)' },
    { input: 'Number of sequential trades N', output: 'Trade direction runs and serial correlation statistics' },
  ],
  failureModes: [
    { condition: 'Parameters theta, phi, gamma are not separately identifiable from reduced form', consequence: 'Model produces correlated estimates with wide confidence intervals; decomposition is unreliable', mitigation: 'Use instrumental variables (lagged order flow) for identification; impose sign restrictions (theta, phi, gamma > 0)' },
    { condition: 'Trade direction persistence rho is close to 1', consequence: 'Permanent impact theta*(1-rho) approaches zero; model cannot distinguish adverse selection from inventory effects', mitigation: 'Impose upper bound rho < 0.9; use cross-sectional identification from multiple assets with different rho values' },
    { condition: 'Non-stationary spread components (time-varying theta)', consequence: 'Static parameter estimates do not reflect evolving market conditions', mitigation: 'Estimate rolling 50-trade windows; report time-varying decomposition alongside full-sample estimates' },
  ],
});

// ─── 11. Asymmetric Amihud Illiquidity Ratio ──────────────────────────────
register({
  id: 'asymmetric-amihud',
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
});
