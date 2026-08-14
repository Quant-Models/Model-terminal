// ============================================================================
// Academy dossier — MRR_MODEL
// ============================================================================
import type { AcademyDossier } from '../index';
import { DOMAIN_COLORS } from '../../../shared/types/newModels';

const dossier: AcademyDossier = {
  id: 'MRR_MODEL',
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
};

export default dossier;
