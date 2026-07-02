# Stochastic Impermanent Loss — Technical Specification

> **Domain:** DeFi & Crypto
> **Engine:** Analytical IL with GBM Price Path Simulation
> **Version:** 1.0.0

---

## 📊 1. The Mathematical Core

Impermanent loss (IL) measures the value difference between holding LP tokens vs holding the underlying assets. For a constant product AMM with price ratio $r = P_1/P_0$:

$$\text{IL}(r) = \frac{2\sqrt{r}}{1+r} - 1$$

When $r = 1$ (no price change), IL = 0. For a doubling ($r=2$), IL = $-5.72\%$. For a halving ($r=0.5$), IL = $-5.72\%$ — symmetric in log-returns.

Under GBM dynamics, the expected IL over horizon $T$ with volatility $\sigma$:

$$\mathbb{E}[\text{IL}] = \int_0^\infty \left(\frac{2\sqrt{r}}{1+r} - 1\right) f(r) dr$$

where $f(r)$ is the lognormal density of the price ratio.

---

## ⚙️ 2. What Data It Needs (The Input Parameters)

| Parameter | Symbol | Domain | Default | Description |
|-----------|--------|--------|---------|-------------|
| **Initial Price** | $P_0$ | $[0.1, 100]$ | $1.0$ | Starting asset price |
| **Final Price** | $P_1$ | $[0.1, 100]$ | $1.5$ | Ending asset price |
| **Pool Share** | $s$ | $[0, 1]$ | $0.5$ | LP share of total pool |
| **Volatility** | $\sigma$ | $[0.05, 2.0]$ | $0.5$ | Annualized price volatility |
| **Horizon** | $T$ | $[0.01, 5]$ | $1$ | Holding period (years) |

---

## 📈 3. What It Shows After Execution (The Detailed Output)

- Impermanent loss % for the given $P_0 \to P_1$ transition
- Hodl value vs LP value (dollar comparison)
- IL distribution under GBM (10K MC paths) with VaR(95%)
- Break-even fee APR required to offset IL

---

## 🎨 4. The Live Output Animation (Right Panel)

**1. IL vs Price Change (200px):** Line chart of IL% as a function of $r = P_1/P_0$ (log scale on x-axis). The U-shaped curve is symmetric. Current $r$ marked with vertical line.

**2. Hodl vs LP Value (160px):** Dual line chart showing hodl value (white) and LP value (cyan) across a range of final prices. The gap is the IL.

**3. IL Distribution (140px):** Histogram of IL outcomes from 10K MC paths under GBM. VaR(95%) marked with a vertical red line. Mean IL in dashed green.

**4. Break-even Fee (100px):** KPI card showing the fee APR (%) needed to offset the expected IL. Comparison to actual pool fee tier shown in parentheses.

---

## 🔄 Engine Architecture & Data Flow

```
┌──────────────┐    ┌────────────────────┐    ┌──────────────────┐
│  PARAMETERS  │───▶│  IL ENGINE         │───▶│  OUTPUT MATRIX   │
│  • P₀, P₁    │    │                    │    │  • IL %          │
│  • s, σ, T   │    │  IL = 2√r/(1+r)-1 │    │  • Hodl vs LP    │
│              │    │  MC: 10K GBM paths │    │  • IL Dist.      │
│              │    │  BreakEven = IL/V  │    │  • BreakEven APR │
└──────────────┘    └────────────────────┘    └────────┬─────────┘
                                                       │
                                                       ▼
                           ┌───────────────────────────────────────┐
                           │        VISUALIZATION LAYER            │
                           │  • IL Curve (Line, Log X)            │
                           │  • Hodl vs LP (Dual Line)            │
                           │  • IL Histogram (Bar Chart)          │
                           │  • BreakEven APR (KPI Card)          │
                           └───────────────────────────────────────┘
```

### Computation Timing

Full pipeline executes in **8ms** (Desk 12). Analytical formula is $O(1)$; MC simulation of 10K paths contributes the bulk of compute.
