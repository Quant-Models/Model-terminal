# Constant Product Market Maker — Technical Specification

> **Domain:** DeFi & Crypto
> **Engine:** Uniswap v2-Style AMM with Invariant Pricing
> **Version:** 1.0.0

---

## 📊 1. The Mathematical Core

The constant product formula ensures that the product of token reserves remains invariant $k$ before and after each trade:

$$x \cdot y = k$$

When a trader sends $\Delta x$ of token X, they receive $\Delta y$ of token Y such that the invariant holds after deducting the fee:

$$(x + \Delta x) \cdot (y - \Delta y) = k$$

Solving for $\Delta y$:

$$\Delta y = y \cdot \frac{\Delta x}{x + \Delta x}$$

The fee $(1 - \gamma)$ is charged to the input, so effective input is $\gamma \cdot \Delta x$ with $\gamma = 1 - \text{fee}$:

$$\Delta y = y \cdot \frac{\gamma \cdot \Delta x}{x + \gamma \cdot \Delta x}$$

The spot price is $P = y/x$.

---

## ⚙️ 2. What Data It Needs (The Input Parameters)

| Parameter | Symbol | Domain | Default | Description |
|-----------|--------|--------|---------|-------------|
| **X Reserve** | $x$ | $[1, 10000]$ | $100$ | Reserve of token X |
| **Y Reserve** | $y$ | $[1, 10000]$ | $100$ | Reserve of token Y |
| **Fee Tier** | $\phi$ | $[0, 0.01]$ | $0.003$ | LP fee (0.3% default) |
| **Input Amount** | $\Delta x$ | $[1, x]$ | $10$ | Amount of token X to swap |

---

## 📈 3. What It Shows After Execution (The Detailed Output)

- Output amount $\Delta y$ received after fees
- Execution price: $P_{\text{exec}} = \Delta y / \Delta x$
- Price impact: $(P_{\text{exec}} - P_{\text{spot}}) / P_{\text{spot}} \times 100\%$
- Updated reserves $(x', y')$ after the trade
- Invariant $k$ and fee collection per trade

---

## 🎨 4. The Live Output Animation (Right Panel)

**1. Bonding Curve (200px):** Scatter plot of the $x \cdot y = k$ curve. Current pool state marked as a large dot. Arrow from current state to new state after trade.

**2. Price Impact Curve (160px):** Line chart of price impact % vs $\Delta x$ for varying swap sizes. Current impact marked with a vertical line.

**3. Reserve Balance (120px):** Paired horizontal bar chart comparing before/after reserves for X (cyan) and Y (amber). Numeric labels on bars.

**4. Fee Accumulation (100px):** Small gauge showing total fees collected at current tick. Fees credited to LP share value.

---

## 🔄 Engine Architecture & Data Flow

```
┌──────────────┐    ┌────────────────────┐    ┌──────────────────┐
│  PARAMETERS  │───▶│  CPMM ENGINE       │───▶│  OUTPUT MATRIX   │
│  • x, y      │    │                    │    │  • Δy (output)   │
│  • fee, Δx   │    │  Δy = y·γ·Δx       │    │  • Exec Price    │
│              │    │       /(x+γ·Δx)    │    │  • Price Impact  │
│              │    │  x' = x+γ·Δx       │    │  • New Reserves  │
│              │    │  y' = y-Δy         │    │  • k invariant   │
└──────────────┘    └────────────────────┘    └────────┬─────────┘
                                                       │
                                                       ▼
                           ┌───────────────────────────────────────┐
                           │        VISUALIZATION LAYER            │
                           │  • Bonding Curve (Scatter + Line)    │
                           │  • Price Impact (Line)               │
                           │  • Reserve Comp (Grouped Bar)        │
                           │  • Fee Gauge (Custom SVG)            │
                           └───────────────────────────────────────┘
```

### Computation Timing

Full pipeline executes in **5ms** (Desk 12). Pure closed-form — single division and multiplication. No iteration required.
