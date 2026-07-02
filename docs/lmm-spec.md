# LIBOR Market Model (LMM) — Technical Specification

> **Domain:** Derivatives Pricing & Volatility
> **Engine:** Multi-factor forward rate evolution
> **Version:** 1.0.0

---

## 📊 1. The Mathematical Core

The LIBOR Market Model (aka BGM model) evolves a set of forward LIBOR rates as log-normal processes under their respective forward measures.

### Forward Rate Dynamics

Each forward rate $F_k(t)$ for tenor $\tau_k$ evolves as:

$$dF_k(t) = \sigma_k(t) F_k(t) dW_t^k, \quad k = 1, \ldots, n$$

where $dW_t^k$ are correlated Brownian motions with:

$$dW_t^i \cdot dW_t^j = \rho_{ij} dt$$

### Instantaneous Volatility Structure

$$\sigma_k(t) = \sigma_f \cdot g_k(t) \cdot \phi(t)$$

where $g_k(t)$ determines the terminal/forward vol ratio and $\phi(t)$ is a time-homogeneous scaling function.

### Tenor Structure

Tenors $\tau_k$ are spaced at regular intervals (e.g., 3M, 6M, 12M) from $t=0$ to $T=10$ years.

---

## ⚙️ 2. What Data It Needs (The Input Parameters)

| Parameter | Symbol | Domain | Default | Description |
|-----------|--------|--------|---------|-------------|
| **Initial Forward Rate** | $r_0$ | $[0.001, 0.20]$ | $0.05$ | Base LIBOR rate |
| **Volatility Level** | $\sigma_f$ | $[0.001, 0.05]$ | $0.01$ | Base forward vol |
| **Number of Factors** | $n_{\text{Factors}}$ | $[1, 5]$ | $3$ | PCA factors for correlation |
| **Number of Tenors** | $n_{\text{Tenors}}$ | $[5, 40]$ | $10$ | Forward rate tenors |
| **Max Maturity** | $T$ | $[1, 30]$ | $10$ | Maximum horizon in years |

---

## 📈 3. What It Shows After Execution (The Detailed Output)

| Metric | Formula | Interpretation |
|--------|---------|----------------|
| **Forward Curve** | $F_k(t)$ | Evolving forward rate term structure |
| **Instantaneous Vol** | $\sigma_k(t)$ | Vol per tenor over time |
| **Factor Loadings** | PCA eigenvectors | Principal component decomposition |
| **Covariance Matrix** | $\Sigma_{ij} = \rho_{ij} \sigma_i \sigma_j$ | Full tenor covariance structure |

---

## 🎨 4. The Live Output Animation (Right Panel)

**1. Forward Curve Evolution (220px):**

A line chart showing $F_k(t)$ for each tenor $k$ animated over time. Each line is a different colour, rotating through the spectrum. The front-end rates are most volatile; long-end rates are stable.

**2. Correlation Matrix Heatmap (150px):**

A square heatmap of $\rho_{ij}$ for tenors 1 to $n$. Near-diagonal entries are high (adjacent tenors are correlated $\sim 0.9$); distant entries decay. User can toggle PCA overlay showing the first 3 eigenvectors.

**3. Volatility Surface — $\sigma_k(t)$ (120px):**

A 3D bar chart of volatility by tenor (x-axis) and time (y-axis), showing the hump-shaped vol pattern typical of LMM calibrations.

**4. Rate Simulation — Single Path (80px):**

A dual-axis chart showing one simulated path of the 1-year and 10-year forward rates, illustrating the decorrelation between short and long tenors.

---

## 🔄 Engine Architecture & Data Flow

```
┌──────────────────────────────────────────────────────────────────────────────┐
│                       LMM ENGINE DATA FLOW                                   │
├──────────────────────────────────────────────────────────────────────────────┤
│                                                                              │
│  ┌──────────────┐   ┌────────────────────┐   ┌──────────────────────────┐   │
│  │  PARAMETER   │──▶│  TENOR STRUCTURE   │──▶│  CORRELATION & PCA      │   │
│  │  CONTROLS    │   │  Builder           │   │  Generator              │   │
│  │  • r₀, σ_f   │   │  τ_k = k·Δτ       │   │  ρ = f(nFactors) via    │   │
│  │  • nFactors  │   │  for k=1..nTenors  │   │  Schoenmakers           │   │
│  │  • nTenors,T │   └────────────────────┘   │  parametrisation        │   │
│  └──────────────┘                            └───────────┬──────────────┘   │
│                                                          │                 │
│                                                          ▼                 │
│  ┌──────────────────────────────────────────────────────────────────────┐   │
│  │                   FORWARD RATE EVOLVER                               │   │
│  │  dF_k = σ_k F_k dW^k  (Euler-Maruyama, N=1000 steps)                │   │
│  │  σ_k(t) from time-homogeneous vol function + factor reduction       │   │
│  └──────────────────────────────────────────────────────────────────────┘   │
│                              │                                             │
│                              ▼                                             │
│  ┌──────────────────────────────────────────────────────────────────────┐   │
│  │                    VISUALIZATION LAYER                              │   │
│  │  • Forward Curve (Line) — Correlation Heatmap — Vol Surface (3D)   │   │
│  │  • Rate Path Simulation (Dual-axis Line)                           │   │
│  └──────────────────────────────────────────────────────────────────────┘   │
└──────────────────────────────────────────────────────────────────────────────┘
```

### Computation Timing

Full pipeline executes in approximately **50ms** — the evolution of $n_{\text{Tenors}}$ forward rates over 1,000 Euler time steps with Cholesky factorisation for $n_{\text{Factors}}$ correlation. Runtime scales as $O(n_{\text{Tenors}}^3)$ for the covariance build.
