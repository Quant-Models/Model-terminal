# Network Topology Financial Contagion — Technical Specification

> **Domain:** Climate Risk & Systemic Contagion
> **Engine:** Interbank Network Contagion with Fire-Sale Dynamics
> **Version:** 1.0.0

---

## 📊 1. The Mathematical Core

The banking network is modeled as a weighted directed graph $G = (V, E, W)$ where nodes are banks and edges represent interbank exposures. When bank $j$ defaults, its creditors absorb losses proportional to their exposure:

$$\Delta E_i = \sum_{j \in \text{defaulted}} w_{ij} \cdot \min(\Delta E_j, 0)$$

where $w_{ij}$ is bank $i$'s exposure to bank $j$ as a fraction of $i$'s Tier 1 capital. A bank defaults when $\Delta E_i$ exceeds its capital buffer:

$$\text{Default}_i = \mathbb{1}\left[\sum_{j} w_{ij} \cdot \min(\Delta E_j, 0) < -\text{Capital}_i\right]$$

The contagion propagates in rounds until no further defaults occur. Fire sales amplify losses when distressed banks sell assets at a discount:

$$\text{Loss}_{\text{fire}} = \gamma \cdot \text{AssetsSold}$$

---

## ⚙️ 2. What Data It Needs (The Input Parameters)

| Parameter | Symbol | Domain | Default | Description |
|-----------|--------|--------|---------|-------------|
| **Number of Banks** | $N$ | $[5, 200]$ | $20$ | Nodes in the interbank network |
| **Interbank Ratio** | $\omega$ | $[0, 0.8]$ | $0.3$ | Avg interbank exposure (% assets) |
| **Capital Ratio** | $c$ | $[0.02, 0.2]$ | $0.08$ | Tier 1 capital / assets |
| **Shock Size** | $s$ | $[0, 0.5]$ | $0.1$ | Initial asset devaluation shock |
| **Fire-Sale Discount** | $\gamma$ | $[0, 0.3]$ | $0.05$ | Loss rate on forced asset sales |

---

## 📈 3. What It Shows After Execution (The Detailed Output)

- Contagion cascade depth (rounds until stability)
- Number of defaulted banks and total assets affected
- Network-level metrics: degree distribution, centrality, clustering
- Systemic vulnerability index ($\text{SVI} = \text{LostAssets} / \text{TotalAssets}$)
- Fire-sale loss contribution breakdown

---

## 🎨 4. The Live Output Animation (Right Panel)

**1. Network Graph (220px):** Force-directed graph of the interbank network. Node size = total assets, color = health status (green=solvent, yellow=distressed, red=defaulted). Edges fade as contagion propagates.

**2. Cascade Timeline (160px):** Step-based bar chart showing number of defaults per contagion round. Cumulative defaults as a line overlay.

**3. Shock Sensitivity (120px):** Line chart of total defaults ($y$) vs initial shock size $s$ ($x$). Threshold effects visible as sharp jumps at critical $s$ values.

**4. Vulnerability Ranking (100px):** Horizontal bar chart of the top-5 most systemically important banks ranked by contagion impact (Almeida–Eisenberg index).

---

## 🔄 Engine Architecture & Data Flow

```
┌──────────────┐    ┌────────────────────────┐    ┌──────────────────┐
│  PARAMETERS  │───▶│  NETWORK CONTAGION     │───▶│  OUTPUT MATRIX   │
│  • N, ω, c   │    │  ENGINE                │    │  • Default Chain │
│  • s, γ      │    │                        │    │  • Cascade Depth │
│              │    │  Adj. matrix from ω    │    │  • Defaulted $   │
│              │    │  while new defaults:   │    │  • SVI Index     │
│              │    │    propagate losses     │    │  • Centrality    │
│              │    │    apply fire-sales     │    └────────┬─────────┘
└──────────────┘    └────────────────────────┘             │
                                                           ▼
                               ┌───────────────────────────────────────┐
                               │         VISUALIZATION LAYER           │
                               │  • Network Graph (D3 Force)          │
                               │  • Cascade Timeline (Bar + Line)     │
                               │  • Shock Sensitivity (Line)          │
                               │  • Vulnerability Rank (Bar)          │
                               └───────────────────────────────────────┘
```

### Computation Timing

Full pipeline executes in **35ms** (Desk 14). Worst-case $O(N^3)$ for cascade propagation through the adjacency matrix. Typically converges in 3-7 rounds.
