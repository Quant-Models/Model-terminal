# Sortino Ratio — Technical Specification

> **Domain:** Portfolio Construction & Risk Management
> **Engine:** Downside Deviation Optimization
> **Version:** 1.0.0 | **computeTime:** 14ms | **Desk:** Desk 9

---

## 📊 1. The Mathematical Core

The Sortino Ratio penalizes only downside volatility, unlike the Sharpe Ratio which penalizes total volatility:

$$ S = \frac{R_p - \text{MAR}}{\sigma_d} $$

where MAR is the minimum acceptable return and $\sigma_d$ is the downside deviation:

$$ \sigma_d = \sqrt{\frac{1}{T} \sum_{t=1}^T \min(R_t - \text{MAR}, 0)^2} $$

The optimization maximizes $S$ by solving:

$$ w^* = \arg\max_w \frac{w^T\mu - \text{MAR}}{\sqrt{\frac{1}{T}\sum_{t=1}^T \min(w^T R_t - \text{MAR}, 0)^2}} $$

---

## ⚙️ 2. Input Parameters

| Parameter | Symbol | Default | Range | Description |
|-----------|--------|---------|-------|-------------|
| Lookback Days | $d$ | 252 | $[63, 756]$ | Return history window |
| Min Acceptable Return | MAR | 0.02 | $[0, 0.15]$ | Threshold for "downside" |
| Number of Assets | $n$ | 5 | $[2, 50]$ | Universe size |

---

## 📈 3. Detailed Output

| Metric | Formula | Interpretation |
|--------|---------|----------------|
| Sortino Ratio | $S$ | Downside risk-adjusted return |
| Downside Dev | $\sigma_d$ | Volatility of negative returns |
| Upside Capture | $\sigma_u = \sqrt{\frac{1}{T}\sum \max(R_t - \text{MAR}, 0)^2}$ | Upside semi-deviation |
| Skewness Adj | — | Downside/upside volatility ratio |

---

## 🎨 4. Live Output Animation

**1. Return Distribution with MAR (240px):** Histogram of portfolio returns with MAR line, downside region shaded red, upside region green.

**2. Rolling Sortino (140px):** Line chart of rolling 60-day Sortino vs Sharpe for comparison.

**3. Weight Sensitivity (100px):** Small multiples showing Sortino ratio changes as each asset weight varies $\pm 20\%$.

---

## 🔄 Engine Architecture & Data Flow

```
┌──────────────┐    ┌───────────────────┐    ┌──────────────────┐
│  PARAMETERS  │───▶│  DOWNSIDE         │───▶│  RATIO           │
│  • d, MAR, n │    │  DEVIATION        │    │  OPTIMIZER       │
│  • R_t matrix │    │  σd = √(mean(min(R-MAR,0)²))│  max (μ-MAR)/σd │
└──────────────┘    └───────────────────┘    └──────────────────┘
```

Downside deviation computed as a single vectorized pass. Total compute: **14ms**.
