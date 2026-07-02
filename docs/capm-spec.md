# CAPM — Technical Specification

> **Domain:** Macro & Cross-Sectional Factor Models
> **Engine:** Single-Factor OLS Regression Framework with Market Risk Premium
> **Version:** 1.0.0

---

## 📊 1. The Mathematical Core

The Capital Asset Pricing Model (CAPM) establishes a linear relationship between the expected return of a security and its systematic risk as measured by beta. It decomposes total return into a risk-free compensation component and a market risk premium scaled by the asset's sensitivity to market movements.

### Step A: Expected Return Decomposition

$$E(R_i) = R_f + \beta_i (E(R_m) - R_f)$$

1. **$E(R_i)$** — Expected return of asset $i$
2. **$R_f$** — Risk-free rate (default: 4%), representing the time value of money
3. **$\beta_i$** — Asset $i$'s sensitivity to market returns (default: 1.2)
4. **$E(R_m)$** — Expected return of the market portfolio (default: 9%)
5. **$(E(R_m) - R_f)$** — Market risk premium, the excess return for bearing systematic risk

### Step B: OLS Estimation

The single-factor model is estimated via Ordinary Least Squares over historical returns:

$$R_i(t) - R_f = \alpha_i + \beta_i (R_m(t) - R_f) + \varepsilon_i(t)$$

where $\varepsilon_i(t) \sim N(0, \sigma_{\varepsilon}^2)$ is the idiosyncratic error and $\alpha_i$ is Jensen's alpha (excess return unexplained by market exposure).

---

## ⚙️ 2. What It Needs (The Input Parameters)

### A. Factor & Risk Controls

| Parameter | Symbol | Domain | Default | Description |
|-----------|--------|--------|---------|-------------|
| **Risk-Free Rate** | $R_f$ | $[0.00, 0.10]$ | $0.04$ | Baseline return on risk-free assets |
| **Beta** | $\beta_i$ | $[-2.0, 3.0]$ | $1.2$ | Market sensitivity coefficient |
| **Market Return** | $E(R_m)$ | $[-0.10, 0.20]$ | $0.09$ | Expected return of the broad market index |

### B. Strategic Controls (Desk 4 — Risk & Factor)

| Parameter | Symbol | Domain | Default | Description |
|-----------|--------|--------|---------|-------------|
| **Alpha (Jensen's)** | $\alpha_i$ | $[-0.05, 0.05]$ | $0.00$ | Excess return unexplained by market exposure |
| **Idiosyncratic Volatility** | $\sigma_{\varepsilon}$ | $[0.01, 0.20]$ | $0.05$ | Residual return volatility not captured by beta |

---

## 📈 3. What It Shows After Execution (The Detailed Output)

### A) Factor Decomposition Table

| Metric | Formula | Interpretation |
|--------|---------|----------------|
| **Expected Return** | $R_f + \beta_i(E(R_m)-R_f)$ | Equilibrium expected return under CAPM |
| **Market Risk Premium** | $E(R_m) - R_f$ | Compensation per unit of market risk |
| **Beta (β)** | $\text{Cov}(R_i, R_m) / \text{Var}(R_m)$ | Systematic risk exposure — coefficient supplied by user |
| **Jensen's Alpha (α)** | $E(R_i) - [R_f + \beta_i(E(R_m)-R_f)]$ | Risk-adjusted excess return (zero for well-priced assets) |
| **R² Fit** | $\beta_i^2 \sigma_m^2 / (\beta_i^2 \sigma_m^2 + \sigma_{\varepsilon}^2)$ | Proportion of variance explained by market exposure |

---

## 🎨 4. The Live Output Animation (Right Panel)

A Security Market Line (SML) plot spanning $\beta$ from 0 to 2.5 with the current asset positioned along the line. A secondary histogram shows the residual return distribution.

### The Interaction Physics

Adjusting $\beta$ rotates the asset's position along the SML — higher $\beta$ walks the point upward along the regression line. Changing $R_f$ shifts the SML intercept vertically. Moving $E(R_m)$ changes the slope, tilting the entire SML.

---

## 🔄 Engine Architecture & Data Flow

```
┌─────────────────────────────────────────────────────────────┐
│                   CAPM ENGINE DATA FLOW                      │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│  ┌──────────────┐     ┌──────────────┐     ┌───────────┐   │
│  │  PARAMETER   │────▶│  OLS         │────▶│  EXPECTED │   │
│  │  CONTROLS    │     │  REGRESSOR   │     │  RETURN   │   │
│  │  • R_f, β    │     │  E(R_i)-R_f  │     │  FORMULA  │   │
│  │  • E(R_m)    │     │  = β·MRP+α   │     │  E(R_i)=  │   │
│  │  • α, σ_ε    │     │  + ε         │     │  R_f+β·MRP│   │
│  └──────────────┘     └──────────────┘     └─────┬─────┘   │
│         │                                         │        │
│         │  ┌───────────────────────────────────────┘        │
│         │  ▼                                               │
│         │  ┌──────────────────────────────────────────┐    │
│         └─▶│         OUTPUT MATRIX                    │    │
│            │  ┌──────────┬───────────────────────┐    │    │
│            │  │Expected  │Factor Decomposition   │    │    │
│            │  │Return    │& R² Fit               │    │    │
│            │  └──────────┴───────────────────────┘    │    │
│            └──────────────────────┬───────────────────┘    │
│                                  ▼                        │
│            ┌──────────────────────────────────────────┐    │
│            │       VISUALIZATION LAYER                │    │
│            │  • SML Plot: E(R) vs β (Recharts Line)  │    │
│            │  • Residual Histogram (BarChart)         │    │
│            └──────────────────────────────────────────┘    │
│                                                             │
└─────────────────────────────────────────────────────────────┘
```

### Computation Timing

**5ms** — Single-pass OLS in closed form; no iteration or convergence loop required. All outputs update synchronously on parameter change via `useMemo`.

