# Conditional Value at Risk (CVaR) — Technical Specification

> **Domain:** Portfolio Construction & Risk Management
> **Engine:** Expected Shortfall via Tail Averaging
> **Version:** 1.0.0 | **computeTime:** 22ms | **Desk:** Desk 9

---

## 📊 1. The Mathematical Core

CVaR (Expected Shortfall) is the average of portfolio returns that fall below the VaR threshold:

$$ \text{CVaR}_\alpha = -\mathbb{E}[R \mid R \leq -\text{VaR}_\alpha] $$

Equivalently, as an integral over the loss distribution's tail:

$$ \text{CVaR}_\alpha = -\frac{1}{\alpha} \int_0^\alpha F^{-1}(p) \, dp $$

where $F$ is the CDF of portfolio returns. For $N$ scenarios with returns $r_1, \ldots, r_N$:

$$ \text{CVaR}_\alpha = -\frac{1}{\lfloor N\alpha \rfloor} \sum_{i=1}^{\lfloor N\alpha \rfloor} r_{(i)} $$

where $r_{(1)} \leq r_{(2)} \leq \cdots$ are the sorted returns.

---

## ⚙️ 2. Input Parameters

| Parameter | Symbol | Default | Range | Description |
|-----------|--------|---------|-------|-------------|
| Confidence | $\alpha$ | 0.95 | $[0.90, 0.99]$ | Tail probability threshold |
| Scenarios | $N$ | 10,000 | $[500, 100K]$ | Number of simulated paths |
| Target Return | $R_t$ | 8.5% | $[0, 25\%]$ | Minimum acceptable return |

---

## 📈 3. Detailed Output

| Metric | Formula | Interpretation |
|--------|---------|----------------|
| CVaR | $-\mathbb{E}[R \mid R \leq -\text{VaR}_\alpha]$ | Average tail loss |
| VaR at $\alpha$ | $F^{-1}(\alpha)$ | Threshold loss level |
| Tail Ratio | $\text{CVaR} / \text{VaR}$ | Tail heaviness indicator |
| Shortfall Probability | $P(R < -\text{VaR})$ | Actual tail frequency |

---

## 🎨 4. Live Output Animation

**1. Tail Distribution Plot (240px):** Histogram with the left tail ($<\text{VaR}$) shaded red, VaR as vertical line, and CVaR as a dashed green line.

**2. Confidence Sweep (140px):** Line chart of CVaR values across $\alpha \in [0.90, 0.99]$ showing tail sensitivity.

**3. Scenario Rank Table (100px):** Scrollable list of worst-10 scenarios with return, VaR flag, and CVaR contribution.

---

## 🔄 Engine Architecture & Data Flow

```
┌──────────────┐    ┌───────────────────┐    ┌──────────────────┐
│  PARAMETERS  │───▶│  SCENARIO         │───▶│  TAIL            │
│  • α, N, R_t │    │  GENERATOR        │    │  AVERAGER        │
│               │    │  MC path engine   │    │  sort + tail mean│
└──────────────┘    └───────────────────┘    └──────────────────┘
```

Tail averaging is $O(N \log N)$ due to sorting. Total compute: **22ms**.
