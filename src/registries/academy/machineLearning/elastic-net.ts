// ============================================================================
// Academy dossier — ELASTIC_NET
// ============================================================================
import type { AcademyDossier } from '../index';
import { DOMAIN_COLORS } from '../../../shared/types/newModels';

const dossier: AcademyDossier = {
  id: 'ELASTIC_NET',
  name: 'Elastic Net Regression (L1 + L2 Regularization)',
  domain: 'Machine Learning & Alternative Data',
  domainColor: DOMAIN_COLORS['Machine Learning & Alternative Data'],
  theoreticalContext: `Elastic Net regression, introduced by Hui Zou and Trevor Hastie in 2005, combines the L1 (LASSO) and L2 (Ridge) penalties into a single convex regularized objective, inheriting the feature selection capability of LASSO and the stability of Ridge regression under multicollinearity. The mixing parameter α ∈ [0,1] controls the balance between L1 and L2 components: α=1 recovers pure LASSO and α=0 recovers pure Ridge. Elastic Net addresses three key limitations of LASSO: it groups correlated variables (selecting them together rather than arbitrarily picking one), it handles the n < p situation more gracefully when groups of correlated features exist, and the solution path is continuous and more stable than LASSO. The objective function penalty is αλ||w||₁ + ½(1-α)λ||w||₂², where λ controls overall regularization strength and α controls the L1/L2 ratio. In quantitative finance, Elastic Net is particularly valuable for alpha factor construction from hundreds of candidate signals where factors naturally cluster into correlated groups (momentum variants, value variants, quality variants), and selecting representative factors from each group while maintaining predictive power is critical.`,
  baselineAssumptions: [
    'Features exhibit group structure where correlated variables should be selected or excluded together.',
    'A combination of sparsity (many zero coefficients) and coefficient shrinkage provides the optimal bias-variance tradeoff.',
    'The predictive signal is distributed across groups of related features rather than being concentrated in a few isolated variables.',
    'The n < p setting (more features than observations) requires both dimensionality reduction and coefficient stabilization.',
    'The α mixing parameter can be effectively tuned via cross-validation to find the optimal balance between L1 and L2.',
  ],
  mathematicalFoundation: [
    'Elastic Net objective: min_w ½n ||y - Xw||²₂ + αλ||w||₁ + ½(1-α)λ||w||₂²',
    'Equivalent form: min_w ||y - Xw||²₂ + λ₁||w||₁ + λ₂||w||₂², where λ₁ = 2nαλ and λ₂ = n(1-α)λ',
    'Grouping effect: If |w_j - w_k| is bounded by a function of correlation(x_j, x_k), correlated features receive similar coefficients',
    'Coordinate descent with Elastic Net: w_j ← S_n(Σ_i x_ij r_i / Σ_i x²_ij, αλ/n) / (1 + (1-α)λ), where S_n is scaled soft-thresholding',
  ],
  implementationCode: `
import numpy as np
from sklearn.linear_model import ElasticNet, ElasticNetCV
from sklearn.preprocessing import StandardScaler
from sklearn.model_selection import KFold

class ElasticNetFactorModel:
    def __init__(self, alpha=0.5, l1_ratio=0.5, max_iter=10000):
        self.alpha = alpha
        self.l1_ratio = l1_ratio
        self.max_iter = max_iter
        self.model = None
        self.scaler = StandardScaler()

    def fit(self, X, y, feature_names=None):
        self.feature_names = feature_names or [f'f_{i}' for i in range(X.shape[1])]
        X_scaled = self.scaler.fit_transform(X)
        self.model = ElasticNet(
            alpha=self.alpha, l1_ratio=self.l1_ratio,
            max_iter=self.max_iter, fit_intercept=True
        )
        self.model.fit(X_scaled, y)
        return self

    def predict(self, X):
        X_scaled = self.scaler.transform(X)
        return self.model.predict(X_scaled)

    def get_feature_selection_summary(self):
        coefs = self.model.coef_
        selected_mask = np.abs(coefs) > 1e-10
        return {
            'selected_features': [self.feature_names[i] for i in range(len(coefs)) if selected_mask[i]],
            'selected_coefficients': coefs[selected_mask],
            'n_selected': int(np.sum(selected_mask)),
            'n_total': len(coefs),
            'sparsity_ratio': 1.0 - float(np.sum(selected_mask)) / len(coefs),
            'l1_ratio': self.l1_ratio,
            'alpha': self.alpha
        }

    def cv_select_params(self, X, y, l1_ratios=None, n_alphas=50, n_splits=5):
        if l1_ratios is None:
            l1_ratios = [0.1, 0.3, 0.5, 0.7, 0.9, 0.95, 1.0]
        X_scaled = self.scaler.fit_transform(X)
        kf = KFold(n_splits=n_splits, shuffle=True, random_state=42)
        best_score = np.inf
        best_params = {}
        results = []
        for l1_ratio in l1_ratios:
            alphas, mse_path = self._find_alphas(X_scaled, y, l1_ratio, kf, n_alphas)
            best_idx = np.argmin(mse_path.mean(axis=1))
            results.append({
                'l1_ratio': l1_ratio,
                'best_alpha': alphas[best_idx],
                'best_mse': mse_path.mean(axis=1)[best_idx]
            })
            if mse_path.mean(axis=1)[best_idx] < best_score:
                best_score = mse_path.mean(axis=1)[best_idx]
                best_params = {'alpha': alphas[best_idx], 'l1_ratio': l1_ratio}
        self.alpha = best_params['alpha']
        self.l1_ratio = best_params['l1_ratio']
        return best_params, best_score, results

    def _find_alphas(self, X_scaled, y, l1_ratio, kf, n_alphas):
        from sklearn.linear_model import lasso_path
        alphas = np.logspace(-4, 2, n_alphas)
        mse_path = np.zeros((len(alphas), kf.get_n_splits()))
        for fold_idx, (train_idx, val_idx) in enumerate(kf.split(X_scaled)):
            for alpha_idx, alpha in enumerate(alphas):
                model = ElasticNet(alpha=alpha, l1_ratio=l1_ratio, max_iter=self.max_iter)
                model.fit(X_scaled[train_idx], y[train_idx])
                y_pred = model.predict(X_scaled[val_idx])
                mse_path[alpha_idx, fold_idx] = np.mean((y_pred - y[val_idx])**2)
        return alphas, mse_path

    def stability_selection(self, X, y, n_bootstrap=100, threshold=0.7):
        n_samples, n_features = X.shape
        selection_counts = np.zeros(n_features)
        X_scaled = StandardScaler().fit_transform(X)
        for _ in range(n_bootstrap):
            boot_idx = np.random.choice(n_samples, size=n_samples, replace=True)
            model = ElasticNet(alpha=self.alpha, l1_ratio=self.l1_ratio, max_iter=self.max_iter)
            model.fit(X_scaled[boot_idx], y[boot_idx])
            selection_counts += (np.abs(model.coef_) > 1e-10).astype(float)
        selection_probs = selection_counts / n_bootstrap
        stable_features = np.where(selection_probs >= threshold)[0]
        return stable_features, selection_probs
`,
  inputOutputSpec: [
    { input: 'Feature matrix X of shape (n_samples, n_features) with grouped and correlated financial alpha factors', output: 'Sparse coefficient vector with correlated features grouped and non-informative features eliminated' },
    { input: 'Target vector y of shape (n_samples,) representing forward returns or risk-adjusted performance metrics', output: 'Prediction ŷ of shape (n_samples,) combining L1-selected features with L2-shrunken coefficients' },
    { input: 'Hyperparameter pair (alpha, l1_ratio) controlling overall regularization and L1/L2 balance', output: 'Cross-validated MSE surface across the (alpha, l1_ratio) grid for optimal parameter selection' },
    { input: 'Bootstrap resamples for stability selection to identify consistently selected features', output: 'Selection probability vector indicating how frequently each feature is included across bootstrap iterations' },
  ],
  failureModes: [
    { condition: 'Incorrect l1_ratio setting where pure L1 (α=1) is used but features are highly correlated within groups', consequence: 'Arbitrary single-feature selection from correlated groups, losing group-level predictive information and creating unstable models', mitigation: 'Tune l1_ratio via cross-validation, prefer values between 0.5-0.9 for grouped data, and use stability selection to validate' },
    { condition: 'Over-regularization where the total penalty (λ) is too strong, shrinking all coefficients toward zero', consequence: 'Underfitting with excessive bias, where even genuinely predictive features are suppressed below useful thresholds', mitigation: 'Use ElasticNetCV with logarithmically spaced alphas, validate on time-series cross-validation, and check training vs. validation MSE' },
    { condition: 'Feature scaling omitted, causing L1 and L2 penalties to act unequally across features of different magnitudes', consequence: 'Larger-magnitude features receive disproportionately more shrinkage, distorting the regularization-induced feature selection', mitigation: 'Always standardize features (zero mean, unit variance) before fitting, and inverse-transform coefficients for interpretation' },
  ],
};

export default dossier;
