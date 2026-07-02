# Heston Stochastic Volatility Model — Technical Specification

> **Domain:** Derivatives Pricing & Volatility
> **Engine:** Stochastic volatility, Fourier inversion
> **Version:** 1.0.0

---

## 📊 1. The Mathematical Core

The Heston model extends Black-Scholes by modelling volatility as a mean-reverting square-root process correlated with the asset price.

### SDE System Under Risk-Neutral Measure

$$dS_t = \mu S_t dt + \sqrt{v_t} S_t dW_t^S$$

$$dv_t = \kappa (\theta - v_t) dt + \sigma_v \sqrt{v_t} dW_t^v$$

$$dW_t^S \cdot dW_t^v = \rho dt$$

### Characteristic Function (Gatheral Form)

$$\phi(u) = e^{C(u, \tau) + D(u, \tau) v_0 + i u \ln S_0}$$

where $C$ and $D$ have closed-form expressions involving the Feller ratio $2\kappa\theta / \sigma_v^2$.

### Option Price via Fourier Inversion

$$C(S_0, K, T) = S_0 - \frac{\sqrt{S_0 K}}{\pi} \int_0^\infty \frac{e^{-k \ln(K/S_0)}}{u^2 + 1/4} \phi(u - i/2) du$$

---

## ⚙️ 2. What Data It Needs (The Input Parameters)

| Parameter | Symbol | Domain | Default | Description |
|-----------|--------|--------|---------|-------------|
| **Spot Price** | $S_0$ | $[0.01, 10000]$ | $100$ | Current underlying price |
| **Strike Price** | $K$ | $[0.01, 10000]$ | $100$ | Option strike |
| **Time to Maturity** | $T$ | $[0.01, 10]$ | $1.0$ | Time in years |
| **Risk-Free Rate** | $r$ | $[-0.05, 0.20]$ | $0.05$ | Continuously compounded rate |
| **Initial Variance** | $v_0$ | $[0.001, 1.0]$ | $0.04$ | Starting variance ($\sigma^2$) |
| **Mean Reversion Speed** | $\kappa$ | $[0.1, 10.0]$ | $2.0$ | Rate of reversion to $\theta$ |
| **Long-Run Variance** | $\theta$ | $[0.001, 1.0]$ | $0.04$ | Long-term mean variance |
| **Vol of Vol** | $\sigma_v$ | $[0.01, 2.0]$ | $0.3$ | Volatility of the variance process |
| **Correlation** | $\rho$ | $[-1.0, 1.0]$ | $-0.5$ | Spot-variance correlation |

---

## 📈 3. What It Shows After Execution (The Detailed Output)

| Metric | Formula | Interpretation |
|--------|---------|----------------|
| **Call Price** | $C$ from Fourier inversion | European call under stochastic vol |
| **Put Price** | $P = C - S_0 + Ke^{-rT}$ | Put via put-call parity |
| **Implied Vol** | $\sigma_{\text{BS}}(K,T)$ | Black-Scholes equivalent vol |
| **Forward Vol** | $\sqrt{\mathbb{E}[v_T]}$ | Expected future volatility |
| **Vol Term Structure** | $v(t) = \theta + (v_0 - \theta)e^{-\kappa t}$ | Deterministic variance trajectory |

---

## 🎨 4. The Live Output Animation (Right Panel)

**1. Volatility Surface — Implied Vol vs (K, T) (220px):**

A 3D surface plot showing the smile — $\sigma_{\text{BS}}(K, T)$ across strikes and tenors. Negative $\rho$ produces a pronounced downward skew; high $\sigma_v$ adds convexity (smile wings).

**2. Variance Trajectory — $\mathbb{E}[v_t]$ Over Time (150px):**

A line chart tracking $v(t) = \theta + (v_0 - \theta)e^{-\kappa t}$ from $v_0$ to $\theta$. When $\kappa$ is high, convergence is fast; when $\kappa$ is low, variance persists.

**3. Path Simulation — Spot & Vol Realisations (120px):**

A dual-axis chart: spot price (left axis, green line) and instantaneous variance (right axis, orange line) from a Monte Carlo path using the Euler scheme.

**4. Smile Cross-Section at Selected T (80px):**

A 2D line chart of implied vol against strike for the user-selected maturity, with ATM straddle value annotated.

---

## 🔄 Engine Architecture & Data Flow

```
┌───────────────────────────────────────────────────────────────────────────────┐
│                      HESTON ENGINE DATA FLOW                                   │
├───────────────────────────────────────────────────────────────────────────────┤
│                                                                               │
│  ┌──────────────┐    ┌──────────────────────┐    ┌────────────────────────┐   │
│  │  PARAMETER   │───▶│  CHARACTERISTIC      │───▶│  FOURIER INTEGRATOR   │   │
│  │  CONTROLS    │    │  FUNCTION GENERATOR   │    │  Gauss-Lobatto       │   │
│  │  • S₀,K,T,r  │    │  φ(u) = e^{C+Dv₀+iuS₀}│   │  ∫Re[e^{-iu lnK}φ]   │   │
│  │  • v₀,κ,θ    │    │                      │    │  /(u²+¼) du          │   │
│  │  • σᵥ,ρ      │    └──────────────────────┘    └──────────┬─────────────┘   │
│  └──────────────┘                                           │                │
│                 ┌───────────────────────────────────────────┘                │
│                 ▼                                                           │
│  ┌──────────────────────────────────────────────────────────────────────┐   │
│  │                     OUTPUT DERIVATION                                │   │
│  │  Call Price → Implied Vol (root solve) → Surface Interpolation      │   │
│  └──────────────────────────────────────────────────────────────────────┘   │
│                                     │                                      │
│                                     ▼                                      │
│  ┌──────────────────────────────────────────────────────────────────────┐   │
│  │                     VISUALIZATION LAYER                             │   │
│  │  • Vol Surface (3D Mesh) — Smile Cross-Section — Variance Path     │   │
│  │  • Monte Carlo Path Generator (Euler scheme, 1 path for demo)      │   │
│  └──────────────────────────────────────────────────────────────────────┘   │
└───────────────────────────────────────────────────────────────────────────────┘
```

### Computation Timing

Full pipeline executes in approximately **45ms** — the dominant cost is the numerical Fourier integral (64-point adaptive Gauss-Lobatto quadrature) evaluated at $N=512$ points. Implied vol root-finding adds 2-3ms.
