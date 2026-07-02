# Perpetual Futures Funding Rate — Technical Specification

> **Domain:** DeFi & Crypto
> **Engine:** Funding Rate Mechanism for Perpetual Swap Pricing
> **Version:** 1.0.0

---

## 📊 1. The Mathematical Core

The funding rate mechanism anchors the perpetual contract mark price to the spot index price by charging periodic payments between long and short positions:

$$\text{Funding Payment} = \text{Position} \times \text{Mark Price} \times \text{Funding Rate}$$

The funding rate has two components — the premium (basis) and a dampening factor:

$$F = \text{clamp}\left(\frac{\text{Mark Price} - \text{Spot Price}}{\text{Spot Price}}, \pm F_{\max}\right)$$

In this implementation, the user sets the funding rate directly:

$$\text{Funding}_{t \to t+1} = \text{Position}_t \cdot P_{\text{mark},t} \cdot F_t$$

The cumulative funding PnL over $T$ periods is $\sum_{t=0}^{T-1} \text{Funding}_t$.

---

## ⚙️ 2. What Data It Needs (The Input Parameters)

| Parameter | Symbol | Domain | Default | Description |
|-----------|--------|--------|---------|-------------|
| **Spot Price** | $S$ | $[1, 100000]$ | $100$ | Underlying index price |
| **Mark Price** | $P_m$ | $[1, 100000]$ | $101$ | Perpetual contract mark price |
| **Funding Rate** | $F$ | $[-0.01, 0.01]$ | $0.0001$ | Per-period funding rate |
| **Leverage** | $\lambda$ | $[1, 100]$ | $10$ | Position leverage multiplier |
| **Position Size** | $Q$ | $[0.1, 100]$ | $1$ | Base position size (units) |

---

## 📈 3. What It Shows After Execution (The Detailed Output)

- Funding payment this period (long pays short or vice versa)
- Cumulative funding PnL over the last $T$ periods
- Annualized funding rate (APR = $F \times 3 \times 365$ for 8h funding)
- Basis: $(P_m - S) / S$ in basis points
- Long/short profitability comparison

---

## 🎨 4. The Live Output Animation (Right Panel)

**1. Funding Payment Timeline (200px):** Line chart of per-period funding payments. Positive = longs pay shorts, negative = shorts pay longs. Cumulative PnL overlay in dashed white.

**2. Basis Tracker (140px):** Gauge showing the basis $(P_m - S)/S$. Green (normal), amber (elevated), red (extreme). Clamp limits shown as markers.

**3. Leverage PnL Heatmap (160px):** 2D heatmap of total PnL with leverage on y-axis and funding rate on x-axis. Current configuration marked with a star.

**4. Long vs Short PnL (100px):** Paired bar chart comparing cumulative PnL for a long position (green) vs short position (red) over the funding periods.

---

## 🔄 Engine Architecture & Data Flow

```
┌──────────────┐    ┌──────────────────────┐    ┌──────────────────┐
│  PARAMETERS  │───▶│  FUNDING ENGINE      │───▶│  OUTPUT MATRIX   │
│  • S, P_m    │    │                      │    │  • Funding Paymt │
│  • F, λ, Q   │    │  Payment = Q·Pₘ·F   │    │  • Cumul. PnL    │
│              │    │  Basis = (Pₘ-S)/S    │    │  • Annual APR    │
│              │    │  MC: T=50 periods   │    │  • Basis (bps)   │
└──────────────┘    │  w/ stochastic F    │    └────────┬─────────┘
                    └──────────────────────┘             │
                                                         ▼
                             ┌──────────────────────────────────────┐
                             │       VISUALIZATION LAYER            │
                             │  • Funding Timeline (Line + Dash)   │
                             │  • Basis Gauge (Custom SVG)         │
                             │  • Leverage Heatmap (Contour)       │
                             │  • Long vs Short (Grouped Bar)      │
                             └──────────────────────────────────────┘
```

### Computation Timing

Full pipeline executes in **10ms** (Desk 12). Closed-form payment calculation plus 50-period stochastic simulation.
