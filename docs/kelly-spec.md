# Kelly Criterion — Technical Specification

> **Domain:** Portfolio Construction & Risk Management
> **Engine:** Growth-Optimal Position Sizing
> **Version:** 1.0.0 | **computeTime:** 5ms | **Desk:** Desk 9

---

## 📊 1. The Mathematical Core

The Kelly Criterion maximizes the expected logarithmic growth rate of capital by sizing bets optimally:

$$ f^* = \frac{bp - q}{b} = \frac{p}{a} - \frac{q}{b} $$

where $p$ is the win probability, $q = 1-p$ is the loss probability, $b$ is the net odds received on the bet (profit per unit wagered), and $a$ is the loss fraction.

For continuous distributions (Normal approximation):

$$ f^* = \frac{\mu}{\sigma^2} $$

The optimal growth rate is then:

$$ g^* = p \cdot \ln(1 + bf^*) + q \cdot \ln(1 - af^*) $$

---

## ⚙️ 2. Input Parameters

| Parameter | Symbol | Default | Range | Description |
|-----------|--------|---------|-------|-------------|
| Win Probability | $p$ | 0.55 | $[0, 1]$ | Estimated win rate |
| Odds Ratio | $b$ | 1.2 | $[0.1, 10]$ | Profit per unit risked |
| Risk-Free Rate | $r_f$ | 0.04 | $[0, 0.10]$ | Opportunity cost |
| Total Capital | $C$ | 100,000 | $[1K, 100M]$ | Bankroll size |

---

## 📈 3. Detailed Output

| Metric | Formula | Interpretation |
|--------|---------|----------------|
| Optimal Fraction | $f^*$ | Fraction of capital to wager |
| Growth Rate | $g^*$ | Log-optimal growth per period |
| Half-Kelly | $f^*/2$ | Conservative 50% sizing |
| Ruin Probability | $P(C \to 0)$ | Risk of full drawdown |

---

## 🎨 4. Live Output Animation

**1. Growth vs Fraction Curve (240px):** Parabolic curve of $g(f)$ with $f^*$ marked as a vertical dashed line. Half-Kelly and 2x Kelly points shown.

**2. Capital Simulation Tracer (160px):** Monte Carlo paths of capital evolution under Kelly, Half-Kelly, and full-bet sizing strategies.

**3. Fraction Gauge (80px):** Speedometer-style gauge showing $f^*$ on $[0, 1]$ with color zones (green = safe, yellow = aggressive, red = overbetting).

---

## 🔄 Engine Architecture & Data Flow

```
┌──────────────┐    ┌───────────────────┐    ┌──────────────────┐
│  PARAMETERS  │───▶│  KELLY FORMULA    │───▶│  GROWTH          │
│  • p, b, r_f │    │  f* = (bp-q)/b    │    │  SIMULATOR       │
│  • C         │    │  g* = E[ln(1+bf)] │    │  MC capital paths│
└──────────────┘    └───────────────────┘    └──────────────────┘
```

Pure closed-form calculation — no iteration. Total compute: **5ms**.
