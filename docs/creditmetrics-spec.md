# CreditMetrics — Technical Specification

> **Domain:** Fixed Income & Structured Credit
> **Engine:** Portfolio Credit Value at Risk via Monte Carlo
> **Version:** 1.0.0

---

## 📊 1. The Mathematical Core

CreditMetrics simulates joint credit rating migrations and calculates the portfolio loss distribution. Loss for obligor $i$ given default:

$$L_i = E_i \cdot (1 - R_i)$$

Portfolio loss is the sum of individual losses across $N$ obligors. The Conditional Value at Risk at level $\alpha$:

$$\text{CVaR}_\alpha = \mathbb{E}[L \mid L \geq \text{VaR}_\alpha]$$

Correlation between defaults is modeled via a 1-factor Gaussian copula:

$$Z_i = \sqrt{\rho} \cdot M + \sqrt{1-\rho} \cdot \epsilon_i$$

where $M$ is the systematic factor and $\epsilon_i$ the idiosyncratic shock, $Z_i \sim N(0,1)$. Default occurs when $Z_i < \Phi^{-1}(p_i)$.

---

## ⚙️ 2. What Data It Needs (The Input Parameters)

| Parameter | Symbol | Domain | Default | Description |
|-----------|--------|--------|---------|-------------|
| **Default Probability** | $p$ | $[0.001, 0.5]$ | $0.02$ | Per-obligor annual PD |
| **Recovery Rate** | $R$ | $[0, 0.8]$ | $0.4$ | Fraction recovered on default |
| **Exposure** | $E$ | $[1, 1000]$ | $100$ | Notional exposure per obligor ($M) |
| **Correlation** | $\rho$ | $[0, 0.8]$ | $0.3$ | Asset correlation (systematic) |
| **Number of Obligors** | $N$ | $[10, 500]$ | $100$ | Portfolio size |

---

## 📈 3. What It Shows After Execution (The Detailed Output)

- Portfolio loss distribution (10,000 MC scenarios)
- VaR(95%), VaR(99%), CVaR(95%), CVaR(99%)
- Expected Loss (EL) and Unexpected Loss (UL)
- Concentration breakdown by obligor (top-5 contributors)

---

## 🎨 4. The Live Output Animation (Right Panel)

**1. Loss Distribution (200px):** Histogram of portfolio losses across 10,000 MC scenarios. VaR(95%) and VaR(99%) marked as vertical dashed lines. CVaR region shaded red.

**2. Risk Contribution (160px):** Horizontal bar chart of top-10 obligors by expected loss contribution (EL × weight). Stacked by systematic vs idiosyncratic component.

**3. Correlation Sensitivity (140px):** Line chart showing VaR(99%) as a function of $\rho$. The curve rises steeply as correlation clusters defaults.

**4. Loss Timeline (100px):** Scrolling bar chart of the last 100 MC scenario losses, highlighting those exceeding VaR(95%) in red.

---

## 🔄 Engine Architecture & Data Flow

```
┌──────────────┐    ┌──────────────────────┐    ┌──────────────────┐
│  PARAMETERS  │───▶│  CREDITMETRICS       │───▶│  OUTPUT MATRIX   │
│  • p, R, E   │    │  ENGINE              │    │  • Loss Dist.    │
│  • ρ, N      │    │                      │    │  • VaR / CVaR    │
│              │    │  MC: 10K scenarios   │    │  • EL / UL       │
│              │    │  Zᵢ = √ρ·M + √(1-ρ)εᵢ│    │  • Concentration│
│              │    │  L = Σ E·(1-R)·1_{Z<p}│   └────────┬─────────┘
└──────────────┘    └──────────────────────┘             │
                                                          ▼
                              ┌──────────────────────────────────────┐
                              │        VISUALIZATION LAYER           │
                              │  • Loss Histogram (Recharts Bar)    │
                              │  • Risk Contrib (Horizontal Bar)   │
                              │  • Corr Sensitivity (Line)         │
                              │  • Loss Timeline (Bar Chart)       │
                              └──────────────────────────────────────┘
```

### Computation Timing

Full pipeline executes in **30ms** (Desk 11). $O(10,000 \times N)$ MC draws with vectorized normal sampling.
