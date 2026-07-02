# Risk Parity — Technical Specification

> **Domain:** Portfolio Construction & Risk Management
> **Engine:** Non-linear Convex Optimization
> **Version:** 1.0.0 | **computeTime:** 12ms | **Desk:** Desk 9

---

## 📊 1. The Mathematical Core

Risk parity equalizes the risk contribution of each asset to total portfolio risk:

$$ RC_i = w_i \cdot \frac{\partial \sigma_p}{\partial w_i} = \frac{w_i (\Sigma w)_i}{\sqrt{w^T \Sigma w}} $$

The objective is to minimize the sum of squared deviations from equal risk contribution:

$$ \min_w \sum_{i=1}^n \left( RC_i - \frac{\sigma_p}{n} \right)^2 \quad \text{s.t.} \quad \sum w_i = 1, \; w_i \geq 0 $$

The resulting portfolio has $RC_i = \sigma_p / n$ for all assets $i$.

---

## ⚙️ 2. Input Parameters

| Parameter | Symbol | Default | Range | Description |
|-----------|--------|---------|-------|-------------|
| Number of Assets | $n$ | 5 | $[2, 50]$ | Universe size |
| Lookback Days | $d$ | 252 | $[63, 756]$ | Return history |
| Risk Target | $\sigma_t$ | 0.05 | $[0.01, 0.30]$ | Target vol for scaling |

---

## 📈 3. Detailed Output

| Metric | Formula | Interpretation |
|--------|---------|----------------|
| Risk Contributions | $RC_i$ | Equalized risk per asset |
| Weights | $w^*$ | Allocation achieving risk parity |
| Leverage Factor | $L = 1/\min(w_i)$ | Implicit leverage indicator |
| Volatility | $\sigma_p$ | Total portfolio std dev |

---

## 🎨 4. Live Output Animation

**1. Risk Contribution Bar (240px):** Horizontal bar chart showing $RC_i$ for each asset. Bars converge to equal length as optimization converges.

**2. Weight Allocation Pie (140px):** Standard pie chart showing weights. Typically concentrated in low-vol assets.

**3. Convergence Trace (100px):** Line chart of the objective function value across SQP iterations — should approach zero.

---

## 🔄 Engine Architecture & Data Flow

```
┌──────────────┐    ┌───────────────────┐    ┌──────────────────┐
│  PARAMETERS  │───▶│  SQP SOLVER       │───▶│  RISK BREAKDOWN  │
│  • n, d, σ_t  │    │  Sequential       │    │  • RC_i = σ_p/n  │
│  • Σ matrix  │    │  Quadratic Prog   │    │  • w*, σ_p       │
└──────────────┘    └───────────────────┘    └──────────────────┘
```

Convex SQP converges in ~15-25 iterations. Total compute: **12ms**.
