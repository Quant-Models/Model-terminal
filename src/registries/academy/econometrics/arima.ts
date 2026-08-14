// ============================================================================
// Academy dossier — ARIMA
// ============================================================================
import type { AcademyDossier } from '../index';
import { DOMAIN_COLORS } from '../../../shared/types/newModels';

const dossier: AcademyDossier = {
  id: 'ARIMA',
  name: 'Autoregressive Integrated Moving Average (ARIMA)',
  domain: 'Statistical Arbitrage & Econometrics',
  domainColor: DOMAIN_COLORS['Statistical Arbitrage & Econometrics'],
  theoreticalContext: `The Autoregressive Integrated Moving Average (ARIMA) model, formalized by George Box and Gwilym Jenkins in their seminal 1970 text, is the canonical framework for univariate time-series forecasting. ARIMA combines three components: autoregressive (AR) terms capturing linear dependence on past values, an integration (I) step that differences the series to achieve stationarity, and moving average (MA) terms that model the dependence on past forecast errors. The Box-Jenkins methodology prescribes a systematic three-stage procedure — identification via ACF/PACF analysis, estimation via conditional sum-of-squares or maximum likelihood, and diagnostic checking of residuals — to select the appropriate orders (p, d, q). The model's strength lies in its parsimony and generality: any stationary linear process can be approximated by a sufficiently high-order ARMA model, and differencing handles the non-stationarity ubiquitous in financial and macroeconomic data. Despite the advent of machine-learning forecasting methods, ARIMA remains the baseline benchmark in empirical macroeconomics, demand planning, and volatility pre-filtering, precisely because its parameters have transparent economic interpretation and its forecast intervals have well-understood frequentist properties.`,
  baselineAssumptions: [
    'The differenced series Y_t = ∇^d X_t is weakly stationary: its mean, variance, and autocovariance structure are time-invariant.',
    'The innovation process ε_t is Gaussian white noise: ε_t ∼ i.i.d. N(0, σ²) with zero mean and constant variance.',
    'The AR polynomial Φ(L) has all roots outside the unit circle, ensuring causal and invertible representation.',
    'The MA polynomial Θ(L) has all roots outside the unit circle, guaranteeing a unique causal invertible ARMA representation.',
    'The optimal lag orders (p, d, q) are correctly identified via ACF/PACF structure or information criteria (AIC/BIC).',
    'No structural breaks, deterministic trends, or exogenous interventions contaminate the series over the estimation window.',
    'Sample size is sufficiently large (n > 50) for asymptotic distributional properties of MLE estimators to hold.',
  ],
  mathematicalFoundation: [
    '\\nabla^d X_t = (1 - L)^d X_t \\quad \\text{(differencing operator with lag operator } L^k X_t = X_{t-k}\\text{)}',
    '\\Phi(L) Y_t = \\Theta(L) \\varepsilon_t \\quad \\text{where } \\Phi(L) = 1 - \\sum_{i=1}^p \\phi_i L^i, \\; \\Theta(L) = 1 + \\sum_{j=1}^q \\theta_j L^j',
    '\\hat{X}_{t+h|t} = X_t + \\sum_{k=1}^{h} \\hat{Y}_{t+k|t} \\quad \\text{(recursive forecast integration)}',
    '\\text{AIC} = 2k - 2\\ln(\\hat{L}), \\quad \\text{BIC} = k\\ln(n) - 2\\ln(\\hat{L}) \\quad \\text{(model selection criteria)}',
    '\\ell(\\phi, \\theta, \\sigma^2) = -\\frac{n}{2}\\ln(2\\pi) - \\frac{n}{2}\\ln(\\hat{\\sigma}^2) - \\frac{1}{2\\hat{\\sigma}^2}\\sum_{t=1}^n \\hat{\\varepsilon}_t^2 \\quad \\text{(Gaussian log-likelihood)}',
  ],
  implementationCode: `import numpy as np
from scipy.optimize import minimize
from scipy import stats

def arima_difference(x, d):
    """Apply differencing d times to achieve stationarity."""
    y = x.copy()
    for _ in range(d):
        y = np.diff(y)
    return y

def arima_integrate(y_forecast, x_last, d):
    """Invert differencing: cumulate forecasted differences back to levels."""
    if d == 0:
        return y_forecast
    result = y_forecast.copy()
    for k in range(d):
        result = np.cumsum(result) + x_last[-(d - k)]
    return result

def arima_css(params, y, p, q):
    """Conditional sum-of-squares likelihood for ARMA(p,q) on stationary series y."""
    phi = params[:p]
    theta = params[p:p + q]
    n = len(y)
    max_lag = max(p, q)
    residuals = np.zeros(n)
    for t in range(max_lag, n):
        ar_term = np.dot(phi, y[t - p:t][::-1]) if p > 0 else 0.0
        ma_term = np.dot(theta, residuals[t - q:t][::-1]) if q > 0 else 0.0
        residuals[t] = y[t] - ar_term - ma_term
    ss = np.sum(residuals[max_lag:] ** 2)
    return ss

def arima_fit(x, p=1, d=1, q=1):
    """
    Fit ARIMA(p,d,q) via conditional sum-of-squares.

    Parameters
    ----------
    x : np.ndarray — observed time series
    p : int — AR order
    d : int — integration order
    q : int — MA order

    Returns
    -------
    dict with phi, theta, sigma2, residuals, loglik, aic, bic
    """
    y = arima_difference(x, d)
    n = len(y)
    x0 = np.zeros(p + q)
    obj = lambda params: arima_css(params, y, p, q)
    result = minimize(obj, x0, method='Nelder-Mead', options={'maxiter': 5000})
    phi = result.x[:p]
    theta = result.x[p:p + q]
    ss = result.fun
    sigma2 = ss / (n - max(p, q))
    loglik = -n / 2 * np.log(2 * np.pi) - n / 2 * np.log(sigma2) - ss / (2 * sigma2)
    k = p + q + 1
    aic = 2 * k - 2 * loglik
    bic = k * np.log(n) - 2 * loglik
    max_lag = max(p, q)
    residuals = np.zeros(n)
    for t in range(max_lag, n):
        ar_t = np.dot(phi, y[t - p:t][::-1]) if p > 0 else 0.0
        ma_t = np.dot(theta, residuals[t - q:t][::-1]) if q > 0 else 0.0
        residuals[t] = y[t] - ar_t - ma_t
    return {
        'phi': phi, 'theta': theta, 'sigma2': sigma2,
        'residuals': residuals, 'loglik': loglik, 'aic': aic, 'bic': bic
    }

def arima_forecast(x, p, d, q, horizon=20):
    """
    Generate h-step-ahead forecasts with approximate 95% confidence bands.

    Returns
    -------
    dict with point_forecast, lower_95, upper_95
    """
    fit = arima_fit(x, p, d, q)
    y = arima_difference(x, d)
    phi, theta = fit['phi'], fit['theta']
    sigma = np.sqrt(fit['sigma2'])
    n = len(y)
    extended = np.concatenate([y, np.zeros(horizon)])
    residuals = np.concatenate([fit['residuals'], np.zeros(horizon)])
    for h in range(1, horizon + 1):
        t = n + h - 1
        ar_t = np.dot(phi, extended[t - p:t][::-1]) if p > 0 else 0.0
        ma_t = np.dot(theta, residuals[t - q:t][::-1]) if q > 0 else 0.0
        extended[t] = ar_t + ma_t
    y_forecast = extended[n:n + horizon]
    point = arima_integrate(y_forecast, x, d)
    std_err = sigma * np.sqrt(np.arange(1, horizon + 1))
    return {
        'point_forecast': point,
        'lower_95': point - 1.96 * std_err,
        'upper_95': point + 1.96 * std_err
    }`,
  inputOutputSpec: [
    { input: 'x — 1D array of observed time-series values (prices, returns, or levels)', output: 'point_forecast — h-step-ahead point predictions in original units' },
    { input: 'p — autoregressive lag order (number of AR terms)', output: 'phi — estimated AR coefficients φ_1, ..., φ_p' },
    { input: 'd — integration order (number of differencing steps)', output: 'theta — estimated MA coefficients θ_1, ..., θ_q' },
    { input: 'q — moving average lag order (number of MA terms)', output: 'sigma2 — estimated innovation variance σ²_ε' },
    { input: 'horizon — number of forecast steps ahead', output: 'lower_95, upper_95 — 95% prediction interval bounds' },
    { input: 'AIC/BIC values for model selection across competing (p,d,q) specifications', output: 'aic, bic — information criteria for model comparison (lower = better)' },
  ],
  failureModes: [
    { condition: 'Series has a stochastic trend (unit root) and differencing order d is set too low', consequence: 'ARMA estimation on a non-stationary series produces spurious regressions with non-decaying ACF and unreliable coefficient estimates', mitigation: 'Apply ADF or KPSS unit-root tests before estimation; increase d until stationarity is confirmed by residual diagnostics' },
    { condition: 'Structural break or regime shift in the data-generating process', consequence: 'Parameters estimated across the break are a weighted average of two regimes, producing biased forecasts and inflated residual variance', mitigation: 'Use Chow or Bai-Perron breakpoint tests; re-estimate on regime-specific sub-samples or employ switching-regime ARIMA variants' },
    { condition: 'Heavy-tailed or skewed innovation distribution (excess kurtosis > 3)', consequence: 'Gaussian MLE produces inefficient estimates and under-calibrated prediction intervals that understate tail risk', mitigation: 'Use Student-t or GARCH-in-mean variants; apply robust standard errors and compare empirical vs. theoretical residual quantiles via QQ plot' },
    { condition: 'Overfitting: selecting (p,q) too high relative to sample size', consequence: 'Estimated model captures noise rather than signal, producing wildly oscillating out-of-sample forecasts with large variance', mitigation: 'Use BIC (which penalizes complexity more heavily) for lag selection; impose parsimony constraints and validate with rolling-origin cross-validation' },
    { condition: 'Seasonality or periodic components not captured by the (p,d,q) specification', consequence: 'Systematic periodic patterns remain in residuals, violating white-noise assumptions and degrading forecast accuracy', mitigation: 'Include seasonal differencing (D) and seasonal AR/SMA terms to form a SARIMA(p,d,q)(P,D,Q)_s model' },
  ],
};

export default dossier;
