# OU Process — Technical Specification

> **Domain:** Statistical Arbitrage & Econometrics
> **Engine:** Ornstein-Uhlenbeck Process — Mean-Reverting Diffusion
> **Version:** 1.0.0

---

## 📊 1. The Mathematical Core

### Step A: Stochastic Differential Equation

The OU process models the spread between two cointegrated assets as a mean-reverting diffusion:

$$dX_t = \theta(\mu - X_t)dt + \sigma dW_t$$

where $\theta > 0$ is the mean-reversion speed, $\mu$ is the long-run mean, $\sigma$ is the instantaneous volatility, and $dW_t$ is a Wiener increment.

### Step B: Exact Discrete-Time Solution

The conditional distribution of $X_{t+\Delta t}$ given $X_t$ is Gaussian:

$$X_{t+\Delta t} = \mu + (X_t - \mu)e^{-\theta \Delta t} + \sigma\sqrt{\frac{1 - e^{-2\theta \Delta t}}{2\theta}} \, \varepsilon_t, \quad \varepsilon_t \sim \mathcal{N}(0,1)$$

### Step C: Half-Life of Mean Reversion

The characteristic time for the process to revert halfway back to $\mu$ after a deviation is:

$$HL = \frac{\ln 2}{\theta}$$

This is the critical parameter for pairs trading — signals are generated when the z-score of the spread exceeds thresholds derived from the stationary distribution $X_\infty \sim \mathcal{N}(\mu, \sigma^2 / 2\theta)$.

---

## ⚙️ 2. What Data It Needs (The Input Parameters)

| Parameter | Symbol | Domain | Default | Description |
|-----------|--------|--------|---------|-------------|
| **Mean-Reversion Speed** | $\theta$ | $[0.01, 5.00]$ | $1.0$ | Pull strength toward equilibrium |
| **Long-Run Mean** | $\mu$ | $[-10, 10]$ | $0.0$ | Equilibrium level of the spread |
| **Volatility** | $\sigma$ | $[0.01, 2.00]$ | $0.50$ | Instantaneous diffusion coefficient |
| **Forecast Horizon** | $n_{\text{days}}$ | $[1, 60]$ | $20$ | Steps for forward path simulation |
| **Alias** | — | — | `VASICEK` | Internal routing key |

---

## 📈 3. What It Shows After Execution (The Detailed Output)

| Metric | Formula | Interpretation |
|--------|---------|----------------|
| **Half-Life** | $\ln 2 / \theta$ | Days to revert 50% of a deviation |
| **Stationary Variance** | $\sigma^2 / 2\theta$ | Long-run variance of the spread |
| **Z-Score** | $(X_t - \mu) / (\sigma / \sqrt{2\theta})$ | Normalized deviation from equilibrium |
| **Entry/Exit Thresholds** | $\pm 2\sigma / \sqrt{2\theta}$ | Statistical trigger levels for pairs trading |

---

## 🎨 4. The Live Output Animation (Right Panel)

### The Interaction Physics

**1. Spread Trajectory (280px):** A line chart of the simulated OU path (white) with the long-run mean $\mu$ (dashed cyan) and $\pm 2\sigma$ stationary bands (translucent fill). Increasing $\theta$ visibly tightens the envelope — the path snaps back to $\mu$ faster. Increasing $\sigma$ widens the bands and adds high-frequency noise.

**2. Mean-Reversion Half-Life (120px):** A gauge or radial progress bar showing $HL = \ln 2 / \theta$. A shorter half-life (higher $\theta$) fills the gauge faster. The gauge color shifts from red (slow reversion, $HL > 20$) to green (fast reversion, $HL < 3$).

**3. Z-Score Dashboard (100px):** A horizontal bar tracking the current z-score. Green zone ($|z| < 1$), amber zone ($1 \leq |z| < 2$), red zone ($|z| \geq 2$). A label suggests "Short Spread" (if $z > 2$) or "Long Spread" (if $z < -2$).

**4. Conditional Distribution (100px):** A bell curve of the stationary distribution $\mathcal{N}(\mu, \sigma^2/2\theta)$ with the current price marked. The tails shade proportionally to exceedance probability.

---

## 🔄 Engine Architecture & Data Flow

```
┌─────────────────────────────────────────────────────────────────────┐
│                 OU PROCESS ENGINE DATA FLOW                           │
├─────────────────────────────────────────────────────────────────────┤
│                                                                     │
│  ┌──────────────┐     ┌──────────────────┐     ┌───────────────┐   │
│  │  PARAMETER   │────▶│  CLOSED-FORM     │────▶│  SIMULATOR    │   │
│  │  CONTROLS    │     │  DERIVATIVES     │     │  • Euler-     │   │
│  │  • θ, μ, σ  │     │  • HL = ln2/θ   │     │    Maruyama   │   │
│  │  • nDays     │     │  • var = σ²/2θ  │     │  • discrete   │   │
│  └──────────────┘     │  • z-score      │     │    exact      │   │
│                       └──────────────────┘     └───────┬───────┘   │
│                              │                         │           │
│                              ▼                         ▼           │
│                       ┌────────────────────────────────────────────┐ │
│                       │      VISUALIZATION LAYER                    │ │
│                       │  • Spread trajectory + bands               │ │
│                       │  • Z-score gauge                          │ │
│                       │  • Stationary distribution bell curve     │ │
│                       └────────────────────────────────────────────┘ │
│                                                                     │
└─────────────────────────────────────────────────────────────────────┘
```

### Computation Timing

All derived metrics are computed in closed form. Path simulation of $n$ days via Euler-Maruyama completes in **8ms** for $n \leq 60$. No numerical optimization or matrix inversion is required.
