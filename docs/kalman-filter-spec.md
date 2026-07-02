# KALMAN_FILTER — Technical Specification

> **Domain:** Statistical Arbitrage & Econometrics
> **Engine:** Linear Quadratic Estimation — Kalman Filter Recursion
> **Version:** 1.0.0

---

## 📊 1. The Mathematical Core

### Step A: State-Space Representation

Define the latent state $\mathbf{x}_t \in \mathbb{R}^{n}$ and observation $y_t \in \mathbb{R}^{m}$:

$$\mathbf{x}_t = \mathbf{F} \mathbf{x}_{t-1} + \mathbf{w}_t, \quad \mathbf{w}_t \sim \mathcal{N}(\mathbf{0}, \mathbf{Q})$$

$$y_t = \mathbf{H} \mathbf{x}_t + v_t, \quad v_t \sim \mathcal{N}(0, R)$$

where $\mathbf{F}$ is the state transition matrix, $\mathbf{H}$ is the observation matrix, $\mathbf{Q}$ is the process noise covariance, and $R$ is the observation noise variance.

### Step B: Predict Step

Prior state estimate and its covariance:

$$\hat{\mathbf{x}}_{t|t-1} = \mathbf{F} \hat{\mathbf{x}}_{t-1|t-1}$$

$$\mathbf{P}_{t|t-1} = \mathbf{F} \mathbf{P}_{t-1|t-1} \mathbf{F}' + \mathbf{Q}$$

### Step C: Update Step

The Kalman gain $\mathbf{K}_t$ optimally weighs the innovation (measurement residual):

$$\mathbf{K}_t = \mathbf{P}_{t|t-1} \mathbf{H}' (\mathbf{H} \mathbf{P}_{t|t-1} \mathbf{H}' + R)^{-1}$$

$$\hat{\mathbf{x}}_{t|t} = \hat{\mathbf{x}}_{t|t-1} + \mathbf{K}_t (y_t - \mathbf{H} \hat{\mathbf{x}}_{t|t-1})$$

$$\mathbf{P}_{t|t} = (\mathbf{I} - \mathbf{K}_t \mathbf{H}) \mathbf{P}_{t|t-1}$$

---

## ⚙️ 2. What Data It Needs (The Input Parameters)

| Parameter | Symbol | Domain | Default | Description |
|-----------|--------|--------|---------|-------------|
| **Number of States** | $n$ | $[1, 5]$ | $2$ | Dimension of the latent state vector |
| **Number of Observations** | $m$ | $[1, 3]$ | $1$ | Dimension of the measurement vector |
| **Process Noise Scale** | $\mathbf{Q}$ | $[1e-4, 1.0]$ | $0.01$ | Diagonal entries of state transition noise |
| **Observation Noise Scale** | $R$ | $[1e-4, 1.0]$ | $0.10$ | Measurement error variance |
| **Forecast Horizon** | $n_{\text{days}}$ | $[1, 60]$ | $20$ | Number of filtering steps |

---

## 📈 3. What It Shows After Execution (The Detailed Output)

| Metric | Formula | Interpretation |
|--------|---------|----------------|
| **Filtered States** | $\hat{\mathbf{x}}_{t\|t}$ | Posterior estimate of each latent state |
| **Kalman Gain Norm** | $\|\mathbf{K}_t\|$ | How aggressively the filter incorporates new observations |
| **Innovation Sequence** | $y_t - \mathbf{H} \hat{\mathbf{x}}_{t\|t-1}$ | Prediction errors — white under correct specification |
| **Posterior Covariance** | $\mathbf{P}_{t\|t}$ | Uncertainty around the state estimate |

---

## 🎨 4. The Live Output Animation (Right Panel)

### The Interaction Physics

**1. State Trace Overlay (280px):** Multi-line chart showing each dimension of $\hat{\mathbf{x}}_{t|t}$ (distinct neon colors) over the filtering window. Shaded bands around each trace indicate $\pm 2\sigma$ posterior uncertainty from $\mathbf{P}_{t|t}$. Increasing $\mathbf{Q}$ widens the bands and makes the filter more responsive; increasing $R$ smooths the trace but increases lag.

**2. Innovation Histogram (120px):** A rolling histogram of the last $n$ standardized innovations. A white vertical reference line at zero. Under the correct model, innovations should be approximately $\mathcal{N}(0, 1)$ — deviations indicate model misspecification.

**3. Kalman Gain Scalar (80px):** A compact sparkline showing $\|\mathbf{K}_t\|$ over time. Early in the run, gain is high as the filter learns; it converges to a steady-state value. Adjusting $\mathbf{Q}$/$R$ changes the asymptotic gain level.

**4. Observation vs Prediction (100px):** Overlaid line chart of $y_t$ (observed, white) and $\mathbf{H} \hat{\mathbf{x}}_{t|t-1}$ (predicted, cyan). The gap visualizes the innovation sequence.

---

## 🔄 Engine Architecture & Data Flow

```
┌─────────────────────────────────────────────────────────────────────┐
│               KALMAN FILTER ENGINE DATA FLOW                          │
├─────────────────────────────────────────────────────────────────────┤
│                                                                     │
│  ┌──────────────┐     ┌──────────────────┐     ┌───────────────┐   │
│  │  PARAMETER   │────▶│  PREDICT STEP    │────▶│  UPDATE STEP  │   │
│  │  CONTROLS    │     │  x̂ = F·x̂         │     │  K = P·H'·S⁻¹ │   │
│  │  • n, m      │     │  P = F·P·F' + Q  │     │  x̂ += K·y    │   │
│  │  • Q, R      │     └──────────────────┘     │  P = (I-KH)P │   │
│  │  • nDays     │                              └───────┬───────┘   │
│  └──────────────┘                                      │           │
│         ▼                                              ▼           │
│  ┌──────────────────────────────────────────────────────────────┐   │
│  │            VISUALIZATION LAYER                                │   │
│  │  • State trace ± 2σ bands (multi-line)                       │   │
│  │  • Innovation histogram                                      │   │
│  │  • Kalman gain sparkline                                     │   │
│  │  • Observed vs predicted overlay                              │   │
│  └──────────────────────────────────────────────────────────────┘   │
│                                                                     │
└─────────────────────────────────────────────────────────────────────┘
```

### Computation Timing

Each filtering step requires O($n^3$) matrix operations. For $n \leq 5$ and 500 steps, total execution is **18ms**. The steady-state Kalman gain is reached within approximately $2n$ steps.
