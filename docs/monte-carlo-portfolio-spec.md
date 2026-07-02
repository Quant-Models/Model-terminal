# Monte Carlo Portfolio — Technical Specification

> **Domain:** Portfolio Construction & Risk Management
> **Engine:** Stochastic Simulation of Return Paths
> **Version:** 1.0.0 | **computeTime:** 50ms | **Desk:** Desk 9

---

## 📊 1. The Mathematical Core

The optimal portfolio is found by maximizing expected utility over simulated return paths:

$$ w^* = \arg\max_w \mathbb{E}[U(w^T R)] $$

where $R$ is an $n \times N$ matrix of simulated asset returns. Each path uses Cholesky decomposition of $\Sigma$:

$$ R = \mu + L \cdot Z, \quad L = \text{Chol}(\Sigma), \quad Z \sim N(0, I) $$

Under CRRA utility with coefficient $\gamma$:

$$ U(W) = \frac{W^{1-\gamma} - 1}{1 - \gamma}, \quad W = w^T (1 + R) $$

---

## ⚙️ 2. Input Parameters

| Parameter | Symbol | Default | Range | Description |
|-----------|--------|---------|-------|-------------|
| Number of Assets | $n$ | 5 | $[2, 50]$ | Universe size |
| Simulation Days | $d$ | 252 | $[63, 756]$ | Path length |
| Number of Sims | $N$ | 10,000 | $[500, 100K]$ | MC trajectory count |
| Risk Aversion | $\gamma$ | 3 | $[0.5, 10]$ | CRRA coefficient |

---

## 📈 3. Detailed Output

| Metric | Formula | Interpretation |
|--------|---------|----------------|
| Optimal Weights | $w^*$ | Utility-maximizing allocation |
| Expected Utility | $\mathbb{E}[U(w^{*T}R)]$ | Maximized objective value |
| Terminal Wealth Dist | $W_T$ | Full distribution of outcomes |
| Path Statistics | $\mu_p, \sigma_p$ | Moments of portfolio returns |

---

## 🎨 4. Live Output Animation

**1. Path Ensemble Chart (260px):** 100 semi-transparent line paths of wealth evolution. Median path in bold cyan, 5th/95th percentiles dashed.

**2. Terminal Wealth Histogram (140px):** Distribution of final portfolio values with mean, median, and VaR lines.

**3. Convergence Trace (80px):** Running average of expected utility across increasing $N$ showing MC convergence.

---

## 🔄 Engine Architecture & Data Flow

```
┌──────────────┐    ┌───────────────────┐    ┌──────────────────┐
│  PARAMETERS  │───▶│  CHOLESKY         │───▶│  UTILITY         │
│  • n, d, N   │    │  DECOMPOSITION    │    │  MAXIMIZATION    │
│  • μ, Σ      │    │  R = μ + L·Z      │    │  argmax E[U(wᵀR)]│
└──────────────┘    └───────────────────┘    └──────────────────┘
```

All paths are generated via single matrix multiplication. Total compute: **50ms**.
