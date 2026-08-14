// ============================================================================
// Academy dossier — SENTIMENT_ANALYSIS
// ============================================================================
import type { AcademyDossier } from '../index';
import { DOMAIN_COLORS } from '../../../shared/types/newModels';

const dossier: AcademyDossier = {
  id: 'SENTIMENT_ANALYSIS',
  name: 'General Financial Sentiment Analysis',
  domain: 'Machine Learning & Alternative Data',
  domainColor: DOMAIN_COLORS['Machine Learning & Alternative Data'],
  theoreticalContext: `General financial sentiment analysis encompasses a broad range of NLP techniques and lexicon-based methods for quantifying the emotional tone, opinion polarity, and subjective orientation of financial text data. Unlike domain-specific transformer models, general sentiment analysis includes rule-based approaches using curated financial dictionaries (Loughran-McDonald, VADER, Harvard GI), traditional ML classifiers (Naive Bayes, logistic regression on TF-IDF features), and ensemble methods that combine lexicon scores with learned representations. The Loughran-McDonald dictionary specifically addresses the misclassification problem where general-purpose sentiment lexicons incorrectly label financial terms like "liability," "volatile," and "uncertainty" as negative when they are contextually neutral in financial discourse. These methods are computationally efficient, interpretable, and can operate at high throughput for real-time signal generation from news feeds, social media streams, and alternative data sources. In practice, general sentiment analysis serves as a foundational layer in multi-model alpha pipelines, providing scalable baseline sentiment features that are often combined with more sophisticated deep learning signals for robust predictive performance.`,
  baselineAssumptions: [
    'Financial text conveys sentiment through a combination of domain-specific vocabulary and general linguistic patterns.',
    'Lexicon-based approaches provide sufficient baseline sentiment quantification for many financial NLP applications.',
    'The sentiment signal in financial text is noisy and must be aggregated across many documents to achieve statistical significance.',
    'No single sentiment methodology dominates across all financial text types; ensemble approaches are generally superior.',
    'Real-time processing requirements favor lightweight methods over computationally expensive deep learning models.',
  ],
  mathematicalFoundation: [
    'TF-IDF weight: tfidf(t,d) = tf(t,d) · log(N/df(t)), where tf is term frequency, df is document frequency, N is corpus size',
    'Loughran-McDonald sentiment score: SLM = (1/L)Σ_{w∈L+} count(w) - (1/L)Σ_{w∈L-} count(w), normalized by document length',
    'VADER compound score: compound = norm(sum_valence) where valence is computed from lexical, grammatical, and contextual heuristics',
    'Logistic regression for sentiment: P(positive|d) = σ(w·TF-IDF(d) + b), where σ is the sigmoid function',
  ],
  implementationCode: `
import numpy as np
import re
from collections import Counter

class FinancialSentimentAnalyzer:
    def __init__(self):
        self.positive_words = set([
            'profit', 'gain', 'growth', 'bullish', 'upgrade', 'beat',
            'outperform', 'surge', 'rally', 'strong', 'positive', 'exceed',
            'optimistic', 'recovery', 'expand', 'improve', 'boom', 'prosper'
        ])
        self.negative_words = set([
            'loss', 'decline', 'bearish', 'downgrade', 'miss', 'underperform',
            'crash', 'plunge', 'weak', 'negative', 'recession', 'default',
            'bankruptcy', 'pessimistic', 'risk', 'deficit', 'crisis', 'collapse'
        ])
        self.negation_words = set([
            'not', "n't", 'no', 'never', 'neither', 'nor', 'hardly', 'barely'
        ])
        self.intensifiers = {
            'very': 1.5, 'extremely': 2.0, 'significantly': 1.8,
            'sharply': 1.7, 'dramatically': 2.0, 'slightly': 0.5, 'marginally': 0.3
        }

    def preprocess(self, text):
        text = text.lower()
        text = re.sub(r'[^\w\s]', ' ', text)
        text = re.sub(r'\s+', ' ', text).strip()
        return text.split()

    def lexicon_score(self, text):
        tokens = self.preprocess(text)
        pos_score, neg_score = 0.0, 0.0
        negate = False
        intensify = 1.0
        for token in tokens:
            if token in self.negation_words:
                negate = True
                continue
            if token in self.intensifiers:
                intensify = self.intensifiers[token]
                continue
            if token in self.positive_words:
                if negate:
                    neg_score += intensify
                else:
                    pos_score += intensify
            elif token in self.negative_words:
                if negate:
                    pos_score += intensify
                else:
                    neg_score += intensify
            negate = False
            intensify = 1.0
        total = pos_score + neg_score
        if total == 0:
            return 0.0
        return (pos_score - neg_score) / total

    def classify(self, text):
        score = self.lexicon_score(text)
        if score > 0.1:
            return 'positive', score
        elif score < -0.1:
            return 'negative', score
        else:
            return 'neutral', score

    def aggregate_sentiment(self, texts, weights=None):
        if weights is None:
            weights = np.ones(len(texts)) / len(texts)
        scores = [self.lexicon_score(t) for t in texts]
        return np.average(scores, weights=weights)

    def tfidf_features(self, documents, max_features=1000):
        tokenized = [self.preprocess(doc) for doc in documents]
        vocab = Counter()
        for doc in tokenized:
            vocab.update(set(doc))
        feature_words = [w for w, _ in vocab.most_common(max_features)]
        word_to_idx = {w: i for i, w in enumerate(feature_words)}
        tfidf_matrix = np.zeros((len(documents), len(feature_words)))
        N = len(documents)
        for i, doc in enumerate(tokenized):
            tf = Counter(doc)
            for word in set(doc):
                if word in word_to_idx:
                    idf = np.log(N / vocab[word])
                    tfidf_matrix[i, word_to_idx[word]] = tf[word] * idf
        return tfidf_matrix, feature_words
`,
  inputOutputSpec: [
    { input: 'Raw financial text string (news headline, tweet, report excerpt, earnings call excerpt)', output: 'Sentiment label (positive/negative/neutral) with continuous polarity score between -1 and +1' },
    { input: 'Collection of related texts about a single entity or event for aggregation', output: 'Weighted aggregate sentiment score combining multiple information sources with recency/volume weighting' },
    { input: 'Corpus of labeled financial documents for training a supervised sentiment classifier', output: 'TF-IDF feature matrix of shape (n_docs, vocab_size) for downstream ML model training' },
    { input: 'Time series of sentiment scores aligned with financial event timestamps', output: 'Sentiment momentum features including rolling averages, volatility of sentiment, and sentiment reversals' },
  ],
  failureModes: [
    { condition: 'General-purpose sentiment lexicons applied to financial text without domain adaptation', consequence: 'Common financial terms (e.g., "volatile", "liability", "provision") systematically misclassified, corrupting aggregate signals', mitigation: 'Use Loughran-McDonald financial-specific dictionary, remove or reweight problematic terms, validate against expert-labeled data' },
    { condition: 'Negation scope detection failure in complex sentence structures', consequence: 'Sentiment polarity inverted for negated phrases, producing false positive/negative signals from financial commentary', mitigation: 'Implement dependency-parse-aware negation scope detection, add syntactic preprocessing rules, use sliding window negation tracking' },
    { condition: 'Heavy reliance on lexicon methods failing on context-dependent or implicit sentiment expressions', consequence: 'Missed sentiment signals from indirect language (e.g., "The company faces headwinds") that carry clear directional implication', mitigation: 'Combine lexicon methods with learned classifiers, incorporate contextual embeddings, and use active learning for edge cases' },
  ],
};

export default dossier;
