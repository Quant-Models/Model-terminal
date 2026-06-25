# Institutional Terminal — Model Technical Specification

> **Domain:** Market Microstructure & Algorithmic Execution  
> **Engine:** Discrete-Event Simulation Framework  
> **Version:** 1.0.0

---

## I. Limit Order Book (LOB) Simulation

### 1. The Mathematical Core

#### 1.1 Discrete-Event State Machine Representation

The LOB is defined as a **discrete-event state machine** evolving through $T$ simulation steps. At any time $t$, the book state is an ordered tuple of sorted queues:

$$\mathcal{L}_t = \left( \{A_i(p, q, t_{id})\}_{i=1}^{M}, \{B_j(p, q, t_{id})\}_{j=1}^{N} \right)$$

where:

- $A_i$ = $i$-th ask level, sorted by ascending price priority: $p(A_1) < p(A_2) < \dots < p(A_M)$
- $B_j$ = $j$-th bid level, sorted by descending price priority: $p(B_1) > p(B_2) > \dots > p(B_N)$
- $p$ = price (constrained to tick size $\delta$), $q$ = quantity (constrained to lot size $\ell$), $t_{id}$ = submission timestamp (time-priority tiebreaker)

At each discrete event step $t \in \{1, \dots, T\}$, a Poisson-like arrival process generates $E \sim \text{Pois}(\alpha)$ events, each routed to one of three handlers:

#### 1.2 Market Order Matching

A **market buy** of size $Q$ consumes liquidity from the ask queue in strict price-time priority:

$$Q_{\text{remaining}} = Q - \sum_{i=1}^{k} q(A_i), \quad \text{where } k = \min\left\{ n : \sum_{i=1}^{n} q(A_i) \geq Q \right\}$$

Execution price for each partial fill is $p(A_i)$ for $i=1,\dots,k$. The last level $A_k$ may be partially consumed if $\sum_{i=1}^{k} q(A_i) > Q$. A **market sell** operates symmetrically on $B_j$.

#### 1.3 Limit Order Insertion

A **limit bid** at price $p$ is inserted via binary search into $B_j$ at position:

$$ \text{idx} = \max\{j : p(B_j) \geq p\} $$

If $p \geq p(A_1)$ (crossing the spread), the order is immediately executed as a **marketable limit order**. Otherwise, it rests in queue. Symmetric logic applies to limit asks.

#### 1.4 Order Book Imbalance (OBI)

$$ \text{OBI}_t = \frac{Q_{\text{bid}}(t) - Q_{\text{ask}}(t)}{Q_{\text{bid}}(t) + Q_{\text{ask}}(t)} \in [-1, 1] $$

where $Q_{\text{bid}}(t) = \sum_{j} q(B_j)$ and $Q_{\text{ask}}(t) = \sum_i q(A_i)$. Positive OBI indicates buy-side pressure; negative indicates sell-side pressure.

#### 1.5 Spread

$$ S_t = p(A_1) - p(B_1) $$

The **micro-price** (weighted mid) is defined as:

$$ \tilde{p}_t = \frac{p(A_1) \cdot Q_{\text{bid}}(t) + p(B_1) \cdot Q_{\text{ask}}(t)}{Q_{\text{bid}}(t) + Q_{\text{ask}}(t)} $$

---

### 2. What Data It Needs (Input Parameters)

#### 2.1 Historical Layers (Market Structure)

| Parameter | Symbol | Domain | Description |
|-----------|--------|--------|-------------|
| Seed Mid Price | $P_0$ | $[50, 500]$ | Initial fair value reference for order book construction |
| Tick Size | $\delta$ | $[0.01, 0.50]$ | Minimum price increment — all prices are rounded to $\text{round}(p / \delta) \cdot \delta$ |
| Lot Size | $\ell$ | $[10, 1000]$ | Minimum quantity unit — all order sizes are integer multiples of $\ell$ |
| Simulation Steps | $T$ | $[50, 500]$ | Discrete event processing cycles in the simulation horizon |

#### 2.2 Strategic Control Parameters (Simulation Coefficients)

| Parameter | Symbol | Domain | Description |
|-----------|--------|--------|-------------|
| Order Ingress Intensity | $\alpha$ | $[0.5, 10.0]$ | Poisson arrival rate parameter — governs expected events per step: $\mathbb{E}[E_t] = \alpha$ |
| Cancellation Probability | $\theta$ | $[0, 0.50]$ | Per-step Bernoulli probability that a randomly selected resting order is removed before matching |
| Market-to-Limit Ratio | $\rho$ | $[0, 1]$ | Fraction of arriving orders that are aggressive (market orders); remaining $(1-\rho)$ are passive limit orders |

