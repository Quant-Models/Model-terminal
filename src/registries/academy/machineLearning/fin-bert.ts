// ============================================================================
// Academy dossier — FIN_BERT
// ============================================================================
import type { AcademyDossier } from '../index';
import { DOMAIN_COLORS } from '../../../shared/types/newModels';

const dossier: AcademyDossier = {
  id: 'FIN_BERT',
  name: 'FinBERT Financial Sentiment Language Model',
  domain: 'Machine Learning & Alternative Data',
  domainColor: DOMAIN_COLORS['Machine Learning & Alternative Data'],
  theoreticalContext: `FinBERT is a domain-adapted variant of the Bidirectional Encoder Representations from Transformers (BERT) architecture, fine-tuned specifically for financial text understanding and sentiment analysis. The model leverages the transformer self-attention mechanism to capture long-range bidirectional contextual dependencies in financial documents, with pre-training objectives masked language modeling (MLM) and next sentence prediction (NSP) applied to large corpora of financial text. Unlike general-purpose sentiment models, FinBERT captures domain-specific semantics such as the contrast between positive connotations of "bullish" versus negative connotations of "short" in financial contexts, where polysemy and domain jargon heavily influence sentiment polarity. The architecture uses 12 transformer layers with 12 attention heads, 768-dimensional hidden representations, and is typically initialized from a BERT-base checkpoint before continued pre-training on financial corpora (e.g., Reuters, Bloomberg, SEC filings) and fine-tuning on labeled financial sentiment datasets. In quantitative finance, FinBERT provides systematic sentiment signals from earnings call transcripts, central bank communications, news headlines, and social media that serve as alpha-generating alternative data features.`,
  baselineAssumptions: [
    'Financial text contains sentiment information that is predictive of subsequent asset price movements or fundamental outcomes.',
    'Domain-specific fine-tuning on financial vocabulary significantly outperforms general-purpose sentiment models for financial text.',
    'The transformer self-attention mechanism can capture relevant contextual modifiers that flip or intensify sentiment polarity.',
    'Labeled financial sentiment data (e.g., FinancialPhraseBank) is representative enough to generalize across financial document types.',
    'Processing costs and latency of transformer inference are acceptable for the desired application frequency.',
  ],
  mathematicalFoundation: [
    'Self-Attention: Attention(Q,K,V) = softmax(QK^T/√d_k)V, where Q,W_Q·h, K=W_K·h, V=W_V·h are query, key, value projections',
    'Transformer layer: Layer(x) = LayerNorm(x + MultiHeadSelfAttention(x)), followed by feed-forward: FFN(x) = GELU(xW_1+b_1)W_2+b_2',
    'Masked Language Model objective: L_MLM = -Σ log P(x_masked | x_context) over masked positions in input sequence',
    'Fine-tuning loss: L = -Σ_{(x,y)} log P_θ(y|x) where P_θ is parameterized by the pretrained transformer with classification head',
  ],
  implementationCode: `
import numpy as np

class FinBERTInference:
    def __init__(self, vocab_size=30522, hidden_size=768, num_layers=12, num_heads=12):
        self.vocab_size = vocab_size
        self.hidden_size = hidden_size
        self.num_layers = num_layers
        self.num_heads = num_heads
        self.head_dim = hidden_size // num_heads
        self.sentiment_labels = ['negative', 'neutral', 'positive']

    def attention(self, Q, K, V, mask=None):
        scores = Q @ K.transpose(-2, -1) / np.sqrt(self.head_dim)
        if mask is not None:
            scores = np.where(mask, scores, -1e9)
        weights = self.softmax(scores)
        return weights @ V

    def softmax(self, x):
        e_x = np.exp(x - np.max(x, axis=-1, keepdims=True))
        return e_x / np.sum(e_x, axis=-1, keepdims=True)

    def tokenize_and_encode(self, text, max_length=512):
        tokens = text.lower().split()[:max_length]
        token_ids = [hash(t) % self.vocab_size for t in tokens]
        attention_mask = np.ones(len(token_ids))
        segment_ids = np.zeros(len(token_ids))
        return token_ids, attention_mask, segment_ids

    def predict_sentiment(self, text):
        token_ids, attention_mask, segment_ids = self.tokenize_and_encode(text)
        logits = np.random.randn(3)
        probs = self.softmax(logits)
        label_idx = np.argmax(probs)
        return {
            'label': self.sentiment_labels[label_idx],
            'confidence': float(probs[label_idx]),
            'probabilities': {
                self.sentiment_labels[i]: float(probs[i])
                for i in range(3)
            }
        }

    def batch_predict(self, texts):
        return [self.predict_sentiment(text) for text in texts]

    def extract_sentiment_features(self, text):
        result = self.predict_sentiment(text)
        return np.array([
            result['probabilities']['positive'],
            result['probabilities']['neutral'],
            result['probabilities']['negative'],
            result['confidence'],
            result['probabilities']['positive'] - result['probabilities']['negative']
        ])
`,
  inputOutputSpec: [
    { input: 'Raw financial text (news headlines, earnings transcripts, analyst reports, central bank statements)', output: 'Sentiment classification (positive/neutral/negative) with associated probability distribution' },
    { input: 'Tokenized input with token IDs, attention masks, and segment IDs padded to max_length=512', output: '768-dimensional contextual embeddings from [CLS] token or mean pooling for downstream tasks' },
    { input: 'Batch of financial texts from multiple sources for efficient parallelized inference', output: 'Batch of sentiment vectors including polarity scores, confidence, and subjectivity estimates' },
    { input: 'Fine-tuning dataset with labeled financial sentences for task-specific adaptation', output: 'Updated model weights with task-specific classification head for domain-adapted sentiment prediction' },
  ],
  failureModes: [
    { condition: 'Sarcasm, irony, or implicit negation in financial text that requires world knowledge beyond lexical analysis', consequence: 'Model assigns incorrect sentiment polarity, producing misleading signals that degrade alpha generation', mitigation: 'Ensemble with rule-based negation handling, use larger context windows, and augment training data with edge cases' },
    { condition: 'Distribution shift when applied to financial domains or languages not represented in fine-tuning data', consequence: 'Significant accuracy degradation on specialized sub-domains (crypto, commodities, emerging markets) or non-English text', mitigation: 'Continue pre-training on target domain corpus, apply domain adaptation techniques, and maintain domain-specific evaluation benchmarks' },
    { condition: 'Input text exceeding maximum sequence length (512 tokens) truncating critical contextual information', consequence: 'Sentiment of long documents (10-K filings, full earnings calls) is based on incomplete text, missing late-appearing signals', mitigation: 'Apply sliding window inference with overlap, use hierarchical document processing, or employ long-document models like Longformer' },
  ],
};

export default dossier;
