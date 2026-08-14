// ============================================================================
// Academy dossier — GARCH
// ============================================================================
import type { AcademyDossier } from '../index';
import { DOMAIN_COLORS } from '../../../shared/types/newModels';

const dossier: AcademyDossier = {
  id: 'GARCH',
  name: 'Generalized Autoregressive Conditional Heteroskedasticity (GARCH)',
  domain: 'Statistical Arbitrage & Econometrics',
  domainColor: DOMAIN_COLORS['Statistical Arbitrage & Econometrics'],
  theoreticalContext: `The Generalized Autoregressive Conditional Heteroskedasticity (GARCH) model, introduced by Tim Bollerslev (1986) as an extension of Robert Engle's (1982) ARCH model, is the workhorse framework for modeling time-varying volatility in financial time series. GARCH captures the empirical stylized fact of volatility clustering — periods of high volatility tend to follow high volatility, and calm periods tend to persist — by specifying the conditional variance as a linear function of past squared innovations and past conditional variances. The model's parsimony is remarkable: a GARCH(1,1) specification, with only three parameters (ω, α, β), typically fits daily equity return data as well as much higher-order ARCH models. The persistence parameter α + β governs the speed of mean reversion in volatility, and its proximity to unity determines whether shocks to volatility are transitory or long-lasting. GARCH has spawned a vast family of extensions — EGARCH for asymmetric leverage effects, GARCH-in-mean for risk premium modeling, and fractionally integrated FIGARCH for long-memory volatility — but the symmetric GARCH(1,1) remains the canonical baseline for VaR computation, options pricing calibration, and portfolio risk management in both academic research and industry practice.`,
  baselineAssumptions: [
    'The conditional distribution of innovations is Gaussian: ε_t | F_{t-1} ∼ N(0, σ²_t), though Student-t extensions handle fat tails.',
    'The conditional variance σ²_t is fully determined by the information set F_{t-1} through the linear recursion σ²_t = ω + α ε²_{t-1} + β σ²_{t-1}.',
    'The process is covariance-stationary: α + β < 1, ensuring the unconditional variance σ̄² = ω / (1 - α - β) exists and is finite.',
    'The persistence parameter α + β < 1 is constant over time, with no structural breaks in the volatility dynamics.',
    'The innovation process ε_t / σ_t is a standardized i.i.d. sequence with zero mean and unit variance.',
    'Past squared innovations and past variances are sufficient statistics for current conditional variance (Markov property of order 1).',
    'No asymmetric or leverage effects — positive and negative shocks of equal magnitude produce identical conditional variance responses.',
  ],
  mathematicalFoundation: [
    'r_t = \\mu + \\varepsilon_t, \\quad \\varepsilon_t = \\sigma_t z_t, \\quad z_t \\sim \\mathcal{N}(0,1) \\quad \\text{(mean equation)}',
    '\\sigma_t^2 = \\omega + \\alpha \\varepsilon_{t-1}^2 + \\beta \\sigma_{t-1}^2 \\quad \\text{(GARCH(1,1) variance equation)}',
    '\\alpha + \\beta < 1 \\quad \\text{(stationarity constraint)}',
    '\\bar{\\sigma}^2 = \\frac{\\omega}{1 - \\alpha - \\beta} \\quad \\text{(unconditional long-run variance)}',
    '\\ell = -\\frac{1}{2}\\sum_{t=1}^T \\left(\\ln 2\\pi + \\ln \\sigma_t^2 + \\frac{\\varepsilon_t^2}{\\sigma_t^2}\\right) \\quad \\text{(Gaussian log-likelihood)}',
    't_{1/2} = \\frac{\\ln(0.5)}{\\ln(\\alpha + \\beta)} \\quad \\text{(volatility half-life in periods)}',
  ],
  implementationCode: `import numpy as np
from scipy.optimize import minimize

def garch_loglik(params, returns):
    """Negative log-likelihood for GARCH(1,1)."""
    omega, alpha, beta = params
    T = len(returns)
    sigma2 = np.zeros(T)
    sigma2[0] = np.var(returns)
    for t in range(1, T):
        sigma2[t] = omega + alpha * returns[t - 1] ** 2 + beta * sigma2[t - 1]
    sigma2 = np.maximum(sigma2, 1e-10)
    ll = -0.5 * np.sum(np.log(2 * np.pi) + np.log(sigma2) + returns ** 2 / sigma2)
    return -ll

def garch_fit(returns, omega_init=0.0001, alpha_init=0.15, beta_init=0.82):
    """
    Estimate GARCH(1,1) parameters via MLE.

    Parameters
    ----------
    returns : np.ndarray — return series r_t
    omega_init, alpha_init, beta_init : float — initial parameter values

    Returns
    -------
    dict with omega, alpha, beta, sigma2_series, half_life, unconditional_var, loglik
    """
    x0 = np.array([omega_init, alpha_init, beta_init])
    bounds = [(1e-6, 0.05), (0.01, 0.50), (0.50, 0.99)]
    constraints = [{'type': 'ineq', 'fun': lambda p: 0.999 - p[1] - p[2]}]
    result = minimize(garch_loglik, x0, args=(returns,), method='SLSQP',
                      bounds=bounds, constraints=constraints, options={'maxiter': 2000})
    omega, alpha, beta = result.x
    T = len(returns)
    sigma2 = np.zeros(T)
    sigma2[0] = np.var(returns)
    for t in range(1, T):
        sigma2[t] = omega + alpha * returns[t - 1] ** 2 + beta * sigma2[t - 1]
    sigma2 = np.maximum(sigma2, 1e-10)
    uncond_var = omega / (1 - alpha - beta) if (alpha + beta) < 1 else np.inf
    persistence = alpha + beta
    half_life = np.log(0.5) / np.log(persistence) if persistence < 1 else np.inf
    return {
        'omega': omega, 'alpha': alpha, 'beta': beta,
        'sigma2_series': sigma2, 'sigma_series': np.sqrt(sigma2),
        'half_life': half_life, 'unconditional_var': uncond_var,
        'persistence': persistence, 'loglik': -result.fun
    }

def garch_forecast(fit_result, horizon=30):
    """Generate volatility forecasts h steps ahead."""
    omega, alpha, beta = fit_result['omega'], fit_result['alpha'], fit_result['beta']
    sigma2_last = fit_result['sigma2_series'][-1]
    eps_last = fit_result['sigma_series'][-1]
    forecasts = np.zeros(horizon)
    for h in range(1, horizon + 1):
        if h == 1:
            forecasts[0] = omega + alpha * eps_last ** 2 + beta * sigma2_last
        else:
            forecasts[h - 1] = omega + (alpha + beta) * forecasts[h - 2]
    uncond_var = omega / (1 - alpha - beta) if (alpha + beta) < 1 else np.inf
    return {
        'variance_forecast': forecasts,
        'volatility_forecast': np.sqrt(forecasts),
        'converges_to_uncond': forecasts[-1] if alpha + beta < 1 else np.inf,
        'long_run_var': uncond_var
    }`,
  inputOutputSpec: [
    { input: 'returns — 1D array of log or simple returns r_t', output: 'omega — estimated intercept (base variance level) of the conditional variance equation' },
    { input: 'alpha_init — initial guess for ARCH sensitivity parameter', output: 'alpha — estimated ARCH coefficient (sensitivity to recent squared shock)' },
    { input: 'beta_init — initial guess for GARCH persistence parameter', output: 'beta — estimated GARCH coefficient (persistence of past variance)' },
    { input: 'horizon — number of steps for volatility projection', output: 'sigma_series — time-series of conditional volatility estimates σ_t' },
    { input: 'Unconditional variance ω/(1-α-β) for long-run reference', output: 'variance_forecast — h-step-ahead conditional variance path' },
    { input: 'Half-life t_{1/2} for shock decay interpretation', output: 'half_life — periods for a volatility shock to decay by 50%' },
  ],
  failureModes: [
    { condition: 'Persistence parameter α + β ≥ 1 (integrated GARCH)', consequence: 'Unconditional variance is infinite or undefined; the process does not revert to a long-run mean, and forecast convergence fails', mitigation: 'Constrain optimization to α + β < 1; if estimated persistence is near 1, consider FIGARCH (fractionally integrated) which allows long-memory in volatility without unit-root non-stationarity' },
    { condition: 'Asymmetric leverage effects (negative returns increase volatility more)', consequence: 'Symmetric GARCH underestimates volatility after negative shocks and overestimates after positive shocks of equal magnitude', mitigation: 'Use EGARCH (Nelson, 1991) or GJR-GARCH (Glosten, Jagannathan, Runkle, 1993) which include sign-dependent asymmetry terms' },
    { condition: 'Regime shifts in volatility dynamics (structural breaks in ω, α, β)', consequence: 'Single-regime GARCH produces biased parameter estimates and mis-calibrated VaR, especially across regime boundaries', mitigation: 'Apply Markov-switching GARCH (MS-GARCH) or use recursive/changepoint detection to partition the sample into volatility regimes' },
    { condition: 'Fat-tailed innovations (excess kurtosis >> 3) mismodeled by Gaussian likelihood', consequence: 'MLE underweights extreme observations, producing under-calibrated VaR limits and poorly specified prediction intervals', mitigation: 'Replace Gaussian with Student-t or Generalized Error Distribution (GED) likelihood; use robust quasi-maximum likelihood (QMLE) which remains consistent under misspecification' },
    { condition: 'Very short sample size (T < 200) relative to parameter count', consequence: 'Log-likelihood surface is poorly identified, leading to convergence failures or boundary solutions with α = 0', mitigation: 'Use panel-GARCH if cross-sectional data available; apply Bayesian priors on (α, β); initialize optimization with method-of-moments estimates' },
    { condition: 'Microstructure noise in high-frequency data (bid-ask bounce, discretization)', consequence: 'Inflated apparent volatility and spurious ARCH effects that do not reflect true price dynamics', mitigation: 'Apply realized volatility measures (e.g., RV5) or use the Heterogeneous Autoregressive (HAR) model as an alternative to tick-level GARCH' },
  ],
};

export default dossier;
