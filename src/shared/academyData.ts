import type { FinancialDomain } from './types/newModels';
import { DOMAIN_COLORS } from './types/newModels';

export interface DossierFailureMode {
  condition: string;
  consequence: string;
  mitigation: string;
}

export interface InputOutputSpec {
  input: string;
  output: string;
}

export interface AcademyDossier {
  id: string;
  name: string;
  domain: FinancialDomain;
  domainColor: string;
  theoreticalContext: string;
  baselineAssumptions: string[];
  mathematicalFoundation: string[];
  implementationCode: string;
  inputOutputSpec: InputOutputSpec[];
  failureModes: DossierFailureMode[];
}

const ACADEMY_DATA: Record<string, AcademyDossier> = {};

const register = (d: AcademyDossier) => {
  ACADEMY_DATA[d.id] = d;
};

register({
  id: 'CAPM',
  name: 'Capital Asset Pricing Model (CAPM)',
  domain: 'Macro & Cross-Sectional Factor Models',
  domainColor: DOMAIN_COLORS['Macro & Cross-Sectional Factor Models'],
  theoreticalContext: `The Capital Asset Pricing Model (CAPM), developed by William Sharpe (1964), John Lintner (1965), and Jan Mossin (1966), extends Harry Markowitz's mean-variance portfolio theory into an equilibrium pricing framework. CAPM posits that in a frictionless market where all investors share identical investment horizons and expectations, the expected return of any asset is linearly related to its systematic risk, measured by beta (β). The model predicts that only undiversifiable market risk is priced in equilibrium — idiosyncratic risk carries zero risk premium because it can be eliminated through diversification. CAPM remains the foundational benchmark for estimating the cost of equity capital, evaluating portfolio manager performance (via Jensen's alpha), and conducting event studies in empirical corporate finance. Despite extensive empirical challenges — including the low-beta anomaly, size and value effects documented by Fama and French, and cross-sectional return predictability unexplained by market beta alone — CAPM persists as the theoretical starting point for asset pricing pedagogy and practice.`,
  baselineAssumptions: [
    'Investors are risk-averse and seek to maximize expected utility of terminal wealth using mean-variance criteria over a single-period horizon.',
    'All investors have homogeneous expectations about asset return distributions (identical means, variances, and covariances).',
    'Capital markets are perfectly competitive and frictionless — no taxes, transaction costs, or borrowing/lending restrictions exist.',
    'All assets are infinitely divisible and tradeable, with no private information or information asymmetry among participants.',
    'There exists a risk-free asset offering a known, constant return, and investors can borrow and lend unlimited amounts at this rate.',
    'Asset quantities are fixed in the short run, and all investors are price-takers with no individual ability to influence market prices.',
    'Returns are joint-normally distributed, ensuring that mean-variance analysis fully captures investor risk preferences.',
    'Unlimited short selling is permitted, and asset holdings are not subject to any institutional or regulatory constraints.',
  ],
  mathematicalFoundation: [
    'E(R_i) = R_f + \\beta_i (E(R_m) - R_f)',
    '\\beta_i = \\frac{\\text{Cov}(R_i, R_m)}{\\text{Var}(R_m)} = \\frac{\\sigma_{im}}{\\sigma_m^2}',
    'E(R_m) - R_f = \\text{Market Risk Premium (MRP)}',
    'R_i - R_f = \\alpha_i + \\beta_i (R_m - R_f) + \\epsilon_i \\quad \\text{(ex-post return decomposition)}',
    '\\text{Sharpe Ratio} = \\frac{E(R_p) - R_f}{\\sigma_p} \\leq \\frac{E(R_m) - R_f}{\\sigma_m}',
    '\\text{Security Market Line (SML): } \\bar{R}_i = R_f + (\\bar{R}_m - R_f) \\beta_i',
    "\\alpha_i = (R_i - R_f) - \\beta_i (R_m - R_f) \\quad \\text{(Jensen's alpha)}",
    't(\\alpha_i) = \\frac{\\hat{\\alpha}_i}{\\text{SE}(\\hat{\\alpha}_i)} \\sim t_{n-2} \\quad \\text{(alpha significance test)}',
  ],
  implementationCode: `import numpy as np
import pandas as pd
from scipy import stats

def capm_estimate(asset_returns: np.ndarray, market_returns: np.ndarray, rf_rate: float = 0.0, annualize: bool = True):
    \"\"\"
    Estimate CAPM parameters via OLS regression.

    Parameters
    ----------
    asset_returns : np.ndarray  — periodic returns of the asset
    market_returns : np.ndarray — periodic returns of the market proxy
    rf_rate       : float      — risk-free rate (same period as returns)
    annualize     : bool       — if True, annualize risk premium output

    Returns
    -------
    dict with keys: alpha, beta, r_squared, t_stat_alpha, t_stat_beta, p_value_alpha, p_value_beta, se_alpha, se_beta
    \"\"\"
    excess_asset = asset_returns - rf_rate
    excess_mkt   = market_returns - rf_rate
    X = np.column_stack([np.ones_like(excess_mkt), excess_mkt])
    coef, residuals, rank, s = np.linalg.lstsq(X, excess_asset, rcond=None)
    n = len(excess_asset)
    dof = n - 2
    mse = np.sum(residuals ** 2) / dof
    var_beta = mse / (np.sum((excess_mkt - excess_mkt.mean()) ** 2))
    var_alpha = mse * (1.0 / n + excess_mkt.mean() ** 2 / np.sum((excess_mkt - excess_mkt.mean()) ** 2))
    alpha, beta = coef[0], coef[1]
    se_alpha, se_beta = np.sqrt(var_alpha), np.sqrt(var_beta)
    t_alpha, t_beta = alpha / se_alpha, beta / se_beta
    p_alpha = 2 * (1 - stats.t.cdf(abs(t_alpha), dof))
    p_beta  = 2 * (1 - stats.t.cdf(abs(t_beta), dof))
    r_squared = 1 - np.sum(residuals ** 2) / np.sum((excess_asset - excess_asset.mean()) ** 2)
    factor = 12 if annualize else 1  # monthly to annual
    return {
        "alpha": alpha * factor, "beta": beta, "r_squared": r_squared,
        "t_stat_alpha": t_alpha, "t_stat_beta": t_beta,
        "p_value_alpha": p_alpha, "p_value_beta": p_beta,
        "se_alpha": se_alpha, "se_beta": se_beta
    }

def capm_cost_of_equity(beta: float, expected_market_return: float, rf_rate: float) -> float:
    \"\"\"Compute E(R_i) = R_f + beta * MRP\"\"\"
    return rf_rate + beta * (expected_market_return - rf_rate)

def fama_macbeth_cross_section(asset_returns: pd.DataFrame, factor_returns: pd.DataFrame, min_periods: int = 60):
    \"\"\"
    Two-pass Fama-MacBeth procedure for testing whether beta is priced.
    Stage 1: Time-series regression for each asset to estimate betas.
    Stage 2: Cross-sectional regression each period of returns on estimated betas.
    \"\"\"
    n_assets = asset_returns.shape[1]
    betas = np.empty(n_assets)
    for i in range(n_assets):
        y = asset_returns.iloc[:, i].values
        X = np.column_stack([np.ones_like(y), factor_returns.values.ravel()])
        coef = np.linalg.lstsq(X, y, rcond=None)[0]
        betas[i] = coef[1]
    t = asset_returns.shape[0]
    gamma = np.empty(t)
    for period in range(t):
        y_cross = asset_returns.iloc[period, :].values
        X_cross = np.column_stack([np.ones(n_assets), betas])
        coef = np.linalg.lstsq(X_cross, y_cross, rcond=None)[0]
        gamma[period] = coef[1]
    gamma_bar = gamma.mean()
    se = gamma.std(ddof=1) / np.sqrt(t)
    t_stat = gamma_bar / se
    return {"risk_premium": gamma_bar, "se": se, "t_statistic": t_stat}`,
  inputOutputSpec: [
    { input: 'asset_returns — 1D array of periodic asset returns (e.g., daily or monthly)', output: 'alpha — estimated abnormal return (Jensen\'s alpha), annualized if requested' },
    { input: 'market_returns — 1D array of periodic market proxy returns (same frequency)', output: 'beta — estimated systematic risk coefficient' },
    { input: 'rf_rate — risk-free rate matching the return periodicity (default 0.0)', output: 'r_squared — proportion of asset variance explained by market exposure' },
    { input: 'annualize — boolean flag to scale outputs to annual terms (default True)', output: 't_stat_alpha, t_stat_beta — t-statistics for alpha and beta significance tests' },
    { input: 'min_periods (Fama-MacBeth) — minimum periods for first-stage estimation', output: 'p_value_alpha, p_value_beta — two-sided p-values against the null of zero' },
    { input: 'factor_returns (Fama-MacBeth) — DataFrame of factor returns per period', output: 'risk_premium — estimated market risk premium from second-stage regression' },
  ],
  failureModes: [
    { condition: 'Insufficient time-series length (< 30 periods)', consequence: 'Beta estimates become unreliable with wide confidence intervals exceeding ±0.5', mitigation: 'Require minimum 36 monthly or 252 daily observations; use Bayesian shrinkage toward 1.0 for short histories' },
    { condition: 'Non-stationary return distributions (regime shifts)', consequence: 'Rolling betas exhibit structural breaks that violate OLS stationarity assumptions', mitigation: 'Apply rolling-window estimation with 60-month windows or use Kalman-filter time-varying beta estimation' },
    { condition: 'Extreme market movements (outliers > 5 sigma)', consequence: 'OLS beta is disproportionately influenced by single observations, producing biased estimates', mitigation: 'Use robust regression (Huber or MM-estimator) with downweighted outliers or winsorize returns at the 1st/99th percentile' },
    { condition: 'Thin trading / non-synchronous observations', consequence: 'Beta estimates are biased downward (Scholes-Williams bias) for illiquid securities', mitigation: 'Apply Scholes-Williams or Dimson aggregated-beta corrections using lead/lag market return adjustments' },
    { condition: 'Heteroskedastic residuals (volatility clustering)', consequence: 'Standard errors are understated, inflating t-statistics and false positive alpha detection', mitigation: 'Report Newey-West heteroskedasticity-and-autocorrelation-consistent (HAC) standard errors' },
    { condition: 'Look-ahead bias in event study applications', consequence: 'Forward-looking information contaminates beta estimation period, producing spurious abnormal returns', mitigation: 'Estimate beta over a pure pre-event estimation window ending at least 1 month before the event date' },
  ],
});

