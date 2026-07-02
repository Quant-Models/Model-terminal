# Crack Spread Valuation — Technical Specification

> **Domain:** Commodities & Energy
> **Engine:** Refining Margin Spread Model
> **Version:** 1.0.0

---

## 📊 1. The Mathematical Core

The crack spread measures the profit margin from refining crude oil into petroleum products. The 3:2:1 crack spread (three barrels crude → two barrels gasoline + one barrel heating oil):

$$\text{CrackSpread} = P_{\text{gas}} \cdot R_{\text{gas}} + P_{\text{heat}} \cdot R_{\text{heat}} - P_{\text{crude}} \cdot R_{\text{crude}}$$

For the 3:2:1 ratio ($R_{\text{gas}} = 2$, $R_{\text{heat}} = 1$, $R_{\text{crude}} = 3$):

$$\text{CrackSpread} = \frac{2 \cdot P_{\text{gas}} + 1 \cdot P_{\text{heat}} - 3 \cdot P_{\text{crude}}}{3}$$

This represents the gross refining margin per barrel of crude. A positive spread indicates profitable refining operations.

---

## ⚙️ 2. What Data It Needs (The Input Parameters)

| Parameter | Symbol | Domain | Default | Description |
|-----------|--------|--------|---------|-------------|
| **Crude Oil Price** | $P_c$ | $[20, 200]$ | $70$ | Brent/WTI crude price ($/bbl) |
| **Gasoline Price** | $P_g$ | $[0.5, 5]$ | $2.5$ | RBOB gasoline price ($/gal) |
| **Heating Oil Price** | $P_h$ | $[0.5, 5]$ | $2.2$ | ULSD heating oil ($/gal) |
| **Crack Ratio** | $R$ | $—$ | $3$ | Refinery input:output ratio (3:2:1) |
| **Horizon** | $T$ | $[0.25, 5]$ | $1$ | Valuation horizon (years) |

---

## 📈 3. What It Shows After Execution (The Detailed Output)

- Crack spread value ($/bbl) with sign (profit/loss)
- Breakeven crude price at current product prices
- Contribution analysis: which leg drives the spread
- Historical distribution of crack spread percentiles

---

## 🎨 4. The Live Output Animation (Right Panel)

**1. Crack Spread Gauge (160px):** Analog-style gauge showing the spread value. Green zone ($> 10$), amber ($0$ to $10$), red ($< 0$). Needle rotates with parameter changes.

**2. Component Breakdown (180px):** Waterfall chart showing the step-by-step construction: crude cost (red bar) → gasoline revenue (green) → heating oil revenue (blue) → net spread (final bar).

**3. Breakeven Analysis (140px):** Tornado chart showing the change in spread from $\pm 10\%$ moves in crude, gasoline, and heating oil prices.

**4. Spread Distribution (120px):** Histogram of crack spread values from 1000 MC scenarios with correlated commodity prices. Mean and current value annotated.

---

## 🔄 Engine Architecture & Data Flow

```
┌──────────────┐    ┌────────────────────┐    ┌──────────────────┐
│  PARAMETERS  │───▶│  CRACK SPREAD      │───▶│  OUTPUT MATRIX   │
│  • P_c, P_g  │    │  ENGINE            │    │  • Spread $/bbl  │
│  • P_h, R,T  │    │                    │    │  • Breakeven     │
│              │    │  Spread = Σ(Product │    │  • Contribution  │
│              │    │    × Ratio) - Input │    │  • MC Dist.      │
│              │    │    × Ratio         │    └────────┬─────────┘
└──────────────┘    └────────────────────┘             │
                                                       ▼
                           ┌───────────────────────────────────────┐
                           │        VISUALIZATION LAYER            │
                           │  • Spread Gauge (Custom SVG)         │
                           │  • Waterfall (Custom BarChart)       │
                           │  • Tornado Chart (Horizontal Bar)    │
                           │  • MC Distribution (Histogram)       │
                           └───────────────────────────────────────┘
```

### Computation Timing

Full pipeline executes in **8ms** (Desk 13). Closed-form calculation plus lightweight MC simulation for distribution.
