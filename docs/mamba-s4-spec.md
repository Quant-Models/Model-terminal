# Mamba / S4 Architecture — Technical Specification

> **Domain:** Machine Learning & Alternative Data
> **Engine:** Structured State Space Sequence Model with Selective Scan
> **Version:** 1.0.0

---

## 📊 1. The Mathematical Core

State space models map a 1-D input $x_t$ to an output $y_t$ through a latent state $h_t$:

$$h_t = A h_{t-1} + B x_t$$
$$y_t = C h_t + D x_t$$

Mamba introduces **selective state spaces** where transition matrices $A, B, C$ depend on the input $x_t$, enabling content-aware recurrence:

$$h_t = A(x_t) h_{t-1} + B(x_t) x_t$$
$$y_t = C(x_t) h_t$$

The structured parameterization uses HiPPO initialization for $A$ and a hardware-efficient parallel scan (selective scan) for recurrence, avoiding the quadratic cost of attention.

---

## ⚙️ 2. What Data It Needs (The Input Parameters)

| Parameter | Symbol | Domain | Default | Description |
|-----------|--------|--------|---------|-------------|
| **State Dimension** | $N$ | $[16, 256]$ | $64$ | Latent state size |
| **Expansion Factor** | $E$ | $[1, 4]$ | $2$ | Model width multiplier |
| **Sequence Length** | $T$ | $[64, 4096]$ | $1024$ | Input sequence length |
| **Selective Mode** | — | $\{0, 1\}$ | $1$ | Enable input-dependent dynamics |

---

## 📈 3. What It Shows After Execution (The Detailed Output)

- Hidden state trajectories across all $T$ time steps
- Output predictions vs ground truth for next-token/next-step tasks
- Perplexity / MSE on the validation set
- Selective scan kernel timings (hardware utilization report)

---

## 🎨 4. The Live Output Animation (Right Panel)

**1. State Evolution (200px):** Heatmap of the $N$ hidden state dimensions across all $T$ time steps. Structured patterns reflect the HiPPO memory initialization.

**2. Selective Gate Activity (160px):** Line chart showing $A(x_t)$ and $B(x_t)$ gate values at each step. Spikes indicate the model "paying attention" to specific inputs.

**3. Prediction vs Ground Truth (180px):** Overlaid line chart for the target sequence. Predictions in cyan, ground truth in white. Shaded confidence interval from the state variance.

**4. Scan Kernel Timing (80px):** Horizontal bar chart comparing wall-clock time of the selective scan vs standard attention for the same sequence length.

---

## 🔄 Engine Architecture & Data Flow

```
┌──────────────┐    ┌────────────────────┐    ┌──────────────────┐
│  PARAMETERS  │───▶│  MAMBA ENGINE      │───▶│  OUTPUT MATRIX   │
│  • N, E, T   │    │                    │    │  • State Traj.   │
│  • input_seq │    │  hₜ = A(xₜ)hₜ₋₁    │    │  • Predictions   │
│              │    │       + B(xₜ)xₜ    │    │  • Perplexity    │
│              │    │  Selective scan    │    │  • Timings       │
└──────────────┘    └────────────────────┘    └────────┬─────────┘
                                                       │
                                                       ▼
                           ┌───────────────────────────────────────┐
                           │        VISUALIZATION LAYER            │
                           │  • State Heatmap (Custom SVG)        │
                           │  • Selective Gates (Recharts Line)   │
                           │  • Prediction Overlay (Line)         │
                           │  • Scan Timing (Horizontal Bar)      │
                           └───────────────────────────────────────┘
```

### Computation Timing

Full pipeline executes in **45ms**. The selective scan achieves $O(T \cdot N)$ complexity (linear in sequence length) vs $O(T^2)$ for standard attention, enabling long-context processing.
