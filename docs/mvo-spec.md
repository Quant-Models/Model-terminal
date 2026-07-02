# Mean-Variance Optimization (MVO) — Technical Specification

> **Domain:** Portfolio Construction & Risk Management
> **Engine:** Quadratic Programming Optimizer (Efficient Frontier)
> **Version:** 1.0.0 | **computeTime:** 15ms | **Desk:** Desk 9

---

## 📊 1. The Mathematical Core

Minimize portfolio risk for a given return target with a risk-aversion penalty:

$$ \min_w \frac{1}{2} w^T \Sigma w - \lambda \cdot w^T \mu \quad \text{s.t.} \quad \sum w_i = 1 $$

The efficient frontier is traced by varying $\lambda$ from 0 (maximum return) to $\infty$ (minimum variance). The optimal portfolio for a given $\lambda$ satisfies:

$$ w^* = \frac{1}{\lambda} \Sigma^{-1} (\mu - r_f \cdot \mathbf{1}) $$

---

## ⚙️ 2. Input Parameters

| Parameter | Symbol | Default | Range | Description |
|-----------|--------|---------|-------|-------------|
| Number of Assets | $n$ | 5 | $[2, 200]$ | Universe size |
| Risk Aversion | $\lambda$ | 2.5 | $[0.1, 10]$ | Higher = more conservative |
| Target Return | $\mu_t$ | 0.08 | $[0, 0.30]$ | Annualized target return |

---

## 📈 3. Detailed Output

| Metric | Formula | Interpretation |
|--------|---------|----------------|
| Optimal Weights | $w^*$ | Asset allocation vector |
| Portfolio Return | $\mu_p = w^{*T}\mu$ | Expected annual return |
| Portfolio Risk | $\sigma_p = \sqrt{w^{*T}\Sigma w^*}$ | Annualized std dev |
| Sharpe Ratio | $(\mu_p - r_f)/\sigma_p$ | Risk-adjusted return |
| Efficient Frontier | $\{(\sigma_p, \mu_p) \mid \forall \lambda\}$ | Full risk-return curve |

---

## 🎨 4. Live Output Animation

**1. Efficient Frontier Plot (240px):** Scatter curve of risk-return pairs across $\lambda$ values, with the current portfolio highlighted as a glowing cyan dot. X-axis: $\sigma_p$, Y-axis: $\mu_p$.

**2. Weight Allocation Donut (140px):** Color-coded donut chart showing the $w^*$ vector. Hover reveals asset name + weight %. Rebalances in real time as $\lambda$ changes.

**3. Risk Decomposition Bar (100px):** Stacked horizontal bar showing each asset's marginal contribution to total portfolio risk.

---

## 🔄 Engine Architecture & Data Flow

```
┌──────────────┐    ┌───────────────────┐    ┌──────────────────┐
│  PARAMETERS  │───▶│  QUADRATIC        │───▶│  EFFICIENT       │
│  • n, λ, μ_t  │    │  PROGRAMMING     │    │  FRONTIER        │
│  • μ vector   │    │  SOLVER (qp)     │    │  GENERATOR       │
│  • Σ matrix   │    │  min ½wᵀΣw - λwᵀμ │    │  {σ_p, μ_p} ∀λ   │
└──────────────┘    └───────────────────┘    └────────┬─────────┘
                                                      │
                                                      ▼
                              ┌──────────────────────────────────┐
                              │  OUTPUT LAYER                    │
                              │  • Optimal Weights               │
                              │  • Frontier Curve Data           │
                              │  • Risk Contributions            │
                              └──────────────────────────────────┘
```

The QP solver uses a standard interior-point method. Frontier generation evaluates 50 $\lambda$ values in parallel. Total compute: **15ms**.
