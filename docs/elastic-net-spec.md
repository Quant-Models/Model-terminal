# Elastic Net — Technical Specification

> **Domain:** Machine Learning & Alternative Data
> **Engine:** Combined L1+L2 Regularized Linear Regression
> **Version:** 1.0.0

---

## 📊 1. The Mathematical Core

Elastic Net blends L1 (lasso) and L2 (ridge) penalties, achieving both sparsity and group selection:

$$\hat{\beta} = \arg\min_{\beta} \frac{1}{2n} \sum_{i=1}^n (y_i - x_i^T \beta)^2 + \lambda_1 \sum_{j=1}^p |\beta_j| + \lambda_2 \sum_{j=1}^p \beta_j^2$$

More compactly parameterized with mixing parameter $\rho$:

$$\hat{\beta} = \arg\min_{\beta} \frac{1}{2n} \|y - X\beta\|^2 + \rho \lambda \|\beta\|_1 + \frac{1}{2}(1-\rho)\lambda \|\beta\|_2^2$$

When $\rho = 1$, Elastic Net reduces to Lasso. When $\rho = 0$, it becomes Ridge. The combination handles correlated features better than Lasso alone.

---

## ⚙️ 2. What Data It Needs (The Input Parameters)

| Parameter | Symbol | Domain | Default | Description |
|-----------|--------|--------|---------|-------------|
| **L1 Ratio (mixing)** | $\rho$ | $[0, 1]$ | $0.5$ | Balance between L1 and L2 |
| **Regularization** | $\lambda$ | $[1e-4, 10]$ | $1.0$ | Total penalty strength |
| **Tolerance** | $\epsilon$ | $[1e-8, 1e-3]$ | $1e-4$ | Convergence threshold |
| **Max Iterations** | $K$ | $[100, 10000]$ | $1000$ | Max coordinate descent cycles |

---

## 📈 3. What It Shows After Execution (The Detailed Output)

- Sparse coefficient vector (like Lasso) with grouped selection property
- Number of non-zero coefficients as function of $\rho$ and $\lambda$
- Regularization path across $\lambda$ for the chosen $\rho$
- Train/validation MSE at the optimal parameters

---

## 🎨 4. The Live Output Animation (Right Panel)

**1. Regularization Surface (180px):** 2D heatmap of validation MSE with $\lambda$ on x-axis, $\rho$ on y-axis. Optimal region highlighted with a star marker.

**2. Coefficient Trace (200px):** Line chart showing coefficient values across $\lambda$ at the current $\rho$. Zero-coefficient features shown in gray, active in color.

**3. Mixing Comparison (140px):** Side-by-side bar chart comparing coefficient magnitudes at $\rho = 0$ (Ridge), $\rho = 0.5$ (Elastic Net), $\rho = 1$ (Lasso) for the top 5 features.

**4. Sparsity Profile (100px):** Line chart of non-zero coefficient count vs $\lambda$ at the fixed $\rho$ value.

---

## 🔄 Engine Architecture & Data Flow

```
┌──────────────┐    ┌─────────────────────┐    ┌──────────────────┐
│  PARAMETERS  │───▶│  ELASTIC NET ENGINE │───▶│  OUTPUT MATRIX   │
│  • ρ, λ      │    │                     │    │  • β (sparse)    │
│  • ε, K      │    │  Coordinate descent │    │  • Non-zero cnt  │
│  • X, y      │    │  with elastic net   │    │  • MSE path      │
│              │    │  proximal operator  │    │  • Comparison    │
└──────────────┘    └─────────────────────┘    └────────┬─────────┘
                                                         │
                                                         ▼
                             ┌───────────────────────────────────────┐
                             │        VISUALIZATION LAYER            │
                             │  • MSE Heatmap (Contour)             │
                             │  • Coefficient Trace (Recharts Line) │
                             │  • Mixing Comparison (Grouped Bar)   │
                             │  • Sparsity Profile (Line)           │
                             └───────────────────────────────────────┘
```

### Computation Timing

Full pipeline executes in **12ms**. Coordinate descent with elastic net proximal operator: $O(K \cdot n \cdot p)$. The L1+L2 penalty has a closed-form proximal update.
