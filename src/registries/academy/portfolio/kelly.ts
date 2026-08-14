// ============================================================================
// Academy dossier — KELLY
// ============================================================================
import type { AcademyDossier } from '../index';
import { DOMAIN_COLORS } from '../../../shared/types/newModels';

const dossier: AcademyDossier = {
  id: 'KELLY',
  name: 'Kelly Criterion',
  domain: 'Portfolio Construction & Risk Management',
  domainColor: DOMAIN_COLORS['Portfolio Construction & Risk Management'],
  theoreticalContext: `The Kelly Criterion, introduced by John Larry Kelly Jr. in 1956 at Bell Labs and applied to financial portfolio sizing by Edward Thorp in the 1960s, determines the optimal fraction of capital to allocate to each bet or investment in order to maximize the long-run geometric growth rate of wealth. The fundamental insight is that maximizing expected logarithmic wealth is equivalent to maximizing the expected compound growth rate, and the optimal bet fraction f* = (bp − q)/b balances the growth benefit of leverage against the ruin risk of over-betting. For continuous normally-distributed returns, the Kelly fraction simplifies to f* = μ/σ², which has an elegant interpretation: bet proportionally to the Sharpe ratio squared. Full Kelly is theoretically optimal but impractically aggressive — in real markets, estimation error in (μ, σ²) and non-Gaussian tail risk cause full Kelly to produce excessive drawdowns. Consequently, practitioners typically deploy "half-Kelly" (f*/2), sacrificing approximately 25% of the theoretical growth rate in exchange for dramatically reduced volatility and drawdown depth. The Kelly Criterion remains foundational in professional gambling, trading desk position sizing, and portfolio construction for systematic strategies where growth-optimal capital allocation is the primary objective.`,
  baselineAssumptions: [
    'The win probability p and payoff odds b are known with certainty (no estimation error in p or b).',
    'Bets are independent and identically distributed — no serial correlation or regime dependence in outcomes.',
    'The objective is to maximize the expected logarithmic growth rate of wealth (equivalently, the geometric mean return).',
    'Fractional betting is permitted — capital can be allocated to any fraction f ∈ [0, 1] continuously.',
    'No borrowing constraints or margin limits — leverage up to f > 1 is theoretically allowed (though impractical).',
    'The bankroll is large relative to individual bet size, so the Kelly fraction approximation remains valid without discrete-lot rounding.',
  ],
  mathematicalFoundation: [
    'f^* = \\frac{bp - q}{b} = \\frac{p}{a} - \\frac{q}{b} \\quad \\text{(discrete Kelly fraction)}',
    'f^* = \\frac{\\mu}{\\sigma^2} \\quad \\text{(continuous/Gaussian Kelly fraction)}',
    'g^* = p \\ln(1 + bf^*) + q \\ln(1 - af^*) \\quad \\text{(optimal growth rate)}',
    'g(f) = p \\ln(1 + bf) + q \\ln(1 - af) \\quad \\text{(growth rate as function of f)}',
    '\\text{Half-Kelly}: \\; f_{0.5} = \\frac{f^*}{2}, \\quad g_{0.5} \\approx 0.75 \\, g^* \\quad \\text{(75% growth at 50% risk)}',
    '\\text{Ruin Probability} = \\left(\\frac{q}{p}\\right)^{C/b} \\quad \\text{(probability of reaching zero bankroll)}',
  ],
  implementationCode: `import numpy as np
from scipy.optimize import minimize_scalar

def kelly_criterion(
    win_prob: float,
    odds_ratio: float,
    risk_free_rate: float = 0.0,
    total_capital: float = 100_000,
    n_simulations: int = 10_000,
    n_periods: int = 252,
    seed: int = 42,
) -> dict:
    """
    Kelly Criterion position sizing and growth simulation.

    Parameters
    ----------
    win_prob      : float — probability of winning each bet
    odds_ratio    : float — net odds received on win (profit per unit wagered)
    risk_free_rate: float — annual risk-free rate for opportunity cost comparison
    total_capital : float — initial bankroll
    n_simulations : int   — Monte Carlo simulation paths
    n_periods     : int   — number of betting periods to simulate
    seed          : int   — random seed

    Returns
    -------
    dict with: f_star, f_half, growth_rate, growth_half, ruin_prob, simulations
    """
    p = win_prob
    q = 1 - p
    b = odds_ratio
    loss_frac = 1.0  # lose the amount wagered

    # Discrete Kelly fraction
    f_star = (b * p - q) / b
    f_half = f_star / 2.0

    # Optimal growth rate
    g_star = p * np.log(1 + b * f_star) + q * np.log(1 - loss_frac * f_star)
    g_half = p * np.log(1 + b * f_half) + q * np.log(1 - loss_frac * f_half)

    # Continuous Kelly (Gaussian approximation)
    f_continuous = p * b - q  # simplified for unit loss fraction

    # Ruin probability approximation
    if p != q:
        ruin_prob = (q / p) ** (total_capital / (b * total_capital * f_star + 1e-12))
    else:
        ruin_prob = 0.5

    # Monte Carlo capital simulations
    rng = np.random.default_rng(seed)
    bets = rng.random((n_simulations, n_periods))
    wins = bets < p  # boolean win mask

    def simulate(frac):
        capital = np.full(n_simulations, float(total_capital))
        history = np.zeros((n_simulations, n_periods + 1))
        history[:, 0] = total_capital
        for t in range(n_periods):
            wager = capital * frac
            pnl = np.where(wins[:, t], wager * b, -wager * loss_frac)
            capital = capital + pnl
            capital = np.maximum(capital, 0)
            history[:, t + 1] = capital
        return history

    sim_kelly = simulate(f_star)
    sim_half = simulate(f_half)
    sim_conservative = simulate(f_star * 0.25)

    return {
        "f_star": f_star,
        "f_half": f_half,
        "growth_rate": g_star,
        "growth_half": g_half,
        "growth_conservative": p * np.log(1 + b * f_star * 0.25) + q * np.log(1 - loss_frac * f_star * 0.25),
        "ruin_prob": ruin_prob,
        "simulations_kelly": sim_kelly,
        "simulations_half": sim_half,
        "simulations_conservative": sim_conservative,
        "terminal_median_kelly": np.median(sim_kelly[:, -1]),
        "terminal_median_half": np.median(sim_half[:, -1]),
    }
`,
  inputOutputSpec: [
    { input: 'win_prob — probability of a winning outcome on each independent bet (p)', output: 'f_star — optimal Kelly fraction of bankroll to wager on each bet' },
    { input: 'odds_ratio — net profit per unit wagered on a win (b)', output: 'f_half — conservative half-Kelly fraction for practical deployment' },
    { input: 'risk_free_rate — annual risk-free rate for opportunity cost comparison', output: 'growth_rate — maximum expected logarithmic growth rate per period' },
    { input: 'total_capital — initial bankroll size in dollars', output: 'ruin_prob — approximate probability of hitting zero bankroll' },
    { input: 'n_simulations — number of Monte Carlo capital paths to simulate', output: 'simulations_kelly — full capital path histories under full Kelly sizing' },
    { input: 'n_periods — number of betting periods per simulation', output: 'terminal_median_half — median terminal wealth under half-Kelly' },
  ],
  failureModes: [
    { condition: 'Estimated win probability p has error > 5% from true value', consequence: 'Full Kelly over-bets when p is overestimated; geometric growth becomes negative and drawdowns are catastrophic', mitigation: 'Use half-Kelly or quarter-Kelly to create a margin of safety; apply Bayesian estimation of p with a conjugate Beta prior' },
    { condition: 'Bets are not independent (serial correlation present)', consequence: 'Growth rate formula is invalid; consecutive losses cluster and trigger ruin faster than Kelly predicts', mitigation: 'Detect autocorrelation via Ljung-Box test; use portfolio-level Kelly with covariance-adjusted expected returns instead of standalone bet Kelly' },
    { condition: 'Non-Gaussian payoff distribution (fat tails, skewness)', consequence: 'Gaussian Kelly fraction f* = μ/σ² overallocates to fat-tailed strategies; ruin probability is underestimated', mitigation: 'Use the discrete Kelly formula f* = (bp − q)/b which is distribution-free for binary outcomes; apply CVaR constraint on maximum drawdown' },
    { condition: 'Fractional position sizes are not implementable (discrete lots)', consequence: 'Rounding to the nearest lot introduces tracking error against the theoretical Kelly fraction', mitigation: 'Round f down to the nearest implementable lot size; use the 25% Kelly fraction which is robust to 5–10% sizing error' },
    { condition: 'Market regime change alters (p, b) mid-strategy', consequence: 'Kelly fraction computed for the wrong regime is wildly miscalibrated; strategy bleeds capital during the transition', mitigation: 'Use rolling Bayesian estimates of p with an exponential decay weight; implement automatic de-levering when growth rate falls below risk-free rate' },
  ],
};

export default dossier;
