# SABR Model — Technical Specification

> **Domain:** Derivatives Pricing & Volatility
> **Engine:** Closed-form implied vol approximation
> **Version:** 1.0.0

---

## 📊 1. The Mathematical Core

The SABR (Stochastic Alpha, Beta, Rho) model is a two-factor stochastic volatility model used primarily for pricing interest rate derivatives and capturing volatility smiles.

### SDE System

$$dF_t = \sigma_t F_t^{\beta} dW_t^1$$

$$d\sigma_t = \alpha \sigma_t dW_t^2$$

$$dW_t^1 \cdot dW_t^2 = \rho dt$$

### Implied Volatility (Hagan et al. 2002)

The closed-form approximation for Black implied volatility:

$$\sigma_{\text{imp}}(K, F) = \frac{\alpha}{(F K)^{(1-\beta)/2} \left[1 + \frac{(1-\beta)^2}{24} \ln^2(F/K) + \cdots\right]} \cdot \frac{z}{\chi(z)}$$

with $z = \frac{\alpha}{\sigma} (F K)^{(1-\beta)/2} \ln(F/K)$ and $\chi(z) = \ln\left(\frac{\sqrt{1 - 2\rho z + z^2} + z - \rho}{1 - \rho}\right)$.

---

## ⚙️ 2. What Data It Needs (The Input Parameters)

| Parameter | Symbol | Domain | Default | Description |
|-----------|--------|--------|---------|-------------|
| **Forward Rate** | $F$ | $[0.01, 10000]$ | $100$ | Forward price of the underlying |
| **Time to Maturity** | $T$ | $[0.01, 10]$ | $1.0$ | Time in years |
| **Alpha (Vol Level)** | $\alpha$ | $[0.001, 2.0]$ | $0.25$ | Initial volatility of the forward |
| **Beta (Shape)** | $\beta$ | $[0.0, 1.0]$ | $0.5$ | CEV exponent — 0 = stochastic normal, 1 = stochastic log-normal |
| **Nu (Vol of Vol)** | $\nu$ | $[0.0, 2.0]$ | $0.3$ | Volatility of the volatility process |
| **Correlation** | $\rho$ | $[-1.0, 1.0]$ | $-0.3$ | Spot-vol correlation |

---

## 📈 3. What It Shows After Execution (The Detailed Output)

| Metric | Formula | Interpretation |
|--------|---------|----------------|
| **Implied Vol** | $\sigma_{\text{imp}}(K)$ | Black vol for any strike |
| **ATM Vol** | $\sigma_{\text{imp}}(F)$ | At-the-forward implied volatility |
| **Skew** | $\partial \sigma_{\text{imp}} / \partial \ln K$ | Slope of the smile at ATM |
| **Butterfly** | $\partial^2 \sigma_{\text{imp}} / \partial (\ln K)^2$ | Smile convexity at ATM |
| **Option Price** | $C = \text{Black}(F, K, \sigma_{\text{imp}}, T)$ | Black-normal price using SABR vol |

---

## 🎨 4. The Live Output Animation (Right Panel)

**1. Implied Vol Smile — $\sigma_{\text{imp}}(K)$ Curve (220px):**

A line chart of implied vol across strikes $K \in [50, 150]$: **Beta** controls the overall shape (high $\beta \to$ flatter, low $\beta \to$ steeper skew). **Rho** tilts the smile (negative $\rho$ = downward slope). **Nu** adds convexity (smile wings).

**2. Vol Surface — $\sigma_{\text{imp}}(K, T)$ 3D (150px):**

A 3D wireframe mesh across both strike and maturity. Short-dated smiles are sharp; long-dated smiles flatten under the SABR backbone effect.

**3. Parameter Sensitivity Tornado (120px):**

A horizontal bar chart showing the sensitivity of ATM vol to $\pm 10\%$ changes in each parameter — $\alpha$ dominates, $\beta$ and $\rho$ are secondary.

**4. Price vs Strike Comparison (80px):**

Overlay of SABR-computed Black prices against simple Black-Scholes prices for the same strikes, highlighting the smile adjustment.

---

## 🔄 Engine Architecture & Data Flow

```
┌───────────────────────────────────────────────────────────────────────────┐
│                      SABR ENGINE DATA FLOW                                 │
├───────────────────────────────────────────────────────────────────────────┤
│                                                                           │
│  ┌──────────────┐   ┌────────────────────────┐   ┌──────────────────┐   │
│  │  PARAMETER   │──▶│  HAGAN APPROXIMATOR     │──▶│  SMILE           │   │
│  │  CONTROLS    │   │  σ_imp(K) = α/((FK)^½)  │   │  INTERPOLATOR   │   │
│  │  • F, T      │   │  × z/χ(z) terms        │   │  Bachelier ↔     │   │
│  │  • α,β,ν,ρ  │   │  (closed-form, no iter) │   │  Black normalise │   │
│  └──────────────┘   └────────────────────────┘   └──────┬───────────┘   │
│                                                          │              │
│                                                          ▼              │
│  ┌──────────────────────────────────────────────────────────────────┐   │
│  │                 DERIVATIVES ENGINE                                │   │
│  │  Skew = ∂σ/∂lnK, Butterfly = ∂²σ/∂(lnK)² (finite difference)   │   │
│  │  Black Price = Black76(F, K, σ_imp, T)                          │   │
│  └──────────────────────────────────────────────────────────────────┘   │
│                              │                                         │
│                              ▼                                         │
│  ┌──────────────────────────────────────────────────────────────────┐   │
│  │                   VISUALIZATION LAYER                           │   │
│  │  • Implied Vol Smile (Recharts Line)                           │   │
│  │  • Vol Surface 3D Wireframe (Mesh)                             │   │
│  │  • Sensitivity Tornado (Bar) — Price Overlay (Line)            │   │
│  └──────────────────────────────────────────────────────────────────┘   │
└───────────────────────────────────────────────────────────────────────────┘
```

### Computation Timing

Full pipeline executes in approximately **20ms** — the Hagan approximation is a single closed-form expression evaluated at ~61 strike points. No root-finding, integration, or simulation is required.
