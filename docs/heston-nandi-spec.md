# Heston-Nandi GARCH Model — Technical Specification

> **Domain:** Derivatives Pricing & Volatility
> **Domain:** Discrete-time stochastic volatility, closed-form CF
> **Version:** 1.0.0

---

## 📊 1. The Mathematical Core

The Heston-Nandi model is a discrete-time GARCH(1,1)-type process where the conditional variance enters the mean equation, allowing a closed-form option price via characteristic function.

### Return Dynamics

Under the risk-neutral measure:

$$\ln\left(\frac{S_{t+1}}{S_t}\right) = r + \lambda h_{t+1} + \sqrt{h_{t+1}} Z_{t+1}, \quad Z_{t+1} \sim N(0, 1)$$

### Variance Dynamics

$$h_{t+1} = \omega + \alpha (Z_t - \gamma \sqrt{h_t})^2 + \beta h_t$$

### Characteristic Function

The log-price $\ln S_T$ has a known characteristic function in affine form:

$$\phi(u) = \exp\left(i u \ln S_t + A_t + B_t h_{t+1}\right)$$

where $A_t$ and $B_t$ satisfy backward recurrences with Riccati-type equations.

### Option Pricing

$$C = \frac{1}{2} S_0 + \frac{e^{-rT}}{\pi} \int_0^\infty \text{Re}\left[ \frac{e^{-iu \ln K} \phi(u - i)}{iu} \right] du$$

---

## ⚙️ 2. What Data It Needs (The Input Parameters)

| Parameter | Symbol | Domain | Default | Description |
|-----------|--------|--------|---------|-------------|
| **Spot Price** | $S_0$ | $[0.01, 10000]$ | $100$ | Current underlying price |
| **Strike Price** | $K$ | $[0.01, 10000]$ | $100$ | Option strike |
| **Time to Maturity** | $T$ | $[0.01, 10]$ | $1.0$ | Time in years |
| **Risk-Free Rate** | $r$ | $[-0.05, 0.20]$ | $0.05$ | Continuously compounded rate |
| **GARCH Omega** | $\omega$ | $[1e-6, 0.01]$ | $0.0001$ | Base variance level |
| **GARCH Alpha** | $\alpha$ | $[0.0, 0.5]$ | $0.15$ | Sensitivity to shocks |
| **GARCH Beta** | $\beta$ | $[0.0, 0.99]$ | $0.82$ | Variance persistence |
| **GARCH Gamma** | $\gamma$ | $[-1.0, 1.0]$ | $0.05$ | Leverage effect |
| **Risk Premium** | $\lambda$ | $[-10, 10]$ | $0.01$ | Variance risk premium in mean |

---

## 📈 3. What It Shows After Execution (The Detailed Output)

| Metric | Formula | Interpretation |
|--------|---------|----------------|
| **Call Price** | $C$ from Fourier inversion | Discrete-time stochastic vol price |
| **Conditional Variance** | $h_{t+1}$ | One-step-ahead variance forecast |
| **Long-Run Variance** | $\omega / (1 - \alpha - \beta)$ | Unconditional variance level |
| **Half-Life** | $\ln(0.5) / \ln(\alpha + \beta)$ | Variance shock persistence duration |
| **Leverage Correlation** | $\text{Corr}(r_t, h_t)$ | Effective spot-variance correlation |

---

## 🎨 4. The Live Output Animation (Right Panel)

**1. Variance Response — News Impact Curve (220px):**

A line chart showing $h_{t+1}$ as a function of the standardised shock $Z_t$. The curve is asymmetric when $\gamma \neq 0$: negative shocks increase variance more than positive shocks (leverage effect).

**2. Conditional Vol Path (150px):**

A dual-axis chart: log-returns (left axis, bars) with conditional volatility overlay (right axis, line) over $t = 1, \ldots, T$ steps. Vol clusters are visible.

**3. Implied Vol Smile Comparison (120px):**

An overlay of Heston-Nandi implied vols vs Black-Scholes flat vol and continuous Heston vols. The discrete-time model produces a more pronounced short-dated skew.

**4. Parameter Sensitivity — $\alpha, \beta, \gamma$ Grid (80px):**

A 3x3 grid of smile plots showing how changing each GARCH parameter independently shifts the skew and level.

---

## 🔄 Engine Architecture & Data Flow

```
┌───────────────────────────────────────────────────────────────────────────────┐
│                    HESTON-NANDI ENGINE DATA FLOW                               │
├───────────────────────────────────────────────────────────────────────────────┤
│                                                                               │
│  ┌──────────────┐   ┌──────────────────────┐   ┌────────────────────────┐   │
│  │  PARAMETER   │──▶│  GARCH VARIANCE      │──▶│  CHARACTERISTIC        │   │
│  │  CONTROLS    │   │  RECURRENCE          │   │  FUNCTION             │   │
│  │  • S₀,K,T,r  │   │  h_{t+1} = ω + α(·) │   │  φ(u) via backward    │   │
│  │  • ω,α,β,γ,λ│   │  + βh_t             │   │  Riccati recurrence   │   │
│  └──────────────┘   └──────────────────────┘   └──────────┬─────────────┘   │
│                                                           │                │
│                                                           ▼                │
│  ┌──────────────────────────────────────────────────────────────────────┐   │
│  │                   FOURIER INTEGRATOR & VOL CONVERTER                 │   │
│  │  C = S₀/2 + e^{-rT}/π · ∫Re[e^{-iu lnK} φ(u-i) / iu] du            │   │
│  │  Implied Vol via Brent root-find for each strike                     │   │
│  └──────────────────────────────────────────────────────────────────────┘   │
│                              │                                             │
│                              ▼                                             │
│  ┌──────────────────────────────────────────────────────────────────────┐   │
│  │                    VISUALIZATION LAYER                              │   │
│  │  • News Impact Curve (Line) — Vol Path (Dual-axis)                  │   │
│  │  • Smile Comparison (Overlay) — Parameter Grid                      │   │
│  └──────────────────────────────────────────────────────────────────────┘   │
└───────────────────────────────────────────────────────────────────────────────┘
```

### Computation Timing

Full pipeline executes in approximately **25ms** — the characteristic function recurrence requires $O(T)$ steps, and the Fourier integral uses 128-point adaptive quadrature. Implied vol root-solving for the smile adds ~5ms.
