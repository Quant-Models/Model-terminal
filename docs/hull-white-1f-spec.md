# Hull-White One-Factor — Technical Specification

> **Domain:** Fixed Income & Structured Credit
> **Engine:** Single-Factor Gaussian Short Rate Model
> **Version:** 1.0.0

---

## 📊 1. The Mathematical Core

The Hull-White model extends the Vasicek framework to fit the initial term structure via a time-dependent drift $\theta(t)$:

$$dr_t = (\theta(t) - a r_t)dt + \sigma dW_t$$

where $a$ is the mean-reversion speed and $\sigma$ the volatility. The function $\theta(t)$ is calibrated to match the observed forward curve $f^M(0,t)$:

$$\theta(t) = f_t^M(0,t) + a f^M(0,t) + \frac{\sigma^2}{2a}(1 - e^{-2at})$$

The bond price has an affine closed-form:

$$P(t,T) = e^{A(t,T) - B(t,T) r_t}$$

with $B(t,T) = \frac{1}{a}(1 - e^{-a(T-t)})$ and $A(t,T)$ derived from the Riccati equation.

---

## ⚙️ 2. What Data It Needs (The Input Parameters)

| Parameter | Symbol | Domain | Default | Description |
|-----------|--------|--------|---------|-------------|
| **Mean Reversion** | $a$ | $[0.01, 1.0]$ | $0.1$ | Pull strength toward $\theta(t)$ |
| **Volatility** | $\sigma$ | $[0.001, 0.05]$ | $0.015$ | Instantaneous short-rate vol |
| **Initial Rate** | $r_0$ | $[0, 0.15]$ | $0.05$ | Starting short rate |
| **Horizon** | $T$ | $[1, 30]$ | $5$ | Max maturity (years) |

---

## 📈 3. What It Shows After Execution (The Detailed Output)

- Short rate paths over time (Monte Carlo or analytic distribution)
- Zero-coupon bond prices $P(0,T)$ for $T \in [0, T_{\max}]$
- Yield curve implied by the model vs market curve
- Volatility structure: caplet/swaption implied vols

---

## 🎨 4. The Live Output Animation (Right Panel)

**1. Short Rate Paths (200px):** Line chart showing 50 simulated $r_t$ paths. Mean path in bold cyan, $\pm 2\sigma$ corridor shaded. Mean-reversion visible as paths converge.

**2. Model vs Market Yield Curve (160px):** Dual line chart — model-implied yields (cyan solid) vs observed market yields (white dashed). Residuals shown in a separate mini-panel.

**3. Rate Distribution (140px):** Probability density of $r_T$ at a selected horizon $T$, with normal overlay. Mean and standard deviation annotated.

**4. Volatility Smile (120px):** Line chart of caplet implied volatility vs strike for a fixed tenor. Skew effect visible from the $\theta(t)$ calibration.

---

## 🔄 Engine Architecture & Data Flow

```
┌──────────────┐    ┌────────────────────┐    ┌──────────────────┐
│  PARAMETERS  │───▶│  HULL-WHITE ENGINE│───▶│  OUTPUT MATRIX   │
│  • a, σ, r₀  │    │                    │    │  • Rate Paths    │
│  • T         │    │  drₜ = (θ - arₜ)dt │    │  • Bond Prices   │
│  • mkt curve │    │       + σdWₜ       │    │  • Yield Curve   │
│              │    │  P(t,T)=eᴬ⁻ᴮʳ    │    │  • Vol Surface   │
└──────────────┘    └────────────────────┘    └────────┬─────────┘
                                                       │
                                                       ▼
                           ┌───────────────────────────────────────┐
                           │        VISUALIZATION LAYER            │
                           │  • Short Rate Paths (Recharts Line)  │
                           │  • Yield Curves (Dual Line)          │
                           │  • Rate Distribution (Area)          │
                           │  • Vol Smile (Line)                  │
                           └───────────────────────────────────────┘
```

### Computation Timing

Full pipeline executes in **12ms** (Desk 11). Analytic $A(t,T), B(t,T)$ are closed-form; MC simulation of 50 paths × 252 steps is $O(12,600)$ operations.
