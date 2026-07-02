# Discounted Cash Flow (DCF) — Technical Specification

> **Domain:** Macro & Cross-Sectional Factor Models
> **Engine:** Enterprise Free Cash Flow Projection with Terminal Value Discounting
> **Version:** 1.0.0

---

## 📊 1. The Mathematical Core

The Discounted Cash Flow model values an enterprise as the sum of all future free cash flows to the firm (FCFF) discounted at the weighted average cost of capital (WACC). A terminal value captures all cash flows beyond the explicit projection horizon.

### Step A: Enterprise Value via Discounted FCFF

$$V_0 = \sum_{t=1}^{n} \frac{\text{FCFF}_t}{(1 + \text{WACC})^t} + \frac{\text{TV}}{(1 + \text{WACC})^n}$$

1. **$V_0$** — Enterprise Value at time 0 (sum of discounted FCFF)
2. **$\text{FCFF}_t$** — Free cash flow to the firm in year $t$, growing at $g$ from the base FCFF (default: $100)
3. **$\text{WACC}$** — Weighted average cost of capital (default: 8%)
4. **$n$** — Explicit projection horizon in years (default: 10)
5. **$\text{TV}$** — Terminal value at year $n$

### Step B: Terminal Value (Gordon Growth Perpetuity)

$$\text{TV} = \frac{\text{FCFF}_n \cdot (1 + g_t)}{\text{WACC} - g_t}$$

where $g_t$ is the terminal growth rate (default: 2%) and the constraint $\text{WACC} > g_t$ is enforced.

---

## ⚙️ 2. What It Needs (The Input Parameters)

### A. Free Cash Flow & Growth Inputs

| Parameter | Symbol | Domain | Default | Description |
|-----------|--------|--------|---------|-------------|
| **Base FCFF** | $\text{FCFF}_0$ | $[10, 1000]$ | $100$ | Current-year free cash flow to the firm |
| **Growth Rate** | $g$ | $[0.00, 0.15]$ | $0.05$ | Annual FCFF growth in the projection period |
| **WACC** | $\text{WACC}$ | $[0.05, 0.15]$ | $0.08$ | Weighted average cost of capital |
| **Terminal Growth** | $g_t$ | $[0.00, 0.05]$ | $0.02$ | Perpetual growth rate after $n$ |
| **Projection Years** | $n$ | $[1, 30]$ | $10$ | Length of the explicit FCFF forecast horizon |

### B. Strategic Controls (Desk 9 — Portfolio Optimization)

| Parameter | Symbol | Domain | Default | Description |
|-----------|--------|--------|---------|-------------|
| **Discount Method** | — | {Mid-Year, End-Year} | End-Year | Timing convention for PV discounting |

---

## 📈 3. What It Shows After Execution (The Detailed Output)

### A) Enterprise Value Decomposition

| Metric | Formula | Interpretation |
|--------|---------|----------------|
| **Enterprise Value ($V_0$)** | $\sum \text{PV(FCFF)} + \text{PV(TV)}$ | Total discounted value of all future cash flows |
| **PV of Explicit FCFF** | $\sum_{t=1}^n \text{FCFF}_0(1+g)^t / (1+\text{WACC})^t$ | Value contribution from the forecast horizon |
| **PV of Terminal Value** | $\text{TV} / (1+\text{WACC})^n$ | Value contribution from the perpetuity stage |
| **TV % of Total** | $\text{PV(TV)} / V_0 \times 100$ | Terminal value's share of total enterprise value |
| **Implied EV/FCFF** | $V_0 / \text{FCFF}_0$ | Valuation multiple consistent with DCF assumptions |

---

## 🎨 4. The Live Output Animation (Right Panel)

A two-section visualization with an area chart of projected FCFF (stacked by explicit vs. terminal periods) and a donut chart showing the PV composition split.

### The Interaction Physics

Raising WACC compresses all future PVs, shrinking the area chart downward and shifting the donut split toward terminal value dominance. Extending $n$ adds more explicit years, reducing the terminal value's relative weight. Increasing $g_t$ inflates the terminal value, potentially dominating the donut chart.

---

## 🔄 Engine Architecture & Data Flow

```
┌─────────────────────────────────────────────────────────────┐
│                    DCF ENGINE DATA FLOW                      │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│  ┌──────────────┐     ┌──────────────┐     ┌───────────┐   │
│  │  PARAMETER   │────▶│  FCFF        │────▶│  PV       │   │
│  │  CONTROLS    │     │  PROJECTOR   │     │  CALC     │   │
│  │  • FCFF_0    │     │  FCFF_t =    │     │  PV_t =   │   │
│  │  • g, WACC   │     │  FCFF_0      │     │  FCFF_t / │   │
│  │  • g_t, n    │     │  · (1+g)^t   │     │  (1+WACC)^t│  │
│  └──────────────┘     └──────────────┘     └──────┬────┘   │
│         │                                         │        │
│         │  ┌───────────────────────────────────────┘        │
│         │  ▼                                               │
│         │  ┌──────────────────────────────────────────┐    │
│         └─▶│    TERMINAL VALUE & ENTERPRISE VALUE     │    │
│            │  TV = FCFF_n·(1+g_t)/(WACC-g_t)         │    │
│            │  V_0 = Σ PV_t + PV(TV)                  │    │
│            └──────────────────────┬───────────────────┘    │
│                                  ▼                        │
│            ┌──────────────────────────────────────────┐    │
│            │         OUTPUT MATRIX                    │    │
│            │  ┌──────────┬───────────────┬────────┐  │    │
│            │  │Enterprise│PV Split       │Implied │  │    │
│            │  │Value V_0 │(Explicit vs TV)│EV Multiple│  │
│            │  └──────────┴───────────────┴────────┘  │    │
│            └──────────────────────┬───────────────────┘    │
│                                  ▼                        │
│            ┌──────────────────────────────────────────┐    │
│            │         VISUALIZATION LAYER              │    │
│            │  • Projected FCFF Area Chart (Area)     │    │
│            │  • PV Composition Donut (PieChart)      │    │
│            └──────────────────────────────────────────┘    │
│                                                             │
└─────────────────────────────────────────────────────────────┘
```

### Computation Timing

**6ms** — $O(n)$ forward projection for $n \leq 30$ years, single terminal value computation. Closed-form WACC discounting with no iterative solving.

