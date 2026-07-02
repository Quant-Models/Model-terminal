# LSTM & GRU — Technical Specification

> **Domain:** Machine Learning & Alternative Data
> **Engine:** Gated Recurrent Neural Networks for Sequence Modeling
> **Version:** 1.0.0

---

## 📊 1. The Mathematical Core

**LSTM Cell:** Three gates control the flow of information through the cell state $c_t$:

$$f_t = \sigma(W_f[h_{t-1}, x_t] + b_f) \quad \text{(forget gate)}$$
$$i_t = \sigma(W_i[h_{t-1}, x_t] + b_i) \quad \text{(input gate)}$$
$$\tilde{c}_t = \tanh(W_c[h_{t-1}, x_t] + b_c) \quad \text{(candidate)}$$
$$c_t = f_t \odot c_{t-1} + i_t \odot \tilde{c}_t \quad \text{(cell update)}$$
$$o_t = \sigma(W_o[h_{t-1}, x_t] + b_o) \quad \text{(output gate)}$$
$$h_t = o_t \odot \tanh(c_t)$$

**GRU:** Merges forget and input gates into a single update gate $z_t$, with a reset gate $r_t$.

---

## ⚙️ 2. What Data It Needs (The Input Parameters)

| Parameter | Symbol | Domain | Default | Description |
|-----------|--------|--------|---------|-------------|
| **Lookback Window** | $L$ | $[1, 60]$ | $10$ | Past steps used for prediction |
| **Sequence Length** | $T$ | $[1, 60]$ | $10$ | Training sequence truncation length |
| **Epochs** | $E$ | $[1, 200]$ | $50$ | Full passes over training data |
| **Learning Rate** | $\eta$ | $[1e-5, 0.1]$ | $0.01$ | Adam optimizer step size |

---

## 📈 3. What It Shows After Execution (The Detailed Output)

**Training:**
- Training and validation loss curves per epoch
- Final RMSE on the test set
- Gradient norm history (exploding gradient detection)

**Predictions:**
- Actual vs predicted overlay for the last $T$ steps
- Rolling forecast with confidence intervals (1-3 sigma)
- ACF/PACF of residuals for model adequacy check

---

## 🎨 4. The Live Output Animation (Right Panel)

**1. Loss Convergence (180px):** Dual-axis line chart — training loss (blue), validation loss (red). Best epoch marked with a star.

**2. Prediction vs Actual (200px):** Overlaid line chart. Actual prices in white, predicted in cyan. Shaded 95% confidence band around predictions.

**3. Hidden State Activation (140px):** Heatmap of the hidden state $h_t$ across all time steps (rows) and hidden units (columns). Shows how the network encodes temporal patterns.

**4. Gate Activity (120px):** Stacked area chart of mean forget gate ($f_t$), input gate ($i_t$), and output gate ($o_t$) activations per time step.

---

## 🔄 Engine Architecture & Data Flow

```
┌──────────────┐    ┌───────────────────┐    ┌──────────────────┐
│  PARAMETERS  │───▶│  LSTM/GRU ENGINE  │───▶│  OUTPUT MATRIX   │
│  • L, T      │    │                    │    │  • Loss Curves   │
│  • E, η      │    │  hₜ, cₜ = cell(   │    │  • Predictions   │
│  • X_seq     │    │    hₜ₋₁, cₜ₋₁,xₜ) │    │  • Gate Activ.   │
│  • y_seq     │    │  Adam optimizer    │    │  • Residual ACF  │
└──────────────┘    └────────┬───────────┘    └────────┬─────────┘
                             │                         │
                             ▼                         ▼
       ┌───────────────────────────────────────────────────────┐
       │              VISUALIZATION LAYER                      │
       │  • Loss Convergence (Recharts Line)                   │
       │  • Prediction Overlay (Recharts Line)                │
       │  • Hidden State Heatmap (Custom SVG)                 │
       │  • Gate Activity (Stacked AreaChart)                 │
       └───────────────────────────────────────────────────────┘
```

### Computation Timing

Full pipeline executes in **55ms** (Desk 3). Complexity: $O(T \cdot h^2)$ per step where $h$ is hidden dimension. Backpropagation through time (BPTT) unrolls for $T$ steps.
