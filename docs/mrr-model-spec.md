# Madhavan-Richardson-Roomans (MRR) Model — Technical Specification

> **Domain:** Market Microstructure & Algorithmic Execution
> **Engine:** Structural Trade-by-Trade Model with Bayesian Spread Decomposition
> **Version:** 1.0.0

---

## 📊 1. The Mathematical Core

The MRR model decomposes the bid-ask spread into three structural components — adverse selection, inventory holding costs, and order processing costs — using a dynamic trade-by-trade framework.

### Step A: State Variable Dynamics

Let $x_t \in \{-1, +1\}$ be the trade direction at time $t$ (buy = +1, sell = -1). The fundamental value $V_t$ evolves with persistence $\rho$:

$$V_t = V_{t-1} + \theta(x_t - \rho x_{t-1}) + \varepsilon_t, \quad \varepsilon_t \sim N(0, \sigma^2_\varepsilon)$$

$\theta$ captures the permanent price impact of order flow (adverse selection). $\rho$ captures serial correlation in trade direction.

### Step B: Midpoint and Transaction Price

The midpoint $M_t$ adds a temporary inventory premium $\phi$:

$$M_t = V_t + \phi x_t$$

The observed transaction price includes the order processing fee $\gamma$:

$$P_t = M_t + \gamma x_t = V_t + (\phi + \gamma)x_t$$

### Step C: Price Change Equation

Taking first differences yields the estimable reduced form:

$$\Delta P_t = (\theta + \phi)x_t - (\theta\rho + \phi)x_{t-1} + \gamma(x_t - x_{t-1}) + \mu_t$$

where $\mu_t = \varepsilon_t + \Delta \text{noise}$. The model implies:

$$\text{Effective Spread} = 2(\theta + \phi + \gamma)$$

---

## ⚙️ 2. What Data It Needs (The Input Parameters)

| Parameter | Symbol | Default | Description |
|-----------|--------|---------|-------------|
| **Adverse Selection** | $\theta$ | 0.05 | Permanent impact of trade direction on value |
| **Inventory Premium** | $\phi$ | 0.02 | Temporary price concession for liquidity |
| **Processing Fee** | $\gamma$ | 0.01 | Fixed cost per trade (half-spread) |
| **Flow Persistence** | $\rho$ | 0.35 | Serial correlation in trade direction |
| **Base Price** | $P_0$ | 100 | Starting price anchor |
| **Trade Count** | $N$ | 100 | Number of sequential trades to simulate |

---

## 📈 3. What It Shows After Execution (The Detailed Output)

| Metric | Formula | Interpretation |
|--------|---------|----------------|
| **Effective Spread** | $2(\theta + \phi + \gamma)$ | Total round-trip transaction cost |
| **Adverse Selection %** | $\theta / (\theta + \phi + \gamma)$ | Fraction of spread due to information asymmetry |
| **Inventory %** | $\phi / (\theta + \phi + \gamma)$ | Fraction compensating market maker inventory risk |
| **Order Processing %** | $\gamma / (\theta + \phi + \gamma)$ | Fraction covering fixed costs and educt |
| **Price Impact** | $\theta(1 - \rho)$ | Permanent impact per unit of unexpected order flow |
| **Serial Correlation** | $\rho$ | Probability of same-direction consecutive trades |

---

## 🎨 4. The Live Output Animation (Right Panel)

**1. Price Path Decomposition (220px):** Three stacked lines — fundamental value $V_t$ (grey), midpoint $M_t$ (cyan), and transaction price $P_t$ (amber). The gap between $M_t$ and $V_t$ is the $\phi x_t$ inventory component; the gap between $P_t$ and $M_t$ is the $\gamma x_t$ processing fee.

**2. Spread Decomposition Pie (150px):** A donut chart with three segments — adverse selection (red), inventory (blue), processing (green) — sized proportionally by their contribution to total spread. Absolute values displayed in the center.

**3. Trade Direction Flow (120px):** A sequence of up/down arrows. Each arrow's length encodes $|x_t|$ magnitude; its direction encodes buy (+1) or sell (-1). Consecutive same-direction arrows visually cluster when $\rho$ is high.

**4. Price Impact Response (80px):** A horizontal bar showing $\Delta P$ per unit of $x_t$, decomposed into permanent ($\theta$) and temporary ($\phi + \gamma$) components.

### The Interaction Physics
- **Raising $\theta$:** Adverse selection dominates — the value series $V_t$ jumps more after each trade, the pie chart's red wedge grows, and the effective spread widens.
- **Increasing $\phi$:** The midpoint diverges more sharply from fundamental value; the blue wedge in the donut expands. Transaction prices deviate temporarily but revert.
- **Raising $\gamma$:** The green processing wedge grows; $P_t$ shows a constant offset from $M_t$ regardless of direction. The effective spread increases uniformly.
- **Spiking $\rho$:** Trade directions become sticky — the arrow sequence shows runs of 3-5 same-direction trades. The permanent impact per trade is dampened ($\theta(1-\rho)$ decreases).

---

## 🔄 Engine Architecture & Data Flow

```
┌──────────────┐     ┌──────────────────┐     ┌──────────────────┐
│  PARAMETER   │────▶│  TRADE SEQUENCE  │────▶│  VALUATION       │
│  CONTROLS    │     │  GENERATOR       │     │  ENGINE          │
│  • θ, φ, γ   │     │  • x_t drawn     │     │  • V_t = V_{t-1} │
│  • ρ, P₀, N  │     │    from Markov   │     │    + θ(x_t-ρx_) │
│               │     │    chain w/ ρ    │     │  • M_t = V_t+φx  │
│               │     │  • ε_t ~ N(0,σ²) │     │  • P_t = M_t+γx  │
│               │     └──────────────────┘     │  • ΔP_t formula  │
│               │                               └────────┬─────────┘
└──────────────┘                                        │
                                                         ▼
                          ┌───────────────────────────────────┐
                          │  SPREAD DECOMPOSITION             │
                          │  • Effective Spread = 2(θ+φ+γ)   │
                          │  • Component percentages          │
                          └───────────────┬───────────────────┘
                                           ▼
                          ┌───────────────────────────────────┐
                          │  VISUALIZATION LAYER              │
                          │  • Price Path (V, M, P stacked)  │
                          │  • Spread Decomposition Donut     │
                          │  • Trade Direction Flow (Arrows)  │
                          │  • Price Impact Breakdown         │
                          └───────────────────────────────────┘
```

### Computation Timing
Executes in under **1ms** for $N=100$ trades — pure vectorized recursion with no iterative solver. Instant recomputation via `useMemo`.

---

