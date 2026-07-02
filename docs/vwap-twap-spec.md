# VWAP & TWAP Execution Models — Technical Specification

> **Domain:** Market Microstructure & Algorithmic Execution
> **Engine:** Deterministic Price Benchmark with Volume-Weighted and Time-Weighted Slicing
> **Version:** 1.0.0

---

## 📊 1. The Mathematical Core

VWAP and TWAP are execution benchmark strategies that slice a parent order into child orders over a horizon to track a reference price trajectory.

### Step A: TWAP — Time-Weighted Average Price

TWAP divides the total order $Q$ into $N$ equal slices over the horizon $T$:

$$v_i = \frac{Q}{N}, \quad \text{TWAP} = \frac{1}{N} \sum_{i=1}^{N} p_i$$

Each slice is scheduled at uniform time intervals $\Delta t = T / N$, independent of volume.

### Step B: VWAP — Volume-Weighted Average Price

VWAP conditions child order size on the predicted volume profile $V(t)$:

$$v_i = Q \cdot \frac{\hat{V}_i}{\sum_{j=1}^{N} \hat{V}_j}, \quad \text{VWAP} = \frac{\sum_{i=1}^{N} p_i v_i}{\sum_{i=1}^{N} v_i}$$

The volume profile $\hat{V}_i$ is typically estimated from historical intraday patterns (U-shaped curve).

### Step C: Implementation Slippage

The cost of execution is measured as deviation from the chosen benchmark:

$$\text{Slippage}_\text{VWAP} = \frac{P_{\text{exec}} - \text{VWAP}}{\text{VWAP}}, \quad \text{Slippage}_\text{TWAP} = \frac{P_{\text{exec}} - \text{TWAP}}{\text{TWAP}}$$

---

## ⚙️ 2. What Data It Needs (The Input Parameters)

| Parameter | Symbol | Default | Description |
|-----------|--------|---------|-------------|
| **Total Shares** | $Q$ | 10000 | Parent order size |
| **Price Level** | $p_0$ | 100 | Starting price anchor |
| **Volatility** | $\sigma$ | 0.02 | Intraday price std dev |
| **Horizon** | $T$ | 60 min | Total execution window |
| **Participation Rate** | $\pi$ | 10% | Target % of market volume |
| **Urgency** | $U$ | 0.5 | TWAP vs VWAP mode bias (0=TWAP, 1=VWAP) |

---

## 📈 3. What It Shows After Execution (The Detailed Output)

| Metric | Formula | Interpretation |
|--------|---------|----------------|
| **VWAP** | $\sum p_i v_i / \sum v_i$ | Volume-weighted benchmark price |
| **TWAP** | $\frac{1}{N} \sum p_i$ | Time-weighted benchmark price |
| **VWAP Slippage** | $(P_{\text{exec}} - \text{VWAP}) / \text{VWAP}$ | Execution cost vs volume schedule |
| **TWAP Slippage** | $(P_{\text{exec}} - \text{TWAP}) / \text{TWAP}$ | Execution cost vs time schedule |
| **Fill Rate** | $Q_{\text{filled}} / Q$ | Percentage of order completed |
| **Scheduled vs Actual** | $v_i^{\text{sched}} - v_i^{\text{fill}}$ Per-slice deviation from plan |

---

## 🎨 4. The Live Output Animation (Right Panel)

**1. Price Benchmark Trajectory (220px):** Two lines over time — VWAP cumulative (cyan) and TWAP (amber), with the actual fill price scatter overlaid as dots colored by slippage (green=below benchmark, red=above).

**2. Volume Profile & Fill Allocation (150px):** A dual bar chart — predicted volume histogram (grey outline) vs scheduled child-order sizes (solid cyan for VWAP mode, amber for TWAP mode).

**3. Cumulative Slippage P&L (120px):** An area chart tracking total slippage in basis points as fills accumulate. The area fill is green when tracking below benchmark, red when above.

**4. Slice Execution Feed (80px):** Scrolling log of each child order fill:
```
#12  t=18:00  BUY 300 @ $100.15  Sched=350  Slippage=+2.3bp
```
Benchmark badge shows current mode: `[VWAP]` or `[TWAP]`.

### The Interaction Physics
- **Raising Participation:** Slices grow proportionally; VWAP deviates from the historical volume profile if participation exceeds available liquidity.
- **Increasing Urgency:** The schedule shifts from volume-synced (VWAP) to uniform (TWAP). At $U=0$ the algorithm strictly follows time intervals; at $U=1$ it strictly follows the volume forecast.
- **Spiking Volatility:** The fill price scatter widens around the benchmark lines; slippage variance increases.

---

## 🔄 Engine Architecture & Data Flow

```
┌──────────────┐     ┌──────────────────┐     ┌───────────────┐
│  PARAMETER   │────▶│  SCHEDULER       │────▶│  EXECUTION    │
│  CONTROLS    │     │  • TWAP: uniform │     │  SIMULATOR    │
│  • Q, p₀, σ  │     │  • VWAP: volume  │     │  • Fill at    │
│  • T, π, U   │     │    profile       │     │    mkt+impact │
│  • Volume    │     │  • Slice v_i     │     │  • Record p_i │
│    Profile   │     └──────────────────┘     └───────┬───────┘
└──────────────┘                                      │
                                                      ▼
                          ┌───────────────────────────────────┐
                          │  BENCHMARK CALCULATOR             │
                          │  • VWAP = Σp_i v_i / Σv_i        │
                          │  • TWAP = avg(p_i)               │
                          │  • Slippage = (Pexec - BM) / BM  │
                          └───────────────┬───────────────────┘
                                          ▼
                          ┌───────────────────────────────────┐
                          │  VISUALIZATION LAYER              │
                          │  • Benchmark Trajectory (Line)    │
                          │  • Volume Profile (Bar)           │
                          │  • Cumulative Slippage (Area)     │
                          │  • Slice Feed                     │
                          └───────────────────────────────────┘
```

### Computation Timing
Full pipeline executes in under **1ms** — pure vector arithmetic with no iterative solver. Slice schedule and fill simulation recompute instantly on parameter change via `useMemo`.

---