register({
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
});

register({
  id: 'BLACK_SCHOLES',
  name: 'Black-Scholes-Merton (BSM)',
  domain: 'Derivatives Pricing & Volatility',
  domainColor: DOMAIN_COLORS['Derivatives Pricing & Volatility'],
  theoreticalContext: `The Black-Scholes-Merton (BSM) model, developed by Fischer Black, Myron Scholes (1973), and Robert Merton (1973), provides a closed-form analytical solution for European option pricing under a set of idealized assumptions. The model revolutionized financial markets by demonstrating that options could be perfectly hedged through continuous delta-hedging, leading to a no-arbitrage pricing PDE. The key insight is the transformation of the pricing problem via Ito's lemma and the construction of a risk-free portfolio consisting of the option and its underlying asset, which eliminates stochastic price risk. This yields the Black-Scholes PDE, which admits a closed-form solution for European calls and puts using the cumulative normal distribution function. The model's influence extends beyond options pricing to corporate finance (Merton's structural credit model), real options valuation, and the broader framework of derivatives market-making. While empirical violations — including the volatility smile, fat tails, and volatility clustering — limit its descriptive accuracy, BSM remains the indispensable benchmark and lingua franca of options markets worldwide.`,
  baselineAssumptions: [
    'The underlying asset price follows a geometric Brownian motion (GBM) with constant drift μ and constant volatility σ.',
    'Continuous-time trading is possible with no transaction costs, taxes, or bid-ask spreads impeding portfolio rebalancing.',
    'The risk-free interest rate r is known and constant over the option\'s life, with continuous compounding.',
    'Short selling of all assets (including the underlying and options) is permitted without restriction or cost.',
    'No arbitrage opportunities exist; financial markets are in equilibrium with frictionless capital mobility.',
    'The underlying asset pays no dividends during the option\'s life (later extended by Merton for continuous dividend yields).',
    'All securities are perfectly divisible, and markets are perfectly liquid with unlimited trading capacity at quoted prices.',
    'Option exercise occurs only at expiration (European-style); American-style early exercise requires separate treatment.',
  ],
  mathematicalFoundation: [
    'C(S,t) = SN(d_1) - Ke^{-r(T-t)}N(d_2)',
    'P(S,t) = Ke^{-r(T-t)}N(-d_2) - SN(-d_1)',
    'd_1 = \\frac{\\ln(S/K) + (r + \\sigma^2/2)(T-t)}{\\sigma\\sqrt{T-t}}',
    'd_2 = d_1 - \\sigma\\sqrt{T-t}',
    '\\frac{\\partial V}{\\partial t} + \\frac{1}{2}\\sigma^2 S^2 \\frac{\\partial^2 V}{\\partial S^2} + r S \\frac{\\partial V}{\\partial S} - rV = 0 \\quad \\text{(Black-Scholes PDE)}',
    '\\Delta_{\\text{call}} = N(d_1), \\quad \\Delta_{\\text{put}} = N(d_1) - 1',
    '\\Gamma = \\frac{N\'(d_1)}{S\\sigma\\sqrt{T-t}} \\quad \\text{(Gamma: same for call and put)}',
    '\\text{Vega} = S\\sqrt{T-t} N\'(d_1) \\quad \\text{(sensitivity to volatility, same for call and put)}',
  ],
  implementationCode: `import numpy as np
from scipy.stats import norm

def black_scholes_price(S: float, K: float, T: float, r: float, sigma: float,
                        option_type: str = "call", dividend_yield: float = 0.0) -> float:
    \"\"\"
    Black-Scholes-Merton European option price with optional continuous dividend.

    Parameters
    ----------
    S             : float — current spot price of underlying
    K             : float — strike price
    T             : float — time to expiration in years
    r             : float — risk-free interest rate (annualized, continuous)
    sigma         : float — annualized volatility of underlying returns
    option_type   : str   — "call" or "put"
    dividend_yield: float — continuous dividend yield (q)

    Returns
    -------
    float — option premium
    \"\"\"
    d1 = (np.log(S / K) + (r - dividend_yield + 0.5 * sigma ** 2) * T) / (sigma * np.sqrt(T))
    d2 = d1 - sigma * np.sqrt(T)

    if option_type == "call":
        price = S * np.exp(-dividend_yield * T) * norm.cdf(d1) - K * np.exp(-r * T) * norm.cdf(d2)
    else:
        price = K * np.exp(-r * T) * norm.cdf(-d2) - S * np.exp(-dividend_yield * T) * norm.cdf(-d1)
    return price

def black_scholes_greeks(S: float, K: float, T: float, r: float, sigma: float,
                         option_type: str = "call", dividend_yield: float = 0.0) -> dict:
    \"\"\"
    Compute all first-order and second-order Greeks for a European option.
    \"\"\"
    sqrt_T = np.sqrt(T)
    d1 = (np.log(S / K) + (r - dividend_yield + 0.5 * sigma ** 2) * T) / (sigma * sqrt_T)
    d2 = d1 - sigma * sqrt_T
    phi = norm.pdf(d1)

    if option_type == "call":
        delta = np.exp(-dividend_yield * T) * norm.cdf(d1)
        theta = (-S * phi * sigma * np.exp(-dividend_yield * T) / (2 * sqrt_T)
                 - r * K * np.exp(-r * T) * norm.cdf(d2)
                 + dividend_yield * S * np.exp(-dividend_yield * T) * norm.cdf(d1))
    else:
        delta = np.exp(-dividend_yield * T) * (norm.cdf(d1) - 1)
        theta = (-S * phi * sigma * np.exp(-dividend_yield * T) / (2 * sqrt_T)
                 + r * K * np.exp(-r * T) * norm.cdf(-d2)
                 - dividend_yield * S * np.exp(-dividend_yield * T) * norm.cdf(-d1))

    gamma = phi * np.exp(-dividend_yield * T) / (S * sigma * sqrt_T)
    vega = S * sqrt_T * phi * np.exp(-dividend_yield * T)
    rho_call = K * T * np.exp(-r * T) * norm.cdf(d2)
    rho_put = -K * T * np.exp(-r * T) * norm.cdf(-d2)

    return {"delta": delta, "gamma": gamma, "vega": vega / 100.0,
            "theta": theta / 365.0, "rho": (rho_call if option_type == "call" else rho_put) / 100.0,
            "d1": d1, "d2": d2}

def black_scholes_implied_vol(market_price: float, S: float, K: float, T: float, r: float,
                               option_type: str = "call", dividend_yield: float = 0.0,
                               initial_guess: float = 0.3, tol: float = 1e-8, max_iter: int = 100) -> float:
    \"\"\"
    Compute implied volatility via Newton-Raphson root-finding on the BSM pricing function.
    \"\"\"
    sigma = initial_guess
    for i in range(max_iter):
        d1 = (np.log(S / K) + (r - dividend_yield + 0.5 * sigma ** 2) * T) / (sigma * np.sqrt(T))
        if option_type == "call":
            price = S * np.exp(-dividend_yield * T) * norm.cdf(d1) - K * np.exp(-r * T) * norm.cdf(d1 - sigma * np.sqrt(T))
            vega = S * np.sqrt(T) * norm.pdf(d1) * np.exp(-dividend_yield * T)
        else:
            price = K * np.exp(-r * T) * norm.cdf(-d1 + sigma * np.sqrt(T)) - S * np.exp(-dividend_yield * T) * norm.cdf(-d1)
            vega = S * np.sqrt(T) * norm.pdf(d1) * np.exp(-dividend_yield * T)
        diff = price - market_price
        if abs(diff) < tol:
            return sigma
        sigma = sigma - diff / vega
        if sigma <= 0:
            sigma = initial_guess / 2.0
    raise ValueError("Implied volatility did not converge within max_iter iterations")`,
  inputOutputSpec: [
    { input: 'S — current spot price of underlying asset', output: 'option_price — fair value premium for the European option' },
    { input: 'K — option strike price', output: 'delta — first-order sensitivity of option price to underlying price' },
    { input: 'T — time to expiration in fractional years', output: 'gamma — second-order sensitivity (delta curvature)' },
    { input: 'r — continuously compounded risk-free rate', output: 'vega — sensitivity to a 1% change in implied volatility' },
    { input: 'sigma — annualized volatility of log-returns', output: 'theta — daily time decay (negative for long options)' },
    { input: 'option_type — "call" or "put"', output: 'rho — sensitivity to a 1% change in interest rates' },
    { input: 'market_price — observed option premium (for IV)', output: 'implied_volatility — volatility that equates model price to market price' },
  ],
  failureModes: [
    { condition: 'Near-zero time to expiration (T < 1 day)', consequence: 'Gamma and vega become numerically unstable; delta approaches a step function', mitigation: 'Floor T at a minimum of 0.005 (approximately 2 days); use asymptotic approximations for very short-dated options' },
    { condition: 'Deep out-of-the-money options (|log(S/K)| >> sigma*sqrt(T))', consequence: 'Vega approaches zero; Newton-Raphson implied volatility solver diverges', mitigation: 'Switch to bisection or Brent root-finding for IV; apply cutoff for options with vega below machine epsilon' },
    { condition: 'Zero or negative volatility input', consequence: 'Division by zero in d1/d2; price degenerates to intrinsic value', mitigation: 'Validate sigma > 0 before computation; floor at 0.001 (10 bps) as minimum volatility' },
    { condition: 'Extreme interest rate environments (>20%)', consequence: 'Exponential terms dominate; floating-point overflow in exp(rT) for long-dated options', mitigation: 'Use high-precision math in log-space; reformulate in terms of forward price F = S*exp((r-q)T)' },
    { condition: 'Dividend yield > risk-free rate (q > r)', consequence: 'Call prices may fall below intrinsic value; early exercise on American calls becomes rational', mitigation: 'Flag American-style early exercise boundary; add Merton\'s continuous dividend adjustment to put-call parity checks' },
    { condition: 'Discrete dividends (non-continuous)', consequence: 'Continuous dividend yield assumption introduces mispricing around ex-dividend dates', mitigation: 'Subtract present value of known discrete dividends from spot price before BSM evaluation; use Black\'s approximation for short-dated options' },
  ],
});

