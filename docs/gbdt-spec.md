# GBDT Simulator — Technical Specification

> **Domain:** Machine Learning & Alternative Data
> **Engine:** Gradient Boosted Decision Trees (XGBoost/LightGBM/CatBoost)
> **Version:** 1.0.0

---

## 📊 1. The Mathematical Core

GBDT builds an ensemble of weak learners sequentially, where each tree corrects the residual errors of its predecessor using second-order Taylor approximation.

$$ŷ_i^{(t)} = ŷ_i^{(t-1)} + \eta \cdot f_t(x_i)$$

The objective at step $t$ minimizes:

$$\mathcal{L}^{(t)} = \sum_{i=1}^n \ell(y_i, ŷ_i^{(t-1)} + f_t(x_i)) + \Omega(f_t)$$

where $\Omega(f) = \gamma T + \frac{1}{2}\lambda\|w\|^2$ penalizes tree complexity, and $\eta$ is the learning rate shrinking each tree's contribution.

---

## ⚙️ 2. What Data It Needs (The Input Parameters)

| Parameter | Symbol | Domain | Default | Description |
|-----------|--------|--------|---------|-------------|
| **Learning Rate** | $\eta$ | $[0.001, 1.0]$ | $0.1$ | Step-size shrinkage — prevents overfitting |
| **Number of Estimators** | $T$ | $[10, 1000]$ | $100$ | Total boosting rounds |
| **Max Tree Depth** | $D$ | $[1, 15]$ | $6$ | Controls interaction depth |
| **L2 Regularization** | $\lambda$ | $[0, 10]$ | $1.0$ | Ridge penalty on leaf weights |
| **L1 Regularization** | $\alpha$ | $[0, 10]$ | $0.0$ | Lasso penalty on leaf weights |
| **Subsample Ratio** | $r$ | $[0.1, 1.0]$ | $0.8$ | Row sampling per boosting round |

---

## 📈 3. What It Shows After Execution (The Detailed Output)

**Training Metrics:**
- **Log Loss / RMSE** per boosting round — convergence diagnostics
- **Feature Importance:** Gain, cover, and frequency rankings
- **Train/Validation Split eval:** Early-stopping detection

**Model Diagnostics:**
- Partial dependence plots for top-5 features
- SHAP summary beeswarm (first 20 features)
- Tree structure visualization for the first 3 estimators

---

## 🎨 4. The Live Output Animation (Right Panel)

**1. Loss Convergence Curve (200px):** Dual-axis line chart plotting training loss (blue) and validation loss (red dashed) across all $T$ boosting rounds. Early stopping trigger highlighted with a vertical green marker.

**2. Feature Importance Bar Chart (160px):** Horizontal bar chart sorted by gain importance. Bars colored by feature type — numeric (cyan), categorical (amber). Top-10 features displayed with percentage labels.

**3. SHAP Summary (140px):** Beeswarm scatter of SHAP values across all features. Each point colored by feature value (red = high, blue = low). Features sorted by mean absolute SHAP descending.

**4. Tree Structure View (120px):** Interactive tree diagram of estimator #1 showing split thresholds at each node. Hovering reveals gain, cover, and predicted value.

---

## 🔄 Engine Architecture & Data Flow

```
┌──────────────┐    ┌───────────────────┐    ┌──────────────────┐
│  PARAMETERS  │───▶│  BOOSTING LOOP     │───▶│  OUTPUT MATRIX   │
│  • η, T, D   │    │  for t=1..T:      │    │  • Feature Imp.  │
│  • λ, α, r   │    │  fit fₜ to pseudo  │    │  • Loss Curve    │
│  • X_train   │    │  residuals         │    │  • SHAP Values   │
│  • y_train   │    │  ŷₜ = ŷₜ₋₁ + η·fₜ  │    │  • Tree Struct.  │
└──────────────┘    └───────────────────┘    └────────┬─────────┘
                                                      │
                                                      ▼
                          ┌───────────────────────────────────────┐
                          │         VISUALIZATION LAYER           │
                          │  • Loss Convergence (Recharts Line)   │
                          │  • Feature Importance (BarChart)      │
                          │  • SHAP Beeswarm (ScatterChart)       │
                          │  • Tree Viewer (Custom SVG)          │
                          └───────────────────────────────────────┘
```

### Computation Timing

Full pipeline executes in **25ms** (Desk 3). Gradient and Hessian computation per tree is $O(n \cdot d \cdot D)$. GPU acceleration (CUDA) available for large $n$.
