# Deep Hedging with RL — Technical Specification

> **Domain:** Bleeding Edge & Quantum Finance
> **Engine:** Reinforcement Learning for Optimal Derivative Hedging
> **Version:** 1.0.0

---

## 📊 1. The Mathematical Core

A policy network $\pi_\theta(\cdot|S_t)$ outputs hedge positions $\delta_t$ at each time step. The objective minimizes expected discounted PnL variance under transaction costs:

$$\min_\theta \mathbb{E}\left[\sum_{t=0}^{T-1} \beta^t \cdot \text{PnL}_t(\delta_t^\theta)\right]$$

where the PnL at step $t$ accounts for mark-to-market changes and transaction costs:

$$\text{PnL}_t = \delta_{t-1}(S_t - S_{t-1}) - c \cdot S_t |\delta_t - \delta_{t-1}|$$

The environment follows Black-Scholes dynamics for the underlying $S_t$, with the agent learning a non-linear delta-hedging strategy that outperforms closed-form BSM delta.

---

## ⚙️ 2. What Data It Needs (The Input Parameters)

| Parameter | Symbol | Domain | Default | Description |
|-----------|--------|--------|---------|-------------|
| **Spot Price** | $S_0$ | $[1, 500]$ | $100$ | Initial underlying price |
| **Strike** | $K$ | $[1, 500]$ | $100$ | Option strike price (ATM) |
| **Time to Maturity** | $T$ | $[0.1, 3]$ | $1.0$ | Years until option expiry |
| **Risk-Free Rate** | $r$ | $[0, 0.2]$ | $0.05$ | Continuously compounded rate |
| **Volatility** | $\sigma$ | $[0.05, 0.8]$ | $0.2$ | Annualized underlying vol |
| **Hedging Steps** | $N$ | $[5, 252]$ | $50$ | Discrete rebalancing intervals |
| **Episodes** | $E$ | $[10, 1000]$ | $200$ | Training episodes |
| **Learning Rate** | $\eta$ | $[1e-5, 0.01]$ | $0.001$ | Adam optimizer step size |
| **Transaction Cost** | $c$ | $[0, 0.01]$ | $0.001$ | Proportional cost per trade |

---

## 📈 3. What It Shows After Execution (The Detailed Output)

- Final hedge PnL distribution over the last 100 episodes
- Comparison of RL hedge PnL vs BSM delta-hedge PnL
- Cumulative reward curve across training
- Hedge position trajectory ($\delta_t$) across a sample episode

---

## 🎨 4. The Live Output Animation (Right Panel)

**1. PnL Distribution (180px):** Histogram overlay of RL agent PnL (cyan) vs BSM benchmark (white) from 1000 test episodes. Mean and VaR(95%) annotated.

**2. Training Reward Curve (160px):** Smoothed line chart of episodic returns. Rolling mean (window=10) in solid line, raw returns in faint background.

**3. Hedge Position Timeline (160px):** Step-by-step $\delta_t$ for a single episode. RL position in cyan, BSM delta in dashed white. Rebalancing actions visible as discrete jumps.

**4. Underlying Path (120px):** Simulated GBM price path for the same episode, color-coded regions showing in/out-of-money status.

---

## 🔄 Engine Architecture & Data Flow

```
┌──────────────┐    ┌────────────────────┐    ┌──────────────────┐
│  PARAMETERS  │───▶│  DEEP HEDGING RL   │───▶│  OUTPUT MATRIX   │
│  • S₀,K,T,σ  │    │                    │    │  • PnL Dist.     │
│  • r,N,E,c   │    │  π_θ: obs → δₜ    │    │  • vs BSM Delta  │
│  • env: GBM  │    │  Reward: PnLₜ     │    │  • Training Crv  │
└──────────────┘    └────────────────────┘    └────────┬─────────┘
                                                       │
                                                       ▼
                           ┌───────────────────────────────────────┐
                           │        VISUALIZATION LAYER            │
                           │  • PnL Histogram (Recharts)          │
                           │  • Reward Curve (Line)               │
                           │  • Hedge Position (Line + Dashed)    │
                           │  • Underlying Path (Area)            │
                           └───────────────────────────────────────┘
```

### Computation Timing

Full pipeline executes in **70ms** (Desk 10). Each episode simulates $N$ GBM steps with $N$ policy network forward passes. GPU acceleration reduces per-step cost.
