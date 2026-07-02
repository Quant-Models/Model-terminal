# Fama-French 3-Factor Model (FF3) — Technical Specification

> **Domain:** Macro & Cross-Sectional Factor Models
> **Engine:** Multi-Factor Time-Series OLS on Factor-Mimicking Portfolios
> **Version:** 1.0.0

---

## 📊 1. The Mathematical Core

The Fama-French 3-Factor Model extends CAPM by adding two additional risk factors: size (SMB) and value (HML). It attributes excess returns to market exposure, a small-cap premium, and a value premium, estimated via time-series Ordinary Least Squares regression.

### Step A: Three-Factor Return Decomposition

$$E(R_i) - R_f = \beta_{mkt}(R_m - R_f) + \beta_{smb} \cdot \text{SMB} + \beta_{hml} \cdot \text{HML}$$

1. **$E(R_i) - R_f$** — Expected excess return of asset $i$ over the risk-free rate
2. **$R_m - R_f$** — Market risk premium (excess return of the broad market)
3. **$\text{SMB}$** — Small Minus Big: return spread between small-cap and large-cap portfolios
4. **$\text{HML}$** — High Minus Low: return spread between high book-to-market (value) and low book-to-market (growth) portfolios
5. **$\beta_{mkt}, \beta_{smb}, \beta_{hml}$** — Factor loadings (sensitivities) estimated via OLS

### Step B: OLS Estimation Framework

$$\min_{\beta} \sum_{t=1}^{T} \left[ (R_i(t) - R_f(t)) - \beta_{mkt}(R_m(t) - R_f(t)) - \beta_{smb}\text{SMB}(t) - \beta_{hml}\text{HML}(t) \right]^2$$

---

## ⚙️ 2. What It Needs (The Input Parameters)

### A. Factor Portfolio Returns

| Parameter | Symbol | Domain | Default | Description |
|-----------|--------|--------|---------|-------------|
| **Risk-Free Rate** | $r_f$ | $[0.00, 0.10]$ | $0.02$ | Aliased from FAMA_FRENCH_5 — baseline risk-free return |
| **Market Excess** | $mkt\_rf$ | $[-0.10, 0.20]$ | $0.06$ | Market return minus risk-free rate |
| **SMB Return** | $smb$ | $[-0.08, 0.08]$ | $0.02$ | Small-cap minus large-cap factor return |
| **HML Return** | $hml$ | $[-0.08, 0.08]$ | $0.02$ | Value minus growth factor return |

### B. Strategic Controls (Desk 4 — Risk & Factor)

| Parameter | Symbol | Domain | Default | Description |
|-----------|--------|--------|---------|-------------|
| **Estimation Window** | $T$ | $[24, 120]$ | $60$ | Number of monthly observations for OLS estimation |

---

## 📈 3. What It Shows After Execution (The Detailed Output)

### A) Factor Loading Estimates

| Metric | Formula | Interpretation |
|--------|---------|----------------|
| **Market Beta ($\hat{\beta}_{mkt}$)** | OLS coefficient on $R_m-R_f$ | Systematic market risk exposure |
| **Size Loading ($\hat{\beta}_{smb}$)** | OLS coefficient on SMB | Premium for small-cap exposure (positive = small-cap tilt) |
| **Value Loading ($\hat{\beta}_{hml}$)** | OLS coefficient on HML | Premium for value exposure (positive = value tilt) |
| **Model R²** | $1 - \text{SSR}/\text{SST}$ | Proportion of excess return variance explained by the three factors |

---

## 🎨 4. The Live Output Animation (Right Panel)

A multi-axis time-series chart showing actual vs. fitted excess returns. A secondary bar chart displays relative factor contribution to total expected return.

### The Interaction Physics

Adjusting $mkt\_rf$ scales the entire market risk premium component. Changing SMB or HML re-weights the size and value contributions, tilting the bar chart composition. Toggling the estimation window alters the regression's statistical precision (standard errors shrink with more observations).

---

## 🔄 Engine Architecture & Data Flow

```
┌─────────────────────────────────────────────────────────────┐
│                  FF3 ENGINE DATA FLOW                        │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│  ┌──────────────┐     ┌──────────────┐     ┌───────────┐   │
│  │  PARAMETER   │────▶│  MULTI-FACTOR│────▶│  OLS      │   │
│  │  CONTROLS    │     │  REGRESSION  │     │  SOLVER   │   │
│  │  • rf        │     │  Y = X·β + ε │     │  β̂ = (X'X)⁻¹│  │
│  │  • mkt_rf    │     │  X = [MRP    │     │  · X'Y    │   │
│  │  • smb, hml  │     │       SMB    │     │           │   │
│  │  • T window  │     │       HML]   │     │           │   │
│  └──────────────┘     └──────────────┘     └─────┬─────┘   │
│         │                                         │        │
│         ▼                                         ▼        │
│  ┌────────────────────────────────────────────────────┐     │
│  │               OUTPUT MATRIX                        │     │
│  │  ┌──────────┬───────────────┬────────────────┐     │     │
│  │  │Factor    │R² & Adj-R²   │Residual        │     │     │
│  │  │Loadings  │Fit Statistics│Std Error       │     │     │
│  │  └──────────┴───────────────┴────────────────┘     │     │
│  └──────────────────────┬─────────────────────────────┘     │
│                         ▼                                   │
│  ┌────────────────────────────────────────────────────┐     │
│  │         VISUALIZATION LAYER                        │     │
│  │  • Actual vs Fitted Time-Series (Recharts Line)   │     │
│  │  • Factor Contribution Bar Chart                   │     │
│  └────────────────────────────────────────────────────┘     │
│                                                             │
└─────────────────────────────────────────────────────────────┘
```

### Computation Timing

**8ms** — Standard OLS with 3 regressors and up to 120 monthly observations. Closed-form matrix inversion via $(X'X)^{-1}X'Y$ with no iterative refinement.