register({
  id: 'MVO',
  name: 'Markowitz Mean-Variance Optimization',
  domain: 'Portfolio Construction & Risk Management',
  domainColor: DOMAIN_COLORS['Portfolio Construction & Risk Management'],
  theoreticalContext: `Modern Portfolio Theory (MPT), introduced by Harry Markowitz in his seminal 1952 paper "Portfolio Selection," formalized the trade-off between risk and return in investment decisions. Markowitz demonstrated that by combining assets with imperfect correlations, investors can construct portfolios that offer the maximum expected return for a given level of risk, or equivalently, the minimum risk for a given expected return. The set of all such optimal portfolios traces the efficient frontier in risk-return space. The mathematics reduce to a quadratic optimization problem: minimizing portfolio variance subject to target return and budget constraints. MPT's key insight — that portfolio risk depends not on the weighted average of individual asset risks but on the covariances between assets — established the theoretical foundation for diversification. Despite practical limitations including estimation error in expected returns and covariances, the mean-variance framework remains the core paradigm for asset allocation, risk budgeting, and portfolio construction across institutional asset management.`,
  baselineAssumptions: [
    'Investors are rational, risk-averse, and make decisions based solely on the first two moments of portfolio return distributions (mean and variance).',
    'All asset returns are jointly elliptically distributed (e.g., multivariate normal), making mean-variance analysis fully consistent with expected utility maximization.',
    'The input parameters — expected returns, variances, and pairwise covariances — are known with certainty (or can be accurately estimated).',
    'Investors face no taxes, transaction costs, or liquidity constraints that would impede portfolio rebalancing to optimal weights.',
    'All investors share a common single-period investment horizon, ignoring multi-period dynamic considerations.',
    'Assets are perfectly divisible, and short positions are either unrestricted or subject only to specified constraints.',
    'No market frictions, price impact, or execution costs; all positions can be established at current market prices.',
    'The covariance matrix is positive definite and invertible, ensuring a unique global minimum variance portfolio exists.',
  ],
  mathematicalFoundation: [
    '\\min_w w^T \\Sigma w \\quad \\text{s.t. } w^T \\mu = \\mu_p, \\quad w^T 1 = 1',
    '\\Sigma_{ij} = \\rho_{ij} \\sigma_i \\sigma_j \\quad \\text{(covariance matrix decomposition)}',
    '\\sigma_p^2 = w^T \\Sigma w = \\sum_{i=1}^n \\sum_{j=1}^n w_i w_j \\sigma_{ij}',
    'w_{\\text{GMV}} = \\frac{\\Sigma^{-1} 1}{1^T \\Sigma^{-1} 1} \\quad \\text{(global minimum variance weights)}',
    '\\text{Sharpe}_{\\text{Tangency}} = \\max_w \\frac{w^T \\mu - r_f}{\\sqrt{w^T \\Sigma w}}',
    'w_{\\text{Tan}} = \\frac{\\Sigma^{-1} (\\mu - r_f 1)}{1^T \\Sigma^{-1} (\\mu - r_f 1)} \\quad \\text{(tangency portfolio weights)}',
    '\\text{Efficient Frontier: } \\sigma_p(\\mu_p) = \\sqrt{\\frac{A\\mu_p^2 - 2B\\mu_p + C}{\\Delta}}',
    '\\text{where } A = 1^T\\Sigma^{-1}1, B = 1^T\\Sigma^{-1}\\mu, C = \\mu^T\\Sigma^{-1}\\mu, \\Delta = AC - B^2',
  ],
  implementationCode: `import numpy as np
import pandas as pd
from typing import Optional, Tuple

def mean_variance_optimize(expected_returns: np.ndarray, cov_matrix: np.ndarray,
                          target_return: Optional[float] = None,
                          risk_free_rate: float = 0.0,
                          allow_short: bool = False,
                          bounds: Optional[list] = None):
    \"\"\"
    Mean-Variance Optimization via quadratic programming.

    Parameters
    ----------
    expected_returns : np.ndarray — vector of n expected asset returns
    cov_matrix       : np.ndarray — n x n covariance matrix
    target_return    : float      — desired portfolio return (None = max Sharpe)
    risk_free_rate   : float      — risk-free rate for Sharpe maximization
    allow_short      : bool       — if False, impose w >= 0
    bounds           : list       — list of (min, max) bounds per asset

    Returns
    -------
    dict with keys: weights (allocations), ret (expected return),
                    risk (volatility), sharpe (ratio)
    \"\"\"
    n = len(expected_returns)

    # Set bounds
    if bounds is None:
        bounds = [(0.0, 1.0) if not allow_short else (-1.0, 1.0)] * n

    if target_return is not None:
        # Minimize variance for target return
        from scipy.optimize import minimize

        def portfolio_var(w):
            return w.T @ cov_matrix @ w

        constraints = [
            {"type": "eq", "fun": lambda w: np.sum(w) - 1.0},
            {"type": "eq", "fun": lambda w: w.T @ expected_returns - target_return}
        ]
        result = minimize(portfolio_var, x0=np.ones(n) / n,
                          bounds=bounds, constraints=constraints,
                          method="SLSQP", options={"ftol": 1e-12, "maxiter": 1000})
        weights = result.x
    else:
        # Maximize Sharpe ratio
        from scipy.optimize import minimize

        def neg_sharpe(w):
            ret = w.T @ expected_returns
            risk = np.sqrt(w.T @ cov_matrix @ w)
            return -(ret - risk_free_rate) / risk

        constraints = [{"type": "eq", "fun": lambda w: np.sum(w) - 1.0}]
        result = minimize(neg_sharpe, x0=np.ones(n) / n,
                          bounds=bounds, constraints=constraints,
                          method="SLSQP", options={"ftol": 1e-12, "maxiter": 1000})
        weights = result.x

    port_ret = weights.T @ expected_returns
    port_risk = np.sqrt(weights.T @ cov_matrix @ weights)
    sharpe = (port_ret - risk_free_rate) / port_risk if port_risk > 0 else 0.0

    return {"weights": weights, "return": port_ret, "risk": port_risk, "sharpe": sharpe}

def efficient_frontier(expected_returns: np.ndarray, cov_matrix: np.ndarray,
                       n_points: int = 50, allow_short: bool = False):
    \"\"\"
    Generate the full efficient frontier from GMV to max-return portfolio.
    \"\"\"
    n = len(expected_returns)
    bounds = [(0.0, 1.0) if not allow_short else (-1.0, 1.0)] * n

    # GMV portfolio
    gmv = mean_variance_optimize(expected_returns, cov_matrix, allow_short=allow_short)
    max_ret = expected_returns.max()

    frontiers = []
    for target in np.linspace(gmv["return"], max_ret, n_points):
        try:
            result = mean_variance_optimize(expected_returns, cov_matrix, target_return=target, allow_short=allow_short)
            frontiers.append({"return": target, "risk": result["risk"]})
        except Exception:
            continue
    return frontiers

def black_litterman_combine(prior_returns: np.ndarray, cov_matrix: np.ndarray,
                           views: np.ndarray, view_assets: list,
                           view_confidences: np.ndarray, tau: float = 0.05):
    \"\"\"
    Black-Litterman Bayesian blend of CAPM equilibrium returns with investor views.
    \"\"\"
    n = len(prior_returns)
    tau_sigma = tau * cov_matrix

    # View specification matrix P (k x n)
    k = len(view_assets)
    P = np.zeros((k, n))
    for i, assets in enumerate(view_assets):
        for a in assets:
            P[i, a] = 1.0 / len(assets)

    # Uncertainty of views (diagonal)
    Omega = np.diag(1.0 / view_confidences)

    # Posterior returns
    M_inv = np.linalg.inv(np.linalg.inv(tau_sigma) + P.T @ Omega @ P)
    post = M_inv @ (np.linalg.inv(tau_sigma) @ prior_returns + P.T @ Omega @ views)
    post_cov = cov_matrix + M_inv
    return {"posterior_returns": post, "posterior_cov": post_cov}`,
  inputOutputSpec: [
    { input: 'expected_returns — n-vector of asset expected returns (annualized)', output: 'weights — optimal portfolio allocation weights for each asset' },
    { input: 'cov_matrix — n x n positive-definite covariance matrix', output: 'return — expected portfolio return (annualized) at optimal weights' },
    { input: 'target_return — desired portfolio return (None = max Sharpe)', output: 'risk — portfolio standard deviation (annualized) at optimal weights' },
    { input: 'risk_free_rate — risk-free rate for Sharpe ratio computation', output: 'sharpe — portfolio Sharpe ratio at optimal weights' },
    { input: 'allow_short — whether negative weights are permitted', output: 'frontier — list of {return, risk} points tracing the efficient frontier' },
    { input: 'bounds — per-asset weight constraints (list of (min, max) tuples)', output: 'posterior_returns (BL) — Black-Litterman posterior expected returns' },
  ],
  failureModes: [
    { condition: 'Ill-conditioned covariance matrix (near-singular, condition number > 1e6)', consequence: 'Matrix inversion becomes numerically unstable; weights exhibit extreme leverage and sign oscillation', mitigation: 'Apply shrinkage estimation (Ledoit-Wolf) or pseudo-inverse (SVD truncation); use a risk-factor model to reduce dimensionality' },
    { condition: 'Extreme estimation error in expected returns', consequence: 'Maximizing Sharpe ratio produces concentrated, unstable weights with poor out-of-sample performance (the "Markowitz curse")', mitigation: 'Use Black-Litterman Bayesian shrinkage toward cap-weighted equilibrium; impose diversification constraints (max weight < 10%)' },
    { condition: 'Nearly collinear assets (correlation > 0.99)', consequence: 'Covariance matrix is numerically singular; optimization weights become non-unique and arbitrary', mitigation: 'Detect and merge highly correlated assets; apply regularization (ridge penalty) to the covariance matrix' },
    { condition: 'Target return set beyond achievable range', consequence: 'Quadratic programming solver fails with infeasible constraint; no solution exists', mitigation: 'Compute the maximum achievable return from the asset universe first; set target_return to max_return * 0.99 as a practical upper bound' },
    { condition: 'Short-selling constraints with high return dispersion', consequence: 'The no-short-constraint frontier collapses; many assets receive exactly zero weight, reducing diversification', mitigation: 'Allow partial shorting through box-constrained optimization with -0.5 floor; use unconstrained optimization followed by clipping and re-normalization' },
    { condition: 'Regime-dependent correlation structure (crisis correlations)', consequence: 'Historical covariance estimate understates tail dependence; the optimal portfolio fails precisely when diversification is most needed', mitigation: 'Use regime-switching covariance models (Markov-switching or threshold correlations); stress-test with worst-case correlation scenarios' },
  ],
});

