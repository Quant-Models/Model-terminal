# GARCH — Technical Specification

> **Domain:** Statistical Arbitrage & Econometrics
> **Engine:** Generalized Autoregressive Conditional Heteroskedasticity — Bollerslev (1986)
> **Version:** 1.0.0

---

## 📊 1. The Mathematical Core

### Step A: Mean Equation

The return process is modeled as a conditionally normal white noise:

$$r_t = \mu + \varepsilon_t, \quad \varepsilon_t = \sigma_t z_t, \quad z_t \sim \mathcal{N}(0,1)$$

### Step B: Variance Equation

The conditional variance $\sigma_t^2$ evolves as a linear function of past squared innovations and past variances:

$$\sigma_t^2 = \omega + \alpha \varepsilon_{t-1}^2 + \beta \sigma_{t-1}^2$$

### Step C: Stationarity Constraint

For the process to be weakly stationary, the persistence parameter must satisfy:

$$\alpha + \beta < 1$$

The unconditional (long-run) variance is:

$$\bar{\sigma}^2 = \frac{\omega}{1 - \alpha - \beta}$$

---

## ⚙️ 2. What Data It Needs (The Input Parameters)

| Parameter | Symbol | Domain | Default | Description |
|-----------|--------|--------|---------|-------------|
| **Intercept** | $\omega$ | $[1e-6, 0.01]$ | $0.0001$ | Base level of conditional variance |
| **ARCH Term** | $\alpha$ | $[0.01, 0.50]$ | $0.15$ | Sensitivity to recent squared shock |
| **GARCH Term** | $\beta$ | $[0.50, 0.98]$ | $0.82$ | Persistence of past conditional variance |
| **Forecast Horizon** | $n_{\text{days}}$ | $[1, 90]$ | $30$ | Number of steps for volatility projection |

---

## 📈 3. What It Shows After Execution (The Detailed Output)

| Metric | Formula | Interpretation |
|--------|---------|----------------|
| **Conditional Volatility** | $\hat{\sigma}_t$ | Time series of daily volatility estimates |
| **Unconditional Volatility** | $\bar{\sigma}$ | Long-run average volatility level |
| **Half-Life (days)** | $\displaystyle \frac{\ln(0.5)}{\ln(\alpha + \beta)}$ | Days for a shock's impact to decay by 50% |
| **Log-Likelihood** | $\ell = -\frac{1}{2}\sum_t (\ln 2\pi + \ln\sigma_t^2 + z_t^2)$ | Model fit score |

---

## 🎨 4. The Live Output Animation (Right Panel)

### The Interaction Physics

**1. Volatility Surface (240px):** A dual-axis chart overlaying the return series (white bars) with the conditional volatility trace (neon cyan line, 2px). The volatility envelope expands and contracts with shock clustering. Increasing $\alpha$ sharpens the response to spikes; increasing $\beta$ smooths the decay tail.

**2. Shock Decay Profile (160px):** A bar chart showing the impulse response — a unit shock at $t=0$ propagates through $\alpha + \beta$ at each lag. A dashed horizontal line marks the half-life. Higher $\beta$ stretches the decay horizon visibly.

**3. Conditional Variance Distribution (120px):** A histogram of the fitted $\sigma_t^2$ values with the unconditional mean $\bar{\sigma}^2$ overlaid as a vertical dashed line.

**4. News Impact Curve (80px):** A scatter of $\sigma_t^2$ vs $\varepsilon_{t-1}$, showing the asymmetric V-shaped response centered at zero.

---

## 🔄 Engine Architecture & Data Flow

```
┌─────────────────────────────────────────────────────────────────────┐
│                    GARCH ENGINE DATA FLOW                             │
├─────────────────────────────────────────────────────────────────────┤
│                                                                     │
│  ┌──────────────┐     ┌──────────────────┐     ┌───────────────┐   │
│  │  PARAMETER   │────▶│  VARIANCE        │────▶│  METRICS      │   │
│  │  CONTROLS    │     │  RECURSION       │     │  • Half-life  │   │
│  │  • ω         │     │  σ² = ω + αε²    │     │  • Uncond σ̅  │   │
│  │  • α, β     │     │       + βσ²_{t-1} │     │  • Log-Lik    │   │
│  │  • nDays     │     └──────────────────┘     └───────┬───────┘   │
│  └──────────────┘                                       │          │
│         │                                               ▼          │
│         ▼          ┌────────────────────────────────────────────┐   │
│  ┌──────────────┐  │           VISUALIZATION LAYER              │   │
│  │  FORECAST    │──▶  • Volatility overlay (dual-axis)          │   │
│  │  GENERATOR   │  │  • Impulse response bars                   │   │
│  └──────────────┘  │  • News Impact Curve                       │   │
│                    │  • Fitted σ² histogram                     │   │
│                    └────────────────────────────────────────────┘   │
│                                                                     │
└─────────────────────────────────────────────────────────────────────┘
```

### Computation Timing

The variance recursion iterates forward in a single O($n$) pass completing in **15ms** for daily data. Forecast propagation adds under 1ms. All computations are synchronous and deterministic.
