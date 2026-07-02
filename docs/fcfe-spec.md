# Free Cash Flow to Equity (FCFE) — Technical Specification

> **Domain:** Macro & Cross-Sectional Factor Models
> **Engine:** Levered Free Cash Flow Projection with Equity Discounting
> **Version:** 1.0.0

---

## 📊 1. The Mathematical Core

The Free Cash Flow to Equity model values equity directly by discounting cash flows available to common shareholders after all obligations — operating expenses, taxes, reinvestment, and debt servicing — are satisfied. It measures the cash that can be distributed to shareholders net of capital structure effects.

### Step A: FCFE Derivation

$$\text{FCFE} = \text{NI} + \text{Dep} - \text{Capex} - \Delta\text{WC} + \Delta\text{D}$$

1. **$\text{NI}$** — Net Income (default: $100), the bottom-line profit attributable to equity holders
2. **$\text{Dep}$** — Depreciation & Amortization (default: $15), a non-cash add-back
3. **$\text{Capex}$** — Capital Expenditures (default: $20), cash outflows for long-term assets
4. **$\Delta\text{WC}$** — Change in Working Capital (default: $0), cash tied up in operations
5. **$\Delta\text{D}$** — Net Debt Change (default: $5), new borrowing minus repayments

### Step B: Equity Value via Discounted FCFE

$$V_0 = \sum_{t=1}^{n} \frac{\text{FCFE}_t}{(1 + r_E)^t} + \frac{\text{TV}}{(1 + r_E)^n}, \quad \text{TV} = \frac{\text{FCFE}_n (1 + g_t)}{r_E - g_t}$$

where $r_E$ is the cost of equity (inferred from CAPM), $g_t$ is the terminal growth rate, and the constraint $r_E > g_t$ is enforced.

---

## ⚙️ 2. What It Needs (The Input Parameters)

### A. Cash Flow Components

| Parameter | Symbol | Domain | Default | Description |
|-----------|--------|--------|---------|-------------|
| **Net Income** | $\text{NI}$ | $[10, 500]$ | $100$ | Net profit attributable to equity holders |
| **Capital Expenditure** | $\text{Capex}$ | $[0, 200]$ | $20$ | Cash spent on fixed asset acquisition |
| **Depreciation** | $\text{Dep}$ | $[0, 100]$ | $15$ | Non-cash expense add-back |
| **Net Debt Change** | $\Delta\text{D}$ | $[-50, 50]$ | $5$ | New borrowing minus debt repayments |

### B. Growth & Discounting (Desk 9 — Portfolio Optimization)

| Parameter | Symbol | Domain | Default | Description |
|-----------|--------|--------|---------|-------------|
| **Growth Rate** | $g$ | $[0.00, 0.15]$ | $0.05$ | Annual FCFE growth during projection |
| **Cost of Equity** | $r_E$ | $[0.05, 0.20]$ | $0.09$ | Required return on equity capital |
| **Terminal Growth** | $g_t$ | $[0.00, 0.05]$ | $0.02$ | Perpetual FCFE growth rate |
| **Projection Years** | $n$ | $[1, 30]$ | $10$ | Explicit forecast horizon |

---

## 📈 3. What It Shows After Execution (The Detailed Output)

### A) Equity Value Metrics

| Metric | Formula | Interpretation |
|--------|---------|----------------|
| **Equity Value ($V_0$)** | $\sum \text{PV(FCFE)} + \text{PV(TV)}$ | Fair value of common equity |
| **Levered FCFE (Year 1)** | $\text{NI} + \text{Dep} - \text{Capex} - \Delta\text{WC} + \Delta\text{D}$ | Cash available to shareholders in year 1 |
| **TV % of Total** | $\text{PV(TV)} / V_0 \times 100$ | Terminal value's share of equity value |
| **Implied P/E** | $V_0 / \text{NI}$ | Price-to-earnings multiple consistent with FCFE |

---

## 🎨 4. The Live Output Animation (Right Panel)

A stacked bar chart decomposing each year's FCFE into its components (NI, Dep, Capex, ΔWC, ΔD). A second line chart shows cumulative discounted equity value building over the projection horizon.

### The Interaction Physics

Increasing Capex reduces all projected FCFE values, lowering the stacked bars and compressing equity value. Raising net debt change ($\Delta\text{D}$) boosts FCFE in the current year but signals future leverage. The cost of equity $r_E$ acts as the primary discounting mechanism — higher $r_E$ reduces all PVs, with terminal value taking the largest hit.

---

## 🔄 Engine Architecture & Data Flow

```
┌─────────────────────────────────────────────────────────────┐
│                   FCFE ENGINE DATA FLOW                      │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│  ┌──────────────┐     ┌──────────────┐     ┌───────────┐   │
│  │  PARAMETER   │────▶│  FCFE        │────▶│  PV       │   │
│  │  CONTROLS    │     │  BUILD-UP    │     │  DISCOUNT │   │
│  │  • NI        │     │  FCFE_t =    │     │  PV_t =   │   │
│  │  • Capex     │     │  (NI+Dep     │     │  FCFE_t / │   │
│  │  • Dep, ΔD  │     │  -Capex-ΔWC  │     │  (1+r_E)^t │  │
│  │  • g, r_E    │     │  +ΔD)·(1+g)^t│     │           │   │
│  │  • g_t, n    │     │              │     │           │   │
│  └──────────────┘     └──────────────┘     └──────┬────┘   │
│         │                                         │        │
│         │  ┌───────────────────────────────────────┘        │
│         │  ▼                                               │
│         │  ┌──────────────────────────────────────────┐    │
│         └─▶│    TERMINAL VALUE & EQUITY VALUE         │    │
│            │  TV = FCFE_n·(1+g_t)/(r_E-g_t)          │    │
│            │  V_0 = Σ PV_t + PV(TV)                  │    │
│            └──────────────────────┬───────────────────┘    │
│                                  ▼                        │
│            ┌──────────────────────────────────────────┐    │
│            │         OUTPUT MATRIX                    │    │
│            │  ┌──────────┬───────────────┬────────┐  │    │
│            │  │Equity    │PV Split       │Implied │  │    │
│            │  │Value V_0 │(Explicit vs TV)│P/E     │  │    │
│            │  └──────────┴───────────────┴────────┘  │    │
│            └──────────────────────┬───────────────────┘    │
│                                  ▼                        │
│            ┌──────────────────────────────────────────┐    │
│            │         VISUALIZATION LAYER              │    │
│            │  • FCFE Component Stacked Bars (Bar)    │    │
│            │  • Cumulative Equity Value Line (Line)  │    │
│            └──────────────────────────────────────────┘    │
│                                                             │
└─────────────────────────────────────────────────────────────┘
```

### Computation Timing

**6ms** — $O(n)$ FCFE projection and discounting. Single terminal value formula. All components update synchronously with no iterative loops.

