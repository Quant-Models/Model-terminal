// ============================================================================
// Academy dossier — CVAR
// ============================================================================
import type { AcademyDossier } from '../index';
import { DOMAIN_COLORS } from '../../../shared/types/newModels';

const dossier: AcademyDossier = {
  id: 'CVAR',
  name: 'Expected Shortfall (ES / CVaR)',
  domain: 'Portfolio Construction & Risk Management',
  domainColor: DOMAIN_COLORS['Portfolio Construction & Risk Management'],
  theoreticalContext: `Conditional Value at Risk (CVaR), also known as Expected Shortfall (ES) or Tail VaR, was formalized by Artzner et al. (1999) and Rockafellar and Uryasev (2000) as a coherent risk measure that addresses VaR's failure of sub-additivity. While VaR identifies the loss threshold at a given confidence level, CVaR measures the expected loss conditional on the loss exceeding the VaR threshold — capturing the entire tail of the loss distribution rather than a single quantile point. Formally, CVaR_α = −E[R | R ≤ −VaR_α], which for N simulated scenarios reduces to the average of the α-fraction worst losses. CVaR is the preferred risk measure under the Basel Committee's Fundamental Review of the Trading Book (FRTB, 2016), which mandated the transition from VaR to ES as the basis for market risk capital charges precisely because ES captures tail severity rather than merely tail probability. The practical advantage of CVaR is that it is a convex function of portfolio weights, making it directly compatible with convex optimization for portfolio construction and risk budgeting without the need for scenario enumeration or linearization.`,
  baselineAssumptions: [
    'The loss distribution has a well-defined left tail with finite mean — CVaR exists even when the distribution has excess kurtosis.',
    'The number of Monte Carlo scenarios N is sufficiently large that the empirical tail average converges to the true conditional expectation.',
    'Scenarios are drawn from the true return distribution or a validated model — misspecification of the generating process biases CVaR estimation.',
    'The confidence level α ∈ (0, 1) is chosen to balance tail focus (high α) with statistical precision (lower α provides more tail observations).',
    'Returns are i.i.d. over the simulation horizon, so the empirical CVaR is a consistent estimator of the population CVaR.',
    'The target return R_t is used for downside deviation calculations in Sortino-related analyses but does not directly affect the CVaR definition.',
  ],
  mathematicalFoundation: [
    '\\text{CVaR}_\\alpha = -\\mathbb{E}[R \\mid R \\leq -\\text{VaR}_\\alpha]',
    '\\text{CVaR}_\\alpha = -\\frac{1}{\\lfloor N\\alpha \\rfloor} \\sum_{i=1}^{\\lfloor N\\alpha \\rfloor} r_{(i)} \\quad \\text{(empirical tail average)}',
    '\\text{CVaR}_\\alpha = -\\frac{1}{\\alpha} \\int_0^\\alpha F^{-1}(p) \\, dp \\quad \\text{(integral form)}',
    '\\text{Tail Ratio} = \\frac{\\text{CVaR}_\\alpha}{\\text{VaR}_\\alpha} \\geq 1 \\quad \\text{(always ≥ 1 for continuous distributions)}',
    '\\text{Shortfall Probability} = \\frac{\\lfloor N\\alpha \\rfloor}{N} \\quad \\text{(empirical exceedance frequency)}',
    '\\text{CVaR}_\\alpha \\geq \\text{VaR}_\\alpha \\quad \\text{(CVaR always ≥ VaR for continuous distributions)}',
  ],
  implementationCode: `import numpy as np
from scipy import stats

def conditional_value_at_risk(
    returns: np.ndarray = None,
    mu: float = 0.0,
    sigma: float = 0.01,
    confidence: float = 0.95,
    n_simulations: int = 100000,
    horizon: int = 10,
    portfolio_value: float = 1_000_000,
    target_return: float = 0.0,
    seed: int = 42,
) -> dict:
    """
    Expected Shortfall / CVaR computation via Monte Carlo.

    Parameters
    ----------
    returns         : np.ndarray — historical returns (if provided, uses empirical)
    mu              : float      — daily expected return (used if returns=None)
    sigma           : float      — daily return standard deviation
    confidence      : float      — confidence level α (e.g. 0.95)
    n_simulations   : int        — number of Monte Carlo scenarios
    horizon         : int        — holding period in days
    portfolio_value : float      — total portfolio value in dollars
    target_return   : float      — minimum acceptable return (MAR)
    seed            : int        — random seed

    Returns
    -------
    dict with: cvar, var, tail_ratio, shortfall_prob, cvar_dollar, scenarios
    """
    rng = np.random.default_rng(seed)

    if returns is not None and len(returns) > 0:
        # Historical simulation
        if horizon > 1:
            cum_returns = np.array([
                np.prod(1 + returns[i:i+horizon]) - 1
                for i in range(len(returns) - horizon + 1)
            ])
        else:
            cum_returns = returns.copy()
        losses = -cum_returns
    else:
        # Parametric Monte Carlo
        daily_returns = rng.normal(mu, sigma, size=(n_simulations, horizon))
        cum_returns = np.prod(1 + daily_returns, axis=1) - 1
        losses = -cum_returns

    sorted_losses = np.sort(losses)
    n_tail = max(1, int(np.floor(confidence * len(sorted_losses))))
    var_threshold = sorted_losses[n_tail - 1]

    tail_losses = sorted_losses[:n_tail]
    cvar = tail_losses.mean()

    cvar_dollar = cvar * portfolio_value
    var_dollar = var_threshold * portfolio_value
    tail_ratio = cvar / var_threshold if var_threshold != 0 else 1.0
    shortfall_prob = np.mean(losses > var_threshold)

    # Downside deviation relative to target
    downside = losses[losses > target_return] - target_return
    downside_dev = np.sqrt(np.mean(downside ** 2)) if len(downside) > 0 else 0.0

    return {
        "cvar": cvar,
        "var": var_threshold,
        "cvar_dollar": cvar_dollar,
        "var_dollar": var_dollar,
        "tail_ratio": tail_ratio,
        "shortfall_prob": shortfall_prob,
        "downside_deviation": downside_dev,
        "n_tail_scenarios": n_tail,
        "losses": losses,
    }
`,
  inputOutputSpec: [
    { input: 'returns — historical return series for empirical CVaR (optional; uses MC if None)', output: 'cvar — Expected Shortfall as a fraction of portfolio value at confidence level α' },
    { input: 'mu, sigma — daily return mean and standard deviation for parametric MC', output: 'var — Value at Risk threshold at the same confidence level' },
    { input: 'confidence — probability threshold α (e.g. 0.95 means 5% worst-case tail)', output: 'cvar_dollar — Expected Shortfall in dollar terms (cvar × portfolio_value)' },
    { input: 'n_simulations — number of Monte Carlo scenarios (higher = more precise tail)', output: 'tail_ratio — ratio CVaR/VaR indicating tail heaviness (≥ 1 always)' },
    { input: 'horizon — holding period in trading days', output: 'shortfall_prob — actual empirical frequency of losses exceeding VaR' },
    { input: 'portfolio_value — current portfolio value for dollar-denominated risk metrics', output: 'losses — full array of simulated or empirical losses for further analysis' },
  ],
  failureModes: [
    { condition: 'Very few tail observations in sample (n_tail < 30)', consequence: 'CVaR estimate has high standard error; confidence intervals are too wide for practical use', mitigation: 'Increase n_simulations to ≥ 100,000; use extreme value theory (POT method) to fit the tail analytically with fewer observations' },
    { condition: 'Return distribution has heavy tails (Student-t with ν < 4)', consequence: 'Empirical CVaR systematically underestimates true tail severity because sample tail is truncated', mitigation: 'Fit a Student-t or Generalized Pareto to the tail and compute CVaR analytically from the fitted distribution' },
    { condition: 'Confidence level α is too high (α > 0.999)', consequence: 'Only a handful of scenarios exceed the threshold; CVaR becomes dominated by the single worst observation', mitigation: 'Use α ≤ 0.99 for practical risk management; supplement with EVT-based extreme quantile estimation for α > 0.99' },
    { condition: 'Non-stationary volatility in the simulation window', consequence: 'CVaR is computed at an average volatility level that misrepresents current risk regime', mitigation: 'Use GARCH-conditional volatility to scale scenarios; weight recent observations more heavily with exponential decay' },
    { condition: 'Portfolio contains highly convex instruments (options near expiry)', consequence: 'Scenario-based CVaR misses nonlinear payoff effects that dominate the true tail', mitigation: 'Revalue options under each scenario using full pricing models; apply Delta-Gamma approximation as a minimum' },
  ],
};

export default dossier;
