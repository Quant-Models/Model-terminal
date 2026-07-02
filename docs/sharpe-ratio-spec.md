# Sharpe Ratio — Technical Specification

> **Domain:** Portfolio Construction & Risk Management
> **Engine:** Max Sharpe Ratio Optimization
> **Version:** 1.0.0 | **computeTime:** 14ms | **Desk:** Desk 9

---

## 📊 1. The Mathematical Core

The Sharpe Ratio measures excess return per unit of total risk:

$$ \text{SR} = \frac{R_p - R_f}{\sigma_p} $$

The maximum Sharpe Ratio portfolio (tangency portfolio) is found analytically:

$$ w^* = \frac{\Sigma^{-1}(\mu - R_f \cdot \mathbf{1})}{\mathbf{1}^T \Sigma^{-1}(\mu - R_f \cdot \mathbf{1})} $$

This is the portfolio on the efficient frontier with the highest slope from the risk-free rate.

---

## ⚙️ 2. Input Parameters

| Parameter | Symbol | Default | Range | Description |
|-----------|--------|---------|-------|-------------|
| Lookback Days | $d$ | 252 | $[63, 756]$ | Return estimation window |
| Risk-Free Rate | $R_f$ | 0.04 | $[0, 0.10]$ | Annual risk-free rate |
| Number of Assets | $n$ | 5 | $[2, 200]$ | Universe size |

---

## 📈 3. Detailed Output

| Metric | Formula | Interpretation |
|--------|---------|----------------|
| Max SR | $\max_w \text{SR}(w)$ | Maximum achievable Sharpe |
| Tangency Weights | $w^*$ | Tangent portfolio allocation |
| Portfolio Return | $R_p = w^{*T}\mu$ | Expected return at optimum |
| Portfolio Risk | $\sigma_p = \sqrt{w^{*T}\Sigma w^*}$ | Volatility at optimum |

---

## 🎨 4. Live Output Animation

**1. CAL + Efficient Frontier (240px):** Capital Allocation Line (CAL) tangent to the efficient frontier — tangency point highlighted as a cyan star. X-axis: $\sigma_p$, Y-axis: $R_p$.

**2. Sharpe Ratio Surface (140px):** Heatmap of SR across two selected asset weights (grid search), with the maximum point marked.

**3. Rolling Sharpe (100px):** Time series of rolling 60-day Sharpe ratio using the optimal weights.

---

## 🔄 Engine Architecture & Data Flow

```
┌──────────────┐    ┌───────────────────┐    ┌──────────────────┐
│  PARAMETERS  │───▶│  TANGENCY         │───▶│  FRONTIER        │
│  • d, R_f, n │    │  SOLVER           │    │  GENERATOR       │
│  • μ, Σ      │    │  w* = Σ⁻¹(μ-Rf)/₁ᵀΣ⁻¹(μ-Rf)│  CAL + frontier plot│
└──────────────┘    └───────────────────┘    └──────────────────┘
```

Closed-form matrix solution via $\Sigma^{-1}$. Total compute: **14ms**.
