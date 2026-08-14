// ============================================================================
// Academy dossier — GRADIENT_BOOSTED_TREES
// ============================================================================
import type { AcademyDossier } from '../index';
import { DOMAIN_COLORS } from '../../../shared/types/newModels';

const dossier: AcademyDossier = {
  id: 'GRADIENT_BOOSTED_TREES',
  name: 'Gradient Boosted Decision Trees (XGBoost/LightGBM/CatBoost)',
  domain: 'Machine Learning & Alternative Data',
  domainColor: DOMAIN_COLORS['Machine Learning & Alternative Data'],
  theoreticalContext: `Gradient Boosted Decision Trees (GBDT) sequentially construct an ensemble of weak learners—typically shallow decision trees—where each new tree is fitted to the negative gradient of the loss function evaluated on the residuals of the current ensemble. The framework generalizes functional gradient descent in function space, minimizing an arbitrary differentiable loss by additive model updates. XGBoost introduces second-order Newton boosting with L1/L2 regularization on leaf weights and tree complexity, along with a sparsity-aware split-finding algorithm for missing values. LightGBM employs histogram-based split finding, Gradient-based One-Side Sampling (GOSS), and Exclusive Feature Bundling (EFB) to dramatically reduce training time on high-dimensional datasets. CatBoost adds ordered boosting with random permutations to mitigate target leakage and native handling of categorical features through ordered target statistics. In quantitative finance, GBDT models dominate cross-sectional alpha generation, credit scoring, and factor ranking tasks due to their superior tabular data performance, interpretability via feature importance, and robustness to missing data and outliers.`,
  baselineAssumptions: [
    'The target variable can be approximated by an additive expansion of weak hypothesis functions from a function space.',
    'Features are predominantly tabular and relatively independent, or the model can learn sufficient interactions through tree depth.',
    'The loss function is differentiable so that first and optionally second-order gradients can be computed.',
    'Moderate overfitting is acceptable if mitigated by regularization, early stopping, and cross-validation.',
    'The training dataset contains sufficient samples to learn meaningful splits without memorizing noise.',
  ],
  mathematicalFoundation: [
    'F_m(x) = F_{m-1}(x) + η · h_m(x), where h_m minimizes the pseudo-residual loss in function space (functional gradient descent)',
    'L^(φ) = Σ_i l(y_i, ŷ_i) + Σ_k Ω(f_k), with Ω(f_k) = γT + ½λΣ_j w_j² + αΣ_j |w_j| (XGBoost regularization)',
    'g_i = ∂l(y_i, ŷ_i)/∂ŷ_i, h_i = ∂²l(y_i, ŷ_i)/∂ŷ_i² (first and second-order gradient statistics)',
    'Split gain: Gain = ½[G_L²/(H_L+λ) + G_R²/(H_R+λ) - (G_L+G_R)²/(H_L+H_R+λ)] - γ (optimal split selection)',
  ],
  implementationCode: `
import numpy as np
from sklearn.tree import DecisionTreeRegressor
from sklearn.metrics import mean_squared_error

class GradientBoostedTrees:
    def __init__(self, n_estimators=500, learning_rate=0.05, max_depth=4,
                 subsample=0.8, reg_lambda=1.0, reg_alpha=0.0):
        self.n_estimators = n_estimators
        self.learning_rate = learning_rate
        self.max_depth = max_depth
        self.subsample = subsample
        self.reg_lambda = reg_lambda
        self.reg_alpha = reg_alpha
        self.trees = []
        self.base_prediction = None

    def _compute_gradients(self, y, y_pred):
        residuals = y - y_pred
        hessians = np.ones_like(residuals)
        return residuals, hessians

    def fit(self, X, y):
        self.base_prediction = np.mean(y)
        y_pred = np.full(y.shape, self.base_prediction)
        for m in range(self.n_estimators):
            grad, hess = self._compute_gradients(y, y_pred)
            tree = DecisionTreeRegressor(max_depth=self.max_depth)
            indices = np.random.choice(len(X), size=int(len(X)*self.subsample), replace=True)
            tree.fit(X[indices], -grad[indices])
            update = tree.predict(X)
            y_pred += self.learning_rate * update
            self.trees.append(tree)
        return self

    def predict(self, X):
        y_pred = np.full(X.shape[0], self.base_prediction)
        for tree in self.trees:
            y_pred += self.learning_rate * tree.predict(X)
        return y_pred

    def feature_importance(self, X_shape):
        importances = np.zeros(X_shape[1])
        for tree in self.trees:
            importances += tree.feature_importances_
        importances /= len(self.trees)
        return importances
`,
  inputOutputSpec: [
    { input: 'Feature matrix X of shape (n_samples, n_features) with numerical or encoded categorical data', output: 'Predicted values ŷ of shape (n_samples,) for regression or probability estimates for classification' },
    { input: 'Target vector y of shape (n_samples,) with real-valued labels or class labels', output: 'Feature importance scores of shape (n_features,) ranking each variable\'s contribution to splits' },
    { input: 'Validation set (X_val, y_val) for early stopping during training iterations', output: 'Tree ensemble structure with sequential weak learners and their associated leaf weights' },
    { input: 'Hyperparameter configuration including learning rate, tree depth, regularization strengths, and subsample ratio', output: 'Convergence diagnostics and out-of-bag performance metrics across boosting rounds' },
  ],
  failureModes: [
    { condition: 'Overfitting due to too many boosting rounds or excessive tree depth on small datasets', consequence: 'Model memorizes training noise, leading to poor generalization on unseen data and degraded cross-validated performance', mitigation: 'Apply early stopping with validation monitoring, use subsampling, tune L1/L2 regularization, and limit max_depth to 3-8' },
    { condition: 'Severe class imbalance or distribution shift between training and production data', consequence: 'Model biased toward majority class or fails to capture regime changes, producing systematically skewed predictions', mitigation: 'Use stratified sampling, adjust class weights, retrain on recent data windows, and monitor prediction drift statistics' },
    { condition: 'High multicollinearity among features causing unstable split decisions across correlated variables', consequence: 'Feature importance becomes unreliable and split allocation is arbitrary among correlated predictors', mitigation: 'Apply feature selection preprocessing, use SHAP interaction values for diagnosis, or combine correlated features via PCA' },
  ],
};

export default dossier;
