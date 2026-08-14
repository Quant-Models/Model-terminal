// ============================================================================
// Academy dossier — LASSO_REGRESSION
// ============================================================================
import type { AcademyDossier } from '../index';
import { DOMAIN_COLORS } from '../../../shared/types/newModels';

const dossier: AcademyDossier = {
  id: 'LASSO_REGRESSION',
  name: 'L1-Regularized Linear Regression (LASSO)',
  domain: 'Machine Learning & Alternative Data',
  domainColor: DOMAIN_COLORS['Machine Learning & Alternative Data'],
  theoreticalContext: `Least Absolute Shrinkage and Selection Operator (LASSO) regression, introduced by Robert Tibshirani in 1996, performs simultaneous variable selection and regularization by adding an L1 penalty term to the ordinary least squares (OLS) objective function. The L1 penalty induces sparsity in the coefficient vector by driving some coefficients exactly to zero, effectively performing automatic feature selection and yielding interpretable parsimonious models. The geometric intuition lies in the diamond-shaped constraint region of the L1 norm, whose vertices align with coordinate axes, increasing the probability of optimal solutions lying on axes where certain coefficients vanish. The LASSO solution path traces coefficient trajectories as the regularization parameter λ varies, revealing the order of variable entry into the active set. In quantitative finance, LASSO is fundamental for alpha factor selection from large candidate pools, constructing sparse predictive models for expected returns, building interpretable credit scoring models, and performing portfolio construction where sparse loading vectors enhance turnover control. The method works well when the true underlying model is sparse—many factors have zero true effect—and provides a principled approach to the bias-variance tradeoff through the regularization parameter.`,
  baselineAssumptions: [
    'The true data-generating process is approximately sparse, with many potential predictors having zero or negligible true coefficients.',
    'Linear relationships between features and the target variable are sufficient to capture the dominant signal.',
    'Multicollinearity among features exists but can be resolved through selective inclusion of representative variables.',
    'The number of potential predictors (p) may exceed the number of observations (n), requiring dimensionality reduction.',
    'Feature scaling is applied so that the L1 penalty acts uniformly across all predictors.',
  ],
  mathematicalFoundation: [
    'LASSO objective: min_w ½n ||y - Xw||²₂ + λ||w||₁, where λ ≥ 0 is the regularization parameter controlling sparsity',
    'Coordinate descent update: w_j ← S(Σ_i x_ij(y_i - Σ_{k≠j} x_ik w_k)/Σ_i x²_ij, λ/n) / 1, where S is the soft-thresholding operator',
    'Soft-thresholding: S(z, γ) = sign(z) max(|z| - γ, 0), the proximal operator for the L1 norm',
    'Solution path: The regularization path λ₁ > λ₂ > ... > λ_K traces how coefficients enter/exit the active set as regularization decreases',
  ],
  implementationCode: `
import numpy as np
from sklearn.linear_model import Lasso, LassoCV
from sklearn.preprocessing import StandardScaler
from sklearn.model_selection import TimeSeriesSplit

class LassoFactorModel:
    def __init__(self, alpha=0.01, max_iter=10000, tol=1e-4):
        self.alpha = alpha
        self.max_iter = max_iter
        self.tol = tol
        self.model = None
        self.scaler = StandardScaler()
        self.feature_names = None

    def fit(self, X, y, feature_names=None):
        self.feature_names = feature_names or [f'f_{i}' for i in range(X.shape[1])]
        X_scaled = self.scaler.fit_transform(X)
        self.model = Lasso(alpha=self.alpha, max_iter=self.max_iter,
                          tol=self.tol, fit_intercept=True)
        self.model.fit(X_scaled, y)
        return self

    def predict(self, X):
        X_scaled = self.scaler.transform(X)
        return self.model.predict(X_scaled)

    def get_selected_features(self):
        coefs = self.model.coef_
        selected_mask = np.abs(coefs) > 1e-10
        return {
            'names': [self.feature_names[i] for i in range(len(coefs)) if selected_mask[i]],
            'coefficients': coefs[selected_mask],
            'n_selected': int(np.sum(selected_mask)),
            'n_total': len(coefs)
        }

    def fit_regularization_path(self, X, y, n_alphas=50):
        X_scaled = self.scaler.fit_transform(X)
        alphas = np.logspace(-4, 1, n_alphas)
        path_coefs = []
        for alpha in alphas:
            model = Lasso(alpha=alpha, max_iter=self.max_iter)
            model.fit(X_scaled, y)
            path_coefs.append(model.coef_.copy())
        return alphas, np.array(path_coefs)

    def cv_select_alpha(self, X, y, n_splits=5):
        X_scaled = self.scaler.fit_transform(X)
        tscv = TimeSeriesSplit(n_splits=n_splits)
        lasso_cv = LassoCV(alphas=None, cv=tscv, max_iter=self.max_iter)
        lasso_cv.fit(X_scaled, y)
        self.alpha = lasso_cv.alpha_
        self.model = lasso_cv
        return self.alpha, lasso_cv.mse_path_.mean(axis=1)
`,
  inputOutputSpec: [
    { input: 'Feature matrix X of shape (n_samples, n_features) with standardized predictor variables (factors, technical indicators)', output: 'Coefficient vector w of shape (n_features,) with many zero entries indicating feature selection' },
    { input: 'Target vector y of shape (n_samples,) representing returns, credit scores, or other continuous financial outcomes', output: 'Predicted values ŷ of shape (n_samples,) from the sparse linear model with L1-selected features only' },
    { input: 'Regularization parameter λ controlling the tradeoff between model fit and coefficient sparsity', output: 'Regularization path showing coefficient trajectories as a function of λ across the solution path' },
    { input: 'Cross-validation fold specifications for selecting the optimal regularization strength', output: 'Optimal alpha value and mean squared error for each candidate regularization parameter' },
  ],
  failureModes: [
    { condition: 'Grouped or highly correlated features where LASSO arbitrarily selects one representative and discards others', consequence: 'Unstable feature selection across different samples, with important variables excluded due to collinearity with slightly stronger correlates', mitigation: 'Use Elastic Net which combines L1 and L2 penalties, apply Group LASSO for structured feature groups, or pre-cluster correlated features' },
    { condition: 'When n < p and the true model is not sparse, or all features have small but non-zero true effects', consequence: 'Overly sparse model that discards many weakly predictive features, resulting in high bias and suboptimal prediction', mitigation: 'Check sparsity assumption, consider Ridge regression if coefficients are diffuse, or use Elastic Net with high L2 ratio' },
    { condition: 'Target variable is non-linearly related to predictors or has heavy-tailed error distribution', consequence: 'Linear LASSO misses non-linear patterns and is sensitive to outliers in the response variable', mitigation: 'Apply non-linear feature engineering (polynomial, interactions), use Huber loss variant, or combine with tree-based models in stacking' },
  ],
};

export default dossier;
