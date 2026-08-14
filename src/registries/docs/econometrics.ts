// ============================================================================
// econometrics — Model documentation registry (domain slice)
// ============================================================================
import type { ModelDoc } from './index';

export const ECONOMETRICS_DOCS: Record<string, ModelDoc> = {


  GARCH: {
    modelId: 'GARCH',
    title: 'GARCH(1,1) Volatility Model',
    domain: 'Derivatives Pricing & Volatility',
    proofs: [
      'σ²_t = ω + α ε²_{t-1} + β σ²_{t-1}',
      'Stationarity condition: α + β < 1',
      'Unconditional variance: σ² = ω / (1 - α - β)',
      'Generalized Autoregressive Conditional Heteroskedasticity',
    ],
    params: [
      { symbol: 'ω', name: 'Omega', definition: 'Constant term in variance equation', typicalRange: '0 - 0.001', unit: 'Variance' },
      { symbol: 'α', name: 'Alpha', definition: 'ARCH coefficient (lagged return sensitivity)', typicalRange: '0.01 - 0.30', unit: 'Coefficient' },
      { symbol: 'β', name: 'Beta', definition: 'GARCH coefficient (persistence)', typicalRange: '0.50 - 0.98', unit: 'Coefficient' },
      { symbol: 'T', name: 'Forecast Horizon', definition: 'Number of steps to forecast volatility', typicalRange: '1 - 252', unit: 'Days' },
    ],
    whitepapers: [
      { title: 'Autoregressive Conditional Heteroskedasticity with Estimates of the Variance of United Kingdom Inflation', authors: 'R. Engle', year: 1982, description: 'Introduced the ARCH model, foundational for time-varying volatility estimation.' },
      { title: 'Generalized Autoregressive Conditional Heteroskedasticity', authors: 'T. Bollerslev', year: 1986, description: 'Extended ARCH to GARCH(1,1) enabling parsimonious volatility clustering.' },
    ],
    codeSnippets: [
      {
        lang: 'python',
        label: 'GARCH(1,1) Forecast',
        code: `def garch_forecast(omega, alpha, beta, last_var, last_return, steps):
    var = omega + alpha * last_return**2 + beta * last_var
    forecasts = [var]
    for _ in range(1, steps):
        var = omega + (alpha + beta) * var
        forecasts.append(var)
    return forecasts`,
      },
    ],
  },


  ARIMA: {
    modelId: 'ARIMA',
    title: 'ARIMA Time Series Model',
    domain: 'Econometric & Statistical Methods',
    proofs: [
      'ARIMA(p,d,q): (1-∑φᵢLⁱ)(1-L)ᵈyₜ = (1+∑θⱼLʲ)εₜ',
      'AR component: autoregressive terms capturing mean reversion',
      'I component: differencing for stationarity',
      'MA component: moving average of lagged forecast errors',
      'Box-Jenkins methodology for model identification',
    ],
    params: [
      { symbol: 'p', name: 'AR Order', definition: 'Autoregressive term count', typicalRange: '0 - 5', unit: 'Lags' },
      { symbol: 'd', name: 'Differencing', definition: 'Integration order for stationarity', typicalRange: '0 - 2', unit: 'Order' },
      { symbol: 'q', name: 'MA Order', definition: 'Moving average term count', typicalRange: '0 - 5', unit: 'Lags' },
    ],
    whitepapers: [
      { title: 'Time Series Analysis: Forecasting and Control', authors: 'G. Box, G. Jenkins', year: 1970, description: 'Foundational text on ARIMA modeling and the Box-Jenkins methodology.' },
    ],
    codeSnippets: [
      {
        lang: 'python',
        label: 'ARIMA Forecast',
        code: `from statsmodels.tsa.arima.model import ARIMA

def arima_forecast(data, p, d, q, steps):
    model = ARIMA(data, order=(p, d, q))
    res = model.fit()
    return res.forecast(steps)`,
      },
    ],
  },


  OU_PROCESS: {
    modelId: 'OU_PROCESS',
    title: 'Ornstein-Uhlenbeck Mean-Reverting Process',
    domain: 'Econometric & Statistical Methods',
    proofs: [
      'dXₜ = θ(μ - Xₜ)dt + σdWₜ',
      'E[Xₜ] = μ + (X₀ - μ)e^{-θt}',
      'Var[Xₜ] = σ²/(2θ)(1 - e^{-2θt})',
      'Stationary distribution: N(μ, σ²/2θ)',
      'Widely used for interest rates, FX, and spread trading',
    ],
    params: [
      { symbol: 'θ', name: 'Theta (Speed)', definition: 'Mean reversion strength', typicalRange: '0.01 - 10', unit: 'Rate' },
      { symbol: 'μ', name: 'Long-Run Mean', definition: 'Equilibrium level of the process', typicalRange: '10 - 200', unit: 'Level' },
      { symbol: 'σ', name: 'Sigma', definition: 'Instantaneous volatility', typicalRange: '0.1 - 20', unit: 'Vol' },
      { symbol: 'X₀', name: 'Initial Value', definition: 'Current value of the process', typicalRange: '10 - 200', unit: 'Level' },
      { symbol: 'T', name: 'Time Horizon', definition: 'Simulation time horizon', typicalRange: '0.1 - 10', unit: 'Years' },
    ],
    whitepapers: [
      { title: 'The Pricing of Options on Assets Subject to Indexation or Mean Reversion', authors: 'S. Heston, C. Loewenstein', year: 1990, description: 'Extended option pricing to mean-reverting processes including OU.' },
    ],
    codeSnippets: [
      {
        lang: 'python',
        label: 'OU Simulation',
        code: `def ou_process(X0, theta, mu, sigma, T, n=252):
    dt = T / n
    X = np.zeros(n+1)
    X[0] = X0
    for i in range(n):
        dW = np.random.normal(0, np.sqrt(dt))
        X[i+1] = X[i] + theta*(mu - X[i])*dt + sigma*dW
    return X`,
      },
    ],
  },


  BOLLINGER_BANDS: {
    modelId: 'BOLLINGER_BANDS',
    title: 'Bollinger Bands Technical Indicator',
    domain: 'Econometric & Statistical Methods',
    proofs: [
      'Middle Band = n-period SMA',
      'Upper Band = SMA + k × σ(SMA)',
      'Lower Band = SMA - k × σ(SMA)',
      'Standard: n = 20, k = 2 (95% confidence)',
      'Bands widen/shrink with volatility (adaptive)',
    ],
    params: [
      { symbol: 'n', name: 'Period', definition: 'SMA lookback window', typicalRange: '10 - 50', unit: 'Days' },
      { symbol: 'k', name: 'Multiplier', definition: 'Standard deviation multiple', typicalRange: '1 - 3', unit: 'Multiple' },
      { symbol: 'σ', name: 'Sigma', definition: 'Rolling standard deviation factor', typicalRange: '0.5 - 3', unit: 'Factor' },
    ],
    whitepapers: [
      { title: 'Bollinger on Bollinger Bands', authors: 'J. Bollinger', year: 2002, description: 'Definitive guide to the Bollinger Bands methodology and trading applications.' },
    ],
    codeSnippets: [
      {
        lang: 'python',
        label: 'Bollinger Bands',
        code: `def bollinger_bands(prices, n=20, k=2):
    sma = prices.rolling(n).mean()
    std = prices.rolling(n).std()
    upper = sma + k * std
    lower = sma - k * std
    return sma, upper, lower`,
      },
    ],
  },


  VAR_ECONOMETRIC: {
    modelId: 'VAR_ECONOMETRIC',
    title: 'Vector Autoregression (VAR)',
    domain: 'Statistical Arbitrage & Econometrics',
    proofs: [
      'Y_t = c + A₁Y_{t-1} + A₂Y_{t-2} + ... + AₚY_{t-p} + ε_t',
      'ε_t ~ N(0, Σ), white noise vector',
      'Granger causality tested via F-test on lag coefficients',
      'Impulse response functions trace effect of shock through system',
    ],
    params: [
      { symbol: 'p', name: 'Lag Order', definition: 'Number of lagged periods in the VAR', typicalRange: '1 - 12', unit: 'Integer' },
      { symbol: 'nSeries', name: 'Number of Series', definition: 'Dimension of the VAR system', typicalRange: '2 - 10', unit: 'Integer' },
      { symbol: 'nDays', name: 'Sample Length', definition: 'Number of observations', typicalRange: '50 - 2000', unit: 'Integer' },
    ],
    whitepapers: [
      { title: 'Forecasting and Policy Rules in the Euro Area', authors: 'A. Musso, L. Stracca, D. Drechsel', year: 2007, description: 'Applied VAR modeling for macroeconomic forecasting and policy analysis.' },
    ],
    codeSnippets: [
      {
        lang: 'python',
        label: 'VAR Forecast',
        code: `import numpy as np

def var_forecast(Y, A_list, steps=5):
    n = Y.shape[0]
    forecasts = [Y[-1]]
    for _ in range(steps):
        y_next = np.zeros(n)
        for p, A in enumerate(A_list):
            y_next += A @ forecasts[-(p+1)]
        forecasts.append(y_next)
    return forecasts[1:]`,
      },
    ],
  },


  ECM: {
    modelId: 'ECM',
    title: 'Error Correction Model',
    domain: 'Statistical Arbitrage & Econometrics',
    proofs: [
      'ΔY_t = α(Y_{t-1} - βX_{t-1}) + Σ γᵢΔY_{t-i} + Σ δᵢΔX_{t-i} + ε_t',
      'α = speed of adjustment coefficient (converges to long-run equilibrium)',
      'β = cointegrating vector (long-run relationship)',
      'Combines short-run dynamics with long-run equilibrium constraint',
    ],
    params: [
      { symbol: 'r', name: 'Cointegration Rank', definition: 'Number of cointegrating relationships', typicalRange: '1 - 3', unit: 'Integer' },
      { symbol: 'p', name: 'VAR Lag Order', definition: 'Lag order of the underlying VAR', typicalRange: '1 - 8', unit: 'Integer' },
      { symbol: 'nSeries', name: 'Number of Series', definition: 'Dimension of the system', typicalRange: '2 - 6', unit: 'Integer' },
      { symbol: 'nDays', name: 'Sample Length', definition: 'Number of observations', typicalRange: '100 - 2000', unit: 'Integer' },
    ],
    whitepapers: [
      { title: 'Estimation and Testing of Cointegrated Vectors', authors: 'S. Johansen', year: 1991, description: 'Maximum likelihood framework for testing cointegration and estimating ECM.' },
    ],
    codeSnippets: [
      {
        lang: 'python',
        label: 'ECM Step',
        code: `def ecm_step(Y_prev, Y_prev2, X_prev, X_prev2, alpha, beta, gamma, delta):
    error_correction = alpha * (Y_prev - beta * X_prev)
    dy = error_correction + gamma * (Y_prev - Y_prev2) + delta * (X_prev - X_prev2)
    return Y_prev + dy`,
      },
    ],
  },


  KALMAN_FILTER: {
    modelId: 'KALMAN_FILTER',
    title: 'Kalman Filter',
    domain: 'Statistical Arbitrage & Econometrics',
    proofs: [
      'Predict: x̂_{t|t-1} = F·x̂_{t-1|t-1}, P_{t|t-1} = F·P_{t-1|t-1}Fᵀ + Q',
      'Update: K_t = P_{t|t-1}Hᵀ(H·P_{t|t-1}Hᵀ + R)⁻¹',
      'x̂_{t|t} = x̂_{t|t-1} + K_t(y_t - H·x̂_{t|t-1})',
      'P_{t|t} = (I - K_t·H)·P_{t|t-1}',
    ],
    params: [
      { symbol: 'nStates', name: 'State Dimension', definition: 'Number of latent state variables', typicalRange: '1 - 10', unit: 'Integer' },
      { symbol: 'nObs', name: 'Observation Dimension', definition: 'Number of observed variables', typicalRange: '1 - 5', unit: 'Integer' },
      { symbol: 'nDays', name: 'Sample Length', definition: 'Number of time steps', typicalRange: '20 - 1000', unit: 'Integer' },
    ],
    whitepapers: [
      { title: 'A New Approach to Linear Filtering and Prediction Problems', authors: 'R. E. Kalman', year: 1960, description: 'Foundational paper introducing the Kalman filter for optimal state estimation.' },
    ],
    codeSnippets: [
      {
        lang: 'python',
        label: 'Kalman Step',
        code: `import numpy as np

def kalman_step(F, H, Q, R, x, P, y):
    x_pred = F @ x
    P_pred = F @ P @ F.T + Q
    K = P_pred @ H.T @ np.linalg.inv(H @ P_pred @ H.T + R)
    x_upd = x_pred + K @ (y - H @ x_pred)
    P_upd = (np.eye(len(x)) - K @ H) @ P_pred
    return x_upd, P_upd`,
      },
    ],
  },


  GRANGER_CAUSALITY: {
    modelId: 'GRANGER_CAUSALITY',
    title: 'Granger Causality Test',
    domain: 'Statistical Arbitrage & Econometrics',
    proofs: [
      'F_{Y→X} = ln(Var(ε_X) / Var(ε_{X|Y}))',
      'H₀: Y does not Granger-cause X (restricted model fits as well)',
      'Test statistic: F = ((RSS_r - RSS_ur)/q) / (RSS_ur/(T-k))',
      'Significant F implies Y improves prediction of X beyond its own lags',
    ],
    params: [
      { symbol: 'maxLag', name: 'Maximum Lag', definition: 'Number of lags to test for causality', typicalRange: '1 - 20', unit: 'Integer' },
      { symbol: 'nSeries', name: 'Number of Series', definition: 'Variables in the system', typicalRange: '2 - 5', unit: 'Integer' },
      { symbol: 'nDays', name: 'Sample Length', definition: 'Number of observations', typicalRange: '50 - 2000', unit: 'Integer' },
      { symbol: 'alpha', name: 'Significance Level', definition: 'P-value threshold for rejecting null', typicalRange: '0.01 - 0.10', unit: 'Decimal' },
    ],
    whitepapers: [
      { title: 'Investigating Causal Relations by Econometric Models and Cross-Spectral Methods', authors: 'C. W. J. Granger', year: 1969, description: 'Introduced the concept of Granger causality for testing predictive relationships.' },
    ],
    codeSnippets: [
      {
        lang: 'python',
        label: 'Granger F-Test',
        code: `import numpy as np
from scipy.stats import f

def granger_f_test(X, Y, lag):
    T = len(X)
    Y_reg = Y[lag:]
    X_lags = np.column_stack([Y[lag-i-1:T-i-1] for i in range(lag)])
    XY_lags = np.column_stack([X[lag-i-1:T-i-1] for i in range(lag)])
    from numpy.linalg import lstsq
    _, rss_r, _, _ = lstsq(X_lags, Y_reg, rcond=None)
    _, rss_ur, _, _ = lstsq(np.column_stack([X_lags, XY_lags]), Y_reg, rcond=None)
    q = XY_lags.shape[1]
    k = X_lags.shape[1] + q
    f_stat = ((rss_r - rss_ur) / q) / (rss_ur / (T - k))
    p_val = 1 - f.cdf(f_stat, q, T - k)
    return f_stat, p_val`,
      },
    ],
  },
};
