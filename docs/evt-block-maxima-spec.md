# EVT Block Maxima — Technical Specification

> **Domain:** Portfolio Construction & Risk Management
> **Engine:** Extreme Value Theory — Generalized Extreme Value Distribution
> **Version:** 1.0.0 | **computeTime:** 18ms | **Desk:** Desk 9

---

## 📊 1. The Mathematical Core

The Block Maxima method models the distribution of maximum losses over fixed time blocks (e.g., monthly or quarterly) using the Generalized Extreme Value (GEV) distribution:

$$ G(z) = \exp\left(-\left(1 + \xi \cdot \frac{z - \mu}{\sigma}\right)^{-1/\xi}\right) $$

defined on $\{z : 1 + \xi(z-\mu)/\sigma > 0\}$, where $\mu$ is location, $\sigma > 0$ is scale, and $\xi$ is the shape parameter. The three regimes are:

- **$\xi = 0$:** Gumbel (light tails, exponential decay)
- **$\xi > 0$:** Fréchet (heavy tails, power-law)
- **$\xi < 0$:** Weibull (bounded tails)

The $T$-year return level $z_T$ is:

$$ z_T = \mu - \frac{\sigma}{\xi} \left[1 - (-\log(1 - 1/T))^{-\xi}\right] $$

---

## ⚙️ 2. Input Parameters

| Parameter | Symbol | Default | Range | Description |
|-----------|--------|---------|-------|-------------|
| Block Size | $N_b$ | 21 | $[5, 63]$ | Trading days per block |
| Location | $\mu$ | 0.01 | $[-0.05, 0.05]$ | GEV location param |
| Scale | $\sigma$ | 0.015 | $[0.001, 0.10]$ | GEV scale param |
| Shape | $\xi$ | 0.2 | $[-0.5, 1.0]$ | GEV tail shape |

---

## 📈 3. Detailed Output

| Metric | Formula | Interpretation |
|--------|---------|----------------|
| GEV Parameters | $\mu, \sigma, \xi$ | Fitted extreme value distribution |
| Return Level | $z_T$ | Expected max loss over $T$ blocks |
| Tail Regime | sign($\xi$) | Gumbel / Fréchet / Weibull classification |
| Confidence Bands | $\hat{z}_T \pm 1.96 \cdot \text{se}$ | 95% CI on return levels |

---

## 🎨 4. Live Output Animation

**1. Block Maxima Histogram (240px):** Histogram of block maxima with fitted GEV density curve overlaid. Three colored regimes shown.

**2. Return Level Plot (140px):** $z_T$ vs return period $T$ on a log scale with widening confidence bands — the classic EVT return level plot.

**3. Shape Sensitivity (100px):** Bootstrapped distribution of $\hat{\xi}$ to assess estimate stability.

---

## 🔄 Engine Architecture & Data Flow

```
┌──────────────┐    ┌───────────────────┐    ┌──────────────────┐
│  PARAMETERS  │───▶│  BLOCK            │───▶│  GEV MLE         │
│  • N_b, μ₀   │    │  PARTITIONING     │    │  FITTER          │
│  • σ₀, ξ₀    │    │  max per block    │    │  numeric opt     │
│  • return data│    │  {max₁, ..., maxₖ}  │    │  of log-likelihood│
└──────────────┘    └───────────────────┘    └────────┬─────────┘
                                                      │
                                                      ▼
                              ┌──────────────────────────────────┐
                              │  RETURN LEVEL ESTIMATOR         │
                              │  z_T = μ - σ/ξ[1 - (-log(1-1/T))⁻ᵝ] │
                              └──────────────────────────────────┘
```

MLE via BFGS with analytical gradients (8-12 iterations). Total compute: **18ms**.
