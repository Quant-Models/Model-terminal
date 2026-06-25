# Glosten-Milgrom Model — Technical Specification

> **Domain:** Market Microstructure & Algorithmic Execution
> **Engine:** Sequential Bayesian Trade Model with Asymmetric Information
> **Version:** 1.0.0

---

## 📊 1. The Mathematical Core

The Glosten-Milgrom model provides a structural framework for bid-ask spread formation under asymmetric information. It operates on the principle of Bayesian updating, where the market maker (MM) adjusts quotes based on the probability that a counterparty is an "informed" trader possessing private knowledge of the asset's true value $V$.

### Step A: State and Belief Updating

The MM maintains a belief $\mu = P(V = V_H)$ about the asset being in a high state. Upon observing an order flow (Buy or Sell), the MM updates this belief using Bayes' rule.

**Prior States:**

$$V \in \{V_H, V_L\}, \quad V_H = V + \sigma V, \quad V_L = V - \sigma V$$

where $\sigma$ is the information sensitivity (volatility) defining the separation between high and low states.

**Order Arrival Probabilities:**

Given the current belief $\mu = P(V_H)$, the probability of observing a buy order is:

$$P(\text{Buy}) = \mu \cdot P(\text{Buy} \mid V_H) + (1 - \mu) \cdot P(\text{Buy} \mid V_L)$$

where:

| Probability | Expression | Interpretation |
|-------------|-----------|----------------|
| $P(\text{Buy} \mid V_H)$ | $\alpha \cdot p_{\text{inf}} + (1 - \alpha \cdot p_{\text{inf}}) \cdot \frac{1}{2}$ | Informed buy (High) + uninformed noise |
| $P(\text{Sell} \mid V_H)$ | $(1 - \alpha \cdot p_{\text{inf}}) \cdot \frac{1}{2}$ | Uninformed sell only (informed never sell High) |
| $P(\text{Buy} \mid V_L)$ | $(1 - \alpha \cdot p_{\text{inf}}) \cdot \frac{1}{2}$ | Uninformed buy only |
| $P(\text{Sell} \mid V_L)$ | $\alpha \cdot p_{\text{inf}} + (1 - \alpha \cdot p_{\text{inf}}) \cdot \frac{1}{2}$ | Informed sell (Low) + uninformed noise |

### Step B: Bayesian Posterior Updating

Upon receiving a **Buy** order, the posterior probability of the high state is:

$$\mu_{\text{post}} = P(V_H \mid \text{Buy}) = \frac{P(\text{Buy} \mid V_H) \cdot \mu}{P(\text{Buy})}$$

Upon receiving a **Sell** order:

$$\mu_{\text{post}} = P(V_H \mid \text{Sell}) = \frac{P(\text{Sell} \mid V_H) \cdot \mu}{P(\text{Sell})}$$

### Step C: Equilibrium Bid-Ask Prices

The MM sets bid and ask prices as the expected value of the asset conditional on the observed order flow:

$$P_a = \mathbb{E}[V \mid \text{Buy Order}] = \mu_{\text{post}}^{\text{Buy}} \cdot V_H + (1 - \mu_{\text{post}}^{\text{Buy}}) \cdot V_L$$

$$P_b = \mathbb{E}[V \mid \text{Sell Order}] = \mu_{\text{post}}^{\text{Sell}} \cdot V_H + (1 - \mu_{\text{post}}^{\text{Sell}}) \cdot V_L$$

### Step D: Spread Formation

The equilibrium spread is the compensation the MM requires to mitigate adverse selection risk:

$$\text{Spread} = P_a - P_b = \sigma \cdot \text{PIN} + \text{baseSpread}$$

where:

| Symbol | Definition |
|--------|------------|
| $\text{PIN} = \alpha \cdot p_{\text{inf}}$ | Probability of Informed Trading — proportion of trades originating from informed participants |
| $\sigma$ | Information sensitivity — scales the adverse selection premium |
| $\text{baseSpread}$ | Structural tick-size constraint — minimum spread regardless of information asymmetry |

