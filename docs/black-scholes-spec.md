# Black-Scholes Model — Technical Specification

> **Domain:** Derivatives Pricing & Volatility
> **Engine:** Closed-form PDE solution (analytical)
> **Version:** 1.0.0

---

## 📊 1. The Mathematical Core

The Black-Scholes model provides a closed-form solution for European option pricing under geometric Brownian motion with constant volatility and risk-free rate.

### The Pricing Formula

The theoretical call price under the risk-neutral measure:

$$C = S_0 \cdot N(d_1) - K \cdot e^{-rT} \cdot N(d_2)$$

where the standardised normal deviates are:

$$d_1 = \frac{\ln(S_0 / K) + (r + \sigma^2 / 2)T}{\sigma \sqrt{T}}, \quad d_2 = d_1 - \sigma \sqrt{T}$$

### Put Price by Put-Call Parity

$$P = C - S_0 + K \cdot e^{-rT}$$

### Assumptions

The model assumes constant volatility, constant risk-free rate, no dividends, no transaction costs, continuous trading, and log-normal asset returns.

---

## ⚙️ 2. What Data It Needs (The Input Parameters)

| Parameter | Symbol | Domain | Default | Description |
|-----------|--------|--------|---------|-------------|
| **Spot Price** | $S_0$ | $[0.01, 10000]$ | $100$ | Current underlying asset price |
| **Strike Price** | $K$ | $[0.01, 10000]$ | $100$ | Option strike price |
| **Time to Maturity** | $T$ | $[0.01, 10]$ | $0.25$ | Time to expiration in years |
| **Risk-Free Rate** | $r$ | $[-0.05, 0.20]$ | $0.04$ | Continuously compounded risk-free rate |
| **Volatility** | $\sigma$ | $[0.01, 2.00]$ | $0.22$ | Annualised volatility |

---

## 📈 3. What It Shows After Execution (The Detailed Output)

| Metric | Formula | Interpretation |
|--------|---------|----------------|
| **Call Price** | $C = S_0 N(d_1) - Ke^{-rT} N(d_2)$ | Fair value of the European call option |
| **Put Price** | $P = Ke^{-rT} N(-d_2) - S_0 N(-d_1)$ | Fair value of the European put option |
| **Delta** | $\Delta_c = N(d_1)$ | Sensitivity of option price to $S_0$ |
| **Gamma** | $\Gamma = \phi(d_1) / (S_0 \sigma \sqrt{T})$ | Rate of change of delta |
| **Vega** | $\mathcal{V} = S_0 \phi(d_1) \sqrt{T}$ | Sensitivity to $\sigma$ |
| **Theta** | $\Theta_c = -\frac{S_0 \phi(d_1) \sigma}{2\sqrt{T}} - rKe^{-rT}N(d_2)$ | Time decay per year |
| **Rho** | $\rho_c = K T e^{-rT} N(d_2)$ | Sensitivity to $r$ |

---

## 🎨 4. The Live Output Animation (Right Panel)

**1. Payoff Surface — Call/Put Price vs Spot (220px):**

A line chart showing the option price curve across $S_0 \in [50, 150]$:

- **X-axis:** Spot price $S_0$
- **Y-axis:** Option premium
- **Call line:** Solid neon green, 2.5px stroke
- **Put line:** Dashed neon red, 2px stroke
- **Intrinsic value:** Faint dotted reference line

The current $S_0$ is marked with a vertical dashed rule. As $\sigma$ increases, the curves balloon outward (higher time value). As $T \to 0$, the curves collapse toward the intrinsic hockey-stick shape.

**2. Greeks Radar — 5-Axis Spider Chart (150px):**

A pentagon radar chart normalising Delta, Gamma, Vega, Theta, and Rho to $[-1, 1]$ range. The polygon stretches or shrinks anisotropically as parameters change — Vega dominates for long-dated options, Theta dominates near expiry.

**3. Price Decomposition — Intrinsic vs Time Value (120px):**

A stacked area chart showing premium = intrinsic value + time value. As $T$ decreases, the time-value wedge shrinks to zero, converging to the payoff at expiry.

**4. Parameter Sensitivity Heat Strip (80px):**

A horizontal colour bar showing $C$ as a function of $(\sigma, T)$ — dark for cheap, bright for expensive — with the current parameter point marked.

---

## 🔄 Engine Architecture & Data Flow

```
┌───────────────────────────────────────────────────────────────────────────┐
│                      BLACK-SCHOLES ENGINE DATA FLOW                        │
├───────────────────────────────────────────────────────────────────────────┤
│                                                                           │
│  ┌──────────────┐    ┌───────────────────┐    ┌──────────────────────┐   │
│  │  PARAMETER   │───▶│  CDF APPROXIMATOR │───▶│  CLOSED-FORM         │   │
│  │  CONTROLS    │    │  N(d1), N(d2)     │    │  PRICER              │   │
│  │  • S₀, K     │    │  via rational     │    │  C = S·N(d₁)-Ke···   │   │
│  │  • T, r, σ   │    │  polynomial       │    │  P = parity          │   │
│  └──────────────┘    └───────────────────┘    └──────────┬───────────┘   │
│                                                          │              │
│                                                          ▼              │
│  ┌──────────────────────────────────────────────────────────────────┐   │
│  │                   GREEKS ENGINE                                 │   │
│  │  Δ = N(d₁), Γ = φ(d₁)/(S₀σ√T), 𝒱 = S₀φ(d₁)√T                 │   │
│  │  Θ = -S₀φ(d₁)σ/(2√T) - rKe^(-rT)N(d₂), ρ = KTe^(-rT)N(d₂)    │   │
│  └──────────────────────────────────────────────────────────────────┘   │
│                              │                                         │
│                              ▼                                         │
│  ┌──────────────────────────────────────────────────────────────────┐   │
│  │                    VISUALIZATION LAYER                          │   │
│  │  • Payoff Surface (Recharts Line)                              │   │
│  │  • Greeks Radar (Recharts Radar)                               │   │
│  │  • Price Decomposition (Stacked Area)                          │   │
│  │  • Sensitivity Heat Strip (Colour Bar)                         │   │
│  └──────────────────────────────────────────────────────────────────┘   │
│                                                                           │
└───────────────────────────────────────────────────────────────────────────┘
```

### Computation Timing

Full pipeline executes in approximately **5ms** — a single evaluation of the normal CDF (rational polynomial approximation) and five Greek formulae. No iteration or convergence loop is required.
