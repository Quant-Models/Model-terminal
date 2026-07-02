# ARIMA — Technical Specification

> **Domain:** Statistical Arbitrage & Econometrics
> **Engine:** Autoregressive Integrated Moving Average — Box-Jenkins Methodology
> **Version:** 1.0.0

---

## 📊 1. The Mathematical Core

### Step A: Differencing — Achieving Stationarity

The integration order $d$ applies successive differences to remove unit roots and stabilize variance:

$$\nabla^d X_t = (1 - L)^d X_t$$

where $L$ is the lag operator $L^k X_t = X_{t-k}$. After $d$ rounds of differencing, the series $\nabla^d X_t$ is assumed stationary.

### Step B: ARMA on Differenced Series

The stationary series $Y_t = \nabla^d X_t$ is modeled as an ARMA($p,q$) process:

$$\Phi(L) Y_t = \Theta(L) \varepsilon_t$$

Expanded:

$$\left(1 - \sum_{i=1}^{p} \phi_i L^i\right) Y_t = \left(1 + \sum_{j=1}^{q} \theta_j L^j\right) \varepsilon_t$$

### Step C: Forecast Propagation

Forecasts are generated recursively. The $h$-step ahead prediction integrates the differenced forecasts via inversion:

$$\hat{X}_{t+h|t} = X_t + \sum_{k=1}^{h} \hat{Y}_{t+k|t}$$

---

## ⚙️ 2. What Data It Needs (The Input Parameters)

| Parameter | Symbol | Domain | Default | Description |
|-----------|--------|--------|---------|-------------|
| **AR Order** | $p$ | $[0, 5]$ | $1$ | Number of autoregressive lags |
| **Integration Order** | $d$ | $[0, 2]$ | $1$ | Number of differences to apply |
| **MA Order** | $q$ | $[0, 5]$ | $1$ | Number of moving-average lags |
| **Forecast Horizon** | $n_{\text{days}}$ | $[1, 90]$ | $20$ | Number of steps ahead to predict |

---

## 📈 3. What It Shows After Execution (The Detailed Output)

| Metric | Formula | Interpretation |
|--------|---------|----------------|
| **AR Coefficients** | $\phi_1, \dots, \phi_p$ | Strength of autoregressive dependence |
| **MA Coefficients** | $\theta_1, \dots, \theta_q$ | Moving-average weight on past shocks |
| **AIC / BIC** | $\text{AIC} = 2k - 2\ln(\hat{L})$ | Model selection criteria — lower is better |
| **Forecast Path** | $\hat{X}_{t+1:t+n}$ | Point forecast with confidence bands |
| **Residual Std Error** | $\hat{\sigma}_\varepsilon$ | Standard deviation of the white-noise innovations |

---

## 🎨 4. The Live Output Animation (Right Panel)

### The Interaction Physics

**1. Forecast Trajectory (280px):** A line chart overlaying historical series (white) and forecast path (neon cyan) with $2\sigma$ confidence bands (translucent cyan fill). Each slider tick recomputes via `useMemo` in under 12ms.

**2. ACF / PACF Diagnostics (180px):** Side-by-side bar charts of the autocorrelation and partial autocorrelation functions. Blue bars indicate significant lags; the dashed red line marks the $\pm 1.96/\sqrt{n}$ significance threshold.

**3. Residual QQ Plot (120px):** A scatter of standardized residuals against theoretical normal quantiles. Deviations from the diagonal reveal non-normality or fat tails.

**4. Log-Likelihood Trace (80px):** A compact readout of the log-likelihood at convergence and the selected $p$, $d$, $q$ values.

---

## 🔄 Engine Architecture & Data Flow

```
┌─────────────────────────────────────────────────────────────────────┐
│                    ARIMA ENGINE DATA FLOW                             │
├─────────────────────────────────────────────────────────────────────┤
│                                                                     │
│  ┌──────────────┐     ┌──────────────────┐     ┌───────────────┐   │
│  │  PARAMETER   │────▶│  BOX-JENKINS     │────▶│  FORECAST     │   │
│  │  CONTROLS    │     │  ESTIMATOR       │     │  GENERATOR    │   │
│  │  • p, d, q   │     │  • differencing  │     │  • point      │   │
│  │  • nDays     │     │  • MLE via CSS   │     │  • intervals  │   │
│  └──────────────┘     │  • coef storage  │     └───────┬───────┘   │
│                       └──────────────────┘             │           │
│                              │                         ▼           │
│                              ▼          ┌────────────────────────┐  │
│                       ┌──────────────┐  │   DIAGNOSTIC CHARTS    │  │
│                       │  RESIDUAL    │──▶  • ACF / PACF bars     │  │
│                       │  ANALYSIS    │  │  • QQ scatter          │  │
│                       └──────────────┘  │  • Ljung-Box stat      │  │
│                                         └────────────────────────┘  │
│                                                                     │
└─────────────────────────────────────────────────────────────────────┘
```

### Computation Timing

Full MLE converges in approximately **12ms** via conditional sum-of-squares. Forecasting and diagnostic statistics add under 2ms. All state updates are batched in a single `useMemo` dependency chain.
