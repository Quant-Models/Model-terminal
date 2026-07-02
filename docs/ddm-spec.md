# Dividend Discount Model (DDM) — Technical Specification

> **Domain:** Macro & Cross-Sectional Factor Models
> **Engine:** Gordon Growth Model with Terminal Value Discounting
> **Version:** 1.0.0

---

## 📊 1. The Mathematical Core

The Dividend Discount Model (DDM) values an equity instrument as the present value of all expected future dividends. The Gordon Growth variant assumes dividends grow at a constant perpetual rate, collapsing the infinite sum into a single closed-form valuation.

### Step A: Present Value of a Perpetual Growing Annuity

$$V_0 = \frac{D_1}{r - g}$$

1. **$V_0$** — Intrinsic value of the equity at time 0
2. **$D_1$** — Expected dividend in the next period: $D_1 = \text{EPS} \times \text{payout ratio}$ (default EPS = \$5.00)
3. **$r$** — Required rate of return (discount rate, default: 9%)
4. **$g$** — Perpetual dividend growth rate (default: 5%)
5. **Constraint:** $r > g$ — otherwise the model produces infinite or negative value

### Step B: Multi-Stage Extension

For finite high-growth periods followed by terminal stable growth:

$$V_0 = \sum_{t=1}^{n} \frac{D_0(1+g_h)^t}{(1+r)^t} + \frac{D_n(1+g_t)}{(r - g_t)(1+r)^n}$$

where $g_h$ is the high-growth rate, $g_t$ is the terminal growth rate (default: 2%), and $n$ is the number of high-growth years.

---

## ⚙️ 2. What It Needs (The Input Parameters)

### A. Valuation Inputs

| Parameter | Symbol | Domain | Default | Description |
|-----------|--------|--------|---------|-------------|
| **Earnings Per Share** | $\text{EPS}$ | $[0.50, 50.00]$ | $5.00$ | Current annual earnings per share |
| **Growth Rate** | $g$ | $[0.00, 0.15]$ | $0.05$ | Expected perpetual dividend growth rate |
| **Discount Rate** | $r$ | $[0.05, 0.20]$ | $0.09$ | Required rate of return (cost of equity) |
| **Terminal Growth** | $g_t$ | $[0.00, 0.05]$ | $0.02$ | Stable long-run growth rate (multi-stage only) |

### B. Strategic Controls (Desk 9 — Portfolio Optimization)

| Parameter | Symbol | Domain | Default | Description |
|-----------|--------|--------|---------|-------------|
| **High-Growth Years** | $n$ | $[1, 20]$ | $5$ | Duration of the high-growth phase |
| **Payout Ratio** | $b$ | $[0.20, 1.00]$ | $0.60$ | Fraction of EPS paid as dividends |

---

## 📈 3. What It Shows After Execution (The Detailed Output)

### A) Valuation Metrics

| Metric | Formula | Interpretation |
|--------|---------|----------------|
| **Intrinsic Value ($V_0$)** | $D_1 / (r - g)$ | Fair value per share under Gordon Growth |
| **Dividend Yield** | $D_1 / V_0$ | Expected dividend return at intrinsic price |
| **Implied P/E** | $V_0 / \text{EPS}$ | Price-to-earnings multiple consistent with DDM |
| **Present Value of TV** | $\text{TV} / (1+r)^n$ | Contribution of terminal value to total fair value |

---

## 🎨 4. The Live Output Animation (Right Panel)

A waterfall chart decomposing fair value into discrete dividend PV contributions plus terminal value. A secondary sensitivity matrix (5×5 heatmap) shows $V_0$ across varying $r$ and $g$.

### The Interaction Physics

Increasing $g$ raises all future dividend projections, lifting the waterfall's later bars and the terminal value block. Raising $r$ discounts future cash flows more heavily, compressing the later stages and reducing total $V_0$. The constraint $r > g$ is enforced; violating it triggers a visual warning.

---

## 🔄 Engine Architecture & Data Flow

```
┌─────────────────────────────────────────────────────────────┐
│                    DDM ENGINE DATA FLOW                      │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│  ┌──────────────┐     ┌──────────────┐     ┌───────────┐   │
│  │  PARAMETER   │────▶│  DIVIDEND    │────▶│  PRESENT  │   │
│  │  CONTROLS    │     │  PROJECTOR   │     │  VALUE    │   │
│  │  • EPS       │     │  D_t = D_0   │     │  SUMMATOR │   │
│  │  • g, r      │     │  · (1+g)^t   │     │  V_0 =    │   │
│  │  • g_t, n    │     │              │     │  Σ PV(D_t) │  │
│  │  • b(ratio)  │     │              │     │  + TV     │   │
│  └──────────────┘     └──────────────┘     └─────┬─────┘   │
│         │                                         │        │
│         ▼                                         ▼        │
│  ┌────────────────────────────────────────────────────┐     │
│  │               OUTPUT MATRIX                        │     │
│  │  ┌──────────┬───────────────┬────────────────┐     │     │
│  │  │Intrinsic │Dividend       │Implied         │     │     │
│  │  │Value V_0 │Yield          │P/E Ratio       │     │     │
│  │  └──────────┴───────────────┴────────────────┘     │     │
│  └──────────────────────┬─────────────────────────────┘     │
│                         ▼                                   │
│  ┌────────────────────────────────────────────────────┐     │
│  │         VISUALIZATION LAYER                        │     │
│  │  • Dividend PV Waterfall (WaterfallChart)         │     │
│  │  • Sensitivity Heatmap: V_0(r, g) (Heatmap)      │     │
│  └────────────────────────────────────────────────────┘     │
│                                                             │
└─────────────────────────────────────────────────────────────┘
```

### Computation Timing

**4ms** — Closed-form Gordon Growth for perpetual stage; $O(n)$ summation for multi-stage. No iteration or convergence required.

