// ============================================================================
// Academy dossier — ALMGREN_CHRISS
// ============================================================================
import type { AcademyDossier } from '../index';
import { DOMAIN_COLORS } from '../../../shared/types/newModels';

const dossier: AcademyDossier = {
  id: 'ALMGREN_CHRISS',
  name: 'Almgren-Chriss Framework',
  domain: 'Market Microstructure & Execution',
  domainColor: DOMAIN_COLORS['Market Microstructure & Execution'],
  theoreticalContext: `The Almgren-Chriss (AC) optimal execution framework, introduced by Robert Almgren and Neil Chriss in their 2001 paper "Optimal Execution of Portfolio Transactions," provides a continuous-time mathematical model for minimizing the cost of trading large block orders. The model decomposes total execution cost into two components: market impact (the price movement caused by the trade itself) and timing risk (the cost of adverse price movements during the execution window). The trader chooses an execution trajectory that balances these competing forces — trading slowly minimizes impact but increases exposure to stochastic price fluctuations, while trading rapidly reduces timing risk but amplifies market impact costs. The AC framework derives a closed-form optimal strategy that is linear in time (VWAP-like) for neutral risk preferences, becoming more aggressive (front-loaded) for risk-averse traders and more passive (back-loaded) for risk-seeking traders. This model is the theoretical cornerstone for algorithmic execution desks, serving as the basis for implementation shortfall algorithms and transaction cost analysis (TCA) benchmarks used across institutional trading.`,
  baselineAssumptions: [
    'The underlying asset price follows an arithmetic Brownian motion with no drift during the execution period.',
    'Permanent market impact is proportional to the total order size and independent of the trading trajectory.',
    'Temporary market impact depends linearly on the instantaneous trading rate (Almgren-Chriss linear impact model).',
    'The trader has no private information; execution is motivated solely by portfolio rebalancing or liquidity needs.',
    'The execution horizon T is fixed and known in advance, with no early or late completion penalties.',
    'The trader is a price-taker whose order flow does not alter the structural market impact function itself.',
    'Continuous trading is possible with no minimum trade size or discrete order quantity restrictions.',
    'The variance of the asset price scales linearly with time (i.e., i.i.d. Gaussian increments).',
  ],
  mathematicalFoundation: [
    'S_t = S_0 + \\sigma W_t - \\int_0^t g(\\dot{x}_\\tau) d\\tau - \\int_0^t h(\\dot{x}_\\tau) dW_\\tau^* \\quad \\text{(price dynamics)}',
    'x_t = X - \\int_0^t \\dot{x}_\\tau d\\tau \\quad \\text{(remaining inventory)}',
    'C_t = \\int_0^t \\dot{x}_\\tau (S_\\tau - S_0) d\\tau \\quad \\text{(cumulative execution cost)}',
    "\\mathcal{L}(\\dot{x}_t) = \\mathbb{E}[C_T] + \\lambda \\text{Var}[C_T] \\quad \\text{(mean-variance objective)}",
    "\\dot{x}_t^* = \\frac{\\kappa X (e^{\\kappa(T-t)} + e^{-\\kappa(T-t)})}{e^{\\kappa T} - e^{-\\kappa T}} \\quad \\text{(optimal trading rate)}",
    '\\kappa = \\sqrt{\\frac{\\lambda \\sigma^2}{\\eta}} \\quad \\text{(urgency parameter)}',
    'C_{T}^{\\text{total}} = \\frac{1}{2} \\gamma X^2 + \\frac{\\eta X^2}{T} \\cdot \\frac{\\zeta T}{2} \\coth\\left(\\frac{\\zeta T}{2}\\right) \\quad \\text{(total cost for optimal strategy)}',
    '\\text{Implementation Shortfall} = \\sum_{i=1}^N |\\dot{x}_i| \\cdot (P_i - S_0) + \\text{opportunity cost}',
  ],
  implementationCode: `import numpy as np
from typing import Optional

def almgren_chriss_optimal_trajectory(X: float, T: float, sigma: float,
                                       eta: float, gamma_perm: float,
                                       lambda_risk: float, n_slices: int = 100):
    \"\"\"
    Compute the optimal Almgren-Chriss execution trajectory.

    Parameters
    ----------
    X           : float  — total shares to execute (positive = sell, negative = buy)
    T           : float  — execution horizon in days (e.g., 1.0 = one day)
    sigma       : float  — daily volatility of (e.g., 0.02 for 2% daily vol)
    eta         : float  — temporary impact coefficient
    gamma_perm  : float  — permanent impact coefficient
    lambda_risk : float  — risk aversion parameter
    n_slices    : int    — number of time slices (default 100)

    Returns
    -------
    dict with: times, trade_rate, remaining_inventory, cum_cost, total_cost
    \"\"\"
    dt = T / n_slices
    times = np.linspace(0, T, n_slices + 1)

    # Urgency parameter
    kappa = np.sqrt(lambda_risk * sigma ** 2 / eta) if eta > 0 else 0.0

    # Optimal trade rate (shares per unit time)
    if kappa > 0:
        trade_rate = np.zeros(n_slices)
        for i in range(n_slices):
            t = i * dt
            num = kappa * X * (np.exp(kappa * (T - t)) + np.exp(-kappa * (T - t)))
            den = np.exp(kappa * T) - np.exp(-kappa * T)
            trade_rate[i] = num / den
    else:
        trade_rate = np.full(n_slices, X / T)

    # Remaining inventory
    inventory = np.zeros(n_slices + 1)
    inventory[0] = X
    for i in range(n_slices):
        inventory[i + 1] = inventory[i] - trade_rate[i] * dt

    # Cost components
    perm_cost = 0.5 * gamma_perm * X ** 2
    temp_cost = np.sum(trade_rate ** 2) * eta * dt
    risk_cost = lambda_risk * sigma ** 2 * np.sum(inventory[:-1] ** 2) * dt

    return {
        "times": times, "trade_rate": trade_rate, "inventory": inventory,
        "permanent_cost": perm_cost, "temporary_cost": temp_cost,
        "risk_cost": risk_cost, "total_cost": perm_cost + temp_cost + risk_cost,
        "kappa": kappa, "n_slices": n_slices
    }

def implementation_shortfall(prices: np.ndarray, executions: np.ndarray,
                             decision_price: float, shares: np.ndarray) -> dict:
    \"\"\"
    Compute implementation shortfall from executed trades.
    \"\"\"
    total_shares = np.sum(shares)
    cash_flow = np.sum(shares * prices)
    avg_price = cash_flow / total_shares
    shortfall = (avg_price - decision_price) * total_shares
    benchmark = decision_price * total_shares

    return {
        "avg_exec_price": avg_price, "total_shortfall": shortfall,
        "shortfall_bps": shortfall / benchmark * 10000,
        "total_cash": cash_flow, "total_shares": total_shares
    }

def vwap_schedule(volume_profile: np.ndarray, total_shares: float) -> np.ndarray:
    \"\"\"
    Generate a VWAP execution schedule following historical volume distribution.
    volume_profile: array of length n_slices summing to 1.0
    \"\"\"
    return total_shares * volume_profile / np.sum(volume_profile)`,
  inputOutputSpec: [
    { input: 'X — total number of shares to execute (positive = sell, negative = buy)', output: 'times — array of time grid points from 0 to T' },
    { input: 'T — execution horizon in days', output: 'trade_rate — optimal number of shares to trade per unit time at each slice' },
    { input: 'sigma — daily asset volatility (e.g., 0.02 for 2%)', output: 'inventory — remaining shares to execute at each time point' },
    { input: 'eta — temporary market impact coefficient', output: 'permanent_cost — cost from permanent price impact (gamma * X^2 / 2)' },
    { input: 'gamma_perm — permanent impact coefficient', output: 'temporary_cost — cost from temporary impact (eta * sum(trade_rate^2) * dt)' },
    { input: 'lambda_risk — risk aversion parameter (higher = faster execution)', output: 'risk_cost — timing risk cost (lambda * sigma^2 * sum(inventory^2) * dt)' },
    { input: 'n_slices — discretization of trading horizon', output: 'total_cost — sum of permanent, temporary, and risk costs' },
  ],
  failureModes: [
    { condition: 'Zero volatility input (sigma = 0)', consequence: 'Urgency parameter kappa = 0; the model predicts infinite execution horizon with zero timing risk', mitigation: 'Floor sigma at a minimum of 1e-4; use a minimum urgency parameter kappa_min = 0.1 to ensure finite solutions' },
    { condition: 'Very high risk aversion (lambda -> inf)', consequence: 'Optimal strategy approaches instantaneous execution; temporary impact cost diverges to infinity', mitigation: 'Cap lambda at a reasonable upper bound based on asset volatility and typical execution size; use the continuous-time limit to check feasibility' },
    { condition: 'Intraday volume profile is non-uniform', consequence: 'The constant-volatility AC model assumes uniform trading volume, whereas volume is typically U-shaped intraday', mitigation: 'Extend to AC with time-dependent impact parameters (eta(t), sigma(t)) calibrated to the historical intraday volume curve' },
    { condition: 'Multiple correlated assets traded simultaneously', consequence: 'The single-asset AC model ignores cross-impact where trading one asset affects another\'s price', mitigation: 'Use the multivariate AC framework with a cross-impact matrix (asymmetric) and vector-valued inventory processes' },
    { condition: 'Discrete order book constraints (minimum lot sizes)', consequence: 'The continuous trade rate solution cannot be realized exactly; discretization introduces tracking error', mitigation: 'Round optimal trade rates to nearest lot size while maintaining total order size; add a minimum trade size constraint to the optimization' },
    { condition: 'Latency and delayed fills', consequence: 'Trade executions happen at prices different from the assumed frictionless continuous process', mitigation: 'Add a stochastic fill delay model; incorporate limit order execution probability as a function of distance from the mid-price' },
  ],
};

export default dossier;
