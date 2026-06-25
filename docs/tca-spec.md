# Transaction Cost Analysis (TCA) Engine — Technical Specification

> **Domain:** Market Microstructure & Algorithmic Execution
> **Engine:** Multi-Benchmark Post-Trade TCA with Pre-Trade Impact Estimation
> **Version:** 1.0.0

---

## 📊 1. The Mathematical Core

The Transaction Cost Analysis (TCA) model aggregates, decomposes, and benchmarks multi-venue execution data to evaluate absolute and relative alpha leakage. It decouples execution efficiency from macro market trends by normalizing fill-level outcomes against standard market-avg benchmarks.

### Step A: The Multi-Benchmark Cost Equations

The evaluation engine processes child-order fill arrays to calculate the absolute performance delta against a configurable benchmark (VWAP, TWAP, or Arrival Price).

**Volume-Weighted Average Execution Price:**

$$\bar{P} = \frac{\sum_{i=1}^{N} q_i p_i}{\sum_{i=1}^{N} q_i}$$

**Benchmark-Relative Cost (basis points):**

$$C_{\text{Benchmark}} = \text{Side} \times \left( \frac{\bar{P} - P_{\text{Benchmark}}}{P_{\text{Benchmark}}} \right) \times 10,000$$

**Benchmark Definitions:**

| Benchmark | Formula | Interpretation |
|-----------|---------|----------------|
| **VWAP** | $P_{\text{VWAP}} = \frac{\sum_{k} V_k P_k}{\sum_{k} V_k}$ | Volume-weighted market-avg price over the execution window |
| **TWAP** | $P_{\text{TWAP}} = \frac{1}{M}\sum_{m=1}^{M} P_m$ | Time-weighted market-avg price (equal weight per interval) |
| **Arrival** | $P_{\text{Arrival}} = P_0$ | Market price at the moment the parent order was released |

Where:

| Symbol | Definition |
|--------|------------|
| $\bar{P}$ | Volume-weighted average execution price of the parent order |
| $q_i, p_i$ | Quantity and price of individual transactional child fills |
| $\text{Side}$ | Vector directional scalar: $+1$ for Buy, $-1$ for Sell |
| $P_{\text{Benchmark}}$ | Reference price from the selected benchmark method |

### Step B: Pre-Trade Multi-Factor Risk & Cost Estimation

The pre-trade engine projects expected market impact using an empirically calibrated power-law model before any fill data is collected:

$$I_{\text{Expected}} = \alpha \cdot \sigma_{\text{Daily}} \cdot \left( \frac{X}{\text{ADV}} \right)^\beta + \frac{\text{Spread}_0}{2}$$

**Coefficient Buckets by Risk Peer Group:**

| Bucket | $\alpha$ | $\beta$ | Spread$_0$ (bps) | Typical ADV |
|--------|----------|----------|-------------------|-------------|
| **Large Cap** | $0.12$ | $0.45$ | $3.0$ | $> 10M$ |
| **Mid Cap** | $0.25$ | $0.55$ | $8.0$ | $1M - 10M$ |
| **Small Cap** | $0.45$ | $0.65$ | $20.0$ | $100K - 1M$ |
| **Illiquid** | $0.75$ | $0.78$ | $50.0$ | $< 100K$ |

Where:

| Symbol | Domain | Definition |
|--------|--------|------------|
| $\sigma_{\text{Daily}}$ | $[0.005, 0.050]$ | Historical daily price volatility |
| $X$ | $[10K, 5M]$ | Parent order block size (shares) |
| ADV | $[500K, 50M]$ | Average daily volume (liquidity depth) |
| $\text{Spread}_0$ | $[0.5, 50]$ bps | Representative bid-ask spread |
| $\alpha, \beta$ | Calibrated | Microstructure power-law coefficients |

### Step C: Execution Quality Metrics

**Total Alpha Leakage (dollarized):**

$$A_{\$} = \frac{C_{\text{Benchmark}}}{10,000} \cdot P_{\text{Benchmark}} \cdot \sum_{i=1}^{N} q_i$$