These are **deterministic configuration coefficients**, not live streaming parameters. The simulation is fully reproducible given a fixed seed across these inputs.

---

### 3. What It Shows After Execution (Detailed Output)

#### 3.1 Market Depth Profile

A cross-sectional snapshot of cumulative bid/ask volume at each price level within $\pm 10$ ticks of the mid-price. Returns an array:

```
{ price: number, bidVol: number, askVol: number }[]
```

#### 3.2 End-of-Run Spread Metrics

| Metric | Formula | Interpretation |
|--------|---------|----------------|
| Mean Spread | $\bar{S} = \frac{1}{T} \sum_{t=1}^{T} S_t$ | Average liquidity cost across simulation |
| Max Spread | $\max(S_t)$ | Worst-case liquidity event |
| Final Spread | $S_T$ | Terminal state of the book |

#### 3.3 Fill Rate Efficiency

$$ \text{FillRate} = \frac{N_{\text{limit\_filled}}}{N_{\text{limit\_filled}} + N_{\text{limit\_expired}}} \times 100\% $$

Measures the proportion of passive orders that achieved execution before being canceled. Higher values indicate favorable queue placement or high market order pressure.

#### 3.4 Queue Position Latency Penalty

Inferred via the ratio of expired-to-filled orders. When $\theta$ is elevated relative to $\alpha$, the rapid cancellation churn prevents limit orders from reaching the front of the queue, increasing the effective latency penalty on passive strategy returns.

#### 3.5 Adverse Selection Cost

Tracked indirectly through OBI and spread dynamics. Periods where $\text{OBI}_t$ changes sign rapidly while $S_t$ widens indicate the book being "picked off" — a signature of adverse selection against resting limit orders.

---

### 4. The Live Output Animation (Right Panel)

**Visualization:** **Dynamic Order Book Depth Histogram Plot**

The right panel presents a **multi-layered animated view** of the LOB microstructure:

1. **Depth Histogram** (upper, 200px): A grouped bar chart with green (bids) and red (asks) bars at each price level. The $x$-axis is price; the $y$-axis is cumulative volume. The midpoint is visually centered. Bars respond dynamically as the simulation iterates.

2. **Mid-Price & Micro-Price Overlay** (middle, 150px): A time-series line chart tracking two paths:
   - **Mid-Price** ($\frac{p(A_1) + p(B_1)}{2}$) — solid cyan line
   - **Micro-Price** ($\tilde{p}_t$) — dashed amber line, acting as a microstructure alpha signal

3. **OBI Signal** (lower, 80px): An area chart oscillating between $[-1, 1]$ with a green-to-amber gradient fill, representing directional pressure.

4. **Ticker Feed** (bottom, 80px): A scrolling log of EXEC events showing `{time, type, side, qty, price}`.

#### Interaction Physics

- **Increasing $\alpha$ (Ingress Intensity):** The Poisson arrival rate surges. More orders arrive per step, compressing the spread $S_t$ as competitive bidding/asking fills the book. Volume bars grow **vertically** — both bid and ask walls rise toward the center. The mid-price line may pin to a tight range, while the micro-price oscillates rapidly around it reflecting transient order flow imbalance.

- **Spiking $\theta$ (Cancellation Probability):** Resting orders are randomly removed before matching. The histogram walls **erode** — bars shrink asymmetrically. As depth thins, the spread widens and the mid-price line exhibits **erratic jumps** (discrete liquidity gaps), graphically demonstrating how thin liquidity amplifies microstructural volatility. The ticker feed shows an increased proportion of EXPIRED vs. FILLED events.

---

## II. Implementation Shortfall (Almgren-Chriss) Model

### 1. The Mathematical Core

#### 1.1 Decoupled Almgren-Chriss Framework

The model follows the **Almgren-Chriss optimal execution** framework, solving for the trade schedule that minimizes a mean-variance utility function:

$$ \min_{\Delta x} U(x) = \mathbb{E}[x] + \lambda \mathbb{V}[x] $$

where:

- $\Delta x$ = vector of trade sizes per interval
- $\lambda$ = risk aversion parameter (urgency)
- $\mathbb{E}[x]$ = expected total cost (sum of permanent + temporary impact)
- $\mathbb{V}[x]$ = dollarized variance of cost (timing risk)

