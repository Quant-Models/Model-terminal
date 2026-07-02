# Hull-White Model — Technical Specification

> **Domain:** Derivatives Pricing & Volatility
> **Engine:** Interest rate term structure, affine short rate
> **Version:** 1.0.0

---

## 📊 1. The Mathematical Core

The Hull-White (extended Vasicek) model describes the evolution of the short rate $r_t$ as a mean-reverting Gaussian process with time-dependent drift.

### Short Rate SDE

$$dr_t = (\theta(t) - a \cdot r_t) dt + \sigma dW_t$$

where $\theta(t)$ is calibrated to fit the initial yield curve:

$$\theta(t) = \frac{\partial f(0,t)}{\partial t} + a f(0,t) + \frac{\sigma^2}{2a}(1 - e^{-2at})$$

### Bond Price

Zero-coupon bond price has closed-form:

$$P(t, T) = e^{A(t,T) - B(t,T) r_t}$$

$$B(t,T) = \frac{1 - e^{-a(T-t)}}{a}$$

$$A(t,T) = \ln \frac{P(0,T)}{P(0,t)} - B(t,T) \frac{\partial \ln P(0,t)}{\partial t} - \frac{\sigma^2}{4a}(1 - e^{-2at})B(t,T)^2$$

### Option on Bonds

European option on a ZCB is priced using Black's formula with:

$$\sigma_P = \frac{\sigma}{a}(1 - e^{-a(T_S - T_E)})\sqrt{\frac{1 - e^{-2aT_E}}{2a}}$$

---

## ⚙️ 2. What Data It Needs (The Input Parameters)

| Parameter | Symbol | Domain | Default | Description |
|-----------|--------|--------|---------|-------------|
| **Initial Short Rate** | $r_0$ | $[0.001, 0.20]$ | $0.05$ | Starting instantaneous short rate |
| **Mean Reversion Speed** | $a$ | $[0.01, 2.0]$ | $0.1$ | Rate of mean reversion |
| **Volatility** | $\sigma$ | $[0.001, 0.05]$ | $0.015$ | Annualised short rate vol |
| **Maturity** | $T$ | $[1, 360]$ | $30$ | Horizon in months |

---

## 📈 3. What It Shows After Execution (The Detailed Output)

| Metric | Formula | Interpretation |
|--------|---------|----------------|
| **Yield Curve** | $R(t,T) = -\ln P(t,T)/(T-t)$ | Term structure at current time |
| **Instantaneous Forward** | $f(t,T) = -\partial \ln P(t,T) / \partial T$ | Forward rate curve |
| **Short Rate Path** | $r_t$ | Simulated short rate evolution |
| **Bond Option Price** | C = Black(F, K, $\sigma_P$, T) | European swaption/caplet price |
| **Vol Term Structure** | $\sigma_P(T_E, T_S)$ | Option vol by expiry and swap tenor |

---

## 🎨 4. The Live Output Animation (Right Panel)

**1. Yield Curve Evolution (220px):**

An animated line chart of $R(t, T)$ for $T = 1, \dots, 30$ years. The curve shifts and twists as $r_t$ evolves. The Hull-White model can produce negative rates (Gaussian property).

**2. Short Rate Path — $r_t$ Over Time (150px):**

A line chart showing one simulated path with mean-reverting behaviour visible — rate excursions decay toward the long-run mean $\theta(t)/a$.

**3. Vol Surface — Caplet Vols by Tenor (120px):**

A 3D bar chart showing Black implied vols for caplets across expiry and strike. Higher $\sigma$ lifts the entire surface; higher $a$ flattens the term structure.

**4. Model Calibration Fit (80px):**

A scatter plot comparing model-implied bond prices against market inputs, showing $\theta(t)$ was calibrated correctly (residuals should be zero).

---

## 🔄 Engine Architecture & Data Flow

```
┌────────────────────────────────────────────────────────────────────────────┐
│                    HULL-WHITE ENGINE DATA FLOW                              │
├────────────────────────────────────────────────────────────────────────────┤
│                                                                            │
│  ┌──────────────┐   ┌──────────────────────┐   ┌──────────────────────┐   │
│  │  PARAMETER   │──▶│  THETA CALIBRATOR     │──▶│  BOND PRICER        │   │
│  │  CONTROLS    │   │  θ(t) derived from   │   │  P(t,T) = e^{A-Br}  │   │
│  │  • r₀, a     │   │  initial yield curve │   │  closed-form         │   │
│  │  • σ, T      │   │  + convexity adj.    │   │                      │   │
│  └──────────────┘   └──────────────────────┘   └──────────┬───────────┘   │
│                                                            │              │
│                                                            ▼              │
│  ┌──────────────────────────────────────────────────────────────────────┐   │
│  │                   OPTION PRICER (BLACK FORMULA)                      │   │
│  │  σ_P = σ/a · (1-e^{-a(T_S - T_E)}) · √((1-e^{-2aT_E})/(2a))       │   │
│  │  Caplet = Black(F, K, σ_P, T_E) for each strike & expiry           │   │
│  └──────────────────────────────────────────────────────────────────────┘   │
│                              │                                             │
│                              ▼                                             │
│  ┌──────────────────────────────────────────────────────────────────────┐   │
│  │                    VISUALIZATION LAYER                              │   │
│  │  • Yield Curve Animation (Line) — Short Rate Path (Line)            │   │
│  │  • Caplet Vol Surface (3D Bar) — Calibration Fit (Scatter)          │   │
│  └──────────────────────────────────────────────────────────────────────┘   │
└──────────────────────────────────────────────────────────────────────────────┘
```

### Computation Timing

Full pipeline executes in approximately **12ms** — the model is entirely closed-form (affine bond prices, Black option formula). No PDE solve or Monte Carlo is required for European options.
