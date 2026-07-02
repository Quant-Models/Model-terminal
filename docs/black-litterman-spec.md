# Black-Litterman Model — Technical Specification

> **Domain:** Portfolio Construction & Risk Management
> **Engine:** Bayesian Blend of Equilibrium Priors + Investor Views
> **Version:** 1.0.0 | **computeTime:** 25ms | **Desk:** Desk 9

---

## 📊 1. The Mathematical Core

The Black-Litterman model combines CAPM equilibrium returns ($\Pi$) with investor views ($Q$) using Bayes' theorem:

$$ E[R] = [(\tau\Sigma)^{-1} + P^T\Omega^{-1}P]^{-1} [(\tau\Sigma)^{-1}\Pi + P^T\Omega^{-1}Q] $$

where $\tau$ is the scalar uncertainty parameter, $P$ maps assets to views, and $\Omega$ is the uncertainty matrix of views.

The posterior covariance:

$$ \Sigma_p = \Sigma + [(\tau\Sigma)^{-1} + P^T\Omega^{-1}P]^{-1} $$

---

## ⚙️ 2. Input Parameters

| Parameter | Symbol | Default | Range | Description |
|-----------|--------|---------|-------|-------------|
| Risk Aversion | $\lambda$ | 2.5 | $[0.1, 10]$ | Market price of risk |
| Uncertainty Scalar | $\tau$ | 0.05 | $[0.001, 1.0]$ | Prior confidence |
| View Confidence | $\delta$ | 0.1 | $[0.01, 0.5]$ | Uncertainty per view |
| Number of Views | $k$ | 3 | $[1, n]$ | Active investor views |

---

## 📈 3. Detailed Output

| Metric | Formula | Interpretation |
|--------|---------|----------------|
| Posterior Returns | $E[R]$ | Bayesian-updated expected returns |
| Posterior Covariance | $\Sigma_p$ | Uncertainty-adjusted risk matrix |
| Implied Weights | $w^* = (\lambda\Sigma_p)^{-1}E[R]$ | Optimal allocation |
| View Contribution | — | Impact of each view on final returns |

---

## 🎨 4. Live Output Animation

**1. Return Comparison Bar (200px):** Side-by-side bars of equilibrium $\Pi$ vs posterior $E[R]$ for each asset. Color-coded by view direction (green = bullish, red = bearish).

**2. Weight Allocation Chart (160px):** Grouped bar chart contrasting market-cap weights vs Black-Litterman optimal weights.

**3. View Sensitivity Matrix (120px):** Heatmap showing how each view shifts each asset's expected return, with $\Omega^{-1}$ confidence shading.

---

## 🔄 Engine Architecture & Data Flow

```
┌──────────────┐    ┌───────────────────┐    ┌──────────────────┐
│  PARAMETERS  │───▶│  BAYESIAN         │───▶│  POSTERIOR       │
│  • τ, λ, δ   │    │  BLENDER          │    │  METRICS         │
│  • Σ, Π      │    │  E[R] = f(Π, Q)   │    │  • Returns       │
│  • P matrix  │    │  via Woodbury     │    │  • Weights       │
│  • Q views   │    │  matrix identity  │    │  • Covariance    │
└──────────────┘    └───────────────────┘    └──────────────────┘
```

The Woodbury matrix identity enables $O(n^2k)$ computation instead of $O(n^3)$. Total compute: **25ms**.
