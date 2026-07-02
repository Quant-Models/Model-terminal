# Rough Bergomi Model — Technical Specification

> **Domain:** Derivatives Pricing & Volatility
> **Engine:** Rough fractional stochastic volatility, hybrid simulation
> **Version:** 1.0.0

---

## 📊 1. The Mathematical Core

The rough Bergomi model captures the empirically observed rough nature of volatility — the log-volatility process has Hurst exponent $H < 0.5$, producing power-law decay of the volatility autocorrelation.

### Variance Process

Under the risk-neutral measure, the instantaneous variance is:

$$v_t = \xi \, e^{\lambda t} \cdot \exp\left(\nu \int_0^t e^{-\lambda(t-s)} d\tilde{W}_s^v\right)$$

where $\tilde{W}_t^v$ is a Riemann-Liouville fractional Brownian motion with Hurst parameter $H$:

$$\tilde{W}_t^v = \int_0^t (t-s)^{H-1/2} dW_s^v$$

### Spot Process

$$dS_t = r S_t dt + \sqrt{v_t} S_t dW_t^S, \quad dW_t^S \cdot dW_t^v = \rho dt$$

### Key Property

The log-volatility autocorrelation decays as $\tau^{2H-1}$. For $H = 0.1$, this decay is very slow in log-time but fast in calendar time, matching empirical ATM skew term structure.

---

## ⚙️ 2. What Data It Needs (The Input Parameters)

| Parameter | Symbol | Domain | Default | Description |
|-----------|--------|--------|---------|-------------|
| **Spot Price** | $S_0$ | $[0.01, 10000]$ | $100$ | Current underlying price |
| **Strike Price** | $K$ | $[0.01, 10000]$ | $100$ | Option strike |
| **Time to Maturity** | $T$ | $[0.01, 10]$ | $1.0$ | Time in years |
| **Risk-Free Rate** | $r$ | $[-0.05, 0.20]$ | $0.05$ | Continuously compounded rate |
| **Initial Variance** | $v_0$ | $[0.001, 1.0]$ | $0.04$ | Starting instantaneous variance |
| **Vol of Vol** | $\nu$ | $[0.01, 2.0]$ | $0.3$ | Volatility of log-variance |
| **Correlation** | $\rho$ | $[-1.0, 1.0]$ | $-0.5$ | Spot-variance correlation |
| **Hurst Exponent** | $H$ | $[0.01, 0.49]$ | $0.1$ | Roughness parameter ($<0.5$) |
| **Mean Reversion** | $\lambda$ | $[0.0, 5.0]$ | $0.5$ | Exponential decay rate of vol memory |

---

## 📈 3. What It Shows After Execution (The Detailed Output)

| Metric | Formula | Interpretation |
|--------|---------|----------------|
| **Option Price** | $\mathbb{E}[e^{-rT}(S_T-K)^+]$ | Monte Carlo estimate |
| **ATM Implied Vol** | $\sigma_{\text{BS}}(F, T)$ | Black-Scholes equivalent |
| **ATM Skew** | $\partial \sigma / \partial \ln K \mid_{K=F}$ | Slope of smile at the money |
| **Vol Autocorrelation** | $\text{Corr}(\ln v_t, \ln v_{t+\tau})$ | Power-law decay $\sim \tau^{2H-1}$ |
| **Forward Variance** | $\xi_t = \mathbb{E}[v_t]$ | Conditional variance expectation |

---

## 🎨 4. The Live Output Animation (Right Panel)

**1. Rough Vol Path — $v_t$ Realisation (220px):**

A volatility path chart showing the rough (fractal-like) nature. Compared to Heston, the rough Bergomi paths are more jagged with persistent excursions. Path roughness increases as $H \to 0$.

**2. ATM Skew Term Structure (150px):**

A line chart of $\partial \sigma / \partial \ln K$ against $\tau = T$. For $H = 0.1$, the skew decays as $\tau^{H-1/2} \approx \tau^{-0.4}$, matching index options. Heston ($H=0.5$) decays too slowly ($\tau^{-1/2}$ vs $\tau^{-1}$ empirically).

**3. Vol Surface — Rough Smile (120px):**

A 3D surface of implied vol. Short-dated smiles are extreme; the surface flattens quickly with tenor in a power-law fashion, unlike the exponential flattening in Heston.

**4. Covariance Kernel Visualisation (80px):**

A 2D heatmap of $\text{Cov}(\ln v_s, \ln v_t)$ showing the characteristic rough shape — high diagonal persistence with slow off-diagonal decay.

---

## 🔄 Engine Architecture & Data Flow

```
┌──────────────────────────────────────────────────────────────────────────────┐
│                    ROUGH BERGOMI ENGINE DATA FLOW                             │
├──────────────────────────────────────────────────────────────────────────────┤
│                                                                              │
│  ┌──────────────┐   ┌──────────────────────┐   ┌───────────────────────┐   │
│  │  PARAMETER   │──▶│  FRACTIONAL BROWNIAN  │──▶│  VOL PROCESS         │   │
│  │  CONTROLS    │   │  MOTION GENERATOR     │   │  BUILDER             │   │
│  │  • S₀,K,T,r  │   │  Hybrid scheme:       │   │  v_t = ξe^λt ·       │   │
│  │  • v₀,ν,ρ   │   │  Cholesky FBM +       │   │  exp(ν∫e^{-λ(t-s)}   │   │
│  │  • H,λ      │   │  Brownian semi-stationary│ │  dW^v_s)            │   │
│  └──────────────┘   └──────────────────────┘   └───────────┬───────────┘   │
│                                                             │              │
│                                                             ▼              │
│  ┌──────────────────────────────────────────────────────────────────────┐   │
│  │                   MONTE CARLO PRICER                                 │   │
│  │  dS = rS dt + √vₜ S dW^S, N=50,000 paths, T=1y                     │   │
│  │  Payoff averaging + implied vol extraction per strike               │   │
│  └──────────────────────────────────────────────────────────────────────┘   │
│                              │                                             │
│                              ▼                                             │
│  ┌──────────────────────────────────────────────────────────────────────┐   │
│  │                    VISUALIZATION LAYER                              │   │
│  │  • Rough Vol Path (Line) — Skew Term Structure (Log-log)            │   │
│  │  • Vol Surface (3D) — Covariance Kernel Heatmap                     │   │
│  └──────────────────────────────────────────────────────────────────────┘   │
└──────────────────────────────────────────────────────────────────────────────┘
```

### Computation Timing

Full pipeline executes in approximately **60ms** — the main cost is the fractional Brownian motion generation (Cholesky of $N \times N$ covariance matrix with $N=256$ time steps) and 50,000 Monte Carlo paths. This is the heaviest model in Domain 3.
