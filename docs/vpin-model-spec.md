# Volume-Synchronized PIN (VPIN) — Technical Specification

> **Domain:** Market Microstructure & Algorithmic Execution
> **Engine:** Volume-Bucketed Flow Toxicity with Real-Time VPIN Estimation
> **Version:** 1.0.0

---

## 📊 1. The Mathematical Core

VPIN adapts the PIN framework to volume time instead of calendar time, enabling real-time monitoring of order flow toxicity.

### Step A: Volume Bucketing

Trade sequences are grouped into equal-volume buckets of size $V_{\text{bucket}}$:

$$\sum_{i \in \text{bucket } \tau} v_i \approx V_{\text{bucket}}$$

Each bucket $\tau$ records buy volume $V_\tau^B$ and sell volume $V_\tau^S$ using tick-rule or Lee-Ready classification.

### Step B: VPIN Calculation

Over a rolling window of $n$ buckets:

$$\text{VPIN}_\tau = \frac{\sum_{k=\tau-n+1}^{\tau} |V_k^B - V_k^S|}{n \cdot V_{\text{bucket}}}$$

This is the proportion of volume that is order-imbalanced — a proxy for toxic flow.

### Step C: Toxicity Z-Score

The standardized toxicity measure detects regime shifts:

$$Z_\tau = \frac{\text{VPIN}_\tau - \bar{\mu}_{\text{VPIN}}}{\sigma_{\text{VPIN}}}$$

where $\bar{\mu}$ and $\sigma$ are estimated from a warm-up window. Values $|Z| > 2$ indicate statistically significant flow toxicity.

---

## ⚙️ 2. What Data It Needs (The Input Parameters)

| Parameter | Symbol | Default | Description |
|-----------|--------|---------|-------------|
| **Bucket Size** | $V_{\text{bucket}}$ | 5,000 | Shares per volume bucket |
| **Window Length** | $n$ | 50 | Number of buckets in rolling window |
| **Total Buckets** | $N$ | 100 | Total simulation duration |
| **Volatility** | $\sigma$ | 0.002 | Tick-level price std dev |
| **Base Volume** | $V_{\text{base}}$ | 200 | Avg trades per minute |
| **Shock Intensity** | $S$ | 0 | % premium for informed flow bursts |

---

## 📈 3. What It Shows After Execution (The Detailed Output)

| Metric | Formula | Interpretation |
|--------|---------|----------------|
| **Current VPIN** | $\frac{\sum \|V^B - V^S\|}{n V_{\text{bucket}}}$ | Recent flow toxicity level |
| **Z-Score** | $(\text{VPIN} - \mu) / \sigma$ | Deviation from normal toxicity |
| **Mean VPIN** | $\bar{\text{VPIN}}$ | Average toxicity over full sample |
| **Toxicity Category** | Low / Moderate / High / Extreme | Bucket based on Z-score threshold |
| **Order Imbalance Ratio** | $(\sum V^B - \sum V^S) / (\sum V^B + \sum V^S)$ | Directional skew of flow |

---

## 🎨 4. The Live Output Animation (Right Panel)

**1. VPIN Time Series (220px):** A stepped line chart of $\text{VPIN}_\tau$ across buckets. Color-coded zones: green ($Z<1$), amber ($1\le Z<2$), red ($Z\ge2$). A horizontal reference line shows the full-sample mean.

**2. Buy-Sell Imbalance per Bucket (150px):** A bar chart of $V_\tau^B - V_\tau^S$ per bucket. Bars are green (net buy) or red (net sell). Height reflects imbalance magnitude.

**3. Toxicity Heatmap (120px):** A rolling color strip — each column is one bucket, colored by Z-score from green (safe) through amber to red (toxic). The most recent $n$ buckets fill the strip.

**4. Real-Time Monitor (80px):** A large-format digital display showing current VPIN, Z-score, and a status badge (NORMAL / CAUTION / TOXIC).

### The Interaction Physics
- **Raising Shock Intensity:** Random bursts of informed-flow volume inflate $|V^B - V^S|$ in affected buckets — VPIN spikes, the Z-score crosses 2, the heatmap shows red columns, and the status badge flips to TOXIC.
- **Increasing Bucket Size:** Each bucket aggregates more trades — VPIN becomes smoother (fewer false positives) but responds more slowly. The time series loses high-frequency noise.
- **Widening Window $n$:** The rolling average drags — VPIN reacts more gradually to shocks, the Z-score band narrows, and the monitor misses fast regime shifts.

---

## 🔄 Engine Architecture & Data Flow

```
┌──────────────┐     ┌──────────────────┐     ┌──────────────────┐
│  PARAMETER   │────▶│  TRADE FLOW      │────▶│  VPIN ESTIMATOR  │
│  CONTROLS    │     │  GENERATOR       │     │  • Assign tick   │
│  • V_bucket  │     │  • Draw trades   │     │    rule +/-      │
│  • n, N, σ   │     │  • Inject shock │     │  • Bucket by vol │
│  • V_base, S │     │  • Classify B/S  │     │  • Σ|V^B-V^S|   │
│               │     └──────────────────┘     │  • Rolling VPIN │
│               │                               │  • Z-score calc │
│               │                               └────────┬─────────┘
└──────────────┘                                        │
                                                         ▼
                          ┌───────────────────────────────────┐
                          │  VISUALIZATION LAYER              │
                          │  • VPIN Time Series (Step + Zones)│
                          │  • Buy-Sell Imbalance Bar         │
                          │  • Toxicity Heatmap (Roll Color)  │
                          │  • Real-Time Monitor + Badge      │
                          └───────────────────────────────────┘
```

### Computation Timing
Executes in under **1ms** for $N=100$ buckets with $n=50$ window — pure vectorized bucketing and rolling sum. Instant on slider change.

---

