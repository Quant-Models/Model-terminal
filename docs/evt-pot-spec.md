# EVT Peaks-Over-Threshold (POT) — Technical Specification

> **Domain:** Portfolio Construction & Risk Management
> **Engine:** Extreme Value Theory — Generalized Pareto Distribution
> **Version:** 1.0.0 | **computeTime:** 20ms | **Desk:** Desk 9

---

## 📊 1. The Mathematical Core

The POT method models the tail of the loss distribution by fitting a Generalized Pareto Distribution (GPD) to all exceedances above a threshold $u$:

$$ P(X > u + y \mid X > u) \approx \left(1 + \frac{\xi y}{\beta}\right)^{-1/\xi} $$

where $\xi$ is the tail index (shape parameter) and $\beta$ is the scale parameter. For $\xi > 0$, the tail is heavy (power-law decay); for $\xi = 0$, it is light (exponential).

The $q$-level VaR is estimated by inverting the tail CDF:

$$ \text{VaR}_q = u + \frac{\beta}{\xi} \left[ \left( \frac{n(1-q)}{N_u} \right)^{-\xi} - 1 \right] $$

where $N_u$ is the number of exceedances above $u$.

---

## ⚙️ 2. Input Parameters

| Parameter | Symbol | Default | Range | Description |
|-----------|--------|---------|-------|-------------|
| Threshold | $u$ | 95th %ile | $[90, 99]$ | Exceedance threshold percentile |
| Tail Index | $\xi$ | 0.3 | $[-0.5, 1.0]$ | GPD shape parameter |
| Scale | $\beta$ | 0.02 | $[0.001, 0.10]$ | GPD scale parameter |

---

## 📈 3. Detailed Output

| Metric | Formula | Interpretation |
|--------|---------|----------------|
| Tail Index | $\xi$ | Heaviness of the tail |
| Scale | $\beta$ | Spread of exceedances |
| VaR (EVT) | GPD quantile inverse | Extreme VaR estimate |
| Expected Shortfall | $\text{VaR} + (\beta - \xi u)/(1 - \xi)$ | EVT-based CVaR |

---

## 🎨 4. Live Output Animation

**1. GPD Tail Fit (240px):** Exceedance scatter above threshold $u$ with fitted GPD survival curve overlaid. Tail region shaded.

**2. Threshold Sensitivity (140px):** Line plot of $\xi$ estimates across $u \in [0.90, 0.99]$ — stability indicates robust fit.

**3. QQ Plot (100px):** Empirical vs theoretical GPD quantiles for goodness-of-fit assessment.

---

## 🔄 Engine Architecture & Data Flow

```
┌──────────────┐    ┌───────────────────┐    ┌──────────────────┐
│  PARAMETERS  │───▶│  THRESHOLD        │───▶│  MLE FITTER      │
│  • u, ξ₀, β₀  │    │  EXTRACTION       │    │  GPD(ξ, β)       │
│  • return data│    │  {Xᵢ - u | Xᵢ > u}  │    │  via log-likelihood│
└──────────────┘    └───────────────────┘    └────────┬─────────┘
                                                      │
                                                      ▼
                              ┌──────────────────────────────────┐
                              │  EXTREME QUANTILE ESTIMATOR     │
                              │  VaR_q = u + β/ξ[(n(1-q)/Nu)^(-ξ)-1]│
                              └──────────────────────────────────┘
```

MLE estimation uses Newton-Raphson (5-10 iterations). Total compute: **20ms**.
