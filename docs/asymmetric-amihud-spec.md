# Asymmetric Amihud Illiquidity Ratio — Technical Specification

> **Domain:** Market Microstructure & Algorithmic Execution
> **Engine:** Non-Linear Price Impact with Directional Asymmetry and Convexity Scoring
> **Version:** 1.0.0

---

## 📊 1. The Mathematical Core

The Asymmetric Amihud extends the classic ratio by decomposing illiquidity into buy-side and sell-side components, introducing power-law elasticity, convexity risk scoring, and inventory replenishment dynamics.

### Step A: Dollar Volume Decomposition

Total dollar volume $DV_i$ is split into buy and sell components via skew parameter $\xi$:

$$DV_i^+ = \frac{1 + \xi}{2} \cdot DV_i, \quad DV_i^- = \frac{1 - \xi}{2} \cdot DV_i$$

When $\xi > 0$, buy volume exceeds sell volume (bullish skew); $\xi < 0$ implies sell-side dominance.

### Step B: Directional Illiquidity Scores

$$I_i^+ = \frac{|R_i|}{DV_i^+}, \quad I_i^- = \frac{|R_i|}{DV_i^-}$$

where $R_i$ is the return over interval $i$. The directional averages are:

$$\bar{I}^+ = \frac{1}{N^+} \sum_{i: R_i > 0} I_i^+, \quad \bar{I}^- = \frac{1}{N^-} \sum_{i: R_i < 0} I_i^-$$

### Step C: Asymmetry and Convexity

The directional illiquidity gap:

$$\Delta\bar{I} = |\bar{I}^+ - \bar{I}^-|$$

A non-linear power-law elasticity amplifies large impacts:

$$I_{\text{convex}} = \bar{I}^+ \cdot \exp(\kappa \cdot \bar{I}^+) + \bar{I}^- \cdot \exp(\kappa \cdot \bar{I}^-)$$

where $\kappa$ scales the convexity. Higher $\kappa$ penalizes extreme illiquidity super-linearly.

### Step D: Inventory Replenishment

A mean-reverting liquidity process models microstructure recovery:

$$\text{Liquidity}_{t} = \text{Liquidity}_{t-1} + \psi(\bar{I} - \text{Liquidity}_{t-1}) + \eta_t$$

where $\psi$ is the replenish rate and $\eta_t$ is a shock term.

---

## ⚙️ 2. What Data It Needs (The Input Parameters)

| Parameter | Symbol | Default | Description |
|-----------|--------|---------|-------------|
| **Base Price** | $P_0$ | 100 | Starting price level |
| **Volatility** | $\sigma$ | 0.02 | Return std dev per interval |
| **Volume Skew** | $\xi$ | 0.0 | Buy/sell volume asymmetry (-1 to +1) |
| **Gamma Ratio** | $\kappa$ | 1.0 | Convexity multiplier for power-law penalty |
| **Replenish Rate** | $\psi$ | 0.3 | Speed of liquidity mean-reversion |
| **Simulation Steps** | $N$ | 100 | Number of time intervals |

---

## 📈 3. What It Shows After Execution (The Detailed Output)

| Metric | Formula | Interpretation |
|--------|---------|----------------|
| **Buy-Side Illiquidity** | $\bar{I}^+$ | Average price impact on up-moves |
| **Sell-Side Illiquidity** | $\bar{I}^-$ | Average price impact on down-moves |
| **Asymmetry Gap** | $\Delta\bar{I}$ | Absolute difference — higher = more directional toxicity |
| **Convexity Score** | $I_{\text{convex}}$ | Non-linear penalized illiquidity index |
| **Skew Direction** | sign($\xi$) | Bullish ($+$) or bearish ($-$) volume dominance |
| **Liquidity Half-Life** | $-\ln(2) / \ln(1-\psi)$ | Time to 50% recovery after a shock |

---

## 🎨 4. The Live Output Animation (Right Panel)

**1. Directional Illiquidity Time Series (220px):** Two overlaid stepped lines — buy-side $\bar{I}^+$ (green) and sell-side $\bar{I}^-$ (red). The gap between them is the asymmetry. Shaded bands indicate $\pm 1$ standard error.

**2. Asymmetry Gauge (150px):** A radial gauge with needle pointing from 0 (perfectly symmetric) to $\Delta\bar{I}$. The arc is color-coded: green (symmetric), amber (moderate gap), red (severe asymmetry).

**3. Convexity Surface (120px):** A 2D heatmap with $\xi$ on the x-axis and $\kappa$ (gamma ratio) on the y-axis. The color intensity represents $I_{\text{convex}}$. The current parameter combination is marked with a crosshair.

**4. Liquidity Replenishment Trace (80px):** A line chart of $\text{Liquidity}_t$ over the $N$ steps, showing mean-reversion toward $\bar{I}$ after random shocks.

### The Interaction Physics
- **Adjusting $\xi$ (Volume Skew):** At $\xi=0$, $\bar{I}^+ \approx \bar{I}^-$ — the two lines track closely. As $\xi$ moves toward +1, buy volume concentrates into smaller $DV^+$, inflating $\bar{I}^+$ — the green line jumps above the red one. The asymmetry gauge needle swings right.
- **Raising $\kappa$ (Gamma Ratio):** The convexity score $I_{\text{convex}}$ grows non-linearly — the heatmap darkens exponentially at the current $(\xi, \kappa)$ coordinate, signaling extreme regime.
- **Increasing $\psi$ (Replenish Rate):** The liquidity trace reverts to the mean faster — oscillations dampen within fewer steps. The half-life decreases.

---

## 🔄 Engine Architecture & Data Flow

```
┌──────────────┐     ┌──────────────────┐     ┌──────────────────┐
│  PARAMETER   │────▶│  RETURN/VOL      │────▶│  DIRECTIONAL     │
│  CONTROLS    │     │  GENERATOR       │     │  ILLIQUIDITY     │
│  • P₀, σ, ξ  │     │  • R_i ~ N(0,σ²)│     │  • DV split by ξ │
│  • κ, ψ, N   │     │  • DV_i ~ Unif   │     │  • I_i⁺, I_i⁻    │
│               │     │  • Sign x_i      │     │  • Mean I⁺, I⁻  │
│               │     └──────────────────┘     └────────┬─────────┘
│               │                                        │
│               │                                        ▼
│               │         ┌──────────────────────────────────┐
│               │         │  ASYMMETRY & CONVEXITY ENGINE    │
│               └────────▶│  • ΔĪ = |Ī⁺ - Ī⁻|               │
│                         │  • I_convex = Ī⁺·exp(κ·Ī⁺) + ...│
│                         │  • Liquidity replenishment path  │
│                         └────────────────┬─────────────────┘
│                                           │
│                                           ▼
│                         ┌───────────────────────────────────┐
│                         │  VISUALIZATION LAYER              │
│                         │  • Directional Illiquidity Lines  │
│                         │  • Asymmetry Radial Gauge         │
│                         │  • Convexity Heatmap (ξ×κ)       │
│                         │  • Replenishment Trace            │
│                         └───────────────────────────────────┘
```

### Computation Timing
Executes in under **1ms** for $N=100$ steps — fully vectorized. The convexity penalty is a closed-form expression; no iteration is required.

---