register({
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
});

register({
  id: 'NELSON_SIEGEL',
  name: 'Nelson-Siegel Yield Curve Fitting',
  domain: 'Fixed Income & Structured Credit',
  domainColor: DOMAIN_COLORS['Fixed Income & Structured Credit'],
  theoreticalContext: 'The Nelson-Siegel model (1987) provides a parsimonious three-factor parametric representation of the yield curve using exponential decay functions. It decomposes the term structure into level (β₀), slope (β₁), and curvature (β₂) factors, with the decay parameter λ controlling the maturity at which the curvature loading peaks. The model is widely used by central banks for bond pricing and monetary policy analysis.',
  baselineAssumptions: ['The yield curve is a smooth function of maturity with no arbitrage opportunities.', 'The three latent factors (level, slope, curvature) capture the majority of yield curve variation.'],
  mathematicalFoundation: ['y(\\tau) = \\beta_0 + \\beta_1 \\cdot \\frac{1 - e^{-\\lambda\\tau}}{\\lambda\\tau} + \\beta_2 \\cdot \\left(\\frac{1 - e^{-\\lambda\\tau}}{\\lambda\\tau} - e^{-\\lambda\\tau}\\right)'],
  implementationCode: 'function nelsonSiegel(beta0, beta1, beta2, lambda, tau) {\n  const factor1 = (1 - Math.exp(-lambda * tau)) / (lambda * tau);\n  const factor2 = factor1 - Math.exp(-lambda * tau);\n  return beta0 + beta1 * factor1 + beta2 * factor2;\n}',
  inputOutputSpec: [
    { input: 'β₀, β₁, β₂ — level, slope, curvature parameters', output: 'y(τ) — fitted yield at maturity τ' },
    { input: 'λ — exponential decay rate controlling feature loading peaks', output: 'Zero-coupon bond price P = e^(-y·τ)' },
  ],
  failureModes: [],
});

