# Lasso Regression (L1) — Technical Specification

> **Domain:** Machine Learning & Alternative Data
> **Engine:** L1-Regularized Linear Regression via Coordinate Descent
> **Version:** 1.0.0

---

## 📊 1. The Mathematical Core

Lasso adds an L1 penalty to the ordinary least squares objective, driving irrelevant coefficients exactly to zero:

$$\hat{\beta} = \arg\min_{\beta} \frac{1}{2n} \sum_{i=1}^n (y_i - x_i^T \beta)^2 + \lambda \sum_{j=1}^p |\beta_j|$$

The L1 penalty induces sparsity — as $\lambda$ increases, more coefficients become zero. The soft-thresholding update from coordinate descent:

$$\beta_j \leftarrow S\left(\frac{1}{n} \sum_{i=1}^n x_{ij}(y_i - x_{i,-j}^T \beta_{-j}), \lambda\right)$$

where $S(z, \lambda) = \text{sign}(z) \cdot \max(|z| - \lambda, 0)$ is the soft-threshold operator.

---

## ⚙️ 2. What Data It Needs (The Input Parameters)

| Parameter | Symbol | Domain | Default | Description |
|-----------|--------|--------|---------|-------------|
| **Regularization** | $\lambda$ | $[1e-4, 10]$ | $1.0$ | L1 penalty strength |
| **Tolerance** | $\epsilon$ | $[1e-8, 1e-3]$ | $1e-4$ | Convergence threshold |
| **Max Iterations** | $K$ | $[100, 10000]$ | $1000$ | Maximum coordinate descent cycles |

---

## 📈 3. What It Shows After Execution (The Detailed Output)

- Sparse coefficient vector — zero entries explicitly marked
- Non-zero feature count vs $\lambda$
- Regularization path: coefficient trajectories across $\lambda$ values
- MSE on training and validation sets

---

## 🎨 4. The Live Output Animation (Right Panel)

**1. Regularization Path (220px):** Line chart plotting coefficient values ($y$) against $\log(\lambda)$ ($x$). Each feature is a separate colored line. Vertical dashed line marks the current $\lambda$.

**2. Coefficient Sparsity (120px):** Horizontal stacked bar showing zero (gray) vs non-zero (cyan) coefficient count. Numeric label in the center.

**3. Predicted vs Actual (160px):** Scatter plot of $ŷ$ vs $y$ for the validation set. Perfect fit line (diagonal) in dashed white. R² displayed as annotation.

**4. Residual Distribution (100px):** Histogram of residuals with normal density overlay (dashed red). Mean and std annotated.

---

## 🔄 Engine Architecture & Data Flow

```
┌──────────────┐    ┌──────────────────────┐    ┌──────────────────┐
│  PARAMETERS  │───▶│  LASSO ENGINE        │───▶│  OUTPUT MATRIX   │
│  • λ         │    │                      │    │  • β vector      │
│  • ε, K      │    │  Coordinate descent  │    │  • Sparsity Map  │
│  • X, y      │    │  soft-threshold(j):  │    │  • Reg. Path     │
│              │    │  βⱼ ← S(zⱼ, λ)      │    │  • R² / MSE      │
└──────────────┘    └──────────────────────┘    └────────┬─────────┘
                                                          │
                                                          ▼
                              ┌──────────────────────────────────────┐
                              │         VISUALIZATION LAYER          │
                              │  • Reg. Path (Recharts Line)         │
                              │  • Sparsity (Stacked Bar)           │
                              │  • Pred vs Actual (Scatter)         │
                              │  • Residuals (Histogram)            │
                              └──────────────────────────────────────┘
```

### Computation Timing

Full pipeline executes in **10ms**. Coordinate descent complexity: $O(K \cdot n \cdot p)$. Warm-starting from previous $\lambda$ accelerates path computation.
