# Fama-French 5-Factor Model (FF5) — Technical Specification

> **Domain:** Macro & Cross-Sectional Factor Models
> **Engine:** Multi-Factor Time-Series OLS on Five Factor-Mimicking Portfolios
> **Version:** 1.0.0

---

## 📊 1. The Mathematical Core

The Fama-French 5-Factor Model expands the 3-factor framework with two additional risk dimensions: profitability (RMW) and investment (CMA). This provides a more comprehensive decomposition of cross-sectional return variation by controlling for operating performance and corporate investment patterns.

### Step A: Five-Factor Return Decomposition

$$E(R_i) - R_f = \beta_1(R_m - R_f) + \beta_2 \cdot \text{SMB} + \beta_3 \cdot \text{HML} + \beta_4 \cdot \text{RMW} + \beta_5 \cdot \text{CMA}$$

1. **$E(R_i) - R_f$** — Expected excess return of asset $i$
2. **$R_m - R_f$** — Market risk premium contribution
3. **$\text{SMB}$** — Small Minus Big: size premium
4. **$\text{HML}$** — High Minus Low: value premium
5. **$\text{RMW}$** — Robust Minus Weak: profitability premium (high operating profitability minus low)
6. **$\text{CMA}$** — Conservative Minus Aggressive: investment premium (low investment minus high)
7. **$\beta_1$ through $\beta_5$** — Factor loadings estimated via multi-variate OLS

### Step B: OLS Estimation Framework

$$\hat{\beta} = (X'X)^{-1}X'Y, \quad X = [\mathbf{1}, R_m-R_f, \text{SMB}, \text{HML}, \text{RMW}, \text{CMA}]$$

---

## ⚙️ 2. What It Needs (The Input Parameters)

### A. Factor Portfolio Returns

| Parameter | Symbol | Domain | Default | Description |
|-----------|--------|--------|---------|-------------|
| **Risk-Free Rate** | $rf$ | $[0.00, 0.10]$ | $0.02$ | Baseline risk-free return |
| **Market Excess** | $mkt\_rf$ | $[-0.10, 0.20]$ | $0.06$ | Market return minus risk-free |
| **SMB Return** | $smb$ | $[-0.08, 0.08]$ | $0.02$ | Size factor |
| **HML Return** | $hml$ | $[-0.08, 0.08]$ | $0.02$ | Value factor |
| **RMW Return** | $rmw$ | $[-0.08, 0.08]$ | $0.02$ | Profitability factor (Robust Minus Weak) |
| **CMA Return** | $cma$ | $[-0.08, 0.08]$ | $0.02$ | Investment factor (Conservative Minus Aggressive) |

### B. Strategic Controls (Desk 4 — Risk & Factor)

| Parameter | Symbol | Domain | Default | Description |
|-----------|--------|--------|---------|-------------|
| **Estimation Window** | $T$ | $[24, 120]$ | $60$ | Monthly observations for OLS |

---

## 📈 3. What It Shows After Execution (The Detailed Output)

### A) Factor Loading Estimates

| Metric | Formula | Interpretation |
|--------|---------|----------------|
| **Market Beta ($\hat{\beta}_1$)** | OLS on $R_m-R_f$ | Systematic market risk |
| **SMB Loading ($\hat{\beta}_2$)** | OLS on SMB | Size premium exposure |
| **HML Loading ($\hat{\beta}_3$)** | OLS on HML | Value premium exposure |
| **RMW Loading ($\hat{\beta}_4$)** | OLS on RMW | Profitability premium exposure |
| **CMA Loading ($\hat{\beta}_5$)** | OLS on CMA | Investment premium exposure |
| **Model R²** | $1 - \text{SSR}/\text{SST}$ | Variance explained by all five factors |
| **ΔR² from FF3** | $R^2_{FF5} - R^2_{FF3}$ | Incremental explanatory power of RMW and CMA |

---

## 🎨 4. The Live Output Animation (Right Panel)

A five-bar factor contribution chart alongside an actual-vs-fitted excess return time-series. A radar/spider chart shows the asset's factor profile across all five dimensions.

### The Interaction Physics

Adjusting any factor return shifts that factor's contribution bar. The radar chart expands or contracts along each axis proportionally. The R² delta from FF3 highlights whether profitability and investment factors add explanatory power.

---

## 🔄 Engine Architecture & Data Flow

```
┌─────────────────────────────────────────────────────────────┐
│                  FF5 ENGINE DATA FLOW                        │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│  ┌──────────────┐     ┌──────────────┐     ┌───────────┐   │
│  │  PARAMETER   │────▶│  5-FACTOR    │────▶│  OLS      │   │
│  │  CONTROLS    │     │  REGRESSION  │     │  SOLVER   │   │
│  │  • rf        │     │  Y = Xβ + ε  │     │  β̂ = (X'X)⁻¹│  │
│  │  • mkt_rf    │     │  X = [MRP    │     │  · X'Y    │   │
│  │  • smb,hml   │     │       SMB    │     │           │   │
│  │  • rmw,cma   │     │       HML    │     │           │   │
│  │  • T window  │     │       RMW    │     │           │   │
│  │              │     │       CMA]   │     │           │   │
│  └──────────────┘     └──────────────┘     └─────┬─────┘   │
│         │                                         │        │
│         ▼                                         ▼        │
│  ┌────────────────────────────────────────────────────┐     │
│  │               OUTPUT MATRIX                        │     │
│  │  ┌──────────┬───────────────┬────────────────┐     │     │
│  │  │ All 5   │R², Adj-R²,   │ ΔR² from FF3   │     │     │
│  │  │ Loadings│ Fit Stats     │ (FF5 - FF3)    │     │     │
│  │  └──────────┴───────────────┴────────────────┘     │     │
│  └──────────────────────┬─────────────────────────────┘     │
│                         ▼                                   │
│  ┌────────────────────────────────────────────────────┐     │
│  │         VISUALIZATION LAYER                        │     │
│  │  • Radar Chart — 5D Factor Profile                │     │
│  │  • Factor Contribution Horizontal Bars             │     │
│  │  • Time-Series: Actual vs Fitted (Line)           │     │
│  └────────────────────────────────────────────────────┘     │
│                                                             │
└─────────────────────────────────────────────────────────────┘
```

### Computation Timing

**12ms** — Standard OLS with 5 regressors. Matrix inversion cost scales as $O(k^3)$ where $k=5$, with up to 120 observations. No iterative refinement.

