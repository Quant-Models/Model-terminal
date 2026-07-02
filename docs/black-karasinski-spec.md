# Black-Karasinski Model — Technical Specification

> **Domain:** Derivatives Pricing & Volatility
> **Engine:** Log-normal short rate model with mean reversion
> **Version:** 1.0.0

---

## 📊 1. The Mathematical Core

The Black-Karasinski model describes the short rate as a log-normal process with mean reversion, ensuring rates remain positive at all times.

### Short Rate SDE (Log-Normal)

$$d\ln(r_t) = (\theta(t) - a \cdot \ln(r_t)) dt + \sigma dW_t$$

where $r_t = e^{x_t}$ with $x_t = \ln(r_t)$ following an Ornstein-Uhlenbeck process:

$$dx_t = (\theta(t) - a x_t) dt + \sigma dW_t$$

### Conditional Distribution

Given $x_t$, the distribution of $x_{t+\Delta t}$ is Gaussian:

$$x_{t+\Delta t} \mid x_t \sim N\left(e^{-a\Delta t} x_t + \frac{\theta}{a}(1 - e^{-a\Delta t}),\; \frac{\sigma^2}{2a}(1 - e^{-2a\Delta t})\right)$$

### Bond Price

Unlike Hull-White, bond prices do not have a closed-form solution. They must be computed via Monte Carlo or a trinomial tree:

$$P(t, T) = \mathbb{E}_Q\left[e^{-\int_t^T r_s ds} \mid \mathcal{F}_t\right]$$

---

## ⚙️ 2. What Data It Needs (The Input Parameters)

| Parameter | Symbol | Domain | Default | Description |
|-----------|--------|--------|---------|-------------|
| **Initial Short Rate** | $r_0$ | $[0.001, 0.20]$ | $0.05$ | Starting instantaneous short rate |
| **Mean Reversion Speed** | $a$ | $[0.01, 2.0]$ | $0.1$ | Rate of mean reversion |
| **Volatility** | $\sigma$ | $[0.01, 0.50]$ | $0.15$ | Annualised vol of $\ln(r_t)$ |
| **Time Horizon** | $T$ | $[1, 360]$ | $30$ | Horizon in months |

---

## 📈 3. What It Shows After Execution (The Detailed Output)

| Metric | Formula | Interpretation |
|--------|---------|----------------|
| **Short Rate Path** | $r_t = e^{x_t}$ | Simulated log-normal rate evolution |
| **Expected Rate** | $\mathbb{E}[r_t]$ | Conditional mean rate trajectory |
| **Rate Percentiles** | $Q_{5}, Q_{25}, Q_{50}, Q_{75}, Q_{95}$ | Distribution fan chart |
| **Bond Price** | $P(0,T) = \mathbb{E}[e^{-\int r_s ds}]$ | Zero-coupon bond price (MC) |
| **Positivity Guarantee** | $r_t > 0$ always | True by construction |

---

## 🎨 4. The Live Output Animation (Right Panel)

**1. Short Rate Distribution — Fan Chart (220px):**

A fan chart showing the percentile evolution of $r_t$ over time. The median (dark line) follows the mean-reverting trajectory; the fan widens as $\sigma$ increases. Unlike Hull-White, the fan is asymmetric (log-normal — lower bound at zero).

**2. Rate Paths — Monte Carlo Ensemble (150px):**

50 semi-transparent paths of $r_t$ overlaid. Paths cannot cross below zero, creating a characteristic "floor" at $r=0$ that is absent in Gaussian models.

**3. Yield Curve Comparison — BK vs HW (120px):**

An overlay of Black-Karasinski bond yields (MC) against Hull-White closed-form yields. The difference is largest for low $a$ / high $\sigma$ regimes where the Gaussian model assigns non-trivial probability to negative rates.

**4. Vol Sensitivity Tornado (80px):**

A tornado chart showing the impact of $\pm 1$ standard deviation changes in $a$ and $\sigma$ on the 10-year bond yield.

---

## 🔄 Engine Architecture & Data Flow

```
┌────────────────────────────────────────────────────────────────────────────┐
│                  BLACK-KARASINSKI ENGINE DATA FLOW                          │
├────────────────────────────────────────────────────────────────────────────┤
│                                                                            │
│  ┌──────────────┐   ┌──────────────────────┐   ┌──────────────────────┐   │
│  │  PARAMETER   │──▶│  LOG-SHORT RATE      │──▶│  MONTE CARLO        │   │
│  │  CONTROLS    │   │  EVOLVER             │   │  INTEGRATOR         │   │
│  │  • r₀, a     │   │  x_{t+1} = e^{-aΔt} │   │  P = mean(e^{-ΣrΔt})│   │
│  │  • σ, T      │   │  x_t + θ/a(1-...)   │   │  N=10,000 paths     │   │
│  │              │   │  + σ√((1-e^{-2aΔt}) │   │  T=30 steps         │   │
│  └──────────────┘   │  /(2a))·Z           │   └──────────┬───────────┘   │
│                     └──────────────────────┘             │               │
│                                                          ▼               │
│  ┌──────────────────────────────────────────────────────────────────────┐   │
│  │                   DISTRIBUTION ANALYSER                              │   │
│  │  Percentiles (5,25,50,75,95) across time slices                     │   │
│  │  Bond price = discounted expected payoff                            │   │
│  └──────────────────────────────────────────────────────────────────────┘   │
│                              │                                             │
│                              ▼                                             │
│  ┌──────────────────────────────────────────────────────────────────────┐   │
│  │                    VISUALIZATION LAYER                              │   │
│  │  • Fan Chart (Percentile Fill) — MC Path Ensemble (Overlaid)        │   │
│  │  • Yield Curve Comparison (Line) — Tornado Chart (Bar)              │   │
│  └──────────────────────────────────────────────────────────────────────┘   │
└──────────────────────────────────────────────────────────────────────────────┘
```

### Computation Timing

Full pipeline executes in approximately **15ms** — 10,000 Monte Carlo paths over 30 time steps with simple Gaussian increments. No PDE, no Fourier inversion, and no Cholesky factorisation required.
