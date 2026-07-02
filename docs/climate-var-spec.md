# Climate Value at Risk — Technical Specification

> **Domain:** Climate Risk & Systemic Contagion
> **Engine:** Scenario-Based Climate Risk Assessment
> **Version:** 1.0.0

---

## 📊 1. The Mathematical Core

Climate VaR estimates the portfolio value change under transition and physical climate scenarios:

$$\text{C-VaR} = \mathbb{E}_s\left[\frac{dV}{ds} \cdot \Delta s\right]$$

Decomposed into two components:

$$\text{C-VaR} = \text{TransitionRisk} + \text{PhysicalRisk}$$

Transition risk captures policy, technology, and market shifts (e.g., carbon tax, renewable adoption). Physical risk captures direct climate impacts (floods, heatwaves, crop yields).

For a portfolio of $M$ assets with weights $w_j$ and scenario impact $\phi_{j,s}$:

$$\text{C-VaR} = \sum_{j=1}^M w_j \cdot \frac{1}{S} \sum_{s=1}^S \phi_{j,s}$$

---

## ⚙️ 2. What Data It Needs (The Input Parameters)

| Parameter | Symbol | Domain | Default | Description |
|-----------|--------|--------|---------|-------------|
| **Portfolio Value** | $V$ | $[100, 10000]$ | $1000$ | Total portfolio notional ($M) |
| **Scenario Impact** | $\phi$ | $[0, 0.5]$ | $0.15$ | Average shock under scenarios |
| **Transition Risk** | $\rho_T$ | $[0, 0.3]$ | $0.08$ | Portfolio share exposed to transition |
| **Physical Risk** | $\rho_P$ | $[0, 0.3]$ | $0.05$ | Portfolio share exposed to physical |
| **Horizon** | $H$ | $[1, 30]$ | $10$ | Assessment horizon (years) |

---

## 📈 3. What It Shows After Execution (The Detailed Output)

- Total C-VaR in dollars and % of portfolio
- Breakdown: transition risk vs physical risk contribution
- Scenario-level PnL distribution (5th, 25th, 50th, 75th, 95th percentile)
- Worst-case scenario identification with driver attribution
- Carbon intensity of portfolio (tCO₂e/$M revenue)

---

## 🎨 4. The Live Output Animation (Right Panel)

**1. C-VaR Waterfall (200px):** Waterfall chart starting from current portfolio value, deducting transition risk (red) and physical risk (orange), showing the climate-adjusted value.

**2. Scenario Distribution (160px):** Histogram of portfolio losses across $S$ scenarios. C-VaR(95%) marked with vertical red line. Transition and physical scenarios colored differently.

**3. Risk Breakdown Donut (120px):** Donut chart showing transition vs physical risk contribution to total C-VaR. Inner ring for sector-level breakdown.

**4. Horizon Sensitivity (100px):** Line chart showing C-VaR% for horizons $H \in [1, 30]$ years. The curve steepens as physical risks compound.

---

## 🔄 Engine Architecture & Data Flow

```
┌──────────────┐    ┌───────────────────────┐    ┌──────────────────┐
│  PARAMETERS  │───▶│  CLIMATE VAR ENGINE   │───▶│  OUTPUT MATRIX   │
│  • V, φ      │    │                       │    │  • C-VaR ($/%)   │
│  • ρ_T, ρ_P  │    │  foreach scenario s:  │    │  • Transition vs │
│  • H          │    │  ΔV_s = -V·(φ_T·ρ_T  │    │    Physical      │
│              │    │    + φ_P·ρ_P)         │    │  • Scenario PnL  │
│              │    │  C-VaR = P95(ΔV_s)   │    │  • Carbon Int.   │
└──────────────┘    └───────────────────────┘    └────────┬─────────┘
                                                          │
                                                          ▼
                              ┌──────────────────────────────────────┐
                              │        VISUALIZATION LAYER           │
                              │  • C-VaR Waterfall (Waterfall Bar)  │
                              │  • Scenario Dist. (Histogram)       │
                              │  • Risk Breakdown (Donut Chart)     │
                              │  • Horizon Sensitivity (Line)       │
                              └──────────────────────────────────────┘
```

### Computation Timing

Full pipeline executes in **28ms** (Desk 14). $O(S \cdot M)$ scenario application — $S$ scenarios across $M$ portfolio assets.