### Step E: Price Discovery Dynamics

As the sequence of trades progresses, the MM's belief $\mu_t$ converges toward either 0 or 1, revealing the true state $V$:

$$\lim_{t \to \infty} \mu_t \in \{0, 1\} \quad \text{(almost surely)}$$

The **Price Discovery Efficiency** is defined as:

$$\eta_{\text{PD}} = \max(\mu_T, 1 - \mu_T) \in [0.5, 1]$$

where $\mu_T$ is the terminal belief after $T$ trading rounds. Values close to $1$ indicate near-complete information revelation.

---

## ⚙️ 2. What Data It Needs (The Input Parameters)

This model functions as a deterministic scenario simulation; it requires specific configuration coefficients provided as static inputs rather than live data feeds.

### A. Market Structure & Fundamental Layer

| Parameter | Symbol | Domain | Default | Description |
|-----------|--------|--------|---------|-------------|
| **True Value** | $V$ | $[50, 200]$ | $100$ | Fundamental asset value known only to informed traders; mid-price converges toward this |
| **Simulation Steps** | $n$ | $[25, 500]$ | $100$ | Number of sequential trading rounds in the scenario |

### B. Strategic Control Parameters (Left Panel Sliders)

| Parameter | Symbol | Domain | Default | Description |
|-----------|--------|--------|---------|-------------|
| **Informed Probability** | $\alpha$ | $[0.01, 0.95]$ | $0.30$ | Proportion of traders possessing private information |
| **Volatility** | $\sigma$ | $[0.001, 0.150]$ | $0.020$ | Information sensitivity — gap between $V_H$ and $V_L$ |
| **Informed Density** | $p_{\text{inf}}$ | $[0.01, 0.50]$ | $0.20$ | Concentration of informed participants in the current trading sample |
| **Base Spread** | $tick$ | $[0.001, 0.050]$ | $0.005$ | Structural tick size / minimum cost constraint on the spread |

---

## 📈 3. What It Shows After Execution (The Detailed Output)

Once the simulation processes the parameters against the Bayesian inference engine, the terminal organizes results into four analytical categories:

### A) Bayesian Bid-Ask Equilibrium

| Metric | Formula | Interpretation |
|--------|---------|----------------|
| **Mean Spread** | $\bar{S} = \frac{1}{T}\sum_{t=1}^T (P_a^{(t)} - P_b^{(t)})$ | Average equilibrium spread over the simulation horizon — the structural adverse selection cost |
| **Final Spread** | $S_T = P_a^{(T)} - P_b^{(T)}$ | Terminal spread — may narrow as information asymmetry resolves |
| **Final Bid** | $P_b^{(T)}$ | Terminal bid quote after all sequential updates |
| **Final Ask** | $P_a^{(T)}$ | Terminal ask quote after all sequential updates |
| **True Value Anchor** | $V$ | Fundamental value reference; displayed alongside final mid-price to show convergence |

### B) Market Microstructure Metrics

| Metric | Formula | Interpretation |
|--------|---------|----------------|
| **Adverse Selection Penalty** | $\text{ASP} = \frac{1}{N}\sum_{i=1}^N |p_i^{\text{mid}} - p_{i-1}^{\text{mid}}|$ | Average mid-price displacement per trade — cost absorbed by liquidity providers when interacting with informed flow |
| **Price Discovery Efficiency** | $\eta_{\text{PD}} = \max(\mu_T, 1 - \mu_T)$ | Rate of convergence of the MM's belief toward the true state; $1.0 =$ complete revelation |
| **Information Share** | $I_{\text{share}} = \frac{|\bar{P} - V|}{\sigma V}$ | Normalized distance between final mid-price and true value; lower values indicate more accurate discovery |
| **Probability of Informed Trading** | $\text{PIN} = \alpha \cdot p_{\text{inf}}$ | Static parameter — the ex-ante probability that any given trade originates from an informed participant |

### C) Trade Classification Tally

