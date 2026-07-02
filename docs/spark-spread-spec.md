# Spark Spread Valuation — Technical Specification

> **Domain:** Commodities & Energy
> **Engine:** Power Plant Gross Margin Model
> **Version:** 1.0.0

---

## 📊 1. The Mathematical Core

The spark spread measures the profitability of a gas-fired power plant — the difference between the revenue from selling electricity and the cost of natural gas fuel plus emissions:

$$\text{SparkSpread} = P_{\text{power}} - \text{HR} \cdot P_{\text{gas}} - \text{EC}$$

- $P_{\text{power}}$: Electricity price ($/MWh)
- $\text{HR}$: Heat rate (MMBtu/MWh) — the plant's thermal efficiency
- $P_{\text{gas}}$: Natural gas price ($/MMBtu)
- $\text{EC}$: Emission cost ($/MWh) — carbon cost from CO₂ output

A positive spark spread indicates the plant can operate profitably. The clean spark spread includes the emission cost.

---

## ⚙️ 2. What Data It Needs (The Input Parameters)

| Parameter | Symbol | Domain | Default | Description |
|-----------|--------|--------|---------|-------------|
| **Gas Price** | $P_g$ | $[1, 20]$ | $3.5$ | Natural gas price ($/MMBtu) |
| **Power Price** | $P_p$ | $[10, 200]$ | $45$ | Electricity price ($/MWh) |
| **Heat Rate** | $\text{HR}$ | $[6, 12]$ | $8$ | Plant efficiency (MMBtu/MWh) |
| **Emission Cost** | $\text{EC}$ | $[0, 100]$ | $30$ | Carbon cost ($/MWh) |
| **Horizon** | $T$ | $[0.25, 5]$ | $1$ | Valuation horizon (years) |

---

## 📈 3. What It Shows After Execution (The Detailed Output)

- Clean spark spread value ($/MWh)
- Breakeven power price and breakeven gas price
- Dark spread equivalent (coal-fired, if coal prices available)
- Merit order rank implied by the heat rate

---

## 🎨 4. The Live Output Animation (Right Panel)

**1. Spread Decomposition (200px):** Stacked bar showing revenue (power price, green) less costs: fuel (orange), emissions (red). Net spread shown as a marker.

**2. Breakeven Cross (160px):** Dual-axis line chart — spark spread as function of gas price (x-axis) at different power price levels. Current price point marked.

**3. Heat Rate Sensitivity (140px):** Line chart of spark spread vs heat rate. Vertical dashed line at current heat rate. A lower heat rate (efficient plant) shifts the spread higher.

**4. Historical Context (100px):** Sparkline showing the last 30 days of spark spread history (if historical data loaded). Current level vs 30-day range.

---

## 🔄 Engine Architecture & Data Flow

```
┌──────────────┐    ┌──────────────────────┐    ┌──────────────────┐
│  PARAMETERS  │───▶│  SPARK SPREAD ENGINE │───▶│  OUTPUT MATRIX   │
│  • P_p, P_g  │    │                      │    │  • Clean Spread  │
│  • HR, EC, T │    │  Spread = P_p -      │    │  • Breakevens    │
│              │    │    HR·P_g - EC       │    │  • Fuel Cost %   │
│              │    │                      │    │  • Merit Rank    │
└──────────────┘    └──────────────────────┘    └────────┬─────────┘
                                                          │
                                                          ▼
                              ┌──────────────────────────────────────┐
                              │        VISUALIZATION LAYER           │
                              │  • Spread Decomp (Stacked Bar)      │
                              │  • Breakeven Cross (Dual Line)     │
                              │  • HR Sensitivity (Line)            │
                              │  • Historical Sparkline (Area)      │
                              └──────────────────────────────────────┘
```

### Computation Timing

Full pipeline executes in **8ms** (Desk 13). Pure closed-form computation. Historical data rendering depends on data availability.
