// ============================================================================
// Academy dossier — RF_SVM
// ============================================================================
import type { AcademyDossier } from '../index';
import { DOMAIN_COLORS } from '../../../shared/types/newModels';

const dossier: AcademyDossier = {
  id: 'RF_SVM',
  name: 'Random Forests and Support Vector Machines',
  domain: 'Machine Learning & Alternative Data',
  domainColor: DOMAIN_COLORS['Machine Learning & Alternative Data'],
  theoreticalContext: `Random Forests and Support Vector Machines represent two fundamentally different yet complementary paradigms in supervised machine learning. Random Forests, introduced by Leo Breiman, build an ensemble of decorrelated decision trees by aggregating bootstrap samples and random feature subsets at each split, exploiting the law of large numbers to reduce variance while maintaining low bias. The method leverages bagging and random subspace projection to produce robust predictions with built-in out-of-bag error estimation. Support Vector Machines, rooted in statistical learning theory and Vapnik-Chervonenkis dimension, find the maximum-margin hyperplane that optimally separates classes in a transformed feature space induced by kernel functions (RBF, polynomial, sigmoid). SVMs minimize a convex quadratic programming problem with hinge loss and regularization, guaranteeing global optimality and strong generalization bounds via structural risk minimization. In quantitative finance, Random Forests excel at non-linear classification tasks such as default prediction and regime detection, while SVMs are preferred for high-dimensional sparse data and situations requiring strong theoretical generalization guarantees.`,
  baselineAssumptions: [
    'Random Forests: Individual trees are weak learners with low bias but high variance, and their errors are approximately uncorrelated.',
    'Random Forests: The feature subspace at each split is sufficiently rich to capture relevant predictive variables.',
    'SVMs: The data can be separated or approximately separated by a hyperplane in some high-dimensional feature space.',
    'SVMs: The margin maximization principle provides tight generalization bounds even in high-dimensional settings.',
    'Both models: Sufficient labeled training data exists to learn stable decision boundaries without severe overfitting.',
  ],
  mathematicalFoundation: [
    'Random Forest prediction: ŷ(x) = (1/B) Σ_{b=1}^{B} T_b(x), where T_b is the b-th tree trained on bootstrap sample with random feature subset',
    'SVM primal: min_{w,b} ½||w||² + C Σ_i max(0, 1 - y_i(w·φ(x_i) + b)) (hinge loss + L2 regularization)',
    'Kernel trick: K(x_i, x_j) = φ(x_i)·φ(x_j), enabling implicit mapping to high-dimensional feature spaces',
    'Out-of-bag error: OOB = (1/n) Σ_i (1/|B_i|) Σ_{b∈B_i} ℓ(y_i, T_b^{(-b)}(x_i)), where B_i excludes samples containing i',
  ],
  implementationCode: `
import numpy as np
from sklearn.ensemble import RandomForestClassifier
from sklearn.svm import SVC
from sklearn.preprocessing import StandardScaler
from sklearn.pipeline import Pipeline
from sklearn.model_selection import GridSearchCV

class RandomForestSVM:
    def __init__(self, model_type='rf'):
        self.model_type = model_type
        if model_type == 'rf':
            self.model = Pipeline([
                ('scaler', StandardScaler()),
                ('clf', RandomForestClassifier(
                    n_estimators=500, max_depth=10,
                    min_samples_leaf=5, max_features='sqrt',
                    oob_score=True, random_state=42, n_jobs=-1
                ))
            ])
        elif model_type == 'svm':
            self.model = Pipeline([
                ('scaler', StandardScaler()),
                ('clf', SVC(
                    kernel='rbf', C=1.0, gamma='scale',
                    probability=True, random_state=42
                ))
            ])

    def fit(self, X, y):
        self.model.fit(X, y)
        return self

    def predict(self, X):
        return self.model.predict(X)

    def predict_proba(self, X):
        return self.model.predict_proba(X)

    def oob_score(self):
        if self.model_type == 'rf':
            return self.model.named_steps['clf'].oob_score_
        return None

    def tune(self, X, y, param_grid):
        grid = GridSearchCV(self.model, param_grid, cv=5,
                           scoring='roc_auc', n_jobs=-1)
        grid.fit(X, y)
        self.model = grid.best_estimator_
        return grid.best_params_, grid.best_score_

    def feature_importance(self):
        if self.model_type == 'rf':
            return self.model.named_steps['clf'].feature_importances_
        return None
`,
  inputOutputSpec: [
    { input: 'Feature matrix X of shape (n_samples, n_features) — tree-based models handle raw features, SVMs require standardized inputs', output: 'Class predictions of shape (n_samples,) with predicted labels from the ensemble or margin-based classifier' },
    { input: 'Target vector y with class labels for classification or continuous values for regression variants', output: 'Class probabilities of shape (n_samples, n_classes) when using predict_proba (RF) or Platt scaling (SVM)' },
    { input: 'Out-of-bag samples for Random Forest internal cross-validation without a separate validation set', output: 'OOB accuracy score providing an unbiased estimate of generalization performance' },
    { input: 'Hyperparameter search space for grid or random search optimization (tree depth, C, gamma, kernel)', output: 'Optimal hyperparameter configuration and corresponding cross-validation performance metric' },
  ],
  failureModes: [
    { condition: 'Random Forest with too few trees or shallow depth on complex non-linear boundaries', consequence: 'High bias underfitting where the ensemble fails to capture intricate decision boundaries in financial data', mitigation: 'Increase n_estimators to 500+, tune max_depth via cross-validation, and consider increasing min_samples_leaf gradually' },
    { condition: 'SVM with inappropriate kernel or regularization parameter C on non-separable financial data', consequence: 'Either extreme overfitting (high C) or underfitting (low C), with poor margin generalization', mitigation: 'Use GridSearchCV to tune C and gamma jointly, prefer RBF kernel with scale gamma, and apply Platt scaling for probabilities' },
    { condition: 'Feature scaling omitted before SVM training causing distorted margin calculations', consequence: 'SVM weight vector dominated by features with large magnitudes, degrading classification accuracy significantly', mitigation: 'Always apply StandardScaler in a pipeline before SVM, ensuring zero mean and unit variance across all features' },
  ],
};

export default dossier;