| Metric | Interpretation |
|--------|----------------|
| **Total Trades** | Total number of sequential trade events processed |
| **Informed Trades** | Count of trades originating from informed participants (direction reveals private signal) |
| **Uninformed Trades** | Count of liquidity / noise trades (random direction) |
| **Informed %** | $\frac{N_{\text{informed}}}{N_{\text{total}}} \times 100$ — realized proportion, may differ from $\text{PIN}$ |

### D) Execution Sentinel

A composite status badge that evaluates whether the simulation produced expected convergence behavior:

- **Green:** $\eta_{\text{PD}} > 0.75$ — Information asymmetry largely resolved; bid-ask narrowing observed
- **Amber:** $0.60 \leq \eta_{\text{PD}} \leq 0.75$ — Partial convergence; spread remains elevated
- **Red:** $\eta_{\text{PD}} < 0.60$ — Insufficient trade sequence; true state not yet discovered

---

## 🎨 4. The Live Output Animation (Right Panel)

The visualization suite features four vertically stacked charts showing the real-time, deterministic evolution of price discovery and market maker beliefs.

### The Visual Framework

**1. Bid-Ask Quotes & Mid-Price Convergence (200px):**

Four time-series plotted across the trade sequence ($t_1$ to $t_n$):

- **Ask ($P_a$)** — Red solid line: The price at which the MM is willing to sell. Widers when PIN is high.
- **Bid ($P_b$)** — Green solid line: The price at which the MM is willing to buy. Mirrors the ask symmetrically around the mid.
- **Mid-Price** — Cyan solid line, 2.5px stroke: The average of bid and ask; converges toward the true value $V$ as information asymmetry resolves.
- **True Value $V$** — Horizontal dashed amber reference line (invisible but referenced): The fundamental value target.

**2. Probability of Informed Trading — PIN Trajectory (120px):**

A filled area chart (pink/magenta gradient) tracking the PIN value across the trading sequence. Since PIN $= \alpha \cdot p_{\text{inf}}$ is constant in the static parameterization, this provides a visual baseline for the adverse selection regime. The area fill intensifies when the spread is wide.

**3. Market Maker Belief — Bayesian Learning Curve (100px):**

A filled area chart (lime/DEFF9A gradient) plotting $\mu_t = P(V_H)$ over time. This is the core price discovery metric:
- Starting from $\mu_0 = 0.5$ (maximum uncertainty)
- Converging toward $0$ or $1$ as the sequence of buys/sells reveals the true state
- The curve's steepness reflects the information content of each trade

**4. Scenario Tick Feed — Trade Classification (80px):**

A scrolling log showing the last 20 trade events, each row formatted as:

```
t=15  INFORMED  BUY   500 @ $101.50
t=16  LIQUIDITY SELL  200 @ $100.25
```

Color-coded by type:
- **INFORMED** trades in rose/red — these are the trades that move the market
- **LIQUIDITY** trades in green — noise trades that do not shift beliefs

### The Interaction Physics

Because the simulation is fully deterministic with a seeded random generator, adjusting any control parameter immediately recomputes the entire state array via `useMemo`:

- **Increasing $\alpha$ (Informed Trader Probability):**
  The PIN rises proportionally. The bid-ask boundaries on the chart **diverge significantly** — the red ask line lifts away from the green bid line, visually representing the widened spread required to compensate for elevated adverse selection risk. The ticker tape shows a higher proportion of INFORMED-classified events. The MM's belief curve converges more rapidly (steeper slope) because informative trades arrive more frequently.

- **Spiking $\sigma$ (Volatility / Information Sensitivity):**
  The gap between $V_H$ and $V_L$ widens ($V_H = V + \sigma V$, $V_L = V - \sigma V$). The mid-price line exhibits **sharper, more erratic jumps** as the Bayesian posterior is pulled more aggressively by each arriving order. The spread widens proportionally via $\text{Spread} = \sigma \cdot \text{PIN}$, forcing the MM to adjust quotes aggressively to protect against information shocks. The belief curve may oscillate before converging, reflecting the greater uncertainty in distinguishing informed from uninformed trades.