register({
  id: 'HULL_WHITE_1F',
  name: 'Hull-White One-Factor Model',
  domain: 'Fixed Income & Structured Credit',
  domainColor: DOMAIN_COLORS['Fixed Income & Structured Credit'],
  theoreticalContext: 'The Hull-White model (1990) extends the Vasicek model with time-dependent mean reversion, allowing exact calibration to the initial yield curve. It is an arbitrage-free short rate model where the short rate evolves as dr = (θ(t) - ar)dt + σdW. The model produces closed-form bond prices and is widely used for interest rate derivative pricing including caps, floors, and swaptions.',
  baselineAssumptions: ['The short rate is normally distributed allowing negative rates.', 'Mean reversion parameter a is constant over time.'],
  mathematicalFoundation: ['dr_t = (\\theta(t) - a r_t)dt + \\sigma dW_t', 'P(t,T) = A(t,T) e^{-B(t,T) r_t}'],
  implementationCode: '',
  inputOutputSpec: [
    { input: 'a — speed of mean reversion', output: 'P(t,T) — zero-coupon bond price' },
    { input: 'σ — instantaneous short rate volatility', output: 'Caplet/swaption implied volatility surface' },
  ],
  failureModes: [],
});

register({
  id: 'MERTON_CREDIT',
  name: "Merton's Structural Credit Model (Firm-Value Model)",
  domain: 'Fixed Income & Structured Credit',
  domainColor: DOMAIN_COLORS['Fixed Income & Structured Credit'],
  theoreticalContext: "Merton (1974) treats a firm's equity as a European call option on its assets with strike equal to debt face value. Default occurs if asset value falls below debt at maturity. The model links credit spreads to firm leverage, asset volatility, and risk-free rates, forming the foundation of structural credit risk modeling.",
  baselineAssumptions: ['Firm value follows geometric Brownian motion.', 'Capital structure consists of equity and a single zero-coupon bond.'],
  mathematicalFoundation: ['E = V_0 N(d_1) - D e^{-rT} N(d_2)', 'd_1 = \\frac{\\ln(V_0/D) + (r + \\sigma^2/2)T}{\\sigma\\sqrt{T}}'],
  implementationCode: '',
  inputOutputSpec: [
    { input: 'V₀ — current firm asset value', output: 'E — equity value (call option price)' },
    { input: 'D — debt face value', output: 'PD = N(-d₂) — risk-neutral default probability' },
  ],
  failureModes: [],
});

