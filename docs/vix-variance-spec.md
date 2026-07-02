# VIX Variance Swap — Technical Specification

> **Domain:** Derivatives Pricing & Volatility
> **Engine:** Replication via out-of-money option portfolio
> **Version:** 1.0.0

---

## 📊 1. The Mathematical Core

The VIX variance model computes the implied variance from a portfolio of out-of-money SPX options, replicating the payoff of a variance swap.

### Variance Calculation

The model-free implied variance:

$$\sigma^2 = \frac{2}{T} \sum_i \frac{\Delta K_i}{K_i^2} e^{rT} Q(K_i) - \frac{1}{T} \left( \frac{F}{K_0} - 1 \right)^2$$

where $Q(K_i)$ is the mid-price of the OTM option at strike $K_i$ (call if $K_i > F$, put if $K_i < F$), and $F$ is the forward index level.

### VIX Index Level

$$\text{VIX} = 100 \times \sqrt{\sigma^2 \times \frac{N_{365}}{N_{30}}}$$

where $N_{365}$ is the number of minutes in a year (525,600) and $N_{30}$ is minutes in 30 days (43,200).

---

## ⚙️ 2. What Data It Needs (The Input Parameters)

| Parameter | Symbol | Domain | Default | Description |
|-----------|--------|--------|---------|-------------|
| **Days to Expiry** | $T$ | $[7, 180]$ | $30$ | Days to option expiration |
| **Number of Strike Tiers** | $n_{\text{Tiers}}$ | $[3, 15]$ | $5$ | Strike intervals above and below ATM |

---

## 📈 3. What It Shows After Execution (The Detailed Output)

| Metric | Formula | Interpretation |
|--------|---------|----------------|
| **Implied Variance** | $\sigma^2$ | Model-free forward variance |
| **VIX Level** | $100 \times \sigma$ | The VIX index value (volatility points) |
| **ATM Vol Contribution** | Weight of ATM strike | Percentage of variance from nearest strike |
| **Skew Adjustment** | $\frac{2}{T}\sum_{\text{puts}} \frac{\Delta K}{K^2} e^{rT}Q(K)$ | OTM put contribution to variance |
| **Convexity Adjustment** | $\frac{2}{T}\sum_{\text{calls}} \frac{\Delta K}{K^2} e^{rT}Q(K)$ | OTM call contribution to variance |

---

## 🎨 4. The Live Output Animation (Right Panel)

**1. Variance Strips — Contribution by Strike (220px):**

A bar chart showing $\frac{2}{T} \frac{\Delta K_i}{K_i^2} e^{rT} Q(K_i)$ for each strike tier. Puts are shaded red, calls green. The ATM strike is highlighted in white. The cumulative sum line converges to $\sigma^2$.

**2. VIX Term Structure (150px):**

A line chart of VIX levels for $T = 9, 30, 60, 90, 180$ days, showing the term structure of implied volatility. The current point is highlighted with a diamond marker.

**3. Variance Decomposition — Put vs Call (120px):**

A donut chart showing the percentage of total variance contributed by OTM puts, ATM, and OTM calls. A lopsided donut (heavy puts) indicates negative skew/fear premium.

**4. Forward Variance Curve (80px):**

A line chart of $\mathbb{E}[\sigma^2_{t, t+\Delta}]$ computed from the term structure via $\sigma^2_{1,2} = (\sigma^2_2 T_2 - \sigma^2_1 T_1) / (T_2 - T_1)$.

---

## 🔄 Engine Architecture & Data Flow

```
┌───────────────────────────────────────────────────────────────────────────┐
│                      VIX VARIANCE ENGINE DATA FLOW                        │
├───────────────────────────────────────────────────────────────────────────┤
│                                                                           │
│  ┌──────────────┐   ┌──────────────────────┐   ┌────────────────────┐   │
│  │  PARAMETER   │──▶│  OPTION TIER          │──▶│  VARIANCE          │   │
│  │  CONTROLS    │   │  GENERATOR            │   │  AGGREGATOR       │   │
│  │  • T         │   │  K_i = F ± i·ΔK     │   │  σ² = 2/T Σ...    │   │
│  │  • nTiers    │   │  Q_i = Black(F,K_i,σ)│   │  - (F/K₀-1)²/T   │   │
│  └──────────────┘   └──────────────────────┘   └──────────┬─────────┘   │
│                                                           │              │
│                                                           ▼              │
│  ┌──────────────────────────────────────────────────────────────────┐   │
│  │                 VIX & TERM STRUCTURE ENGINE                       │   │
│  │  VIX = 100 × √(σ² × 525600/43200)                               │   │
│  │  Forward Variance = (σ²₂T₂ - σ²₁T₁) / (T₂ - T₁)               │   │
│  └──────────────────────────────────────────────────────────────────┘   │
│                              │                                         │
│                              ▼                                         │
│  ┌──────────────────────────────────────────────────────────────────┐   │
│  │                   VISUALIZATION LAYER                           │   │
│  │  • Variance Strips (Bar) — Term Structure (Line)                │   │
│  │  • Decomposition Donut (Pie) — Forward Curve (Line)             │   │
│  └──────────────────────────────────────────────────────────────────┘   │
└───────────────────────────────────────────────────────────────────────────┘
```

### Computation Timing

Full pipeline executes in approximately **20ms** — the dominant cost is pricing $2 \times n_{\text{Tiers}} + 1$ options via Black-Scholes and summing the weighted contributions. No iteration or PDE solve is required.
