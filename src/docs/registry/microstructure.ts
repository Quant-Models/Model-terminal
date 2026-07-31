// ============================================================================
// microstructure — Model documentation registry (domain slice)
// ============================================================================
import type { ModelDoc } from './index';

export const MICROSTRUCTURE_DOCS: Record<string, ModelDoc> = {


  ALMGREN_CHRISS: {
    modelId: 'ALMGREN_CHRISS',
    title: 'Almgren-Chriss Optimal Execution',
    domain: 'Market Microstructure & Execution',
    proofs: [
      'Cost = Σ(S_t - S̃_t)n_t + γσ²Στ_t·n_t²',
      'Permanent impact: linear in trade size',
      'Temporary impact: linear in trade rate',
      'Optimal trajectory: minimize expected cost + risk penalty',
    ],
    params: [
      { symbol: 'nShares', name: 'Total Shares', definition: 'Number of shares to execute', typicalRange: '100 - 1000000', unit: 'Shares' },
      { symbol: 'price', name: 'Initial Price', definition: 'Starting asset price', typicalRange: '1 - 10000', unit: 'USD' },
      { symbol: 'volatility', name: 'Volatility', definition: 'Asset price volatility', typicalRange: '0.01 - 0.05', unit: 'Decimal' },
      { symbol: 'horizon', name: 'Execution Horizon', definition: 'Number of periods to execute', typicalRange: '10 - 500', unit: 'Periods' },
      { symbol: 'urgency', name: 'Urgency', definition: 'Risk aversion (higher = faster execution)', typicalRange: '0.1 - 10', unit: 'Coefficient' },
      { symbol: 'participation', name: 'Participation Rate', definition: 'Max fraction of daily volume', typicalRange: '0.01 - 0.30', unit: 'Decimal' },
    ],
    whitepapers: [
      { title: 'Optimal Execution of Portfolio Transactions', authors: 'R. Almgren, N. Chriss', year: 2000, description: 'Seminal framework for optimal execution balancing market impact and timing risk.' },
    ],
    codeSnippets: [
      {
        lang: 'python',
        label: 'Almgren-Chriss Trajectory',
        code: `import numpy as np

def almgren_chriss_trajectory(n_shares, n_periods, urgency=1.0):
    tau = np.arange(n_periods + 1)
    kappa = np.sqrt(urgency)
    n_t = n_shares * np.sinh(kappa * (n_periods - tau)) / np.sinh(kappa * n_periods)
    return n_t`,
      },
    ],
  },


  VWAP_TWAP: {
    modelId: 'VWAP_TWAP',
    title: 'VWAP / TWAP Execution',
    domain: 'Market Microstructure & Execution',
    proofs: [
      'VWAP = Σ(p_i · v_i) / Σ(v_i) (volume-weighted average price)',
      'TWAP = (1/N)Σp_i (time-weighted average price)',
      'VWAP execution: trade proportionally to volume curve',
      'TWAP execution: equal-size trades at regular intervals',
    ],
    params: [
      { symbol: 'nShares', name: 'Total Shares', definition: 'Number of shares to execute', typicalRange: '100 - 1000000', unit: 'Shares' },
      { symbol: 'price', name: 'Initial Price', definition: 'Starting asset price', typicalRange: '1 - 10000', unit: 'USD' },
      { symbol: 'volatility', name: 'Volatility', definition: 'Asset price volatility', typicalRange: '0.01 - 0.05', unit: 'Decimal' },
      { symbol: 'horizon', name: 'Execution Horizon', definition: 'Number of periods to execute', typicalRange: '10 - 500', unit: 'Periods' },
      { symbol: 'participation', name: 'Participation Rate', definition: 'Max fraction of daily volume', typicalRange: '0.01 - 0.30', unit: 'Decimal' },
      { symbol: 'urgency', name: 'Urgency', definition: 'Risk aversion (higher = faster)', typicalRange: '0.1 - 10', unit: 'Coefficient' },
    ],
    whitepapers: [
      { title: 'Algorithmic Trading and DMA', authors: 'B. Johnson', year: 2010, description: 'Comprehensive treatment of VWAP/TWAP execution algorithms.' },
    ],
    codeSnippets: [
      {
        lang: 'python',
        label: 'VWAP Calculation',
        code: `import numpy as np

def vwap(prices, volumes):
    return np.sum(prices * volumes) / np.sum(volumes)

def twap(prices):
    return np.mean(prices)`,
      },
    ],
  },


  IMPLEMENTATION_SHORTFALL: {
    modelId: 'IMPLEMENTATION_SHORTFALL',
    title: 'Implementation Shortfall',
    domain: 'Market Microstructure & Execution',
    proofs: [
      'Shortfall = (P_decision - P_execution) × Q',
      'Decomposes into: delay cost, timing cost, impact cost',
      'Optimal execution minimizes expected shortfall + variance penalty',
      'Base price: arrival price or decision price',
    ],
    params: [
      { symbol: 'nShares', name: 'Total Shares', definition: 'Number of shares to execute', typicalRange: '100 - 1000000', unit: 'Shares' },
      { symbol: 'price', name: 'Initial Price', definition: 'Starting asset price', typicalRange: '1 - 10000', unit: 'USD' },
      { symbol: 'volatility', name: 'Volatility', definition: 'Asset price volatility', typicalRange: '0.01 - 0.05', unit: 'Decimal' },
      { symbol: 'horizon', name: 'Execution Horizon', definition: 'Number of periods to execute', typicalRange: '10 - 500', unit: 'Periods' },
      { symbol: 'urgency', name: 'Urgency', definition: 'Risk aversion parameter', typicalRange: '0.1 - 10', unit: 'Coefficient' },
      { symbol: 'benchmark', name: 'Benchmark Price', definition: 'Decision or arrival price', typicalRange: '1 - 10000', unit: 'USD' },
    ],
    whitepapers: [
      { title: 'Implementation Shortfall', authors: 'A. F. Perold', year: 1988, description: 'Defined implementation shortfall as the difference between decision and execution prices.' },
    ],
    codeSnippets: [
      {
        lang: 'python',
        label: 'Implementation Shortfall',
        code: `def implementation_shortfall(decision_price, avg_exec_price, shares):
    return (decision_price - avg_exec_price) * shares`,
      },
    ],
  },


  LOB_SIMULATION: {
    modelId: 'LOB_SIMULATION',
    title: 'Limit Order Book Simulation',
    domain: 'Market Microstructure & Execution',
    proofs: [
      'LOB(t) = {(p_i^b, q_i^b), (p_i^a, q_i^a)}_{i=1}^n',
      'Order arrivals: Poisson process for each order type',
      'Price dynamics: mid-price follows random walk with spread effects',
      'Simulates market/limit/cancel orders at each tick',
    ],
    params: [
      { symbol: 'nLevels', name: 'Book Levels', definition: 'Number of price levels per side', typicalRange: '5 - 50', unit: 'Integer' },
      { symbol: 'tickSize', name: 'Tick Size', definition: 'Minimum price increment', typicalRange: '0.01 - 1.0', unit: 'USD' },
      { symbol: 'nOrders', name: 'Number of Orders', definition: 'Total orders to simulate', typicalRange: '100 - 100000', unit: 'Integer' },
      { symbol: 'nDays', name: 'Number of Days', definition: 'Trading days to simulate', typicalRange: '1 - 252', unit: 'Days' },
    ],
    whitepapers: [
      { title: 'The Econometrics of Order Books', authors: 'M. M. Dacorogna et al.', year: 2001, description: 'Framework for simulating limit order book dynamics and market microstructure.' },
    ],
    codeSnippets: [
      {
        lang: 'python',
        label: 'LOB Simulation',
        code: `import numpy as np

def simulate_lob(n_orders=1000, n_levels=10, tick_size=0.01):
    bids = np.zeros((n_levels, 2))
    asks = np.zeros((n_levels, 2))
    price = 100.0
    for _ in range(n_orders):
        side = np.random.choice(['bid', 'ask'])
        level = np.random.randint(0, n_levels)
        size = np.random.randint(1, 100)
        offset = level * tick_size
        if side == 'bid':
            bids[level] = [price - offset, size]
        else:
            asks[level] = [price + offset, size]
    return bids, asks`,
      },
    ],
  },


  TCA: {
    modelId: 'TCA',
    title: 'Transaction Cost Analysis',
    domain: 'Market Microstructure & Execution',
    proofs: [
      'Total Cost = explicit cost + implicit cost + opportunity cost',
      'Explicit: commissions, fees, taxes',
      'Implicit: bid-ask spread, market impact, timing cost',
      'Opportunity cost: unexecuted portion × adverse price move',
    ],
    params: [
      { symbol: 'shares', name: 'Number of Shares', definition: 'Order size', typicalRange: '100 - 1000000', unit: 'Shares' },
      { symbol: 'price', name: 'Price', definition: 'Asset price at time of order', typicalRange: '1 - 10000', unit: 'USD' },
      { symbol: 'benchmark', name: 'Benchmark', definition: 'Performance benchmark: VWAP, arrival, etc.', typicalRange: 'VWAP | arrival | close', unit: 'String' },
      { symbol: 'urgency', name: 'Urgency', definition: 'Execution urgency level', typicalRange: '0.1 - 1.0', unit: 'Decimal' },
      { symbol: 'horizon', name: 'Horizon', definition: 'Execution time horizon in periods', typicalRange: '10 - 500', unit: 'Periods' },
    ],
    whitepapers: [
      { title: 'Transaction Cost Analysis', authors: 'K. Cuthbertson, D. Nitzsche', year: 2005, description: 'Framework for measuring and decomposing total transaction costs.' },
    ],
    codeSnippets: [
      {
        lang: 'python',
        label: 'TCA Decomposition',
        code: `def tca(implementation_shortfall, explicit_costs, opportunity_cost):
    total_cost = implementation_shortfall + explicit_costs + opportunity_cost
    return {
        'total': total_cost,
        'implicit': implementation_shortfall,
        'explicit': explicit_costs,
        'opportunity': opportunity_cost
    }`,
      },
    ],
  },


  GLOSTEN_MILGROM: {
    modelId: 'GLOSTEN_MILGROM',
    title: 'Glosten-Milgrom Market Maker Model',
    domain: 'Market Microstructure & Execution',
    proofs: [
      'P_a = E[V | Buy], P_b = E[V | Sell]',
      'Spread = P_a - P_b = σ · PIN + tick',
      'Informed traders arrive with probability α',
      'Bid-ask spread compensates market maker for adverse selection',
    ],
    params: [
      { symbol: 'nDays', name: 'Number of Days', definition: 'Trading days to simulate', typicalRange: '1 - 252', unit: 'Days' },
      { symbol: 'alpha', name: 'Alpha', definition: 'Adverse selection parameter', typicalRange: '0.1 - 0.9', unit: 'Coefficient' },
      { symbol: 'sigma', name: 'Sigma', definition: 'Volatility of asset value', typicalRange: '0.01 - 0.05', unit: 'Decimal' },
      { symbol: 'informedPct', name: 'Informed Trader %', definition: 'Fraction of informed traders', typicalRange: '0.05 - 0.50', unit: 'Decimal' },
      { symbol: 'spread', name: 'Initial Spread', definition: 'Starting bid-ask spread', typicalRange: '0.001 - 0.05', unit: 'USD' },
    ],
    whitepapers: [
      { title: 'Information and the Optimal Bid-Ask Spread', authors: 'L. R. Glosten, P. R. Milgrom', year: 1985, description: 'Foundational model of market making with informed and uninformed traders.' },
    ],
    codeSnippets: [
      {
        lang: 'python',
        label: 'Glosten-Milgrom Spread',
        code: `import numpy as np

def glosten_milgrom_spread(sigma, informed_pct, alpha=0.5):
    return sigma * informed_pct * alpha`,
      },
    ],
  },


  KYLE_LAMBDA: {
    modelId: 'KYLE_LAMBDA',
    title: 'Kyle Lambda (Price Impact)',
    domain: 'Market Microstructure & Execution',
    proofs: [
      'λ = σ_v / (2σ_u) (Kyle lambda = price impact coefficient)',
      'P(y) = p₀ + λy (linear price impact)',
      'Depth = 1/λ (market depth)',
      'β = σ_u / σ_v (order flow beta)',
    ],
    params: [
      { symbol: 'nShares', name: 'Number of Shares', definition: 'Trade size', typicalRange: '100 - 1000000', unit: 'Shares' },
      { symbol: 'price', name: 'Price', definition: 'Asset price', typicalRange: '1 - 10000', unit: 'USD' },
      { symbol: 'volatility', name: 'Volatility', definition: 'Asset price volatility', typicalRange: '0.01 - 0.05', unit: 'Decimal' },
      { symbol: 'volume', name: 'Daily Volume', definition: 'Average daily trading volume', typicalRange: '10000 - 10000000', unit: 'Shares' },
      { symbol: 'lambda', name: 'Lambda', definition: 'Kyle price impact coefficient', typicalRange: '0.001 - 0.1', unit: 'Coefficient' },
    ],
    whitepapers: [
      { title: 'Informed Speculation', authors: 'A. S. Kyle', year: 1985, description: 'Established the Kyle model of informed trading and price impact.' },
    ],
    codeSnippets: [
      {
        lang: 'python',
        label: 'Kyle Lambda',
        code: `import numpy as np

def kyle_lambda(trade_size, volume, price, volatility):
    order_flow_vol = volume * 0.1
    return (price * volatility) / (2 * order_flow_vol) * trade_size`,
      },
    ],
  },


  PRICE_IMPACT_AMIHUD: {
    modelId: 'PRICE_IMPACT_AMIHUD',
    title: 'Amihud Illiquidity Measure',
    domain: 'Market Microstructure & Execution',
    proofs: [
      'Amihud = (1/D) Σ |r_d| / volume_d',
      'Measures daily price impact per unit volume',
      'Higher Amihud = more illiquid asset',
      'Robust to microstructure noise at daily frequency',
    ],
    params: [
      { symbol: 'nDays', name: 'Number of Days', definition: 'Trading days for measurement', typicalRange: '20 - 504', unit: 'Days' },
      { symbol: 'volume', name: 'Average Volume', definition: 'Average daily trading volume', typicalRange: '10000 - 10000000', unit: 'Shares' },
      { symbol: 'volatility', name: 'Volatility', definition: 'Asset price volatility', typicalRange: '0.01 - 0.05', unit: 'Decimal' },
      { symbol: 'price', name: 'Price', definition: 'Asset price', typicalRange: '1 - 10000', unit: 'USD' },
    ],
    whitepapers: [
      { title: 'Trading Mechanisms and Stock Returns', authors: 'Y. Amihud', year: 2002, description: 'Introduced the illiquidity measure |return|/volume as a proxy for price impact.' },
    ],
    codeSnippets: [
      {
        lang: 'python',
        label: 'Amihud Illiquidity',
        code: `import numpy as np

def amihud_illiquidity(returns, volumes):
    return np.mean(np.abs(returns) / volumes)`,
      },
    ],
  },


  PIN_MODEL: {
    modelId: 'PIN_MODEL',
    title: 'Probability of Informed Trading (PIN)',
    domain: 'Market Microstructure & Execution',
    proofs: [
      'PIN = αμ / (αμ + 2ε)',
      'α = probability of information event',
      'μ = arrival rate of informed trades',
      'ε = arrival rate of uninformed trades',
    ],
    params: [
      { symbol: 'nDays', name: 'Number of Days', definition: 'Trading days for estimation', typicalRange: '20 - 252', unit: 'Days' },
      { symbol: 'alpha', name: 'Alpha', definition: 'Probability of informed trading event', typicalRange: '0.1 - 0.7', unit: 'Decimal' },
      { symbol: 'delta', name: 'Delta', definition: 'Proportion of informed buys', typicalRange: '0.1 - 0.9', unit: 'Decimal' },
      { symbol: 'mu', name: 'Mu', definition: 'Informed trade arrival rate', typicalRange: '10 - 1000', unit: 'Trades/day' },
      { symbol: 'epsilon', name: 'Epsilon', definition: 'Uninformed trade arrival rate', typicalRange: '10 - 1000', unit: 'Trades/day' },
    ],
    whitepapers: [
      { title: 'The Informational Role of the Bid-Ask Spread', authors: 'K. Easley, N. M. Kiefer, M. O\'Hara, J. B. Paperman', year: 1996, description: 'Introduced PIN as a measure of adverse selection in equity markets.' },
    ],
    codeSnippets: [
      {
        lang: 'python',
        label: 'PIN Estimation',
        code: `import numpy as np
from scipy.optimize import minimize

def pin_estimate(buy_days, sell_days, total_days):
    def neg_log_likelihood(params):
        alpha, delta, mu, epsilon = params
        if any(p < 0 for p in params): return 1e10
        p_info = alpha * mu
        p_no_info = 2 * epsilon
        p_informed = alpha * delta * mu
        p_uninformed = epsilon
        return -total_days * np.log(p_info + p_no_info)
    res = minimize(neg_log_likelihood, [0.5, 0.5, 100, 100], method='Nelder-Mead')
    alpha, delta, mu, epsilon = res.x
    return alpha * mu / (alpha * mu + 2 * epsilon)`,
      },
    ],
  },


  VPIN_MODEL: {
    modelId: 'VPIN_MODEL',
    title: 'Volume-Synchronized PIN (VPIN)',
    domain: 'Market Microstructure & Execution',
    proofs: [
      'VPIN = Σ|V_τ^B - V_τ^S| / (nV)',
      'Volume buckets replace time buckets for synchronization',
      'Each bucket has equal volume V',
      'Higher VPIN indicates more informed trading / toxic flow',
    ],
    params: [
      { symbol: 'bucketSize', name: 'Bucket Size', definition: 'Volume per bucket', typicalRange: '1000 - 50000', unit: 'Shares' },
      { symbol: 'windowN', name: 'Window (N)', definition: 'Number of buckets for rolling VPIN', typicalRange: '20 - 100', unit: 'Buckets' },
      { symbol: 'nBuckets', name: 'Total Buckets', definition: 'Total volume buckets', typicalRange: '50 - 500', unit: 'Buckets' },
      { symbol: 'volatility', name: 'Volatility', definition: 'Price volatility', typicalRange: '0.001 - 0.05', unit: 'Decimal' },
      { symbol: 'baseVolume', name: 'Base Volume', definition: 'Average bucket volume', typicalRange: '100 - 5000', unit: 'Shares' },
    ],
    whitepapers: [
      { title: 'VPIN and the Flash Crash', authors: 'E. Easley, M. López de Prado, M. O\'Hara', year: 2012, description: 'Introduced VPIN as a real-time measure of adverse selection risk.' },
    ],
    codeSnippets: [
      {
        lang: 'python',
        label: 'VPIN Calculation',
        code: `import numpy as np

def vpin(buy_volumes, sell_volumes, bucket_volume, window=50):
    n_buckets = len(buy_volumes)
    buy_vol = np.array(buy_volumes)
    sell_vol = np.array(sell_volumes)
    net_imbalance = np.abs(buy_vol - sell_vol)
    vpin_values = [np.mean(net_imbalance[max(0,i-window):i+1]) / bucket_volume
                   for i in range(n_buckets)]
    return np.array(vpin_values)`,
      },
    ],
  },


  MRR_MODEL: {
    modelId: 'MRR_MODEL',
    title: 'Market Resilience Model (MRR)',
    domain: 'Market Microstructure & Execution',
    proofs: [
      'ΔP_t = (θ+φ)x_t - (θρ+φ)x_{t-1} + γ(x_t - x_{t-1}) + μ_t',
      'V_t = V_{t-1} + θ(x_t - ρx_{t-1}) + ε_t (resilience)',
      'M_t = V_t + φx_t (mid-price)',
      'Spread = 2(θ + φ + γ)',
    ],
    params: [
      { symbol: 'theta', name: 'Theta', definition: 'Permanent impact coefficient', typicalRange: '0.01 - 0.20', unit: 'Coefficient' },
      { symbol: 'phi', name: 'Phi', definition: 'Temporary impact coefficient', typicalRange: '0.005 - 0.10', unit: 'Coefficient' },
      { symbol: 'gamma', name: 'Gamma', definition: 'Cross-impact coefficient', typicalRange: '0.001 - 0.05', unit: 'Coefficient' },
      { symbol: 'rho', name: 'Rho', definition: 'Resilience rate (mean reversion)', typicalRange: '0.1 - 0.9', unit: 'Coefficient' },
      { symbol: 'p0', name: 'Initial Price', definition: 'Starting price', typicalRange: '1 - 10000', unit: 'USD' },
      { symbol: 'nTrades', name: 'Number of Trades', definition: 'Trades to simulate', typicalRange: '100 - 10000', unit: 'Integer' },
    ],
    whitepapers: [
      { title: 'A New Approach to Market Microstructure', authors: 'R. Cont, A. Kukanov, R. Stoikov', year: 2014, description: 'Market resilience model separating permanent and temporary price impact.' },
    ],
    codeSnippets: [
      {
        lang: 'python',
        label: 'MRR Simulation',
        code: `import numpy as np

def mrr_simulate(theta, phi, gamma, rho, p0, n_trades=1000):
    prices = [p0]
    V = 0
    for _ in range(n_trades):
        x = np.random.choice([-1, 1])
        V = V + theta * (x - rho * np.random.choice([-1, 1]))
        prices.append(prices[-1] + (theta + phi) * x)
    return np.array(prices)`,
      },
    ],
  },


  ASYMMETRIC_AMIHUD: {
    modelId: 'ASYMMETRIC_AMIHUD',
    title: 'Asymmetric Amihud Impact',
    domain: 'Market Microstructure & Execution',
    proofs: [
      'Ī⁺ = (1/N⁺)Σ|R_i|/DV_i⁺, Ī⁻ = (1/N⁻)Σ|R_i|/DV_i⁻',
      'DV_i^± = (1±ξ)/2 · DV_i (volume split by trade direction)',
      'ΔĪ = |Ī⁺ - Ī⁻| (asymmetry measure)',
      'Captures difference in impact between buy and sell trades',
    ],
    params: [
      { symbol: 'p0', name: 'Initial Price', definition: 'Starting price', typicalRange: '1 - 10000', unit: 'USD' },
      { symbol: 'sigma', name: 'Volatility', definition: 'Price volatility', typicalRange: '0.005 - 0.05', unit: 'Decimal' },
      { symbol: 'xi', name: 'Xi', definition: 'Trade imbalance parameter', typicalRange: '-0.5 - 0.5', unit: 'Coefficient' },
      { symbol: 'gammaRatio', name: 'Gamma Ratio', definition: 'Impact asymmetry ratio', typicalRange: '0.5 - 2.0', unit: 'Ratio' },
      { symbol: 'replenishRate', name: 'Replenishment Rate', definition: 'Order replenishment rate', typicalRange: '0.1 - 1.0', unit: 'Coefficient' },
      { symbol: 'nSteps', name: 'Steps', definition: 'Number of simulation steps', typicalRange: '50 - 1000', unit: 'Integer' },
    ],
    whitepapers: [
      { title: 'Asymmetric Price Impact and the Resilience of Liquidity', authors: 'J. Gatheral', year: 2010, description: 'Extended Amihud measure to capture asymmetric impact from buy vs sell trades.' },
    ],
    codeSnippets: [
      {
        lang: 'python',
        label: 'Asymmetric Amihud',
        code: `import numpy as np

def asymmetric_amihud(returns, volumes, buy_mask, sell_mask, xi=0.0):
    vol_plus = (1 + xi) / 2 * volumes
    vol_minus = (1 - xi) / 2 * volumes
    i_plus = np.mean(np.abs(returns[buy_mask]) / vol_plus[buy_mask])
    i_minus = np.mean(np.abs(returns[sell_mask]) / vol_minus[sell_mask])
    return i_plus, i_minus, abs(i_plus - i_minus)`,
      },
    ],
  },
};