register({
  id: 'CREDITMETRICS',
  name: 'CreditMetrics Portfolio Risk Framework',
  domain: 'Fixed Income & Structured Credit',
  domainColor: DOMAIN_COLORS['Fixed Income & Structured Credit'],
  theoreticalContext: 'CreditMetrics (J.P. Morgan, 1997) is a portfolio credit risk model measuring the distribution of portfolio value changes due to credit migrations, defaults, and recovery rate uncertainty. It uses a Merton-style asset value model with correlations to generate joint credit migration scenarios.',
  baselineAssumptions: ['Credit ratings follow a Markov chain with historical transition probabilities.', 'Asset returns follow a multivariate normal distribution.'],
  mathematicalFoundation: ['\\text{CVaR}_\\alpha = \\mathbb{E}[L \\mid L \\geq \\text{VaR}_\\alpha]', 'L = \\sum_i \\text{EAD}_i \\cdot (1 - \\text{RR}_i) \\cdot \\mathbf{1}_{\\text{default}_i}'],
  implementationCode: '',
  inputOutputSpec: [
    { input: 'Default probabilities, recovery rates, exposures', output: 'Credit VaR at given confidence level' },
    { input: 'Asset return correlations', output: 'Portfolio loss distribution' },
  ],
  failureModes: [],
});

register({
  id: 'BLACK_CAP_FLOOR',
  name: "Black's Cap/Floor/Swaption Formula",
  domain: 'Fixed Income & Structured Credit',
  domainColor: DOMAIN_COLORS['Fixed Income & Structured Credit'],
  theoreticalContext: "Black's model (1976) extends the Black-Scholes framework to price interest rate caps, floors, and swaptions by modeling the forward rate as log-normal. Each caplet is priced as a European option on a forward rate, with the entire cap being the sum of individual caplets.",
  baselineAssumptions: ['Forward rates follow a log-normal distribution.', 'Constant volatility over the option tenor.'],
  mathematicalFoundation: ['\\text{Caplet} = L\\delta N(d_1) - K\\delta e^{-rT} N(d_2)', 'd_1 = \\frac{\\ln(L/K) + \\sigma^2 T/2}{\\sigma\\sqrt{T}}'],
  implementationCode: '',
  inputOutputSpec: [
    { input: 'Forward rate (L), strike (K), volatility (σ), maturity (T)', output: 'Caplet/Floorlet premium' },
    { input: 'Reset dates and tenors', output: 'Total cap/floor premium = Σ caplets' },
  ],
  failureModes: [],
});

register({
  id: 'CPMM',
  name: 'Constant Product Market Maker Model (xy = k)',
  domain: 'DeFi & Crypto Microstructure',
  domainColor: DOMAIN_COLORS['DeFi & Crypto Microstructure'],
  theoreticalContext: 'The Constant Product Market Maker model, popularized by Uniswap, maintains the invariant x·y = k where x and y are token reserves. Any trade changes reserves while preserving k, determining price as the ratio of reserves. This automated market maker enables permissionless liquidity provision and decentralized exchange.',
  baselineAssumptions: ['No price manipulation within a single block.', 'Arbitrageurs instantly correct off-chain price deviations.'],
  mathematicalFoundation: ['x \\cdot y = k', '\\Delta y = \\frac{y \\cdot \\Delta x}{x + \\Delta x}', '\\text{Price} = \\frac{y}{x}'],
  implementationCode: '',
  inputOutputSpec: [
    { input: 'x, y — token reserves, Δx — input amount', output: 'Δy — output amount after fee' },
    { input: 'Fee tier (e.g. 0.3%)', output: 'Price impact = (Δx/x) × 100%' },
  ],
  failureModes: [],
});

