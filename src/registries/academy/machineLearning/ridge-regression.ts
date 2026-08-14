// ============================================================================
// Academy dossier — RIDGE_REGRESSION
// ============================================================================
import type { AcademyDossier } from '../index';
import { DOMAIN_COLORS } from '../../../shared/types/newModels';

const dossier: AcademyDossier = {
  id: 'RIDGE_REGRESSION',
  name: 'L2-Regularized Linear Regression (Ridge)',
  domain: 'Machine Learning & Alternative Data',
  domainColor: DOMAIN_COLORS['Machine Learning & Alternative Data'],
  theoreticalContext: `Ridge regression, introduced by Arthur Hoerl and Robert Kennard in 1970, addresses multicollinearity and overfitting in linear models by adding an L2 (squared Euclidean norm) penalty to the least squares objective function. Unlike LASSO, Ridge regression shrinks all coefficients toward zero proportionally but never sets any exactly to zero, retaining all features in the model while reducing the variance of coefficient estimates. The closed-form solution, (X^T X + λI)^{-1} X^T y, is analytically tractable and numerically stable, with the regularization term ensuring the matrix (X^T X + λI) is always invertible even when X^T X is singular due to multicollinearity or p > n. The Bayesian interpretation places a zero-mean Gaussian prior on coefficients, with λ controlling the prior variance. In quantitative finance, Ridge regression is preferred when the predictive signal is distributed across many weakly correlated factors—common in factor-based alpha models where hundreds of characteristics each contribute small explanatory power. It is also used as a building block in portfolio optimization, where the shrinkage estimator of the covariance matrix (Ledoit-Wolf) applies similar L2-based stabilization principles.`,
  baselineAssumptions: [
    'The true regression coefficients are all non-zero but small, making the model dense rather than sparse.',
    'Multicollinearity among predictors inflates OLS variance, necessitating coefficient shrinkage for stable estimation.',
    'Linear relationships adequately describe the conditional expectation of the target given the features.',
    'All features contribute weakly to prediction, and discarding any would degrade model performance.',
    'Gaussian prior on coefficient magnitude is a reasonable regularization assumption for the problem domain.',
  ],
  mathematicalFoundation: [
    'Ridge objective: min_w ||y - Xw||²₂ + λ||w||₂² = w^T(X^T X + λI)w - 2w^T X^T y + y^T y',
    'Closed-form solution: w_ridge = (X^T X + λI)^{-1} X^T y, always invertible for λ > 0',
    'Bayesian interpretation: P(w|X,y) ∝ P(y|X,w) · N(0, λ^{-1}I), posterior mode equals Ridge estimate',
    'Shrinkage factor: ||w_ridge||₂² ≤ ||w_OLS||₂² for all λ > 0, with degree of shrinkage controlled by λ/(λ + eigenvalue_j)',
  ],
  implementationCode: `
import numpy as np
from sklearn.linear_model import Ridge, RidgeCV
from sklearn.preprocessing import StandardScaler
from sklearn.model_selection import KFold

class RidgeFactorModel:
    def __init__(self, alpha=1.0):
        self.alpha = alpha
        self.model = None
        self.scaler = StandardScaler()
        self.weights = None
        self.intercept = None

    def fit(self, X, y):
        X_scaled = self.scaler.fit_transform(X)
        self.model = Ridge(alpha=self.alpha, fit_intercept=True)
        self.model.fit(X_scaled, y)
        self.weights = self.model.coef_
        self.intercept = self.model.intercept_
        return self

    def predict(self, X):
        X_scaled = self.scaler.transform(X)
        return self.model.predict(X_scaled)

    def fit_closed_form(self, X, y, alpha=1.0):
        X_scaled = self.scaler.fit_transform(X)
        n_features = X_scaled.shape[1]
        XtX = X_scaled.T @ X_scaled
        Xty = X_scaled.T @ y
        w = np.linalg.solve(XtX + alpha * np.eye(n_features), Xty)
        y_mean = np.mean(y)
        b = y_mean - X_scaled.mean(axis=0) @ w
        return w, b

    def fit_regularization_path(self, X, y, n_alphas=100):
        X_scaled = self.scaler.fit_transform(X)
        alphas = np.logspace(-3, 5, n_alphas)
        path_coefs = []
        for alpha in alphas:
            model = Ridge(alpha=alpha)
            model.fit(X_scaled, y)
            path_coefs.append(model.coef_.copy())
        return alphas, np.array(path_coefs)

    def cv_select_alpha(self, X, y, n_splits=5):
        X_scaled = self.scaler.fit_transform(X)
        alphas = np.logspace(-3, 5, 50)
        kf = KFold(n_splits=n_splits, shuffle=True, random_state=42)
        cv_scores = np.zeros(len(alphas))
        for i, alpha in enumerate(alphas):
            fold_scores = []
            for train_idx, val_idx in kf.split(X_scaled):
                model = Ridge(alpha=alpha)
                model.fit(X_scaled[train_idx], y[train_idx])
                y_pred = model.predict(X_scaled[val_idx])
                fold_scores.append(np.mean((y_pred - y[val_idx])**2))
            cv_scores[i] = np.mean(fold_scores)
        best_idx = np.argmin(cv_scores)
        self.alpha = alphas[best_idx]
        return alphas, cv_scores, self.alpha

    def condition_number(self, X):
        X_scaled = self.scaler.fit_transform(X)
        eigenvalues = np.linalg.eigvalsh(X_scaled.T @ X_scaled)
        eigenvalues = np.maximum(eigenvalues, 1e-10)
        return np.sqrt(eigenvalues[-1] / eigenvalues[0])

    def variance_inflation(self, X):
        n_features = X.shape[1]
        vifs = np.zeros(n_features)
        for j in range(n_features):
            y_j = X[:, j]
            X_j = np.delete(X, j, axis=1)
            Xj_scaled = StandardScaler().fit_transform(X_j)
            model = Ridge(alpha=1.0).fit(Xj_scaled, y_j)
            r2 = model.score(Xj_scaled, y_j)
            vifs[j] = 1.0 / (1.0 - r2 + 1e-10)
        return vifs
`,
  inputOutputSpec: [
    { input: 'Feature matrix X of shape (n_samples, n_features) with potentially collinear financial predictors', output: 'Shrunken coefficient vector w of shape (n_features,) with all features retained but magnitudes reduced' },
    { input: 'Target variable y of shape (n_samples,) such as forward returns, factor exposures, or risk metrics', output: 'Predicted values ŷ with reduced variance compared to OLS, especially in high-collinearity settings' },
    { input: 'Regularization strength λ (alpha) controlling the degree of coefficient shrinkage toward zero', output: 'Regularization path showing how all coefficients shrink proportionally as λ increases' },
    { input: 'Cross-validation specification for optimal λ selection via time-series or k-fold splits', output: 'Optimal alpha and MSE profile across regularization strengths for model selection' },
  ],
  failureModes: [
    { condition: 'Application to problems where only a small subset of features are truly predictive (sparse truth)', consequence: 'Ridge retains all features with non-zero weights, diluting the signal from important predictors with noise from irrelevant ones', mitigation: 'Use LASSO or Elastic Net when sparsity is expected, or compare Ridge with variable selection methods via cross-validation' },
    { condition: 'Extreme multicollinearity with condition number exceeding 10^6 without adequate regularization', consequence: 'Even with Ridge shrinkage, coefficient estimates remain unstable and interpretable in different scales, reducing reliability', mitigation: 'Apply PCA or partial least squares preprocessing, use Ledoit-Wolf shrinkage, and monitor condition numbers across folds' },
    { condition: 'Non-linear relationships between features and target that linear Ridge regression cannot capture', consequence: 'Systematic model misspecification leading to irreducible prediction error regardless of regularization strength', mitigation: 'Include polynomial features and interaction terms, use kernel Ridge regression, or combine with non-linear models in an ensemble' },
  ],
};

export default dossier;
