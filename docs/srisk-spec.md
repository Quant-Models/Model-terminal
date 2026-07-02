# SRISK Systemic Risk Index — Technical Specification

> **Domain:** Climate Risk & Systemic Contagion
> **Engine:** Systemic Risk Contribution with Prudential Capital Shortfall
> **Version:** 1.0.0

---

## 📊 1. The Mathematical Core

SRISK measures the expected capital shortfall of a financial institution conditional on a severe market downturn (crisis scenario):

$$\text{SRISK}_i = \mathbb{E}\left[k(D_i + E_i) - E_i \mid \text{Crisis}\right]$$

where $k$ is the prudential capital fraction (typically $8\%$). Expanding:

$$\text{SRISK}_i = k \cdot D_i - (1-k) \cdot E_i \cdot (1 - \text{LRMES}_i)$$

- $D_i$: Book value of debt
- $E_i$: Market value of equity
- $\text{LRMES}_i$: Long-Run Marginal Expected Shortfall — equity loss if market drops $40\%$ over 6 months

The aggregate systemic risk is $\text{SRISK}_{\text{total}} = \sum_{i=1}^N \max(\text{SRISK}_i, 0)$.

---

## ⚙️ 2. What Data It Needs (The Input Parameters)

| Parameter | Symbol | Domain | Default | Description |
|-----------|--------|--------|---------|-------------|
| **Debt (Book Value)** | $D_i$ | $[100, 10000]$ | $1000$ | Total liabilities ($M) |
| **Equity (Market Cap)** | $E_i$ | $[50, 5000]$ | $200$ | Market capitalization ($M) |
| **Capital Threshold** | $k$ | $[0.02, 0.15]$ | $0.4$ | Prudential capital fraction ($8\%$) |
| **Number of Firms** | $N$ | $[1, 200]$ | $50$ | Institutions in the system |

---

## 📈 3. What It Shows After Execution (The Detailed Output)

- SRISK per firm — ranked from highest contribution to lowest
- Aggregate system SRISK
- Top-5 firms by SRISK contribution with % of total
- LRMES estimate per firm (via simulated market decline)
- Systemic risk concentration (Herfindahl index of SRISK shares)

---

## 🎨 4. The Live Output Animation (Right Panel)

**1. SRISK Contribution (200px):** Horizontal bar chart ranked by SRISK amount. Bars colored by capital ratio adequacy — green (safe), amber (watch), red (distressed). Top-15 firms shown.

**2. Aggregate Gauge (120px):** Large KPI showing total system SRISK. Color-coded: low ($< 5\%$ GDP), medium, high ($> 15\%$ GDP). Trend arrow indicator.

**3. Concentration Donut (140px):** Donut chart showing the top-5 firms' SRISK as a share of the total. Remaining firms grouped as "others".

**4. Firm Detail Card (100px):** Selected firm's SRISK breakdown: debt, equity, LRMES, capital shortfall. Mini bar comparing this firm to the system median.

---

## 🔄 Engine Architecture & Data Flow

```
┌──────────────┐    ┌────────────────────┐    ┌──────────────────┐
│  PARAMETERS  │───▶│  SRISK ENGINE      │───▶│  OUTPUT MATRIX   │
│  • D, E, k   │    │                    │    │  • SRISK per i   │
│  • N (firms) │    │  LRMES = 1 -       │    │  • Total SRISK   │
│              │    │    exp(-17·MES)   │    │  • Top-5 Rank     │
│              │    │  SRISK = k·D -     │    │  • Concentr. HHI  │
│              │    │    (1-k)·E·(1-LRMES)│   └────────┬─────────┘
└──────────────┘    └────────────────────┘             │
                                                       ▼
                           ┌───────────────────────────────────────┐
                           │        VISUALIZATION LAYER            │
                           │  • SRISK Ranking (Horizontal Bar)    │
                           │  • Aggregate Gauge (KPI)             │
                           │  • Concentration (Donut)             │
                           │  • Firm Detail (Card + Mini Bar)     │
                           └───────────────────────────────────────┘
```

### Computation Timing

Full pipeline executes in **25ms** (Desk 14). $O(N)$ per-firm computation. MC simulations for LRMES estimation use 10K scenarios.
