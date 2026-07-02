# CoVaR Systemic Interdependence — Technical Specification

> **Domain:** Climate Risk & Systemic Contagion
> **Engine:** Conditional Value-at-Risk for Financial Network Linkages
> **Version:** 1.0.0

---

## 📊 1. The Mathematical Core

CoVaR measures systemic interdependence — the VaR of the financial system conditional on a specific institution being in distress:

$$\text{Pr}(X^j \leq \text{CoVaR}_q^{j|i} \mid X^i = \text{VaR}_q^i) = q$$

The systemic contribution $\Delta\text{CoVaR}$ isolates the marginal effect:

$$\Delta\text{CoVaR}_q^{j|i} = \beta^{j|i} \cdot (\text{VaR}_q^i - \text{VaR}_{50}^i)$$

where $\beta^{j|i}$ is estimated from quantile regression of system returns $X^j$ on institution returns $X^i$:

$$X_q^j = \alpha_q^{j|i} + \beta_q^{j|i} X^i + \epsilon_q^{j|i}$$

A large $\Delta\text{CoVaR}$ indicates the institution's distress materially amplifies system-wide risk.

---

## ⚙️ 2. What Data It Needs (The Input Parameters)

| Parameter | Symbol | Domain | Default | Description |
|-----------|--------|--------|---------|-------------|
| **Quantile Level** | $q$ | $[0.01, 0.25]$ | $0.05$ | VaR/CoVaR confidence level |
| **Number of Periods** | $T$ | $[50, 1000]$ | $250$ | Historical return observations |
| **Number of Firms** | $N$ | $[5, 100]$ | $30$ | Institutions in the network |

---

## 📈 3. What It Shows After Execution (The Detailed Output)

- $\Delta\text{CoVaR}$ ranking for all institutions
- Bilateral CoVaR matrix ($N \times N$ heatmap)
- Systemic risk ranking: firms sorted by $\Delta\text{CoVaR}$ contribution
- Quantile regression coefficients with standard errors

---

## 🎨 4. The Live Output Animation (Right Panel)

**1. ΔCoVaR Ranking (200px):** Horizontal bar chart of $\Delta\text{CoVaR}$ by firm. Bars colored by systemic importance — red (systemically important), amber, green.

**2. Network Heatmap (180px):** $N \times N$ heatmap of pairwise CoVaR values. Row = conditioned institution, column = system. Brighter = stronger contagion.

**3. Scatter & QR Fit (120px):** Scatter plot of $X^j$ vs $X^i$ with quantile regression line (solid) and OLS line (dashed). VaR thresholds marked.

**4. Time-Varying CoVaR (100px):** Rolling CoVaR estimate over the sample period (window = 60 periods). Trend line highlights increasing/decreasing interconnectedness.

---

## 🔄 Engine Architecture & Data Flow

```
┌──────────────┐    ┌────────────────────┐    ┌──────────────────┐
│  PARAMETERS  │───▶│  COVAR ENGINE      │───▶│  OUTPUT MATRIX   │
│  • q, T, N   │    │                    │    │  • ΔCoVaR rank   │
│  • X (returns)│   │  Quantile reg:     │    │  • Pairwise matrix│
│              │    │  Xₓʲ = α + β·Xⁱ   │    │  • QR Coeffs      │
│              │    │  ΔCoVaR = β·(VaRⁱ  │    │  • Systemic Rank  │
│              │    │    - VaR₅₀ⁱ)       │    └────────┬─────────┘
└──────────────┘    └────────────────────┘             │
                                                       ▼
                           ┌───────────────────────────────────────┐
                           │        VISUALIZATION LAYER            │
                           │  • ΔCoVaR Ranking (Horizontal Bar)   │
                           │  • Network Heatmap (Custom Grid)     │
                           │  • QR Scatter (Scatter + Lines)      │
                           │  • Rolling CoVaR (Line)              │
                           └───────────────────────────────────────┘
```

### Computation Timing

Full pipeline executes in **22ms** (Desk 14). $O(N^2)$ pairwise quantile regressions (interior point LP solver or ADMM).
