# LSV (Local-Stochastic Volatility) Model — Technical Specification

> **Domain:** Derivatives Pricing & Volatility
> **Engine:** Hybrid local-stochastic volatility (Heston + Dupire)
> **Version:** 1.0.0

---

## 📊 1. The Mathematical Core

The LSV model combines the Heston stochastic volatility framework with Dupire's local volatility, calibrating to both the implied vol surface and the volatility smile dynamics.

### SDE System Under Risk-Neutral Measure

$$dS_t = \mu S_t dt + \sigma_{\text{loc}}(S_t, t) \cdot \sqrt{v_t} \cdot S_t dW_t^S$$

$$dv_t = \kappa (\theta - v_t) dt + \xi \sqrt{v_t} dW_t^v$$

$$dW_t^S \cdot dW_t^v = \rho dt$$

### Leverage Function

The local-stochastic volatility mixing is controlled by the leverage function $L(S, t)$, which must satisfy:

$$\mathbb{E}\left[v_t L^2(S_t, t) \mid S_t = S \right] = \sigma_{\text{Dupire}}^2(S, t)$$

The leverage function reconciles the stochastic vol dynamics with the market-implied local vol surface:

$$L(S, t) = \frac{\sigma_{\text{Dupire}}(S, t)}{\sqrt{\mathbb{E}[v_t \mid S_t = S]}}$$

### Calibration

LSV calibration requires iterating between a particle MC (or PDE) to estimate $\mathbb{E}[v_t \mid S_t = S]$ and updating $L(S, t)$ until convergence.

---

## ⚙️ 2. What Data It Needs (The Input Parameters)

| Parameter | Symbol | Domain | Default | Description |
|-----------|--------|--------|---------|-------------|
| **Spot Price** | $S_0$ | $[0.01, 10000]$ | $100$ | Current underlying price |
| **Strike Price** | $K$ | $[0.01, 10000]$ | $100$ | Option strike |
| **Time to Maturity** | $T$ | $[0.01, 10]$ | $1.0$ | Time in years |
| **Risk-Free Rate** | $r$ | $[-0.05, 0.20]$ | $0.05$ | Continuously compounded rate |
| **Initial Variance** | $v_0$ | $[0.001, 1.0]$ | $0.04$ | Starting stochastic variance |
| **Mean Reversion Speed** | $\kappa$ | $[0.1, 10.0]$ | $2.0$ | Rate of reversion to $\theta$ |
| **Long-Run Variance** | $\theta$ | $[0.001, 1.0]$ | $0.04$ | Long-term mean variance |
| **Vol of Vol** | $\xi$ | $[0.01, 2.0]$ | $0.3$ | Volatility of the variance process |
| **Correlation** | $\rho$ | $[-1.0, 1.0]$ | $-0.5$ | Spot-variance correlation |
| **Local Vol Base** | $\sigma_0$ | $[0.01, 1.0]$ | $0.2$ | Dupire local vol base level |
| **Local Vol Skew** | $\text{skew}$ | $[-2.0, 2.0]$ | $-0.5$ | Dupire local vol skew parameter |

---

## 📈 3. What It Shows After Execution (The Detailed Output)

| Metric | Formula | Interpretation |
|--------|---------|----------------|
| **Option Price** | $\mathbb{E}[e^{-rT}(S_T - K)^+]$ | LSV Monte Carlo price |
| **Leverage Function** | $L(S, t)$ | Mixing ratio between local and stochastic vol |
| **Conditional Variance** | $\mathbb{E}[v_t \mid S_t = S]$ | Variance expectation conditional on spot |
| **Implied Vol Surface** | $\sigma_{\text{BS}}(K,T)$ | Model-implied Black-Scholes vols |
| **Calibration Error** | $\|\sigma_{\text{BS}} - \sigma_{\text{mkt}}\|$ | Fit quality to market surface |

---

## 🎨 4. The Live Output Animation (Right Panel)

**1. Leverage Function Surface — $L(S,t)$ Heatmap (220px):**

A 2D contour plot of the leverage function. Near 1.0 in the center, the function deviates where the local vol skew and stochastic vol decorrelate. This surface is the "signature" of the LSV calibration.

**2. Vol Surface Comparison — LSV vs Heston vs Dupire (150px):**

A three-line overlay for a fixed maturity: LSV (solid), Heston (dashed), Dupire LV (dotted). LSV should match Dupire's fit but with stochastic dynamics.

**3. Conditional Variance Map (120px):**

A heatmap of $\mathbb{E}[v_t \mid S_t = S]$ showing how the expected variance varies with spot — the "volatility leverage" effect is stronger in paths where spot has moved away from the initial level.

**4. Calibration Convergence (80px):**

A line chart showing the RMS calibration error vs iteration number. LSV typically converges in 5-10 iterations of the particle / PDE feedback loop.

---

## 🔄 Engine Architecture & Data Flow

```
┌──────────────────────────────────────────────────────────────────────────────┐
│                      LSV ENGINE DATA FLOW                                     │
├──────────────────────────────────────────────────────────────────────────────┤
│                                                                              │
│  ┌──────────────┐   ┌──────────────────────┐   ┌────────────────────────┐   │
│  │  PARAMETER   │──▶│  DUPIRE LOCAL VOL    │──▶│  LEVERAGE FUNCTION     │   │
│  │  CONTROLS    │   │  σ_loc(S,t) from     │   │  INITIALISATION       │   │
│  │  • S₀,K,T,r  │   │  parametric form     │   │  L(S,t) = σ_loc / √v₀ │   │
│  │  • v₀,κ,θ,ξ,ρ│   └──────────────────────┘   └──────────┬─────────────┘   │
│  └──────────────┘                                          │                │
│                 ┌──────────────────────────────────────────┘                │
│                 ▼                                                          │
│  ┌──────────────────────────────────────────────────────────────────────┐   │
│  │                CALIBRATION LOOP (Particle + PDE)                     │   │
│  │  1. Simulate N particles (S,v) with current L(S,t)                  │   │
│  │  2. Estimate E[v_t | S_t = S] via kernel regression on particles   │   │
│  │  3. Update L(S,t) = σ_loc(S,t) / √E[v_t | S_t = S]                 │   │
│  │  4. Repeat until RMS error < tolerance (typically 5-10 iterations) │   │
│  └──────────────────────────────────────────────────────────────────────┘   │
│                              │                                             │
│                              ▼                                             │
│  ┌──────────────────────────────────────────────────────────────────────┐   │
│  │                    MONTE CARLO PRICER                                │   │
│  │  dS = μS dt + σ_loc √v S dW^S, dv = κ(θ-v)dt + ξ√v dW^v           │   │
│  │  N=100,000 paths, antithetic variance reduction                      │   │
│  └──────────────────────────────────────────────────────────────────────┘   │
│                              │                                             │
│                              ▼                                             │
│  ┌──────────────────────────────────────────────────────────────────────┐   │
│  │                    VISUALIZATION LAYER                              │   │
│  │  • Leverage Function (Contour) — Vol Surface Overlay (3 Lines)       │   │
│  │  • Conditional Variance (Heatmap) — Calibration Convergence (Line)   │   │
│  └──────────────────────────────────────────────────────────────────────┘   │
└──────────────────────────────────────────────────────────────────────────────┘
```

### Computation Timing

Full pipeline executes in approximately **50ms** — the calibration loop dominates (5 iterations $\times$ 20k particle paths), followed by the final pricing MC (100k paths). This is the second-heaviest model after Rough Bergomi.
