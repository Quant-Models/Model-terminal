# Free Cash Flow to the Firm (FCFF) — Technical Specification

> **Domain:** Macro & Cross-Sectional Factor Models
> **Engine:** Unlevered Free Cash Flow Projection with WACC Discounting
> **Version:** 1.0.0

---

## 📊 1. The Mathematical Core

The Free Cash Flow to the Firm model values the entire enterprise by discounting cash flows available to all capital providers (debt + equity) before leverage effects. It isolates operating performance from capital structure, making it the foundational model for DCF-based enterprise valuation.

### Step A: FCFF Derivation

$$\text{FCFF} = \text{EBIT}(1 - \tau) + \text{Dep} - \text{Capex} - \Delta\text{WC}$$

1. **$\text{EBIT}$** — Earnings Before Interest and Taxes (default: $100)
2. **$\tau$** — Corporate Tax Rate (default: 25%)
3. **$\text{EBIT}(1 - \tau)$** — Net Operating Profit After Tax (NOPAT)
4. **$\text{Dep}$** — Depreciation & Amortization (default: $15), non-cash add-back
5. **$\text{Capex}$** — Capital Expenditures (default: $20), reinvestment outflows
6. **$\Delta\text{WC}$** — Change in Working Capital (default: $5), operational cash absorption

### Step B: Enterprise Value via Discounted FCFF

$$V_0 = \sum_{t=1}^{n} \frac{\text{FCFF}_t}{(1 + \text{WACC})^t} + \frac{\text{TV}}{(1 + \text{WACC})^n}, \quad \text{TV} = \frac{\text{FCFF}_n (1 + g_t)}{\text{WACC} - g_t}$$

where WACC is the weighted average cost of capital (default: 8%) and $g_t$ is the terminal growth rate (default: 2%).

---

## ⚙️ 2. What It Needs (The Input Parameters)

### A. Operating & Cash Flow Inputs

| Parameter | Symbol | Domain | Default | Description |
|-----------|--------|--------|---------|-------------|
| **EBIT** | $\text{EBIT}$ | $[10, 500]$ | $100$ | Earnings before interest and taxes |
| **Tax Rate** | $\tau$ | $[0.00, 0.50]$ | $0.25$ | Effective corporate tax rate |
| **Capital Expenditure** | $\text{Capex}$ | $[0, 200]$ | $20$ | Cash spent on fixed asset acquisition |
| **Depreciation** | $\text{Dep}$ | $[0, 100]$ | $15$ | Non-cash expense add-back |
| **Working Capital Change** | $\Delta\text{WC}$ | $[-50, 50]$ | $5$ | Change in net working capital |

### B. Growth & Discounting (Desk 9 — Portfolio Optimization)

| Parameter | Symbol | Domain | Default | Description |
|-----------|--------|--------|---------|-------------|
| **Growth Rate** | $g$ | $[0.00, 0.15]$ | $0.05$ | Annual FCFF growth during projection |
| **WACC** | $\text{WACC}$ | $[0.05, 0.15]$ | $0.08$ | Weighted average cost of capital |
| **Terminal Growth** | $g_t$ | $[0.00, 0.05]$ | $0.02$ | Perpetual growth rate |
| **Projection Years** | $n$ | $[1, 30]$ | $10$ | Explicit forecast horizon |

---

## 📈 3. What It Shows After Execution (The Detailed Output)

### A) Enterprise Value Metrics

| Metric | Formula | Interpretation |
|--------|---------|----------------|
| **Enterprise Value ($V_0$)** | $\sum \text{PV(FCFF)} + \text{PV(TV)}$ | Total firm value from unlevered cash flows |
| **NOPAT (Year 1)** | $\text{EBIT}(1 - \tau)$ | After-tax operating profit |
| **Unlevered FCFF (Year 1)** | $\text{EBIT}(1 - \tau) + \text{Dep} - \text{Capex} - \Delta\text{WC}$ | Operating free cash flow in year 1 |
| **TV % of Total** | $\text{PV(TV)} / V_0 \times 100$ | Terminal value's share of enterprise value |
| **Implied EV/EBIT** | $V_0 / \text{EBIT}$ | Enterprise multiple consistent with FCFF |

---

## 🎨 4. The Live Output Animation (Right Panel)

A waterfall chart showing the bridge from EBIT to FCFF (NOPAT + Dep - Capex - ΔWC). A second area chart projects FCFF over time with the terminal value annotated as a horizontal asymptote.

### The Interaction Physics

Raising the tax rate $\tau$ reduces NOPAT and all subsequent FCFF, lowering the waterfall's first bar. Increasing Capex or ΔWC reduces FCFF directly. WACC governs the discount rate — higher WACC compresses all PVs and reduces total enterprise value, with terminal value most sensitive to changes.

---

## 🔄 Engine Architecture & Data Flow

```
┌─────────────────────────────────────────────────────────────┐
│                   FCFF ENGINE DATA FLOW                      │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│  ┌──────────────┐     ┌──────────────┐     ┌───────────┐   │
│  │  PARAMETER   │────▶│  FCFF        │────▶│  PV       │   │
│  │  CONTROLS    │     │  BUILD-UP    │     │  DISCOUNT │   │
│  │  • EBIT      │     │  FCFF_t =    │     │  PV_t =   │   │
│  │  • τ, Capex  │     │  (EBIT(1-τ)  │     │  FCFF_t / │   │
│  │  • Dep, ΔWC  │     │  +Dep-Capex  │     │  (1+WACC)^t│  │
│  │  • g, WACC   │     │  -ΔWC)·(1+g)^t│    │           │   │
│  │  • g_t, n    │     │              │     │           │   │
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
│            │  │Value V_0 │(Explicit vs TV)│EV/EBIT │  │    │
│            │  └──────────┴───────────────┴────────┘  │    │
│            └──────────────────────┬───────────────────┘    │
│                                  ▼                        │
│            ┌──────────────────────────────────────────┐    │
│            │         VISUALIZATION LAYER              │    │
│            │  • EBIT-to-FCFF Waterfall (Waterfall)   │    │
│            │  • FCFF Projection Area (AreaChart)     │    │
│            └──────────────────────────────────────────┘    │
│                                                             │
└─────────────────────────────────────────────────────────────┘
```

### Computation Timing

**6ms** — $O(n)$ FCFF projection and WACC discounting. Single terminal value computation. All outputs update synchronously on parameter change via `useMemo`.

