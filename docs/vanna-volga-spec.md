# Vanna-Volga Model — Technical Specification

> **Domain:** Derivatives Pricing & Volatility
> **Engine:** Market-implied correction for vanilla/exotic options
> **Version:** 1.0.0

---

## 📊 1. The Mathematical Core

The Vanna-Volga method computes a smile-adjusted option price by hedging three main risks: delta ($\Delta$), vanna ($\partial \Delta / \partial \sigma$), and volga ($\partial^2 C / \partial \sigma^2$). The correction is proportional to the cost of hedging these risks using three liquid benchmark options (typically 25-delta put, ATM, 25-delta call).

### Price Adjustment

The smile-adjusted price $C$ is the Black-Scholes price at ATM vol plus a correction:

$$C(K) = C_{\text{BS}}(K, \sigma_{\text{ATM}}) + \text{Vanna}(K) \cdot x(K) + \text{Volga}(K) \cdot y(K)$$

### Vanna and Volga

$$\text{Vanna} = \frac{\partial \Delta}{\partial \sigma} = e^{-rT} \phi(d_1) \frac{d_2}{\sigma}$$

$$\text{Volga} = \frac{\partial^2 C}{\partial \sigma^2} = e^{-rT} S_0 \phi(d_1) \sqrt{T} \cdot \frac{d_1 d_2}{\sigma}$$

### Correction Weights

The weights $x$ and $y$ are determined by matching the cost of vanna and volga hedging using the three benchmark options:

$$\begin{bmatrix} x \\ y \end{bmatrix} = \begin{bmatrix} Vanna_{25P} & Volga_{25P} \\ Vanna_{ATM} & Volga_{ATM} \\ Vanna_{25C} & Volga_{25C} \end{bmatrix}^+ \begin{bmatrix} C_{mkt}(25P) - C_{BS}(25P) \\ 0 \\ C_{mkt}(25C) - C_{BS}(25C) \end{bmatrix}$$

---

## ⚙️ 2. What Data It Needs (The Input Parameters)

| Parameter | Symbol | Domain | Default | Description |
|-----------|--------|--------|---------|-------------|
| **Skew Intensity** | $\text{skew}$ | $[-2.0, 2.0]$ | $-0.5$ | Controls the 25-delta call/put vol spread |

---

## 📈 3. What It Shows After Execution (The Detailed Output)

| Metric | Formula | Interpretation |
|--------|---------|----------------|
| **Smile Price** | $C(K)$ | Vanna-Volga corrected option price |
| **Vanna Cost** | $\text{Vanna}(K) \cdot x$ | Cost contribution from skew hedging |
| **Volga Cost** | $\text{Volga}(K) \cdot y$ | Cost contribution from convexity hedging |
| **Correction %** | $(C - C_{\text{BS}}) / C_{\text{BS}}$ | Percentage deviation from flat-vol price |
| **Breakdown** | $\Delta, \text{Vanna}, \text{Volga}$ | Risk decomposition at each strike |

---

## 🎨 4. The Live Output Animation (Right Panel)

**1. Smile Correction — Vanna and Volga Contributions (220px):**

A stacked area chart showing total price = BS price (grey base) + Vanna adjustment (blue overlay) + Volga adjustment (orange overlay). The Vanna component crosses zero at ATM; Volga is always positive (convexity).

**2. Vanna-Volga Surface — Correction vs Strike (150px):**

A line chart of the percentage correction across strikes. The typical "S" shape: negative skew gives a downward correction for puts, upward for calls.

**3. Hedging Cost Breakdown (120px):**

A horizontal bar chart showing the cost of hedging vanna and volga using each of the three benchmark options. The 25-delta put hedge is typically the most expensive.

**4. Risk Exposure — $\Delta, \Gamma, \text{Vanna}, \text{Volga}$ (80px):**

A 2x2 grid of small line charts showing each Greek as a function of spot for the selected strike.

---

## 🔄 Engine Architecture & Data Flow

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                    VANNA-VOLGA ENGINE DATA FLOW                              │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                             │
│  ┌──────────────┐   ┌────────────────────────┐   ┌────────────────────┐   │
│  │  PARAMETER   │──▶│  BENCHMARK OPTION      │──▶│  MATRIX SOLVER     │   │
│  │  CONTROLS    │   │  GENERATOR             │   │  Pseudo-inverse    │   │
│  │  • skew      │   │  25P, ATM, 25C        │   │  for weights x, y  │   │
│  │  (S₀,K,T,r,σ)│   │  vols read from skew   │   │                    │   │
│  └──────────────┘   └────────────────────────┘   └──────────┬─────────┘   │
│                                                              │            │
│                                                              ▼            │
│  ┌──────────────────────────────────────────────────────────────────────┐   │
│  │                   STRIKE-BY-STRIKE CORRECTOR                         │   │
│  │  C(K) = C_BS(K, σ_ATM) + Vanna(K)·x + Volga(K)·y for 61 strikes   │   │
│  └──────────────────────────────────────────────────────────────────────┘   │
│                              │                                             │
│                              ▼                                             │
│  ┌──────────────────────────────────────────────────────────────────────┐   │
│  │                    VISUALIZATION LAYER                              │   │
│  │  • Smile Correction Stacked Area (Fill) — Correction vs Strike     │   │
│  │  • Hedging Cost Bar Chart — Risk Exposure Grid (4 Mini Charts)      │   │
│  └──────────────────────────────────────────────────────────────────────┘   │
└──────────────────────────────────────────────────────────────────────────────┘
```

### Computation Timing

Full pipeline executes in approximately **12ms** — the dominant cost is evaluating the Vanna and Volga formulae for 61 strikes. The matrix pseudo-inverse is a $2 \times 2$ solve (negligible). No simulation or iteration is required.
