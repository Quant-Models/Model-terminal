# GRANGER_CAUSALITY — Technical Specification

> **Domain:** Statistical Arbitrage & Econometrics
> **Engine:** Granger Causality Test — VAR-Based Predictive Inference
> **Version:** 1.0.0

---

## 📊 1. The Mathematical Core

### Step A: Restricted vs Unrestricted Regression

To test whether $Y$ Granger-causes $X$, compare the restricted model (without $Y$ lags) against the unrestricted model (with $Y$ lags):

Restricted: $$X_t = \alpha_0 + \sum_{i=1}^{p} \alpha_i X_{t-i} + \varepsilon_t$$

Unrestricted: $$X_t = \alpha_0 + \sum_{i=1}^{p} \alpha_i X_{t-i} + \sum_{i=1}^{p} \beta_i Y_{t-i} + \varepsilon_t$$

### Step B: F-Statistic

Under the null hypothesis $\beta_1 = \dots = \beta_p = 0$ (no Granger causality), the test statistic is:

$$F = \frac{(\text{RSS}_r - \text{RSS}_u) / p}{\text{RSS}_u / (T - 2p - 1)} \sim F_{p, T-2p-1}$$

### Step C: Log-Likelihood Ratio Variant

An alternative formulation based on variance reduction:

$$F_{Y \to X} = \ln\left(\frac{\text{Var}(\varepsilon_{\text{restricted}})}{\text{Var}(\varepsilon_{\text{unrestricted}})}\right)$$

A large value indicates that including $Y$ lags significantly reduces prediction error variance, implying Granger causality from $Y$ to $X$.

---

## ⚙️ 2. What Data It Needs (The Input Parameters)

| Parameter | Symbol | Domain | Default | Description |
|-----------|--------|--------|---------|-------------|
| **Max Lag** | $p$ | $[1, 10]$ | $5$ | Maximum lag length for both regressions |
| **Number of Series** | $n_{\text{series}}$ | $[2, 5]$ | $2$ | Dimension of the VAR system tested |
| **Significance Level** | $\alpha$ | $[0.01, 0.10]$ | $0.05$ | Threshold for rejecting the null |
| **Observation Window** | $n_{\text{days}}$ | $[30, 500]$ | $100$ | Number of observations used |

---

## 📈 3. What It Shows After Execution (The Detailed Output)

| Metric | Formula | Interpretation |
|--------|---------|----------------|
| **F-Statistic** | $F$ from restricted vs unrestricted | Higher values = stronger predictive power |
| **p-Value** | $P(F_{p, T-2p-1} > F_{\text{obs}})$ | Probability of observing result under null |
| **Direction Matrix** | $\mathbf{G}_{ij} = F_{j \to i}$ | $K \times K$ causality pair matrix |
| **Lag Selection AIC** | $\text{AIC}(p) = 2p - 2\ln(\hat{L})$ | Optimal lag chosen by minimium AIC |

---

## 🎨 4. The Live Output Animation (Right Panel)

### The Interaction Physics

**1. Causality Heatmap (260px):** A $K \times K$ grid where cell $(i,j)$ is colored by the F-statistic for "$j$ causes $i$". A green-to-red gradient: green (low, $p > \alpha$), amber (moderate), red (significant at $\alpha$). Dark diagonal (self-causation) is masked. Adjusting $p$ shifts the significance pattern — too few lags may miss delayed causality, too many lags reduces power.

**2. F-Statistic Bar Chart (140px):** Sorted bar chart of all pairwise F-statistics with a dashed horizontal line at the critical value $F_{\text{crit}, \alpha}$. Bars exceeding the line are flagged as significant.

**3. Impulse-Response Pair (120px):** A dual-line chart showing the actual $X_t$ (white) and the unrestricted model's fitted values (cyan). The gap represents the variance reduction attributable to $Y$ lags.

**4. Lag Selection Criterion (60px):** A line chart of AIC or BIC across lag values $1,\dots,p_{\max}$ with the minimum marked by a vertical dashed line.

---

## 🔄 Engine Architecture & Data Flow

```
┌─────────────────────────────────────────────────────────────────────┐
│              GRANGER CAUSALITY ENGINE DATA FLOW                       │
├─────────────────────────────────────────────────────────────────────┤
│                                                                     │
│  ┌──────────────┐     ┌──────────────────┐     ┌───────────────┐   │
│  │  PARAMETER   │────▶│  VAR ESTIMATION  │────▶│  F-TEST       │   │
│  │  CONTROLS    │     │  • lag matrix    │     │  • RSS pairs   │   │
│  │  • p, α     │     │  • restricted    │     │  • p-values    │   │
│  │  • nSeries   │     │  • unrestricted  │     │  • direction   │   │
│  │  • nDays     │     └──────────────────┘     │    matrix      │   │
│  └──────────────┘                              └───────┬───────┘   │
│         │                                               │           │
│         │  ┌─────────────────────────────────────────────┘           │
│         │  ▼                                                       │
│         │  ┌────────────────────────────────────────────────────┐   │
│         └─▶│              VISUALIZATION LAYER                   │   │
│            │  • Causality heatmap (K×K grid)                   │   │
│            │  • F-statistic bar chart + critical line          │   │
│            │  • Fitted vs actual overlay                       │   │
│            │  • AIC/BIC lag selection curve                    │   │
│            └────────────────────────────────────────────────────┘   │
│                                                                     │
└─────────────────────────────────────────────────────────────────────┘
```

### Computation Timing

For $K \leq 5$ series and $p \leq 10$ lags, the restricted/unrestricted OLS estimates complete in **10ms**. The F-test and p-value lookup add under 1ms. Lag selection via AIC iterates $p_{\max}$ models in a single pass.
