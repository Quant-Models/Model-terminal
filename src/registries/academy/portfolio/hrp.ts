// ============================================================================
// Academy dossier — HRP
// ============================================================================
import type { AcademyDossier } from '../index';
import { DOMAIN_COLORS } from '../../../shared/types/newModels';

const dossier: AcademyDossier = {
  id: 'HRP',
  name: 'Hierarchical Risk Parity (HRP)',
  domain: 'Portfolio Construction & Risk Management',
  domainColor: DOMAIN_COLORS['Portfolio Construction & Risk Management'],
  theoreticalContext: `Hierarchical Risk Parity (HRP), introduced by Marcos López de Prado in 2016, is a machine-learning-inspired portfolio allocation method that avoids the instability and estimation sensitivity of classical mean-variance optimization by replacing covariance matrix inversion with a three-step hierarchical clustering and recursive bisection procedure. The method first converts the correlation matrix into a quasi-distance metric via D_ij = √(½(1 − ρ_ij)), then applies single-linkage hierarchical clustering to build a dendrogram that groups assets with similar return behavior. Finally, weights are allocated recursively using inverse-variance weighting within each cluster, moving bottom-up through the dendrogram tree structure. HRP is fundamentally robust to estimation error in the covariance matrix because it never requires matrix inversion, naturally produces diversified portfolios with meaningful cluster structure, and handles high-dimensional asset universes where the number of assets approaches or exceeds the number of observations. The method's key theoretical advantage is that it respects the natural hierarchical grouping of assets — assigning lower weights to assets within the same cluster — rather than treating all pairwise relationships as independent of the portfolio's structure.`,
  baselineAssumptions: [
    'Asset returns are stationary over the lookback period used to estimate the correlation and variance matrices.',
    'Single-linkage clustering correctly captures the meaningful hierarchical relationships in the correlation structure.',
    'Inverse-variance weighting within each cluster is an efficient approximation to the optimal intra-cluster allocation.',
    'The correlation matrix is positive semi-definite and has no perfect correlations (ρ_ij ≠ ±1 for all i ≠ j).',
    'The recursive bisection procedure allocates risk equally across the two sub-clusters at each split level of the dendrogram.',
    'The asset universe contains at least 3 assets to produce a meaningful dendrogram with distinct clusters.',
  ],
  mathematicalFoundation: [
    'D_{ij} = \\sqrt{\\frac{1}{2}(1 - \\rho_{ij})}  (correlation-to-distance transform)',
    'w_i = \\frac{\\sigma_{ii}^{-1}}{\\sum_j \\sigma_{jj}^{-1}}  (inverse-variance cluster allocation)',
    'w_{\\text{cluster}} = \\frac{V_{\\text{sub}}^{-1}}{\\sum V_{\\text{sub}}^{-1}}  (recursive bisection across clusters)',
    'V_{\\text{sub}} = w_{\\text{sub}}^T \\Sigma_{\\text{sub}} w_{\\text{sub}}  (sub-cluster variance)',
    'HHI = \\sum_{i=1}^n w_i^2  (Herfindahl concentration index of final weights)',
    '\\text{Dendrogram Height}(k) = \\min_{i \\in C_1, j \\in C_2} D_{ij}  (single-linkage merge distance)',
  ],
  implementationCode: `import numpy as np
from scipy.cluster.hierarchy import linkage, leaves_list
from scipy.spatial.distance import squareform

def hierarchical_risk_parity(
    returns: np.ndarray,
    linkage_method: str = 'single',
) -> dict:
    """
    Hierarchical Risk Parity allocation.

    Parameters
    ----------
    returns        : np.ndarray — T x n matrix of asset returns
    linkage_method : str        — 'single', 'complete', or 'average'

    Returns
    -------
    dict with: weights, dendrogram_order, cluster_labels, portfolio_risk, hhi
    """
    T, n = returns.shape
    corr_matrix = np.corrcoef(returns, rowvar=False)
    var_vec = np.var(returns, axis=0, ddof=1)

    # Step 1: Correlation to distance
    dist_matrix = np.sqrt(0.5 * (1 - corr_matrix))
    dist_condensed = squareform(dist_matrix, checks=False)

    # Step 2: Hierarchical clustering
    Z = linkage(dist_condensed, method=linkage_method)
    order = leaves_list(Z).tolist()

    # Step 3: Recursive bisection weighting
    weights = np.ones(n)
    cluster_items = [order]

    while cluster_items:
        new_clusters = []
        for items in cluster_items:
            if len(items) <= 1:
                continue
            mid = len(items) // 2
            left = items[:mid]
            right = items[mid:]

            left_var = var_vec[left].mean() if len(left) > 1 else var_vec[left[0]]
            right_var = var_vec[right].mean() if len(right) > 1 else var_vec[right[0]]

            total_inv = 1.0 / left_var + 1.0 / right_var
            w_left = (1.0 / left_var) / total_inv
            w_right = (1.0 / right_var) / total_inv

            for i in left:
                weights[i] *= w_left
            for i in right:
                weights[i] *= w_right

            if len(left) > 1:
                new_clusters.append(left)
            if len(right) > 1:
                new_clusters.append(right)

        cluster_items = new_clusters

    # Normalize
    weights = weights / weights.sum()

    port_risk = np.sqrt(weights @ np.diag(var_vec) @ weights)
    hhi = np.sum(weights ** 2)

    return {
        "weights": weights,
        "dendrogram_order": order,
        "portfolio_risk": port_risk,
        "hhi": hhi,
        "linkage": Z,
    }
`,
  inputOutputSpec: [
    { input: 'returns — T x n matrix of historical asset returns (daily or monthly)', output: 'weights — n-vector of HRP-allocated portfolio weights (sum to 1)' },
    { input: 'linkage_method — hierarchical clustering method (single/complete/average)', output: 'dendrogram_order — leaf ordering of the hierarchical clustering tree' },
    { input: '(implicit) — correlation matrix estimated from returns', output: 'portfolio_risk — resulting portfolio volatility under HRP weights' },
    { input: '(implicit) — number of assets n and observations T', output: 'hhi — Herfindahl-Hirschman Index measuring weight concentration' },
  ],
  failureModes: [
    { condition: 'Very short return history (T < n)', consequence: 'Correlation matrix is rank-deficient; clustering produces degenerate dendrogram with all assets merged at zero distance', mitigation: 'Use Ledoit-Wolf shrinkage on the correlation matrix before clustering; require minimum T = 2n observations' },
    { condition: 'Near-perfect correlation between asset pairs (|ρ| > 0.99)', consequence: 'Distance metric approaches zero; clustering merges assets prematurely, producing concentrated cluster weights', mitigation: 'Cap |ρ| at 0.99 before computing distances; use complete linkage to prevent single-point chaining artifacts' },
    { condition: 'Regime shift during lookback period (structural break in correlations)', consequence: 'Dendrogram structure reflects a stale correlation regime; cluster assignments no longer capture current co-movements', mitigation: 'Apply exponentially weighted correlation estimation with a half-life matching the regime frequency; use rolling 126-day windows' },
    { condition: 'Large universe (n > 200) with weak pairwise correlations', consequence: 'Clustering becomes dominated by noise; dendrogram is essentially random with unstable leaf ordering', mitigation: 'Use PCA-based factor correlation matrix instead of raw pairwise correlations; reduce universe to top n/5 most liquid assets' },
    { condition: 'Asymmetric risk distributions within clusters', consequence: 'Inverse-variance weighting within clusters overweights low-variance assets that may have fat-tailed risk not captured by variance alone', mitigation: 'Use CVaR-based or downside-variance-based cluster weighting instead of standard variance; apply maximum drawdown constraints post-allocation' },
  ],
};

export default dossier;
