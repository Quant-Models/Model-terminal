# Deep Q-Network Agent — Technical Specification

> **Domain:** Bleeding Edge & Quantum Finance
> **Engine:** Value-Based Deep Reinforcement Learning with Experience Replay
> **Version:** 1.0.0

---

## 📊 1. The Mathematical Core

DQN approximates the optimal action-value function $Q^*(s,a)$ using a neural network. The Bellman optimality equation provides the update target:

$$Q(s,a) = r + \gamma \max_{a'} Q(s', a')$$

The network is trained by minimizing the mean squared Bellman error using **experience replay** and a **target network** $Q^-$ for stability:

$$\mathcal{L}(\theta) = \mathbb{E}_{(s,a,r,s') \sim \mathcal{D}}\left[(r + \gamma \max_{a'} Q^-(s', a'; \theta^-) - Q(s,a;\theta))^2\right]$$

The $\epsilon$-greedy policy balances exploration and exploitation: with probability $\epsilon$ choose a random action, otherwise $a = \arg\max_a Q(s,a)$.

---

## ⚙️ 2. What Data It Needs (The Input Parameters)

| Parameter | Symbol | Domain | Default | Description |
|-----------|--------|--------|---------|-------------|
| **Trading Days** | $D$ | $[10, 252]$ | $30$ | Steps per episode |
| **Episodes** | $E$ | $[10, 1000]$ | $200$ | Training episodes |
| **Learning Rate** | $\eta$ | $[1e-5, 0.01]$ | $0.001$ | Adam step size |
| **Discount Factor** | $\gamma$ | $[0.9, 0.999]$ | $0.99$ | Future reward discount |
| **Exploration Rate** | $\epsilon$ | $[0, 1]$ | $1.0$ | Initial random action prob |
| **Min Exploration** | $\epsilon_{\min}$ | $[0, 0.5]$ | $0.01$ | Floor for $\epsilon$ decay |
| **Decay Rate** | $\epsilon_d$ | $[0.9, 0.999]$ | $0.995$ | Per-episode $\epsilon$ multiplier |

---

## 📈 3. What It Shows After Execution (The Detailed Output)

- Episodic reward convergence curve
- Average Q-value over time (over/underestimation diagnosis)
- $\epsilon$ decay schedule visualization
- Action frequency histogram (policy preference)

---

## 🎨 4. The Live Output Animation (Right Panel)

**1. Episodic Reward (180px):** Line chart of total reward per episode. Rolling mean (window=10) in cyan. Target reward level shown as dashed horizontal line.

**2. Average Q-Values (140px):** Dual line chart — predicted $Q(s,\pi(s))$ in cyan, target network $Q^-(s,\pi(s))$ in white dashed. Divergence indicates instability.

**3. $\epsilon$ Decay Schedule (120px):** Line chart showing $\epsilon$ value over episodes. Three phases: exploration (high $\epsilon$), decay (exponential drop), exploitation (floor).

**4. Action Frequency (160px):** Grouped bar chart of actions taken in the last 100 episodes. Buy (green), Sell (red), Hold (gray). Frequency labels on each bar.

---

## 🔄 Engine Architecture & Data Flow

```
┌──────────────┐    ┌────────────────────┐    ┌──────────────────┐
│  PARAMETERS  │───▶│  DQN ENGINE        │───▶│  OUTPUT MATRIX   │
│  • D, E, η   │    │                    │    │  • Reward Curve  │
│  • γ, ε...   │    │  Replay buffer 𝒟   │    │  • Avg Q-Values  │
│  • env        │    │  ε-greedy action   │    │  • ε Schedule   │
│              │    │  Q-update via MSE   │    │  • Action Freq   │
└──────────────┘    │  Target: soft copy │    └────────┬─────────┘
                    └────────────────────┘             │
                                                       ▼
                           ┌───────────────────────────────────────┐
                           │        VISUALIZATION LAYER            │
                           │  • Reward Curve (Line)               │
                           │  • Q-Value Comparison (Dual Line)    │
                           │  • ε Schedule (Line)                 │
                           │  • Action Freq (Grouped Bar)         │
                           └───────────────────────────────────────┘
```

### Computation Timing

Full pipeline executes in **45ms** (Desk 10). Experience replay samples batches of size 32 from a buffer of the last 10,000 transitions.
