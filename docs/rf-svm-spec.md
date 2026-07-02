# Random Forests & SVM — Technical Specification

> **Domain:** Machine Learning & Alternative Data
> **Engine:** Bagged Decision Trees & Maximum-Margin Classification
> **Version:** 1.0.0

---

## 📊 1. The Mathematical Core

**Random Forest:** An ensemble of $B$ bootstrapped decision trees, each trained on a random subset of features. The final prediction averages individual tree outputs:

$$ŷ_i = \frac{1}{B} \sum_{b=1}^{B} T_b(x_i)$$

**SVM (Dual Formulation):** Finds the maximum-margin separating hyperplane, allowing soft-margin classification via slack variables $\xi_i$:

$$\min_{w,b,\xi} \frac{1}{2}\|w\|^2 + C \sum_{i=1}^n \xi_i \quad \text{s.t.} \quad y_i(w^T x_i + b) \geq 1 - \xi_i, \; \xi_i \geq 0$$

---

## ⚙️ 2. What Data It Needs (The Input Parameters)

| Parameter | Symbol | Domain | Default | Description |
|-----------|--------|--------|---------|-------------|
| **Number of Estimators** | $B$ | $[10, 500]$ | $100$ | Number of trees in the forest |
| **Max Tree Depth** | $D$ | $[1, 20]$ | $6$ | Maximum depth per tree |
| **SVM Regularization** | $C$ | $[0.01, 100]$ | $1.0$ | Inverse regularization strength |
| **Kernel Coefficient** | $\gamma$ | $[0.001, 10]$ | $0.1$ | RBF kernel width ($\gamma$) |

---

## 📈 3. What It Shows After Execution (The Detailed Output)

**Random Forest:**
- Out-of-bag (OOB) error estimate
- Feature importance (mean decrease in impurity)
- Tree depth histogram across the ensemble

**SVM:**
- Number of support vectors identified
- Margin width ($2/\|w\|$)
- Classification accuracy on test split

**Shared:** Confusion matrix, precision/recall/F1 per class.

---

## 🎨 4. The Live Output Animation (Right Panel)

**1. OOB Error Curve (180px):** Line chart tracking cumulative OOB error as trees are added. Shaded confidence band showing $\pm 1\sigma$ across 5 bootstrap replicates.

**2. Decision Boundary (200px):** 2D contour plot of the SVM decision function (first two PCA components). Support vectors highlighted with larger markers. Margin boundaries shown as dashed lines.

**3. Tree Depth Distribution (140px):** Histogram of tree depths across the forest. Mean depth marked with a vertical dashed line.

**4. Confusion Matrix (120px):** Heatmap grid of predicted vs actual classes. Color intensity proportional to count.

---

## 🔄 Engine Architecture & Data Flow

```
┌──────────────┐    ┌────────────────────┐    ┌──────────────────┐
│  PARAMETERS  │───▶│  DUAL ENGINE       │───▶│  OUTPUT MATRIX   │
│  • B, D, C   │    │                    │    │  • OOB Error     │
│  • γ, X, y   │    │  RF: B×tree fit    │    │  • SVM Support   │
│              │    │  SVM: QP solver     │    │  • Confusion     │
└──────────────┘    └────────────────────┘    └────────┬─────────┘
                                                       │
                                                       ▼
                           ┌──────────────────────────────────────┐
                           │        VISUALIZATION LAYER           │
                           │  • OOB Error (Recharts Line)         │
                           │  • Decision Boundary (Contour)       │
                           │  • Depth Histogram (BarChart)        │
                           │  • Confusion Matrix (Heatmap)        │
                           └──────────────────────────────────────┘
```

### Computation Timing

Full pipeline executes in **28ms** (Desk 3). RF: $O(B \cdot n \log n)$. SVM: $O(n^2)$ to $O(n^3)$ depending on kernel.
