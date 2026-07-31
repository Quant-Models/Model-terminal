// ============================================================================
// machineLearning — Model documentation registry (domain slice)
// ============================================================================
import type { ModelDoc } from './index';

export const MACHINE_LEARNING_DOCS: Record<string, ModelDoc> = {


  GRADIENT_BOOSTED_TREES: {
    modelId: 'GRADIENT_BOOSTED_TREES',
    title: 'Gradient Boosted Trees',
    domain: 'Machine Learning & Alternative Data',
    proofs: [
      'ŷ_i^(t) = ŷ_i^(t-1) + η·f_t(x_i)',
      'g_i = ∂l/∂ŷ^(t-1), h_i = ∂²l/∂(ŷ^(t-1))²',
      'L^(t) ≈ Σ[l + g_i·f_t + ½h_i·f_t²] + Ω',
      'Additive model: sequentially fit residual trees to negative gradient',
    ],
    params: [
      { symbol: 'learningRate', name: 'Learning Rate (η)', definition: 'Step size shrinkage per tree', typicalRange: '0.01 - 0.3', unit: 'Decimal' },
      { symbol: 'nEstimators', name: 'Estimators (T)', definition: 'Number of boosting rounds', typicalRange: '50 - 1000', unit: 'Integer' },
      { symbol: 'maxDepth', name: 'Max Depth', definition: 'Maximum tree depth', typicalRange: '3 - 12', unit: 'Integer' },
      { symbol: 'lambdaReg', name: 'L2 Regularization', definition: 'Ridge penalty on leaf weights', typicalRange: '0 - 10', unit: 'Coefficient' },
      { symbol: 'alphaReg', name: 'L1 Regularization', definition: 'Lasso penalty on leaf weights', typicalRange: '0 - 5', unit: 'Coefficient' },
      { symbol: 'subsample', name: 'Subsample', definition: 'Fraction of data per tree', typicalRange: '0.5 - 1.0', unit: 'Decimal' },
    ],
    whitepapers: [
      { title: 'Greedy Function Approximation: A Gradient Boosting Machine', authors: 'J. H. Friedman', year: 2001, description: 'Introduced gradient boosting as a general framework for function estimation.' },
    ],
    codeSnippets: [
      {
        lang: 'python',
        label: 'Gradient Boosted Trees',
        code: `import numpy as np

class SimpleGBM:
    def __init__(self, n_estimators=100, lr=0.1, max_depth=3):
        self.n_estimators = n_estimators
        self.lr = lr
        self.max_depth = max_depth
        self.trees = []
    def fit(self, X, y):
        pred = np.zeros(len(y))
        for _ in range(self.n_estimators):
            residual = y - pred
            tree = self._fit_tree(X, residual)
            pred += self.lr * tree.predict(X)
            self.trees.append(tree)
    def _fit_tree(self, X, y):
        # Simplified stump
        class Stump:
            def __init__(self, val):
                self.val = val
            def predict(self, X):
                return np.full(len(X), self.val)
        return Stump(np.mean(y))`,
      },
    ],
  },


  RF_SVM: {
    modelId: 'RF_SVM',
    title: 'Random Forest / SVM Ensemble',
    domain: 'Machine Learning & Alternative Data',
    proofs: [
      'RF: ŷ_i = (1/B)Σ T_b(x_i) (bagging + random feature subspace)',
      'SVM: min ½||w||² + C·Σ ξ_i, s.t. y_i(w·x_i + b) ≥ 1 - ξ_i',
      'RF reduces variance via averaging; SVM maximizes margin',
      'Ensemble combines both for robust classification/regression',
    ],
    params: [
      { symbol: 'nEstimators', name: 'Number of Trees', definition: 'Number of trees in forest', typicalRange: '50 - 500', unit: 'Integer' },
      { symbol: 'maxDepth', name: 'Max Depth', definition: 'Maximum tree depth', typicalRange: '3 - 20', unit: 'Integer' },
      { symbol: 'C', name: 'SVM C', definition: 'SVM regularization parameter', typicalRange: '0.1 - 100', unit: 'Coefficient' },
      { symbol: 'kernel', name: 'Kernel', definition: 'SVM kernel type', typicalRange: 'rbf | linear | poly', unit: 'String' },
    ],
    whitepapers: [
      { title: 'Random Forests', authors: 'L. Breiman', year: 2001, description: 'Introduced random forests combining bagging with random feature selection.' },
    ],
    codeSnippets: [
      {
        lang: 'python',
        label: 'RF + SVM Ensemble',
        code: `from sklearn.ensemble import RandomForestClassifier
from sklearn.svm import SVC
from sklearn.ensemble import VotingClassifier

rf = RandomForestClassifier(n_estimators=100, max_depth=6)
svm = SVC(kernel='rbf', C=1.0, probability=True)
ensemble = VotingClassifier([('rf', rf), ('svm', svm)], voting='soft')`,
      },
    ],
  },


  LSTM_GRU: {
    modelId: 'LSTM_GRU',
    title: 'LSTM / GRU Recurrent Networks',
    domain: 'Machine Learning & Alternative Data',
    proofs: [
      'f_t = σ(W_f[h_{t-1}, x_t] + b_f) (forget gate)',
      'i_t = σ(W_i[h_{t-1}, x_t] + b_i) (input gate)',
      'o_t = σ(W_o[h_{t-1}, x_t] + b_o) (output gate)',
      'c_t = f_t ⊙ c_{t-1} + i_t ⊙ tanh(W_c[h_{t-1}, x_t] + b_c)',
    ],
    params: [
      { symbol: 'lookback', name: 'Lookback Window', definition: 'Number of past time steps', typicalRange: '5 - 100', unit: 'Integer' },
      { symbol: 'seqLen', name: 'Sequence Length', definition: 'Input sequence length', typicalRange: '5 - 50', unit: 'Integer' },
      { symbol: 'epochs', name: 'Epochs', definition: 'Training epochs', typicalRange: '10 - 200', unit: 'Integer' },
      { symbol: 'lr', name: 'Learning Rate', definition: 'Optimizer learning rate', typicalRange: '0.0001 - 0.01', unit: 'Decimal' },
    ],
    whitepapers: [
      { title: 'Long Short-Term Memory', authors: 'S. Hochreiter, J. Schmidhuber', year: 1997, description: 'Introduced LSTM networks for learning long-term dependencies in sequences.' },
    ],
    codeSnippets: [
      {
        lang: 'python',
        label: 'LSTM Model',
        code: `import torch.nn as nn

class LSTMModel(nn.Module):
    def __init__(self, input_size=1, hidden_size=64, num_layers=2):
        super().__init__()
        self.lstm = nn.LSTM(input_size, hidden_size, num_layers, batch_first=True)
        self.fc = nn.Linear(hidden_size, 1)
    def forward(self, x):
        out, _ = self.lstm(x)
        return self.fc(out[:, -1, :])`,
      },
    ],
  },


  FIN_BERT: {
    modelId: 'FIN_BERT',
    title: 'FinBERT Sentiment Model',
    domain: 'Machine Learning & Alternative Data',
    proofs: [
      'Logits = W · BERT([CLS] text [SEP]) + b',
      'P(y=c|x) = softmax(W · h_CLS + b), c ∈ {positive, negative, neutral}',
      'Pre-trained on financial text, fine-tuned for sentiment classification',
      'BERT attention captures contextual word relationships in financial context',
    ],
    params: [
      { symbol: 'maxSeqLen', name: 'Max Sequence Length', definition: 'Maximum token sequence length', typicalRange: '64 - 512', unit: 'Tokens' },
      { symbol: 'batchSize', name: 'Batch Size', definition: 'Training batch size', typicalRange: '8 - 64', unit: 'Integer' },
      { symbol: 'epochs', name: 'Epochs', definition: 'Fine-tuning epochs', typicalRange: '1 - 10', unit: 'Integer' },
      { symbol: 'lr', name: 'Learning Rate', definition: 'Fine-tuning learning rate', typicalRange: '1e-6 - 5e-5', unit: 'Decimal' },
      { symbol: 'modelName', name: 'Model Name', definition: 'HuggingFace model identifier', typicalRange: 'ProsusAI/finbert', unit: 'String' },
    ],
    whitepapers: [
      { title: 'FinBERT: Financial Sentiment Analysis with Pre-trained Language Models', authors: 'A. Yang, A. Tripathi, A. K. Singh', year: 2020, description: 'BERT-based model pre-trained on financial text for sentiment analysis.' },
    ],
    codeSnippets: [
      {
        lang: 'python',
        label: 'FinBERT Inference',
        code: `from transformers import AutoTokenizer, AutoModelForSequenceClassification
import torch

tokenizer = AutoTokenizer.from_pretrained("ProsusAI/finbert")
model = AutoModelForSequenceClassification.from_pretrained("ProsusAI/finbert")

def predict_sentiment(text):
    inputs = tokenizer(text, return_tensors="pt", max_length=512, truncation=True)
    with torch.no_grad():
        logits = model(**inputs).logits
    probs = torch.softmax(logits, dim=-1)
    labels = ["positive", "negative", "neutral"]
    return labels[probs.argmax()]`,
      },
    ],
  },


  SENTIMENT_ANALYSIS: {
    modelId: 'SENTIMENT_ANALYSIS',
    title: 'Financial Sentiment Analysis Pipeline',
    domain: 'Machine Learning & Alternative Data',
    proofs: [
      'P(y=c|x) = softmax(W · h_CLS + b), c ∈ {pos, neg, neu}',
      'Multi-class classification on financial news/tweets',
      'Combines text preprocessing, tokenization, and transformer inference',
      'Sentiment scores aggregated across documents for signal generation',
    ],
    params: [
      { symbol: 'maxSeqLen', name: 'Max Sequence Length', definition: 'Maximum token length', typicalRange: '64 - 512', unit: 'Tokens' },
      { symbol: 'batchSize', name: 'Batch Size', definition: 'Inference batch size', typicalRange: '8 - 128', unit: 'Integer' },
      { symbol: 'epochs', name: 'Epochs', definition: 'Training epochs', typicalRange: '1 - 20', unit: 'Integer' },
      { symbol: 'lr', name: 'Learning Rate', definition: 'Training learning rate', typicalRange: '1e-6 - 5e-5', unit: 'Decimal' },
      { symbol: 'modelName', name: 'Model Name', definition: 'HuggingFace model identifier', typicalRange: 'ProsusAI/finbert', unit: 'String' },
    ],
    whitepapers: [
      { title: 'FinBERT: Financial Sentiment Analysis with Pre-trained Language Models', authors: 'A. Yang, A. Tripathi, A. K. Singh', year: 2020, description: 'Applied BERT to financial sentiment classification tasks.' },
    ],
    codeSnippets: [
      {
        lang: 'python',
        label: 'Sentiment Pipeline',
        code: `from transformers import pipeline

sentiment_pipeline = pipeline("sentiment-analysis", model="ProsusAI/finbert")

def analyze_batch(texts):
    results = sentiment_pipeline(texts, batch_size=32, truncation=True)
    scores = {"positive": 0, "negative": 0, "neutral": 0}
    for r in results:
        scores[r["label"]] += r["score"]
    return {k: v/len(results) for k, v in scores.items()}`,
      },
    ],
  },


  LASSO_REGRESSION: {
    modelId: 'LASSO_REGRESSION',
    title: 'LASSO Regression (L1 Regularized)',
    domain: 'Machine Learning & Alternative Data',
    proofs: [
      'min_β ½||y - Xβ||² + λ||β||₁',
      'Soft thresholding: β_j = sign(β_j^OLS)·max(|β_j^OLS| - λ, 0)',
      'Performs feature selection by shrinking some coefficients to exactly zero',
      'L1 penalty induces sparsity in the coefficient vector',
    ],
    params: [
      { symbol: 'lambda', name: 'Lambda (λ)', definition: 'L1 regularization strength', typicalRange: '0.001 - 10', unit: 'Coefficient' },
      { symbol: 'nFeatures', name: 'Features', definition: 'Number of input features', typicalRange: '5 - 500', unit: 'Integer' },
      { symbol: 'nSamples', name: 'Samples', definition: 'Number of training samples', typicalRange: '100 - 10000', unit: 'Integer' },
    ],
    whitepapers: [
      { title: 'Regression Shrinkage and Selection via the Lasso', authors: 'R. Tibshirani', year: 1996, description: 'Introduced LASSO for simultaneous estimation and variable selection.' },
    ],
    codeSnippets: [
      {
        lang: 'python',
        label: 'LASSO Regression',
        code: `from sklearn.linear_model import Lasso
import numpy as np

def lasso_fit(X_train, y_train, alpha=0.1):
    model = Lasso(alpha=alpha, max_iter=10000)
    model.fit(X_train, y_train)
    return model.coef_, model.intercept_, model.score(X_train, y_train)`,
      },
    ],
  },


  RIDGE_REGRESSION: {
    modelId: 'RIDGE_REGRESSION',
    title: 'Ridge Regression (L2 Regularized)',
    domain: 'Machine Learning & Alternative Data',
    proofs: [
      'min_β ½||y - Xβ||² + λ||β||²',
      'Closed-form: β = (XᵀX + λI)⁻¹Xᵀy',
      'L2 penalty shrinks all coefficients toward zero (but never exactly zero)',
      'Improves numerical stability when XᵀX is ill-conditioned',
    ],
    params: [
      { symbol: 'lambda', name: 'Lambda (λ)', definition: 'L2 regularization strength', typicalRange: '0.001 - 100', unit: 'Coefficient' },
      { symbol: 'nFeatures', name: 'Features', definition: 'Number of input features', typicalRange: '5 - 500', unit: 'Integer' },
      { symbol: 'nSamples', name: 'Samples', definition: 'Number of training samples', typicalRange: '100 - 10000', unit: 'Integer' },
    ],
    whitepapers: [
      { title: 'Ridge Regression: Biased Estimation for Nonorthogonal Problems', authors: 'A. E. Hoerl, R. W. Kennard', year: 1970, description: 'Introduced ridge regression for handling multicollinearity in regression.' },
    ],
    codeSnippets: [
      {
        lang: 'python',
        label: 'Ridge Regression',
        code: `import numpy as np

def ridge_fit(X, y, alpha=1.0):
    n = X.shape[1]
    beta = np.linalg.solve(X.T @ X + alpha * np.eye(n), X.T @ y)
    return beta`,
      },
    ],
  },


  ELASTIC_NET: {
    modelId: 'ELASTIC_NET',
    title: 'Elastic Net Regression',
    domain: 'Machine Learning & Alternative Data',
    proofs: [
      'min_β ½||y - Xβ||² + λ₁||β||₁ + λ₂||β||²',
      'Combines L1 (LASSO) and L2 (Ridge) penalties',
      'Handles correlated features better than pure LASSO',
      'α = λ₁/(λ₁+λ₂) controls L1/L2 mix ratio',
    ],
    params: [
      { symbol: 'alpha', name: 'Alpha (α)', definition: 'L1/L2 mix ratio', typicalRange: '0 - 1', unit: 'Decimal' },
      { symbol: 'lambda', name: 'Lambda (λ)', definition: 'Overall regularization strength', typicalRange: '0.001 - 10', unit: 'Coefficient' },
      { symbol: 'nFeatures', name: 'Features', definition: 'Number of input features', typicalRange: '5 - 500', unit: 'Integer' },
      { symbol: 'nSamples', name: 'Samples', definition: 'Number of training samples', typicalRange: '100 - 10000', unit: 'Integer' },
    ],
    whitepapers: [
      { title: 'Regularization and Variable Selection via the Elastic Net', authors: 'H. Zou, T. Hastie', year: 2005, description: 'Combined LASSO and Ridge penalties for improved feature selection with correlated predictors.' },
    ],
    codeSnippets: [
      {
        lang: 'python',
        label: 'Elastic Net',
        code: `from sklearn.linear_model import ElasticNet

def elastic_net_fit(X_train, y_train, alpha=0.1, l1_ratio=0.5):
    model = ElasticNet(alpha=alpha, l1_ratio=l1_ratio, max_iter=10000)
    model.fit(X_train, y_train)
    return model.coef_, model.intercept_`,
      },
    ],
  },


  MAMBA_S4: {
    modelId: 'MAMBA_S4',
    title: 'Mamba / S4 State-Space Models',
    domain: 'Machine Learning & Alternative Data',
    proofs: [
      'h_t = Āh_{t-1} + B̄x_t, y_t = Ch_t (discretized state-space)',
      'Selective state-space: B, C depend on input (input-dependent gating)',
      'HiPPO initialization for long-range memory',
      'Linear-time inference: O(n) vs O(n²) for Transformers',
    ],
    params: [
      { symbol: 'dModel', name: 'Model Dimension', definition: 'Hidden state dimension', typicalRange: '32 - 256', unit: 'Integer' },
      { symbol: 'nLayers', name: 'Number of Layers', definition: 'Stacked S4/Mamba blocks', typicalRange: '2 - 12', unit: 'Integer' },
      { symbol: 'seqLen', name: 'Sequence Length', definition: 'Input sequence length', typicalRange: '10 - 500', unit: 'Integer' },
      { symbol: 'dtRank', name: 'DT Rank', definition: 'Rank of input-dependent step size', typicalRange: '1 - 16', unit: 'Integer' },
    ],
    whitepapers: [
      { title: 'Mamba: Linear-Time Sequence Modeling with Selective State Spaces', authors: 'A. Gu, T. Dao', year: 2023, description: 'Introduced selective state-space models for efficient long-range sequence modeling.' },
    ],
    codeSnippets: [
      {
        lang: 'python',
        label: 'S4 Forward Pass',
        code: `import torch
import torch.nn as nn

class S4Block(nn.Module):
    def __init__(self, d_model, dt_rank=4):
        super().__init__()
        self.A_log = nn.Parameter(torch.randn(d_model))
        self.B = nn.Parameter(torch.randn(d_model, 1))
        self.C = nn.Parameter(torch.randn(1, d_model))
        self.dt = nn.Parameter(torch.randn(dt_rank))
    def forward(self, x):
        A = -torch.exp(self.A_log)
        # Simplified: discretize A, B, then scan
        return x  # placeholder`,
      },
    ],
  },
};
