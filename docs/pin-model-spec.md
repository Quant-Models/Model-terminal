# Probability of Informed Trading (PIN) — Technical Specification

> **Domain:** Market Microstructure & Algorithmic Execution
> **Engine:** Maximum Likelihood Estimation with EKOP Trade-Process Model
> **Version:** 1.0.0

---

## 📊 1. The Mathematical Core

PIN estimates the probability that a randomly selected trade originates from an informed participant, using the structural EKOP (Easley, Kiefer, O'Hara, Paperman) model of order arrival.

### Step A: The Trade-Generating Process

On each day, nature selects the information state:

- **Good news** (prob $\alpha$): informed traders buy, no informed sells
- **Bad news** (prob $\alpha$): informed traders sell, no informed buys
- **No news** (prob $1 - \alpha$): no informed activity

Informed orders arrive at rate $\mu$; uninformed buy and sell orders arrive at rate $\epsilon$.

### Step B: Likelihood Function

The daily likelihood of observing $B$ buys and $S$ sells under the EKOP mixture:

$$\mathcal{L}(B, S \mid \alpha, \mu, \epsilon) = (1 - \alpha) \cdot e^{-2\epsilon} \frac{\epsilon^{B+S}}{B! S!} + \alpha \cdot e^{-(\mu + 2\epsilon)} \frac{\epsilon^{B} (\mu + \epsilon)^{S}}{B! S!} + \alpha \cdot e^{-(\mu + 2\epsilon)} \frac{(\mu + \epsilon)^{B} \epsilon^{S}}{B! S!}$$

The full-sample likelihood is the product over $D$ days:

$$\mathcal{L}_{\text{total}} = \prod_{d=1}^{D} \mathcal{L}(B_d, S_d \mid \alpha, \mu, \epsilon)$$

### Step C: PIN Calculation

$$\text{PIN} = \frac{\alpha \mu}{\alpha \mu + 2\epsilon}$$

PIN ranges from 0 (no informed trading) to 1 (every trade is informed). Typical equity values are 0.10–0.25.

---

## ⚙️ 2. What Data It Needs (The Input Parameters)

| Parameter | Symbol | Default | Description |
|-----------|--------|---------|-------------|
| **Days** | $D$ | 252 | Number of trading days in sample |
| **Simulations** | $N$ | 1000 | Monte Carlo replications for confidence |
| **Info Event Prob** | $\alpha$ | 0.05 | Probability of news arrival each day |
| **Informed Order Rate** | $\mu$ | 1000 | Arrival rate of informed orders (per day) |
| **Uninformed Order Rate** | $\epsilon$ | 500 | Arrival rate of uninformed orders (per day) |
| **Signal Direction** | $\delta$ | 0.5 | Probability of good vs bad news |

---

## 📈 3. What It Shows After Execution (The Detailed Output)

| Metric | Formula | Interpretation |
|--------|---------|----------------|
| **PIN** | $\alpha \mu / (\alpha \mu + 2\epsilon)$ | Core probability of informed trading |
| **PIN Std Error** | Bootstrap SE | Uncertainty around the point estimate |
| **95% CI** | $[\text{PIN}_{2.5\%}, \text{PIN}_{97.5\%}]$ | Bootstrap confidence interval |
| **Daily Buys (mean)** | $\bar{B}$ | Average buy count across simulation |
| **Daily Sells (mean)** | $\bar{S}$ | Average sell count across simulation |
| **Order Imbalance** | $\bar{B} - \bar{S}$ | Net directional flow |

---

## 🎨 4. The Live Output Animation (Right Panel)

**1. Buy-Sell Distribution (220px):** A 2D histogram/heatmap of $(B, S)$ outcomes from the MC replications. The contour ellipse is centered at $(\bar{B}, \bar{S})$; the major axis skew reveals the directional bias from $\delta$.

**2. PIN Convergence Trace (150px):** A line chart of cumulative PIN as days are added sequentially. The estimate stabilizes as $D$ grows; the confidence band (shaded) narrows.

**3. Daily Trade Volume (120px):** A paired bar chart — blue bars for buys, red bars for sells, stacked or grouped per day. The gap between the two represents order imbalance.

**4. Parameter Decomposition (80px):** A horizontal bar showing $\alpha$ (news prob), $\mu$ (informed rate), and $\epsilon$ (uninformed rate) with their contributions to PIN visually weighted.

### The Interaction Physics
- **Raising $\alpha$:** More days have informed trading — PIN increases, the buy-sell heatmap shows fatter tails, convergence takes fewer days.
- **Increasing $\mu$:** Informed orders arrive faster — PIN rises; the buy-sell contour becomes more elliptical (more imbalance).
- **Raising $\epsilon$:** Uninformed noise grows — PIN decreases as informed trades are diluted; the heatmap becomes more symmetric.

---

## 🔄 Engine Architecture & Data Flow

```
┌──────────────┐     ┌──────────────────┐     ┌──────────────────┐
│  PARAMETER   │────▶│  EKOP DATA       │────▶│  MLE / BOOTSTRAP │
│  CONTROLS    │     │  GENERATOR       │     │  • Likelihood    │
│  • α, μ, ε   │     │  • Draw news     │     │    calculation   │
│  • D, N, δ   │     │  • Poisson B,S  │     │  • PIN formula   │
│               │     │  • D daily       │     │  • Bootstrap SE  │
│               │     │    observations  │     │  • Conf interval │
└──────────────┘     └──────────────────┘     └────────┬─────────┘
                                                         │
                                                         ▼
                          ┌───────────────────────────────────┐
                          │  VISUALIZATION LAYER              │
                          │  • Buy-Sell Heatmap (Contour)    │
                          │  • PIN Convergence (Line + CI)   │
                          │  • Daily Trade Volume (Bar)      │
                          │  • Parameter Decomposition       │
                          └───────────────────────────────────┘
```

### Computation Timing
Full pipeline executes in **2-5ms** for $D=252$ days with $N=1000$ MC replications. The bootstrap loop dominates; all operations are vectorized.

---

