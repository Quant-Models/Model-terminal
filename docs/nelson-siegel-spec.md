# Nelson-Siegel Yield Curve — Technical Specification

> **Domain:** Fixed Income & Structured Credit
> **Engine:** Parametric Yield Curve Fitting
> **Version:** 1.0.0

---

## 📊 1. The Mathematical Core

The Nelson-Siegel model fits the zero-coupon yield curve using three latent factors — level, slope, and curvature:

$$y(\tau) = \beta_0 + \beta_1\left(\frac{1 - e^{-\lambda\tau}}{\lambda\tau}\right) + \beta_2\left(\frac{1 - e^{-\lambda\tau}}{\lambda\tau} - e^{-\lambda\tau}\right)$$

- $\beta_0$: **Level** — long-term rate (as $\tau \to \infty$, $y \to \beta_0$)
- $\beta_1$: **Slope** — short-term deviation (as $\tau \to 0$, $y \to \beta_0 + \beta_1$)
- $\beta_2$: **Curvature** — medium-term "hump" shape
- $\lambda$: **Decay rate** — controls where curvature peaks ($\tau \approx 1/\lambda$)

---

## ⚙️ 2. What Data It Needs (The Input Parameters)

| Parameter | Symbol | Domain | Default | Description |
|-----------|--------|--------|---------|-------------|
| **Level Factor** | $\beta_0$ | $[0, 15]$ | $5.0$ | Long-term yield anchor (%) |
| **Slope Factor** | $\beta_1$ | $[-15, 5]$ | $-2.0$ | Short-term deviation (%) |
| **Curvature Factor** | $\beta_2$ | $[-5, 15]$ | $1.0$ | Medium-term hump (%) |
| **Decay Parameter** | $\lambda$ | $[0.1, 5]$ | $1.5$ | Curvature peak location |
| **Maturity** | $\tau$ | $[0.1, 30]$ | $10$ | Time to maturity (years) |

---

## 📈 3. What It Shows After Execution (The Detailed Output)

- Full yield curve across $\tau \in [0, 30]$ years (61-point grid)
- Factor decomposition: level, slope, curvature contributions per maturity
- Implied instantaneous forward rate curve: $f(\tau) = \beta_0 + \beta_1 e^{-\lambda\tau} + \beta_2 \lambda \tau e^{-\lambda\tau}$
- Key tenors: 1y, 2y, 5y, 10y, 30y yields

---

## 🎨 4. The Live Output Animation (Right Panel)

**1. Yield Curve Plot (220px):** Line chart of $y(\tau)$ across maturities 0-30y. The curve dynamically morphs — $\beta_0$ shifts vertically, $\beta_1$ tilts the short end, $\beta_2$ adjusts the hump.

**2. Factor Decomposition (160px):** Stacked area chart showing the additive contributions of $\beta_0$ (blue), $\beta_1$ (amber), $\beta_2$ (green) at each maturity.

**3. Forward Rate Curve (140px):** Line chart of instantaneous forward rates $f(\tau)$. Dashed reference line at the spot yield curve.

**4. Tenor Table (80px):** Small table card showing yields at key tenors (1y, 2y, 5y, 10y, 30y) with one-decimal precision.

---

## 🔄 Engine Architecture & Data Flow

```
┌──────────────┐    ┌──────────────────────┐    ┌──────────────────┐
│  PARAMETERS  │───▶│  NELSON-SIEGEL       │───▶│  OUTPUT MATRIX   │
│  • β₀,β₁,β₂  │    │  ENGINE              │    │  • y(τ) curve    │
│  • λ, τ      │    │                      │    │  • Factor Decomp │
│              │    │  y(τ) = β₀ + β₁·(…)  │    │  • Forward Rate  │
│              │    │       + β₂·(…)       │    │  • Tenor Table   │
└──────────────┘    └──────────────────────┘    └────────┬─────────┘
                                                          │
                                                          ▼
                              ┌──────────────────────────────────────┐
                              │        VISUALIZATION LAYER           │
                              │  • Yield Curve (Recharts Line)       │
                              │  • Factor Decomp (Stacked Area)     │
                              │  • Forward Rate (Line + Dashed)     │
                              │  • Tenor Table (Custom HTML)        │
                              └──────────────────────────────────────┘
```

### Computation Timing

Full pipeline executes in **8ms** (Desk 11). Pure closed-form computation: $O(N)$ for an $N$-point grid. No iteration or matrix inversion required.
