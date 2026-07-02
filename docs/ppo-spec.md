# Proximal Policy Optimization — Technical Specification

> **Domain:** Bleeding Edge & Quantum Finance
> **Engine:** Policy Gradient with Clipped Surrogate Objective
> **Version:** 1.0.0

---

## 📊 1. The Mathematical Core

PPO optimizes a clipped surrogate objective to update the policy $\pi_\theta$ while constraining step size:

$$L^{\text{CLIP}}(\theta) = \mathbb{E}_t\left[\min(r_t(\theta) \hat{A}_t, \;\text{clip}(r_t(\theta), 1-\epsilon, 1+\epsilon) \hat{A}_t)\right]$$

where $r_t(\theta) = \frac{\pi_\theta(a_t|s_t)}{\pi_{\theta_{\text{old}}}(a_t|s_t)}$ is the probability ratio and $\hat{A}_t$ is the advantage estimate (GAE). The clip prevents destructive policy updates.

The total loss adds a value function error and entropy bonus:

$$L_t^{\text{total}} = L_t^{\text{CLIP}} - c_1 L_t^{\text{VF}} + c_2 H[\pi_\theta](\cdot|s_t)$$

---

## ⚙️ 2. What Data It Needs (The Input Parameters)

| Parameter | Symbol | Domain | Default | Description |
|-----------|--------|--------|---------|-------------|
| **Trading Days** | $D$ | $[10, 252]$ | $30$ | Steps per episode |
| **Episodes** | $E$ | $[10, 1000]$ | $200$ | Training episodes |
| **Learning Rate** | $\eta$ | $[1e-5, 0.01]$ | $3e-4$ | Adam step size |
| **Discount Factor** | $\gamma$ | $[0.9, 0.999]$ | $0.99$ | Future reward discount |
| **Clip Epsilon** | $\epsilon$ | $[0.05, 0.5]$ | $0.2$ | Clipping range for ratio |
| **Epochs per Update** | $K$ | $[1, 20]$ | $10$ | SGD passes per batch |

---

## 📈 3. What It Shows After Execution (The Detailed Output)

- Mean episodic reward over training (smoothed)
- Policy entropy over time (exploration decay)
- Value function loss and policy loss curves
- Final policy action distribution (histogram)

---

## 🎨 4. The Live Output Animation (Right Panel)

**1. Episodic Reward (180px):** Line chart of total reward per episode. Rolling mean (window=10) in cyan. Shaded standard deviation band.

**2. Policy Entropy (140px):** Line chart showing $- \sum \pi(a|s)\log\pi(a|s)$ over episodes. Decreasing trend indicates policy convergence.

**3. Action Distribution (160px):** Histogram of actions selected by the final policy over 1000 steps. Overlaid with the initial random policy distribution (dashed white).

**4. Loss Components (140px):** Stacked area chart of policy loss (blue), value loss (red), and negative entropy (green) across training.

---

## 🔄 Engine Architecture & Data Flow

```
┌──────────────┐    ┌────────────────────┐    ┌──────────────────┐
│  PARAMETERS  │───▶│  PPO ENGINE        │───▶│  OUTPUT MATRIX   │
│  • D, E, η   │    │                    │    │  • Reward Curve  │
│  • γ, ε, K   │    │  collect T steps   │    │  • Policy Entr.  │
│  • env        │    │  compute Âₜ (GAE)  │    │  • Action Dist.  │
│              │    │  Lᶜᴸᴵᴾ update θ    │    │  • Loss Comp.    │
└──────────────┘    └────────────────────┘    └────────┬─────────┘
                                                       │
                                                       ▼
                           ┌───────────────────────────────────────┐
                           │        VISUALIZATION LAYER            │
                           │  • Reward Curve (Line + Shade)       │
                           │  • Policy Entropy (Line)             │
                           │  • Action Histogram (Recharts Bar)   │
                           │  • Loss Stack (Stacked Area)         │
                           └───────────────────────────────────────┘
```

### Computation Timing

Full pipeline executes in **55ms** (Desk 10). Each iteration collects $D$ environment steps and performs $K$ SGD epochs on the gathered batch.
