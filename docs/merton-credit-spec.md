# Merton Credit Model — Technical Specification

> **Domain:** Fixed Income & Structured Credit
> **Engine:** Structural Credit Risk with Option-Theoretic Default
> **Version:** 1.0.0

---

## 📊 1. The Mathematical Core

The Merton model treats equity as a European call option on the firm's assets with strike equal to the debt face value:

$$E = V_0 \cdot N(d_1) - D \cdot e^{-rT} \cdot N(d_2)$$

where:

$$d_1 = \frac{\ln(V_0/D) + (r + \sigma_V^2/2)T}{\sigma_V \sqrt{T}}, \quad d_2 = d_1 - \sigma_V \sqrt{T}$$

The risk-neutral probability of default is $P(V_T < D) = N(-d_2)$. The credit spread is:

$$s = -\frac{1}{T}\ln\left(\frac{V_0}{D} e^{rT}N(-d_1) + N(d_2)\right) - r$$

---

## ⚙️ 2. What Data It Needs (The Input Parameters)

| Parameter | Symbol | Domain | Default | Description |
|-----------|--------|--------|---------|-------------|
| **Asset Value** | $V_0$ | $[10, 500]$ | $100$ | Current firm asset value ($B) |
| **Debt Face Value** | $D$ | $[10, 500]$ | $60$ | Total debt obligations ($B) |
| **Asset Volatility** | $\sigma_V$ | $[0.05, 0.8]$ | $0.25$ | Annualized asset return vol |
| **Risk-Free Rate** | $r$ | $[0, 0.15]$ | $0.05$ | Continuously compounded rate |
| **Maturity** | $T$ | $[1, 10]$ | $5$ | Time to debt maturity (years) |

---

## 📈 3. What It Shows After Execution (The Detailed Output)

- Equity value $E$ and debt value $D_{\text{market}} = V_0 - E$
- Risk-neutral default probability $N(-d_2)$
- Distance to default: $DD = d_2$ (in standard deviations)
- Credit spread $s$ in basis points
- Sensitivity: delta, vega of equity with respect to $V_0$ and $\sigma_V$

---

## 🎨 4. The Live Output Animation (Right Panel)

**1. Asset Distribution (180px):** Lognormal PDF of $V_T$ with the default threshold $D$ marked as a vertical red line. Shaded red area = $P(\text{default})$.

**2. Credit Spread Gauge (120px):** Single-value KPI display of the credit spread in bps. Color-coded: green (< 100bp), amber (100-500bp), red (> 500bp).

**3. Sensitivity Tornado (160px):** Horizontal bar chart showing the impact on equity value from $\pm 10\%$ changes in $V_0$, $\sigma_V$, $r$, $T$. Bars sorted by magnitude.

**4. DD Timeline (140px):** Line chart of distance-to-default over 5 historical snapshots (if multiple $V_0$ values provided). Danger zone (DD < 2) shaded red.

---

## 🔄 Engine Architecture & Data Flow

```
┌──────────────┐    ┌────────────────────┐    ┌──────────────────┐
│  PARAMETERS  │───▶│  MERTON ENGINE     │───▶│  OUTPUT MATRIX   │
│  • V₀, D     │    │                    │    │  • Equity Value  │
│  • σ_V, r, T │    │  d₁, d₂ → N(d₁),  │    │  • Default Prob  │
│              │    │  N(d₂)             │    │  • Credit Spread │
│              │    │  E = V₀N(d₁) -     │    │  • Distance to D │
│              │    │      De⁻ʳᵀN(d₂)   │    │  • Sensitivities │
└──────────────┘    └────────────────────┘    └────────┬─────────┘
                                                       │
                                                       ▼
                           ┌───────────────────────────────────────┐
                           │        VISUALIZATION LAYER            │
                           │  • Asset PDF (Area Chart)            │
                           │  • Credit Spread (Badge)             │
                           │  • Sensitivity (Horizontal Bar)     │
                           │  • DD Timeline (Line)                │
                           └───────────────────────────────────────┘
```

### Computation Timing

Full pipeline executes in **15ms** (Desk 11). Closed-form: two cumulative normal evaluations via the Abramowitz-Stegun approximation.
