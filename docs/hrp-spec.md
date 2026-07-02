# Hierarchical Risk Parity (HRP) — Technical Specification

> **Domain:** Portfolio Construction & Risk Management
> **Engine:** Hierarchical Clustering + Inverse-Variance Allocation
> **Version:** 1.0.0 | **computeTime:** 30ms | **Desk:** Desk 9

---

## 📊 1. The Mathematical Core

HRP builds a portfolio without inverting the covariance matrix, using three steps:

**Step 1 — Correlation to Distance:** Convert the correlation matrix $\rho$ into a distance metric:

$$ D_{ij} = \sqrt{\frac{1}{2}(1 - \rho_{ij})} $$

**Step 2 — Hierarchical Clustering:** Use single-linkage clustering to build a tree structure grouping similar assets.

**Step 3 — Inverse-Variance Allocation:** Within each cluster, allocate weights inversely proportional to variance, then recursively combine:

$$ w_i = \frac{\sigma_{ii}^{-1}}{\sum_j \sigma_{jj}^{-1}} $$

---

## ⚙️ 2. Input Parameters

| Parameter | Symbol | Default | Range | Description |
|-----------|--------|---------|-------|-------------|
| Number of Assets | $n$ | 5 | $[2, 50]$ | Universe size |
| Lookback Days | $d$ | 252 | $[63, 756]$ | Return history window |
| Linkage Method | — | 'single' | single/average/ward | Clustering linkage |

---

## 📈 3. Detailed Output

| Metric | Formula | Interpretation |
|--------|---------|----------------|
| Optimal Weights | $w^*$ | Hierarchically allocated weights |
| Dendrogram | — | Asset clustering tree structure |
| Portfolio Risk | $\sigma_p$ | Post-allocation portfolio volatility |
| Concentration | $HHI = \sum w_i^2$ | Herfindahl concentration index |

---

## 🎨 4. Live Output Animation

**1. Dendrogram Tree (260px):** Full hierarchical clustering tree with colored branches per cluster. Hover shows cluster membership and distance threshold.

**2. Weight Allocation Treemap (180px):** Treemap with nested rectangles showing cluster groups and individual asset allocations.

**3. Risk Contribution Matrix (100px):** Heatmap of pairwise risk contributions showing cluster boundaries.

---

## 🔄 Engine Architecture & Data Flow

```
┌──────────────┐    ┌───────────────────┐    ┌──────────────────┐
│  PARAMETERS  │───▶│  CLUSTERING       │───▶│  RECURSIVE       │
│  • n, d      │    │  ENGINE           │    │  WEIGHTING       │
│  • ρ matrix  │    │  Dij = √(½(1-ρij))│    │  w_i = σii⁻¹/∑σjj⁻¹│
│  • linkage   │    │  tree = cluster(D)│    │  bisection       │
└──────────────┘    └───────────────────┘    └────────┬─────────┘
                                                      │
                                                      ▼
                              ┌──────────────────────────────────┐
                              │  OUTPUT LAYER                    │
                              │  • Dendrogram data               │
                              │  • Weight vector                 │
                              │  • Cluster membership            │
                              └──────────────────────────────────┘
```

Clustering is $O(n^2)$ with single linkage. Total compute: **30ms**.
