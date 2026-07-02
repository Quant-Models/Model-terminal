# BOLLINGER_BANDS — Technical Specification

> **Domain:** Statistical Arbitrage & Econometrics
> **Engine:** Bollinger Bands — Volatility-Based Mean-Reversion Signal Detection
> **Version:** 1.0.0

---

## 📊 1. The Mathematical Core

### Step A: Simple Moving Average

The central moving average is computed over a rolling window of length $n$:

$$\text{SMA}_t = \frac{1}{n} \sum_{i=0}^{n-1} P_{t-i}$$

### Step B: Rolling Standard Deviation

The sample standard deviation over the same window:

$$\sigma_t = \sqrt{\frac{1}{n-1} \sum_{i=0}^{n-1} (P_{t-i} - \text{SMA}_t)^2}$$

### Step C: Upper and Lower Bands

The bands are placed at $k$ standard deviations above and below the SMA:

$$\text{Upper}_t = \text{SMA}_t + k \cdot \sigma_t$$

$$\text{Lower}_t = \text{SMA}_t - k \cdot \sigma_t$$

### Step D: Bandwidth & %B

Bandwidth measures relative width (normalized volatility regime):

$$\text{Bandwidth}_t = \frac{\text{Upper}_t - \text{Lower}_t}{\text{SMA}_t} = \frac{2k\sigma_t}{\text{SMA}_t}$$

The %B indicator shows the position of price within the bands:

$$\%B_t = \frac{P_t - \text{Lower}_t}{\text{Upper}_t - \text{Lower}_t}$$

$\%B > 1$ means price above upper band (overextended); $\%B < 0$ means price below lower band (oversold).

---

## ⚙️ 2. What Data It Needs (The Input Parameters)

| Parameter | Symbol | Domain | Default | Description |
|-----------|--------|--------|---------|-------------|
| **Window Length** | $n$ | $[5, 100]$ | $20$ | Rolling lookback for SMA and $\sigma$ |
| **Width Multiplier** | $k$ | $[1.0, 4.0]$ | $2.0$ | Number of standard deviations for bands |

---

## 📈 3. What It Shows After Execution (The Detailed Output)

| Metric | Formula | Interpretation |
|--------|---------|----------------|
| **%B** | $(P_t - \text{Lower}) / (\text{Upper} - \text{Lower})$ | Normalized band position — basis for mean-reversion signals |
| **Bandwidth** | $2k\sigma_t / \text{SMA}_t$ | Relative volatility regime — narrow = contraction, wide = expansion |
| **Squeeze Signal** | $\text{Bandwidth} < \text{percentile}_{20}(\text{Bandwidth})$ | Low-volatility breakout precursor |
| **Mean-Reversion Signal** | $\%B > 1.0 \text{ or } \%B < 0.0$ | Statistically extreme price relative to recent volatility |

---

## 🎨 4. The Live Output Animation (Right Panel)

### The Interaction Physics

**1. Price & Bands (300px):** A candlestick or line chart with the SMA (white line, 2px) flanked by the upper/lower bands (cyan lines, 1.5px) with translucent fill between them. When $k$ increases, the bands widen linearly — the channel expands. When $n$ increases, the SMA smooths and bands narrow (more data dilutes outliers). Squeeze periods (minimal bandwidth) are highlighted with a subtle background shade.

**2. %B Oscillator (140px):** A horizontal line chart oscillating around $0.5$. A dashed line at $0$ and $1$ marks the band boundaries. Values above $1$ or below $0$ are highlighted in red (overextended). The mean-reversion hypothesis expects these extremes to revert toward $0.5$.

**3. Bandwidth History (120px):** A filled area chart of bandwidth over the observation window. The 20th percentile is drawn as a horizontal dashed line. Crossings below this line trigger a "squeeze" label — historically associated with subsequent volatility expansion.

**4. Signal Flags (60px):** A compact ticker showing current regime labels: "Normal", "Upper Band Touch", "Lower Band Touch", "Squeeze", or "Expansion" based on real-time %B and bandwidth readings.

---

## 🔄 Engine Architecture & Data Flow

```
┌─────────────────────────────────────────────────────────────────────┐
│             BOLLINGER BANDS ENGINE DATA FLOW                          │
├─────────────────────────────────────────────────────────────────────┤
│                                                                     │
│  ┌──────────────┐     ┌──────────────────┐     ┌───────────────┐   │
│  │  PARAMETER   │────▶│  ROLLING STATS   │────▶│  DERIVED      │   │
│  │  CONTROLS    │     │  • SMA over n    │     │  INDICATORS   │   │
│  │  • n, k      │     │  • σ over n     │     │  • %B         │   │
│  │              │     │  • Upper/Lower   │     │  • Bandwidth   │   │
│  └──────────────┘     └──────────────────┘     │  • Squeeze    │   │
│                                                   └───────┬───────┘   │
│         │                                               │           │
│         ▼                                               ▼           │
│  ┌──────────────────────────────────────────────────────────────┐   │
│  │              VISUALIZATION LAYER                              │   │
│  │  • Price + SMA + bands (line + fill)                        │   │
│  │  • %B oscillator with reference lines                        │   │
│  │  • Bandwidth history + squeeze threshold                     │   │
│  │  • Regime signal flags                                       │   │
│  └──────────────────────────────────────────────────────────────┘   │
│                                                                     │
└─────────────────────────────────────────────────────────────────────┘
```

### Computation Timing

All rollings stats are computed via a single O($T$) windowed pass using cumulative sums to avoid recomputation. Total execution is **8ms** for $T \leq 500$ observations. Signal derivation is a constant-time lookup at the final index.