register({
  id: 'CONCENTRATED_LIQUIDITY',
  name: 'Concentrated Liquidity Density Modeling (Uniswap v3)',
  domain: 'DeFi & Crypto Microstructure',
  domainColor: DOMAIN_COLORS['DeFi & Crypto Microstructure'],
  theoreticalContext: 'Uniswap v3 introduces concentrated liquidity where LPs can allocate capital within custom price ranges, increasing capital efficiency. Liquidity is represented as virtual reserves L = Δy/(√pᵤ - √pₗ) within a tick range, with fees earned only when price is within range.',
  baselineAssumptions: ['Liquidity is uniformly distributed within the chosen price range.', 'Price ticks are discretized per the Uniswap v3 tick spacing.'],
  mathematicalFoundation: ['L = \\frac{\\Delta y}{\\sqrt{p_u} - \\sqrt{p_l}}', 'V_0 = \\frac{L}{\\sqrt{p_0}}, \\quad V_1 = \\frac{L}{\\sqrt{p_1}}'],
  implementationCode: '',
  inputOutputSpec: [
    { input: 'Price range [pₗ, pᵤ], current price p₀, liquidity L', output: 'Token amounts (x, y) required' },
    { input: 'Price moves to p₁', output: 'Fee accumulation and position value' },
  ],
  failureModes: [],
});

register({
  id: 'IMPERMANENT_LOSS',
  name: 'Stochastic Impermanent Loss Model',
  domain: 'DeFi & Crypto Microstructure',
  domainColor: DOMAIN_COLORS['DeFi & Crypto Microstructure'],
  theoreticalContext: 'Impermanent loss (divergence loss) quantifies the opportunity cost of providing liquidity in an AMM versus simply holding the tokens. IL = 2√r/(1+r) - 1 where r = P₁/P₀ is the price ratio. Stochastic models extend this by simulating IL under GBM price paths to compute expected loss distributions.',
  baselineAssumptions: ['Token prices follow geometric Brownian motion.', 'No fee income offset is considered in raw IL calculation.'],
  mathematicalFoundation: ['\\text{IL} = \\frac{2\\sqrt{r}}{1+r} - 1, \\quad r = \\frac{P_1}{P_0}', '\\mathbb{E}[\\text{IL}] = \\int \\text{IL}(r) \\cdot f(r \\mid \\sigma, T) \\, dr'],
  implementationCode: '',
  inputOutputSpec: [
    { input: 'P₀ — initial price, P₁ — final price', output: 'Impermanent loss as % of HODL value' },
    { input: 'Volatility σ, time horizon T', output: 'Expected IL distribution percentiles' },
  ],
  failureModes: [],
});

register({
  id: 'PERPETUAL_FUNDING',
  name: 'Perpetual Futures Funding Rate Arbitrage Engine',
  domain: 'DeFi & Crypto Microstructure',
  domainColor: DOMAIN_COLORS['DeFi & Crypto Microstructure'],
  theoreticalContext: 'Perpetual futures use funding rates to anchor contract prices to spot. When mark > index, longs pay shorts to incentivize convergence. The funding rate = premium index + clamp(interest rate - premium index). Arbitrageurs capture funding payments by taking offsetting spot and futures positions.',
  baselineAssumptions: ['Spot markets are liquid enough to execute hedge trades.', 'Funding payments occur at regular intervals (typically 8h).'],
  mathematicalFoundation: ['\\text{Funding} = \\text{Position} \\times \\text{MarkPrice} \\times \\text{FundingRate}', '\\text{LiqPrice} = \\frac{\\text{EntryPrice}}{1 \\pm 1/\\text{Leverage}}'],
  implementationCode: '',
  inputOutputSpec: [
    { input: 'Spot price, mark price, funding rate, leverage', output: 'Expected funding APY and liquidation price' },
    { input: 'Position size and collateral', output: 'P&L scenarios under funding rate regimes' },
  ],
  failureModes: [],
});

register({
  id: 'OU_JUMP',
  name: 'Ornstein-Uhlenbeck Mean-Reversion with Jumps',
  domain: 'Commodities & Energy',
  domainColor: DOMAIN_COLORS['Commodities & Energy'],
  theoreticalContext: 'The Ornstein-Uhlenbeck process with jumps models commodity prices exhibiting both mean-reverting base dynamics and discontinuous spike behavior typical in power and energy markets. The jump component captures supply-demand shocks while the OU component models the base-load reversion dynamics.',
  baselineAssumptions: ['Base-load prices revert to a long-term equilibrium level.', 'Jumps arrive as a Poisson process with normally distributed magnitudes.'],
  mathematicalFoundation: ['dS = \\theta(\\mu - S)dt + \\sigma dW + J dN', 'J \\sim \\mathcal{N}(\\mu_J, \\sigma_J^2), \\quad N \\sim \\text{Poisson}(\\lambda t)'],
  implementationCode: '',
  inputOutputSpec: [
    { input: 'θ (mean reversion speed), μ (long-term mean), σ (volatility)', output: 'Simulated price path with mean-reversion and jumps' },
    { input: 'λ (jump intensity), μⱼ (jump mean), σⱼ (jump std)', output: 'Jump probability and magnitude distributions' },
  ],
  failureModes: [],
});

register({
  id: 'CRACK_SPREAD',
  name: 'Crack Spread Valuation Engine (Crude Oil vs. Refined Products)',
  domain: 'Commodities & Energy',
  domainColor: DOMAIN_COLORS['Commodities & Energy'],
  theoreticalContext: 'Crack spreads measure the refining margin between crude oil inputs and refined petroleum product outputs. The 3:2:1 crack spread (3 crude → 2 gasoline + 1 heating oil) is the industry benchmark. This model values the spread as a real option on refining operations.',
  baselineAssumptions: ['Refinery yield ratios are fixed based on configuration.', 'Operating costs and seasonality affect net margins.'],
  mathematicalFoundation: ['\\text{CrackSpread} = P_{\\text{gas}} \\cdot R_{\\text{gas}} + P_{\\text{heat}} \\cdot R_{\\text{heat}} - P_{\\text{crude}} \\cdot R_{\\text{crude}}'],
  implementationCode: '',
  inputOutputSpec: [
    { input: 'Crude oil, gasoline, heating oil prices and crack ratios', output: 'Crack spread margin per barrel' },
    { input: 'Time horizon and storage costs', output: 'Spread option valuation' },
  ],
  failureModes: [],
});

register({
  id: 'SPARK_SPREAD',
  name: 'Spark Spread Valuation Engine (Gas vs. Electricity)',
  domain: 'Commodities & Energy',
  domainColor: DOMAIN_COLORS['Commodities & Energy'],
  theoreticalContext: 'Spark spreads measure the margin from converting natural gas into electricity, defined as power price minus gas cost adjusted for heat rate (efficiency). This model values the option to operate a gas-fired power plant, accounting for emission costs and start-up expenses.',
  baselineAssumptions: ['Heat rate (MMBtu/MWh) is constant for the plant design.', 'Emission costs are fully passed through.'],
  mathematicalFoundation: ['\\text{SparkSpread} = P_{\\text{power}} - HR \\cdot P_{\\text{gas}} - EC'],
  implementationCode: '',
  inputOutputSpec: [
    { input: 'Power price, gas price, heat rate, emission cost', output: 'Spark spread margin per MWh' },
    { input: 'Option tenor and volatility assumptions', output: 'Spark spread option value (plant optionality)' },
  ],
  failureModes: [],
});

