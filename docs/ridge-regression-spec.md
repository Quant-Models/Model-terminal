# Ridge Regression (L2) — Technical Specification

> **Domain:** Machine Learning & Alternative Data
> **Engine:** L2-Regularized Linear Regression (Tikhonov)
> **Version:** 1.0.0

---

## 📊 1. The Mathematical Core

Ridge regression adds an L2 penalty to shrink coefficients toward zero without forcing exact zeros:

$$\hat{\beta} = \arg\min_{\beta} \frac{1}{2n} \sum_{i=1}^n (y_i - x_i^T \beta)^2 + \lambda \sum_{j=1}^p \beta_j^2$$

The closed-form solution is obtained via the normal equations with an augmented diagonal:

$$\hat{\beta} = (X^T X + \lambda I)^{-1} X^T y$$

When $p > n$, the penalty ensures the matrix is invertible (positive definite). Larger $\lambda$ produces smaller coefficients, reducing variance at the cost of increased bias.

---

## ⚙️ 2. What Data It Needs (The Input Parameters)

| Parameter | Symbol | Domain | Default | Description |
|-----------|--------|--------|---------|-------------|
| **Regularization** | $\lambda$ | $[1e-4, 10]$ | $1.0$ | L2 penalty strength |
| **Fit Intercept** | — | $\{0, 1\}$ | $1$ | Whether to center data |

---

## 📈 3. What It Shows After Execution (The Detailed Output)

- Fitted coefficient vector with standard errors
- Effective degrees of freedom: $\text{df}(\lambda) = \sum_{j=1}^p \frac{d_j^2}{d_j^2 + \lambda}$
- R², adjusted R², RMSE on train/test
- Variance Inflation Factor (VIF) for multicollinearity diagnosis

---

## 🎨 4. The Live Output Animation (Right Panel)

**1. Coefficient Shrinkage (200px):** Line chart showing coefficient magnitude ($y$) vs $\lambda$ ($x$). Each feature is a line converging toward zero as $\lambda$ grows.

**2. Bias-Variance Tradeoff (160px):** Dual-axis plot — MSE (blue solid) and squared bias (red dashed) as functions of $\lambda$. Optimal $\lambda$ marked with vertical green line.

**3. Coefficient Bar Chart (140px):** Horizontal bar chart of final $\hat{\beta}$ values with error bars ($\pm 2\sigma$). Positive coefficients in cyan, negative in amber.

**4. QQ Plot of Residuals (120px):** Quantile-quantile plot against the normal distribution. Straight dashed reference line for normality assessment.

---

## 🔄 Engine Architecture & Data Flow

```
┌──────────────┐    ┌────────────────────┐    ┌──────────────────┐
│  PARAMETERS  │───▶│  RIDGE ENGINE      │───▶│  OUTPUT MATRIX   │
│  • λ         │    │                    │    │  • β vector      │
│  • X, y      │    │  X'X + λI → invert │    │  • R² / adj R²  │
│              │    │  β = (X'X+λI)⁻¹X'y │    │  • DoF           │
│              │    │                    │    │  • VIF matrix    │
└──────────────┘    └────────────────────┘    └────────┬─────────┘
                                                       │
                                                       ▼
                           ┌───────────────────────────────────────┐
                           │        VISUALIZATION LAYER            │
                           │  • Shrinkage Path (Recharts Line)    │
                           │  • Bias-Variance (Dual Line)        │
                           │  • Coeff. Bars (Horizontal Bar)     │
                           │  • QQ Plot (Scatter)                │
                           └───────────────────────────────────────┘
```

### Computation Timing

Full pipeline executes in **10ms**. Matrix inversion is $O(p^3)$; for $p < 5000$ this is near-instant. Cholesky decomposition used for numerical stability.
