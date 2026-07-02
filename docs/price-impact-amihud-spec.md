# Amihud Illiquidity Ratio — Technical Specification

> **Domain:** Market Microstructure & Algorithmic Execution
> **Engine:** Cross-Sectional Price Impact Regression with Volume Scaling
> **Version:** 1.0.0

---

## 📊 1. The Mathematical Core

The Amihud illiquidity ratio measures the price impact per unit of trading volume — the most widely used daily proxy for market (il)liquidity in empirical asset pricing.

### Step A: Daily Illiquidity

For each day $d$, the ratio captures absolute return per dollar of trading volume:

$$I_d = \frac{|r_d|}{P_d \cdot V_d} = \frac{|r_d|}{\text{DVol}_d}$$

where $r_d$ is the daily return, $P_d$ is the closing price, $V_d$ is share volume, and $\text{DVol}_d$ is dollar volume.

### Step B: Annualized Illiquidity Score

The full-sample estimate averages across $D$ trading days:

$$\text{Amihud} = \frac{1}{D} \sum_{d=1}^{D} I_d$$

A higher value indicates greater price impact per unit of volume — i.e., a more illiquid asset.

### Step C: Cross-Sectional Interpretation

The ratio is typically multiplied by $10^6$ for readability:

$$\text{Amihud}_{10^6} = \text{Amihud} \times 10^6$$

Values above 1.0 indicate severe illiquidity; values below 0.01 indicate deep liquidity.

---

## ⚙️ 2. What Data It Needs (The Input Parameters)

| Parameter | Symbol | Default | Description |
|-----------|--------|---------|-------------|
| **Days** | $D$ | 252 | Number of trading days in estimation window |
| **Volume** | $V$ | 1,000,000 | Average daily share volume |
| **Volatility** | $\sigma$ | 0.02 | Daily return std dev (drives $|r_d|$) |
| **Price Level** | $P_0$ | 100 | Starting price for dollar volume calculation |

---

## 📈 3. What It Shows After Execution (The Detailed Output)

| Metric | Formula | Interpretation |
|--------|---------|----------------|
| **Amihud Ratio** | $\frac{1}{D} \sum \|r_d\| / \text{DVol}_d$ | Average price impact per dollar of volume |
| **Amihud ($\times 10^6$)** | $I \times 10^6$ | Scaled score for cross-asset comparison |
| **Liquidity Score** | $1 / \text{Amihud}$ | Inverse — higher = more liquid |
| **Liquidity Category** | — | Deep / Moderate / Illiquid threshold bucket |
| **Mean Daily Return** | $\bar{r}$ | Average return over the sample period |

---

## 🎨 4. The Live Output Animation (Right Panel)

**1. Daily Illiquidity Time Series (220px):** A bar chart of $I_d$ per day, with a rolling 21-day average overlay (cyan line). Bars are color-coded: green (liquid), amber (moderate), red (illiquid).

**2. Return-Volume Scatter (150px):** A scatter plot of $|r_d|$ vs $\text{DVol}_d$ per day. The Amihud ratio is the slope of a regression through the origin. Outlier days (high impact/low volume) are highlighted in red.

**3. Cumulative Distribution (120px):** An ECDF of daily $I_d$ values showing the percentage of days at each illiquidity level. The 90th percentile threshold is marked.

**4. Summary Dashboard (80px):** Three large-format number tiles — Amihud Score, Category badge, and sample size.

### The Interaction Physics
- **Raising Volume:** The denominator of $I_d$ increases, compressing the ratio — the bars shrink, the scatter cluster shifts rightward, and the classification moves toward "Deep Liquidity".
- **Spiking Volatility:** $|r_d|$ grows, inflating each $I_d$ — bars spike, the scatter shows more vertical outliers, and the ECDF shifts right.
- **Increasing $D$:** The estimation window lengthens; the time series chart extends and the confidence band around the mean narrows.

---

## 🔄 Engine Architecture & Data Flow

```
┌──────────────┐     ┌──────────────────┐     ┌──────────────┐
│  PARAMETER   │────▶│  SIMULATOR       │────▶│  RATIO       │
│  CONTROLS    │     │  • Draw r_d ~ N( │     │  CALCULATOR  │
│  • D, V, σ   │     │    0, σ²)        │     │  • I_d per   │
│  • P₀         │     │  • DVol_d = P·V  │     │    day       │
│               │     │  • Synthetic     │     │  • Mean I    │
│               │     │    daily data     │     │  • Scaled    │
└──────────────┘     └──────────────────┘     └──────┬───────┘
                                                      │
                                                      ▼
                          ┌───────────────────────────────────┐
                          │  CLASSIFICATION & OUTPUT          │
                          │  • Category threshold mapping     │
                          │  • Time series, scatter, ECDF     │
                          └───────────────┬───────────────────┘
                                          ▼
                          ┌───────────────────────────────────┐
                          │  VISUALIZATION LAYER              │
                          │  • Daily Illiquidity (Bar + MA)   │
                          │  • Return-Volume Scatter          │
                          │  • Cumulative Distribution (ECDF) │
                          │  • Summary Dashboard              │
                          └───────────────────────────────────┘
```

### Computation Timing
Executes in under **1ms** — purely vectorized daily draws and ratio computation. Recomputation is instant.

---