register({
  id: 'GIBSON_SCHWARTZ',
  name: 'Gibson-Schwartz Two-Factor Commodity Model',
  domain: 'Commodities & Energy',
  domainColor: DOMAIN_COLORS['Commodities & Energy'],
  theoreticalContext: 'The Gibson-Schwartz (1990) two-factor model extends the convenience yield to a stochastic process. Spot price mean-reverts around the convenience yield-adjusted long-term level, while convenience yield itself follows an OU process. The model produces closed-form futures prices and is standard for commodity derivatives.',
  baselineAssumptions: ['Spot price and convenience yield follow correlated OU processes.', 'Futures are priced under risk-neutral measure with market prices of risk.'],
  mathematicalFoundation: ['dS = \\kappa(\\alpha - \\delta - S)dt + \\sigma_S dW_1', 'd\\delta = \\kappa_\\delta(\\alpha_\\delta - \\delta)dt + \\sigma_\\delta dW_2'],
  implementationCode: '',
  inputOutputSpec: [
    { input: 'S₀ (spot), δ₀ (convenience yield), κ, α, σₛ, σ_δ, ρ', output: 'Futures price term structure F(t,T)' },
    { input: 'Time horizon T', output: 'Option prices on futures (Black-76)' },
  ],
  failureModes: [],
});

register({
  id: 'SRISK',
  name: 'SRISK Systemic Risk Index Model',
  domain: 'Climate Risk & Systemic Contagion',
  domainColor: DOMAIN_COLORS['Climate Risk & Systemic Contagion'],
  theoreticalContext: 'SRISK (Acharya et al., 2012; Brownlees & Engle, 2017) measures the expected capital shortfall of a financial institution conditional on a severe market decline. It combines leverage, firm size, and marginal expected shortfall (MES) to estimate systemic risk contribution. SRISK = max(0, k(D+E) - (1-k)E·(1-LRMES)) where LRMES is long-run marginal expected shortfall.',
  baselineAssumptions: ['Capital requirement k is typically set at 8% for regulatory purposes.', 'A systemic crisis corresponds to a 40% market decline over 6 months.'],
  mathematicalFoundation: ['\\text{SRISK}_i = \\mathbb{E}[k(D_i + E_i) - E_i \\mid \\text{Crisis}]'],
  implementationCode: '',
  inputOutputSpec: [
    { input: 'Debt book, market equity, capital threshold, LRMES', output: 'SRISK capital shortfall per institution' },
    { input: 'Panel of firm returns over rolling windows', output: 'Systemic risk ranking and aggregate SRISK' },
  ],
  failureModes: [],
});

register({
  id: 'COVAR',
  name: 'CoVaR Systemic Interdependence Model',
  domain: 'Climate Risk & Systemic Contagion',
  domainColor: DOMAIN_COLORS['Climate Risk & Systemic Contagion'],
  theoreticalContext: 'CoVaR (Adrian & Brunnermeier, 2016) measures systemic risk as the VaR of the financial system conditional on an institution being in distress. ΔCoVaR captures the marginal contribution of each institution to system-wide tail risk. It is estimated using quantile regression of system returns on institution returns.',
  baselineAssumptions: ['Tail dependencies are captured by time-varying quantile regressions.', 'Distress is defined as returns at or below the q-th percentile.'],
  mathematicalFoundation: ['\\Delta\\text{CoVaR}_q^{j|i} = \\beta^{j|i}(\\text{VaR}_q^i - \\text{VaR}_{50}^i)'],
  implementationCode: '',
  inputOutputSpec: [
    { input: 'Institution returns, system returns, quantile q', output: 'CoVaR and ΔCoVaR estimates' },
    { input: 'Rolling window length and state variables', output: 'Time-varying systemic risk contributions' },
  ],
  failureModes: [],
});

register({
  id: 'CVAR_CLIMATE',
  name: 'Climate Value at Risk (C-VaR) Framework',
  domain: 'Climate Risk & Systemic Contagion',
  domainColor: DOMAIN_COLORS['Climate Risk & Systemic Contagion'],
  theoreticalContext: 'Climate VaR quantifies portfolio value at risk from climate-related factors including physical risks (extreme weather, sea-level rise) and transition risks (carbon pricing, regulation, technology shifts). The framework applies scenario-dependent return distributions and asset-level sensitivity analysis to estimate climate-adjusted risk metrics.',
  baselineAssumptions: ['Climate scenarios are exogenous inputs from integrated assessment models.', 'Asset valuations adjust linearly to climate factor exposures.'],
  mathematicalFoundation: ['\\text{C-VaR} = \\mathbb{E}_s\\left[\\frac{\\partial V}{\\partial s} \\cdot \\Delta s\\right]'],
  implementationCode: '',
  inputOutputSpec: [
    { input: 'Portfolio value, scenario impact, transition/physical risk parameters', output: 'Climate-adjusted VaR and tail risk' },
    { input: 'Time horizon and emission pathways', output: 'Scenario-specific P&L distributions' },
  ],
  failureModes: [],
});

register({
  id: 'NETWORK_CONTAGION',
  name: 'Network Topology Financial Contagion Model',
  domain: 'Climate Risk & Systemic Contagion',
  domainColor: DOMAIN_COLORS['Climate Risk & Systemic Contagion'],
  theoreticalContext: 'Network contagion models simulate shock propagation through interbank lending networks. Default cascades occur when a bank failure triggers losses at counterparties, potentially causing a systemic collapse. The model incorporates balance sheet linkages, fire-sale dynamics, and liquidity hoarding to quantify systemic vulnerability.',
  baselineAssumptions: ['Interbank exposures are known (complete network information).', 'Defaults are deterministic based on capital adequacy.'],
  mathematicalFoundation: ['\\Delta E_i = \\sum_j w_{ij} \\cdot \\min(\\Delta E_j, 0)', 'w_{ij} = \\frac{\\text{exposure}_{ij}}{\\text{capital}_i}'],
  implementationCode: '',
  inputOutputSpec: [
    { input: 'N banks, interbank ratios, capital ratios, initial shock size', output: 'Number of defaults and cascade depth' },
    { input: 'Fire-sale discount rate', output: 'Amplified losses through asset price-mediated contagion' },
  ],
  failureModes: [],
});

export default ACADEMY_DATA;