**Value Added** — The differential between achieved execution and a purely passive VWAP-hugging strategy:

$$V_{\text{Added}} = C_{\text{Benchmark}} - C_{\text{Passive}}$$

### Step D: Cost Attribution Decomposition

The engine splits the total cost into two orthogonal components:

**Market Timing Cost (Drift):**

$$C_{\text{Timing}} = \text{Side} \times \left( \frac{P_T - P_0}{P_0} \right) \times 10,000 \times \frac{Q_{\text{Filled}}}{\text{Total Market Vol}}$$

Captures the cost from macro asset trends shifting the mid-price during the execution window — **unavoidable** market movement.

**Liquidity Premium (Impact):**

$$C_{\text{Liquidity}} = C_{\text{Benchmark}} - C_{\text{Timing}}$$

The residual — explicitly paid premium due to aggressive venue routing or crossing wide bid-ask spreads — **self-inflicted** friction.

### Step E: Micro-Venue & Toxic Flow Metrics

**Adverse Selection Layer:**

$$\text{AdverseSelection} = \frac{1}{|F|}\sum_{f \in F_{\text{adverse}}} \text{Side} \times (P_{t+5} - P_t)$$

Measures the price movement in the 5 ticks following each fill. Positive values indicate fills where the market moved against the taker post-execution — a signature of toxic order flow or information leakage.

**Outlier Identification (2-$\sigma$ Threshold):**

$$z_f = \frac{|C_f - \bar{C}|}{\sigma_C}, \quad \text{Outlier if } z_f > 2$$

Each fill exceeding a 2-standard-deviation deviation from the mean fill cost is flagged. High outlier concentration ($>20\%$) triggers an execution quality warning.

---

## ⚙️ 2. What Data It Needs (The Input Parameters)

To process a comprehensive trade analytics loop, the engine combines historical transactional states with structural market metrics.

### A. The Market Context & Tape Layer

| Parameter | Symbol | Domain | Description |
|-----------|--------|--------|-------------|
| **Consolidated Market Tape** | $\{P_k, V_k\}_{k=1}^{M}$ | Time-series | Full chronological time-and-sales log during the active order lifecycle |
| **Historical Volatility** | $\sigma_{\text{Daily}}$ | $[0.005, 0.050]$ | Rolling 20-day historical asset price variance |
| **Average Daily Volume** | ADV | $[500K, 50M]$ | Rolling mean liquidity depth for calibrating the impact curve |
| **Representative Spread** | Spread$_0$ | $[0.5, 50]$ bps | NBBO bid-ask spread for the target venue |

### B. The Strategic Control Parameters (Left Panel Sliders)

| Parameter | Symbol | Domain | Default | Description |
|-----------|--------|--------|---------|-------------|
| **Benchmark Type** | — | `'VWAP' \| 'TWAP' \| 'Arrival'` | `'VWAP'` | The baseline target metric for execution efficiency measurement |
| **Order Size** | $X$ | $[10K, 5M]$ | $250K$ | Parent order block size in shares |
| **Participation Rate Cap** | $p_{\text{Rate}}$ | $[1\%, 50\%]$ | $15\%$ | Max % of interval market volume the algo may consume |
| **Side** | — | `BUY \| SELL` | `BUY` | Directional orientation of the parent order |
| **Daily Volatility** | $\sigma$ | $[0.005, 0.050]$ | $0.015$ | Baseline price variance for impact calibration |
| **Avg Daily Volume** | ADV | $[500K, 50M]$ | $5M$ | Target asset liquidity depth |
| **Bid-Ask Spread** | Spread | $[0.5, 50]$ bps | $5.0$ | Representative liquidity cost |
| **Peer Risk Bucket** | — | `Large \| Mid \| Small \| Illiquid` | `Large Cap` | Normalized liquidity profile for impact coefficients |

---

## 📈 3. What It Shows After Execution (The Detailed Output)

Once the engine processes the execution log against the consolidated tape, it maps operational performance across four analytical panels.

### A) Normalized Slippage Scoreboards

**Total Alpha Leakage** — The headline metric displayed in large-format type:

$$C_{\text{Benchmark}} \text{ (bps)} \quad \text{and} \quad A_{\$} \text{ (USD)}$$

Color-coded severity bands:
- **Green** ($< 10$ bps): Efficient execution — minimal alpha leakage
- **Amber** ($10-25$ bps): Moderate leakage — review routing / timing
- **Red** ($> 25$ bps): Severe degradation — high impact or adverse drift

**Value Added / Missed** — Differential vs. passive VWAP-hugging benchmark, rendered in green (positive) or rose (negative).

### B) Cost Attribution Matrix

| Component | Classification | Interpretation |
|-----------|----------------|----------------|
| **Market Timing Cost (Drift)** | Macro / Unavoidable | Price trend during window — the trader did not cause this |
| **Liquidity Premium (Impact)** | Self-Inflicted | Premium paid for urgency and aggressive routing |
| **Pre-Trade Expected Impact** | Projection | Ex-ante impact estimate from power-law model |

Displayed as a 3-row table with per-component bps values, allowing the trader to isolate whether execution leakage came from macro conditions or suboptimal routing.

### C) Micro-Venue & Toxic Flow Profile

| Metric | Calculation | Alert Threshold |
|--------|------------|-----------------|
| **Adverse Selection** | Mean post-fill 5-tick adverse move | $> 0.01$ price units |
| **Outlier Fills** | % of fills beyond 2-$\sigma$ cost threshold | $> 20\%$ |
| **Execution Sentinel** | Composite quality flag | Outlier $> 20\%$ OR $|C_{\text{BM}}| > 25$ bps |

When the sentinel is triggered, the engine displays a blinking red warning banner:
```
[ WARNING // EXECUTION QUALITY DEGRADED // HIGH OUTLIER CONCENTRATION // REVIEW ROUTING ]
```

### D) Fill Distribution Summary

A venue-share breakdown showing allocation percentage across routing destinations (NYSE, NASDAQ, ARCA, DARK_POOL, BATS, EDGX), providing transparency into liquidity sourcing patterns and potential information leakage vectors.

---

## 🎨 4. The Live Output Animation (Right Panel)

The visualization suite provides an interactive, high-frame-rate rendering of the execution lifecycle with two stacked chart components.

### The Visual Framework — Intraday Benchmark Tracking & Cost Overlay

**Primary Chart (280px):** A multi-series composed chart showing three trajectories:

1. **Market Price** (White solid line): The continuous asset price path from the consolidated tape. Fills gradually with a gradient area fill underneath.

2. **Benchmark Accumulation** (Violet dashed line, `strokeDasharray="6 3"`): The progressive value of the selected benchmark computed over the cumulative window:
   - **VWAP mode**: An irregular, volume-sensitive curve reflecting uneven market participation — bends sharply during high-volume intervals
   - **TWAP mode**: A smooth linear diagonal — each time interval weighted equally
   - **Arrival mode**: A constant horizontal line at $P_0$

3. **Cumulative Execution Price** (Emerald green stepped line, `type="stepAfter"`): The parent order's progressive volume-weighted average price. Each child fill causes a discrete step. The vertical gap between this line and the benchmark line is the **visual representation of total alpha leakage**.

### Lower Sub-Chart — Fill Execution Histogram (160px)

A stacked bar chart where each bar represents a time bucket showing child-fill execution sizes, color-coded by venue:

| Venue | Color |
|-------|-------|
| **NYSE** | `#3b82f6` (Blue) |
| **NASDAQ** | `#10b981` (Green) |
| **ARCA** | `#f59e0b` (Amber) |
| **DARK_POOL** | `#8b5cf6` (Purple) |
| **BATS** | `#ef4444` (Red) |
| **EDGX** | `#00f0ff` (Cyan) |

### The Interaction Physics

Modifying control parameters triggers deterministic recomputation via `useMemo`, re-slicing execution buckets and recalculating all dependent metrics in real time:

- **Altering the Benchmark (e.g., VWAP → TWAP):**
  The violet benchmark curve snaps from an irregular volume-sensitive path into a smooth linear diagonal. The delta field between the green execution line and the new benchmark line morphs dynamically — the measured alpha leakage value and attribution components update simultaneously.

