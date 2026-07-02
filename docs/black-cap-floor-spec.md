# Black's Cap/Floor/Swaption — Technical Specification

> **Domain:** Fixed Income & Structured Credit
> **Engine:** Black-76 Lognormal Model for Interest Rate Derivatives
> **Version:** 1.0.0

---

## 📊 1. The Mathematical Core

Each caplet/floorlet is valued as a call/put option on the forward rate $F$ using Black-76:

$$\text{Caplet} = L \cdot \delta \cdot e^{-rT} \left[F \cdot N(d_1) - K \cdot N(d_2)\right]$$

where:

$$d_1 = \frac{\ln(F/K) + (\sigma^2/2)T}{\sigma \sqrt{T}}, \quad d_2 = d_1 - \sigma \sqrt{T}$$

$L$ is the notional, $\delta$ the tenor accrual fraction, $T$ the option expiry, and $\sigma$ the forward rate volatility. A cap is the sum of all constituent caplets.

A swaption (payer) on a swap with forward swap rate $S$:

$$\text{Swaption} = L \cdot A \cdot \left[S \cdot N(d_1) - K \cdot N(d_2)\right]$$

where $A$ is the annuity (PV01) of the underlying swap.

---

## ⚙️ 2. What Data It Needs (The Input Parameters)

| Parameter | Symbol | Domain | Default | Description |
|-----------|--------|--------|---------|-------------|
| **Forward Rate** | $F$ | $[0.001, 0.15]$ | $0.04$ | Underlying forward rate |
| **Strike** | $K$ | $[0.001, 0.15]$ | $0.045$ | Cap/floor/swaption strike |
| **Volatility** | $\sigma$ | $[0.05, 1.0]$ | $0.2$ | Forward rate lognormal vol |
| **Expiry** | $T$ | $[0.25, 10]$ | $2$ | Option maturity (years) |
| **Tenor** | $\delta$ | $[0.25, 1]$ | $0.5$ | Accrual period / reset freq. |

---

## 📈 3. What It Shows After Execution (The Detailed Output)

- Cap/floor/swaption premium (per unit notional)
- Greeks: delta ($\Delta$), vega ($\nu$), gamma ($\Gamma$), theta ($\Theta$)
- Implied volatility surface cross-section at the current strike
- Intrinsic value vs time value decomposition

---

## 🎨 4. The Live Output Animation (Right Panel)

**1. Payoff Profile (200px):** Line chart of option value at expiry vs underlying $F$. Current forward rate marked with a vertical line. Intrinsic value shaded.

**2. Greeks Dashboard (160px):** Four-panel KPI cards showing $\Delta$, $\nu$, $\Gamma$, $\Theta$ with color-coded values and mini sparkline trends.

**3. Vol Sensitivity (140px):** Line chart of premium vs $\sigma$ (volatility). Vega is the slope at the current $\sigma$ (shown as tangent line).

**4. Caplet Decomposition (120px):** Stacked bar chart showing each caplet's contribution to the total cap premium across all reset dates.

---

## 🔄 Engine Architecture & Data Flow

```
┌──────────────┐    ┌──────────────────────┐    ┌──────────────────┐
│  PARAMETERS  │───▶│  BLACK-76 ENGINE     │───▶│  OUTPUT MATRIX   │
│  • F, K, σ   │    │                      │    │  • Option Value  │
│  • T, δ      │    │  d₁, d₂ → N(d₁),    │    │  • Greeks (Δ,ν,Γ)│
│              │    │  N(d₂)               │    │  • Vol Surface   │
│              │    │  Price = L·δ·e⁻ʳᵀ×   │    │  • Time Value    │
│              │    │    (F·N(d₁)-K·N(d₂)) │    └────────┬─────────┘
└──────────────┘    └──────────────────────┘             │
                                                          ▼
                              ┌──────────────────────────────────────┐
                              │        VISUALIZATION LAYER           │
                              │  • Payoff Profile (Recharts Line)   │
                              │  • Greeks Quad (4× KPI Cards)       │
                              │  • Vol Sensitivity (Line + Tan)     │
                              │  • Caplet Decomp (Stacked Bar)      │
                              └──────────────────────────────────────┘
```

### Computation Timing

Full pipeline executes in **6ms** (Desk 11). Closed-form: two normal CDF evaluations per caplet. An $M$-caplet cap is $O(M)$.
