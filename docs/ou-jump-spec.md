# OU Mean-Reversion with Jumps — Technical Specification

> **Domain:** Commodities & Energy
> **Engine:** Jump-Diffusion Mean-Reverting Process (Ornstein-Uhlenbeck + Poisson Jumps)
> **Version:** 1.0.0

---

## 📊 1. The Mathematical Core

The OU-Jump process adds compound Poisson jumps to the standard mean-reverting OU dynamics:

$$dS_t = \theta(\mu - S_t)dt + \sigma dW_t + J_t dN_t$$

- $\theta$: Mean-reversion speed — pulls $S_t$ toward $\mu$ at rate $\theta$
- $\mu$: Long-term mean level
- $\sigma$: Diffusive volatility
- $dN_t \sim \text{Pois}(\lambda dt)$: Jump arrival with intensity $\lambda$
- $J_t \sim N(\mu_J, \sigma_J^2)$: Jump size (i.i.d. normal)

The discrete Euler-Maruyama approximation for simulation:

$$S_{t+dt} = S_t + \theta(\mu - S_t)dt + \sigma \sqrt{dt} \cdot Z + J \cdot \mathbb{1}_{U < \lambda dt}$$

---

## ⚙️ 2. What Data It Needs (The Input Parameters)

| Parameter | Symbol | Domain | Default | Description |
|-----------|--------|--------|---------|-------------|
| **Mean Reversion** | $\theta$ | $[0.01, 2.0]$ | $0.5$ | Pull strength toward $\mu$ |
| **Long-Term Mean** | $\mu$ | $[10, 200]$ | $50$ | Equilibrium price level |
| **Volatility** | $\sigma$ | $[1, 50]$ | $5$ | Diffusive standard deviation |
| **Jump Intensity** | $\lambda$ | $[0, 2]$ | $0.1$ | Expected jumps per year |
| **Jump Mean** | $\mu_J$ | $[-50, 50]$ | $10$ | Average jump size |
| **Jump Std** | $\sigma_J$ | $[1, 30]$ | $5$ | Jump size dispersion |
| **Time Step** | $dt$ | $[0.001, 0.1]$ | $0.01$ | Discretization step |
| **Number of Steps** | $N$ | $[100, 10000]$ | $1000$ | Total simulation steps |

---

## 📈 3. What It Shows After Execution (The Detailed Output)

- Full simulated path $S_t$ for $t \in [0, T]$
- Jump event markers with size annotation
- Mean-reversion half-life: $t_{1/2} = \ln(2)/\theta$
- Long-term variance decomposition: diffusive vs jump contribution

---

## 🎨 4. The Live Output Animation (Right Panel)

**1. Price Path with Jumps (220px):** Line chart of $S_t$ with jump events highlighted as red vertical markers. Mean level $\mu$ shown as horizontal dashed white line. Mean-reversion visible as pullback after jumps.

**2. Jump Size Distribution (140px):** Histogram of realized jump sizes over the path. Overlaid with the theoretical $N(\mu_J, \sigma_J^2)$ density (dashed red).

**3. Half-Life Gauge (80px):** Single KPI showing the mean-reversion half-life in years. Color-coded: fast ($< 1$yr) in green, moderate in amber, slow in red.

**4. Variance Decomposition (120px):** Stacked bar chart partitioning total path variance into diffusive (blue) and jump (red) components.

---

## 🔄 Engine Architecture & Data Flow

```
┌──────────────┐    ┌──────────────────────┐    ┌──────────────────┐
│  PARAMETERS  │───▶│  OU-JUMP ENGINE      │───▶│  OUTPUT MATRIX   │
│  • θ, μ, σ   │    │                      │    │  • Sₜ path       │
│  • λ, μ_J    │    │  for t=0..N:         │    │  • Jump Events   │
│  • σ_J, dt,N │    │  Sₜ₊₁ = Sₜ + θ(μ-Sₜ)  │    │  • Half-Life     │
│              │    │    ·dt + σ·√dt·Z + J·N│   │  • Var Decomp    │
└──────────────┘    └──────────────────────┘    └────────┬─────────┘
                                                          │
                                                          ▼
                              ┌──────────────────────────────────────┐
                              │        VISUALIZATION LAYER           │
                              │  • Price Path (Line + Jump Markers) │
                              │  • Jump Size Histogram (Bar)        │
                              │  • Half-Life (KPI Gauge)            │
                              │  • Variance Decomp (Stacked Bar)    │
                              └──────────────────────────────────────┘
```

### Computation Timing

Full pipeline executes in **14ms** (Desk 13). $O(N)$ Euler-Maruyama with Poisson jump draws. Vectorized jump arrivals via inverse transform.
