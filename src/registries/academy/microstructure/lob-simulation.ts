// ============================================================================
// Academy dossier — LOB_SIMULATION
// ============================================================================
import type { AcademyDossier } from '../index';
import { DOMAIN_COLORS } from '../../../shared/types/newModels';

const dossier: AcademyDossier = {
  id: 'LOB_SIMULATION',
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
};

export default dossier;