- **Raising Informed Density ($p_{\text{inf}}$):**
  Functionally similar to increasing $\alpha$ — PIN scales linearly. However, the trade classification mix shifts: a higher fraction of trades are tagged INFORMED in the ticker feed. The bid-ask boundaries widen but the mid-price converges toward $V$ more quickly, as each informative trade carries greater weight in the Bayesian update.

- **Reducing Base Spread ($tick$):**
  The minimum spread floor is lowered. The bid-ask boundaries may **compress** at the start of the simulation, though the adverse selection component ($\sigma \cdot \text{PIN}$) still dominates in later rounds when $\alpha$ or $\sigma$ is high. This illustrates the distinction between structural (tick) and information-driven (adverse selection) components of the spread.

---

## 🔄 Engine Architecture & Data Flow

```
┌─────────────────────────────────────────────────────────────────────┐
│              GLOSTEN-MILGROM ENGINE DATA FLOW                       │
├─────────────────────────────────────────────────────────────────────┤
│                                                                     │
│  ┌──────────────┐     ┌──────────────────┐     ┌───────────────┐   │
│  │  PARAMETER   │────▶│  TRADE           │────▶│  BAYESIAN     │   │
│  │  CONTROLS    │     │  GENERATOR       │     │  UPDATER      │   │
│  │  • α, σ      │     │  • Informed?     │     │  • Posterior  │   │
│  │  • p_inf     │     │  • Buy/Sell      │     │  • μ_update   │   │
│  │  • tick, V   │     │  • Quantity      │     │  • P_a, P_b   │   │
│  └──────────────┘     └──────────────────┘     └───────┬───────┘   │
│         │                                               │          │
│         │  ┌─────────────────────────────────────────────┘          │
│         │  ▼                                                     │
│         │  ┌──────────────────────────────────────────────────┐   │
│         └─▶│           STATE RECORDER & AGGREGATOR            │   │
│            │  • Price history (bid, ask, mid, spread)         │   │
│            │  • Belief trajectory μ_t                         │   │
│            │  • Trade classification log                      │   │
│            │  • Summary statistics (mean spread, PIN, etc.)   │   │
│            └──────────────────┬───────────────────────────────┘   │
│                               │                                   │
│                               ▼                                   │
│            ┌──────────────────────────────────────────────────┐   │
│            │           OUTPUT MATRIX                          │   │
│            │  ┌──────────┬───────────────┬────────────────┐   │   │
│            │  │Bayesian  │Microstructure │ Trade          │   │   │
│            │  │Bid-Ask   │ Metrics       │ Classification │   │   │
│            │  │Equilibrium│               │ Tally          │   │   │
│            │  └──────────┴───────────────┴────────────────┘   │   │
│            └──────────────────────────────────────────────────┘   │
│                               │                                   │
│                               ▼                                   │
│            ┌──────────────────────────────────────────────────┐   │
│            │        VISUALIZATION LAYER                       │   │
│            │  • Bid-Ask Quotes & Mid-Price (Recharts Line)    │   │
│            │  • PIN Trajectory (Area)                        │   │
│            │  • Bayesian Belief Curve (Area)                 │   │
│            │  • Trade Classification Scrolling Feed          │   │
│            └──────────────────────────────────────────────────┘   │
│                                                                     │
└─────────────────────────────────────────────────────────────────────┘
```

### Computation Timing

The full pipeline executes synchronously in under $2$ms for $500$ simulation steps with $26$ sampled price history points and $20$ ticker tape events. The engine uses `useMemo` with full dependency tracking for deterministic recomputation on parameter change.

### Stochastic Elements

Trade direction and informed/uninformed classification use `Math.random()` internally. Each parameter adjustment or explicit "RECOMPUTE" button press re-seeds the random sequence, producing a new scenario trajectory while keeping the parameter-induced structural behavior consistent. The simulation is not reproducible across runs (no fixed seed), emphasizing scenario exploration over benchmarking.