- **Lowering the Participation Rate Cap ($p_{\text{Rate}}$):**
  The target execution slices shrink. The green cumulative price steps **flatten**, approaching the white market mid-price line to illustrate lower temporary impact. However, the execution horizon stretches — fewer shares captured per interval means the order may not complete within the window.

- **Increasing Volatility ($\sigma$):**
  The white market price path expands its variance envelope — wider oscillations appear. The benchmark line (particularly TWAP) becomes a smoother linear contrast against choppy market dynamics. The timing cost attribution grows relative to liquidity cost, illustrating the decoupling of execution efficiency from macro noise.

- **Switching Risk Bucket (Large Cap → Illiquid):**
  The expected impact coefficient $\alpha$ jumps from $0.12 \to 0.75$, inflating the pre-trade impact projection. The spread term triples. Fill prices show wider deviations from the mid-price, and the outlier percentage typically rises as the engine encounters simulated thin liquidity conditions.

- **Side Toggle (BUY → SELL):**
  The directional sign flips all cost calculations. Fill prices invert relative to the benchmark — previously favorable below-benchmark fills become unfavorable. The cost attribution signs reverse while magnitude remains symmetric.

---

## 🔄 Engine Architecture & Data Flow

```
┌─────────────────────────────────────────────────────────────────────┐
│                     TCA ENGINE DATA FLOW                            │
├─────────────────────────────────────────────────────────────────────┤
│                                                                     │
│  ┌──────────────┐     ┌──────────────────┐     ┌───────────────┐   │
│  │  PARAMETER   │────▶│   MARKET TAPE    │────▶│  FILL GENER-  │   │
│  │  CONTROLS    │     │   GENERATOR      │     │  ATION LOOP   │   │
│  └──────────────┘     └──────────────────┘     └───────┬───────┘   │
│         │                                               │          │
│         │  ┌─────────────────────────────────────────────┘          │
│         │  ▼                                                     │
│         │  ┌──────────────────────────────────────────────────┐   │
│         └─▶│           TCA COMPUTATION ENGINE                 │   │
│            │  • VWAP/TWAP/Arrival benchmark calculation       │   │
│            │  • Power-law impact estimation (α,β,σ,ADV)      │   │
│            │  • Cost attribution decomposition (Timing vs Liq)│   │
│            │  • Adverse selection & outlier detection         │   │
│            │  • Venue allocation tracking                    │   │
│            └──────────────────┬───────────────────────────────┘   │
│                               │                                   │
│                               ▼                                   │
│            ┌──────────────────────────────────────────────────┐   │
│            │           OUTPUT MATRIX                          │   │
│            │  ┌──────────┬───────────────┬────────────────┐   │   │
│            │  │ Slippage │ Cost Attri-   │ Venue & Toxic  │   │   │
│            │  │ Score-   │ bution Matrix │ Flow Profile   │   │   │
│            │  │ boards   │               │                │   │   │
│            │  └──────────┴───────────────┴────────────────┘   │   │
│            └──────────────────────────────────────────────────┘   │
│                               │                                   │
│                               ▼                                   │
│            ┌──────────────────────────────────────────────────┐   │
│            │        VISUALIZATION LAYER                       │   │
│            │  • Benchmark Tracking Overlay (Recharts)        │   │
│            │  • Fill Histogram by Venue (Stacked Bar)        │   │
│            │  • Execution Sentinel Banner                    │   │
│            └──────────────────────────────────────────────────┘   │
│                                                                     │
└─────────────────────────────────────────────────────────────────────┘
```

### Computation Timing

The full pipeline executes synchronously in under $1$ms for $78$ simulation steps with typical fill counts of $50-77$ child orders. Engine latency is displayed in the top-right status bar.

### Seeded Reproducibility

All stochastic components use a deterministic `seededRandom` (LCG: $s_{n+1} = (s_n \times 9301 + 49297) \bmod 233280$) with a fixed seed of $42$. This ensures identical inputs always produce identical outputs — critical for A/B comparison of parameter configurations.
