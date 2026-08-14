// ============================================================================
// Academy dossier — OU_PROCESS
// ============================================================================
import type { AcademyDossier } from '../index';
import { DOMAIN_COLORS } from '../../../shared/types/newModels';

const dossier: AcademyDossier = {
  id: 'OU_PROCESS',
  name: 'Ornstein-Uhlenbeck (OU) Process',
  domain: 'Statistical Arbitrage & Econometrics',
  domainColor: DOMAIN_COLORS['Statistical Arbitrage & Econometrics'],
  theoreticalContext: `The Ornstein-Uhlenbeck (OU) process is a continuous-time stochastic process that describes mean-reverting dynamics. First studied by Leonard Ornstein and George Uhlenbeck (1930) in the context of Brownian motion with friction, it was introduced to financial economics by Fischer Black (1976) for modeling interest rates and later adapted for pairs trading by Robert Elliott and others. The process is characterized by a deterministic drift term that pulls the state variable toward its long-run mean at a speed proportional to the current deviation, superimposed with Gaussian random shocks. In statistical arbitrage, the OU process is the foundational model for pairs trading: the spread between two cointegrated assets is modeled as mean-reverting, and trading signals are generated when the spread crosses thresholds calibrated to the process parameters. The analytical tractability of the OU process — with known conditional distribution, first-passage-time densities, and closed-form likelihood for maximum-likelihood estimation — makes it the canonical model for mean-reversion strategies in both equities and fixed-income markets.`,
  baselineAssumptions: [
    'The state variable (spread, interest rate, or log-price) follows a continuous-time Markov process with Gaussian innovations.',
    'The long-run mean level μ is constant and known (or estimable) over the relevant trading horizon.',
    'The speed of mean reversion θ is positive and constant, ensuring stationarity of the process.',
    'The instantaneous volatility σ is constant, with no volatility clustering or regime-dependent dispersion.',
    'Observations occur at discrete equally spaced intervals for consistent parameter estimation via Euler-Maruyama discretization.',
    'The process is statistically stationary: unconditional mean, variance, and autocorrelation structure are time-invariant.',
    'No jump components or non-linear drift — the linear drift specification implies symmetric mean reversion regardless of distance from the mean.',
    'The residual (innovation) in the discretized process is normally distributed with zero mean and constant variance.',
  ],
  mathematicalFoundation: [
    'dX_t = \\theta(\\mu - X_t)dt + \\sigma dW_t',
    'X_t = X_0 e^{-\\theta t} + \\mu(1 - e^{-\\theta t}) + \\sigma \\int_0^t e^{-\\theta(t-s)} dW_s',
    '\\mathbb{E}[X_t | X_0] = X_0 e^{-\\theta t} + \\mu(1 - e^{-\\theta t})',
    '\\text{Var}[X_t | X_0] = \\frac{\\sigma^2}{2\\theta}(1 - e^{-2\\theta t})',
    '\\text{Corr}(X_t, X_{t+\\tau}) = e^{-\\theta\\tau} \\quad \\text{(exponential autocorrelation decay)}',
    'X_{t+\\Delta} = X_t e^{-\\theta\\Delta} + \\mu(1 - e^{-\\theta\\Delta}) + \\epsilon_t, \\quad \\epsilon_t \\sim \\mathcal{N}\\left(0, \\frac{\\sigma^2(1 - e^{-2\\theta\\Delta})}{2\\theta}\\right)',
    '\\hat{\\theta} = -\\frac{\\log(\\hat{\\phi})}{\\Delta} \\quad \\text{where } \\hat{\\phi} \\text{ is OLS estimate of AR(1) coefficient}',
    '\\sigma_{\\text{eq}} = \\sqrt{\\frac{\\sigma^2}{2\\theta}} \\quad \\text{(unconditional standard deviation of stationary distribution)}',
  ],
  implementationCode: `import numpy as np
from scipy import stats

def ou_mle(spread: np.ndarray, dt: float = 1.0):
    \"\"\"
    Maximum-likelihood estimation of OU process parameters.

    Parameters
    ----------
    spread : np.ndarray  — observed time series of the spread or state variable
    dt     : float      — time step between observations (1 = daily)

    Returns
    -------
    dict with keys: theta (mean reversion speed), mu (long-run mean),
                    sigma (instantaneous vol), sigma_eq (stationary vol),
                    half_life (mean reversion half-life in periods)
    \"\"\"
    n = len(spread) - 1
    x_prev = spread[:-1]
    x_curr = spread[1:]

    # OLS regression: x_curr = a + b*x_prev + noise
    X = np.column_stack([np.ones(n), x_prev])
    coef, residuals, rank, s = np.linalg.lstsq(X, x_curr, rcond=None)
    a, b = coef[0], coef[1]

    mu = a / (1.0 - b)
    theta = -np.log(b) / dt

    # Residual standard deviation
    residuals_vec = x_curr - (a + b * x_prev)
    sigma_eps = np.std(residuals_vec, ddof=2)

    # Transform back to instantaneous volatility
    sigma = sigma_eps * np.sqrt(2.0 * theta / (1.0 - b ** 2))

    sigma_eq = sigma / np.sqrt(2.0 * theta)
    half_life = np.log(2.0) / theta

    # Log-likelihood
    var_cond = (sigma ** 2) * (1.0 - np.exp(-2.0 * theta * dt)) / (2.0 * theta)
    log_lik = -0.5 * n * np.log(2.0 * np.pi * var_cond)
    log_lik -= 0.5 * np.sum(residuals_vec ** 2) / var_cond

    return {
        "theta": theta, "mu": mu, "sigma": sigma,
        "sigma_eq": sigma_eq, "half_life": half_life,
        "log_likelihood": log_lik, "b": b, "a": a
    }

def ou_signal(spread: np.ndarray, theta: float, mu: float, sigma: float,
              entry_z: float = 2.0, exit_z: float = 0.5):
    \"\"\"
    Generate mean-reversion trading signals from OU parameters.

    Returns positions array: +1 (long spread), -1 (short spread), 0 (flat).
    \"\"\"
    sigma_eq = sigma / np.sqrt(2.0 * theta)
    z_score = (spread - mu) / sigma_eq

    position = np.zeros_like(spread)
    in_position = 0.0

    for i in range(len(spread)):
        if not in_position and abs(z_score[i]) > entry_z:
            position[i] = -np.sign(z_score[i])  # short overvalued, long undervalued
            in_position = position[i]
        elif in_position and abs(z_score[i]) < exit_z:
            position[i] = 0.0
            in_position = 0.0
        else:
            position[i] = in_position

    return position, z_score

def ou_hit_probability(current_level: float, mu: float, theta: float, sigma: float,
                       target: float, horizon: float) -> float:
    \"\"\"
    First-passage probability that the OU process hits a target level within a given horizon
    using the approximation of the hitting time distribution.
    \"\"\"
    s = sigma / np.sqrt(2.0 * theta)
    x0 = (current_level - mu) / s
    y = (target - mu) / s
    h = horizon

    # Simplified hitting probability for mean-reverting process
    expected_value = x0 * np.exp(-theta * h) + mu * (1.0 - np.exp(-theta * h))
    variance = (sigma ** 2 / (2.0 * theta)) * (1.0 - np.exp(-2.0 * theta * h))
    z = (target - expected_value) / np.sqrt(variance)
    return 1.0 - stats.norm.cdf(z) if target > mu else stats.norm.cdf(z)`,
  inputOutputSpec: [
    { input: 'spread — 1D array of observed spread values (e.g., price ratio or log-return difference)', output: 'theta — estimated mean reversion speed in units of 1/dt (higher = faster reversion)' },
    { input: 'dt — time step between observations in fractional years (default 1.0 for daily)', output: 'mu — estimated long-run mean level of the process' },
    { input: 'entry_z / exit_z — z-score thresholds for trade entry and exit (default 2.0 / 0.5)', output: 'sigma — instantaneous volatility per unit time' },
    { input: 'target / horizon — first-passage target level and time horizon', output: 'half_life — mean reversion half-life; time to revert 50% toward the mean' },
    { input: '(implicit) — frequency of observations (daily, hourly, tick) determines dt', output: 'sigma_eq — unconditional stationary distribution standard deviation' },
    { input: 'position — signal array (-1, 0, +1) for long/short/flat positions', output: 'log_likelihood — log-likelihood value for model comparison and selection' },
  ],
  failureModes: [
    { condition: 'Non-stationary or trending spread (unit root)', consequence: 'Theta approaches zero; half-life diverges; trading signals fire continuously and generate losses', mitigation: 'Pre-test for stationarity using ADF and KPSS tests before OU estimation; difference the spread if non-stationary' },
    { condition: 'Regime-dependent mean (structural break)', consequence: 'Mu estimate is biased across regimes; positions taken against a stale mean level', mitigation: 'Use rolling-window estimation with 6-month lookback or regime-switching OU processes' },
    { condition: 'Jump component in spread dynamics', consequence: 'Gaussian innovation assumption violated; parameters biased by extreme observations', mitigation: 'Add jump-diffusion extension with Poisson jumps or filter outliers with 3-sigma threshold before estimation' },
    { condition: 'Microstructure noise at high frequency', consequence: 'Sigma is overestimated due to bid-ask bounce and tick-size quantization', mitigation: 'Apply pre-averaging or subsampling techniques; use mid-quote prices instead of trade prices' },
    { condition: 'Parameter instability under changing volatility', consequence: 'Constant sigma assumption fails; position sizing is mis-calibrated', mitigation: 'Use adaptive volatility estimation with EWMA or realize_d volatility with GARCH-based scaling' },
    { condition: 'Multi-asset cointegration with time-varying hedge ratio', consequence: 'Static pairwise spread fails when hedge ratio shifts, resulting in non-stationary spread', mitigation: 'Use rolling regression (e.g., 60-day window) for dynamic hedge ratio estimation; re-estimate daily' },
  ],
};

export default dossier;
