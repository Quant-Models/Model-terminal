# Binomial Tree Model — Technical Specification

> **Domain:** Derivatives Pricing & Volatility
> **Engine:** CRR Lattice backward induction
> **Version:** 1.0.0

---

## 📊 1. The Mathematical Core

The Cox-Ross-Rubinstein binomial tree discretises the asset price evolution into a recombining lattice and prices options via risk-neutral backward induction.

### Tree Parameters

Up and down factors derived from volatility and step size:

$$u = e^{\sigma \sqrt{\Delta t}}, \quad d = e^{-\sigma \sqrt{\Delta t}} = \frac{1}{u}$$

Risk-neutral probability:

$$p = \frac{e^{r \Delta t} - d}{u - d}$$

### Backward Induction

At each terminal node $j$, the option payoff is computed. Working backwards, the value at each earlier node is:

$$C = e^{-r \Delta t} \left[ p \cdot C_u + (1-p) \cdot C_d \right]$$

### Early Exercise (American)

$$V = \max\left( K - S, \; e^{-r \Delta t} \left[ p V_u + (1-p) V_d \right] \right)$$

---

## ⚙️ 2. What Data It Needs (The Input Parameters)

| Parameter | Symbol | Domain | Default | Description |
|-----------|--------|--------|---------|-------------|
| **Spot Price** | $S_0$ | $[0.01, 10000]$ | $100$ | Current underlying asset price |
| **Strike Price** | $K$ | $[0.01, 10000]$ | $100$ | Option strike price |
| **Time to Maturity** | $T$ | $[0.01, 10]$ | $0.25$ | Time to expiration in years |
| **Risk-Free Rate** | $r$ | $[-0.05, 0.20]$ | $0.04$ | Continuously compounded rate |
| **Volatility** | $\sigma$ | $[0.01, 2.00]$ | $0.22$ | Annualised volatility |
| **Tree Steps** | $n$ | $[10, 500]$ | $50$ | Number of binomial time steps |

---

## 📈 3. What It Shows After Execution (The Detailed Output)

| Metric | Formula | Interpretation |
|--------|---------|----------------|
| **Call Price** | $C = e^{-rT} \mathbb{E}_Q[(S_T - K)^+]$ | European call via lattice |
| **Put Price** | $P = e^{-rT} \mathbb{E}_Q[(K - S_T)^+]$ | European put via lattice |
| **American Premium** | $V_{\text{Am}} - V_{\text{Eu}}$ | Early exercise premium |
| **Delta** | $\Delta = (V_u - V_d) / (S_u - S_d)$ | Finite-difference delta from lattice |
| **Convergence Error** | $C_n - C_{\text{BS}}$ | Error vs Black-Scholes closed form |

---

## 🎨 4. The Live Output Animation (Right Panel)

**1. Lattice Visualisation — Price Tree (220px):**

A recombining tree rendered as node-link lines for the first 10 steps. Each node is a filled circle — terminal nodes are colour-coded by payoff (green = ITM, red = OTM). The tree fans out from $S_0$ at the root.

**2. Convergence Trace — Price vs Steps (150px):**

A line chart showing the computed option price on the Y-axis against $n \in [1, 50]$ on the X-axis. The line oscillates around the Black-Scholes limit with decaying amplitude — even-step / odd-step alternating bias is visible.

**3. Greeks Sensitivity — Delta Ladder (120px):**

A discrete bar chart of $\Delta$ at each node depth level, showing how the hedge ratio transitions from 0 to 1 across the in/out-of-money boundary.

**4. Early Exercise Boundary (80px):**

For American puts, a contour line showing the critical asset price $S^*(t)$ below which early exercise is optimal at each time slice.

---

## 🔄 Engine Architecture & Data Flow

```
┌──────────────────────────────────────────────────────────────────────────┐
│                      BINOMIAL TREE ENGINE DATA FLOW                       │
├──────────────────────────────────────────────────────────────────────────┤
│                                                                          │
│  ┌──────────────┐   ┌────────────────────┐   ┌──────────────────────┐   │
│  │  PARAMETER   │──▶│  TREE BUILDER       │──▶│  BACKWARD            │   │
│  │  CONTROLS    │   │  u=exp(σ√Δt)       │   │  INDUCTION           │   │
│  │  • S₀, K, T  │   │  d=1/u, p=(e^rΔt-d)│   │  Vⱼ = e^{-rΔt}      │   │
│  │  • r, σ, n   │   │  /(u-d)            │   │  ·[pV_{j+1}+(1-p)Vⱼ₊₁]│  │
│  └──────────────┘   └────────────────────┘   └──────────┬───────────┘   │
│                                                          │              │
│                                                          ▼              │
│  ┌──────────────────────────────────────────────────────────────────┐   │
│  │                GREEKS & CONVERGENCE ANALYSER                      │   │
│  │  Δ = (V_u-V_d)/(S_u-S_d) at root, convergence vs BS reference   │   │
│  └──────────────────────────────────────────────────────────────────┘   │
│                              │                                         │
│                              ▼                                         │
│  ┌──────────────────────────────────────────────────────────────────┐   │
│  │                   VISUALIZATION LAYER                           │   │
│  │  • Lattice Tree (Recharts Custom Nodes)                        │   │
│  │  • Convergence Trace (Line Chart)                              │   │
│  │  • Delta Ladder (Bar Chart)                                    │   │
│  │  • Early Exercise Boundary (Contour Plot)                      │   │
│  └──────────────────────────────────────────────────────────────────┘   │
└──────────────────────────────────────────────────────────────────────────┘
```

### Computation Timing

Full tree evaluation completes in approximately **18ms** for $n=50$ steps (2,601 nodes). Runtime scales as $O(n^2)$. The engine uses a single array for in-place backward induction to minimise memory allocation.
