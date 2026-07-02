# Gibson-Schwartz Two-Factor — Technical Specification

> **Domain:** Commodities & Energy
> **Engine:** Two-Factor Stochastic Commodity Pricing with Convenience Yield
> **Version:** 1.0.0

---

## 📊 1. The Mathematical Core

The Gibson-Schwartz model captures commodity price dynamics through two correlated factors: spot price $S_t$ and instantaneous convenience yield $\delta_t$:

$$dS_t = \kappa(\alpha - \delta_t - S_t)dt + \sigma_S S_t dW_t^1$$
$$d\delta_t = \kappa_\delta(\alpha_\delta - \delta_t)dt + \sigma_\delta dW_t^2$$

where $dW_t^1 \cdot dW_t^2 = \rho \, dt$. The convenience yield $\delta_t$ mean-reverts to $\alpha_\delta$, while the spot price is pulled toward the net convenience yield-adjusted level.

The futures price $F(t,T)$ has an affine closed-form:

$$F(t,T) = S_t \cdot e^{A(t,T) - B(t,T)\delta_t}$$

where $A(t,T)$ and $B(t,T)$ solve the Riccati system arising from no-arbitrage.

---

## ⚙️ 2. What Data It Needs (The Input Parameters)

| Parameter | Symbol | Domain | Default | Description |
|-----------|--------|--------|---------|-------------|
| **Spot Price** | $S_0$ | $[10, 200]$ | $50$ | Initial commodity spot price |
| **Convenience Yield** | $\delta_0$ | $[-0.1, 0.2]$ | $0.05$ | Initial instantaneous yield |
| **Speed of Adj. 1** | $\kappa$ | $[0.1, 2.0]$ | $0.8$ | Spot mean-reversion rate |
| **Long-Run Conv. Y.** | $\alpha$ | $[-0.1, 0.2]$ | $0.1$ | Long-run convenience yield |
| **Spot Volatility** | $\sigma_S$ | $[0.05, 0.8]$ | $0.3$ | Spot price lognormal vol |
| **Conv. Y. Volatility** | $\sigma_\delta$ | $[0.01, 0.5]$ | $0.15$ | Convenience yield vol |
| **Correlation** | $\rho$ | $[-1, 1]$ | $-0.3$ | Spot-yield correlation |
| **Horizon** | $T$ | $[0.25, 10]$ | $2$ | Max simulation horizon (yr) |

---

## 📈 3. What It Shows After Execution (The Detailed Output)

- Simulated paths for $S_t$ and $\delta_t$ (50 joint paths)
- Futures curve $F(0,T)$ for $T \in [0, T_{\max}]$
- Term structure of convenience yield
- Forward volatility term structure

---

## 🎨 4. The Live Output Animation (Right Panel)

**1. Spot & Yield Paths (200px):** Dual-axis chart — $S_t$ (cyan line, left axis) and $\delta_t$ (amber line, right axis). Negative correlation visible as yield spikes coincide with price drops.

**2. Futures Curve (160px):** Line chart of futures prices $F(0,T)$ across maturities. Contango/backwardation visible from the slope. Current spot price as horizontal dashed line.

**3. Convenience Yield Term Structure (140px):** Line chart of $\delta_t$ term structure from the analytic formula. 95% confidence band shaded.

**4. Correlation Scatter (100px):** Scatter plot of $\Delta S$ vs $\Delta \delta$ across all time steps. Elliptical shape reflects correlation $\rho$. Regression line in white.

---

## 🔄 Engine Architecture & Data Flow

```
┌──────────────┐    ┌──────────────────────┐    ┌──────────────────┐
│  PARAMETERS  │───▶│  GIBSON-SCHWARTZ     │───▶│  OUTPUT MATRIX   │
│  • S₀, δ₀    │    │  ENGINE              │    │  • Sₜ, δₜ paths  │
│  • κ, α      │    │                      │    │  • Futures Curve │
│  • σ_S, σ_δ  │    │  dSₜ = κ(α-δₜ-Sₜ)dt │    │  • Conv. Y. TS   │
│  • ρ, T      │    │  + σ_S·Sₜ·dW¹       │    │  • Forward Vol   │
│              │    │  dδₜ = κ_δ(α_δ-δₜ)dt │    └────────┬─────────┘
│              │    │  + σ_δ·dW²           │             │
└──────────────┘    │  dW¹·dW² = ρ·dt     │             │
                    └──────────────────────┘             │
                                                         ▼
                             ┌──────────────────────────────────────┐
                             │        VISUALIZATION LAYER           │
                             │  • Dual Paths (Dual Axis Line)      │
                             │  • Futures Curve (Line)             │
                             │  • Conv. Y. Structure (Line+Shade) │
                             │  • Correlation (Scatter + Reg)     │
                             └──────────────────────────────────────┘
```

### Computation Timing

Full pipeline executes in **20ms** (Desk 13). Euler-Maruyama discretization: 50 paths × 252 steps × 2 factors, plus analytic futures curve in closed form.