**This is a decoupled formulation**: the expected cost and variance terms are computed independently and combined linearly through $\lambda$, avoiding a full stochastic control PDE solve.

#### 1.2 Total Cost Breakdown

**Expected Cost** $\mathbb{E}[x]$ is decomposed into three components:

$$ \mathbb{E}[x] = \underbrace{\sum_{i=1}^{N} \tau_i \cdot \gamma \cdot v_i}_{\text{Permanent Impact}} + \underbrace{\sum_{i=1}^{N} \tau_i \cdot \eta \cdot v_i}_{\text{Temporary Impact}} + \underbrace{\sum_{i=1}^{N} \tau_i \cdot (p_i - P_{\text{dec}})}_{\text{Delay/Drift Cost}} $$

where:

- $N$ = number of discrete trading intervals ($N=60$ fixed)
- $\tau_i$ = duration of interval $i$ ($\tau_i = T / N$)
- $v_i$ = trading velocity in interval $i$ (shares per unit time)
- $\gamma$ = permanent impact coefficient (information leakage)
- $\eta$ = temporary impact coefficient (liquidity premium)
- $p_i$ = market price at interval $i$
- $P_{\text{dec}}$ = decision price (benchmark)

**Permanent Impact** ($\gamma v_i$): Shifts the equilibrium price — does **not** decay. Represents information content revealed by the trade.

**Temporary Impact** ($\eta v_i$): A concession to cross the spread and access liquidity — **fully decays** after the trade interval. Represents the microstructure cost.

**Delay/Drift Cost**: The opportunity cost (gain or loss) from price movement between the decision time and each execution slice.

**Variance of Cost** $\mathbb{V}[x]$:

$$ \mathbb{V}[x] = \sigma^2 \sum_{i=1}^{N} \tau_i \cdot x_i^2 $$

where $\sigma$ is the intra-day volatility and $x_i$ is the remaining inventory at interval $i$. This term captures **timing risk** — the uncertainty from adverse price moves during the execution horizon.

#### 1.3 Optimal Trajectory (Closed-Form)

The optimal inventory trajectory follows a hyperbolic decay:

$$ x(t) = X \cdot \frac{\sinh(k(T - t))}{\sinh(kT)} $$

where:

- $X$ = total order volume
- $T$ = execution horizon
- $k = \sqrt{\lambda \sigma^2 / \eta}$ = urgency-scaled decay factor

The optimal trade rate (shares per interval) is:

$$ v^*(t) = \frac{dx}{dt} = X \cdot k \cdot \frac{\cosh(k(T - t))}{\sinh(kT)} $$

When $k \to 0$ (risk-neutral, $\lambda = 0$): $x(t) \to X \cdot (1 - t/T)$ — linear VWAP-like slicing.

When $k \to \infty$ (extremely risk-averse): $x(t) \to X \cdot \mathbb{1}_{t=0}$ — immediate execution (all-at-once).

---

### 2. What Data It Needs (Input Parameters)

#### 2.1 Market Microstructure Layer

| Parameter | Symbol | Domain | Description |
|-----------|--------|--------|-------------|
| Volatility | $\sigma$ | $[0.005, 0.050]$ | Intra-day price variance per unit time; higher $\sigma$ increases timing risk ($\mathbb{V}[x]$) |
| Benchmark / Decision Price | $P_{\text{dec}}$ | $[10, 500]$ | Fair market price at strategy initialization; anchor for all bps calculations |
| Temporary Impact Coefficient | $\eta$ | $[0.01, 0.50]$ | Liquidity premium per unit trade rate; rescales temporary impact |
| Permanent Impact Coefficient | $\gamma$ | $[1\text{e-}6, 1\text{e-}4]$ | Information leakage per unit trade rate; rescales permanent impact |

#### 2.2 Strategic Control Parameters

| Parameter | Symbol | Domain | Description |
|-----------|--------|--------|-------------|
| Total Order Volume | $X$ | $[1K, 100K]$ | Absolute block size to execute; larger blocks increase impact penalties |
| Execution Horizon | $T$ | $[5, 480]$ min | Total time allocated to complete the block order |
| Urgency | $\lambda$ | $[0, 1]$ | Risk aversion intensity — $\lambda = 0$ is risk-neutral passive slicing; $\lambda = 1$ is highly risk-averse rapid liquidation |

These are **static pre-trade inputs**, not live data feeds. The model computes a deterministic optimal trajectory in closed form, then overlays a stochastic price path to generate realistic fill-node dispersion.

