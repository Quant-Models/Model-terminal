# Value at Risk (VaR) — Technical Specification

> **Domain:** Portfolio Construction & Risk Management
> **Engine:** Parametric (Variance-Covariance) Approach
> **Version:** 1.0.0 | **computeTime:** 20ms | **Desk:** Desk 4

---

## 📊 1. The Mathematical Core

VaR measures the maximum expected loss over a given horizon at a confidence level $\alpha$:

$$ \text{VaR}_\alpha = \Phi^{-1}(\alpha) \cdot \sigma \cdot \sqrt{T} - \mu \cdot T $$

where $\Phi^{-1}$ is the inverse normal CDF, $\sigma$ is daily volatility, $T$ is the horizon in days, and $\mu$ is the daily drift.

Under the parametric approach with normally distributed returns:

$$ \text{VaR}_{0.95} = 1.645 \cdot \sigma \cdot \sqrt{T} - \mu \cdot T $$

Monte Carlo simulation draws $N$ paths from $N(\mu, \sigma^2)$ and takes the empirical $\alpha$-quantile.

---

## ⚙️ 2. Input Parameters

| Parameter | Symbol | Default | Range | Description |
|-----------|--------|---------|-------|-------------|
| Portfolio Value | $V$ | 1,000,000 | $[10K, 100M]$ | Notional capital |
| Daily Volatility | $\sigma$ | 0.015 | $[0.001, 0.10]$ | Daily return std dev |
| Horizon | $T$ | 10 | $[1, 252]$ | Days ahead |
| Simulations | $N$ | 5,000 | $[100, 100K]$ | MC sample count |
| Drift | $\mu$ | 0.0005 | $[-0.01, 0.01]$ | Daily expected return |
| Confidence | $\alpha$ | 0.95 | $[0.90, 0.99]$ | VaR confidence level |

---

## 📈 3. Detailed Output

| Metric | Formula | Interpretation |
|--------|---------|----------------|
| VaR (dollar) | $V \cdot \text{VaR}_\alpha$ | Max loss at $\alpha$ confidence |
| Conditional VaR | $E[L \mid L > \text{VaR}]$ | Expected loss beyond VaR |
| Horizon Scaling | $\sigma\sqrt{T}$ | Square-root-of-time scaling |
| Loss Distribution | — | Full empirical loss histogram |

---

## 🎨 4. Live Output Animation

**1. Loss Distribution Histogram (260px):** Bell-shaped histogram of simulated P&L with VaR threshold as a vertical red line and CVaR region shaded dark red.

**2. Horizon Decay Curve (120px):** Line chart showing VaR scaling with $\sqrt{T}$ across horizons.

**3. Scenario Waterfall (100px):** Rank-ordered simulated loss bar chart highlighting the $\alpha$ cutoff.

---

## 🔄 Engine Architecture & Data Flow

```
┌──────────────┐    ┌───────────────────┐    ┌──────────────────┐
│  PARAMETERS  │───▶│  MONTE CARLO      │───▶│  QUANTILE        │
│  • V, σ, μ   │    │  GENERATOR        │    │  ESTIMATOR       │
│  • T, N, α   │    │  N draws ~ N(μ,σ²)│    │  sort + index    │
└──────────────┘    └───────────────────┘    └──────────────────┘
```

All draws are vectorized (no loops). Sorting is $O(N \log N)$. Total compute: **20ms**.
