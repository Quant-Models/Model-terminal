# Concentrated Liquidity (Uniswap v3) — Technical Specification

> **Domain:** DeFi & Crypto
> **Engine:** Capital-Efficient AMM with Concentrated Liquidity Ranges
> **Version:** 1.0.0

---

## 📊 1. The Mathematical Core

Liquidity is concentrated within a price range $[p_l, p_u]$. The virtual liquidity $L$ and price $p$ determine reserves:

$$L = \frac{\Delta y}{\sqrt{p_u} - \sqrt{p_l}}$$

The relationship between virtual reserves $(x, y)$, liquidity $L$, and price $p = y/x$:

$$x = L \cdot \left(\frac{1}{\sqrt{p}} - \frac{1}{\sqrt{p_u}}\right), \quad y = L \cdot (\sqrt{p} - \sqrt{p_l})$$

When $p$ exits the range $[p_l, p_u]$, the position consists entirely of one token. The amount of token Y received for $\Delta x$ input at price $p$ within range:

$$\Delta y = L \cdot (\sqrt{p_{\text{new}}} - \sqrt{p_{\text{old}}})$$

---

## ⚙️ 2. What Data It Needs (The Input Parameters)

| Parameter | Symbol | Domain | Default | Description |
|-----------|--------|--------|---------|-------------|
| **Price Lower** | $p_l$ | $[0.01, 1.0]$ | $0.8$ | Lower bound of concentrated range |
| **Price Upper** | $p_u$ | $[1.0, 100]$ | $1.2$ | Upper bound of concentrated range |
| **Current Price** | $p$ | $[p_l, p_u]$ | $1.0$ | Current pool price |
| **Liquidity** | $L$ | $[100, 1e6]$ | $10000$ | Virtual liquidity amount |
| **Fee Tier** | $\phi$ | $[0, 0.01]$ | $0.003$ | LP fee (0.3% default) |

---

## 📈 3. What It Shows After Execution (The Detailed Output)

- Virtual reserves $x$ and $y$ within the position
- Capital efficiency ratio vs Uniswap v2 (range width)
- Current tick / price level within the range
- Fee yield (APR) based on assumed volume

---

## 🎨 4. The Live Output Animation (Right Panel)

**1. Position Range (200px):** Line chart showing $y$ vs $p$ with the concentrated range highlighted as a shaded region. Uniswap v2 full-range curve shown as dashed gray reference.

**2. Capital Efficiency (140px):** Gauge showing capital multiplier vs v2. A tighter range gives higher efficiency. Label: "$L / L_{v2} \times$".

**3. Token Composition (160px):** Stacked area chart showing % token X vs token Y as $p$ moves within the range. At $p_l$: 100% X. At $p_u$: 100% Y.

**4. Fee APR Estimate (100px):** KPI card showing estimated APR from fees based on a 24h volume assumption. Adjustable via a hidden parameter.

---

## 🔄 Engine Architecture & Data Flow

```
┌──────────────┐    ┌─────────────────────────┐    ┌──────────────────┐
│  PARAMETERS  │───▶│  CONCENTRATED LIQUIDITY  │───▶│  OUTPUT MATRIX   │
│  • p_l, p_u  │    │  ENGINE                  │    │  • Virtual (x,y) │
│  • p, L, φ   │    │                          │    │  • Cap. Eff.     │
│              │    │  x = L·(1/√p - 1/√p_u)  │    │  • Tick Position │
│              │    │  y = L·(√p - √p_l)      │    │  • Fee APR       │
└──────────────┘    └─────────────────────────┘    └────────┬─────────┘
                                                             │
                                                             ▼
                             ┌────────────────────────────────────────┐
                             │          VISUALIZATION LAYER            │
                             │  • Position Range (Line + Shade)       │
                             │  • Capital Efficiency (Gauge)          │
                             │  • Token Composition (Stacked Area)    │
                             │  • Fee APR (KPI Card)                  │
                             └────────────────────────────────────────┘
```

### Computation Timing

Full pipeline executes in **12ms** (Desk 12). All formulas are closed-form; no iteration or simulation required.