---

### 3. What It Shows After Execution (Detailed Output)

#### 3.1 Total Shortfall (bps)

$$ \text{IS}_{\text{bps}} = \frac{\text{Total Shortfall Cost}}{X \cdot P_{\text{dec}}} \times 10{,}000 $$

Displayed as a large-format headline metric with color coding:
- Green ($< 5$ bps) — efficient execution
- Amber ($5-20$ bps) — moderate friction
- Red ($> 20$ bps) — high implementation penalty

#### 3.2 Cost Attribution Matrix (Impact vs. Drift)

| Component | Formula | Interpretation |
|-----------|---------|----------------|
| Permanent Impact | $\sum \tau_i \gamma v_i$ | Structural cost from shifting equilibrium mid-price |
| Temporary Impact | $\sum \tau_i \eta v_i$ | Liquidity premium to clear order book depth |
| Timing Risk | $\sigma^2 \sum \tau_i x_i^2$ | Dollarized variance — adverse drift exposure |
| Urgency Factor | $k = \sqrt{\lambda \sigma^2 / \eta}$ | Composite metric; higher $k$ = more front-loaded execution |

Each component is displayed as a separate row in the **Decomposed Friction Metrics** card, with individual dollar values.

#### 3.3 Optimal Trajectory Schedule (Share Count Vector)

An execution table showing 10-11 sampled intervals:

| Time (min) | Shares ($n_i^*$) | Remaining | Fill Price | Deviation (bps) |
|------------|------------------|-----------|------------|-----------------|
| $t=0$ | 1,200 | 8,800 | \$100.05 | +0.05 |
| $t=6$ | 1,150 | 7,650 | \$100.12 | +0.12 |
| ... | ... | ... | ... | ... |

The schedule shows the **concave (urgent) vs. linear (passive)** decay shape. Fill prices deviate from $P_{\text{dec}}$ due to simulated volatility and impact.

---

### 4. The Live Output Animation (Right Panel)

**Visualization:** **Intraday Benchmark Tracking & Cost Overlay Plot**

The right panel presents a **four-layer animated view** of the execution lifecycle:

1. **Price Deviation & Fill Quality** (upper, 260px): A dual-axis composed chart:
   - **Left Y-axis**: Remaining inventory (shares) — plotted as a filled area under a yellow curve showing decay from $X \to 0$
   - **Right Y-axis**: Mid-price evolution — plotted as a solid cyan line
   - **Reference line**: The decision price $P_{\text{dec}}$ (dashed amber horizontal)
   - **Scatter nodes**: Fill executions, colored green (below $P_{\text{dec}}$ — favorable) or red (above $P_{\text{dec}}$ — unfavorable). Node size scales with trade size

2. **Cumulative Execution Progress** (middle, 100px): Area chart showing percentage of total order filled over time, rising from 0% to 100%.

3. **Trading Velocity Profile** (lower, 100px): Area chart showing $n_i^*$ (shares per interval) over time. Urgent schedules show a tall front-loaded spike; passive schedules show a flat plateau.

4. **Legend strip**: Color and pattern key for all chart elements.

#### Interaction Physics

- **Increasing Urgency ($\lambda$):**
  The decay factor $k$ increases. The hyperbolic inventory curve bends **more steeply convex** — the trader liquidates most of the position in the first few intervals. Fill nodes cluster at $t \in [0, T/3]$, appearing as dense green/red scatter near the left edge. Bars in the velocity profile grow tall at early intervals but near-zero at later ones. The temporary impact cost increases (more aggressive fills), while timing risk decreases (inventory is unwound quickly). The Total Shortfall may increase in dollar terms but the variance band narrows.

- **Extending the Horizon ($T$):**
  The trajectory stretches horizontally. Fill nodes spread evenly across the time axis. The velocity profile flattens — each interval trades a smaller fraction of $X$. The mid-price line has more time to meander, making the **vertical spread between fill prices and $P_{\text{dec}}$** wider on individual fills but the temporary impact is lower. This graphically illustrates the core Almgren-Chriss trade-off: **narrower impact spread ↔ wider timing risk band**.

- **Decreasing Urgency ($\lambda \to 0$):**
  The curve approaches a **straight diagonal line** — the linear VWAP schedule. Fill nodes are uniformly distributed. The cost attribution shifts from impact-dominated to timing-risk-dominated. The engine may flag this as a "lethargic" schedule.

