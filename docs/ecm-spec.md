# ECM — Technical Specification

> **Domain:** Statistical Arbitrage & Econometrics
> **Engine:** Error Correction Model — Cointegration & Long-Run Equilibrium
> **Version:** 1.0.0

---

## 📊 1. The Mathematical Core

### Step A: Cointegrating Vector via Engle-Granger

For two $I(1)$ series $X_t$ and $Y_t$, test for cointegration via the static regression:

$$Y_t = \beta_0 + \beta_1 X_t + u_t$$

The residuals $\hat{u}_t = Y_t - \hat{\beta}_0 - \hat{\beta}_1 X_t$ are tested for stationarity using the ADF test. If $u_t \sim I(0)$, the pair is cointegrated.

### Step B: The VECM($p$) Representation

The vector error correction model expresses first differences as a function of the lagged equilibrium error and lagged short-run dynamics:

$$\Delta \mathbf{X}_t = \mathbf{\Pi} \mathbf{X}_{t-1} + \sum_{i=1}^{p-1} \mathbf{\Gamma}_i \Delta \mathbf{X}_{t-i} + \boldsymbol{\varepsilon}_t$$

where $\mathbf{\Pi} = \boldsymbol{\alpha}\boldsymbol{\beta}'$ is the $K \times K$ long-run impact matrix. The rank $r$ of $\mathbf{\Pi}$ determines the number of cointegrating relationships (Johansen trace test).

### Step C: Speed of Adjustment

The $\boldsymbol{\alpha}$ matrix contains the adjustment coefficients — the speed at which each variable reverts toward the long-run equilibrium after a deviation. Values closer to $-1$ indicate faster correction.

---

## ⚙️ 2. What Data It Needs (The Input Parameters)

| Parameter | Symbol | Domain | Default | Description |
|-----------|--------|--------|---------|-------------|
| **Cointegration Rank** | $r$ | $[0, K-1]$ | $1$ | Number of cointegrating vectors under Johansen |
| **Lag Length (VECM)** | $p$ | $[1, 8]$ | $2$ | Total lags in underlying VAR |
| **Variables** | $K$ | $[2, 5]$ | $2$ | Dimension of the cointegrated system |
| **Alias** | — | — | `VECM` | Internal routing key |

---

## 📈 3. What It Shows After Execution (The Detailed Output)

| Metric | Formula | Interpretation |
|--------|---------|----------------|
| **Cointegrating Vector** | $\hat{\boldsymbol{\beta}}$ | Long-run equilibrium weights |
| **Adjustment Speed** | $\hat{\boldsymbol{\alpha}}$ | Reversion rate toward equilibrium |
| **Johansen Trace Stat** | $\displaystyle -T\sum_{i=r+1}^{K}\ln(1-\hat{\lambda}_i)$ | Test statistic for cointegration rank |
| **Half-Life of Mean Reversion** | $\displaystyle \frac{\ln(0.5)}{\ln(1+\alpha)}$ | Time to halve a deviation from equilibrium |

---

## 🎨 4. The Live Output Animation (Right Panel)

### The Interaction Physics

**1. Spread & Equilibrium (240px):** A line chart of the cointegrating spread $Y_t - \hat{\beta}_1 X_t$ (white line) with its long-run mean (dashed cyan) and $\pm 2\sigma$ bands (translucent fill). Crossing the bands signals a statistically significant deviation. Increasing $r$ adds additional spread layers.

**2. Adjustment Dynamics (180px):** A phase-plot of $\Delta X_t$ vs the lagged residual $\hat{u}_{t-1}$. The slope of the best-fit line equals $\alpha$ — a steeper negative slope indicates faster error correction.

**3. Johansen Eigenvalue Spectrum (120px):** A bar chart of sorted eigenvalues $\hat{\lambda}_1, \dots, \hat{\lambda}_K$ with the critical value threshold overlaid. Bars above the line indicate significant cointegrating relationships.

**4. Pair Trading Signals (80px):** A compact table flagging current z-score of the spread and suggested positioning (long/short) with a z-score threshold.

---

## 🔄 Engine Architecture & Data Flow

```
┌─────────────────────────────────────────────────────────────────────┐
│                  ECM ENGINE DATA FLOW                                 │
├─────────────────────────────────────────────────────────────────────┤
│                                                                     │
│  ┌──────────────┐     ┌──────────────────┐     ┌───────────────┐   │
│  │  PARAMETER   │────▶│  COINTEGRATION   │────▶│  VECM         │   │
│  │  CONTROLS    │     │  ESTIMATOR       │     │  ESTIMATION   │   │
│  │  • r, p, K   │     │  • Engle-Granger │     │  • Π = αβ'    │   │
│  │  • alias     │     │  • Johansen trace│     │  • Γ matrices  │   │
│  └──────────────┘     │  • ADF on resid  │     └───────┬───────┘   │
│                       └──────────────────┘             │           │
│                              │                         ▼           │
│                              ▼          ┌────────────────────────┐  │
│                       ┌──────────────┐  │   VISUALIZATION LAYER  │  │
│                       │  HALF-LIFE   │──▶  • Spread + bands      │  │
│                       │  COMPUTATION │  │  • Phase diagram       │  │
│                       └──────────────┘  │  • Eigenvalue bars     │  │
│                                          │  • Z-score signals     │  │
│                                          └────────────────────────┘  │
│                                                                     │
└─────────────────────────────────────────────────────────────────────┘
```

### Computation Timing

The Johansen trace test and VECM estimation complete in **25ms** for up to 5 variables and 500 daily observations. The Engle-Granger two-step is faster (~5ms) but the full Johansen MLE is used by default for rank determination.
