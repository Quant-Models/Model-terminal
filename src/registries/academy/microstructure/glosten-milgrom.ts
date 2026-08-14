// ============================================================================
// Academy dossier — GLOSTEN_MILGROM
// ============================================================================
import type { AcademyDossier } from '../index';
import { DOMAIN_COLORS } from '../../../shared/types/newModels';

const dossier: AcademyDossier = {
  id: 'GLOSTEN_MILGROM',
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
};

export default dossier;
