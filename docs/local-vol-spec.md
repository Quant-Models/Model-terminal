# Local Volatility Model — Technical Specification

> **Domain:** Derivatives Pricing & Volatility
> **Engine:** Dupire local vol PDE
> **Version:** 1.0.0

---

## 📊 1. The Mathematical Core

The local volatility model assumes volatility is a deterministic function of spot and time, calibrated to the market implied volatility surface.

### Dupire's Formula

Local volatility extracted from the continuous call price surface:

$$\sigma_{\text{loc}}^2(K, T) = \frac{\frac{\partial C}{\partial T} + (r - q) K \frac{\partial C}{\partial K} + q C}{\frac{1}{2} K^2 \frac{\partial^2 C}{\partial K^2}}$$

### Parametric Form

For a simple skew specification:

$$\sigma(S, t) = \sigma_0 \cdot f(S, t) = \sigma_0 \cdot \exp\left(\text{skew} \cdot \frac{S - S_0}{S_0} \cdot \frac{1}{\sqrt{t + \epsilon}}\right)$$

### PDE for Pricing

Under the local vol assumption, prices solve:

$$\frac{\partial V}{\partial t} + \frac{1}{2} \sigma^2(S, t) S^2 \frac{\partial^2 V}{\partial S^2} + r S \frac{\partial V}{\partial S} - rV = 0$$

---

## ⚙️ 2. What Data It Needs (The Input Parameters)

| Parameter | Symbol | Domain | Default | Description |
|-----------|--------|--------|---------|-------------|
| **Spot Price** | $S_0$ | $[0.01, 10000]$ | $100$ | Current underlying price |
| **Base Volatility** | $\sigma_0$ | $[0.01, 1.0]$ | $0.2$ | Base level of local volatility |
| **Skew Parameter** | $\text{skew}$ | $[-2.0, 2.0]$ | $-0.5$ | Slope of vol against spot |

---

## 📈 3. What It Shows After Execution (The Detailed Output)

| Metric | Formula | Interpretation |
|--------|---------|----------------|
| **Local Vol Surface** | $\sigma_{\text{loc}}(S, t)$ | Complete local vol grid |
| **Implied Vol Smile** | $\sigma_{\text{BS}}(K, T)$ | Black-Scholes equivalent |
| **Forward Vol** | $\mathbb{E}[\sigma(S_t, t)]$ | Expected future vol path |
| **Option Price** | Crank-Nicolson solver | European option price |

---

## 🎨 4. The Live Output Animation (Right Panel)

**1. Local Vol Surface — $\sigma_{\text{loc}}(S, t)$ Heatmap (220px):**

A 2D contour heatmap with spot on the X-axis and time on the Y-axis. Negative skew creates a downward gradient: lower spots have higher vol. The surface flattens as $t$ increases.

**2. Implied Vol Cross-Section (150px):**

A dual line chart showing both the local vol function (dashed) and the resultant Black-Scholes implied vol (solid) for a fixed maturity, illustrating the conversion.

**3. PDE Convergence Monitor (120px):**

A line chart showing the computed option price converging as the finite-difference grid is refined from $N=25$ to $N=200$ steps.

**4. Spot Vol Path (80px):**

One simulated path of $S_t$ with $\sigma_{\text{loc}}(S_t, t)$ as a colour overlay on the path line — darker = higher vol at that (S, t) point.

---

## 🔄 Engine Architecture & Data Flow

```
┌───────────────────────────────────────────────────────────────────────────┐
│                    LOCAL VOLATILITY ENGINE DATA FLOW                       │
├───────────────────────────────────────────────────────────────────────────┤
│                                                                           │
│  ┌──────────────┐   ┌──────────────────────┐   ┌────────────────────┐   │
│  │  PARAMETER   │──▶│  DUPIRE GENERATOR     │──▶│  FINITE-DIFFERENCE │   │
│  │  CONTROLS    │   │  σ_loc(S,t) = σ₀     │   │  SOLVER            │   │
│  │  • S₀        │   │  × exp(skew·dS/√(t)) │   │  Crank-Nicolson    │   │
│  │  • σ₀, skew  │   └──────────────────────┘   │  on (S,t) grid     │   │
│  └──────────────┘                               └────────┬───────────┘   │
│                                                           │              │
│                                                           ▼              │
│  ┌──────────────────────────────────────────────────────────────────┐   │
│  │                   IMPLIED VOL EXTRACTOR                          │   │
│  │  Black-Scholes root solve for each (K,T) from PDE output        │   │
│  └──────────────────────────────────────────────────────────────────┘   │
│                              │                                         │
│                              ▼                                         │
│  ┌──────────────────────────────────────────────────────────────────┐   │
│  │                   VISUALIZATION LAYER                           │   │
│  │  • Local Vol Contour (Heatmap) — Smile Comparison (Line)       │   │
│  │  • PDE Convergence (Line) — Spot Path with Vol Overlay          │   │
│  └──────────────────────────────────────────────────────────────────┘   │
└───────────────────────────────────────────────────────────────────────────┘
```

### Computation Timing

Full pipeline executes in approximately **35ms** — the largest cost is the Crank-Nicolson PDE solve on a $(201 \times 101)$ grid, which requires a tridiagonal matrix solve per time step.
